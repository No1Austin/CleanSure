/** Stage 14 review-only webhook processor. Not registered on Express. */
const EVENTS = new Set(['payment_intent.succeeded','payment_intent.payment_failed','payment_intent.requires_action']);
export async function reconcilePaymentWebhook({rawBody, signature, webhookSecret, stripe, db}) {
  if (!stripe || !db || !webhookSecret || !signature || !rawBody) throw new Error('Missing webhook dependencies');
  // Stripe SDK signature verification MUST receive raw request bytes, never parsed JSON.
  const event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
  if (!EVENTS.has(event.type)) return {outcome:'ignored',eventId:event.id};
  const intent = event.data?.object;
  if (intent?.object !== 'payment_intent' || !intent.id || !intent.metadata?.booking_id) return {outcome:'ignored',eventId:event.id};
  const bookingId = intent.metadata.booking_id;
  // Avoid using event payload alone as evidence: retrieve current Stripe state.
  const current = await stripe.paymentIntents.retrieve(intent.id);
  const {data:booking,error:be}=await db.from('bookings').select('id,payment_authorized_cents,stripe_customer_id,payment_intent_id,stripe_paid,card_setup_status').eq('id',bookingId).maybeSingle();
  const {data:outbox,error:oe}=await db.from('cs_payment_outbox').select('booking_id,payment_intent_id,authorized_cents,state').eq('booking_id',bookingId).maybeSingle();
  if(be || oe) throw new Error('Database read failed');
  if(!booking || !outbox || current.metadata?.booking_id !== bookingId || current.customer !== booking.stripe_customer_id || current.currency?.toLowerCase() !== 'cad' || current.amount !== booking.payment_authorized_cents || current.amount !== outbox.authorized_cents || (booking.payment_intent_id && booking.payment_intent_id !== current.id) || (outbox.payment_intent_id && outbox.payment_intent_id !== current.id)) {
    // Do not mutate a booking on mismatched Stripe ownership/amount.
    return {outcome:'mismatch_review',eventId:event.id,bookingId};
  }
  const mapped = current.status === 'succeeded' ? 'paid' : current.status === 'requires_action' ? 'requires_action' : current.status === 'requires_payment_method' || current.status === 'canceled' ? 'failed' : 'processing';
  // A single SQL transaction handles duplicate webhook deliveries and booking/outbox updates.
  const {data,error}=await db.rpc('cs_reconcile_payment_event',{
    p_event_id:event.id,p_booking_id:bookingId,p_intent_id:current.id,p_state:mapped
  });
  if(error) throw new Error('Atomic payment reconciliation failed');
  return {outcome:data ? 'reconciled':'already_processed',eventId:event.id,bookingId,state:mapped};
}
