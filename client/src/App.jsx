import CardSetupReturn from "./CardSetupReturn.jsx";
import PasswordInput from "./PasswordInput.jsx";
import {SiteFooter,LegalPage,isLegalPath} from "./LegalFooter.jsx";
import { createPortal } from 'react-dom';
import CustomerPortal from "./CustomerPortal.jsx";
import CleanerDashboard from './CleanerDashboard.jsx';
import CleaningMonitor from './CleaningMonitor.jsx';
import CrmDashboard from './CrmDashboard.jsx';
import { createClient } from '@supabase/supabase-js';
import JobOfferPage, {JobDetails} from './JobOfferPage.jsx';
import { useEffect, useState } from 'react';
import { ArrowRight, Menu, X, ShieldCheck, Sparkles, Clock3, House, Building2, KeyRound, Star, CheckCircle2, Phone, CalendarDays, UserRound } from 'lucide-react';
import './index.css';
import './homepage-responsive.css';
import './cleaner-onboarding.css';
import './cleaner-signup-link.css';
import './cleansure-homepage.css';
import './gopro-invite.css';
import './stage9-consent.css';
import './mobile-experience.css';
const recoveryClient = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY,
  { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: !new URLSearchParams(window.location.search).has('adminPortal'),
    storageKey: 'cleansure-cleaner-recovery' } }
);
const heroSlides = [
  { image: "/images/hero/residential.webp", eyebrow: "RESIDENTIAL CLEANING", heading: "A cleaner home.", accent: "A happier life.", description: "Enjoy a fresh, comfortable home with residential and deep cleaning across Kitchener, Waterloo and Cambridge." },
  { image: "/images/hero/commercial.webp", eyebrow: "COMMERCIAL CLEANING", heading: "A cleaner workspace.", accent: "A better workday.", description: "Professional cleaning for offices and workplaces, with convenient scheduling and easy online quotes." },
  { image: "/images/hero/move-out.webp", eyebrow: "MOVE-IN & MOVE-OUT CLEANING", heading: "A fresh start.", accent: "A spotless space.", description: "Move with confidence. We clean the space while you focus on your next chapter." },
];
const services = [
  { icon: House, href: '/residential-cleaning.html', title: 'Residential Cleaning', text: 'Reliable, detailed cleaning that keeps your home feeling fresh.' },
  { icon: Sparkles, href: '/deep-cleaning.html', title: 'Deep Cleaning', text: 'Extra attention to the spaces that need a thorough refresh.' },
  { icon: KeyRound, href: '/move-out-cleaning.html', title: 'Move-In & Move-Out', text: 'A fresh start for your next home or the next occupant.' },
  { icon: Building2, href: '/commercial-cleaning.html', title: 'Commercial Cleaning', text: 'Professional cleaning solutions for workplaces and offices.' },
];
function CleaningBubbles() {
  const [bubbles] = useState(() => Array.from({ length: 6 }, (_, i) => ({
    x: 5 + (i * 100 / 6 + Math.random() * 8) % 85,
    size: 38 + Math.random() * 48,
    duration: 4 + Math.random() * 2,
    y: 15 + Math.random() * 72,
    delay: -((i + 0.5) / 6) * 5,
    drift: Math.random() * 50 - 25,
    tint: ['220, 230, 235', '95, 180, 245', '245, 150, 190', '110, 210, 165', '180, 150, 240', '75, 205, 215'][i],
  })));
  return createPortal(<div className="cs-rainbow-bubbles" aria-hidden="true">
    {bubbles.map((b, i) => <span key={i} onAnimationIteration={(event) => {
      if (event.animationName !== 'cs-bubble-pop') return;
      event.currentTarget.style.setProperty('--x', `${5 + Math.random() * 85}%`);
      event.currentTarget.style.setProperty('--y', `${15 + Math.random() * 72}%`);
    }} style={{
      '--x': `${b.x}%`, '--y': `${b.y}%`, '--s': `${b.size}px`, '--d': `${b.duration}s`,
      '--delay': `${b.delay}s`, '--drift': `${b.drift}px`, '--tint': b.tint,
    }}/>) }
  </div>, document.body);
}

export default function App() {
 const [menuOpen, setMenuOpen] = useState(false);
 const [mobileBookingMenuOpen,setMobileBookingMenuOpen] = useState(false);
 const [heroIndex,setHeroIndex] = useState(0);
 useEffect(() => {
   // Always advance the slideshow. Reduced-motion preferences are handled by CSS.
   const timer = window.setInterval(() => {
     setHeroIndex((current) => (current + 1) % heroSlides.length);
   }, 3000);
   return () => window.clearInterval(timer);
 }, []);
 const [quoteStage,setQuoteStage] = useState('details');
 const [quotePostal,setQuotePostal] = useState('');
 const [quoteError,setQuoteError] = useState('');
 const [step,setStep] = useState(0);
 const [booking,setBooking] = useState({service:'residential',property:'house',address:'',bedrooms:'2',bathrooms:'1',date:'',time:'09:00',hours:'3',cleaners:'1',pets:'no',lastCleaned:'',city:'',nickname:'',supplies:'customer',notes:'',name:'',email:'',phone:''});
 const [bookingResult,setBookingResult] = useState('');
 const [bookingBusy,setBookingBusy] = useState(false);
 const [bookingSuccess,setBookingSuccess] = useState(null);
 const [goProOpen,setGoProOpen] = useState(false);
 const [priceModalOpen,setPriceModalOpen] = useState(false);
 const [priceAccepted,setPriceAccepted] = useState(false);
 const [paymentConsent,setPaymentConsent] = useState(false);
 const [acceptedQuoteKey,setAcceptedQuoteKey] = useState('');
 const [promoInput,setPromoInput]=useState('');
 const [promo,setPromo]=useState(null);
 const [promoError,setPromoError]=useState('');
 const [promoBusy,setPromoBusy]=useState(false);
 const baseKey=`${booking.pets}:${booking.lastCleaned}:${booking.hours}:${booking.cleaners}`;
 const activePromo=promo?.baseKey===baseKey?promo:null;
 const applyPromo=async()=>{setPromoBusy(true);setPromoError('');try{const response=await fetch('/api/bookings/promotion-quote',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code:promoInput,hours:booking.hours,cleaners:booking.cleaners,pets:booking.pets,lastCleaned:booking.lastCleaned})});const data=await response.json();if(!response.ok)throw new Error(data.error||'Promotion unavailable');setPromo({...data,baseKey});setPriceAccepted(false);setAcceptedQuoteKey('');}catch(e){setPromoError(e.message);}finally{setPromoBusy(false);}};
 const quoteKey = `${booking.pets}:${booking.lastCleaned}:${booking.hours}:${booking.cleaners}:${activePromo?.code||''}:${activePromo?.discountCents||0}`;
 const rate = 35 + Number(booking.pets==='yes') + Number(booking.lastCleaned==='over_week');
 const subtotal = rate * Number(booking.hours) * Number(booking.cleaners) - (activePromo?.discountCents||0)/100;
 const hst = Math.round(subtotal * 13) / 100;
 const total = subtotal + hst;
 const cad = n => new Intl.NumberFormat('en-CA',{style:'currency',currency:'CAD'}).format(n);
 const priceIsAccepted = priceAccepted && acceptedQuoteKey === quoteKey;
 const [photos,setPhotos] = useState([]);
 const [photoError,setPhotoError] = useState('');
 const choosePhotos=(e)=>{const incoming=Array.from(e.target.files||[]);e.target.value='';const combined=[...photos,...incoming];if(combined.length>5){setPhotoError('Choose up to 5 photos.');return;}if(combined.some(f=>!['image/jpeg','image/png','image/webp'].includes(f.type)||f.size>5*1024*1024)){setPhotoError('Only JPG, PNG or WebP files up to 5 MB each are accepted.');return;}setPhotoError('');setPhotos(combined);};
 const [joinOpen,setJoinOpen] = useState(() => new URLSearchParams(window.location.search).get("applyCleaner") === "1");
 const [joinResult,setJoinResult] = useState('');
 const [joinBusy,setJoinBusy] = useState(false);
 const update=(e)=>{const {name,value}=e.target;setBooking(p=>({...p,[name]:value}));if(['pets','lastCleaned','hours','cleaners'].includes(name)){setPriceAccepted(false);setAcceptedQuoteKey('');}};
 const field=(label,name,type='text',opts=null)=> <label className="form-field">{label}{opts?<select name={name} value={booking[name]} onChange={update} required>{opts.map(([v,l])=><option value={v} key={v}>{l}</option>)}</select>:<input name={name} type={type} value={booking[name]} onChange={update} required min={type==='date'?new Date().toLocaleDateString('en-CA'):undefined}/>}</label>;
 const sendBooking=async(e)=>{
  e.preventDefault();
  if(bookingBusy || bookingSuccess) return;
  if(!priceIsAccepted){setBookingResult('Please accept the estimated price before submitting.');setPriceModalOpen(true);return;}
  if(!paymentConsent){setBookingResult('Please authorize saving your card and charging the agreed total when your cleaner completes the job.');return;}
  setBookingBusy(true);
  setBookingResult('');
  try {
   const form=new FormData();
   Object.entries(booking).forEach(([key,value])=>form.append(key,value));
   if(activePromo)form.append('promoCode',activePromo.code);
   form.append('quoteAccepted','true');form.append('acceptedTotalCents',String(Math.round(total*100)));
   form.append('paymentConsent',paymentConsent?'true':'false');
   photos.forEach(file=>form.append('photos',file));
   const response=await fetch('/api/bookings',{method:'POST',body:form});
   const data=await response.json();
   if(!response.ok) throw new Error(data.error||'Unable to submit booking');
   if(data.checkoutUrl){window.csTrack?.('begin_checkout');location.assign(data.checkoutUrl);return;}
   throw new Error('Secure card setup was not available. Your booking has not been authorized. Contact support.');
   window.csTrack?.('booking_request_submitted');
   setBookingSuccess({
    code:data.bookingCode||'Pending',
    photoCount:data.photoCount??photos.length,
    total:data.estimate?.total??total
   });
   setGoProOpen(true);
   // Invite only after a successful saved booking request. Checkout redirects require separate server-verified payment setup.
  } catch(err) {
   setBookingResult(`Booking not submitted: ${err.message}`);
  } finally {
   setBookingBusy(false);
  }
 };
 const startNewBooking=()=>{
  setPromo(null);setPromoInput('');setPromoError('');
  setGoProOpen(false);
  setBookingSuccess(null);
  setBookingResult('');
  setPhotos([]);
  setPhotoError('');
  setStep(0);
  setPriceAccepted(false);
  setAcceptedQuoteKey('');
  setBooking({service:'residential',property:'house',address:'',bedrooms:'2',bathrooms:'1',date:'',time:'09:00',hours:'3',cleaners:'1',pets:'no',lastCleaned:'',city:'',nickname:'',supplies:'customer',notes:'',name:'',email:'',phone:''});
 };
 const sendJoin=async(e)=>{
  e.preventDefault();
  if(joinBusy)return;
  const formElement=e.currentTarget;
  setJoinBusy(true);setJoinResult('');
  try{
   const form=new FormData(formElement);
   form.set('equipment',JSON.stringify(form.getAll('equipmentItem')));
   form.delete('equipmentItem');
   form.set('consent',formElement.elements.namedItem('consent').checked?'true':'false');
   form.set('termsAccepted',formElement.elements.namedItem('termsAccepted').checked?'true':'false');
   const response=await fetch('/api/cleaner-applications',{method:'POST',body:form});
   const result=await response.json();
   if(!response.ok)throw new Error(result.error||'Unable to submit application');
   window.csTrack?.('cleaner_application');
   setJoinResult('Application received! CleanSure will review your application. Please check your email for registration details when our team contacts you. If we are hiring, an admin may call you.');formElement.reset();
  }catch(error){setJoinResult(`Application not submitted: ${error.message}`);}
  finally{setJoinBusy(false);}
 };
 if (isLegalPath(window.location.pathname)) return <LegalPage slug={window.location.pathname.replace(/^\/|\/$/g,'')}/>;
 if (new URLSearchParams(window.location.search).has('customerPortal')) return <CustomerPortal/>;
 if (new URLSearchParams(window.location.search).has('adminPortal')) return <CrmDashboard/>;
 if (location.hash.startsWith('#monitor=')) return <main className="crm-login"><CleaningMonitor/></main>;
 if (new URLSearchParams(window.location.search).has('card_setup')) return <CardSetupReturn/>;
 if (new URLSearchParams(window.location.search).has('payment')) return <main className="crm-login"><section className="crm-login-card"><h1>Payment status</h1><p>{new URLSearchParams(location.search).get('payment')==='received'?'Payment submitted. CleanSure verifies payment before dispatch.':'Checkout cancelled. No job will be dispatched without verified payment.'}</p><a href="/">Return home</a></section></main>;
 if (new URLSearchParams(window.location.search).has('jobOffer')) return <JobOfferPage/>;
 if (new URLSearchParams(window.location.search).has('cleanerInvite') || new URLSearchParams(window.location.search).has('cleanerPortal')) return <CleanerPortal/>;
 return <div className="cs-public">
  <CleaningBubbles/>
  <header className="site-header"><div className="container nav">
    <a href="#home" className="brand" aria-label="CleanSure home">Clean<span>Sure</span></a>
    <button className="menu-toggle" aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-expanded={menuOpen} onClick={()=>setMenuOpen(!menuOpen)}>{menuOpen?<X/>:<Menu/>}</button>
    <nav className={menuOpen?'nav-links open':'nav-links'} aria-label="Main navigation" onClick={()=>setMenuOpen(false)}><a href="#services">Our Services</a><a href="#why-us">Why CleanSure</a><a href="#team">Join Our Team</a><a href="/?customerPortal=1">My Bookings</a><a href="/?cleanerPortal=1">Cleaner Login</a><a className="button button-small" href="#quote">Get a Quote in Minutes <ArrowRight size={17}/></a></nav>
  </div></header>
  <main id="home">
    {goProOpen && bookingSuccess && createPortal(<div className="cs-gopro-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setGoProOpen(false);}}><section className="cs-gopro-dialog" role="dialog" aria-modal="true" aria-labelledby="cs-gopro-title" aria-describedby="cs-gopro-desc"><button type="button" className="cs-gopro-close" aria-label="Close invitation" onClick={()=>setGoProOpen(false)}><X size={22}/></button><div className="cs-gopro-symbol" aria-hidden="true"><Sparkles size={30}/></div><span className="cs-gopro-eyebrow">YOUR CLEANING, YOUR WAY</span><h2 id="cs-gopro-title">GoPro!</h2><h3>Create your free CleanSure account</h3><p id="cs-gopro-desc">Keep all your bookings in one place, check appointment progress and make future bookings easier. Your booking request is already saved.</p><a className="cs-gopro-primary" href="/?customerPortal=1">Manage My Bookings <ArrowRight size={18}/></a><button type="button" className="cs-gopro-later" onClick={()=>setGoProOpen(false)}>Maybe later</button><small>No subscription or payment required to create an account.</small></section></div>, document.body)}
    <section className="cs-mobile-landing" aria-label="CleanSure mobile welcome">
      <div className="cs-mobile-landing-photo"><img src="/images/hero/residential.webp" alt="Fresh and comfortable living space" fetchPriority="high" /></div>
      <div className="cs-mobile-landing-content">
        <div className="cs-mobile-location"><ShieldCheck size={15}/> Professional cleaning in Waterloo Region</div>
        <h1>Your trusted <em>cleaning partner.</em></h1>
        <p>Book trusted cleaning services for your home, office or next move. Simple quotes, flexible scheduling.</p>
        <a href="#quote" className="cs-mobile-primary">Get my free quote <ArrowRight size={20}/></a>
        <a href="#mobile-services" className="cs-mobile-secondary">Explore cleaning services <ArrowRight size={17}/></a>
      </div>
    </section>
    <section className="cs-mobile-service-picker" id="mobile-services" aria-labelledby="mobile-services-title"><div className="cs-mobile-section-head"><span>OUR SERVICES</span><h2 id="mobile-services-title">What needs cleaning?</h2></div><div className="cs-mobile-service-list">{services.map(({icon:Icon,title,text,href})=><a href={href} className="cs-mobile-service-row" key={title}><span className="cs-mobile-service-icon"><Icon size={23}/></span><span><strong>{title}</strong><small>{text}</small></span><ArrowRight size={19}/></a>)}</div></section>
    <section className="hero cs-hero-slider" aria-labelledby="hero-title">
      <div className="cs-hero-images" aria-hidden="true">{heroSlides.map((slide,i)=><img key={slide.image} className={`cs-hero-image ${i===heroIndex?'is-active':''}`} src={slide.image} alt="" loading={i===0?'eager':'lazy'} fetchPriority={i===0?'high':'auto'}/>)}</div>
      <div className="cs-hero-overlay" aria-hidden="true"/>
      <div className="container hero-content cs-hero-content">
        <span key={`eyebrow-${heroIndex}`} className="eyebrow light cs-hero-copy-in">{heroSlides[heroIndex].eyebrow}</span>
        <h1 key={`heading-${heroIndex}`} className="cs-hero-copy-in" id="hero-title">{heroSlides[heroIndex].heading}<br/><em>{heroSlides[heroIndex].accent}</em></h1>
        <p key={`description-${heroIndex}`} className="cs-hero-copy-in">{heroSlides[heroIndex].description}</p>
        <div className="hero-actions"><a className="button button-light" href="#quote">Get a Free Quote <ArrowRight size={19}/></a><a className="button button-outline" href="#services">Explore Services</a></div>
        <div className="hero-trust"><span><ShieldCheck size={19}/> Safety-minded service</span><span><Clock3 size={19}/> Convenient scheduling</span></div>
        <div className="cs-hero-controls" aria-label="Homepage slides">{heroSlides.map((slide,i)=><button type="button" key={slide.image} className={`cs-hero-dot ${i===heroIndex?'is-active':''}`} aria-label={`Show slide ${i+1}: ${slide.eyebrow}`} aria-current={i===heroIndex?'true':undefined} onClick={()=>setHeroIndex(i)}/>)}</div>
      </div>
    </section>
    <section className="intro"><div className="container intro-inner"><span><Star size={18} fill="currentColor"/> Thoughtful service</span><span><ShieldCheck size={19}/> Cleaner identity verification planned</span><span><CheckCircle2 size={19}/> Easy online booking</span></div></section>
    <section className="section" id="services"><div className="container"><div className="section-head"><div><span className="eyebrow">WHAT WE DO</span><h2>Cleaning for every kind of space.</h2></div><p>From routine upkeep to a complete refresh, choose the service that fits your space and schedule.</p></div><div className="service-grid">{services.map(({icon:Icon,title,text,href})=><article className="service-card" key={title}><div className="cs-service-photo"><img src={`/images/services/${title.startsWith("Residential")?"residential":title.startsWith("Deep")?"deep":title.startsWith("Move")?"move":"commercial"}.webp`} alt={`${title} service by CleanSure`} loading="lazy" decoding="async"/></div><h3><a href={href}>{title}</a></h3><p>{text}</p><a href="#booking" onClick={()=>setBooking(p=>({...p,service:title.includes("Deep")?"deep":title.includes("Move")?"move":title.includes("Commercial")?"commercial":"residential"}))}>Book this service <ArrowRight size={17}/></a></article>)}</div></div></section>
    <section className="section why" id="why-us"><div className="container why-layout"><div><span className="eyebrow">THE CLEANSURE DIFFERENCE</span><h2>More than clean.<br/>Confidence in every visit.</h2><p>We’re designing a straightforward cleaning experience with clear service details, reliable communication, and customer-focused support.</p><a className="button" href="#booking">Get Started <ArrowRight size={18}/></a></div><div className="why-list"><div><ShieldCheck/><div><h3>Trust comes first</h3><p>Our planned cleaner verification process helps customers know who is arriving.</p></div></div><div><Clock3/><div><h3>Designed around your schedule</h3><p>Choose a preferred date, time, and service duration.</p></div></div><div><Sparkles/><div><h3>Attention to the details</h3><p>Share your cleaning needs, pets, product preferences, and special instructions.</p></div></div></div></div></section>
    <section className="cs-quote-section" id="quote" aria-labelledby="cs-quote-heading"><div className="container cs-quote-layout">
      <div className="cs-quote-intro"><span className="eyebrow">FREE INSTANT ESTIMATE</span><h2 id="cs-quote-heading">Get a cleaning quote in minutes.</h2><p>Tell us where and what you need cleaned. See an estimated price before sharing contact or card details.</p><p className="cs-quote-note">No credit card required for a quote. Final pricing and availability are confirmed during booking.</p></div>
      <div className="cs-quote-card">
      {quoteStage==='details' ? <form onSubmit={e=>{e.preventDefault();if(!/^[A-Za-z]\d[A-Za-z][ -]?\d[A-Za-z]\d$/.test(quotePostal.trim())){setQuoteError('Enter a valid Canadian postal code, for example N2G 1A1.');return;}if(!booking.city||!booking.lastCleaned){setQuoteError('Choose your city and when the property was last cleaned.');return;}setQuoteError('');setQuoteStage('result');window.csTrack?.('quote_viewed');}}>
      <h3>Your cleaning details</h3><div className="cs-quote-fields">
      <label className="form-field">Postal code<input type="text" value={quotePostal} onChange={e=>{setQuotePostal(e.target.value.toUpperCase());setQuoteError('');}} placeholder="N2G 1A1" autoComplete="postal-code" maxLength={7} required/></label>
      <label className="form-field">City<select value={booking.city} onChange={update} name="city" required><option value="">Select city</option><option>Kitchener</option><option>Waterloo</option><option>Cambridge</option><option>Guelph</option><option value="Other">Other</option></select></label>
      <label className="form-field">Cleaning service<select name="service" value={booking.service} onChange={update}><option value="residential">Residential cleaning</option><option value="deep">Deep cleaning</option><option value="move">Move-in / move-out</option><option value="commercial">Commercial cleaning</option><option value="other">Other</option></select></label>
      <label className="form-field">Property type<select name="property" value={booking.property} onChange={update}><option value="house">House</option><option value="apartment">Apartment / condo</option><option value="office">Office / business</option><option value="other">Other</option></select></label>
      <label className="form-field">Hours of cleaning<select name="hours" value={booking.hours} onChange={update}>{[2,3,4,5,6,8].map(h=><option value={h} key={h}>{h} hours</option>)}</select></label>
      <label className="form-field">Number of cleaners<select name="cleaners" value={booking.cleaners} onChange={update}>{[1,2,3,4].map(n=><option value={n} key={n}>{n} {n===1?'cleaner':'cleaners'}</option>)}</select></label>
      <label className="form-field">Last cleaned<select name="lastCleaned" value={booking.lastCleaned} onChange={update} required><option value="">Select an option</option><option value="within_week">Within the last 7 days</option><option value="over_week">More than 7 days ago</option></select></label>
      <label className="form-field">Pets present?<select name="pets" value={booking.pets} onChange={update}><option value="no">No</option><option value="yes">Yes</option></select></label>
      <label className="form-field">Cleaning supplies<select name="supplies" value={booking.supplies} onChange={update}><option value="customer">I will provide supplies</option><option value="company">CleanSure should bring supplies</option></select></label>
      </div>{quoteError&&<p role="alert" className="form-status">{quoteError}</p>}<button className="button cs-quote-button" type="submit">See my free quote <ArrowRight size={18}/></button></form> :
      <div className="cs-quote-result" aria-live="polite"><span className="eyebrow">YOUR ESTIMATED PRICE</span><h3>{cad(total)} <small>CAD including HST</small></h3><p>For {booking.cleaners} cleaner(s) × {booking.hours} hours in {booking.city} ({quotePostal.toUpperCase()}).</p><div className="cs-quote-breakdown"><div><span>Cleaning subtotal</span><strong>{cad(subtotal)}</strong></div><div><span>Estimated HST (13%)</span><strong>{cad(hst)}</strong></div><div><span>Estimated total</span><strong>{cad(total)}</strong></div></div><p className="cs-quote-note">Estimate based on your selections, not a service-availability confirmation. No card is needed to view this price. Promotional discounts, if eligible, can be applied during booking.</p><div className="cs-quote-actions"><button className="button button-secondary" type="button" onClick={()=>setQuoteStage('details')}>Edit quote</button><button className="button" type="button" onClick={()=>{setStep(0);setPriceAccepted(false);setAcceptedQuoteKey('');document.getElementById('booking')?.scrollIntoView({behavior:'smooth',block:'start'});}}>Book now <ArrowRight size={18}/></button></div></div>}
      </div></div></section>
    <section className="section booking-section" id="booking"><div className="container booking-layout"><div className="booking-aside"><span className="eyebrow">BOOK WITH CONFIDENCE</span><h2>Let's make your space shine.</h2><p>Tell us what you need in four simple steps. Review your quote and securely save your card. You will be charged after your cleaner completes the job.</p><div className="booking-aside-image" role="img" aria-label="CleanSure cleaning team"/></div><div className="booking-card"><div className="booking-progress-label">Step {step+1} of 4 · {['Your space','Schedule','Contact','Review'][step]}</div><div className="booking-track"><div style={{width:`${(step+1)*25}%`}}/></div>{bookingSuccess ? <div className="booking-success" role="status" aria-live="polite"><CheckCircle2 size={46} aria-hidden="true"/><h3>Booking request received!</h3><p>Your cleaning request has been submitted successfully.</p><p><strong>Reference: {bookingSuccess.code}</strong></p><p><strong>Estimated total: {cad(bookingSuccess.total)}</strong> including HST</p><p>{bookingSuccess.photoCount} {bookingSuccess.photoCount===1?'photo':'photos'} attached</p><p>We’ll contact you to confirm availability and your appointment. No payment has been collected.</p><button className="button" type="button" onClick={startNewBooking}>Start another booking</button></div> : <><h3>{['Tell us about your space','Choose your schedule','How can we reach you?','Review your request'][step]}</h3><form onSubmit={sendBooking}>
    <div className="booking-fields" hidden={step!==0}>{field('Cleaning service','service','text',[['residential','Residential cleaning'],['deep','Deep cleaning'],['move','Move-in / move-out'],['commercial','Commercial cleaning'],['other','Other']])}{field('Property type','property','text',[['house','House'],['apartment','Apartment / condo'],['office','Office / business'],['other','Other']])}{field('Service address','address')}{field('City / municipality','city','text',[['','Select city'],['Kitchener','Kitchener'],['Waterloo','Waterloo'],['Cambridge','Cambridge'],['Guelph','Guelph'],['Other','Other']])}{field('Bedrooms','bedrooms','text',[['0','Studio / none'],['1','1'],['2','2'],['3','3'],['4','4'],['5','5+']])}{field('Bathrooms','bathrooms','text',[['1','1'],['2','2'],['3','3'],['4','4+']])}</div>
    <div className="booking-photo-panel" hidden={step!==0}><label className="form-field full" htmlFor="property-photos">Upload a few pictures of the rooms or places to be cleaned</label><p className="form-note">Add up to 5 photos (JPG, PNG or WebP, maximum 5 MB each). Please avoid people, documents and sensitive details.</p><input id="property-photos" className="photo-input" type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={choosePhotos} aria-describedby="photo-help"/><p id="photo-help" className="form-note">Photos are shared only with authorized CleanSure staff for booking coordination.</p>{photoError&&<p className="form-status" role="alert">{photoError}</p>}<p className="form-note" aria-live="polite">{photos.length} {photos.length===1?'photo':'photos'} selected</p><div className="photo-preview-grid">{photos.map((file,i)=><PhotoPreview key={`${file.name}-${file.lastModified}-${i}`} file={file} onRemove={()=>setPhotos(prev=>prev.filter((_,j)=>j!==i))}/>)}</div></div>
     <div className="booking-fields" hidden={step!==1}>{field('Preferred date','date','date')}{field('Preferred time','time','time')}{field('Estimated hours','hours','text',[['2','2 hours'],['3','3 hours'],['4','4 hours'],['5','5 hours'],['6','6 hours'],['8','8 hours']])}{field('Number of cleaners','cleaners','text',[['1','1'],['2','2'],['3','3'],['4','4']])}{field('When was the property last cleaned?','lastCleaned','text',[['','Select an option'],['within_week','Within the last 7 days'],['over_week','More than 7 days ago']])}{field('Pets present?','pets','text',[['no','No'],['yes','Yes']])}{field('Cleaning materials','supplies','text',[['customer','I will provide'],['company','CleanSure should bring supplies']])}<label className="form-field full">Allergies, sensitivities or special instructions<textarea name="notes" rows="3" value={booking.notes} onChange={update}/></label></div>
    <div className="booking-fields" hidden={step!==2}>{field('Full name','name')}{field('Preferred nickname for cleaner','nickname')}{field('Email address','email','email')}{field('Phone number','phone','tel')}<p className="form-note full">Your contact details will be used only to coordinate your request.</p></div>
    {step===3&&<div className="booking-review">{[['Service',booking.service],['Address',booking.address],['Date and time',`${booking.date} at ${booking.time}`],['Duration',`${booking.hours} hours · ${booking.cleaners} cleaner(s)`],['Supplies',booking.supplies==='company'?'CleanSure provides':'Customer provides'],['Customer',booking.name],['Email',booking.email],['Phone',booking.phone],['Property photos',`${photos.length} ${photos.length===1?'photo':'photos'} attached`]].map(([k,v])=><div key={k}><span>{k}</span><strong>{v}</strong></div>)}<div className="review-price"><div><span>Hourly rate per cleaner</span><strong>{cad(rate)}</strong></div><div><span>Subtotal ({booking.cleaners} cleaner(s) × {booking.hours} hours)</span><strong>{cad(subtotal)}</strong></div><div><span>HST (13%)</span><strong>{cad(hst)}</strong></div><div className="review-total"><span>Estimated total</span><strong>{cad(total)}</strong></div><p className="form-note">Estimate accepted. No cleaning payment is collected at booking. Your saved card will be charged the agreed total when your assigned cleaner marks the job completed. Any additional charges require your approval.</p></div></div>}
    {step===3&&<fieldset className="cs-payment-consent"><legend>Secure payment authorization</legend><p>Your card will be securely saved through Stripe. <strong>You will not be charged when booking.</strong> When your assigned cleaner marks the cleaning job completed, CleanSure will attempt to charge your saved card <strong>{cad(total)} CAD (including HST)</strong>. Your separate completion acknowledgment is optional and does not delay the charge. You can report a service issue and request a review.</p><label className="cs-payment-consent-label"><input type="checkbox" checked={paymentConsent} onChange={e=>setPaymentConsent(e.target.checked)} required/><span>I authorize CleanSure to save my payment method and charge the agreed booking total when my assigned cleaner marks the job completed. I understand additional charges require my approval.</span></label><p className="cs-payment-consent-note">Review the <a href="/booking-payment-policy" target="_blank" rel="noopener noreferrer">Booking &amp; Payment Policy</a>, <a href="/cancellation-refund-policy" target="_blank" rel="noopener noreferrer">Cancellation &amp; Refund Policy</a>, and <a href="/terms-of-service" target="_blank" rel="noopener noreferrer">Terms of Service</a> before continuing. Policy pages must be published before enabling live bookings.</p></fieldset>}
    <div className="booking-actions">{step>0&&<button className="button button-secondary" type="button" onClick={()=>setStep(step-1)}>Back</button>}{step<3?<button className="button" type="button" onClick={()=>{const required=step===0?['address','city']:step===1?['date','time','lastCleaned']:['name','nickname','email','phone'];if(required.some(k=>!booking[k].trim())){setBookingResult('Please complete the required fields before continuing.');return}if(step===2&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(booking.email)){setBookingResult('Enter a valid email address.');return}setBookingResult('');if(step===0)window.csTrack?.('booking_started');if(step===1&&!priceIsAccepted){window.csTrack?.('quote_viewed');setPriceModalOpen(true);return;}setStep(step+1)}}>Continue <ArrowRight size={18}/></button>:<button className="button" type="submit" disabled={bookingBusy||!paymentConsent}>{bookingBusy?'Sending…':'Send booking request'} <ArrowRight size={18}/></button>}</div>{bookingResult&&<p className="form-status" role="alert">{bookingResult}</p>}</form></>}</div></div></section>

    {priceModalOpen&&<div className="price-modal-backdrop" role="presentation"><section className="price-modal" role="dialog" aria-modal="true" aria-labelledby="price-title"><h2 id="price-title">Your estimated cleaning price</h2><p>Based on {booking.cleaners} cleaner(s), {booking.hours} hours, and {booking.supplies==='company'?'CleanSure-provided':'customer-provided'} cleaning supplies.</p><div className="price-line"><span>Rate per cleaner per hour</span><strong>{cad(rate)}</strong></div><div className="form-field"><label htmlFor="promo-code">Promotional code</label><input id="promo-code" value={promoInput} onChange={e=>setPromoInput(e.target.value)} maxLength={80}/><button type="button" className="button button-secondary" disabled={promoBusy||!promoInput.trim()} onClick={applyPromo}>{promoBusy?'Checking…':'Apply code'}</button>{activePromo&&<><p>Discount: {cad(activePromo.discountCents/100)}</p><button type="button" onClick={()=>{setPromo(null);setPriceAccepted(false);setAcceptedQuoteKey('');}}>Remove code</button></>}{promoError&&<p role="alert">{promoError}</p>}</div><div className="price-line"><span>Subtotal after discount</span><strong>{cad(subtotal)}</strong></div><div className="price-line"><span>Ontario HST (13%)</span><strong>{cad(hst)}</strong></div><div className="price-line price-total"><span>Estimated total</span><strong>{cad(total)}</strong></div><p className="form-note">Review this estimate before continuing. Your card is saved securely at checkout without a cleaning charge. The agreed total is charged when your assigned cleaner marks the job completed.</p><label className="price-accept"><input type="checkbox" checked={priceAccepted&&acceptedQuoteKey===quoteKey} onChange={e=>{setPriceAccepted(e.target.checked);setAcceptedQuoteKey(e.target.checked?quoteKey:'');}}/> I understand and accept this estimated price including HST.</label><div className="price-modal-actions"><button type="button" className="button button-secondary" onClick={()=>setPriceModalOpen(false)}>Go back</button><button type="button" className="button" disabled={!priceIsAccepted||promoBusy} onClick={()=>{setPriceModalOpen(false);setStep(p=>Math.max(p,2));}}>Accept and continue</button></div></section></div>}
    <section className="section team" id="team"><div className="container team-inner"><div><span className="eyebrow">WORK WITH US</span><h2>Great cleaners make great experiences.</h2><p>Join a team focused on quality, reliability, and care.</p></div><button className="button" onClick={()=>setJoinOpen(true)}>Apply to join <ArrowRight size={18}/></button></div></section>
    {joinOpen&&<div className="modal-backdrop" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)setJoinOpen(false)}}><section className="join-modal" role="dialog" aria-modal="true" aria-labelledby="join-title"><button className="modal-x" onClick={()=>setJoinOpen(false)} aria-label="Close application"><X/></button><h2 id="join-title">Join CleanSure</h2><p>Tell us about your cleaning experience.</p><form className="join-form" onSubmit={sendJoin}><label>Full name<input name="name" autoComplete="name" maxLength="160" required/></label><label>Email<input type="email" name="email" autoComplete="email" required/></label><label>Phone number<input type="tel" name="phone" autoComplete="tel" minLength="7" required/></label><label>City / location<input name="location" autoComplete="address-level2" required/></label><label>Are you legally authorized to work in Canada?<select name="workAuthorized" required defaultValue=""><option value="" disabled>Select an answer</option><option value="yes">Yes</option><option value="no">No</option></select></label><p className="form-note">You must be legally authorized before undertaking cleaning assignments. Notify CleanSure if your authorization changes.</p><label>Years of cleaning experience<input type="number" min="0" max="60" name="experience" required/></label><label>Preferred service<select name="specialty"><option>Residential cleaning</option><option>Deep cleaning</option><option>Move-in / move-out</option><option>Commercial cleaning</option></select></label><fieldset className="join-equipment"><legend>Cleaning equipment &amp; supplies</legend><p>Select everything you currently have. Leave unchecked if unavailable.</p><div className="join-equipment-grid">{["Face mask / nose mask", "Gloves", "Broom", "Mop and bucket", "Spray bottles", "Vacuum cleaner", "Dustpan", "Microfiber cloths", "Scrubbing brushes", "Cleaning detergents", "Disinfectants", "Sponges", "Protective apron", "Safety goggles"].map(item=><label className="join-consent" key={item}><input type="checkbox" name="equipmentItem" value={item}/>{item}</label>)}</div><label>Other equipment (optional)<input name="equipmentOther" maxLength={300}/></label></fieldset><label>Profile photo (required)<input type="file" name="photo" required accept="image/jpeg,image/png,image/webp"/><span className="form-note">JPG, PNG or WebP, up to 3 MB. Your photo is private and reviewed by CleanSure staff.</span></label><div className="join-disclosures"><strong>Application terms</strong><p>Submitting an application does not guarantee approval, employment, or cleaning assignments. CleanSure reviews applications before permitting job acceptance. Applicants must provide accurate information and complete any required identity verification through an approved secure process before receiving assignments.</p><strong>Applicant privacy notice</strong><p>CleanSure collects your name, contact details, city, cleaning experience, service preference, equipment availability, work authorization declaration, and profile photo to assess your application and contact you about onboarding. Access should be limited to authorized staff. Do not submit government ID documents in this form. For privacy questions or requests, contact CleanSure through its published support channel.</p></div><label className="join-consent"><input type="checkbox" name="consent" required/> I consent to the collection and use of my application information as described in the applicant privacy notice.</label><label className="join-consent"><input type="checkbox" name="termsAccepted" required/> I have read and accept the application terms above.</label><p className="form-note">Identity verification and secure cleaner login will be introduced during onboarding. Do not upload government identity documents here.</p><button className="button" type="submit" disabled={joinBusy}>{joinBusy?'Submitting…':'Submit application'}</button>{joinResult&&<p role="status" className="form-status">{joinResult}</p>}</form></section></div>}
  </main>
  <section className="section" aria-labelledby="cs-local-heading"><div className="container"><div className="section-head"><div><span className="eyebrow">WHERE WE CLEAN</span><h2 id="cs-local-heading">Cleaning services across Waterloo Region</h2></div><p>Explore local cleaning options and request a quote for your home or workplace.</p></div><div className="service-grid"><article className="service-card"><h3><a href="/cleaning-services-kitchener.html">Cleaning services in Kitchener</a></h3><p>Home, apartment and office cleaning in Kitchener.</p></article><article className="service-card"><h3><a href="/cleaning-services-waterloo.html">Cleaning services in Waterloo</a></h3><p>Convenient cleaning bookings for Waterloo properties.</p></article><article className="service-card"><h3><a href="/cleaning-services-cambridge.html">Cleaning services in Cambridge</a></h3><p>Cleaning for Cambridge homes and workplaces.</p></article></div><p style={{marginTop:'1rem'}}>Moving? Explore our <a href="/move-in-cleaning.html">move-in cleaning</a> and <a href="/move-out-cleaning.html">move-out cleaning</a> services.</p></div></section>
  <SiteFooter/>
  {mobileBookingMenuOpen && <div className="cs-mobile-booking-backdrop" onClick={()=>setMobileBookingMenuOpen(false)}>
    <section className="cs-mobile-booking-sheet" role="dialog" aria-modal="true" aria-labelledby="cs-mobile-booking-title" onClick={event=>event.stopPropagation()}>
      <div className="cs-mobile-booking-sheet-head"><div><span className="cs-mobile-booking-kicker">CLEANSURE BOOKINGS</span><h2 id="cs-mobile-booking-title">What would you like to do?</h2></div><button type="button" className="cs-mobile-booking-close" onClick={()=>setMobileBookingMenuOpen(false)} aria-label="Close booking options"><X size={22}/></button></div>
      <a className="cs-mobile-booking-option cs-mobile-booking-option-primary" href="#booking" onClick={()=>setMobileBookingMenuOpen(false)}><CalendarDays size={22}/><span><strong>Book now</strong><small>Create a new cleaning booking</small></span><ArrowRight size={19}/></a>
      <a className="cs-mobile-booking-option" href="/?customerPortal=1" onClick={()=>setMobileBookingMenuOpen(false)}><UserRound size={22}/><span><strong>My bookings</strong><small>View and manage your cleaning bookings</small></span><ArrowRight size={19}/></a>
    </section>
  </div>}
  <nav className="cs-mobile-tabbar" aria-label="Mobile quick navigation"><a href="#home"><House size={20}/><span>Home</span></a><a href="#mobile-services"><Sparkles size={20}/><span>Services</span></a><a className="cs-mobile-tabbar-book" href="#quote"><span className="cs-mobile-tabbar-circle"><ArrowRight size={22}/></span><span>Get quote</span></a><button type="button" className="cs-mobile-tabbar-item" onClick={()=>setMobileBookingMenuOpen(true)} aria-haspopup="dialog" aria-expanded={mobileBookingMenuOpen}><CalendarDays size={20}/><span>Bookings</span></button><a href="/?cleanerPortal=1"><UserRound size={20}/><span>Cleaner</span></a></nav>
 </div>;
}

function PhotoPreview({file,onRemove}) {
 const [url,setUrl]=useState('');
 ReactUsePhotoURL(file,setUrl);
 return <div className="photo-preview"><img src={url||undefined} alt={`Selected property photo: ${file.name}`}/><button type="button" onClick={onRemove} aria-label={`Remove ${file.name}`}>Remove</button></div>;
}
function ReactUsePhotoURL(file,setUrl){
 // Hook is called consistently for each preview.
 useEffect(()=>{const url=URL.createObjectURL(file);setUrl(url);return ()=>URL.revokeObjectURL(url);},[file,setUrl]);
}

function CleanerPortal(){
 const params=new URLSearchParams(window.location.search);
 const invitation=params.get('cleanerInvite');
 const admin=false; // Admin CRM has its own portal and independent session.
 const [token,setToken]=useState(()=>sessionStorage.getItem('cleansureCleanerAccessToken')||'');
 const [message,setMessage]=useState('');
 const [busy,setBusy]=useState(false);
 const [data,setData]=useState(null);
 const [tab,setTab]=useState('applications');
 const [draft,setDraft]=useState(null);
 const [recoveryMode,setRecoveryMode]=useState('login');
 const [recoveryReady,setRecoveryReady]=useState(false);
 useEffect(()=>{
  const query=new URLSearchParams(window.location.search);
  const recoveryLink=query.has('cleanerResetPassword') ||
    window.location.hash.includes('type=recovery');
  if(!recoveryLink)return;
  setRecoveryMode('change');
  const {data:{subscription}}=recoveryClient.auth.onAuthStateChange((event,session)=>{
   if(event==='PASSWORD_RECOVERY' && session)setRecoveryReady(true);
  });
  recoveryClient.auth.getSession().then(({data:{session}})=>{
   if(session)setRecoveryReady(true);
  });
  return ()=>subscription.unsubscribe();
 },[]);
 async function sendPasswordReset(e){
  e.preventDefault();setBusy(true);setMessage('');
  try{
   const email=new FormData(e.currentTarget).get('email');
   const redirectTo=window.location.origin+'/?cleanerPortal=1&cleanerResetPassword=1';
   const {error}=await recoveryClient.auth.resetPasswordForEmail(email,{redirectTo});
   if(error)throw error;
   setMessage('If this email has an account, a password reset link will be sent. Check your inbox and spam folder.');
  }catch(err){setMessage(err.message)}finally{setBusy(false)}
 }
 async function changePassword(e){
  e.preventDefault();setBusy(true);setMessage('');
  const form=new FormData(e.currentTarget);
  const password=String(form.get('password')||'');
  if(password.length<12||password!==form.get('confirmPassword')){
   setMessage('Passwords must match and contain at least 12 characters.');setBusy(false);return;
  }
  try{
   if(!recoveryReady)throw new Error('Open the valid password reset link from your email first.');
   const {error}=await recoveryClient.auth.updateUser({password});
   if(error)throw error;
   await recoveryClient.auth.signOut();
   setRecoveryReady(false);setRecoveryMode('login');
   window.history.replaceState({},'', '/?cleanerPortal=1');
   setMessage('Password changed successfully. Sign in using your new password.');
  }catch(err){setMessage(err.message)}finally{setBusy(false)}
 }
 async function request(path,body,accessToken){
  const r=await fetch('/api/cleaner-account/'+path,{method:body?'POST':'GET',headers:{...(body?{'Content-Type':'application/json'}:{}),...(accessToken?{Authorization:'Bearer '+accessToken}:{})},...(body?{body:JSON.stringify(body)}:{})});
  const contentType=r.headers.get('content-type')||'';
  if(!contentType.includes('application/json'))throw new Error('Server returned a non-JSON response. Check API routes.');
  const result=await r.json();if(!r.ok)throw new Error(result.error||'Request failed');return result;
 }
 async function loadAdmin(accessToken){
  const [a,b]=await Promise.all([request('admin/applications',null,accessToken),request('admin/bookings',null,accessToken)]);
  setData({...a,...b});
 }
 async function submit(e){e.preventDefault();setBusy(true);setMessage('');const form=new FormData(e.currentTarget);try{
  if(invitation){if(form.get('password')!==form.get('confirmPassword'))throw new Error('Passwords do not match.');await request('register',{token:invitation,cleanerId:String(form.get('cleanerId')||'').replace(/[\s\u200B-\u200D\uFEFF-]/g,'').toUpperCase(),password:form.get('password')});setMessage('Account created. Select Cleaner Login to sign in.');}
  else {const r=await request('login',{email:form.get('email'),password:form.get('password')});sessionStorage.setItem('cleansureCleanerAccessToken',r.accessToken);setToken(r.accessToken);if(admin)await loadAdmin(r.accessToken);else setData(await request('me',null,r.accessToken));}
 }catch(err){setMessage(err.message)}finally{setBusy(false)}}
 async function refresh(){try{if(admin)await loadAdmin(token);else setData(await request('me',null,token));setMessage('')}catch(err){setMessage(err.message)}}
 async function makeInvite(a){setBusy(true);setMessage('');try{const d=await request(`admin/applications/${a.id}/invitation`,{},token);setDraft({kind:'application',id:a.id,...d});setMessage('New secure invitation created. Previous unused invitation links are now invalid.');}catch(e){setMessage(e.message)}finally{setBusy(false)}}
 function makeBookingDraft(b){
  const date=b.service_date||'To be confirmed';const time=b.service_time||'To be confirmed';
  setDraft({kind:'booking',id:b.id,recipient:b.customer_email,subject:'CleanSure — Your Booking Request',body:`Hello ${b.customer_name},\n\nThank you for booking with CleanSure!\n\nBooking reference: ${b.booking_code}\nService: ${b.service}\nRequested date: ${date}\nRequested time: ${time}\nEstimated duration: ${b.hours} hour(s), ${b.cleaners} cleaner(s)\n\nWe have received your request. Availability and final pricing will be confirmed separately. No payment has been collected.\n`});
  setMessage('Booking email draft prepared. Review before sending.');
 }
 function mailto(d){return `mailto:${encodeURIComponent(d.recipient)}?subject=${encodeURIComponent(d.subject)}&body=${encodeURIComponent(d.body)}`;}
 async function markSent(){if(!draft)return;setBusy(true);try{await request(`admin/${draft.kind==='application'?'applications':'bookings'}/${draft.id}/email-sent`,{},token);setMessage('Marked as sent based on your confirmation.');setDraft(null);await loadAdmin(token);}catch(e){setMessage(e.message)}finally{setBusy(false)}}
 if(data?.profile && !admin && !invitation && recoveryMode==='login') return <CleanerDashboard token={token} profile={data.profile} approved={data.canAcceptJobs} onSignOut={()=>{sessionStorage.removeItem('cleansureCleanerAccessToken');setToken('');setData(null);setMessage('')}}/>;
 return <main className="cleaner-portal"><section className="cleaner-portal-card"><a className="brand" href="/">Clean<span>Sure</span></a>
 <h1>{invitation?'Create Cleaner Account':admin?'CleanSure Admin Dashboard':'Cleaner Dashboard'}</h1>
 {recoveryMode==='request' && !invitation && !admin ? <form className="join-form" onSubmit={sendPasswordReset}>
  <p>Enter the email address used for your CleanSure cleaner account. We will send a password reset link if the account exists.</p>
  <label>Email address<input name="email" type="email" autoComplete="email" required /></label>
  <button className="button" disabled={busy}>{busy?'Please wait…':'Send reset link'}</button>
  <button type="button" className="button button-secondary" onClick={()=>{setRecoveryMode('login');setMessage('')}}>Back to login</button>
 </form> : recoveryMode==='change' && !invitation && !admin ? <form className="join-form" onSubmit={changePassword}>
  <p>{recoveryReady?'Create a new password for your cleaner account.':'Checking your password reset link…'}</p>
  <label>New password<PasswordInput name="password" minLength="12" autoComplete="new-password" required /></label>
  <label>Confirm new password<PasswordInput name="confirmPassword" minLength="12" autoComplete="new-password" required /></label>
  <button className="button" disabled={busy||!recoveryReady}>{busy?'Saving…':'Change password'}</button>
  {!recoveryReady&&<button type="button" className="button button-secondary" onClick={()=>setRecoveryMode('request')}>Request another link</button>}
 </form> : data ? admin ? <>
 <div className="booking-actions"><button type="button" className="button button-secondary" onClick={()=>{setTab('applications');setDraft(null)}}>Cleaner applications ({data.applications?.length||0})</button><button type="button" className="button button-secondary" onClick={()=>{setTab('bookings');setDraft(null)}}>Customer bookings ({data.bookings?.length||0})</button><button type="button" className="button button-secondary" onClick={refresh}>Refresh</button></div>
 <div className="cleaner-admin-list">{tab==='applications' ? data.applications?.map(a=><article key={a.id}><strong>{a.first_name} {a.last_name}</strong><p>{a.cleaner_code} · {a.verification_status} · {a.city}</p><p>{a.email} · {a.phone}</p><p>{a.years_experience} years · {a.specialty}</p><p>Applied: {new Date(a.created_at).toLocaleString()}</p><p>Account: {a.registered_at?'Created':'Not created'} · Account email: {a.account_email_sent_at?'Marked sent':'Not marked sent'}</p><button className="button button-secondary" type="button" disabled={busy||!!a.registered_at} onClick={()=>makeInvite(a)}>Create Account Email</button></article>) : data.bookings?.map(b=><article key={b.id}><strong>{b.customer_name} · {b.booking_code}</strong><p>{b.customer_email}</p><p>{b.service} · {b.service_date} {b.service_time}</p><p>Status: {b.status||'Requested'} · Email: {b.confirmation_email_sent_at?'Marked sent':'Not marked sent'}</p><button type="button" className="button button-secondary" onClick={()=>makeBookingDraft(b)}>Create Booking Email</button></article>)}</div>
 {draft&&<section className="cleaner-email-draft" aria-label="Email draft"><h2>Review email draft</h2><p><strong>To:</strong> {draft.recipient}</p><p><strong>Subject:</strong> {draft.subject}</p><textarea readOnly value={draft.body} rows={12} style={{width:'100%',padding:'12px'}} aria-label="Email body"/><p className="form-note">Opening the email app does not send the message. After you send it, return here and mark it as sent.</p><div className="booking-actions"><a className="button" href={mailto(draft)}>Open email app</a><button className="button button-secondary" type="button" onClick={()=>navigator.clipboard?.writeText(draft.body)}>Copy body</button><button className="button button-secondary" type="button" disabled={busy} onClick={markSent}>Mark Email Sent</button><button className="button button-secondary" type="button" onClick={()=>setDraft(null)}>Close draft</button></div></section>}
 </> : <CleanerDashboard token={token} profile={data.profile} approved={data.canAcceptJobs}/> : <form onSubmit={submit} className="join-form">
 {invitation?<><p>Check your Cleaner ID from your email and create a password. Spaces, hyphens and letter case do not matter.</p><label>Cleaner ID<input name="cleanerId" placeholder="AUS567893" required maxLength={100} defaultValue={params.get('cleanerId')||''} autoCapitalize="characters" autoCorrect="off" spellCheck={false}/></label><label>Password (at least 12 characters)<PasswordInput name="password" minLength="12" autoComplete="new-password" required/></label><label>Confirm password<PasswordInput name="confirmPassword" minLength="12" autoComplete="new-password" required/></label></>:<><label>Email<input type="email" name="email" autoComplete="username" required/></label><label>Password<PasswordInput name="password" autoComplete="current-password" required/></label></>}
 <button className="button" disabled={busy}>{busy?'Please wait…':invitation?'Create account':'Sign in'}</button>
 {!invitation&&!admin&&<button type="button" className="button button-secondary" onClick={()=>{setRecoveryMode('request');setMessage('')}}>Forgot password?</button>}
 {!invitation&&!admin&&<div className="cs-cleaner-signup"><p>New to CleanSure?</p><a className="button button-secondary cs-cleaner-signup-link" href="/?applyCleaner=1#team">Create Cleaner Account</a><small>Apply to join CleanSure. Once approved, you’ll receive a secure invitation to set up your account.</small></div>}
 </form>}
 {message&&<p className="form-status" role="status">{message}</p>}
 {token&&!invitation&&<button className="button button-secondary" onClick={()=>{sessionStorage.removeItem('cleansureCleanerAccessToken');setToken('');setData(null);setDraft(null)}}>Sign out</button>}
 <p><a href="/?cleanerPortal=1">Cleaner Login</a> · <a href="/">Home</a></p></section></main>
}
