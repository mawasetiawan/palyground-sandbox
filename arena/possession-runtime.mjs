import {localPoint,driveStep,angleDelta,approachValue} from './possession-config.mjs?v=0.3.92';
import {itemDefinition,itemActor} from './world-config.mjs?v=0.3.56';
import {moveMeshCapsule,capsuleOverlap} from './mesh-collision.mjs?v=0.3.20';
// Host is the sole owner of both sides of the association. No client-owned rigid body.
const distance=(a,b)=>Math.hypot(a.x-b.x,(a.y||0)-(b.y||0),a.z-b.z),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const pose=(p,q)=>{p.x=q.x;p.y=q.y;p.z=q.z};
// Conservative chassis occupancy for ordinary pawn movement.
export function blockPawnChassis(w,p,prior,c){for(const o of Object.values(w.items||{})){if(o.kind!=='constraint'||o.state==='consumed')continue;const d=itemDefinition(w,o,c).possession,h=Math.max(d.height,2*d.radius);if((p.y||0)>=o.y+h||(p.y||0)+c.playerHeight<=o.y)continue;const r=d.radius+c.playerRadius,before=Math.hypot(prior.x-o.x,prior.z-o.z),after=Math.hypot(p.x-o.x,p.z-o.z);if(after<r&&after<before-1e-5){p.x=prior.x;p.z=prior.z;return true}}return false}
const edgeOK=(q,c,r)=>Math.abs(q.x)<=c.arena/2-r&&Math.abs(q.z)<=c.arena/2-r;
function freePoint(w,p,q,c,collider){return edgeOK(q,c,c.playerRadius)&&q.y>=-.01&&(!collider||!capsuleOverlap(collider,q,c.playerRadius,c.playerHeight))&&Object.values(w.players).every(a=>a===p||a.hp<=0||Math.abs((a.y||0)-q.y)>=c.playerHeight||Math.hypot(a.x-q.x,a.z-q.z)>=c.playerRadius*2-.01)}
function movePawn(p,q,c,collider,floor,dt,speed){const len=distance(p,q),t=Math.min(1,speed*dt/Math.max(.00001,len)),delta={x:(q.x-p.x)*t,y:(q.y-(p.y||0))*t,z:(q.z-p.z)*t};const next=collider?moveMeshCapsule(collider,p,delta,c.playerRadius,c.playerHeight,floor):{x:p.x+delta.x,y:Math.max(floor?0:-100,(p.y||0)+delta.y),z:p.z+delta.z};if(edgeOK(next,c,c.playerRadius))pose(p,next);return distance(p,q)<.065}
function phase(p,name,now){p.possession.phase=name;p.possession.phaseAt=now;p.actionSerial=(p.actionSerial||0)+1;p.action=name==='approach'?'move':'possess_'+name;p.actionUntil=0}
export function possessionDistance(w,p,o,c){const d=itemDefinition(w,o,c);return distance(p,localPoint(o,itemActor(w,o.actorId),d.possession.approach))}
export function canPossess(w,p,o,c){return w.phase==='playing'&&!p.aiSource&&p.hp>0&&p.grounded&&!p.held&&!p.possession&&!p.prone&&!p.flying&&o.kind==='constraint'&&o.state==='ground'&&!o.useBy&&possessionDistance(w,p,o,c)<=itemDefinition(w,o,c).pickupRange}
export function startPossession(w,id,p,itemId,c,now){const o=w.items[itemId];if(!o||!canPossess(w,p,o,c))return false;const row=itemActor(w,o.actorId);o.angle??=(row?.rotation?.[1]||0)*Math.PI/180;Object.assign(o,{state:'reserved',useBy:id,driveSpeed:0,steer:0,vx:0,vy:0,vz:0});p.possession={itemId,phase:'approach',phaseAt:now,safe:[p.x,p.y||0,p.z]};p.aiming=false;p.dashUntil=0;p.chargeAt=0;p.landUntil=0;phase(p,'approach',now);return true}
export function releasePossession(w,id,p,c,collider=null,forced=true){
 const s=p.possession;if(!s)return;const o=w.items[s.itemId];if(o?.useBy===id){const d=itemDefinition(w,o,c),row=itemActor(w,o.actorId);if(forced&&s.phase!=='approach'){const exit=localPoint(o,row,d.possession.exit),safe={x:s.safe[0],y:s.safe[1],z:s.safe[2]};if(freePoint(w,p,exit,c,collider))pose(p,exit);else if(freePoint(w,p,safe,c,collider))pose(p,safe)}
 Object.assign(o,{state:'ground',useBy:'',driveSpeed:0,steer:0,vx:0,vy:0,vz:0})}
 delete p.possession;p.inputX=p.inputZ=0;p.vy=0;p.action='idle';p.actionUntil=0;p.actionSerial=(p.actionSerial||0)+1;p.grounded=!collider&&p.y<=.001
}
export function stepPossession(w,id,p,inp,actions,c,dt,now,collider,floor,fresh){
 const s=p.possession;if(!s)return false;const o=w.items[s.itemId];if(!o||o.useBy!==id||!fresh||p.hp<=0||w.phase!=='playing'||p.action==='hit_reaction'){releasePossession(w,id,p,c,collider);return true}
 const d=itemDefinition(w,o,c).possession,row=itemActor(w,o.actorId),elapsed=(now-s.phaseAt)/1000,point=k=>localPoint(o,row,d[k]),yaw=(o.angle||0)+d.facing*Math.PI/180;p.inputX=p.inputZ=0;p.vy=0;p.dashUntil=0;
 if(actions.pick){if(s.phase==='approach'||s.phase==='enter'){releasePossession(w,id,p,c,collider,s.phase!=='approach');return true}if(s.phase==='active'){if(!freePoint(w,p,point('exit'),c,collider))return true;phase(p,'exit',now);o.driveSpeed=0;o.steer=0;return true}}
 if(s.phase==='approach'){
  const q=point('approach'),dx=q.x-p.x,dz=q.z-p.z;if(Math.hypot(dx,dz)>.01){p.angle=Math.atan2(dx,dz);p.inputX=dx/Math.max(.001,Math.hypot(dx,dz));p.inputZ=dz/Math.max(.001,Math.hypot(dx,dz))}
  p.walking=true;p.grounded=true;p.action='move';if(movePawn(p,q,c,collider,floor,dt,d.approachSpeed)){phase(p,'enter',now)}else if(elapsed>d.approachTimeout)releasePossession(w,id,p,c,collider,false);return true
 }
 if(s.phase==='enter'||s.phase==='exit'){
  const entering=s.phase==='enter',q=point(entering?'seat':'exit'),seconds=entering?d.enterSeconds:d.exitSeconds;p.angle+=angleDelta(p.angle||0,yaw)*Math.min(1,dt*12);p.grounded=true;
  const arrived=movePawn(p,q,c,collider,floor,dt,Math.max(d.approachSpeed,distance(p,q)/Math.max(.05,seconds-elapsed)));
  if(arrived&&elapsed>=seconds){if(entering){o.state='possessed';pose(p,q);p.angle=yaw;phase(p,'active',now)}else releasePossession(w,id,p,c,collider,false)}
  else if(elapsed>seconds+d.approachTimeout){if(entering)releasePossession(w,id,p,c,collider);else {pose(p,point('seat'));phase(p,'active',now)}}return true
 }
 const step=driveStep(o,d,inp,dt),v=d[d.preset],r=d.radius,h=Math.max(2*r,d.height),wasGround=o.grounded!==false;let vy=o.vy||0;
 if(d.preset==='mounted'&&actions.jump&&wasGround&&v.jumpSpeed>0)vy=v.jumpSpeed;
 vy-=v.gravity*dt;const delta={x:step.dx,y:vy*dt,z:step.dz},start={x:o.x,y:o.y||0,z:o.z},next=collider?moveMeshCapsule(collider,start,delta,r,h,floor):{x:start.x+delta.x,y:Math.max(floor?0:-100,start.y+delta.y),z:start.z+delta.z,grounded:floor&&start.y+delta.y<=0};
 const blocked=!edgeOK(next,c,r)||Object.values(w.players).some(a=>a!==p&&a.hp>0&&Math.abs((a.y||0)-next.y)<h&&Math.hypot(a.x-next.x,a.z-next.z)<r+c.playerRadius&&Math.hypot(a.x-next.x,a.z-next.z)<Math.hypot(a.x-start.x,a.z-start.z)-.00001)||Object.values(w.items).some(a=>a!==o&&['ground','reserved','possessed'].includes(a.state)&&Math.abs((a.y||0)-next.y)<h&&Math.hypot(a.x-next.x,a.z-next.z)<r+(a.kind==='constraint'?itemDefinition(w,a,c).possession.radius:itemDefinition(w,a,c).hitRadius)&&Math.hypot(a.x-next.x,a.z-next.z)<Math.hypot(a.x-start.x,a.z-start.z)-.00001);
 const candidate={...o,...next,angle:step.angle},seat=localPoint(candidate,row,d.seat),seatBlocked=collider&&capsuleOverlap(collider,seat,c.playerRadius,c.playerHeight);
 const beforeX=o.x,beforeZ=o.z;if(!blocked&&!seatBlocked&&next.y>-40){Object.assign(o,{x:next.x,y:next.y,z:next.z,angle:step.angle,driveSpeed:step.driveSpeed,steer:step.steer,vy:next.grounded?0:next.ceiling&&vy>0?0:vy,grounded:!!next.grounded});if(Math.hypot(next.x-start.x-delta.x,next.z-start.z-delta.z)>.015)o.driveSpeed=0}else {o.driveSpeed=0;o.vy=0}
 const travel=Math.hypot(o.x-beforeX,o.z-beforeZ)*Math.sign(step.driveSpeed);o.wheelRoll=((o.wheelRoll||0)+travel/d.vehicle.wheelRadius)%(Math.PI*2);o.vx=(o.x-beforeX)/Math.max(dt,.001);o.vz=(o.z-beforeZ)/Math.max(dt,.001);
 pose(p,point('seat'));const safeExit=point('exit');if(freePoint(w,p,safeExit,c,collider))s.safe=[safeExit.x,safeExit.y,safeExit.z];p.angle=(o.angle||0)+d.facing*Math.PI/180;p.grounded=true;p.inputX=Number(inp.x)||0;p.inputZ=Number(inp.z)||0;p.walking=inp.walk===true;p.action='possess_active';return true
}
export function possessionAnimation(p,w,c,clips){
 const s=p.possession,o=w.items[s?.itemId];if(!s||!o||s.phase==='approach'||p.hp<=0)return null;const d=itemDefinition(w,o,c).possession,phase=s.phase==='active'?(Math.abs(o.driveSpeed||0)>.12?'move':'idle'):s.phase,slot=d.animations[phase],name=clips['RB_slot_'+slot]?'RB_slot_'+slot:clips.RB_slot_idle?'RB_slot_idle':null;
 return name?{state:'possess_'+phase,name,serial:p.actionSerial,hasClip:name==='RB_slot_'+slot,playbackSlot:name==='RB_slot_'+slot?slot:'idle',constraintMode:name==='RB_slot_'+slot&&['enter','exit'].includes(phase)?'hold':'loop',overlay:null,clear:true}:null
}
