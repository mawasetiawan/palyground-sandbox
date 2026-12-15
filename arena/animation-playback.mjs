import {POSSESSION_SLOTS} from './possession-config.mjs?v=0.3.92';
import {isDirectionalWalk,WALK_DIRECTIONS} from './aim-walk.mjs?v=0.3.91';
import {sanitizeTransition,defaultBlend} from './animation-transition-rules.mjs?v=0.3.91';
import {sanitizeCurve} from './animation-curve-policy.mjs?v=0.3.87';
// Visual playback settings and per-player one-shot continuation. No authoritative simulation writes.
export const PLAYBACK_SLOTS=['idle','move','walk',...WALK_DIRECTIONS.map(d=>d.id),'run','sprint','fly_idle','fly_move','dash_loop','prone_idle','jump','fall','land','hit','throw','pickup','holding','holding_small','holding_heavy','hit_reaction','hit_damage','hit_crouch','hit_fall','navigation_failed','charge','interact','death',...POSSESSION_SLOTS.map(s=>s.id)];
export const PLAYBACK_MODES=['loop','once','hold'];
export const DEFAULT_MODES=Object.freeze({idle:'loop',move:'loop',walk:'loop',run:'loop',sprint:'loop',fly_idle:'loop',fly_move:'loop',dash_loop:'loop',prone_idle:'loop',jump:'once',fall:'loop',land:'once',hit:'once',throw:'once',pickup:'once',holding:'loop',holding_small:'loop',holding_heavy:'loop',hit_reaction:'once',hit_damage:'once',hit_crouch:'once',hit_fall:'once',navigation_failed:'once',charge:'loop',interact:'once',death:'hold',...Object.fromEntries(POSSESSION_SLOTS.map(s=>[s.id,s.mode]))});
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const finite=n=>typeof n==='number'&&Number.isFinite(n);
export function playbackSettings(raw){
 let p=raw;if(typeof p==='string'){try{p=JSON.parse(p)}catch{p={}}}
 const result={};for(const k of new Set([...PLAYBACK_SLOTS,...Object.keys(p||{}).filter(k=>/^[a-z][a-z0-9_]{0,47}$/.test(k))])){const v=p?.[k];if(!v||typeof v!=='object')continue;const row=k.startsWith('transition_')?sanitizeTransition(v):sanitizeCurve(v);if(k.startsWith('transition_')){if(Object.keys(row).length)result[k]=row;continue}
 if(!isDirectionalWalk(k)&&!['death','hit_reaction','hit_damage','hit_crouch','hit_fall','navigation_failed','holding_small','holding_heavy'].includes(k)&&PLAYBACK_MODES.includes(v.mode))row.mode=v.mode;
 if(finite(v.rate))row.rate=clamp(v.rate,.1,3);
 for(const key of ['blendIn','blendOut'])if(finite(v[key]))row[key]=clamp(v[key],0,1);
 if(Object.keys(row).length)result[k]=row}
 return result
}
export function playbackRule(config,slot,layers={},overlay=false){
 const directional=isDirectionalWalk(slot),defaults=overlay?(finite(layers.blend)?layers.blend:.15):defaultBlend(directional?'walk':slot),v=directional?{...config?.walk,...config?.[slot]}:config?.[slot]||{};
 return {mode:directional?'loop':slot==='death'?'hold':['hit_reaction','hit_damage','hit_crouch','hit_fall','navigation_failed'].includes(slot)?'once':['holding_small','holding_heavy'].includes(slot)?'loop':v.mode||DEFAULT_MODES[slot]||(/^hit_combo_/.test(slot)?'once':'loop'),rate:v.rate??1,blendIn:v.blendIn??defaults,blendOut:v.blendOut??defaults}
}
const isHolding=k=>['holding','holding_small','holding_heavy'].includes(k);
const locomotion=new Set(['idle','walk','run','sprint','move']);
const baseTail=new Set(['land','hit','throw','pickup']);
const overlayTail=new Set(['hit','throw','pickup']);
const duration=(clips,name)=>Math.max(0,Number(clips[name]?.getClip?.()?.duration)||0);
const isLocomotion=p=>p.action==='idle'||p.action==='move'||!p.action;
const baseKey=p=>JSON.stringify([p.name,p.rule.mode,p.rule.mode==='loop'&&!['charge','dash_loop'].includes(p.state)?null:p.state,p.rule.mode==='loop'&&!['charge','dash_loop'].includes(p.state)?null:p.serial??0]);
const overlayKey=p=>JSON.stringify([p.name,p.mask,p.serial??0,p.rule.mode]);
export function createPlaybackTracker(){
 let base=null,over=null,epochSeen=null,deadSeen=false,revision=0;
 function reset(){base=over=null;revision++}
 function record(previous,plan,key,clipLength){
  if(previous?.key===key){previous.plan=plan;previous.duration=clipLength;return previous}
  return {key,plan,duration:clipLength,elapsed:0}
 }
 const running=r=>r&&r.plan.rule.mode==='once'&&r.elapsed+1e-6<r.duration;
 function update(raw,p,dt,epoch,clips,config,layers={}){
  const dead=p.hp<=0;if(epochSeen!==epoch||deadSeen!==dead){reset();epochSeen=epoch;deadSeen=dead}
  // The elapsed clock advances only while the corresponding visual clip was selected.
  for(const rec of [base,over])if(rec)rec.elapsed+=Math.max(0,dt)*rec.plan.rule.rate;
  let next={...raw,rule:playbackRule(config,raw.playbackSlot||(raw.hasClip===false?'idle':raw.state),layers,false)};
  if(raw.constraintMode)next.rule={...next.rule,mode:raw.constraintMode};
  if(raw.state==='hit_reaction'&&p.reactionRate>0&&raw.hasClip)next.rule={...next.rule,rate:p.reactionRate,mode:'once'};
  if(raw.state==='hit'&&raw.hasClip&&p.attackRate>0)next.rule={...next.rule,mode:'once',rate:p.attackRate};if(raw.overlay){next.overlay={...raw.overlay,rule:playbackRule(config,raw.overlay.playbackSlot||raw.overlay.event,layers,true)};if(raw.overlay.event==='hit'&&p.attackRate>0)next.overlay.rule={...next.overlay.rule,mode:'once',rate:p.attackRate}}
  const free=locomotion.has(raw.state)&&isLocomotion(p);
  // Allow the last short one-shot to complete after its gameplay window expires.
  // New gameplay actions, jumping/falling, landing or KO interrupt an old full-body tail.
  if(!dead&&p.grounded!==false&&running(base)&&!(base.plan.state==='hit'&&p.attackAt!=null)&&baseTail.has(base.plan.state)&&(!layers[base.plan.state]||layers[base.plan.state]==='full')&&base.plan.hasClip!==false&&locomotion.has(raw.state)){
   const sameEvent=base.plan.state==='land'?(p.landSeq??0)===(base.plan.serial??0):(p.actionSerial??0)===(base.plan.serial??0);
   const compatible=base.plan.state==='land'?(raw.state==='idle'&&(free||!!raw.overlay)):free&&(!raw.overlay||isHolding(raw.overlay.event));
   if(sameEvent&&compatible){const old=base.plan;next={...next,overlay:old.state==='land'?next.overlay:null,state:old.state,name:old.name,serial:old.serial,hasClip:true,playbackSlot:old.state,rule:playbackRule(config,old.state,layers,false)}}
  }
  if(!dead&&raw.state!=='dash_loop'&&(!raw.overlay||isHolding(raw.overlay.event))&&isLocomotion(p)&&running(over)&&!(over.plan.event==='hit'&&p.attackAt!=null)&&overlayTail.has(over.plan.event)&&layers[over.plan.event]===over.plan.mask&&(p.actionSerial??0)===(over.plan.serial??0)){
   const old=over.plan;next.overlay={...old,rule:playbackRule(config,old.event,layers,true)}
  }
  // A missing slot must never turn a fallback idle clip into a latched one-shot.
  next.once=next.rule.mode!=='loop';
  next.clear=dead||(!next.overlay&&raw.clear);
  const bk=baseKey(next);base=record(base,{...next,overlay:null},bk,duration(clips,next.name));
  next.baseKey=revision+'|'+bk;
  if(next.overlay){const o=next.overlay,ok=overlayKey(o);over=record(over,o,ok,duration(clips,o.name))}else over=null;
  return next
 }
 return {update,reset}
}
