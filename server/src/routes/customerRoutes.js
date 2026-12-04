import { Router } from 'express';
import { authClient, supabase } from '../lib/supabase.js';

const router = Router();

// The identity comes exclusively from a verified Supabase access token.
router.get('/bookings', async (req, res) => {
  const token = /^Bearer (.+)$/i.exec(req.headers.authorization || '')?.[1];
  if (!token) return res.status(401).json({ error: 'Sign in to see your bookings.' });
  try {
    const { data: { user }, error: authError } = await authClient.auth.getUser(token);
    if (authError || !user?.email || !user.email_confirmed_at) {
      return res.status(401).json({ error: 'Please verify your email and sign in.' });
    }
    // Guest bookings are linked by verified email, never by user-submitted IDs.
    const { data, error } = await supabase.from('bookings')
      .select('id,booking_code,service,service_date,service_time,service_city,status,estimated_total,created_at')
      .ilike('customer_email', user.email.trim().replace(/[\\%_]/g, '\\$&'))
      .order('created_at', { ascending: false }).limit(100);
    if (error) throw error;
    return res.json({ bookings: data || [] });
  } catch (error) {
    console.error('Customer bookings failed:', error?.message);
    return res.status(500).json({ error: 'Unable to load bookings right now.' });
  }
});

export default router;
