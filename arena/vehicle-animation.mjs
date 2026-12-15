import * as THREE from 'three';
import {vehicleClipName} from './vehicle-rig-policy.mjs?v=0.4.12';
import {DOOR_KEYS,doorClipFor,doorEventRows} from './vehicle-door-animation-policy.mjs?v=0.4.77-r2';
export function createVehicleAnimation(root,clips,config){
 const mixer=new THREE.AnimationMixer(root),names=clips.map(c=>c.name),doors={},loops={};
 for(const key of DOOR_KEYS){const clip=doorClipFor(clips.find(c=>c.name===config?.[key]),key)||clips.map(c=>doorClipFor(c,key)).find(Boolean);if(clip)doors[key]=mixer.clipAction(clip)}
 for(const key of ['idle','move']){const clip=clips.find(c=>c.name===vehicleClipName(names,key,config?.[key]));if(clip)loops[key]=mixer.clipAction(clip)}
 const activeDoors=new Map();let loop=null;
 return {update(p,o,d,now,dt,occupants=[]){
  const wanted=doorEventRows(p&&!occupants.includes(p)?[p,...occupants]:occupants,o,d,now);
  for(const [key,action] of activeDoors)if(!wanted.has(key)){action.stop();activeDoors.delete(key)}
  for(const [key,event] of wanted){const action=doors[key];if(!action)continue;if(!activeDoors.has(key)){action.reset().setEffectiveWeight(1).setLoop(THREE.LoopOnce,1);action.clampWhenFinished=true;action.play();activeDoors.set(key,action)}action.enabled=true;action.paused=true;action.time=Math.min(1,Math.max(0,(now-event.stamp)/1000/Math.max(.1,event.duration)))*action.getClip().duration}
  // Avoid full-rig idle/move tracks overriding moving door bones.
  if(activeDoors.size){if(loop){loop.stop();loop=null}mixer.update(0);return}
  const next=loops[Math.hypot(o.vx||0,o.vz||0)>.1?'move':'idle']||loops.idle;
  if(next!==loop){loop?.stop();loop=next;if(loop)loop.reset().setEffectiveWeight(1).setEffectiveTimeScale(1).setLoop(THREE.LoopRepeat,Infinity).play()}if(loop)mixer.update(dt);else mixer.update(0)
 },dispose(){mixer.stopAllAction();mixer.uncacheRoot(root)}}
}
