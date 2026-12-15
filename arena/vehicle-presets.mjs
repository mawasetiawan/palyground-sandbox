import {normalizePossession,VEHICLE_FIELDS,VEHICLE_DYNAMICS_FIELDS} from './possession-config.mjs?v=0.3.97';
const tuneKeys=[...Object.keys(VEHICLE_FIELDS),...Object.keys(VEHICLE_DYNAMICS_FIELDS),'dynamics','autoPhysicsSleep','controlMode','assistEnabled','assistRadius','assistWeight','assistPullSpeed','assistResponse','assistSteerRate','assistSteerLimit','assistLookAhead','assistAutoBrake','assistAutoGear','assistCruise','assistCruiseSpeed'];
export const MAX_VEHICLE_PRESETS=12;
export function vehicleTuning(raw={}){const v=normalizePossession({vehicle:raw}).vehicle;return {...Object.fromEntries(tuneKeys.filter(k=>Object.hasOwn(v,k)).map(k=>[k,v[k]])),controlMode:v.controlMode||'directional'}}
export const BUILTIN_VEHICLE_PRESETS=Object.freeze([
 {id:'balanced',name:'Balanced',vehicle:vehicleTuning({})},
 {id:'sport',name:'Sport',vehicle:vehicleTuning({mass:1100,maxSpeed:22,reverseSpeed:5,acceleration:9,brake:16,drag:1.1,grip:12,lateralLimit:15,spinout:.35,bodyRoll:8,bodyPitch:8})},
 {id:'heavy',name:'Heavy',vehicle:vehicleTuning({mass:2200,maxSpeed:9,reverseSpeed:3,acceleration:2.5,brake:7,grip:6,lateralLimit:5,bodyRoll:22,bodyPitch:17,spring:10,damping:6,impactBounce:.12})},
 {id:'drift',name:'Drift',vehicle:vehicleTuning({mass:850,maxSpeed:18,acceleration:7,brake:11,grip:3.5,lateralLimit:4,spinout:1.15,steerAngle:42,bodyRoll:12,impactBounce:.18})}
]);
export function normalizeVehiclePresets(raw){if(!Array.isArray(raw)||raw.length>MAX_VEHICLE_PRESETS)throw Error('Invalid vehicle preset library (maximum '+MAX_VEHICLE_PRESETS+')');const seen=new Set();return raw.map(p=>{if(!p||typeof p.id!=='string'||!/^vp_[a-zA-Z0-9_-]{1,44}$/.test(p.id)||seen.has(p.id)||typeof p.name!=='string'||!p.name.trim()||p.name.length>48||!p.vehicle||typeof p.vehicle!=='object'||Array.isArray(p.vehicle))throw Error('Invalid vehicle preset');seen.add(p.id);return {id:p.id,name:p.name.trim(),vehicle:vehicleTuning(p.vehicle)}})}
export function applyVehiclePreset(possession,preset){if(possession?.preset!=='vehicle')return null;return {...possession,vehicle:{...possession.vehicle,...vehicleTuning(preset.vehicle)}}}
export function upsertVehiclePreset(list,id,name,vehicle){const next=[...list],i=next.findIndex(p=>p.id===id),entry={id,name:name.trim(),vehicle:vehicleTuning(vehicle)};if(i>=0)next[i]=entry;else next.push(entry);return normalizeVehiclePresets(next)}
