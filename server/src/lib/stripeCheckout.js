import { createHmac, timingSafeEqual } from 'node:crypto';
import { supabase } from './supabase.js';

// Create Stripe Checkout session
export async function checkout(id, cents) {
  const base = process.env.PUBLIC_SITE_URL
    ?.trim()
    .replace(/\/+$/, '');

  const secretKey = process.env.STRIPE_SECRET_KEY?.trim();

  if (!base || !secretKey) {
    console.error('Stripe configuration missing', {
      hasPublicSiteUrl: Boolean(base),
      hasStripeSecretKey: Boolean(secretKey),
    });

    throw new Error('Stripe configuration missing');
  }

  if (!Number.isSafeInteger(cents) || cents < 50) {
    throw new Error('Invalid checkout amount');
  }

  if (!id) {
    throw new Error('Booking ID is missing');
  }

  const body = new URLSearchParams({
    mode: 'payment',

    success_url:
      `${base}/?payment=received&session_id={CHECKOUT_SESSION_ID}`,

    cancel_url:
      `${base}/?payment=cancelled`,

    'line_items[0][price_data][currency]': 'cad',

    'line_items[0][price_data][product_data][name]':
      'CleanSure Cleaning Service',

    'line_items[0][price_data][unit_amount]':
      String(cents),

    'line_items[0][quantity]': '1',

    'metadata[booking_id]': String(id),

    client_reference_id: String(id),

    'allowed_payment_method_types[0]': 'card',
  });

  let response;

  try {
    response = await fetch(
      'https://api.stripe.com/v1/checkout/sessions',
      {
        method: 'POST',

        headers: {
          Authorization: `Bearer ${secretKey}`,

          'Idempotency-Key': `cleansure-booking-${id}`,

          'Content-Type':
            'application/x-www-form-urlencoded',
        },

        body,

        signal: AbortSignal.timeout(20000),
      }
    );
  } catch (error) {
    console.error('Stripe connection failed:', {
      name: error.name,
      message: error.message,
    });

    throw new Error('Unable to connect to Stripe');
  }

  const data = await response.json();

  if (!response.ok) {
    console.error('Stripe Checkout failed:', {
      status: response.status,
      type: data.error?.type,
      code: data.error?.code,
      message: data.error?.message,
      param: data.error?.param,
      requestId: response.headers.get('request-id'),
    });

    throw new Error('Checkout unavailable');
  }

  if (!data.id || !data.url) {
    console.error('Stripe returned an incomplete session');

    throw new Error('Invalid Stripe Checkout session');
  }

  const saved = await supabase
    .from('bookings')
    .update({
      stripe_session: data.id,
    })
    .eq('id', id)
    .select('id')
    .single();

  if (saved.error) {
    console.error('Unable to save Stripe session:', {
      code: saved.error.code,
      message: saved.error.message,
    });

    throw saved.error;
  }

  console.info('Stripe Checkout created successfully', {
    bookingId: id,
    amount: cents,
  });

  return data.url;
}


// Verify Stripe webhook and update payment
export async function webhook(req, res) {
  try {
    const secret =
      process.env.STRIPE_WEBHOOK_SECRET?.trim();

    if (!secret) {
      console.error('Stripe webhook secret missing');

      return res.sendStatus(503);
    }

    if (!Buffer.isBuffer(req.body)) {
      console.error('Stripe webhook requires raw body');

      return res.sendStatus(400);
    }

    const signature =
      req.headers['stripe-signature'] || '';

    const parts = signature.split(',');

    const timestamp = parts
      .find((part) => part.startsWith('t='))
      ?.slice(2);

    if (
      !timestamp ||
      !/^\d+$/.test(timestamp) ||
      Math.abs(
        Date.now() / 1000 - Number(timestamp)
      ) > 300
    ) {
      return res.sendStatus(400);
    }

    const expected = createHmac('sha256', secret)
      .update(`${timestamp}.`)
      .update(req.body)
      .digest();

    const valid = parts.some((part) => {
      if (!part.startsWith('v1=')) {
        return false;
      }

      const value = part.slice(3);

      if (!/^[a-f0-9]{64}$/.test(value)) {
        return false;
      }

      return timingSafeEqual(
        expected,
        Buffer.from(value, 'hex')
      );
    });

    if (!valid) {
      console.error('Invalid Stripe webhook signature');

      return res.sendStatus(400);
    }

    const event = JSON.parse(
      req.body.toString('utf8')
    );

    if (event.type === 'checkout.session.completed') {
      const session = event.data.object;

      if (
        session.payment_status !== 'paid' ||
        session.currency !== 'cad'
      ) {
        return res.sendStatus(200);
      }

      const booking = await supabase
        .from('bookings')
        .select('id, estimated_total, stripe_paid')
        .eq('stripe_session', session.id)
        .maybeSingle();

      if (booking.error || !booking.data) {
        console.error(
          'Stripe payment booking lookup failed',
          booking.error?.message
        );

        return res.sendStatus(503);
      }

      if (
        session.metadata?.booking_id !==
        String(booking.data.id)
      ) {
        console.error('Stripe booking ID mismatch');

        return res.sendStatus(400);
      }

      const expectedAmount = Math.round(
        Number(booking.data.estimated_total) * 100
      );

      if (expectedAmount !== session.amount_total) {
        console.error('Stripe payment amount mismatch', {
          expected: expectedAmount,
          received: session.amount_total,
        });

        return res.sendStatus(400);
      }

      if (booking.data.stripe_paid === true) {
        return res.sendStatus(200);
      }

      const updated = await supabase
        .from('bookings')
        .update({
          stripe_paid: true,
          crm_payment_status: 'paid',
        })
        .eq('id', booking.data.id)
        .or('stripe_paid.eq.false,stripe_paid.is.null');

      if (updated.error) {
        console.error(
          'Stripe payment update failed:',
          updated.error.message
        );

        return res.sendStatus(503);
      }

      console.info('CleanSure payment verified', {
        bookingId: booking.data.id,
        amount: session.amount_total,
      });
    }

    return res.sendStatus(200);

  } catch (error) {
    console.error('Stripe webhook error:', {
      name: error.name,
      message: error.message,
    });

    return res.sendStatus(500);
  }
}