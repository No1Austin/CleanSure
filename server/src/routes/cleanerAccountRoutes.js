import {isAdmin,isOwner} from '../lib/adminAccess.js';
import {findAdminByEmail} from '../lib/adminDirectory.js';
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import { supabase, authClient } from '../lib/supabase.js';
const router=Router();
const hash=v=>createHash('sha256').update(v).digest('hex');
const limiter=rateLimit({windowMs:15*60*1000,limit:8,standardHeaders:'draft-8',legacyHeaders:false});
const registerSchema=z.object({token:z.string().regex(/^[0-9a-f]{64}$/),cleanerId:z.string().max(100).transform(v=>v.replace(/[\s\u200B-\u200D\uFEFF-]/g,'').toUpperCase()).pipe(z.string().regex(/^[A-Z]{3}[0-9]{6}$/)),password:z.string().min(12).max(128)});
router.post('/register',limiter,async(req,res)=>{
 const parsed=registerSchema.safeParse(req.body);
 if(!parsed.success)return res.status(400).json({error:'Check your Cleaner ID and invitation link. Password must have at least 12 characters.'});
 const {token,cleanerId,password}=parsed.data;
 const {data:profile,error}=await supabase.from('cleaner_profiles').select('id,email,auth_user_id,invite_expires_at,verification_status').eq('cleaner_code',cleanerId).eq('invite_token_hash',hash(token)).maybeSingle();
 if(error)return res.status(500).json({error:'Registration temporarily unavailable.'});
 if(!profile||profile.verification_status!=='approved'||profile.auth_user_id||!profile.invite_expires_at||new Date(profile.invite_expires_at)<=new Date())return res.status(400).json({error:'Invitation invalid, expired, or already used.'});
 // Email possession was demonstrated through the secret invitation link.
 const created=await supabase.auth.admin.createUser({email:profile.email,password,email_confirm:true,app_metadata:{account_type:'cleaner'}});
 if(created.error){console.error('Cleaner auth creation:',created.error.message);return res.status(409).json({error:'Unable to create account. Contact CleanSure support if you already have an account.'});}
 const linked=await supabase.from('cleaner_profiles').update({auth_user_id:created.data.user.id,invite_token_hash:null,invite_expires_at:null,registered_at:new Date().toISOString()}).eq('id',profile.id).is('auth_user_id',null).eq('invite_token_hash',hash(token)).select('id').maybeSingle();
 if(linked.error||!linked.data){await supabase.auth.admin.deleteUser(created.data.user.id);return res.status(409).json({error:'Invitation was already used. Please contact support.'});}
 return res.status(201).json({success:true,message:'Account created. You can now sign in.'});
});
router.post('/login',limiter,async(req,res)=>{
 const parsed=z.object({email:z.email(),password:z.string().min(1)}).safeParse(req.body);
 if(!parsed.success)return res.status(400).json({error:'Enter your email and password.'});
 const result=await authClient.auth.signInWithPassword(parsed.data);
 if(result.error)return res.status(401).json({error:'Invalid email or password.'});
 const user=result.data.user;
 if(!user.email_confirmed_at)return res.status(403).json({error:'Email verification required.'});
 const {data:profile,error:profileError}=await supabase.from('cleaner_profiles').select('id,verification_status').eq('auth_user_id',user.id).maybeSingle();
 if(profileError){console.error('Cleaner login profile lookup:',profileError.message);return res.status(503).json({error:'Unable to verify cleaner account.'});}
 if(!profile)return res.status(403).json({error:'This login is for registered CleanSure cleaners only.'});
 if(profile.verification_status!=='approved')return res.status(403).json({error:'Cleaner account is not currently approved.'});
 return res.json({accessToken:result.data.session.access_token,refreshToken:result.data.session.refresh_token,expiresIn:result.data.session.expires_in});
});
router.post('/refresh',limiter,async(req,res)=>{
 const parsed=z.object({refreshToken:z.string().min(16)}).safeParse(req.body);
 if(!parsed.success)return res.status(400).json({error:'Invalid refresh request.'});
 const result=await authClient.auth.refreshSession({refresh_token:parsed.data.refreshToken});
 if(result.error||!result.data.session||!result.data.user?.email_confirmed_at)return res.status(401).json({error:'Cleaner session expired. Sign in again.'});
 const {data:profile,error}=await supabase.from('cleaner_profiles').select('id,verification_status').eq('auth_user_id',result.data.user.id).maybeSingle();
 if(error)return res.status(503).json({error:'Unable to verify cleaner profile.'});
 if(!profile||profile.verification_status!=='approved')return res.status(403).json({error:'Cleaner access unavailable.'});
 return res.json({accessToken:result.data.session.access_token,refreshToken:result.data.session.refresh_token,expiresIn:result.data.session.expires_in});
});
router.post('/admin/login',limiter,async(req,res)=>{
 const parsed=z.object({email:z.email(),password:z.string().min(1)}).safeParse(req.body);
 if(!parsed.success)return res.status(400).json({error:'Enter your email and password.'});
 const result=await authClient.auth.signInWithPassword(parsed.data);
 if(result.error)return res.status(401).json({error:'Invalid email or password.'});
 const user=result.data.user;
 if(!user?.email_confirmed_at)return res.status(403).json({error:'Email verification required.'});
 const admins=(process.env.CLEANSURE_ADMIN_EMAILS||'').split(',').map(v=>v.trim().toLowerCase()).filter(Boolean);
 if(!isAdmin(user))return res.status(403).json({error:'Administrator access required.'});
 return res.json({accessToken:result.data.session.access_token,expiresIn:result.data.session.expires_in});
});
async function auth(req,res,next){
 const token=/^Bearer (.+)$/.exec(req.headers.authorization||'')?.[1];
 if(!token)return res.status(401).json({error:'Sign in required.'});
 const result=await supabase.auth.getUser(token);
 if(result.error||!result.data.user?.email_confirmed_at)return res.status(401).json({error:'Session expired or invalid.'});
 req.authUser=result.data.user;next();
}
router.get('/me',auth,async(req,res)=>{
 const {data,error}=await supabase.from('cleaner_profiles').select('cleaner_code,first_name,last_name,city,specialty,verification_status,registered_at').eq('auth_user_id',req.authUser.id).maybeSingle();
 if(error)return res.status(500).json({error:'Unable to load dashboard.'});
 if(!data)return res.status(403).json({error:'No linked cleaner application.'});
 return res.json({profile:data,canAcceptJobs:data.verification_status==='approved'});
});
function requireAdmin(req,res,next){
 const admins=(process.env.CLEANSURE_ADMIN_EMAILS||'').split(',').map(v=>v.trim().toLowerCase()).filter(Boolean);
 if(!isAdmin(req.authUser))return res.status(403).json({error:'Administrator access required.'});
 next();
}
const adminLimiter=rateLimit({windowMs:15*60*1000,limit:25,standardHeaders:'draft-8',legacyHeaders:false});
router.get('/admin/applications',auth,requireAdmin,async(req,res)=>{
 const {data,error}=await supabase.from('cleaner_profiles').select('id,cleaner_code,first_name,last_name,email,phone,city,years_experience,specialty,verification_status,created_at,registered_at,invite_sent_at,invite_expires_at,account_email_sent_at').order('created_at',{ascending:false}).limit(100);
 if(error)return res.status(500).json({error:'Unable to load applications.'});
 return res.json({applications:data});
});
router.get('/admin/bookings',auth,requireAdmin,async(req,res)=>{
 const {data,error}=await supabase.from('bookings').select('id,booking_code,service,service_date,service_time,hours,cleaners,supplies,customer_name,customer_email,status,created_at').order('created_at',{ascending:false}).limit(100);
 if(error)return res.status(500).json({error:'Unable to load bookings.'});
 return res.json({bookings:data});
});
router.post('/admin/applications/:id/invitation',auth,requireAdmin,adminLimiter,async(req,res)=>{
 const id=z.string().uuid().safeParse(req.params.id);
 if(!id.success)return res.status(400).json({error:'Invalid applicant ID.'});
 const {data:profile,error}=await supabase.from('cleaner_profiles').select('id,email,first_name,cleaner_code,auth_user_id,verification_status,profile_photo_path').eq('id',id.data).maybeSingle();
 if(error)return res.status(500).json({error:'Unable to load applicant.'});
 if(!profile)return res.status(404).json({error:'Applicant not found.'});
 if(profile.auth_user_id)return res.status(409).json({error:'This cleaner already has an account.'});
 if(profile.verification_status!=='approved'||!profile.profile_photo_path)return res.status(409).json({error:'Approve the applicant with a profile photo before creating an invitation.'});
 const {randomBytes,createHash}=await import('node:crypto');
 const token=randomBytes(32).toString('hex');
 const tokenHash=createHash('sha256').update(token).digest('hex');
 const expiresAt=new Date(Date.now()+7*86400000).toISOString();
 const updated=await supabase.from('cleaner_profiles').update({invite_token_hash:tokenHash,invite_expires_at:expiresAt}).eq('id',id.data).is('auth_user_id',null).select('id').maybeSingle();
 if(updated.error||!updated.data)return res.status(409).json({error:'Unable to issue invitation. Refresh the application.'});
 const base=(process.env.PUBLIC_SITE_URL||'http://localhost:5173').replace(/\/$/,'');
 const url=base+'/?cleanerInvite='+encodeURIComponent(token)+'&cleanerId='+encodeURIComponent(profile.cleaner_code);
 return res.json({recipient:profile.email,subject:'CleanSure — Your Cleaner Registration Details',body:`Hello ${profile.first_name},\n\nThank you for applying to join CleanSure!\n\nWe have received your application.\n\nYour Cleaner ID: ${profile.cleaner_code}\n\nOpen this secure link to create your password. Your Cleaner ID is filled in automatically (valid for 7 days):\n${url}\n`,expiresAt});
});
router.post('/admin/applications/:id/email-sent',auth,requireAdmin,async(req,res)=>{
 const id=z.string().uuid().safeParse(req.params.id);
 if(!id.success)return res.status(400).json({error:'Invalid applicant ID.'});
 const result=await supabase.from('cleaner_profiles').update({account_email_sent_at:new Date().toISOString()}).eq('id',id.data).select('id').maybeSingle();
 if(result.error)return res.status(500).json({error:'Unable to update email status.'});
 if(!result.data)return res.status(404).json({error:'Applicant not found.'});
 return res.json({success:true});
});
router.post('/admin/bookings/:id/email-sent',auth,requireAdmin,async(req,res)=>{
 const id=z.string().uuid().safeParse(req.params.id);
 if(!id.success)return res.status(400).json({error:'Invalid booking ID.'});
 const result=await supabase.from('bookings').update({confirmation_email_sent_at:new Date().toISOString()}).eq('id',id.data).select('id').maybeSingle();
 if(result.error)return res.status(500).json({error:'Unable to update email status.'});
 if(!result.data)return res.status(404).json({error:'Booking not found.'});
 return res.json({success:true});
});
export default router;

// Recovery uses Supabase's configured SMTP; never generates or exposes passwords.
const adminEmails=()=> (process.env.CLEANSURE_ADMIN_EMAILS||'').split(',').map(v=>v.trim().toLowerCase()).filter(Boolean);
async function requestAdminRecovery(req,res){
 const parsed=z.object({email:z.email().max(254)}).safeParse(req.body);
 if(!parsed.success)return res.status(400).json({error:'Invalid email'});
 const email=parsed.data.email.trim().toLowerCase();
 if(await findAdminByEmail(email).catch(()=>null)){
  const {error}=await authClient.auth.resetPasswordForEmail(email,{redirectTo:'https://cleansure.ca/?adminPortal=1&adminResetPassword=1'});
  if(error)console.warn('Admin recovery request failed',error.code||'auth_error');
 }
 return res.json({success:true});
}
router.post('/admin/forgot-password',limiter,requestAdminRecovery);
router.post('/admin/send-setup',limiter,auth,requireAdmin,(req,res,next)=>{
 const owners=(process.env.CLEANSURE_SUPER_ADMIN_EMAILS||'').split(',').map(v=>v.trim().toLowerCase());
 if(!isOwner(req.authUser))return res.status(403).json({error:'Owner access required'});next();
},requestAdminRecovery);
router.get('/admin/recovery-check',limiter,auth,requireAdmin,(_req,res)=>res.json({success:true}));

router.post('/admin/change-password',limiter,auth,requireAdmin,async(req,res)=>{
 res.set('Cache-Control','no-store');
 const parsed=z.object({currentPassword:z.string().min(1).max(128),password:z.string().min(12).max(72).refine(v=>Buffer.byteLength(v,'utf8')<=72)}).safeParse(req.body);
 if(!parsed.success)return res.status(400).json({error:'Enter current password and a new password of 12–72 bytes.'});
 try {
 const {currentPassword,password}=parsed.data;
 if(currentPassword===password)return res.status(400).json({error:'Choose a different password.'});
 const verified=await authClient.auth.signInWithPassword({email:req.authUser.email,password:currentPassword});
 if(verified.error||verified.data.user?.id!==req.authUser.id)return res.status(401).json({error:'Current password is incorrect.'});
 const updated=await supabase.auth.admin.updateUserById(req.authUser.id,{password});
 if(updated.error)return res.status(400).json({error:'Password could not be updated. Choose a strong new password.'});
 return res.json({success:true});
 }catch{return res.status(503).json({error:'Password change temporarily unavailable.'});}
});
