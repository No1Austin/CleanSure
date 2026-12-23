import {useState} from 'react';

const fields={name:'',email:'',phone:'',nickname:'',address:'',city:'Kitchener',service:'residential',property:'Other',date:'',time:'09:00',hours:3,pets:'no',lastCleaned:'within_week',supplies:'company',source:'phone',paymentMethod:'transfer',notes:''};
const options=(arr)=>arr.map(([value,label])=><option key={value} value={value}>{label}</option>);
export default function ManualBookingForm({api,onCreated}){
 const [data,setData]=useState(fields),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const set=(key,value)=>setData(v=>({...v,[key]:value}));
 const input=(key,label,type='text',required=true)=><label>{label}<input type={type} value={data[key]} onChange={e=>set(key,e.target.value)} required={required}/></label>;
 const select=(key,label,values)=><label>{label}<select value={data[key]} onChange={e=>set(key,e.target.value)}>{options(values)}</select></label>;
 async function submit(e){e.preventDefault();if(busy)return;setBusy(true);setError('');try{const result=await api('crm/bookings/manual',data,'POST');await onCreated(result.booking);}catch(err){setError(err.message||'Unable to create booking');}finally{setBusy(false)}}
 const premium=Number(data.pets==='yes')+Number(data.lastCleaned==='over_week');
 const estimate=data.paymentMethod==='complimentary'?0:(35+premium)*Number(data.hours||0)*1.13;
 return <form className="cs-admin-booking" onSubmit={submit}>
  <small>OPERATIONS / BOOKINGS</small><h2>Create booking</h2><p>Record a phone, WhatsApp or in-person booking. Once saved, open its booking details to assign a cleaner or create a WhatsApp offer using the existing controls.</p>
  <h3>Customer details</h3><div className="cs-admin-form-grid">{input('name','Full name')}{input('phone','Phone','tel')}{input('email','Email','email')}{input('nickname','Preferred name','text',false)}</div>
  <h3>Cleaning details</h3>{input('address','Full cleaning address')}
  <div className="cs-admin-form-grid">{select('city','City',[['Kitchener','Kitchener'],['Waterloo','Waterloo'],['Cambridge','Cambridge'],['Guelph','Guelph'],['Other','Other']])}{select('service','Cleaning type',[['residential','Residential'],['deep','Deep cleaning'],['move','Move-in / move-out'],['commercial','Commercial'],['other','Other']])}{input('property','Property type')}{input('date','Service date','date')}{input('time','Start time','time')}{input('hours','Hours','number')}{select('pets','Pets present',[['no','No'],['yes','Yes']])}{select('lastCleaned','Last cleaned',[['within_week','Within a week'],['over_week','Over a week']])}{select('supplies','Cleaning supplies',[['company','CleanSure provides'],['customer','Customer provides']])}</div>
  <h3>Booking and payment</h3><div className="cs-admin-form-grid">{select('source','Booking source',[['phone','Phone'],['whatsapp','WhatsApp'],['email','Email'],['referral','Referral'],['walk_in','Walk-in'],['other','Other']])}{select('paymentMethod','Payment method',[['transfer','Bank transfer / Interac'],['cash','Cash'],['complimentary','Complimentary / Free'],['card','Card (not yet supported)']])}</div>
  {data.paymentMethod==='card'&&<p className="cs-admin-warning">Card bookings require a secure customer-facing Stripe authorization link. The server currently rejects this option; no card information is collected here.</p>}
  <label>Internal notes<textarea value={data.notes} onChange={e=>set('notes',e.target.value)} maxLength={2000}/></label>
  <div className="cs-admin-total"><span>Estimated customer total (including 13% HST)</span><strong>{new Intl.NumberFormat('en-CA',{style:'currency',currency:'CAD'}).format(estimate)}</strong></div>
  {error&&<p role="alert" className="cs-admin-warning">{error}</p>}
  <button className="crm-primary" disabled={busy||data.paymentMethod==='card'} type="submit">{busy?'Creating…':'Create booking'}</button>
  <p className="cs-admin-note">Bank transfer and cash bookings can be assigned before payment. Complimentary bookings have a $0 customer total. Record actual receipts separately; cleaner compensation still applies unless separately agreed.</p>
 </form>;
}
