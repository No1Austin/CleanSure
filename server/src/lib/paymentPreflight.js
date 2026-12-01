/** Pure checks used before any deferred charge. No Stripe calls here. */
export function validateDeferredCharge(booking, outbox) {
  const errors = [];
  if (!booking || !outbox || booking.id !== outbox.booking_id) errors.push('booking_mismatch');
  if (!booking?.cleaner_started || !booking?.cleaner_completed || booking?.status !== 'completed') errors.push('not_completed');
  if (booking?.card_setup_status !== 'succeeded') errors.push('card_not_verified');
  if (!booking?.payment_consent_at || !booking?.payment_consent_version) errors.push('consent_missing');
  if (!/^cus_[A-Za-z0-9]+$/.test(booking?.stripe_customer_id || '') || !/^pm_[A-Za-z0-9]+$/.test(booking?.stripe_payment_method_id || '')) errors.push('payment_method_missing');
  if (!Number.isSafeInteger(booking?.payment_authorized_cents) || booking.payment_authorized_cents < 50 || booking.payment_authorized_cents !== outbox?.authorized_cents) errors.push('amount_mismatch');
  if (booking?.stripe_paid || outbox?.state !== 'processing') errors.push('invalid_payment_state');
  if (outbox?.stripe_idempotency_key !== `cs-completion-charge-${booking?.id}-v1`) errors.push('idempotency_mismatch');
  return { ok: errors.length === 0, errors };
}
