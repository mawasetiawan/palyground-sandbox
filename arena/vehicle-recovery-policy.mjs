// Host-only bounded rollover recovery; pose history is not serialized.
const states=new WeakMap(),rad=Math.PI/180,fields=['x','y','z','angle','terrainPitch','terrainRoll'];
export const recoveryTilt=o=>Math.acos(Math.max(-1,Math.min(1,Math.cos(o.terrainPitch??0)*Math.cos(o.terrainRoll??0))));
export function recoveryPose(o){const p=Object.fromEntries(fields.map(k=>[k,o[k]??0]));return fields.every(k=>Number.isFinite(p[k]))?p:null}
export function observeVehicleRecovery(o,dt,paused=false){
 let s=states.get(o);if(!s){s={history:[],bad:0,wait:0,sample:0,cursor:0};states.set(o,s)}
 if(paused||o.grounded===false){s.bad=0;s.wait=0;return null}
 const p=recoveryPose(o),tilt=recoveryTilt(o),t=Math.max(0,Math.min(.075,dt||0));s.wait=Math.max(0,s.wait-t);s.sample+=t;
 if(!p||!Number.isFinite(tilt)||tilt>=65*rad){s.bad+=t;return s.bad>=1-1e-9&&s.wait<=1e-9?s:null}
 s.bad=0;s.cursor=0;
 if(o.grounded===true&&tilt<=55*rad&&s.sample>=.25){s.sample=0;const old=s.history[0];if(!old||Math.hypot(p.x-old.x,p.y-old.y,p.z-old.z)>.3||Math.abs(Math.atan2(Math.sin(p.angle-old.angle),Math.cos(p.angle-old.angle)))>.12||Math.abs(p.terrainPitch-old.terrainPitch)+Math.abs(p.terrainRoll-old.terrainRoll)>.08){s.history.unshift(p);s.history.length=Math.min(6,s.history.length)}}
 return null
}
export function nextRecoveryCandidate(s,o){s.wait=.4;const poses=s.history.filter(p=>!Number.isFinite(o.x)||!Number.isFinite(o.z)||Math.hypot(p.x-o.x,p.z-o.z)<=25);const count=poses.length+5,i=s.cursor++%count;if(i<poses.length)return {pose:{...poses[i]}};return {local:i-poses.length}}
export function resetRecoveredVehicle(o,p){Object.assign(o,p,{grounded:true,vehicleState:'idle',vehicleRecoverySeq:(o.vehicleRecoverySeq||0)+1});for(const k of ['vx','vy','vz','driveSpeed','inertiaX','inertiaZ','bodyPitch','bodyRoll','pitchVelocity','rollVelocity','impactYawRate','impactLock','steer','skid','assistHeld','assistActive'])o[k]=k==='assistHeld'||k==='assistActive'?false:0;for(const k of ['exitBraking','exitBrakeRate','vehicleImpactUntil','vehicleExitAt','vehicleExitDuration'])delete o[k];states.delete(o)}
