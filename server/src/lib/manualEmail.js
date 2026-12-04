export function bookingEmail(b) {
 const ref=b.booking_code;
 const greeting=`Hello ${b.customer_name},\n\n`;
 let subject, message;
 if(b.status==='cancelled') {
  subject='Cancellation confirmation';
  const fee=Number(b.cancellation_fee_cents||0);
  message=`Your booking ${ref} has been cancelled by CleanSure Support.\n`+(fee===0?'No cancellation fee applies.':`Agreed cancellation fee: CAD ${(fee/100).toFixed(2)}. ${b.cancellation_payment_status==='paid'?'Payment received.':'Payment is pending review; this is not a receipt.'}`);
 } else if(b.cleaner_completed) {
  subject='Cleaning completion'; message=`Cleaning completion has been recorded for ${ref}. ${b.stripe_paid?'Payment has been received.':'Payment is pending confirmation.'}`;
 } else if(b.card_setup_status==='succeeded') {
  subject='Booking confirmation'; message=`Your booking ${ref} is recorded for ${b.service_date} at ${b.service_time}. Your card setup is complete; no cleaning payment has been collected at booking. We will contact you with assignment details. You may also sign in to your CleanSure dashboard using your verified booking email.`;
 } else { throw new Error('Booking is not ready for confirmation'); }
 return {recipient:b.customer_email,subject:`CleanSure — ${subject} (${ref})`,message:greeting+message+'\n\nFor assistance, contact support@cleansure.ca.\n\nClean Regards\nCleanSure'};
}
