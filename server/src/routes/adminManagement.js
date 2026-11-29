import {Router} from 'express';
import {randomBytes} from 'node:crypto';
import {z} from 'zod';
import {supabase,authClient} from '../lib/supabase.js';
import {isOwner,isAdmin,isLegacy} from '../lib/adminAccess.js';
import {listAdminUsers} from '../lib/adminDirectory.js';
const r=Router();
const redirectTo='https://cleansure.ca/?adminPortal=1&adminResetPassword=1';
const wrap=fn=>async(req,res)=>{try{await fn(req,res)}catch(e){console.error('Admin management:',e.code||e.name);res.status(500).json({error:'Administrator operation failed. Check server logs.'});}};
const view=u=>({id:u.id,email:u.email,name:u.app_metadata?.cleansure_admin_name||u.email,role:isOwner(u)?'Super Admin':'Administrator',enabled:isAdmin(u),protected:isLegacy(u),lastSignIn:u.last_sign_in_at||null});
r.use((req,res,next)=>{res.set('Cache-Control','no-store');next()});
r.use(async(req,res,next)=>{try{const token=/^Bearer (.+)$/.exec(req.headers.authorization||'')?.[1];if(!token)return res.sendStatus(401);const {data,error}=await supabase.auth.getUser(token);if(error)return res.sendStatus(401);if(!isOwner(data.user))return res.status(403).json({error:'Super Admin access required'});req.owner=data.user;next()}catch{return res.sendStatus(503)}});
r.get('/',wrap(async(req,res)=>res.json({admins:(await listAdminUsers()).map(view)})));
r.post('/',wrap(async(req,res)=>{
 const p=z.object({name:z.string().trim().min(2).max(100),email:z.email().max(254)}).safeParse(req.body);if(!p.success)return res.status(400).json({error:'Enter a valid name and email'});
 const email=p.data.email.toLowerCase();
 const {data,error}=await supabase.auth.admin.createUser({email,password:randomBytes(48).toString('base64url'),email_confirm:true,app_metadata:{cleansure_admin:true,cleansure_admin_enabled:true,cleansure_admin_name:p.data.name,cleansure_created_by:req.owner.id}});
 if(error)return res.status(409).json({error:'Account could not be created. Email may already be registered.'});
 const sent=await authClient.auth.resetPasswordForEmail(email,{redirectTo});
 console.info('Admin created',{actor:req.owner.id,target:data.user.id,emailRequested:!sent.error});
 res.status(201).json({admin:view(data.user),emailRequested:!sent.error});
}));
r.post('/:id/:action',wrap(async(req,res)=>{
 if(!z.string().uuid().safeParse(req.params.id).success||!['enable','disable','resend'].includes(req.params.action))return res.sendStatus(400);
 const {data,error}=await supabase.auth.admin.getUserById(req.params.id);if(error||!data.user)return res.sendStatus(404);const u=data.user;
 if(isLegacy(u)||u.app_metadata?.cleansure_admin!==true)return res.status(403).json({error:'Existing protected accounts cannot be changed here.'});
 if(req.params.action==='resend'){if(!isAdmin(u))return res.status(409).json({error:'Enable the account first'});const result=await authClient.auth.resetPasswordForEmail(u.email,{redirectTo});if(result.error)return res.status(502).json({error:'Password email could not be requested'});return res.json({success:true});}
 const result=await supabase.auth.admin.updateUserById(u.id,{app_metadata:{...u.app_metadata,cleansure_admin_enabled:req.params.action==='enable'}});if(result.error)throw result.error;
 console.info('Admin access changed',{actor:req.owner.id,target:u.id,action:req.params.action});res.json({admin:view(result.data.user)});
}));
export default r;
