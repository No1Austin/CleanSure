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

  // Setup-only checkout: NO payment is collected at booking.
  const body = new URLSearchParams({
    mode: 'setup',
    success_url: `${base}/?card_setup=returned&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${base}/?card_setup=cancelled`,
    client_reference_id: String(id),
    'metadata[booking_id]': String(id),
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
      card_setup_status: 'pending',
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

    if (event.type === 'checkout.session.completed' && event.data?.object?.mode === 'setup') {
      const session = event.data.object;
      const bookingId = session.metadata?.booking_id;
      if (!bookingId || String(session.client_reference_id) !== String(bookingId) || !session.setup_intent) return res.sendStatus(400);
      const {data: booking,error: lookupError} = await supabase.from('bookings')
        .select('id,card_setup_status').eq('id',bookingId).eq('stripe_session',session.id).maybeSingle();
      if(lookupError || !booking) return res.sendStatus(503);
      // Verify SetupIntent and payment method server-to-server; do not trust webhook payload alone.
      const key = process.env.STRIPE_SECRET_KEY?.trim();
      if(!key) return res.sendStatus(503);
      const stripeResponse = await fetch(`https://api.stripe.com/v1/setup_intents/${encodeURIComponent(session.setup_intent)}`,{
        headers:{Authorization:`Bearer ${key}`},signal:AbortSignal.timeout(20000)
      });
      if(!stripeResponse.ok) return res.sendStatus(503);
      const intent = await stripeResponse.json();
      if(intent.status!=='succeeded' || !intent.customer || !intent.payment_method) return res.sendStatus(200);
      const {error: saveError} = await supabase.from('bookings').update({
        card_setup_status:'succeeded',stripe_setup_intent_id:intent.id,
        stripe_customer_id:intent.customer,stripe_payment_method_id:intent.payment_method,
        deferred_payment_status:'ready'
      }).eq('id',bookingId).eq('stripe_session',session.id);
      if(saveError) return res.sendStatus(503);
      return res.sendStatus(200);
    }
    // Fail closed for unrelated events until deferred payment webhook reconciliation is integrated.
    if (event.type === 'checkout.session.completed' && event.data?.object?.mode === 'payment') {
      console.error('Unexpected upfront payment-mode checkout session; requires manual review');
      return res.sendStatus(200);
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