import {REACTIVE_AI_FIELDS} from './reactive-ai-policy.mjs?v=0.4.59';
// Per-map optional global overrides. Disabled groups never alter authored profiles.
export const AI_GLOBAL_GROUPS=[
 {key:'push',title:'Navigation Push',fields:[
 ['pushEnabled','Push blocking actors',true],['pushWait','Blocked wait (s)',1.5,.3,8,.1],['pushForce','Push speed (m/s)',3,0,8,.1],['pushCooldown','Push cooldown (s)',2,.5,10,.1],['pushDirection','Push direction','forward',['forward','side']]]},
 {key:'navigation',title:'Navigation & Interaction',fields:[
 ['awareness','Awareness radius (m)',10,2,25,.5],['roamRadius','Roam radius (m)',5,1,18,.5],['routeChance','Route probability',.65,0,1,.05],['routeJoinRadius','Route join radius (m)',6,1,20,.5],['interactChance','Interact probability',.35,0,1,.05]]},
 {key:'combat',title:'Combat & Retaliation',fields:[
 ['courage','Courage / attack confidence',.5,0,1,.05],['throwRange','Throw range (m)',6,2,12,.5],['retaliationRadius','NPC retaliation radius (m)',8,2,25,.5],['retaliationTimeout','NPC retaliation timeout (s)',12,2,30,.5]]},
 {key:'vehicle',title:'Vehicle Behavior',fields:[
 ['vehicleDrive','Allow NPC / AI drivers',true],['vehicleChance','Driver preference',.7,0,1,.05],['vehicleSearch','Vehicle search radius (m)',12,2,40,.5],['vehicleSeconds','Maximum drive time (s)',60,5,300,5]]},
 {key:'reactive',title:'Reactive AI & LOD',fields:REACTIVE_AI_FIELDS.filter(([k])=>!k.startsWith('mumble'))},
 {key:'mumble',title:'Mumble Chat',fields:REACTIVE_AI_FIELDS.filter(([k])=>k.startsWith('mumble'))},
 {key:'respawn',title:'Respawn',fields:[['respawnEnabled','Allow NPC / AI respawn',true]]}
];
export function normalizeGlobalAI(raw){if(typeof raw==='string')try{raw=JSON.parse(raw)}catch{raw={}}const out={};for(const g of AI_GLOBAL_GROUPS){const src=raw?.[g.key]||{},group={override:src.override===true};for(const [k,,d,min,max] of g.fields){const v=src[k];group[k]=typeof d==='boolean'?typeof v==='boolean'?v:d:Array.isArray(min)?min.includes(v)?v:d:typeof v==='number'&&Number.isFinite(v)?Math.max(min,Math.min(max,v)):d}out[g.key]=group}return out}
export function effectiveAIProfile(profile,global){if(!profile)return profile;const next={...profile};for(const g of AI_GLOBAL_GROUPS){const override=global?.[g.key];if(!override?.override)continue;for(const [k] of g.fields){if(g.key==='navigation'&&profile.routeLane&&['routeChance','routeJoinRadius'].includes(k))continue;next[k]=override[k]}}return next}
export function globalDriverChance(global){return global?.vehicle?.override?global.vehicle.vehicleChance:undefined}
