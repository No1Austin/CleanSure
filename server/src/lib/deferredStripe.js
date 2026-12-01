/** Stage 5: isolated Stripe primitives. NOT wired to live routes. */
const API = 'https://api.stripe.com/v1';
function key() { const k = process.env.STRIPE_SECRET_KEY?.trim(); if (!k) throw new Error('Stripe secret missing'); return k; }
async function stripe(path, fields, idempotencyKey) {
  const response = await fetch(API + path, {
    method:'POST',
    headers:{ Authorization:`Bearer ${key()}`, 'Content-Type':'application/x-www-form-urlencoded', ...(idempotencyKey ? {'Idempotency-Key':idempotencyKey} : {}) },
    body:new URLSearchParams(fields), signal:AbortSignal.timeout(20000)
  });
  const data=await response.json();
  if (!response.ok) { console.error('Stripe error', {status:response.status, type:data.error?.type, code:data.error?.code}); throw new Error('Stripe operation failed'); }
  return data;
}
export async function createCardSetupCheckout({bookingId, customerEmail, baseUrl}) {
  if (!bookingId || !customerEmail || !baseUrl?.startsWith('https://')) throw new Error('Invalid setup request');
  const origin=baseUrl.replace(/\/+$/,'');
  return stripe('/checkout/sessions', {
    mode:'setup', customer_email:customerEmail,
    success_url:`${origin}/?card_setup=returned&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url:`${origin}/?card_setup=cancelled`,
    client_reference_id:String(bookingId),
    'metadata[booking_id]':String(bookingId),
    'payment_method_types[0]':'card'
  }, `cs-setup-${bookingId}`);
}
export async function retrieveCheckoutSession(sessionId) {
  if (!/^cs_(test_|live_)[A-Za-z0-9]+$/.test(sessionId)) throw new Error('Invalid session ID');
  const response=await fetch(`${API}/checkout/sessions/${encodeURIComponent(sessionId)}?expand%5B%5D=setup_intent`,{headers:{Authorization:`Bearer ${key()}`},signal:AbortSignal.timeout(20000)});
  const data=await response.json(); if(!response.ok)throw new Error('Stripe session retrieval failed'); return data;
}
export async function chargeCompletedBooking({bookingId, customerId, paymentMethodId, amountCents}) {
  if(!bookingId || !/^cus_/.test(customerId) || !/^pm_/.test(paymentMethodId) || !Number.isSafeInteger(amountCents) || amountCents<50)throw new Error('Invalid charge request');
  return stripe('/payment_intents',{
    amount:String(amountCents),currency:'cad',customer:customerId,payment_method:paymentMethodId,
    confirm:'true',off_session:'true',
    'metadata[booking_id]':String(bookingId)
  },`cs-completion-charge-${bookingId}-v1`);
}
export async function refundPayment({bookingId,paymentIntentId,amountCents}) {
  if(!bookingId || !/^pi_/.test(paymentIntentId) || (amountCents!=null && (!Number.isSafeInteger(amountCents)||amountCents<1)))throw new Error('Invalid refund request');
  return stripe('/refunds',{payment_intent:paymentIntentId,...(amountCents==null?{}:{amount:String(amountCents)}),'metadata[booking_id]':String(bookingId)},`cs-refund-${bookingId}-${amountCents??'full'}-v1`);
}
