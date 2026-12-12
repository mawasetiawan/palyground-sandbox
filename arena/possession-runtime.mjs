import {physicsMass,recordVehicleContact} from './vehicle-contact.mjs?v=0.3.98';
import {vehicleStyle} from './input-gestures.mjs?v=0.3.95';
import {vehicleMotion,vehicleContact,resetVehicleDynamics} from './vehicle-dynamics.mjs?v=0.3.95';
import {blockPawnChassis as blockDynamicPawn,pawnObstacle,moveConstraint} from './constraint-physics.mjs?v=0.3.93';
import {localPoint,driveStep,angleDelta,approachValue} from './possession-config.mjs?v=0.3.92';
import {itemDefinition,itemActor} from './world-config.mjs?v=0.3.56';
import {moveMeshCapsule,capsuleOverlap} from './mesh-collision.mjs?v=0.3.20';
// Host is the sole owner of both sides of the association. No client-owned rigid body.
const distance=(a,b)=>Math.hypot(a.x-b.x,(a.y||0)-(b.y||0),a.z-b.z),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const pose=(p,q)=>{p.x=q.x;p.y=q.y;p.z=q.z};
// Conservative chassis occupancy for ordinary pawn movement.
export const blockPawnChassis=blockDynamicPawn;
const edgeOK=(q,c,r)=>Math.abs(q.x)<=c.arena/2-r&&Math.abs(q.z)<=c.arena/2-r;
function freePoint(w,p,q,c,collider){return edgeOK(q,c,c.playerRadius)&&q.y>=-.01&&!pawnObstacle(w,q,c)&&(!collider||!capsuleOverlap(collider,q,c.playerRadius,c.playerHeight))&&Object.values(w.players).every(a=>a===p||a.hp<=0||Math.abs((a.y||0)-q.y)>=c.playerHeight||Math.hypot(a.x-q.x,a.z-q.z)>=c.playerRadius*2-.01)}
function movePawn(w,p,q,c,collider,floor,dt,speed,exclude=null){const prior={x:p.x,y:p.y||0,z:p.z};const len=distance(p,q),t=Math.min(1,speed*dt/Math.max(.00001,len)),delta={x:(q.x-p.x)*t,y:(q.y-(p.y||0))*t,z:(q.z-p.z)*t};const next=collider?moveMeshCapsule(collider,p,delta,c.playerRadius,c.playerHeight,floor):{x:p.x+delta.x,y:Math.max(floor?0:-100,(p.y||0)+delta.y),z:p.z+delta.z};if(edgeOK(next,c,c.playerRadius)){pose(p,next);blockDynamicPawn(w,p,prior,c,exclude)}return distance(p,q)<.065}
function phase(p,name,now){p.possession.phase=name;p.possession.phaseAt=now;p.actionSerial=(p.actionSerial||0)+1;p.action=name==='approach'?'move':'possess_'+name;p.actionUntil=0}
export function possessionDistance(w,p,o,c){const d=itemDefinition(w,o,c);return distance(p,localPoint(o,itemActor(w,o.actorId),d.possession.approach))}
export function canPossess(w,p,o,c){return w.phase==='playing'&&!p.aiSource&&p.hp>0&&p.grounded&&!p.held&&!p.possession&&!p.prone&&!p.flying&&o.kind==='constraint'&&o.state==='ground'&&!o.useBy&&possessionDistance(w,p,o,c)<=itemDefinition(w,o,c).pickupRange}
export function startPossession(w,id,p,itemId,c,now){const o=w.items[itemId];if(!o||!canPossess(w,p,o,c))return false;const row=itemActor(w,o.actorId);o.angle??=(row?.rotation?.[1]||0)*Math.PI/180;Object.assign(o,{state:'reserved',useBy:id,driveSpeed:0,steer:0,vx:0,vy:0,vz:0});resetVehicleDynamics(o);delete o.vehicleState;delete o.vehicleEvent;delete o.vehicleStepMs;delete o.vehicleMotionLoss;delete o.vehicleContactFlags;p.possession={itemId,phase:'approach',phaseAt:now,safe:[p.x,p.y||0,p.z]};p.aiming=false;p.dashUntil=0;p.chargeAt=0;p.landUntil=0;phase(p,'approach',now);return true}
export function releasePossession(w,id,p,c,collider=null,forced=true){
 const s=p.possession;if(!s)return;const o=w.items[s.itemId];if(o?.useBy===id){const d=itemDefinition(w,o,c),row=itemActor(w,o.actorId);if(forced&&(s.phase!=='approach'||!freePoint(w,p,p,c,collider))){const exit=localPoint(o,row,d.possession.exit),safe={x:s.safe[0],y:s.safe[1],z:s.safe[2]};if(freePoint(w,p,exit,c,collider))pose(p,exit);else if(freePoint(w,p,safe,c,collider))pose(p,safe)}
 Object.assign(o,{state:'ground',useBy:'',driveSpeed:0,steer:0,vx:0,vy:0,vz:0});resetVehicleDynamics(o)}
 delete p.possession;p.inputX=p.inputZ=0;p.vy=0;p.action='idle';p.actionUntil=0;p.actionSerial=(p.actionSerial||0)+1;p.grounded=!collider&&p.y<=.001
}
export function stepPossession(w,id,p,inp,actions,c,dt,now,collider,floor,fresh){
 const s=p.possession;if(!s)return false;const o=w.items[s.itemId];if(!o||o.useBy!==id||!fresh||p.hp<=0||w.phase!=='playing'||p.action==='hit_reaction'){releasePossession(w,id,p,c,collider);return true}
 const d=itemDefinition(w,o,c).possession,row=itemActor(w,o.actorId),elapsed=(now-s.phaseAt)/1000,point=k=>localPoint(o,row,d[k]),yaw=(o.angle||0)+d.facing*Math.PI/180;p.inputX=p.inputZ=0;p.vy=0;p.dashUntil=0;
 if(d.preset==='vehicle'?(actions.vehicleExit||inp.vehicleExit==null&&actions.pick):actions.pick){if(s.phase==='approach'||s.phase==='enter'){releasePossession(w,id,p,c,collider,true);return true}if(s.phase==='active'){if(!freePoint(w,p,point('exit'),c,collider))return true;phase(p,'exit',now);o.driveSpeed=0;o.steer=0;resetVehicleDynamics(o);return true}}
 if(s.phase==='approach'){
  const q=point('approach'),dx=q.x-p.x,dz=q.z-p.z;if(Math.hypot(dx,dz)>.01){p.angle=Math.atan2(dx,dz);p.inputX=dx/Math.max(.001,Math.hypot(dx,dz));p.inputZ=dz/Math.max(.001,Math.hypot(dx,dz))}
  p.walking=true;p.grounded=true;p.action='move';if(freePoint(w,p,p,c,collider))s.safe=[p.x,p.y||0,p.z];if(movePawn(w,p,q,c,collider,floor,dt,d.approachSpeed,s.itemId)){phase(p,'enter',now)}else if(elapsed>d.approachTimeout)releasePossession(w,id,p,c,collider,true);return true
 }
 if(s.phase==='enter'||s.phase==='exit'){
  const entering=s.phase==='enter',q=point(entering?'seat':'exit'),seconds=entering?d.enterSeconds:d.exitSeconds;p.angle+=angleDelta(p.angle||0,yaw)*Math.min(1,dt*12);p.grounded=true;
  const arrived=movePawn(w,p,q,c,collider,floor,dt,Math.max(d.approachSpeed,distance(p,q)/Math.max(.05,seconds-elapsed)),s.itemId);
  if(arrived&&elapsed>=seconds){if(entering){o.state='possessed';pose(p,q);p.angle=yaw;phase(p,'active',now)}else if(freePoint(w,p,q,c,collider))releasePossession(w,id,p,c,collider,false);else {pose(p,point('seat'));phase(p,'active',now)}}
  else if(elapsed>seconds+d.approachTimeout){if(entering)releasePossession(w,id,p,c,collider);else {pose(p,point('seat'));phase(p,'active',now)}}return true
 }
 if(d.preset==='vehicle'&&inp.vehicleDriving===false)inp={...inp,x:0,z:0,vehicleBrake:false,vehicleReverse:false};
 const drive=d.preset==='vehicle'?{...d,vehicle:{...d.vehicle,controlMode:vehicleStyle(c,d)}}:d;const baseStep=driveStep(o,drive,inp,dt),step=d.preset==='vehicle'?vehicleMotion(o,drive,baseStep,inp,dt):baseStep,v=d[d.preset],r=d.radius,h=Math.max(2*r,d.height),wasGround=o.grounded!==false;let vy=o.vy||0;
 if(d.preset==='mounted'&&actions.jump&&wasGround&&v.jumpSpeed>0)vy=v.jumpSpeed;
 vy-=v.gravity*dt;const delta={x:step.dx,y:vy*dt,z:step.dz},start={x:o.x,y:o.y||0,z:o.z},next=moveConstraint(w,s.itemId,o,d,c,delta,step.angle,collider,floor,p,d.preset==='vehicle'&&d.vehicle.dynamics?{mass:physicsMass({kind:'constraint',possession:d}),bounce:d.vehicle.impactBounce,dt,vx:step.dx/dt,vz:step.dz/dt}:null);
 const candidate={...o,...next},seat=localPoint(candidate,row,d.seat),seatBlocked=collider&&capsuleOverlap(collider,seat,c.playerRadius,c.playerHeight)||pawnObstacle(w,seat,c,s.itemId);
 const beforeX=o.x,beforeZ=o.z;if(!seatBlocked&&next.y>-40){Object.assign(o,{x:next.x,y:next.y,z:next.z,angle:next.angle,driveSpeed:step.driveSpeed,steer:step.steer,vy:next.grounded?0:next.ceiling&&vy>0?0:vy,grounded:!!next.grounded});if(d.preset!=='vehicle'||!drive.vehicle.dynamics){if(next.blocked||Math.hypot(next.x-start.x-delta.x,next.z-start.z-delta.z)>.015)o.driveSpeed=0}}else {o.driveSpeed=0;o.vy=0}

 if(d.preset==='vehicle'){const before=Math.hypot(step.dx,step.dz)/dt;vehicleContact(o,drive,step,o.x-beforeX,o.z-beforeZ,dt,next.blocked||next.wall||seatBlocked);if(next.impactVelocity&&(!next.blocked||next.massBlocked)&&!next.wall&&!seatBlocked){const velocity=next.impactVelocity,after=Math.hypot(velocity.x,velocity.z);o.inertiaX=velocity.x;o.inertiaZ=velocity.z;o.driveSpeed=velocity.x*Math.sin(o.angle)+velocity.z*Math.cos(o.angle);o.impactLock=0;const e=next.contacts.at(-1);recordVehicleContact(o,e.kind,now,e.mass,e.otherMass,e,before,after)}else if((next.blocked||next.wall||seatBlocked)&&before>.1&&Math.hypot(o.x-beforeX-step.dx,o.z-beforeZ-step.dz)>Math.max(.012,Math.hypot(step.dx,step.dz)*.15))recordVehicleContact(o,seatBlocked?'seat blocked':next.wall?'wall':'blocked',now,d.vehicle.mass,Infinity,null,before,Math.hypot(o.inertiaX||0,o.inertiaZ||0));o.vehicleState=inp.vehicleBrake?'braking':o.impactLock>0?'impact':Math.abs(o.driveSpeed||0)<.05?'idle':o.skid>.2?'skid':o.driveSpeed<0?'reverse':Math.abs(o.driveSpeed-d.vehicle.maxSpeed)<.05?'cruise':Math.hypot(inp.x||0,inp.z||0)>.05?'accelerate':'coast';}
 const travel=Math.hypot(o.x-beforeX,o.z-beforeZ)*Math.sign((o.x-beforeX)*Math.sin(o.angle||0)+(o.z-beforeZ)*Math.cos(o.angle||0));o.wheelRoll=((o.wheelRoll||0)+travel/d.vehicle.wheelRadius)%(Math.PI*2);if(dt>0){o.vx=(o.x-beforeX)/dt;o.vz=(o.z-beforeZ)/dt}if(d.preset==='vehicle'){o.vehicleStepMs=dt*1000;o.vehicleMotionLoss=Math.hypot(step.dx-(o.x-beforeX),step.dz-(o.z-beforeZ));o.vehicleContactFlags=(next.grounded?1:0)|(next.wall?2:0)|(next.blocked?4:0)|(seatBlocked?8:0)|(next.ceiling?16:0)}
 pose(p,point('seat'));const safeExit=point('exit');if(freePoint(w,p,safeExit,c,collider))s.safe=[safeExit.x,safeExit.y,safeExit.z];p.angle=(o.angle||0)+d.facing*Math.PI/180;p.grounded=true;p.inputX=Number(inp.x)||0;p.inputZ=Number(inp.z)||0;p.walking=inp.walk===true;p.action='possess_active';return true
}
export function possessionAnimation(p,w,c,clips){
 const s=p.possession,o=w.items[s?.itemId];if(!s||!o||s.phase==='approach'||p.hp<=0)return null;const d=itemDefinition(w,o,c).possession,phase=s.phase==='active'?(Math.max(Math.abs(o.driveSpeed||0),Math.hypot(o.vx||0,o.vz||0))>.12?'move':'idle'):s.phase,slot=d.animations[phase],name=clips['RB_slot_'+slot]?'RB_slot_'+slot:clips.RB_slot_idle?'RB_slot_idle':null;
 return name?{state:'possess_'+phase,name,serial:p.actionSerial,hasClip:name==='RB_slot_'+slot,playbackSlot:name==='RB_slot_'+slot?slot:'idle',constraintMode:name==='RB_slot_'+slot&&['enter','exit'].includes(phase)?'hold':'loop',overlay:null,clear:true}:null
}
