import {isAdmin} from '../lib/adminAccess.js';
import {Router} from 'express';
import {z} from 'zod';
import {supabase} from '../lib/supabase.js';

const router=Router();
const admins=()=>new Set((process.env.CLEANSURE_ADMIN_EMAILS||'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean));
const money=(cents)=>Number((Number(cents||0)/100).toFixed(2));
const cents=(amount)=>Math.round(Number(amount)*100);
const yyyyMmDd=z.iso.date();
const periodSchema=z.object({from:yyyyMmDd.optional(),to:yyyyMmDd.optional()}).refine(x=>!x.from||!x.to||x.from<=x.to);

async function authenticate(req,res,next){
 const token=/^Bearer (.+)$/.exec(req.headers.authorization||'')?.[1];
 if(!token)return res.status(401).json({error:'Sign in required'});
 try{
  const {data,error}=await supabase.auth.getUser(token);
  if(error||!data?.user?.email_confirmed_at)return res.status(401).json({error:'Session expired or invalid'});
  req.user=data.user;return next();
 }catch(err){console.error('Accounting authentication:',err?.message||err);return res.status(503).json({error:'Authentication temporarily unavailable'});}
}
router.use(authenticate);
const adminOnly=(req,res,next)=>isAdmin(req.user)?next():res.status(403).json({error:'Administrator access required'});
const select='id,booking_id,cleaner_id,work_date,work_status,scheduled_hours,approved_hours,compensation_mode,hourly_rate_cents,percentage_rate,customer_subtotal_cents,hst_collected_cents,customer_payment_status,customer_paid_at,refund_cents,cleaner_payout_status,cleaner_paid_at,notes,created_at,updated_at';
const fail=(res,err)=>{console.error('Accounting:',err?.message||err);return res.status(500).json({error:'Unable to load or save accounting data. Check the accounting SQL migration and server logs.'});};
function decorate(r){
 const earned=r.work_status==='completed'?(r.compensation_mode==='hourly'?Math.round(Number(r.approved_hours)*r.hourly_rate_cents):Math.round(Number(r.customer_subtotal_cents)*Number(r.percentage_rate)/100)):0;
 const received=r.customer_payment_status==='paid'?Math.max(0,r.customer_subtotal_cents+r.hst_collected_cents-r.refund_cents):0;
 const taxReceived=r.customer_payment_status==='paid'?Math.max(0,r.hst_collected_cents-Math.min(r.refund_cents,r.hst_collected_cents)):0;
 return {...r,cleaner_earned:money(earned),customer_received:money(received),hst_received:money(taxReceived),cleaner_paid:money(r.cleaner_payout_status==='paid'?earned:0),company_revenue:money(Math.max(0,received-taxReceived)),company_margin_before_expenses:money(received-taxReceived-earned)};
}
function totals(rows){
 const sum=k=>Number(rows.reduce((n,r)=>n+Number(r[k]||0),0).toFixed(2));
 const completed=rows.filter(r=>r.work_status==='completed');
 return {jobs:rows.length,completedJobs:completed.length,hoursWorked:Number(completed.reduce((n,r)=>n+Number(r.approved_hours||0),0).toFixed(2)),customerReceived:sum('customer_received'),hstCollected:sum('hst_received'),cleanerEarned:sum('cleaner_earned'),cleanerPaid:sum('cleaner_paid'),cleanerUnpaid:Number(rows.filter(r=>r.cleaner_payout_status!=='paid').reduce((n,r)=>n+r.cleaner_earned,0).toFixed(2)),companyRevenue:sum('company_revenue'),marginBeforeOtherExpenses:sum('company_margin_before_expenses')};
}
// Read-only reconciliation: verified booking payment state takes precedence over a
// manually entered work-record flag. Never write payment flags during reporting.
function reconcileJobPayment(record, booking, outbox) {
 const result={...record,recorded_customer_payment_status:record.customer_payment_status,payment_source:'work_record',payment_review_required:false,payment_review_reason:null};
 if(!booking || booking.stripe_paid!==true || !booking.payment_intent_id)return result;
 if(!outbox || outbox.state!=='paid'){
  result.payment_review_required=true;
  result.payment_review_reason='Booking marked paid but payment queue is not confirmed paid';
  return result;
 }
 if(outbox.payment_intent_id && outbox.payment_intent_id!==booking.payment_intent_id){
  result.payment_review_required=true;
  result.payment_review_reason='PaymentIntent mismatch between booking and payment queue';
  return result;
 }
 const amount=Number(outbox.authorized_cents ?? booking.payment_authorized_cents);
 if(!Number.isSafeInteger(amount) || amount<=0){
  result.payment_review_required=true;
  result.payment_review_reason='Missing or invalid verified payment amount';
  return result;
 }
 // Refunds/disputes are not yet reconciled with Stripe's balance transactions.
 // Do not silently report the receipt as final net revenue.
 const recordedTax=Number(record.hst_collected_cents||0);
 const recordedSubtotal=Number(record.customer_subtotal_cents||0);
 const taxVerified=Number.isSafeInteger(recordedTax) && recordedTax>=0 &&
  Number.isSafeInteger(recordedSubtotal) && recordedSubtotal>=0 &&
  recordedSubtotal+recordedTax===amount;
 const tax=taxVerified?recordedTax:0;
 const earned=Math.round(Number(record.cleaner_earned||0)*100);
 result.customer_payment_status='paid';
 result.customer_received=money(amount);
 result.hst_received=taxVerified?money(tax):null;
 result.company_revenue=taxVerified?money(amount-tax):null;
 result.company_margin_before_expenses=taxVerified?money(amount-tax-earned):null;
 result.payment_source='stripe_booking_record';
 result.payment_intent_id=booking.payment_intent_id;
 result.payment_review_required=!taxVerified || Number(record.refund_cents||0)>0;
 result.payment_review_reason=!taxVerified?'HST/subtotal not reconciled to verified gross receipt; revenue and margin withheld':
  Number(record.refund_cents||0)>0?'Refund needs independent Stripe reconciliation':null;
 return result;
}
async function getRecords(req,res,{cleanerId}={}){
 try{
  const parsed=periodSchema.safeParse(req.query);
  if(!parsed.success)return res.status(400).json({error:'Invalid date range. Use YYYY-MM-DD.'});
  const {from,to}=parsed.data;
  let query=supabase.from('cleaner_work_records').select(select).order('work_date',{ascending:false}).limit(2000);
  if(cleanerId)query=query.eq('cleaner_id',cleanerId);
  if(from)query=query.gte('work_date',from);
  if(to)query=query.lte('work_date',to);
  const {data,error}=await query;
  if(error)return fail(res,error);
  const rawRows=data||[];
  const bookingIds=[...new Set(rawRows.map(r=>r.booking_id).filter(Boolean))];
  const cleanerIds=[...new Set(rawRows.map(r=>r.cleaner_id).filter(Boolean))];
  const [b,c,o]=await Promise.all([
   bookingIds.length?supabase.from('bookings').select('id,booking_code,service,service_date,service_time,status,stripe_paid,payment_intent_id,payment_authorized_cents').in('id',bookingIds):Promise.resolve({data:[],error:null}),
   cleanerIds.length?supabase.from('cleaner_profiles').select('id,first_name,last_name,cleaner_code').in('id',cleanerIds):Promise.resolve({data:[],error:null}),
   // The cleaner-facing route must not expose or fetch payment processor details.
   !cleanerId&&bookingIds.length?supabase.from('cs_payment_outbox').select('booking_id,state,authorized_cents,payment_intent_id').in('booking_id',bookingIds):Promise.resolve({data:[],error:null})
  ]);
  if(b.error||c.error||o.error)return fail(res,b.error||c.error||o.error);
  const bm=new Map((b.data||[]).map(v=>[v.id,v]));
  const cm=new Map((c.data||[]).map(v=>[v.id,v]));
  const om=new Map((o.data||[]).map(v=>[v.booking_id,v]));
  const rows=rawRows.map(raw=>{
   const decorated=decorate(raw);
   return cleanerId?decorated:reconcileJobPayment(decorated,bm.get(raw.booking_id),om.get(raw.booking_id));
  });
  if(cleanerId){
   const t=totals(rows);
   return res.json({records:rows.map(r=>({id:r.id,work_date:r.work_date,work_status:r.work_status,scheduled_hours:r.scheduled_hours,approved_hours:r.approved_hours,compensation_mode:r.compensation_mode,hourly_rate_cents:r.hourly_rate_cents,cleaner_earned:r.cleaner_earned,cleaner_payout_status:r.cleaner_payout_status,booking:bm.get(r.booking_id)||null})),totals:{jobs:t.jobs,completedJobs:t.completedJobs,hoursWorked:t.hoursWorked,cleanerEarned:t.cleanerEarned,cleanerPaid:t.cleanerPaid,cleanerUnpaid:t.cleanerUnpaid},period:{from:from||null,to:to||null},limitedTo:2000,source:'admin-recorded'});
  }
  const t=totals(rows);
  const unverified=rows.filter(r=>r.payment_review_required);
  // If tax is not verified, omit derived revenue/margin totals rather than
  // publishing misleading financial results.
  if(rows.some(r=>r.payment_source==='stripe_booking_record' && r.hst_received===null)){
   t.hstCollected=null;
   t.companyRevenue=null;
   t.marginBeforeOtherExpenses=null;
  }
  return res.json({records:rows.map(r=>({...r,booking:bm.get(r.booking_id)||null,cleaner:cm.get(r.cleaner_id)||null})),totals:t,payment_review_count:unverified.length,period:{from:from||null,to:to||null},limitedTo:2000,source:'reconciled booking/outbox receipt flags; refunds and tax require review'});
 }catch(err){return fail(res,err)}
}
router.get('/admin/overview',adminOnly,(req,res)=>getRecords(req,res));
router.get('/cleaner/me',async(req,res)=>{
 const {data,error}=await supabase.from('cleaner_profiles').select('id,verification_status,first_name,cleaner_code').eq('auth_user_id',req.user.id).maybeSingle();
 if(error)return fail(res,error);
 if(!data||data.verification_status!=='approved')return res.status(403).json({error:'Approved cleaner account required'});
 return getRecords(req,res,{cleanerId:data.id});
});
const recordSchema=z.object({
 bookingId:z.uuid(),cleanerId:z.uuid(),workDate:yyyyMmDd,
 workStatus:z.enum(['scheduled','in_progress','completed','cancelled']),
 scheduledHours:z.number().min(0).max(168),approvedHours:z.number().min(0).max(168),
 compensationMode:z.enum(['hourly','percentage']),
 hourlyRate:z.number().min(0).max(10000).optional(),percentageRate:z.number().min(0).max(100).optional(),
 customerSubtotal:z.number().min(0).max(10000000),hstCollected:z.number().min(0).max(1300000),
 customerPaymentStatus:z.enum(['unpaid','paid','refunded']),
 refundAmount:z.number().min(0).max(11300000),cleanerPayoutStatus:z.enum(['unpaid','paid']),
 notes:z.string().max(1000).default('')
}).superRefine((v,ctx)=>{
 if(v.compensationMode==='hourly'&&v.hourlyRate===undefined)ctx.addIssue({code:'custom',message:'Hourly rate required',path:['hourlyRate']});
 if(v.compensationMode==='percentage'&&v.percentageRate===undefined)ctx.addIssue({code:'custom',message:'Percentage required',path:['percentageRate']});
 if(v.cleanerPayoutStatus==='paid'&&v.workStatus!=='completed')ctx.addIssue({code:'custom',message:'Only completed jobs can be marked paid',path:['cleanerPayoutStatus']});
 if(v.customerPaymentStatus==='paid'&&v.customerSubtotal===0)ctx.addIssue({code:'custom',message:'Enter a verified customer payment before marking paid',path:['customerSubtotal']});
 if(v.refundAmount>v.customerSubtotal+v.hstCollected)ctx.addIssue({code:'custom',message:'Refund cannot exceed the recorded charge',path:['refundAmount']});
});
router.post('/admin/records',adminOnly,async(req,res)=>{
 const parsed=recordSchema.safeParse(req.body);
 if(!parsed.success)return res.status(400).json({error:'Invalid work or accounting details',issues:parsed.error.issues.map(x=>x.message)});
 const v=parsed.data;
 const [booking,cleaner]=await Promise.all([
  supabase.from('bookings').select('id,crm_assigned_cleaner_id,cleaner_hourly_rate').eq('id',v.bookingId).maybeSingle(),
  supabase.from('cleaner_profiles').select('id,verification_status,auth_user_id').eq('id',v.cleanerId).maybeSingle()
 ]);
 if(booking.error||cleaner.error)return fail(res,booking.error||cleaner.error);
 if(!booking.data||!cleaner.data)return res.status(404).json({error:'Booking or cleaner not found'});
 if(cleaner.data.verification_status!=='approved'||!cleaner.data.auth_user_id)return res.status(409).json({error:'Cleaner must be approved and registered'});
 if(booking.data.crm_assigned_cleaner_id!==v.cleanerId)return res.status(409).json({error:'Assign this cleaner to the booking in CRM first'});
 const {data:existing,error:existingError}=await supabase.from('cleaner_work_records').select(select).eq('booking_id',v.bookingId).maybeSingle();
 if(existingError)return fail(res,existingError);
 if(existing?.cleaner_payout_status!=='paid'&&booking.data.cleaner_hourly_rate!=null){
  const agreed=Number(booking.data.cleaner_hourly_rate);
  if(!Number.isFinite(agreed)||agreed<=0)return res.status(409).json({error:'Invalid booked cleaner rate; reconcile before recording compensation.'});
  if(v.compensationMode!=='hourly'||cents(v.hourlyRate)!==cents(agreed))return res.status(409).json({error:`Use the agreed booking rate of $${agreed.toFixed(2)}/hr for this cleaner.`});
 }
 if(existing&&existing.cleaner_id!==v.cleanerId)return res.status(409).json({error:'This booking already has a work record for another cleaner. Reassignment requires an audited correction.'});
 if(existing?.customer_payment_status==='paid'&&v.customerPaymentStatus==='unpaid')return res.status(409).json({error:'Recorded payments cannot be reset to unpaid. Reconcile with a refund.'});
 if(existing?.cleaner_payout_status==='paid'&&v.cleanerPayoutStatus==='unpaid')return res.status(409).json({error:'Recorded cleaner payouts cannot be reset to unpaid.'});
 if(existing?.customer_payment_status==='paid'&&(cents(v.customerSubtotal)!==Number(existing.customer_subtotal_cents)||cents(v.hstCollected)!==Number(existing.hst_collected_cents)))return res.status(409).json({error:'Received payment amounts are locked. Record refunds separately.'});
 if(existing?.cleaner_payout_status==='paid'&&(v.compensationMode!==existing.compensation_mode||v.approvedHours!==Number(existing.approved_hours)||cents(v.hourlyRate||0)!==Number(existing.hourly_rate_cents||0)||Number(v.percentageRate||0)!==Number(existing.percentage_rate||0)))return res.status(409).json({error:'Paid compensation is locked. Contact accounting for adjustments.'});
 const row={booking_id:v.bookingId,cleaner_id:v.cleanerId,work_date:v.workDate,work_status:v.workStatus,scheduled_hours:v.scheduledHours,approved_hours:v.approvedHours,compensation_mode:v.compensationMode,hourly_rate_cents:v.compensationMode==='hourly'?cents(v.hourlyRate):null,percentage_rate:v.compensationMode==='percentage'?v.percentageRate:null,customer_subtotal_cents:cents(v.customerSubtotal),hst_collected_cents:cents(v.hstCollected),customer_payment_status:v.customerPaymentStatus,customer_paid_at:v.customerPaymentStatus==='paid'?(existing?.customer_paid_at||new Date().toISOString()):null,refund_cents:cents(v.refundAmount),cleaner_payout_status:v.cleanerPayoutStatus,cleaner_paid_at:v.cleanerPayoutStatus==='paid'?(existing?.cleaner_paid_at||new Date().toISOString()):null,notes:v.notes,updated_at:new Date().toISOString()};
 const result=await supabase.from('cleaner_work_records').upsert(row,{onConflict:'booking_id'}).select(select).single();
 if(result.error)return fail(res,result.error);
 return res.json({record:decorate(result.data)});
});
// Cash ledger uses actual payment dates, not service dates. Legacy job payouts are counted once.
// Explicit ordering keys: cs_payment_outbox is keyed by booking_id, not id.
// Stable ordering prevents duplicates or omissions when paging through records.
const ACCOUNTING_ORDER_KEYS=Object.freeze({
 cleaner_work_records:'id',
 finance_cash_entries:'id',
 cleaner_profiles:'id',
 bookings:'id',
 cs_payment_outbox:'booking_id'
});
async function allRows(table,columns){
 const orderKey=ACCOUNTING_ORDER_KEYS[table];
 if(!orderKey)throw new Error(`Unconfigured accounting table: ${table}`);
 const rows=[];
 for(let offset=0;;offset+=500){
  const {data,error}=await supabase.from(table).select(columns).order(orderKey,{ascending:true}).range(offset,offset+499);
  if(error){
   console.error('Accounting query failed:',{table,orderKey,code:error.code,message:error.message});
   throw new Error(`Accounting read failed for ${table}: ${error.message}`);
  }
  if(!Array.isArray(data))throw new Error(`Accounting read returned invalid data for ${table}`);
  rows.push(...data);
  if(data.length<500)return rows;
 }
}
router.get('/admin/finance',adminOnly,async(req,res)=>{
 const parsed=periodSchema.safeParse(req.query);if(!parsed.success)return res.status(400).json({error:'Invalid period'});
 try{
 const [work,entries,cleaners,bookings,outbox]=await Promise.all([allRows('cleaner_work_records',select),allRows('finance_cash_entries','*'),allRows('cleaner_profiles','id,first_name,last_name,cleaner_code'),allRows('bookings','id,status,stripe_paid,payment_intent_id,payment_authorized_cents'),allRows('cs_payment_outbox','booking_id,state,authorized_cents,payment_intent_id,updated_at')]);
 const {from,to}=parsed.data;const day=v=>{if(!v)return null;const date=new Date(v);return Number.isNaN(date.getTime())?null:new Intl.DateTimeFormat('en-CA',{timeZone:'America/Toronto',year:'numeric',month:'2-digit',day:'2-digit'}).format(date);};
 const within=d=>d&&(!from||d>=from)&&(!to||d<=to);const before=d=>d&&(!to||d<=to);
 const movements=[];const balances=new Map();let undated=0;
 // Stripe receipts come from the verified booking/outbox payment state, not a manually
 // editable work-record payment flag. Each booking contributes at most one receipt.
 const paidStripeBookings=new Set();
 const outboxByBooking=new Map(outbox.map(o=>[o.booking_id,o]));
 for(const b of bookings){
  const o=outboxByBooking.get(b.id);
  if(b.stripe_paid!==true || !b.payment_intent_id || o?.state!=='paid')continue;
  if(o.payment_intent_id && o.payment_intent_id!==b.payment_intent_id){undated++;continue;}
  const amount=Number(o.authorized_cents ?? b.payment_authorized_cents);
  if(!Number.isSafeInteger(amount)||amount<=0){undated++;continue;}
  const receiptDate=day(o.updated_at);
  if(!receiptDate){undated++;continue;}
  paidStripeBookings.add(b.id);
  movements.push({id:'stripe-'+b.id,date:receiptDate,kind:'receipt',category:'Stripe payment (recorded)',amount_cents:amount,reference:b.payment_intent_id,booking_id:b.id,source:'stripe_booking_record'});
 }
 // Note: a paid database flag does not prove that a later Stripe refund did not occur.
 // Refunds must be reconciled separately; do not mark this as an available bank balance.

 for(const raw of work){const r=decorate(raw);const earned=Math.round(r.cleaner_earned*100);const paidDate=day(raw.cleaner_paid_at);const receiptDate=day(raw.customer_paid_at);
 if(raw.customer_payment_status==='paid'&&receiptDate&&!paidStripeBookings.has(raw.booking_id))movements.push({id:r.id+'-receipt',date:receiptDate,kind:'receipt',amount_cents:Math.round(r.customer_received*100),reference:r.booking_id});
 if(raw.customer_payment_status==='paid'&&!receiptDate||raw.cleaner_payout_status==='paid'&&!paidDate||raw.refund_cents>0||raw.customer_payment_status==='refunded')undated++;
 if(raw.cleaner_payout_status==='paid'&&paidDate)movements.push({id:r.id+'-payout',date:paidDate,kind:'payout',amount_cents:-earned,reference:r.booking_id,cleaner_id:r.cleaner_id});
 if(before(r.work_date)){const b=balances.get(r.cleaner_id)||{cleaner_id:r.cleaner_id,earned_cents:0,paid_cents:0,hours:0};b.earned_cents+=earned;if(raw.cleaner_payout_status==='paid'&&paidDate&&before(paidDate))b.paid_cents+=earned;if(r.work_status==='completed')b.hours+=Number(r.approved_hours);balances.set(r.cleaner_id,b);}
 }
 for(const e of entries)movements.push({...e,date:e.entry_date,amount_cents:e.amount_cents*(['expense','capital_out','tax_remittance'].includes(e.kind)?-1:1)});
 const sum=rows=>rows.reduce((n,r)=>n+Number(r.amount_cents),0);const period=movements.filter(r=>within(r.date));const closing=sum(movements.filter(r=>before(r.date)));const opening=from?sum(movements.filter(r=>r.date<from)):0;
 const people=new Map(cleaners.map(c=>[c.id,c]));const payroll=[...balances.values()].map(b=>({...b,cleaner:people.get(b.cleaner_id),balance_cents:b.earned_cents-b.paid_cents}));
 res.json({stripe_receipts_cents:sum(period.filter(r=>r.source==='stripe_booking_record')),stripe_receipt_count:period.filter(r=>r.source==='stripe_booking_record').length,opening_cents:opening,closing_cents:closing,inflow_cents:sum(period.filter(r=>r.amount_cents>0)),outflow_cents:-sum(period.filter(r=>r.amount_cents<0)),expenses_cents:-sum(period.filter(r=>r.kind==='expense')),payouts_cents:-sum(period.filter(r=>r.kind==='payout')),owed_cents:payroll.reduce((n,b)=>n+b.balance_cents,0),payroll,movements:period.sort((a,b)=>b.date.localeCompare(a.date)),review_count:undated});
 }catch(e){return fail(res,e)}
});
const cashSchema=z.object({entryDate:yyyyMmDd,kind:z.enum(['expense','opening_balance','capital_in','capital_out','tax_remittance','other_income']),category:z.string().trim().min(1).max(100),amount:z.number().positive().max(10000000),reference:z.string().trim().min(1).max(150),notes:z.string().max(1000).default('')});
router.post('/admin/cash-entries',adminOnly,async(req,res)=>{const p=cashSchema.safeParse(req.body);if(!p.success)return res.status(400).json({error:'Enter valid date, category, positive amount and unique reference'});const v=p.data;const {data,error}=await supabase.from('finance_cash_entries').insert({entry_date:v.entryDate,kind:v.kind,category:v.category,amount_cents:cents(v.amount),reference:v.reference,notes:v.notes,created_by:req.user.id}).select().single();if(error?.code==='23505')return res.status(409).json({error:'Reference already recorded for this entry type'});if(error)return fail(res,error);res.status(201).json({entry:data});});
export default router;
