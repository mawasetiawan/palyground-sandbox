// Damage thresholds are expressed in percent of maximum HP; vehicle speeds in km/h.
export const HIT_SLOTS=['hit_damage','hit_crouch','hit_fall'];
export const HIT_CATALOG=HIT_SLOTS.map((id,i)=>({id,label:['Hit Damage','Hit Crouch','Hit Fall'][i],mode:'once',event:id}));
export const HIT_DEFAULTS=Object.freeze({hitEventsEnabled:true,hitDamageMin:15,hitDamageMax:35,hitCrouchMin:30,hitCrouchMax:60,hitFallMin:50,hitFallMax:80,hitCrouchThreshold:35,hitVehicleCrouchSpeed:10,hitVehicleFallSpeed:25,hitVehicleCriticalSpeed:50,hitVehicleCriticalDamage:90,hitFallHeightMin:3,hitFallHeightMax:10,hitDamageSeconds:.5,hitCrouchSeconds:.85,hitFallSeconds:1.2});
export const HIT_RANGES=Object.freeze({...Object.fromEntries(['hitDamageMin','hitDamageMax','hitCrouchMin','hitCrouchMax','hitFallMin','hitFallMax','hitCrouchThreshold','hitVehicleCriticalDamage'].map(k=>[k,[0,100]])),hitVehicleCrouchSpeed:[1,150],hitVehicleFallSpeed:[2,200],hitVehicleCriticalSpeed:[3,250],hitFallHeightMin:[.5,50],hitFallHeightMax:[1,100],hitDamageSeconds:[.1,10],hitCrouchSeconds:[.1,10],hitFallSeconds:[.1,10]});
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),mix=(a,b,t)=>a+(b-a)*clamp(t,0,1);
export function normalizeHitEvents(raw={}){
 const c={...HIT_DEFAULTS};if(typeof raw.hitEventsEnabled==='boolean')c.hitEventsEnabled=raw.hitEventsEnabled;
 for(const [k,[lo,hi]] of Object.entries(HIT_RANGES))if(typeof raw[k]==='number'&&Number.isFinite(raw[k]))c[k]=clamp(raw[k],lo,hi);
 for(const p of ['hitDamage','hitCrouch','hitFall'])c[p+'Max']=Math.max(c[p+'Min'],c[p+'Max']);
 c.hitVehicleFallSpeed=Math.max(c.hitVehicleCrouchSpeed+1,c.hitVehicleFallSpeed);c.hitVehicleCriticalSpeed=Math.max(c.hitVehicleFallSpeed+1,c.hitVehicleCriticalSpeed);c.hitFallHeightMax=Math.max(c.hitFallHeightMin+.1,c.hitFallHeightMax);return c
}
const result=(slot,percent,c)=>({slot,percent,amount:Math.max(0,Number(((c.health||100)*percent/100).toFixed(3)))});
export function classifyAttackHit(amount,c={}){
 if(!(amount>0))return {slot:'hit_damage',amount:0,percent:0};
 const h=normalizeHitEvents(c),pct=amount/(c.health||100)*100;
 if(!h.hitEventsEnabled)return {slot:'hit_damage',amount,percent:pct};
 return pct>h.hitCrouchThreshold?result('hit_crouch',clamp(pct,h.hitCrouchMin,h.hitCrouchMax),c):result('hit_damage',clamp(pct,h.hitDamageMin,h.hitDamageMax),c)
}
export function classifyVehicleHit(speedMS,amount,c={},exit=false){
 const h=normalizeHitEvents(c),speed=Math.max(0,Number(speedMS)||0)*3.6;
 if(!h.hitEventsEnabled)return {slot:'hit_damage',amount,percent:amount/(c.health||100)*100};
 if(!(amount>0))return {slot:'hit_damage',amount:0,percent:0};
 if(speed>h.hitVehicleCriticalSpeed)return result('hit_fall',h.hitVehicleCriticalDamage,c);
 if(exit||speed>=h.hitVehicleFallSpeed)return result('hit_fall',mix(h.hitFallMin,h.hitFallMax,(speed-h.hitVehicleFallSpeed)/(h.hitVehicleCriticalSpeed-h.hitVehicleFallSpeed)),c);
 if(speed>=h.hitVehicleCrouchSpeed)return result('hit_crouch',mix(h.hitCrouchMin,h.hitCrouchMax,(speed-h.hitVehicleCrouchSpeed)/(h.hitVehicleFallSpeed-h.hitVehicleCrouchSpeed)),c);
 return result('hit_damage',clamp(amount/(c.health||100)*100,h.hitDamageMin,h.hitDamageMax),c)
}
export function classifyLandingHit(verticalSpeed,c={}){
 const h=normalizeHitEvents(c),height=Math.max(0,verticalSpeed)**2/(2*Math.max(.01,c.gravity||9.8));
 if(!h.hitEventsEnabled||height+1e-6<h.hitFallHeightMin)return null;
 return result('hit_fall',mix(h.hitFallMin,h.hitFallMax,(height-h.hitFallHeightMin)/(h.hitFallHeightMax-h.hitFallHeightMin)),c)
}
export function hitReactionTiming(w,c,slot){
 const h=normalizeHitEvents(c),profile=w?.reaction?.profiles?.[slot],legacy=w?.reaction?.ms>0?w.reaction:null;
 if(!h.hitEventsEnabled)return legacy;
 return profile?.ms>0?profile:legacy||{ms:Math.round(h[({hit_damage:'hitDamage',hit_crouch:'hitCrouch',hit_fall:'hitFall'})[slot]+'Seconds']*1000),rate:1}
}
