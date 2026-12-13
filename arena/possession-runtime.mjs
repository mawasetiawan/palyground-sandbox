import {queueVehiclePawnHit} from './vehicle-pawn-hit.mjs?v=0.4.04';
import {createWheelSupport} from './wheel-support.mjs?v=0.4.00';
import {itemCollision,itemTouchesActor,legacyGroundProxy} from './item-collision.mjs?v=0.3.48';
import {physicsMass,recordVehicleContact} from './vehicle-contact.mjs?v=0.3.98';
import {vehicleStyle} from './input-gestures.mjs?v=0.3.95';
import {vehicleMotion,vehicleContact,resetVehicleDynamics} from './vehicle-dynamics.mjs?v=0.3.95';
import {blockPawnChassis as blockDynamicPawn,pawnObstacle,moveConstraint} from './constraint-physics.mjs?v=0.3.93';
import {localPoint,driveStep,angleDelta,approachValue,scaledVehiclePossession} from './possession-config.mjs?v=0.3.92';
import {itemDefinition,itemActor,worldFloorEnabled} from './world-config.mjs?v=0.3.56';
import {moveMeshCapsule,capsuleOverlap} from './mesh-collision.mjs?v=0.3.20';
// Host is the sole owner of both sides of the association. No client-owned rigid body.
const distance=(a,b)=>Math.hypot(a.x-b.x,(a.y||0)-(b.y||0),a.z-b.z),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const pose=(p,q)=>{p.x=q.x;p.y=q.y;p.z=q.z};
// Conservative chassis occupancy for ordinary pawn movement.
export const blockPawnChassis=blockDynamicPawn;
const edgeOK=(q,c,r)=>Math.abs(q.x)<=c.arena/2-r&&Math.abs(q.z)<=c.arena/2-r;
// Only the owner can cross its reserved chassis during transfer.
function freePoint(w,p,q,c,collider,exclude=null){return [q.x,q.y,q.z].every(Number.isFinite)&&edgeOK(q,c,c.playerRadius)&&q.y>=-.01&&!pawnObstacle(w,q,c,exclude)&&(!collider||!capsuleOverlap(collider,q,c.playerRadius,c.playerHeight))&&Object.values(w.players||{}).every(a=>a===p||a.hp<=0||(a.y||0)+c.playerHeight<=q.y||q.y+c.playerHeight<=(a.y||0)||Math.hypot(a.x-q.x,a.z-q.z)>=c.playerRadius*2)}
function looseClear(w,q,c){return !Object.entries(w.items||{}).some(([id,o])=>o.kind!=='constraint'&&o.kind!=='interact'&&o.state==='ground'&&itemTouchesActor(itemCollision(w,id)||legacyGroundProxy(itemDefinition(w,o,c).hitRadius||.25),[o.x,o.y||0,o.z],q,c.playerRadius,c.playerHeight,-.001))}
function exitClear(w,p,q,c,collider){return freePoint(w,p,q,c,collider)&&looseClear(w,q,c)}
const xyz=q=>[q.x,q.y||0,q.z],from=a=>Array.isArray(a)&&a.length===3&&a.every(Number.isFinite)?{x:a[0],y:a[1],z:a[2]}:null;
function transferClear(w,p,a,b,c,collider,exclude){const n=Math.max(1,Math.ceil(distance(a,b)/Math.max(.035,c.playerRadius*.3)));if(n>600)return false;for(let i=1;i<=n;i++){const t=i/n,q={x:a.x+(b.x-a.x)*t,y:(a.y||0)+(b.y-(a.y||0))*t,z:a.z+(b.z-a.z)*t};if(!freePoint(w,p,q,c,collider,exclude)||!looseClear(w,q,c))return false}return true}
function vehicleExitPlan(w,p,o,d,row,c,collider,floor){const s=p.possession,authored=localPoint(o,row,d.exit),approach=localPoint(o,row,d.approach),support=createWheelSupport(w,c,collider,s.itemId,floor),start={x:p.x,y:p.y||0,z:p.z};
 const grounded=q=>{const y=support(q.x,q.z,Math.max(-.01,Math.min(q.y,(o.y||0))-2),Math.max(q.y,(o.y||0)+.5));return y===null?null:{...q,y:Math.max(0,y)+.005}};
 const route=q=>{if(!q||!exitClear(w,p,q,c,collider))return null;if(transferClear(w,p,start,q,c,collider,s.itemId))return {target:q,via:null};if(distance(start,approach)>.065&&distance(approach,q)>.065&&transferClear(w,p,start,approach,c,collider,s.itemId)&&transferClear(w,p,approach,q,c,collider,s.itemId))return {target:q,via:approach};return null};
 const supported=q=>support(q.x,q.z,Math.max(-.01,q.y-.65),q.y+.02)!==null;
 let plan=supported(authored)?route(authored):null;if(plan)return plan;plan=route(grounded(authored));if(plan)return plan;
 const heading=Math.atan2(authored.x-o.x,authored.z-o.z),radius=Math.max(scaledVehiclePossession(d,row).radius+c.playerRadius+.1,Math.hypot(authored.x-o.x,authored.z-o.z));
 // Local search only, never teleport to a previous location of the car.
 for(const extra of [0,.35,.7,1.2,2,3.5])for(const angle of [0,Math.PI/8,-Math.PI/8,Math.PI/4,-Math.PI/4,Math.PI/2,-Math.PI/2,3*Math.PI/4,-3*Math.PI/4,Math.PI]){const a=heading+angle,r=radius+extra;plan=route(grounded({x:o.x+Math.sin(a)*r,y:authored.y,z:o.z+Math.cos(a)*r}));if(plan)return plan}
 return null
}
export function vehicleExitPoint(w,p,o,d,row,c,collider,floor){return vehicleExitPlan(w,p,o,d,row,c,collider,floor)?.target||null}
function stopVehicle(o){Object.assign(o,{driveSpeed:0,steer:0,vx:0,vy:0,vz:0});resetVehicleDynamics(o)}
function setExitPlan(s,plan){if(plan){s.exitTarget=xyz(plan.target);if(plan.via)s.exitVia=xyz(plan.via);else delete s.exitVia}else{delete s.exitTarget;delete s.exitVia}}
function movePawn(w,p,q,c,collider,floor,dt,speed,exclude=null,guard=false){const prior={x:p.x,y:p.y||0,z:p.z};const len=distance(p,q),t=Math.min(1,speed*dt/Math.max(.00001,len)),delta={x:(q.x-p.x)*t,y:(q.y-(p.y||0))*t,z:(q.z-p.z)*t};const next=collider?moveMeshCapsule(collider,prior,delta,c.playerRadius,c.playerHeight,floor):{x:p.x+delta.x,y:Math.max(floor?0:-100,(p.y||0)+delta.y),z:p.z+delta.z};if(guard){if(transferClear(w,p,prior,next,c,collider,exclude))pose(p,next);return distance(p,q)<.065&&transferClear(w,p,p,q,c,collider,exclude)}if(edgeOK(next,c,c.playerRadius)){pose(p,next);blockDynamicPawn(w,p,prior,c,exclude)}return distance(p,q)<.065}
function phase(p,name,now){p.possession.phase=name;p.possession.phaseAt=now;p.actionSerial=(p.actionSerial||0)+1;p.action=name==='approach'?'move':'possess_'+name;p.actionUntil=0}
export function possessionDistance(w,p,o,c){const d=itemDefinition(w,o,c);return distance(p,localPoint(o,itemActor(w,o.actorId),d.possession.approach))}
export function canPossess(w,p,o,c){return w.phase==='playing'&&!p.aiSource&&p.hp>0&&p.grounded&&!p.held&&!p.possession&&!p.prone&&!p.flying&&o.kind==='constraint'&&o.state==='ground'&&!o.useBy&&possessionDistance(w,p,o,c)<=itemDefinition(w,o,c).pickupRange}
export function startPossession(w,id,p,itemId,c,now){const o=w.items[itemId];if(!o||!canPossess(w,p,o,c))return false;const row=itemActor(w,o.actorId);o.angle??=(row?.rotation?.[1]||0)*Math.PI/180;Object.assign(o,{state:'reserved',useBy:id,driveSpeed:0,steer:0,vx:0,vy:0,vz:0});resetVehicleDynamics(o);delete o.vehicleState;delete o.vehicleEvent;delete o.vehicleStepMs;delete o.vehicleMotionLoss;delete o.vehicleContactFlags;p.possession={itemId,phase:'approach',phaseAt:now,safe:[p.x,p.y||0,p.z]};p.aiming=false;p.dashUntil=0;p.chargeAt=0;p.landUntil=0;phase(p,'approach',now);return true}
// Forced hit/stale/cancel shares the exact same safe exit solver as manual exit.
// Only removal, round shutdown or respawn may abandon a blocked reservation.
export function releasePossession(w,id,p,c,collider=null,forced=true,abandon=false){
 const s=p.possession;if(!s)return true;const o=w.items[s.itemId],keepAction=p.action==='hit_reaction'||p.action==='death';
 if(o?.useBy===id){const d=itemDefinition(w,o,c).possession,row=itemActor(w,o.actorId);
 if(d.preset==='vehicle'&&forced){
  stopVehicle(o);const floor=worldFloorEnabled(w),cancel=s.phase==='approach'&&exitClear(w,p,p,c,collider),q=cancel?{x:p.x,y:p.y||0,z:p.z}:vehicleExitPoint(w,p,o,d,row,c,collider,floor);
  if(q){const moved=distance(p,q)>.065;pose(p,q);if(moved)p.teleportSeq=(p.teleportSeq||0)+1;p.angle=(o.angle||0)+d.facing*Math.PI/180}
  else if(!abandon){s.forcedExit=true;s.exitPending=true;setExitPlan(s,null);if(s.phase!=='exit'){if(keepAction){s.phase='exit';s.phaseAt=w.at||0}else phase(p,'exit',w.at||0)}o.vehicleState='exit blocked';p.inputX=p.inputZ=0;p.vy=0;p.dashUntil=0;return false}
 }else if(forced&&(s.phase!=='approach'||!freePoint(w,p,p,c,collider))){const exit=localPoint(o,row,d.exit),safe=from(s.safe);if(freePoint(w,p,exit,c,collider))pose(p,exit);else if(safe&&freePoint(w,p,safe,c,collider))pose(p,safe)}
 Object.assign(o,{state:'ground',useBy:''});stopVehicle(o);if(d.preset==='vehicle')o.vehicleState='idle'}
 delete p.possession;p.inputX=p.inputZ=0;p.vy=0;p.dashUntil=0;p.chargeAt=0;if(!keepAction){p.action='idle';p.actionUntil=0;p.actionSerial=(p.actionSerial||0)+1}p.grounded=!collider&&p.y<=.01;return true
}
export function stepPossession(w,id,p,inp,actions,c,dt,now,collider,floor,fresh){
 const s=p.possession;if(!s)return false;const o=w.items[s.itemId];if(!o||o.useBy!==id||s.forcedExit||!fresh||p.hp<=0||w.phase!=='playing'||p.action==='hit_reaction'){releasePossession(w,id,p,c,collider);return true}
 const d=itemDefinition(w,o,c).possession,row=itemActor(w,o.actorId),elapsed=(now-s.phaseAt)/1000,point=k=>localPoint(o,row,d[k]),yaw=(o.angle||0)+d.facing*Math.PI/180;p.inputX=p.inputZ=0;p.vy=0;p.dashUntil=0;
 const vehicle=d.preset==='vehicle',exitRequest=vehicle?(actions.vehicleExit||inp.vehicleExit==null&&actions.pick):actions.pick;
 if(exitRequest&&(s.phase==='approach'||s.phase==='enter')){releasePossession(w,id,p,c,collider,true);return true}
 if(s.phase==='active'&&(exitRequest||vehicle&&s.exitPending)){
  if(vehicle){stopVehicle(o);const plan=vehicleExitPlan(w,p,o,d,row,c,collider,floor);if(!plan){s.exitPending=true;o.vehicleState='exit blocked';return true}setExitPlan(s,plan);delete s.exitPending;o.vehicleState='idle'}
  else if(!freePoint(w,p,point('exit'),c,collider))return true;
  phase(p,'exit',now);stopVehicle(o);return true
 }
 if(s.phase==='approach'){
  const q=point('approach'),dx=q.x-p.x,dz=q.z-p.z;if(Math.hypot(dx,dz)>.01){p.angle=Math.atan2(dx,dz);p.inputX=dx/Math.max(.001,Math.hypot(dx,dz));p.inputZ=dz/Math.max(.001,Math.hypot(dx,dz))}
  p.walking=true;p.grounded=true;p.action='move';if(exitClear(w,p,p,c,collider))s.safe=xyz(p);
  if(movePawn(w,p,q,c,collider,floor,dt,d.approachSpeed,s.itemId,vehicle)){const seat=point('seat');if(!vehicle||transferClear(w,p,q,seat,c,collider,s.itemId)){pose(p,q);phase(p,'enter',now)}else if(elapsed>d.approachTimeout)releasePossession(w,id,p,c,collider,true)}
  else if(elapsed>d.approachTimeout)releasePossession(w,id,p,c,collider,true);return true
 }
 if(s.phase==='enter'||s.phase==='exit'){
  const entering=s.phase==='enter',seconds=entering?d.enterSeconds:d.exitSeconds;p.angle+=angleDelta(p.angle||0,yaw)*Math.min(1,dt*12);p.grounded=true;
  if(vehicle&&!entering){
   stopVehicle(o);let q=from(s.exitTarget),via=from(s.exitVia),waypoint=via||q;
   if(!q||!exitClear(w,p,q,c,collider)||!transferClear(w,p,p,waypoint,c,collider,s.itemId)||via&&!transferClear(w,p,via,q,c,collider,s.itemId)){
    const plan=vehicleExitPlan(w,p,o,d,row,c,collider,floor);setExitPlan(s,plan);if(!plan){s.exitPending=true;o.vehicleState='exit blocked';return true}q=plan.target;via=plan.via;waypoint=via||q
   }
   delete s.exitPending;o.vehicleState='idle';const length=distance(p,waypoint)+(via?distance(via,q):0),speed=Math.min(Math.max(12,d.approachSpeed),Math.max(d.approachSpeed,length/Math.max(.05,seconds-elapsed)));
   if(movePawn(w,p,waypoint,c,collider,floor,dt,speed,s.itemId,true)){
    pose(p,waypoint);if(via){delete s.exitVia;return true}
    if(elapsed>=seconds&&exitClear(w,p,q,c,collider)){p.angle=yaw;releasePossession(w,id,p,c,collider,false);return true}
   }return true
  }
  const q=point(entering?'seat':'exit'),arrived=movePawn(w,p,q,c,collider,floor,dt,Math.max(d.approachSpeed,distance(p,q)/Math.max(.05,seconds-elapsed)),s.itemId,vehicle);
  if(arrived&&elapsed>=seconds){if(entering){if(vehicle&&(!freePoint(w,p,q,c,collider,s.itemId)||!looseClear(w,q,c)))return true;o.state='possessed';pose(p,q);p.angle=yaw;phase(p,'active',now)}else if(freePoint(w,p,q,c,collider)){pose(p,q);releasePossession(w,id,p,c,collider,false)}else {pose(p,point('seat'));phase(p,'active',now)}}
  else if(elapsed>seconds+d.approachTimeout){if(entering)releasePossession(w,id,p,c,collider);else {pose(p,point('seat'));phase(p,'active',now)}}return true
 }
 if(d.preset==='vehicle'&&inp.vehicleDriving===false)inp={...inp,x:0,z:0,vehicleBrake:false,vehicleReverse:false};
 const scaled=scaledVehiclePossession(d,row),drive=d.preset==='vehicle'?{...scaled,vehicle:{...scaled.vehicle,controlMode:vehicleStyle(c,d)}}:d;const baseStep=driveStep(o,drive,inp,dt),step=d.preset==='vehicle'?vehicleMotion(o,drive,baseStep,inp,dt):baseStep,v=d[d.preset],r=d.radius,h=Math.max(2*r,d.height),wasGround=o.grounded!==false;let vy=o.vy||0;
 if(d.preset==='mounted'&&actions.jump&&wasGround&&v.jumpSpeed>0)vy=v.jumpSpeed;
 vy-=v.gravity*dt;const delta={x:step.dx,y:vy*dt,z:step.dz},start={x:o.x,y:o.y||0,z:o.z},next=moveConstraint(w,s.itemId,o,d,c,delta,step.angle,collider,floor,p,d.preset==='vehicle'&&d.vehicle.dynamics?{mass:physicsMass({kind:'constraint',possession:d}),bounce:d.vehicle.impactBounce,dt,vx:step.dx/dt,vz:step.dz/dt}:null);
 const candidate={...o,...next},seat=localPoint(candidate,row,d.seat),seatBlocked=collider&&capsuleOverlap(collider,seat,c.playerRadius,c.playerHeight)||pawnObstacle(w,seat,c,s.itemId);
 const beforeX=o.x,beforeZ=o.z;if(!seatBlocked&&next.y>-40){Object.assign(o,{x:next.x,y:next.y,z:next.z,angle:next.angle,driveSpeed:step.driveSpeed,steer:step.steer,vy:next.grounded?0:next.ceiling&&vy>0?0:vy,grounded:!!next.grounded});if(d.preset!=='vehicle'||!drive.vehicle.dynamics){if(next.blocked||Math.hypot(next.x-start.x-delta.x,next.z-start.z-delta.z)>.015)o.driveSpeed=0}}else {o.driveSpeed=0;o.vy=0}

 if(d.preset==='vehicle'){if(!seatBlocked&&next.y>-40)queueVehiclePawnHit(w,next.pawnHit,id,d.vehicle.actorHit,step.dx,step.dz,dt);const before=Math.hypot(step.dx,step.dz)/dt;vehicleContact(o,drive,step,o.x-beforeX,o.z-beforeZ,dt,next.blocked||next.wall||seatBlocked);if(next.impactVelocity&&(!next.blocked||next.massBlocked)&&!next.wall&&!seatBlocked){const velocity=next.impactVelocity,after=Math.hypot(velocity.x,velocity.z);o.inertiaX=velocity.x;o.inertiaZ=velocity.z;o.driveSpeed=velocity.x*Math.sin(o.angle)+velocity.z*Math.cos(o.angle);o.impactLock=0;const e=next.contacts.at(-1);recordVehicleContact(o,e.kind,now,e.mass,e.otherMass,{...e,trace:e.trace||next.trace},before,after)}else if((next.blocked||next.wall||seatBlocked)&&before>.1&&(next.trace||Math.hypot(o.x-beforeX-step.dx,o.z-beforeZ-step.dz)>Math.max(.012,Math.hypot(step.dx,step.dz)*.15)))recordVehicleContact(o,seatBlocked?'seat blocked':next.pawnHit?'actor hit':next.wall?'wall':'blocked',now,d.vehicle.mass,Infinity,{trace:next.trace},before,Math.hypot(o.inertiaX||0,o.inertiaZ||0));o.vehicleState=inp.vehicleBrake?'braking':o.impactLock>0?'impact':Math.abs(o.driveSpeed||0)<.05?'idle':o.skid>.2?'skid':o.driveSpeed<0?'reverse':Math.abs(o.driveSpeed-d.vehicle.maxSpeed)<.05?'cruise':Math.hypot(inp.x||0,inp.z||0)>.05?'accelerate':'coast';}
 const travel=Math.hypot(o.x-beforeX,o.z-beforeZ)*Math.sign((o.x-beforeX)*Math.sin(o.angle||0)+(o.z-beforeZ)*Math.cos(o.angle||0));o.wheelRoll=((o.wheelRoll||0)+travel/drive.vehicle.wheelRadius)%(Math.PI*2);if(dt>0){o.vx=(o.x-beforeX)/dt;o.vz=(o.z-beforeZ)/dt}if(d.preset==='vehicle'){o.vehicleStepMs=dt*1000;o.vehicleMotionLoss=Math.hypot(step.dx-(o.x-beforeX),step.dz-(o.z-beforeZ));o.vehicleContactFlags=(next.grounded?1:0)|(next.wall?2:0)|(next.blocked?4:0)|(seatBlocked?8:0)|(next.ceiling?16:0)}
 pose(p,point('seat'));const safeExit=point('exit');if(exitClear(w,p,safeExit,c,collider))s.safe=xyz(safeExit);p.angle=(o.angle||0)+d.facing*Math.PI/180;p.grounded=true;p.inputX=Number(inp.x)||0;p.inputZ=Number(inp.z)||0;p.walking=inp.walk===true;p.action='possess_active';return true
}
export function possessionAnimation(p,w,c,clips){
 const s=p.possession,o=w.items[s?.itemId];if(!s||!o||s.phase==='approach'||p.hp<=0||s.forcedExit&&p.action==='hit_reaction')return null;const d=itemDefinition(w,o,c).possession,phase=s.phase==='active'?(Math.max(Math.abs(o.driveSpeed||0),Math.hypot(o.vx||0,o.vz||0))>.12?'move':'idle'):s.phase,slot=d.animations[phase],name=clips['RB_slot_'+slot]?'RB_slot_'+slot:clips.RB_slot_idle?'RB_slot_idle':null;
 return name?{state:'possess_'+phase,name,serial:p.actionSerial,hasClip:name==='RB_slot_'+slot,playbackSlot:name==='RB_slot_'+slot?slot:'idle',constraintMode:name==='RB_slot_'+slot&&['enter','exit'].includes(phase)?'hold':'loop',overlay:null,clear:true}:null
}
