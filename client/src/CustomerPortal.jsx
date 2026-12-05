import ProfileRating from './ProfileRating.jsx';
import CleaningMonitor from './CleaningMonitor.jsx';
import { useEffect, useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import { CalendarDays, ChevronLeft, Mail, RefreshCw, ShieldCheck } from 'lucide-react';
import './customer-portal.css';

const customerAuth = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'cleansure-customer-auth' }
});

export default function CustomerPortal() {
  const [monitorCode,setMonitorCode]=useState(null);
  const [session, setSession] = useState(null);
  const [email, setEmail] = useState('');
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState('');
  const [reputation,setReputation]=useState(null);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    customerAuth.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: { subscription } } = customerAuth.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (!session?.access_token) { setBookings([]); return; }
    let active = true;
    setLoading(true);
    fetch('/api/customer/bookings', { headers: { Authorization: `Bearer ${session.access_token}` } })
      .then(async r => { const result = await r.json(); if (!r.ok) throw new Error(result.error || 'Unable to load bookings'); return result; })
      .then(result => { if (active) { setBookings(result.bookings || []); setReputation(result.reputation); setMessage(''); } })
      .catch(error => { if (active) setMessage(error.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [session?.access_token]);
  const sendLink = async (event) => {
    event.preventDefault(); setSending(true); setMessage('');
    const { error } = await customerAuth.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: `${window.location.origin}/?customerPortal=1` }
    });
    setMessage(error ? error.message : 'Check your email for a secure sign-in link.');
    setSending(false);
  };
  return <main className="cs-customer-page">
    <header className="cs-customer-header"><a href="/" aria-label="Back to CleanSure home"><ChevronLeft size={20}/> <strong>CleanSure</strong></a><span>My Bookings</span></header>
    <section className="cs-customer-wrap">
      <div className="cs-customer-intro"><span className="cs-customer-kicker">CUSTOMER PORTAL</span><h1>My Bookings</h1><p>See your cleaning appointments and booking history in one place.</p></div>
      {!session ? <form className="cs-customer-panel" onSubmit={sendLink}>
        <div className="cs-customer-icon"><Mail size={26}/></div><h2>Sign in securely</h2><p>Enter the email you used to book. We'll send you a sign-in link — no password needed.</p>
        <label htmlFor="cs-customer-email">Email address</label><input id="cs-customer-email" type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" />
        <button type="submit" disabled={sending}>{sending ? 'Sending…' : 'Email me a sign-in link'}</button>
        <small><ShieldCheck size={15}/> Only bookings linked to your verified email are shown.</small>
      </form> : <div className="cs-customer-content">
        <div className="cs-customer-toolbar"><span>Signed in as <strong>{session.user.email}</strong></span><button type="button" onClick={() => customerAuth.auth.signOut()}>Sign out</button></div>
        <section className="cs-customer-panel"><h2>Your reputation</h2><ProfileRating rating={reputation} detail/></section>{loading ? <p role="status">Loading your bookings…</p> : bookings.length ? <div className="cs-customer-grid">{bookings.map(b => <article className="cs-customer-booking" key={b.id}>
          <div className="cs-customer-booking-top"><strong>{b.booking_code || 'Cleaning booking'}</strong><span>{b.status || 'Requested'}</span></div>
          <h2>{String(b.service || 'Cleaning').replace(/\b\w/g, c => c.toUpperCase())}</h2>
          <p><CalendarDays size={17}/> {b.service_date || 'Date pending'} {b.service_time || ''}</p><p>{b.service_city || 'Waterloo Region'}</p>
          {['assigned','in_progress','completed'].includes(b.status)&&<button onClick={()=>setMonitorCode(b.booking_code)}>Monitor cleaning</button>}<div className="cs-customer-booking-bottom"><span>Estimated total</span><strong>{typeof b.estimated_total === 'number' ? new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD' }).format(b.estimated_total) : 'Pending'}</strong></div>
        </article>)}</div> : <div className="cs-customer-empty"><RefreshCw size={26}/><h2>No bookings found yet</h2><p>Bookings made with this verified email will appear here. If you booked with another email, contact support.</p><a href="/#booking">Book a cleaning</a></div>}
      </div>}
      {session&&monitorCode&&<><button onClick={()=>setMonitorCode(null)}>Close monitoring</button><CleaningMonitor code={monitorCode} accessToken={session.access_token} customer embedded/></>}
      {message && <p className="cs-customer-message" role="status">{message}</p>}
      <p className="cs-customer-help">Need help? <a href="mailto:support@cleansure.ca">support@cleansure.ca</a></p>
    </section>
  </main>;
}
