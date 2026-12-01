import React from 'react';
import './legal-footer.css';
import { sections } from './LegalPolicies.js';
const groups = [
 ['Quick Links', [['Home','/'],['Book a Cleaning','/#booking'],['My Bookings','/?customerPortal=1'],['Become a Cleaner','/#team'],['Cleaner Login','/?cleanerPortal=1'],['About Us','/about']]],
 ['Services', [['Residential Cleaning','/#services'],['Deep Cleaning','/#services'],['Move-In / Move-Out','/#services'],['Commercial Cleaning','/#services']]],
 ['Policies & Legal', [['Terms of Service','/terms-of-service'],['Privacy Policy','/privacy-policy'],['Cancellation & Refund Policy','/cancellation-refund-policy'],['Booking & Payment Policy','/booking-payment-policy'],['Cleaning Satisfaction Policy','/cleaning-satisfaction-policy'],['Cookie Policy','/cookie-policy'],['Cleaner Terms','/cleaner-terms']]],
 ['Contact', [['Contact Us','/contact'],['Email Support','mailto:support@cleansure.ca']]]
];
export function LegalPage({slug}) { const entry=sections[slug]; if(!entry)return null; const [heading,items]=entry;return <div className="cs-legal-page"><header><a className="cs-legal-logo" href="/">CleanSure</a><a href="/">Back to homepage</a></header><main><h1>{heading}</h1>{items.map(([title,body])=><section key={title}><h2>{title}</h2><p>{body}</p></section>)}<p>Questions? <a href="mailto:support@cleansure.ca">support@cleansure.ca</a></p></main><SiteFooter/></div>;}
export function SiteFooter(){
  return <footer className="cs-site-footer" aria-label="CleanSure website footer">
    <div className="cs-footer-shell">
      <div className="cs-footer-topline"><span className="cs-footer-topline-mark" aria-hidden="true"/><span>YOUR SPACE, BEAUTIFULLY CARED FOR</span><span className="cs-footer-topline-rule"/></div>
      <div className="cs-footer-hero">
        <div className="cs-footer-hero-copy"><p className="cs-footer-eyebrow">CLEANING MADE SIMPLE</p><h2>Come home to <em>better.</em></h2><p>Thoughtful cleaning for homes and workplaces across Kitchener, Waterloo &amp; Cambridge.</p></div>
        <a className="cs-footer-cta" href="/#booking"><span>Book your cleaning</span><span className="cs-footer-cta-arrow" aria-hidden="true">↗</span></a>
      </div>
      <div className="cs-footer-main">
        <div className="cs-footer-brand"><a href="/" className="cs-footer-logo" aria-label="CleanSure home"><span className="cs-footer-logo-icon" aria-hidden="true">✳</span>CleanSure<span className="cs-footer-logo-dot">.</span></a><p>Professional cleaning, a little more peace of mind.</p><div className="cs-footer-service-area"><span className="cs-footer-area-dot" aria-hidden="true"/> Proudly serving Waterloo Region, Ontario</div><a className="cs-footer-email" href="mailto:support@cleansure.ca">support@cleansure.ca <span aria-hidden="true">↗</span></a></div>
        <div className="cs-footer-links">{groups.map(([name,links])=><div className="cs-footer-group" key={name}><h3>{name}</h3><nav aria-label={name}>{links.map(([label,href])=><a href={href} key={label}>{label}<span aria-hidden="true" className="cs-footer-link-arrow">↗</span></a>)}</nav></div>)}</div>
      </div>
      <div className="cs-footer-bottom"><span>© {new Date().getFullYear()} CleanSure. All rights reserved.</span><span className="cs-footer-payment"><span className="cs-footer-payment-lock" aria-hidden="true">♧</span> Secure card setup via Stripe</span><a href="/privacy-policy">Privacy &amp; trust <span aria-hidden="true">↗</span></a></div>
    </div>
  </footer>;
}
export function isLegalPath(path){return Object.prototype.hasOwnProperty.call(sections,path.replace(/^\/|\/$/g,''));}
