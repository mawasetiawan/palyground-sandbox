import {sanitizeMatrixFields} from './locomotion-transition-matrix.mjs?v=0.3.91';
// State-to-state visual blending, independent of gameplay conditions.
export const TRANSITION_CURVES=['linear','smoothstep','smootherstep','cosine'];
export const TRANSITION_STATES=['idle','walk','run','sprint','move','jump','fall','land','dash_loop','prone_idle','fly_idle','fly_move','hit','hit_reaction','charge','throw','pickup','interact','navigation_failed','death'];
const gait=new Set(['idle','walk','run','sprint','move']),priority=new Set(['hit','hit_reaction','death','dash_loop','throw','pickup','interact']);
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
export const transitionKey=(from,to)=>'transition_'+from+'_'+to;
export function sanitizeTransition(v={}){const r=sanitizeMatrixFields(v);if(typeof v.transitionDuration==='number'&&Number.isFinite(v.transitionDuration))r.transitionDuration=clamp(v.transitionDuration,0,1);if(TRANSITION_CURVES.includes(v.transitionCurve))r.transitionCurve=v.transitionCurve;return r}
export function defaultBlend(slot){return gait.has(slot)?.28:priority.has(slot)?.12:.22}
export function transitionRule(config,from,to,sourceRule,destRule){
 const override=sanitizeTransition(config?.[transitionKey(from,to)]),fast=priority.has(to);
 const fallback=fast?(destRule?.blendIn??defaultBlend(to)):Math.max(sourceRule?.blendOut??defaultBlend(from),destRule?.blendIn??defaultBlend(to));
 return {duration:override.transitionDuration??fallback,curve:override.transitionCurve??'smootherstep',custom:Object.keys(override).length>0}
}
export function blendAlpha(t,curve){t=clamp(t,0,1);return curve==='linear'?t:curve==='cosine'?(1-Math.cos(Math.PI*t))/2:curve==='smoothstep'?t*t*(3-2*t):t*t*t*(t*(6*t-15)+10)}
export function createTransitionController(){
 let weights=new Map(),destination=new Map(),active=null,previous=null,signature=null,serial=0;
 const normalize=m=>{const sum=[...m.values()].reduce((s,w)=>s+w,0);return new Map([...m].filter(([,w])=>w>1e-9).map(([k,w])=>[k,w/(sum||1)]))};
 const mix=(a,b,t)=>normalize(new Map([...new Set([...a.keys(),...b.keys()])].map(k=>[k,(a.get(k)||0)*(1-t)+(b.get(k)||0)*t])));
 function reset(){weights=new Map();destination=new Map();active=null;previous=null;signature=null;serial=0}
 function update(targets,dt,context){
  const desired=normalize(new Map(targets.map(t=>[t.key,t.weight]))),state=context.state,rule=context.rule,config=context.config||{},sig=JSON.stringify([state,context.continuousGait&&gait.has(state)?'gait':[...desired.keys()].sort()]);
  dt=Math.max(0,dt);
  if(!previous||!weights.size){weights=desired;destination=desired;previous={state,rule};signature=sig;active=null;return weights}
  if(sig!==signature){const r=transitionRule(config,previous.state,state,previous.rule,rule);active={...r,id:++serial,from:previous.state,to:state,elapsed:0,alpha:0,source:new Map(weights),interrupted:!!active};destination=desired;signature=sig;
   if(r.duration===0||!desired.size){weights=desired;active=null}
  }else{
   destination=mix(destination,desired,1-Math.exp(-dt/.06));
   if(active){active.elapsed=Math.min(active.duration,active.elapsed+dt);active.alpha=blendAlpha(active.duration?active.elapsed/active.duration:1,active.curve);weights=mix(active.source,destination,active.alpha);if(active.elapsed>=active.duration)active=null}
   else weights=destination;
  }
  previous={state,rule};return weights
 }
 return {update,reset,diagnostics:()=>active?{id:active.id,from:active.from,to:active.to,duration:active.duration,elapsed:active.elapsed,alpha:active.alpha,curve:active.curve,custom:active.custom,interrupted:active.interrupted}:null}
}
