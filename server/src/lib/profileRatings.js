import {supabase} from './supabase.js';
export async function profileRatings(kind, keys){
 if(!keys.length)return new Map();
 const {data,error}=await supabase.rpc('cs_profile_ratings',{p_kind:kind,p_keys:keys});
 if(error)throw error;
 return new Map(data.map(r=>[r.profile_key,r]));
}
