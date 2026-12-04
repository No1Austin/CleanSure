// Only unrestricted reusable CAD coupons are supported in this stage.
export async function promotionDiscount(code, subtotalCents) {
  if (!code) return {discountCents:0,code:null};
  const key=process.env.STRIPE_SECRET_KEY?.trim();
  if (!key) throw new Error('Promotion service unavailable');
  const params=new URLSearchParams({code:code.trim(),active:'true',limit:'100'});
  const headers={Authorization:`Bearer ${key}`};
  const response=await fetch(`https://api.stripe.com/v1/promotion_codes?${params}`,{headers,signal:AbortSignal.timeout(15000)});
  if(!response.ok) throw new Error('Promotion service unavailable');
  const list=await response.json();
  const matches=list.data?.filter(p=>p.code.toLowerCase()===code.trim().toLowerCase())||[];
  if(matches.length!==1||list.has_more) throw new Error('Promotion unavailable');
  const p=matches[0], r=p.restrictions||{};
  if(p.customer||p.customer_account||p.max_redemptions!=null||r.first_time_transaction||r.minimum_amount!=null||Object.keys(r.currency_options||{}).length|| (p.expires_at&&p.expires_at<=Date.now()/1000)) throw new Error('Restricted promotion not supported');
  let c=p.coupon||p.promotion?.coupon;
  if(typeof c==='string'){
    const result=await fetch(`https://api.stripe.com/v1/coupons/${encodeURIComponent(c)}`,{headers,signal:AbortSignal.timeout(15000)});
    if(!result.ok) throw new Error('Promotion unavailable'); c=await result.json();
  }
  if(!c?.valid||c.max_redemptions!=null||c.applies_to?.products?.length|| (c.redeem_by&&c.redeem_by<=Date.now()/1000)) throw new Error('Promotion unavailable');
  const discountCents=Math.min(subtotalCents,c.percent_off!=null?Math.round(subtotalCents*c.percent_off/100):c.currency==='cad'?c.amount_off:NaN);
  if(!Number.isSafeInteger(discountCents)||discountCents<=0||Math.round((subtotalCents-discountCents)*1.13)<50) throw new Error('This promotion requires a separate support booking');
  return {discountCents,code:p.code};
}
