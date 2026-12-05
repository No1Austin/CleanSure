import ProfileRating from './ProfileRating.jsx';
import CleaningMonitor from './CleaningMonitor.jsx';
import { useEffect, useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import { ChevronRight, ChevronLeft, Mail, RefreshCw, ShieldCheck, House, CalendarDays, UserRound, Headphones } from 'lucide-react';
import './customer-portal.css';

const customerAuth = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'cleansure-customer-auth' }
});

export default function CustomerPortal() {
  const [monitorCode,setMonitorCode]=useState(null);
  const [view,setView]=useState("bookings");
  const [filter,setFilter]=useState("all");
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
    if (!session?.access_token) { setBookings([]); setMonitorCode(null); setReputation(null); return; }
    let active = true;
    setLoading(true);
    fetch('/api/customer/bookings', { headers: { Authorization: `Bearer ${session.access_token}` } })
      .then(async r => { const result = await r.json(); if (!r.ok) throw new Error(result.error || 'Unable to load bookings'); return result; })
      .then(result => { if (active) { setBookings(result.bookings || []); setReputation(result.reputation); setMessage(''); } })
      .catch(error => { if (active) setMessage(error.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [session?.access_token]);
  useEffect(()=>{if(monitorCode){document.querySelector('.cs-customer-detail')?.scrollIntoView({block:'start'});}},[monitorCode]);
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
        <div className="cs-customer-reputation" id="customer-profile"><span>Your reputation</span><ProfileRating rating={reputation}/></div>
        <div className="cs-customer-summary"><div><small>Total bookings</small><strong>{bookings.length}</strong></div><div><small>Active</small><strong>{bookings.filter(b=>!['completed','cancelled','canceled'].includes(b.status)).length}</strong></div><div><small>Completed</small><strong>{bookings.filter(b=>b.status==='completed').length}</strong></div></div>
        <div id="customer-bookings" className="cs-customer-list-heading"><h2>My bookings</h2><a href="/#booking">+ Book cleaning</a></div>
        <div className="cs-customer-filters">{['all','active','completed','cancelled'].map(f=><button key={f} aria-pressed={filter===f} onClick={()=>setFilter(f)}>{f}</button>)}</div>
        {loading ? <p role="status">Loading your bookings…</p> : <div className="cs-customer-table-scroll"><table className="cs-customer-table"><thead><tr><th>Booking / Service</th><th>Date / Time</th><th>Location</th><th>Status</th><th>Total</th><th>Details</th></tr></thead><tbody>{bookings.filter(b=>filter==='all'||(filter==='active'?!['completed','cancelled','canceled'].includes(b.status):filter==='cancelled'?['cancelled','canceled'].includes(b.status):b.status===filter)).map(b=><tr key={b.id} onClick={()=>setMonitorCode(b.booking_code)} className={monitorCode===b.booking_code?'selected':''}><td><button className="cs-booking-link" onClick={e=>{e.stopPropagation();setMonitorCode(b.booking_code)}}>{b.booking_code}</button><small>{b.service||'Cleaning'}</small></td><td>{b.service_date||'Pending'}<small>{b.service_time||''}</small></td><td>{b.service_city||'—'}</td><td><span className="cs-booking-status">{String(b.status||'Requested').replaceAll('_',' ')}</span></td><td>{b.estimated_total!=null&&Number.isFinite(Number(b.estimated_total))?new Intl.NumberFormat('en-CA',{style:'currency',currency:'CAD'}).format(Number(b.estimated_total)):'Pending'}</td><td><button className="cs-booking-link" aria-label={'View '+b.booking_code} onClick={e=>{e.stopPropagation();setMonitorCode(b.booking_code)}}><ChevronRight size={20}/></button></td></tr>)}</tbody></table>{!bookings.length&&<p className="cs-customer-no-results">No bookings found for your verified email.</p>}</div>}
        {monitorCode&&(()=>{const b=bookings.find(x=>x.booking_code===monitorCode);return b&&<section className="cs-customer-detail"><div className="cs-customer-list-heading"><h2>{b.booking_code} · Booking details</h2><button onClick={()=>setMonitorCode(null)}>Close</button></div><p>{b.service} · {b.service_date} {b.service_time} · {b.service_city}</p>{!['cancelled','canceled'].includes(b.status)?<CleaningMonitor key={monitorCode} code={monitorCode} accessToken={session.access_token} customer embedded/>:<p>{['cancelled','canceled'].includes(b.status)?'This booking has been cancelled.':'Cleaner details will appear once a cleaner has been assigned.'}</p>}</section>})()}
      <nav className="cs-customer-nav" aria-label="Customer navigation"><a href="/"><House size={22}/>Home</a><button aria-current={view==='bookings'?'page':undefined} onClick={()=>{setView('bookings');document.getElementById('customer-bookings')?.scrollIntoView({block:'start'})}}><CalendarDays size={22}/>Bookings</button><button aria-current={view==='profile'?'page':undefined} onClick={()=>{setView('profile');document.getElementById('customer-profile')?.scrollIntoView({block:'start'})}}><UserRound size={22}/>Profile</button><a href="mailto:support@cleansure.ca"><Headphones size={22}/>Support</a></nav></div>}

      {message && <p className="cs-customer-message" role="status">{message}</p>}
      <p className="cs-customer-help">Need help? <a href="mailto:support@cleansure.ca">support@cleansure.ca</a></p>
    </section>
  </main>;
}
