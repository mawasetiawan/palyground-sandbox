// Aim is a temporary gait override; never mutate the manual Walk/Run selection.
export function aimWalkActive(p,input,fresh=true,at=0){
 return !!(fresh&&p?.hp>0&&p.held&&!p.aiSource&&(!p.actorType||p.actorType==='player')&&input?.charging===true&&!p.prone&&!p.flying&&!(['hit','hit_reaction','interact'].includes(p.action)&&p.actionUntil>at))
}
export const effectiveWalk=(input,aiming)=>!!aiming||input?.walk===true;
export const WALK_DIRECTIONS=Object.freeze([
 {id:'walk_0',angle:0,label:'Forward'},{id:'walk_45',angle:45,label:'Forward Right'},{id:'walk_90',angle:90,label:'Right'},{id:'walk_135',angle:135,label:'Back Right'},{id:'walk_180',angle:180,label:'Backward'},{id:'walk_n135',angle:-135,label:'Back Left'},{id:'walk_n90',angle:-90,label:'Left'},{id:'walk_n45',angle:-45,label:'Forward Left'}
]);
export const isDirectionalWalk=s=>WALK_DIRECTIONS.some(d=>d.id===s);
export const WALK_CATALOG=WALK_DIRECTIONS.map(d=>({id:d.id,label:'Walk '+d.angle+'° · '+d.label,mode:'loop',event:'walk'}));
export function localWalkVector(x,z,yaw=0){
 x=Number(x)||0;z=Number(z)||0;yaw=Number(yaw)||0;const n=Math.max(1,Math.hypot(x,z));x/=n;z/=n;
 const horizontal=x*Math.cos(yaw)-z*Math.sin(yaw),vertical=x*Math.sin(yaw)+z*Math.cos(yaw),magnitude=Math.min(1,Math.hypot(horizontal,vertical));
 // World/actor +Z is forward; anatomical right is actor-local -X.
 // Keep raw local X for diagnostics, but slot angles are right-positive.
 return {horizontal,vertical,magnitude,angle:magnitude<.00001?0:Math.atan2(-horizontal,vertical)*180/Math.PI}
}
export function directionWeights(angle){
 const a=((Number(angle)||0)%360+360)%360,i=Math.floor(a/45),t=(a-i*45)/45;
 return [{...WALK_DIRECTIONS[i],weight:1-t},{...WALK_DIRECTIONS[(i+1)%8],weight:t}].filter(d=>d.weight>1e-8)
}
export function directionalWalkRows(angle,clips,fallback,ruleFor){
 const rows=new Map(),available=WALK_DIRECTIONS.filter(d=>clips['RB_slot_'+d.id]);
 const closest=a=>available.reduce((best,d)=>{const dist=x=>Math.abs(((x-a+540)%360)-180);return !best||dist(d.angle)<dist(best.angle)?d:best},null);
 for(const d of directionWeights(angle)){const chosen=clips['RB_slot_'+d.id]?d:!fallback?closest(d.angle):null,name=chosen?'RB_slot_'+chosen.id:fallback;if(!name)continue;
  const existing=rows.get(name);if(existing)existing.weight+=d.weight;else rows.set(name,{key:'gait:'+name,name,slot:'walk',directionSlot:chosen?.id||'walk',weight:d.weight,rule:{...ruleFor(chosen?.id||'walk'),mode:'loop'},sync:true})
 }return [...rows.values()]
}
