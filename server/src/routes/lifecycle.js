import { isAdmin } from '../lib/adminAccess.js';
import { Router } from 'express';
import { randomBytes, createHash } from 'node:crypto';
import { supabase, authClient } from '../lib/supabase.js';

const r = Router();
const hash = s => createHash('sha256').update(s).digest('hex');
r.use((req, res, next) => { res.set('Cache-Control', 'private, no-store'); next(); });
const wrap = fn => async (req, res) => {
  try { await fn(req, res); }
  catch (error) { console.error('Lifecycle:', error.message); res.status(500).json({ error: 'Unable to process request' }); }
};
async function user(req) {
  const token = /^Bearer (.+)$/.exec(req.headers.authorization || '')?.[1];
  if (!token) return null;
  const { data, error } = await authClient.auth.getUser(token);
  return error ? null : data?.user;
}
async function card(booking) {
  const { data: cleaner, error } = await supabase.from('cleaner_profiles')
    .select('first_name,last_name,cleaner_code,profile_photo_path').eq('id', booking.crm_assigned_cleaner_id).single();
  if (error) throw error;
  const photo = cleaner.profile_photo_path
    ? await supabase.storage.from('cleaner-profile-photos').createSignedUrl(cleaner.profile_photo_path, 300)
    : null;
  const ratings = await supabase.from('bookings').select('cleaner_rating')
    .eq('crm_assigned_cleaner_id', booking.crm_assigned_cleaner_id).not('cleaner_rating', 'is', null);
  if (ratings.error) throw ratings.error;
  const values = ratings.data || [];
  return {
    name: `${cleaner.first_name} ${(cleaner.last_name || '').slice(0, 1)}.`,
    cleanerCode: cleaner.cleaner_code,
    photo: photo?.data?.signedUrl || null,
    rating: values.length ? values.reduce((sum, value) => sum + value.cleaner_rating, 0) / values.length : null,
    reviews: values.length
  };
}
// This route is intentionally NOT a Stripe charge endpoint.
// Stage 10 secures completion identity and prepares for a separately tested payment worker.
r.post('/invite/:id', wrap(async (req, res) => {
  const u = await user(req);
  if (!u?.email_confirmed_at || !isAdmin(u)) return res.sendStatus(403);
  const { data: b, error } = await supabase.from('bookings').select('*').eq('id', req.params.id).single();
  if (error || !b?.crm_assigned_cleaner_id || !(b.booking_source==='admin' ? ['cash','transfer'].includes(b.manual_payment_method) : b.card_setup_status==='succeeded')) return res.sendStatus(409);
  const token = randomBytes(32).toString('hex');
  const result = await supabase.from('bookings').update({ monitor_hash: hash(token) })
    .eq('id', b.id).eq('crm_assigned_cleaner_id', b.crm_assigned_cleaner_id).in('status',['assigned','in_progress','completed']).select('id').maybeSingle();
  if (result.error || !result.data) return res.sendStatus(409);
  const profile = await card(b);
  const site = (process.env.PUBLIC_SITE_URL || 'https://cleansure.ca').replace(/\/$/, '');
  const link = `${site}/#monitor=${token}`;
  const draft = {
    recipient: b.customer_email,
    subject: `Your CleanSure cleaner is assigned (${b.booking_code})`,
    message: `Hello ${b.customer_nickname || b.customer_name},\n\nYour cleaning appointment is confirmed.\nCleaning ID: ${b.booking_code}\nCleaner: ${profile.name} (${profile.cleanerCode || 'ID shown in portal'})\nService: ${b.service}\nDate and time: ${b.service_date} at ${b.service_time}\nDuration: ${b.hours} hours\nAddress: ${b.address}\n\nMonitor your cleaning: ${link}\nOpen this private link to view your cleaner's photo ID card and verify their identity on arrival. Select Start Cleaning when work begins and Complete Cleaning when finished. After completion, rate your cleaner and CleanSure separately. ${b.booking_source==='admin' ? `Your payment method is recorded as ${b.manual_payment_method}. Please confirm payment arrangements with CleanSure.` : 'Your agreed cleaning payment is processed after the cleaner completes the job.'}\n\nGo Pro: create a free account at ${site}/?customerPortal=1 using your booking email to monitor all your bookings.\nFor changes, cancellations or concerns, contact support@cleansure.ca. Please keep your monitoring link private.\n\nClean Regards\nCleanSure`
  };
  const saved = await supabase.from('cs_manual_email').insert({booking_id:b.id,recipient:draft.recipient,subject:draft.subject,body:draft.message,created_by:u.id}).select('id').single();
  if(saved.error) throw saved.error;
  res.json({...draft,emailId:saved.data.id,photo:profile.photo,monitor:link});
}));
async function context(req) {
  const token = req.headers['x-monitor-token'];
  if (typeof token === 'string' && /^[a-f0-9]{64}$/.test(token)) {
    const key = hash(token);
    const { data: b } = await supabase.from('bookings').select('*')
      .eq('monitor_hash', key).maybeSingle();
    return { b, actor: 'customer', key };
  }
  const u = await user(req);
  if (!u) return {};
  const { data: cleaner } = await supabase.from('cleaner_profiles').select('id')
    .eq('auth_user_id', u.id).eq('verification_status', 'approved').maybeSingle();
  if (!cleaner || req.headers['x-monitor-role']==='customer') {
    if (!u.email_confirmed_at || !u.email) return {};
    const {data:b}=await supabase.from('bookings').select('*').eq('booking_code',req.params.code).maybeSingle();
    if (!b || b.customer_email?.trim().toLowerCase()!==u.email.trim().toLowerCase()) return {};
    return {b,actor:'customer',key:u.email,account:true};
  }
  const { data: b } = await supabase.from('bookings').select('*')
    .eq('booking_code', req.params.code).eq('crm_assigned_cleaner_id', cleaner.id).maybeSingle();
  return { b, actor: 'cleaner', key: cleaner.id };
}
r.all('/job/:code', wrap(async (req, res) => {
  const { b, actor, key, account } = await context(req);
  if (!b || !actor || !b.crm_assigned_cleaner_id || !['assigned', 'in_progress', 'completed'].includes(b.status))
    return res.sendStatus(403);
  // Legacy unpaid bookings cannot be treated as authorized for deferred payment.
  if (!(b.booking_source==='admin' ? ['cash','transfer'].includes(b.manual_payment_method) : (b.card_setup_status==='succeeded' && b.payment_consent_at && b.payment_authorized_cents)))
    return res.status(409).json({ error: 'Booking payment authorization is not ready' });
  if (req.method === 'POST') {
    const { action, rating, company } = req.body || {};
    if (!['start', 'complete', 'rate'].includes(action)) return res.sendStatus(400);
    const { data, error } = await supabase.rpc('cs_progress', {
      p_id: b.id, p_actor: account ? 'customer_account' : actor, p_key: key, p_action: action,
      p_rating: rating ?? null, p_company: company ?? null
    });
    if (error || !data) return res.status(409).json({ error: 'Action unavailable' });
    // Queue ONLY after the database has accepted an authenticated cleaner completion.
    // This never calls Stripe directly. The separate worker processes the outbox.
    if (actor === 'cleaner' && action === 'complete') {
      if(b.booking_source==='admin')return res.json({success:true,paymentStatus:b.manual_payment_status==='received'?'offline_received':'offline_unpaid'});
      const queued = await supabase.rpc('cs_queue_completed_payment', { p_booking_id: b.id });
      if (queued.error || queued.data !== true) {
        console.error('Completion recorded, payment enqueue needs review', { bookingId: b.id, code: queued.error?.code });
        return res.status(202).json({ success: true, paymentStatus: 'review_required',
          message: 'Completion recorded; payment processing is pending review.' });
      }
      return res.json({ success: true, paymentStatus: 'queued' });
    }
    return res.json({ success: true, paymentStatus: 'unchanged' });
  }
  if (req.method !== 'GET') return res.sendStatus(405);
  res.json({
    actor, code: b.booking_code, status: b.status, service: b.service, date:b.service_date,time:b.service_time,hours:b.hours,address:b.address,cleanerCompleted:!!b.cleaner_completed,customerCompleted:!!b.customer_completed,paid:!!b.stripe_paid,
    started: !!b[`${actor}_started`], completed: !!b[`${actor}_completed`],
    rated: actor === 'customer' ? !!b.cleaner_rating : !!b.customer_rating,
    card: await card(b), support: process.env.CLEANSURE_SUPPORT_PHONE || null
  });
}));
export default r;
