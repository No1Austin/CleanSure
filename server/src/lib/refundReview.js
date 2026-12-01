// Stage 15 review-only refund planning helpers. Not a live endpoint.
export function validateRefundRequest({paidCents, alreadyRefundedCents=0, requestedCents, reason, approvedBy}) {
  const integers=[paidCents,alreadyRefundedCents,requestedCents].every(Number.isSafeInteger);
  if(!integers || paidCents<=0 || alreadyRefundedCents<0 || requestedCents<=0 || requestedCents>paidCents-alreadyRefundedCents)
    throw new Error('Invalid refund amount or exceeds refundable balance');
  if(typeof approvedBy!=='string'||!approvedBy.trim()) throw new Error('Verified administrator required');
  if(typeof reason!=='string'||reason.trim().length<10) throw new Error('Refund reason required (10+ characters)');
  return {amountCents:requestedCents,remainingCents:paidCents-alreadyRefundedCents-requestedCents,reason:reason.trim(),approvedBy:approvedBy.trim()};
}
export function refundIdempotencyKey(refundRequestId) {
  if(!/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(refundRequestId)) throw new Error('Invalid refund request ID');
  return `cs-refund-${refundRequestId}-v1`;
}
// Processing contract: after authenticated admin approval, retrieve verified
// PaymentIntent/Charge from Stripe, confirm refundable balance with Stripe,
// then call stripe.refunds.create({payment_intent,amount,reason:'requested_by_customer',metadata},
// {idempotencyKey: refundIdempotencyKey(request.id)}). Never trust browser amounts.
// Treat network timeouts as UNKNOWN and reconcile with Stripe before retrying.
// Webhook must verify signature and reconcile refund.updated/refund.failed etc.
