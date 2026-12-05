import { supabase } from './supabase.js';
import { processOnePayment } from './paymentWorker.js';

/**
 * Start the deferred payment worker only after explicit authorization.
 * Production deployment is safe by default: disabled unless both flags are true.
 */
export function startPaymentScheduler() {
  const enabled = process.env.CS_PAYMENT_WORKER_ENABLED === 'true';
  if (!enabled) {
    console.info('CleanSure payment worker disabled');
    return;
  }

  const key = process.env.STRIPE_SECRET_KEY?.trim() || '';
  const isTest = /^(sk_test_|rk_test_)/.test(key);
  const isLive = /^(sk_live_|rk_live_)/.test(key);

  if (!isTest && !isLive) {
    console.error('CleanSure payment worker blocked: unsupported Stripe key type');
    return;
  }
  if (isLive && process.env.CS_LIVE_PAYMENTS_APPROVED !== 'true') {
    console.error('CleanSure payment worker blocked: live payments not approved');
    return;
  }

  let busy = false;
  const stripe = {
    paymentIntents: {
      async create(payment, options) {
        if (!options?.idempotencyKey || !payment?.metadata?.booking_id) {
          throw new Error('Missing payment idempotency or booking reference');
        }
        const body = new URLSearchParams({
          amount: String(payment.amount),
          currency: payment.currency,
          customer: payment.customer,
          payment_method: payment.payment_method,
          confirm: 'true',
          off_session: 'true',
          'metadata[booking_id]': payment.metadata.booking_id,
          'metadata[purpose]': payment.metadata.purpose
        });
        const response = await fetch('https://api.stripe.com/v1/payment_intents', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${key}`,
            'Content-Type': 'application/x-www-form-urlencoded',
            'Idempotency-Key': options.idempotencyKey
          },
          body,
          signal: AbortSignal.timeout(20000)
        });
        const result = await response.json();
        if (!response.ok) {
          // Never log card details, Stripe credentials, or full response bodies.
          console.error('Stripe payment creation requires review', {
            status: response.status,
            type: result?.error?.type || 'unknown',
            code: result?.error?.code || 'unknown'
          });
          throw new Error('Stripe request requires review');
        }
        return result;
      }
    }
  };

  const tick = async () => {
    if (busy) return;
    busy = true;
    try {
      const result = await processOnePayment({ db: supabase, stripe });
      if (result?.outcome && result.outcome !== 'empty') {
        console.info('CleanSure payment worker outcome', {
          outcome: result.outcome,
          bookingId: result.bookingId,
          status: result.status
        });
      }
    } catch (error) {
      console.error('CleanSure payment worker failed', {
        reason: error?.name || 'unknown'
      });
    } finally {
      busy = false;
    }
  };

  console.info('CleanSure payment worker started', {
    mode: isLive ? 'live' : 'test'
  });
  const timer = setInterval(tick, 15000);
  timer.unref?.();
}
