import {supabase} from './supabase.js';
import {processOnePayment} from './paymentWorker.js';
export function startPaymentScheduler(){
 const key=process.env.STRIPE_SECRET_KEY?.trim();
 if(process.env.CS_PAYMENT_WORKER_ENABLED!=='true') return;
 if(!key?.startsWith('sk_test_')) {console.error('Payment worker blocked: test key required');return;}
 let busy=false;
 const stripe={paymentIntents:{async create(p,opts){
  const body=new URLSearchParams({amount:String(p.amount),currency:p.currency,customer:p.customer,payment_method:p.payment_method,confirm:'true',off_session:'true','metadata[booking_id]':p.metadata.booking_id,'metadata[purpose]':p.metadata.purpose});
  const r=await fetch('https://api.stripe.com/v1/payment_intents',{method:'POST',headers:{Authorization:`Bearer ${key}`,'Content-Type':'application/x-www-form-urlencoded','Idempotency-Key':opts.idempotencyKey},body,signal:AbortSignal.timeout(20000)});
  const result=await r.json(); if(!r.ok) throw new Error('Stripe request requires review'); return result;
 }}};
 const tick=async()=>{if(busy)return;busy=true;try{await processOnePayment({db:supabase,stripe});}catch{console.error('Payment worker failed');}finally{busy=false;}};
 const timer=setInterval(tick,15000);timer.unref();
}
