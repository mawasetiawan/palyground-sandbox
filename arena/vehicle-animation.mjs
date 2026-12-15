import {isolateDoorClip} from './vehicle-door-animation-policy.mjs?v=0.4.76';
import * as THREE from 'three';
import {vehicleClipName} from './vehicle-rig-policy.mjs?v=0.4.12';
// Only a stable entry/exit event can start a one-shot. Approach staging is not Enter.
export function createVehicleAnimation(root,clips,config){
 const mixer=new THREE.AnimationMixer(root),names=clips.map(c=>c.name),actions={};
 for(const phase of ['enter','exit','idle','move']){const name=vehicleClipName(names,phase,config?.[phase]),clip=clips.find(c=>c.name===name);if(clip)actions[phase]=mixer.clipAction(clip)}
 for(const id of ['fl','fr','rl','rr']){const phase='enter_'+id,name=config?.[phase],clip=clips.find(c=>c.name===name),doorClip=isolateDoorClip(clip);if(doorClip)actions[phase]=mixer.clipAction(doorClip)}
 let active=null,key='',exit=null,lastExitStamp=null,lastEnterStamp=null,activeOnce=false;const doorEvents=new Map();
 const eventActions=new Set(Object.entries(actions).filter(([k])=>k==='exit'||k.startsWith('enter')).map(([,a])=>a));
 function begin(action,once,next){mixer.stopAllAction();active=action;key=next;activeOnce=once;active.reset();active.enabled=true;active.paused=false;active.setEffectiveTimeScale(1).setEffectiveWeight(1);active.setLoop(once?THREE.LoopOnce:THREE.LoopRepeat,once?1:Infinity);active.clampWhenFinished=once;active.play()}
 function sample(action,t){action.paused=true;action.time=Math.min(action.getClip().duration,Math.max(0,t)*action.getClip().duration);mixer.update(0)}
 return {update(p,o,d,now,dt,occupants=[]){
  const entering=occupants.filter(a=>a.possession?.phase==='enter'&&!a.possession.enterStaging),wanted=new Map();for(const a of entering){const s=a.possession,action=actions['enter_'+String(s.doorId||'').toLowerCase()]||actions.enter;if(action&&!wanted.has(action))wanted.set(action,{stamp:s.phaseAt,duration:d.entryDoors?.[s.doorId]?.enterSeconds||d.enterSeconds})}
  if(wanted.size){if(active){active.stop();active=null;key='';activeOnce=false}for(const [action] of doorEvents)if(!wanted.has(action)){action.stop();doorEvents.delete(action)}for(const [action,event] of wanted){if(doorEvents.get(action)!==event.stamp){action.reset();action.enabled=true;action.setEffectiveWeight(1).setLoop(THREE.LoopOnce,1);action.clampWhenFinished=true;action.play();doorEvents.set(action,event.stamp)}action.paused=true;action.time=Math.max(0,Math.min(1,(now-event.stamp)/1000/Math.max(.1,event.duration)))*action.getClip().duration}mixer.update(0);return}if(doorEvents.size){for(const [action] of doorEvents)action.stop();doorEvents.clear()}

  const raw=p?.possession?.phase,phase=raw==='enter'&&p.possession.enterStaging?'approach':raw,stamp=phase==='exit'?p.possession.phaseAt:o.vehicleExitAt;
  if(Number.isFinite(stamp)&&stamp!==lastExitStamp&&now-stamp>=-250&&now-stamp<=((o.vehicleExitDuration??d.exitSeconds)+.5)*1000){lastExitStamp=stamp;exit={stamp,elapsed:0,completed:false}}
  if(['active','enter','approach'].includes(phase))exit=null;
  const exiting=phase==='exit'||!!(exit&&!exit.completed&&!p),kind=exiting?'exit':phase==='enter'?'enter':Math.hypot(o.vx||0,o.vz||0)>.1?'move':'idle';
  if(kind==='enter'||kind==='exit'){
   const door=p?.possession?.doorId,action=kind==='enter'?(actions['enter_'+String(door||'').toLowerCase()]||actions.enter):actions[kind],event=kind==='enter'?p.possession.phaseAt:exit?.stamp??stamp,next=kind+'|'+event;
   if(!action){if(kind==='exit'&&exit&&!p)exit.completed=true;if(active&&!activeOnce)mixer.update(dt);return}
   if(next!==key){if(kind==='enter'&&event===lastEnterStamp)return;if(kind==='enter')lastEnterStamp=event;begin(action,true,next)}
   const duration=Math.max(.1,kind==='enter'?(d.entryDoors?.[door]?.enterSeconds||d.enterSeconds):o.vehicleExitDuration??d.exitSeconds);let elapsed=Math.max(0,(now-event)/1000);
   if(kind==='exit'&&exit){exit.elapsed=Math.min(duration,Math.max(exit.elapsed+dt,Math.min(elapsed,exit.elapsed+Math.max(dt,.05))));elapsed=exit.elapsed;if(elapsed>=duration&&!p)exit.completed=true}
   sample(active,elapsed/duration);return
  }
  const action=[actions[kind],actions.idle].find(a=>a&&!eventActions.has(a));
  if(!action){if(active&&activeOnce)sample(active,1);return}
  if(key!==kind||active!==action)begin(action,false,kind);mixer.update(dt)
 },dispose(){mixer.stopAllAction();mixer.uncacheRoot(root)}}}
