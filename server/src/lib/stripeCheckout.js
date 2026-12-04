import { createHmac, timingSafeEqual } from 'node:crypto';
import { supabase } from './supabase.js';

// Create Stripe Checkout session
export async function checkout(id, cents, email) {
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

  // A setup-mode Checkout session needs an explicit Customer for later off-session charges.
  const customerResponse = await fetch('https://api.stripe.com/v1/customers', {
    method:'POST', headers:{Authorization:`Bearer ${secretKey}`,'Content-Type':'application/x-www-form-urlencoded','Idempotency-Key':`cs-customer-${id}`},
    body:new URLSearchParams({email,'metadata[booking_id]':String(id)}),signal:AbortSignal.timeout(20000)
  });
  const customer = await customerResponse.json();
  if (!customerResponse.ok || !customer.id) throw new Error('Unable to create Stripe customer');
  // Setup-only checkout: NO payment is collected at booking.
  const body = new URLSearchParams({
    mode: 'setup',
    customer: customer.id,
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
      await verifyCardSetup(session.id);
      return res.sendStatus(200);
    }
    if (['payment_intent.succeeded','payment_intent.payment_failed','payment_intent.requires_action'].includes(event.type)) {
      const pi=event.data?.object;
      if(pi?.metadata?.purpose==='cancellation_fee' && pi.metadata.cancellation_booking_id){
        const key=process.env.STRIPE_SECRET_KEY?.trim();
        if(!key || !/^pi_[A-Za-z0-9]+$/.test(pi.id)) return res.sendStatus(400);
        const response=await fetch(`https://api.stripe.com/v1/payment_intents/${pi.id}`,{headers:{Authorization:`Bearer ${key}`},signal:AbortSignal.timeout(20000)});
        if(!response.ok) throw new Error('Cancellation retrieval failed');
        const current=await response.json(); const id=pi.metadata.cancellation_booking_id;
        const {data:b,error}=await supabase.from('bookings').select('status,cancellation_fee_cents,cancellation_payment_intent_id,cancellation_payment_claimed_at,stripe_customer_id,stripe_payment_method_id').eq('id',id).maybeSingle();
        if(error||!b||b.status!=='cancelled'||!b.cancellation_payment_claimed_at|| (b.cancellation_payment_intent_id&&b.cancellation_payment_intent_id!==current.id)||current.metadata?.purpose!=='cancellation_fee'||current.metadata?.cancellation_booking_id!==id||current.customer!==b.stripe_customer_id||current.payment_method!==b.stripe_payment_method_id||current.currency!=='cad'||current.amount!==b.cancellation_fee_cents) throw new Error('Cancellation payment mismatch');
        if(current.status==='succeeded'&&current.amount_received===b.cancellation_fee_cents){
          const {error:saveError}=await supabase.from('bookings').update({cancellation_payment_status:'paid',cancellation_payment_intent_id:current.id}).eq('id',id).eq('status','cancelled');
          if(saveError) throw saveError;
        }
        return res.sendStatus(200);
      }
      if(pi?.metadata?.purpose==='cleaning_completion' && pi.metadata.booking_id){
        const key=process.env.STRIPE_SECRET_KEY?.trim();
        if(!key || !/^pi_[A-Za-z0-9]+$/.test(pi.id)) return res.sendStatus(400);
        const response=await fetch(`https://api.stripe.com/v1/payment_intents/${pi.id}`,{headers:{Authorization:`Bearer ${key}`},signal:AbortSignal.timeout(20000)});
        if(!response.ok) throw new Error('Stripe retrieval failed');
        const current=await response.json(); const id=pi.metadata.booking_id;
        const {data:b,error:be}=await supabase.from('bookings').select('status,payment_authorized_cents,stripe_customer_id,stripe_payment_method_id').eq('id',id).maybeSingle();
        const {data:o,error:oe}=await supabase.from('cs_payment_outbox').select('authorized_cents,state').eq('booking_id',id).maybeSingle();
        if(be||oe) throw new Error('Payment lookup failed');
        if(!b||!o||b.status!=='completed'||!['processing','review','paid','failed','requires_action'].includes(o.state)||current.metadata?.booking_id!==id||current.metadata?.purpose!=='cleaning_completion'||current.customer!==b.stripe_customer_id||current.payment_method!==b.stripe_payment_method_id||current.currency!=='cad'||current.amount!==b.payment_authorized_cents||current.amount!==o.authorized_cents) throw new Error('Payment mismatch');
        const state=current.status==='succeeded'&&current.amount_received===current.amount?'paid':current.status==='requires_action'?'requires_action':['requires_payment_method','canceled'].includes(current.status)?'failed':'processing';
        const {error}=await supabase.rpc('cs_reconcile_payment_event',{p_event_id:event.id,p_booking_id:id,p_intent_id:current.id,p_state:state});
        if(error) throw error;
      }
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

// Shared verification for the signed webhook and browser return. No customer data is returned.
export async function verifyCardSetup(sessionId) {
  if (!/^cs_(live|test)_[A-Za-z0-9]+$/.test(sessionId)) return false;
  const key=process.env.STRIPE_SECRET_KEY?.trim();
  if(!key) throw new Error('Stripe unavailable');
  const {data:b,error}=await supabase.from('bookings').select('id,status,card_setup_status').eq('stripe_session',sessionId).maybeSingle();
  if(error) throw error;
  if(!b || ['cancelled','expired'].includes(b.status)) return false;
  if(b.card_setup_status==='succeeded') return true;
  const response=await fetch(`https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}?expand%5B%5D=setup_intent`,{headers:{Authorization:`Bearer ${key}`},signal:AbortSignal.timeout(20000)});
  if(!response.ok) throw new Error('Stripe verification unavailable');
  const session=await response.json();
  const intent=session.setup_intent;
  if(session.mode!=='setup'||session.status!=='complete'||session.metadata?.booking_id!==String(b.id)||session.client_reference_id!==String(b.id)||intent?.status!=='succeeded'||!intent.customer||!intent.payment_method||session.customer!==intent.customer) return false;
  const result=await supabase.from('bookings').update({card_setup_status:'succeeded',stripe_setup_intent_id:intent.id,stripe_customer_id:intent.customer,stripe_payment_method_id:intent.payment_method,deferred_payment_status:'ready',status:'confirmed'}).eq('id',b.id).eq('stripe_session',sessionId).in('status',['requested','pending','confirmed']).eq('card_setup_status','pending').select('id').maybeSingle();
  if(result.error) throw result.error;
  if(result.data) return true;
  const current=await supabase.from('bookings').select('status,card_setup_status').eq('id',b.id).maybeSingle();
  if(current.error) throw current.error;
  return current.data?.card_setup_status==='succeeded'&&!['cancelled','expired'].includes(current.data.status);
}
