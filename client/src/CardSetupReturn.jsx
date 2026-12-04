import {useEffect,useState} from 'react';
import {CheckCircle2,ShieldCheck,Mail,Sparkles,X,ArrowRight} from 'lucide-react';
import './card-setup-return.css';
export default function CardSetupReturn(){
 const params=new URLSearchParams(location.search);
 const cancelled=params.get('card_setup')==='cancelled';
 const sessionId=params.get('session_id');
 const [status,setStatus]=useState(cancelled?'cancelled':'checking');
 const [open,setOpen]=useState(false);
 const [attempt,setAttempt]=useState(0);
 useEffect(()=>{
  if(cancelled)return;
  if(!sessionId){setStatus('pending');return;}
  const controller=new AbortController();
  setStatus('checking');
  const timer=setTimeout(()=>controller.abort(),12000);
  fetch('/api/bookings/card-setup-status',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({sessionId}),signal:controller.signal,cache:'no-store'})
   .then(async r=>{if(!r.ok)throw Error('Verification unavailable');return r.json()})
   .then(data=>{if(!controller.signal.aborted)setStatus(data.confirmed===true?'confirmed':'pending')})
   .catch(()=>{setStatus('pending')}).finally(()=>clearTimeout(timer));
  return ()=>{clearTimeout(timer);controller.abort()};
 },[cancelled,sessionId,attempt]);
 useEffect(()=>{if(status!=='confirmed')return;const timer=setTimeout(()=>setOpen(true),2500);return ()=>clearTimeout(timer)},[status]);
 useEffect(()=>{if(!open)return;const listener=e=>{if(e.key==='Escape')setOpen(false)};window.addEventListener('keydown',listener);return ()=>window.removeEventListener('keydown',listener)},[open]);
 const confirmed=status==='confirmed';
 return <main className="cs-return"><section className="cs-return-card" aria-live="polite"><a className="cs-return-brand" href="/">CleanSure</a><div className="cs-return-icon">{confirmed?<CheckCircle2 size={42}/>:<ShieldCheck size={42}/>}</div><h1>{confirmed?"Congratulations! You're booked.":cancelled?'Card setup cancelled':status==='checking'?'Verifying your booking…':'Your booking request is being verified'}</h1><p>{confirmed?'Your cleaning request has been received. We will match you with an available cleaner in your area.':cancelled?'Your card setup was cancelled. Contact support if you need help completing your booking.':'We have received your return from Stripe. We cannot confirm your booking until our server verifies your payment setup. Please do not submit another booking.'}</p><div className="cs-return-note"><ShieldCheck size={24}/><div><strong>Book now. Pay after cleaning.</strong><p>No cleaning payment is collected at booking. Your agreed amount is charged after verified completion.</p></div></div>{!cancelled&&<><div className="cs-return-note"><Mail size={24}/><div><strong>Stay informed</strong><p>Once your booking is confirmed, we will send updates to your email, including your cleaner’s details when assigned. You can also check your booking in your own CleanSure dashboard.</p></div></div><a className="cs-gopro-primary" href="/?customerPortal=1">Go to my dashboard <ArrowRight size={18}/></a>{status==='pending'&&<button className="cs-gopro-later" onClick={()=>setAttempt(n=>n+1)}>Check confirmation again</button>}</>}<a href="/">Return home</a><a href="mailto:support@cleansure.ca">Contact support</a></section>{open&&<div className="cs-gopro-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setOpen(false)}}><section className="cs-gopro-dialog" role="dialog" aria-modal="true" aria-labelledby="return-gopro-title"><button autoFocus className="cs-gopro-close" aria-label="Close invitation" onClick={()=>setOpen(false)}><X size={22}/></button><div className="cs-gopro-symbol"><Sparkles size={30}/></div><h2 id="return-gopro-title">Go Pro!</h2><h3>Create your free CleanSure account</h3><p>Monitor your cleaning, check booking updates and view your booking history from your own dashboard.</p><a className="cs-gopro-primary" href="/?customerPortal=1">Create account / Sign in <ArrowRight size={18}/></a><button className="cs-gopro-later" onClick={()=>setOpen(false)}>No thanks, keep me updated by email</button><small>Your booking is not affected by this choice.</small></section></div>}</main>;
}
