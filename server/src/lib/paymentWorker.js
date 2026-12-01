/** CleanSure Stage 13: isolated payment worker. NOT mounted in a route or scheduler.
 * Dependencies are injected for testability. Do not run against production until
 * Stage 7-12 migrations, verified webhook and reconciliation are deployed together.
 */
export async function processOnePayment({db, stripe, logger = console}) {
  if (!db || !stripe) throw new Error('Missing dependencies');
  const { data: claimed, error: claimError } = await db.rpc('cs_claim_payment_job');
  if (claimError) throw new Error('Payment claim failed');
  const claim = Array.isArray(claimed) ? claimed[0] : null;
  if (!claim) return { outcome: 'empty' };
  const id = claim.booking_id;
  try {
    const { data: booking, error } = await db.from('bookings')
      .select('id,cleaner_started,cleaner_completed,card_setup_status,payment_consent_at,payment_consent_version,payment_authorized_cents,stripe_customer_id,stripe_payment_method_id,stripe_paid,payment_intent_id')
      .eq('id',id).single();
    if (error || !booking || booking.stripe_paid || !booking.cleaner_started || !booking.cleaner_completed || booking.card_setup_status !== 'succeeded' || !booking.payment_consent_at || !booking.payment_consent_version || booking.payment_authorized_cents !== claim.authorized_cents || !booking.stripe_customer_id || !booking.stripe_payment_method_id) {
      await setOutbox(db,id,{state:'review',last_error_code:'PREFLIGHT_FAILED'});
      return {outcome:'review',bookingId:id};
    }
    // Any existing PI must be reconciled before issuing another create request.
    if (booking.payment_intent_id) {
      await setOutbox(db,id,{state:'review',last_error_code:'EXISTING_PAYMENT_INTENT'});
      return {outcome:'review',bookingId:id};
    }
    const intent = await stripe.paymentIntents.create({
      amount:claim.authorized_cents,currency:'cad',customer:booking.stripe_customer_id,
      payment_method:booking.stripe_payment_method_id,confirm:true,off_session:true,
      metadata:{booking_id:id}
    },{idempotencyKey:claim.stripe_idempotency_key});
    if (!intent?.id) throw new Error('Stripe returned no payment intent');
    // Do not set stripe_paid here: verified webhook is authoritative.
    await setOutbox(db,id,{payment_intent_id:intent.id,state: intent.status==='requires_action'?'requires_action':intent.status==='requires_payment_method'?'failed':'processing'});
    return {outcome:'submitted',bookingId:id,status:intent.status};
  } catch (error) {
    // A network timeout could mean Stripe charged the card. Never auto-retry.
    logger.error('Payment needs reconciliation', {bookingId:id,reason:error?.name || 'unknown'});
    try { await setOutbox(db,id,{state:'review',last_error_code:'UNCERTAIN_STRIPE_RESULT'}); }
    catch { logger.error('Failed to persist review state', {bookingId:id}); }
    return {outcome:'review',bookingId:id};
  }
}
async function setOutbox(db,id,values) {
  const {error}=await db.from('cs_payment_outbox').update({...values,updated_at:new Date().toISOString()}).eq('booking_id',id);
  if(error) throw new Error('Outbox update failed');
}
