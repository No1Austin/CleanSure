// Claim once, before contacting Stripe. Uncertain results require manual reconciliation.
export async function collectCancellation(db,id,fetcher=fetch){
 const key=process.env.STRIPE_SECRET_KEY?.trim();
 if(!key?.startsWith('sk_test_')) return {paymentStatus:'review_required'};
 const {data:b,error}=await db.from('bookings').update({cancellation_payment_status:'processing',cancellation_payment_claimed_at:new Date().toISOString()}).eq('id',id).eq('status','cancelled').eq('cancellation_payment_status','review_required').is('cancellation_payment_claimed_at',null).gt('cancellation_fee_cents',0).select('id,cancellation_fee_cents,payment_authorized_cents,payment_consent_at,stripe_customer_id,stripe_payment_method_id,card_setup_status').maybeSingle();
 if(error) throw error;
 if(!b) return {paymentStatus:'not_claimed'};
 let intent;
 try {
  if(!b.payment_consent_at||b.card_setup_status!=='succeeded'||!b.stripe_customer_id||!b.stripe_payment_method_id||!Number.isSafeInteger(b.cancellation_fee_cents)||b.cancellation_fee_cents<50||b.cancellation_fee_cents>b.payment_authorized_cents) throw new Error('Preflight failed');
  const body=new URLSearchParams({amount:String(b.cancellation_fee_cents),currency:'cad',customer:b.stripe_customer_id,payment_method:b.stripe_payment_method_id,confirm:'true',off_session:'true','metadata[cancellation_booking_id]':id,'metadata[purpose]':'cancellation_fee'});
  const response=await fetcher('https://api.stripe.com/v1/payment_intents',{method:'POST',headers:{Authorization:`Bearer ${key}`,'Idempotency-Key':`cs-cancellation-${id}-v1`,'Content-Type':'application/x-www-form-urlencoded'},body,signal:AbortSignal.timeout(20000)});
  const result=await response.json(); intent=response.ok?result:result.error?.payment_intent;
  const verified=intent?.id&&intent.customer===b.stripe_customer_id&&intent.amount===b.cancellation_fee_cents&&intent.currency==='cad'&&intent.metadata?.cancellation_booking_id===id;
  const status=verified&&intent.status==='succeeded'&&intent.amount_received===b.cancellation_fee_cents?'paid':'review_required';
  const {error:saveError}=await db.from('bookings').update({cancellation_payment_status:status,...(verified?{cancellation_payment_intent_id:intent.id}:{})}).eq('id',id).eq('cancellation_payment_status','processing');
  if(saveError) throw saveError;
  return {paymentStatus:status};
 }catch(e){
  console.error('Cancellation payment requires reconciliation',{bookingId:id});
  await db.from('bookings').update({cancellation_payment_status:'review_required'}).eq('id',id).eq('cancellation_payment_status','processing');
  return {paymentStatus:'review_required'};
 }
}
