import {supabase} from './supabase.js';
import {isAdmin,isLegacy} from './adminAccess.js';
export async function listAdminUsers(){
 const result=[];
 for(let page=1;page<=100;page++){
  const {data,error}=await supabase.auth.admin.listUsers({page,perPage:100});
  if(error)throw error;
  result.push(...data.users.filter(u=>isLegacy(u)||u.app_metadata?.cleansure_admin===true));
  if(data.users.length<100)return result;
 }
 throw Error('Directory exceeds supported size');
}
export async function findAdminByEmail(email){return (await listAdminUsers()).find(u=>u.email?.toLowerCase()===email&&isAdmin(u));}
