import {vehicleEntryFeedback} from './vehicle-entry-feedback.mjs?v=0.4.74';
import {vehicleAvailable,selectedEntryDoor,entryActorPhase,possessionSeat,claimVehicleSeat,releaseVehicleSeat,vehicleHasSeat,swapVehicleSeat,vehicleBoardingBusy,vehicleSeatCount,seatedWith,vehicleEntryStatus} from './vehicle-door-policy.mjs?v=0.4.71';
import {surfaceEdge} from './entry-surface-policy.mjs?v=0.4.64';
import {walkSurfaceCandidates} from './mesh-collision.mjs?v=0.4.64';
import {setEntryGuide,entryFailureFeedback} from './entry-guide-policy.mjs?v=0.4.55';
import {navigationFailed} from './navigation-failure-policy.mjs?v=0.4.51-r8';
import {entryPlanningSlice,entryPoseChanged} from './entry-planning-budget.mjs?v=0.4.51-r5';
import {entryTraceActive,entryTraceScope,beginEntryScope,endEntryScope,entryMetric,entryEvent} from './entry-recorder.mjs?v=0.4.51-r5';
import {boundaryFor,insideBoundary,shapeInsideBoundary} from './world-boundary.mjs?v=0.4.50';
import {aiProfile} from './actor-ai.mjs?v=0.4.45';
import {vehicleEntryReference,vehicleEntryChoices,vehicleRequestReference,entryDistance,createEntryStageSearch,stepEntryStageSearch} from './vehicle-entry-policy.mjs?v=0.4.46';
import {heightAt} from './world-gis.mjs?v=0.4.16';
import {exitMomentum,findVehicleExit,exitBrakeRate,exitNeedsSimulation} from './vehicle-exit-policy.mjs?v=0.4.26';
import {applyDriveAssist,resetDriveAssist} from './drive-assist.mjs?v=0.4.22';
import {terrainPose,vehicleTerrainFloor} from './vehicle-terrain-pose.mjs?v=0.4.22';
import {worldTerrain,terrainSupport} from './gis-surface-policy.mjs?v=0.4.20';
import {playerRigKey,resolveActorPossession} from './player-rig-policy.mjs?v=0.4.19';
import {updateGears,resetGears,gearTarget,gearLimit} from './vehicle-gears.mjs?v=0.4.14';
import {trafficDriverAllowed,coordinateTraffic} from './route-traffic-policy.mjs?v=0.4.11';
import {createApproachSearch,stepApproachSearch} from './approach-navigation.mjs?v=0.4.10';
import {queueVehiclePawnHit,queueVehicleExitHit} from './vehicle-pawn-hit.mjs?v=0.4.04';
import {vehicleCenter,centeredOrigin,exactExitBlend} from './vehicle-pivot.mjs?v=0.4.06';
import {itemCollision,itemTouchesActor,legacyGroundProxy} from './item-collision.mjs?v=0.3.48';
import {applyChassisImpulse,physicsMass,recordVehicleContact} from './vehicle-contact.mjs?v=0.3.98';
import {vehicleStyle} from './input-gestures.mjs?v=0.3.95';
import {vehicleMotion,vehicleContact,resetVehicleDynamics} from './vehicle-dynamics.mjs?v=0.3.95';
import {blockPawnChassis as blockDynamicPawn,pawnObstacle,moveConstraint,stepExitConstraint,constraintPivot,constraintShape,sleepVehicleConstraint} from './constraint-physics.mjs?v=0.3.93';
import {localPoint,driveStep,angleDelta,approachValue,scaledVehiclePossession} from './possession-config.mjs?v=0.3.92';
import {itemDefinition,itemActor,capturedLayout,trafficRouteRows,worldFloorEnabled} from './world-config.mjs?v=0.3.56';
import {moveMeshCapsule,capsuleOverlap,projectTerrainCapsule} from './mesh-collision.mjs?v=0.3.20';
import {actorRadius,actorHeight,actorSpeedScale} from './actor-effects.mjs?v=0.4.38';
// Host is the sole owner of both sides of the association. No client-owned rigid body.
const distance=(a,b)=>Math.hypot(a.x-b.x,(a.y||0)-(b.y||0),a.z-b.z),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const pose=(p,q)=>{p.x=q.x;p.y=q.y;p.z=q.z};
// Conservative chassis occupancy for ordinary pawn movement.
export const blockPawnChassis=blockDynamicPawn;
const edgeOK=(w,q,c,r)=>insideBoundary(boundaryFor(capturedLayout(w),c),q.x,q.z,r);
// Only the owner can cross its reserved chassis during the actual enter animation, not on foot.
function freePointImpl(w,p,q,c,collider,exclude=null){const r=actorRadius(p,c),h=actorHeight(p,c);return [q.x,q.y,q.z].every(Number.isFinite)&&edgeOK(w,q,c,r)&&q.y>=-.01&&!pawnObstacle(w,{...q,actorScale:p.actorScale,prone:p.prone},c,exclude)&&(!collider||!capsuleOverlap(collider,q,r,h))&&Object.values(w.players||{}).every(a=>a===p||a.hp<=0||exclude&&seatedWith(a,exclude)||(a.y||0)+actorHeight(a,c)<=q.y||q.y+h<=(a.y||0)||Math.hypot(a.x-q.x,a.z-q.z)>=r+actorRadius(a,c))}
function looseClearImpl(w,q,c,p){return !Object.entries(w.items||{}).some(([id,o])=>o.kind!=='constraint'&&o.kind!=='interact'&&o.state==='ground'&&itemTouchesActor(itemCollision(w,id)||legacyGroundProxy(itemDefinition(w,o,c).hitRadius||.25),[o.x,o.y||0,o.z],q,actorRadius(p,c),actorHeight(p,c),-.001))}
function exitClear(w,p,q,c,collider){return freePoint(w,p,q,c,collider)&&looseClear(w,q,c,p)}
const xyz=q=>[q.x,q.y||0,q.z],from=a=>Array.isArray(a)&&a.length===3&&a.every(Number.isFinite)?{x:a[0],y:a[1],z:a[2]}:null;
function transferClearImpl(w,p,a,b,c,collider,exclude){const n=Math.max(1,Math.ceil(distance(a,b)/Math.max(.035,actorRadius(p,c)*.3)));if(n>600)return false;for(let i=1;i<=n;i++){const t=i/n,q={x:a.x+(b.x-a.x)*t,y:(a.y||0)+(b.y-(a.y||0))*t,z:a.z+(b.z-a.z)*t};if(!freePoint(w,p,q,c,collider,exclude)||!looseClear(w,q,c,p))return false}return true}
export function vehicleExitPoint(w,p,o,d,row,c,collider,floor=worldFloorEnabled(w),requirePath=false){
 const marker=localPoint(o,row,p.possession?.seatRole==='passenger'?(d.entryDoors?.[p.possession.doorId]?.approach||d.exit):d.exit),seat=localPoint(o,row,possessionSeat(d,p.possession?.doorId).seat),id=p.possession?.itemId,shape=constraintShape(w,id,o),scaled=scaledVehiclePossession(d,row),r=actorRadius(p,c),terrain=worldTerrain(w),center=vehicleCenter(o,constraintPivot(w,id,o,d)),extent=shape?Math.hypot(shape.max[0]-shape.min[0],shape.max[2]-shape.min[2]):scaled.radius*2;
 const accept=v=>{let q={...v};if(terrain&&Math.abs(q.x)<=terrain.size/2&&Math.abs(q.z)<=terrain.size/2)q.y=Math.max(q.y,heightAt(terrain,q.x,q.z));else if(floor)q.y=Math.max(0,q.y);
 const valid=a=>!Object.values(w.players||{}).some(q=>q!==p&&q.possession?.phase==='exit'&&q.possession.exitTarget&&Math.abs(q.possession.exitTarget[1]-a.y)<actorHeight(p,c)&&Math.hypot(q.possession.exitTarget[0]-a.x,q.possession.exitTarget[2]-a.z)<r+actorRadius(q,c))&&exitClear(w,p,a,c,collider)&&(!requirePath||transferClear(w,p,seat,a,c,collider,id));if(valid(q))return q;
 if(collider)for(const dy of [.025,.06,.12,.24]){const up={...q,y:q.y+dy};if(valid(up))return up}return null};
 return findVehicleExit(marker,center,o.angle,extent+r*2+1,Math.max(.25,r*.75),accept,24)
}
const exactExitTimes=new WeakMap(),exitPlans=new WeakMap(),exitBudget=new WeakMap();
function plannedExit(w,p,o,d,row,c,collider,floor,now){let plan=exitPlans.get(p);if(!plan||plan.session!==p.possession||plan.phase!==p.possession.phaseAt){plan={session:p.possession,phase:p.possession.phaseAt,next:0,target:null};exitPlans.set(p,plan)}if(plan.target&&(Math.hypot(o.x-plan.x,o.z-plan.z)>.22||Math.abs((o.y||0)-plan.y)>.15||Math.abs(angleDelta(o.angle||0,plan.angle))>.12)){plan.target=null;delete p.possession.exitTarget}if(plan.target&&!exitClear(w,p,plan.target,c,collider)){plan.target=null;delete p.possession.exitTarget;plan.next=now+250}if(plan.target)return plan.target;if(now<plan.next)return null;let budget=exitBudget.get(w);if(!budget||budget.tick!==w.tick){budget={tick:w.tick,used:0};exitBudget.set(w,budget)}if(budget.used>=1)return null;budget.used++;plan.next=now+450;const q=vehicleExitPoint(w,p,o,d,row,c,collider,floor,true);if(q){plan.target=q;plan.x=o.x;plan.y=o.y||0;plan.z=o.z;plan.angle=o.angle||0;p.possession.exitTarget=xyz(q)}return q}
export function exactVehicleExitThisTick(p,now){return exactExitTimes.get(p)===now}
function stopVehicle(o){delete o.vehicleImpactUntil;delete o.exitBrakeRate;resetDriveAssist(o);Object.assign(o,{driveSpeed:0,steer:0,vx:0,vy:0,vz:0,assistHeld:false,assistActive:false});resetVehicleDynamics(o)}
function movePawn(w,p,q,c,collider,floor,dt,speed,exclude=null,guard=false){const prior={x:p.x,y:p.y||0,z:p.z};const len=distance(p,q),t=Math.min(1,speed*dt/Math.max(.00001,len)),delta={x:(q.x-p.x)*t,y:(q.y-(p.y||0))*t,z:(q.z-p.z)*t};const next=guard?{x:prior.x+delta.x,y:prior.y+delta.y,z:prior.z+delta.z}:collider?moveMeshCapsule(collider,prior,delta,actorRadius(p,c),actorHeight(p,c),floor):{x:p.x+delta.x,y:Math.max(floor?0:-100,(p.y||0)+delta.y),z:p.z+delta.z};if(guard){if(transferClear(w,p,prior,next,c,collider,exclude))pose(p,next);return distance(p,q)<.065&&transferClear(w,p,p,q,c,collider,exclude)}if(edgeOK(w,next,c,actorRadius(p,c))){pose(p,next);blockDynamicPawn(w,p,prior,c,exclude)}return distance(p,q)<.065}
const approachRoutes=new WeakMap(),enterApproach=new WeakMap(),approachProgress=new WeakMap();
function walkVehicleApproach(w,p,o,d,row,q,c,collider,floor,dt,now){
 if(p.grounded&&floor&&!collider&&p.y>0&&p.y<=.1&&exitClear(w,p,{x:p.x,y:0,z:p.z},c,collider))p.y=0;
 const terrain=worldTerrain(w),projectionCache=new Map(),r=actorRadius(p,c),h=actorHeight(p,c),here=()=>({x:p.x,y:p.y||0,z:p.z}),safe=v=>freePoint(w,p,v,c,collider,null)&&looseClear(w,v,c,p),clear=(a,b)=>transferClear(w,p,a,b,c,collider,null);
 const projectAll=(v,prior=v,wide=false)=>{const ref=prior.y,key=v.x.toFixed(4)+','+v.z.toFixed(4)+','+ref.toFixed(4)+','+wide;if(projectionCache.has(key))return projectionCache.get(key);const range=wide?{up:.8,down:1.3}:{up:.55,down:.65},out=walkSurfaceCandidates(collider,v.x,v.z,ref,r,h,floor,range);
 // No collider is a legacy flat/terrain world. Do not fabricate a support plane above it.
 if(!collider&&terrain&&Math.abs(v.x)<=terrain.size/2&&Math.abs(v.z)<=terrain.size/2){const y=heightAt(terrain,v.x,v.z);if(y>=ref-range.down&&y<=ref+range.up)out.push({...v,y})}
 out.sort((a,b)=>Math.abs(a.y-ref)-Math.abs(b.y-ref));projectionCache.set(key,out);return out};
 const project=v=>projectAll(v)[0]||null,stageProject=v=>projectAll(v,v,true).find(safe)||null;
 const navigableImpl=(a,b)=>surfaceEdge(a,b,projectAll,safe,clear,r),navigable=(a,b)=>{if(!entryTraceScope())return navigableImpl(a,b);const t=performance.now(),ok=navigableImpl(a,b);entryMetric('nav-edge',performance.now()-t,!ok);return ok};
 let authored=q;const door={...q};const id=p.possession.itemId,seat=localPoint(o,row,selectedEntryDoor(d,p.possession.doorId)?.attach||d.seat);let state=approachRoutes.get(p);if(!state){state={path:null,goal:null,nextPlan:0,checkAt:0};approachRoutes.set(p,state);setEntryGuide(p,0,[door])}
 if(entryPoseChanged(state.stagePose,o)&&now>=(state.stageRetry||0)){state.stagePose={x:o.x,y:o.y,z:o.z,angle:o.angle,terrainPitch:o.terrainPitch,terrainRoll:o.terrainRoll};state.stagePlan=null;state.stageSearch=null;state.path=null;state.pathSearch=null;state.nextPlan=0;state.stageCheckAt=0;setEntryGuide(p,0,[door])}
 if(!state.stagePlan){
  if(now<(state.stageRetry||0)){approachBlockedIntent(p,q);return false}
  if(!state.stageSearch){const ground=stageProject(q);if(ground&&authored.y<ground.y)authored={...authored,y:ground.y};const center=vehicleCenter(o,constraintPivot(w,id,o,d)),shape=constraintShape(w,id,o),extent=shape?Math.hypot(shape.max[0]-shape.min[0],shape.max[2]-shape.min[2]):scaledVehiclePossession(d,row).radius*2;
   state.stagePose={x:o.x,y:o.y,z:o.z,angle:o.angle,terrainPitch:o.terrainPitch,terrainRoll:o.terrainRoll};
   state.stageSearch=createEntryStageSearch(authored,center,o.angle||0,extent,r,seat)
  }
  if(!state.stagePlan){const t=entryTraceScope()?performance.now():null,result=entryPlanningSlice(w,canWork=>stepEntryStageSearch(state.stageSearch,stageProject,safe,(a,b)=>transferClear(w,p,a,b,c,collider,id),canWork));if(t!==null)entryMetric('stage',performance.now()-t,result.status==='missing');
   if(result.status==='yield'){if(entryTraceScope())entryMetric('budget-yield');approachBlockedIntent(p,q);return false}
   state.stageSearch=null;if(result.status==='missing'){state.doorFailed=true;state.stageRetry=now+650;setEntryGuide(p,2,[door]);if(entryTraceActive())entryEvent(p,'stage-missing',result.checks||0);approachBlockedIntent(p,q);return false}state.stagePlan=result.plan;state.stageRetry=now+350;state.stageCheckAt=now+250;if(entryTraceActive())entryEvent(p,'stage-ready',result.checks||0)
  }
 }
 if(now>=(state.stageCheckAt||0)){state.stageCheckAt=now+250;if(!safe(state.stagePlan.stage)){state.stagePlan=null;state.stageSearch=null;state.path=null;state.pathSearch=null;state.stageRetry=now+400;setEntryGuide(p,2,[door]);approachBlockedIntent(p,q);return false}}
 q=state.stagePlan.stage;authored=state.stagePlan.via;
 if(distance(p,q)<.065&&safe(q)&&navigable(here(),q)){pose(p,q);enterApproach.set(p,{...authored});return true}
 if(state.goal&&distance(state.goal,q)>.12){state.path=null;state.pathSearch=null;state.goal=null;state.nextPlan=now+150;setEntryGuide(p,0,[door])}
 if(state.path?.length&&now>=state.checkAt){state.checkAt=now+250;if(!navigable(here(),state.path[0])){state.path=null;state.nextPlan=now+200;setEntryGuide(p,2,[door])}}
 if(!state.path?.length&&now>=state.nextPlan){
  if(!state.pathSearch){const scaled=scaledVehiclePossession(d,row);state.goal={...q};state.pathSearch=createApproachSearch(here(),q,{step:Math.max(.28,Math.min(.6,r*1.2)),padding:Math.max(3,Math.min(12,scaled.radius*2+2)),maxNodes:450})}
  const t=entryTraceScope()?performance.now():null,result=entryPlanningSlice(w,canWork=>stepApproachSearch(state.pathSearch,navigable,(v,prior)=>projectAll(v,prior),canWork));if(t!==null)entryMetric('path',performance.now()-t,result.status==='missing');
  if(result.status==='yield'){if(entryTraceScope())entryMetric('budget-yield');approachBlockedIntent(p,q);return false}
  state.pathSearch=null;state.path=result.path;if(result.status==='missing')state.doorFailed=true;setEntryGuide(p,result.status==='ready'?1:2,result.status==='ready'?[...result.path,authored]:[door]);state.nextPlan=now+(result.status==='missing'?750:450);state.checkAt=now+250;if(entryTraceActive())entryEvent(p,result.status==='missing'?'path-missing':'path-ready',result.expanded||0,result.checks||0)
 }
 const target=state.path?.[0];if(!target){approachBlockedIntent(p,q);return false}
 const dx=target.x-p.x,dz=target.z-p.z,l=Math.hypot(dx,dz);if(l>.01){const heading=Math.atan2(dx,dz);p.angle=(p.angle||0)+angleDelta(p.angle||0,heading)*Math.min(1,dt*12);p.inputX=dx/l;p.inputZ=dz/l}
 const old=here(),len=distance(old,target),t=Math.min(1,d.approachSpeed*actorSpeedScale(p,c)*dt/Math.max(.00001,len)),next=projectAll({x:old.x+(target.x-old.x)*t,y:old.y,z:old.z+(target.z-old.z)*t},old).find(v=>navigable(old,v));
 // Never push through an obstacle or snap to a waypoint if collision changed.
 if(!next||!navigable(old,next)){state.path=null;state.pathSearch=null;state.nextPlan=now+250;setEntryGuide(p,2,[door]);if(entryTraceActive())entryEvent(p,'blocked');approachBlockedIntent(p,target);return false}
 pose(p,next);if(distance(old,next)>.002)p.possession.phaseAt=now;if(distance(next,target)<.025){if(navigable(next,target)){pose(p,target);state.path.shift();setEntryGuide(p,1,[...state.path,authored])}else {state.path=null;setEntryGuide(p,2,[door])}}
 const arrived=distance(p,q)<.025&&safe(q)&&navigable(here(),q);if(arrived){pose(p,q);enterApproach.set(p,{...authored})}return arrived;
}
function approachBlockedIntent(p,q){p.action='idle';p.inputX=p.inputZ=0;if(p.aiSource){const dx=q.x-p.x,dz=q.z-p.z,len=Math.hypot(dx,dz);if(len>.01){p.angle=Math.atan2(dx,dz);p.inputX=dx/len;p.inputZ=dz/len}}}
function phase(p,name,now){if(entryTraceActive())entryEvent(p,name);if(name!=='approach')approachRoutes.delete(p);if(name==='active'||name==='exit')delete p.entryGuide;p.possession.phase=name;p.possession.phaseAt=now;p.actionSerial=(p.actionSerial||0)+1;p.action=name==='approach'?'move':'possess_'+name;p.actionUntil=0}
export function possessionDistance(w,p,o,c){const d=itemDefinition(w,o,c);return entryDistance(p,vehicleRequestReference(w,o,d.possession,itemActor(w,o.actorId),p))}
export function canPossess(w,p,o,c,invited=false){if(!o||o.kind!=='constraint'||w.phase!=='playing'||p.hp<=0||!p.grounded||p.held||p.possession||p.prone||p.flying)return false;const d=itemDefinition(w,o,c);if(p.aiSource&&!invited&&(d.possession?.preset!=='vehicle'||!trafficDriverAllowed(aiProfile(w,p,c),o.trafficRoute?trafficRouteRows(capturedLayout(w)).find(a=>a.id===o.trafficRoute):null)))return false;return (d.possession?.preset==='vehicle'?vehicleEntryStatus(o,d.possession).code==='ready':vehicleAvailable(o))&&possessionDistance(w,p,o,c)<=(invited?Math.max(d.pickupRange,Math.min(50,(aiProfile(w,p,c)?.vehicleSearch??12)+3)):d.pickupRange)}
export function startPossession(w,id,p,itemId,c,now,invited=false){const o=w.items[itemId];if(!o||!canPossess(w,p,o,c,invited))return false;const row=itemActor(w,o.actorId);o.angle??=(row?.rotation?.[1]||0)*Math.PI/180;const d=itemDefinition(w,o,c).possession,door=d.preset==='vehicle'?vehicleEntryChoices(w,o,d,row,p,[],invited?'passenger':null)[0]:null;if(d.preset==='vehicle'&&(!door||!claimVehicleSeat(o,d,door.id,id)))return false;const driver=!door||door.role==='driver';if(d.preset==='vehicle'&&driver){resetDriveAssist(o);o.vehiclePivot=constraintPivot(w,itemId,o,d);resetGears(o,!!p.aiSource)}if(driver){Object.assign(o,{...(o.trafficRoute?{trafficActive:false,trafficLOD:2}:{}),state:'reserved',useBy:id,driveSpeed:0,steer:0,vx:0,vy:0,vz:0,assistHeld:false,assistActive:false});resetVehicleDynamics(o);delete o.exitBraking;delete o.vehicleImpactUntil;delete o.exitBrakeRate;delete o.vehicleExitAt;delete o.vehicleExitDuration;delete o.vehicleState;delete o.vehicleEvent;delete o.vehicleStepMs;delete o.vehicleMotionLoss;delete o.vehicleContactFlags}else{o.trafficActive=false;o.trafficLOD=2}delete p.entryGuide;delete p.navigationFailUntil;p.possession={itemId,phase:'approach',phaseAt:now,safe:[p.x,p.y||0,p.z],...(door?{doorId:door.id,seatRole:door.role,doorTried:[],doorStarted:now}:{})};if(door){setEntryGuide(p,0,[door.point]);vehicleEntryFeedback(p,door.role==='driver'?'driver':'passenger',now)}if(entryTraceActive())entryEvent(p,'start',p.aiSource?1:0);p.aiming=false;p.dashUntil=0;p.chargeAt=0;p.landUntil=0;phase(p,'approach',now);return true}
// Exit is authored exactly; ordinary movement collision resumes next tick.
export function releasePossession(w,id,p,c,collider=null,forced=true,abandon=false){
 const s=p.possession;if(!s)return true;if(entryTraceActive())entryEvent(p,'release',forced?1:0);const o=w.items[s.itemId];let momentum=null;const keepAction=p.action==='hit_reaction'||p.action==='death';
 if(o&&o.useBy!==id&&vehicleHasSeat(o,id,s.doorId)){const d=itemDefinition(w,o,c).possession,row=itemActor(w,o.actorId);if(!abandon&&s.phase!=='approach'){const q=from(s.exitTarget)||vehicleExitPoint(w,p,o,d,row,c,collider)||from(s.safe)||localPoint(o,row,d.entryDoors?.[s.doorId]?.approach||d.exit);pose(p,q);p.angle=(o.angle||0)+possessionSeat(d,s.doorId).facing*Math.PI/180;exactExitTimes.set(p,w.at||0);p.teleportSeq=(p.teleportSeq||0)+1}releaseVehicleSeat(o,id,s.doorId)}
 if(o?.useBy===id){const d=itemDefinition(w,o,c).possession,row=itemActor(w,o.actorId);
 if(d.preset==='vehicle'){
  const normalExit=!forced&&s.phase==='exit';if(normalExit){momentum=from(s.exitVelocity);o.exitBraking=exitNeedsSimulation(o);o.exitBrakeRate=exitBrakeRate(exitMomentum(o).speed,d.vehicle.exitStopSeconds);o.assistHeld=o.assistActive=false}else {stopVehicle(o);delete o.exitBraking}if(!abandon&&s.phase!=='approach'){const q=from(s.exitTarget)||vehicleExitPoint(w,p,o,d,row,c,collider)||((from(s.safe)&&exitClear(w,p,from(s.safe),c,collider))?from(s.safe):localPoint(o,row,d.exit));pose(p,q);p.angle=(o.angle||0)+possessionSeat(d,s.doorId).facing*Math.PI/180;exactExitTimes.set(p,w.at||0);p.teleportSeq=(p.teleportSeq||0)+1}
 }else if(!abandon&&forced&&(s.phase!=='approach'||!freePoint(w,p,p,c,collider))){const exit=localPoint(o,row,d.exit),safe=from(s.safe);if(freePoint(w,p,exit,c,collider))pose(p,exit);else if(safe&&freePoint(w,p,safe,c,collider))pose(p,safe)}
 releaseVehicleSeat(o,id,s.doorId);Object.assign(o,{state:'ground',useBy:'',...(o.trafficRoute?{trafficResumeAt:(w.at||0)+2500,trafficActive:false,trafficLOD:2}:{})});if(d.preset!=='vehicle'||forced||!o.exitBraking){stopVehicle(o);delete o.exitBraking}if(d.preset==='vehicle')o.vehicleState=o.exitBraking?'braking':'idle'}
 approachRoutes.delete(p);enterApproach.delete(p);approachProgress.delete(p);exitPlans.delete(p);delete p.entryGuide;delete p.possession;p.inputX=p.inputZ=0;p.vy=0;p.dashUntil=0;p.chargeAt=0;if(!keepAction){p.action='idle';p.actionUntil=0;p.actionSerial=(p.actionSerial||0)+1}p.grounded=!abandon&&collider?moveMeshCapsule(collider,p,{x:0,y:-.025,z:0},actorRadius(p,c),actorHeight(p,c),worldFloorEnabled(w)).grounded:worldFloorEnabled(w)&&p.y<=.01;if(momentum)queueVehicleExitHit(w,id,momentum.x,momentum.z);return true
}
// Cancel exposed entry before damage/knockback. Keep a safe on-foot position if possible.
export function cancelPossessionEntryOnHit(w,id,p,c,collider,now,recoveryMs){
 const s=p.possession;if(!s||!['approach','enter','active'].includes(s.phase))return false;
 if(s.phase!=='approach'&&exitClear(w,p,{x:p.x,y:p.y||0,z:p.z},c,collider))s.phase='approach';
 releasePossession(w,id,p,c,collider,true);
 p.entryImpactUntil=now+Math.max(500,recoveryMs||0);p.cooldown=Math.max(p.cooldown||0,p.entryImpactUntil);
 return !p.possession
}
function tryNextDoor(w,p,o,d,row,now){const s=p.possession;if(s.phase!=='approach'||now-(s.doorStarted||now)>Math.max(6000,d.approachTimeout*2000))return false;const tried=[...new Set([...(s.doorTried||[]),s.doorId])],next=vehicleEntryChoices(w,o,d,row,p,tried,'passenger')[0];if(!next||s.seatRole!=='passenger'||!swapVehicleSeat(o,d,o.seatClaims?.[s.doorId],s.doorId,next.id))return false;s.doorTried=tried;s.doorId=next.id;s.phaseAt=now;delete s.enterStaging;delete s.doorAttached;approachRoutes.delete(p);approachProgress.delete(p);enterApproach.delete(p);setEntryGuide(p,0,[next.point]);return true}
function failVehicleEntry(w,id,p,c,collider,now,reason){const s=p.possession;if(!s||!['approach','enter'].includes(s.phase))return;const o=w.items[s.itemId],d=o&&itemDefinition(w,o,c).possession,door=o&&d?localPoint(o,itemActor(w,o.actorId),selectedEntryDoor(d,s.doorId)?.approach||d.approach):null;if(o&&d&&tryNextDoor(w,p,o,d,itemActor(w,o.actorId),now))return;vehicleEntryFeedback(p,'blocked',now);if(s.phase==='enter'){const safe=from(s.safe);if(safe&&freePoint(w,p,safe,c,collider))pose(p,safe);s.phase='approach'}releasePossession(w,id,p,c,collider,true);if(navigationFailed(p,now)){entryFailureFeedback(p,now);if(door)setEntryGuide(p,2,[door],now+4000);if(entryTraceActive())entryEvent(p,'navigation-failed',reason)}}
export function stepPossession(w,id,p,inp,actions,c,dt,now,collider,floor,fresh){const tracked=p.possession&&['approach','enter'].includes(p.possession.phase),t=tracked?beginEntryScope():null;try{return stepPossessionImpl(w,id,p,inp,actions,c,dt,now,collider,floor,fresh)}finally{endEntryScope(t)}}
function stepPossessionImpl(w,id,p,inp,actions,c,dt,now,collider,floor,fresh){
 const s=p.possession;if(!s)return false;const o=w.items[s.itemId];if(!o||!vehicleHasSeat(o,id,s.doorId)||s.forcedExit||!fresh||p.hp<=0||w.phase!=='playing'||p.action==='hit_reaction'){releasePossession(w,id,p,c,collider);return true}
 const d=itemDefinition(w,o,c).possession,row=itemActor(w,o.actorId),elapsed=(now-s.phaseAt)/1000,door=d.preset==='vehicle'?selectedEntryDoor(d,s.doorId):null,seatPose=possessionSeat(d,s.doorId),point=k=>localPoint(o,row,k==='approach'&&door?door.approach:k==='seat'?seatPose.seat:d[k]),yaw=(o.angle||0)+seatPose.facing*Math.PI/180;p.inputX=p.inputZ=0;p.vy=0;p.dashUntil=0;
 const vehicle=d.preset==='vehicle',driver=o.useBy===id;if(vehicle&&['approach','enter'].includes(s.phase)&&!door){if(!s.doorId&&s.phase==='approach'){const first=vehicleEntryChoices(w,o,d,row,p)[0];if(first){s.doorId=first.id;s.doorStarted=now;return true}}failVehicleEntry(w,id,p,c,collider,now,1);return true}const exitRequest=vehicle?(actions.vehicleExit||inp.vehicleExit==null&&actions.pick):actions.pick;
 if(exitRequest&&(s.phase==='approach'||s.phase==='enter')){const safe=from(s.safe);if(s.phase==='enter'&&safe&&freePoint(w,p,safe,c,collider))pose(p,safe);s.phase='approach';releasePossession(w,id,p,c,collider,true);return true}
 if(s.phase==='active'&&(exitRequest||vehicle&&s.exitPending)){
  if(vehicle&&!driver&&(Math.hypot(o.vx||0,o.vz||0)>.65||Math.abs(o.driveSpeed||0)>.65)){s.exitPending=true;return true}if(vehicle){const v=driver?exitMomentum(o):{x:0,z:0};s.exitVelocity=[v.x,0,v.z];if(driver){o.vehicleExitAt=now;o.vehicleExitDuration=d.exitSeconds;}s.exitFrom=xyz(p);delete s.exitPending;delete s.exitTarget;delete s.exitVia;if(driver){resetDriveAssist(o);o.vehicleState='braking'}}
  else if(!freePoint(w,p,point('exit'),c,collider))return true;
  phase(p,'exit',now);if(!vehicle)stopVehicle(o);return true
 }
 if(vehicle&&(s.phase==='approach'||s.phase==='enter')&&(o.vehicleImpactUntil||0)>now){const before={x:o.x,y:o.y||0,z:o.z};if(driver)stepExitConstraint(w,s.itemId,o,d,c,dt,collider,floor,d.vehicle.drag,p,id);setEntryGuide(p,0,[point('approach')]);if(s.phase==='enter'){const q={x:p.x+o.x-before.x,y:(p.y||0)+(o.y||0)-before.y,z:p.z+o.z-before.z};if(transferClear(w,p,p,q,c,collider,s.itemId))pose(p,q)}s.phaseAt+=dt*1000;return true}
 if(s.phase==='approach'){
  const q=point('approach');p.walking=true;p.grounded=true;p.action='move';if(exitClear(w,p,p,c,collider))s.safe=xyz(p);
  if(vehicle){
   // Navigation includes the reserved chassis. Only phase 'enter' may exclude it.
   const arrived=walkVehicleApproach(w,p,o,d,row,q,c,collider,floor,dt,now);
   if(approachRoutes.get(p)?.doorFailed){failVehicleEntry(w,id,p,c,collider,now,1);return true}const marker=enterApproach.get(p)||q;let entryClear=false;if(arrived){const state=approachRoutes.get(p);if(!state||now>=(state.transferRetry||0)){const result=entryPlanningSlice(w,canWork=>{if(!canWork())return {status:'yield'};return {status:transferClear(w,p,p,marker,c,collider,s.itemId)&&transferClear(w,p,marker,localPoint(o,row,door.attach),c,collider,s.itemId)&&transferClear(w,p,localPoint(o,row,door.attach),point('seat'),c,collider,s.itemId)?'ready':'missing'}});entryClear=result.status==='ready';if(result.status==='missing'){if(entryTraceActive())entryEvent(p,'blocked');failVehicleEntry(w,id,p,c,collider,now,1);return true}}}if(arrived&&entryClear){vehicleEntryFeedback(p,'enter',now);setEntryGuide(p,1,[marker]);approachProgress.delete(p);phase(p,'enter',now);const via=enterApproach.get(p);if(via&&distance(p,via)>.025){s.enterStaging=true;p.action='move'}else enterApproach.delete(p)}
   else {const old=approachProgress.get(p);if(!old||distance(old,p)>.08)approachProgress.set(p,{x:p.x,y:p.y,z:p.z,at:now});else if(now-old.at>Math.min(6500,Math.max(3000,d.approachTimeout*1000))){if(entryTraceActive())entryEvent(p,'timeout');failVehicleEntry(w,id,p,c,collider,now,1);return true}if(elapsed>d.approachTimeout){if(entryTraceActive())entryEvent(p,'timeout');failVehicleEntry(w,id,p,c,collider,now,1)}}
   return true
  }
  const dx=q.x-p.x,dz=q.z-p.z;if(Math.hypot(dx,dz)>.01){p.angle=Math.atan2(dx,dz);p.inputX=dx/Math.max(.001,Math.hypot(dx,dz));p.inputZ=dz/Math.max(.001,Math.hypot(dx,dz))}
  if(movePawn(w,p,q,c,collider,floor,dt,d.approachSpeed*actorSpeedScale(p,c),s.itemId,false)){pose(p,q);phase(p,'enter',now)}
  else if(elapsed>d.approachTimeout)releasePossession(w,id,p,c,collider,true);return true
 }
 if(s.phase==='enter'||s.phase==='exit'){
  const entering=s.phase==='enter',seconds=entering?(door?.enterSeconds||d.enterSeconds):d.exitSeconds;const via=entering&&vehicle?enterApproach.get(p):null;if(via){const dx=via.x-p.x,dz=via.z-p.z,len=Math.hypot(dx,dz);p.action='move';p.walking=true;p.inputX=len>.001?dx/len:0;p.inputZ=len>.001?dz/len:0;if(movePawn(w,p,via,c,collider,floor,dt,d.approachSpeed*actorSpeedScale(p,c),s.itemId,true)){pose(p,via);enterApproach.delete(p);delete s.enterStaging;s.phaseAt=now;p.action='possess_enter';p.inputX=p.inputZ=0}else {const old=approachProgress.get(p);if(!old||distance(old,p)>.08)approachProgress.set(p,{x:p.x,y:p.y,z:p.z,at:now});else if(now-old.at>2200||elapsed>d.approachTimeout){failVehicleEntry(w,id,p,c,collider,now,2)}}return true}p.angle+=angleDelta(p.angle||0,entering&&door&&!s.doorAttached?(o.angle||0)+door.facing*Math.PI/180:yaw)*Math.min(1,dt*12);p.grounded=true;
  if(vehicle&&!entering){
   // Preserve most momentum during the exit clip; full progressive braking begins on release.
   const initial=s.exitVelocity?Math.hypot(s.exitVelocity[0],s.exitVelocity[2]):exitMomentum(o).speed;if(driver)stepExitConstraint(w,s.itemId,o,d,c,dt,collider,floor,.15*initial/Math.max(.1,d.exitSeconds),p,id);
   const seat=point('seat'),q=plannedExit(w,p,o,d,row,c,collider,floor,now),movingExit=!!s.exitVelocity&&Math.hypot(s.exitVelocity[0],s.exitVelocity[2])>.02;
   if(!q){pose(p,seat);vehicleEntryFeedback(p,'exitBlocked',now);if(elapsed>=seconds+d.approachTimeout){delete s.exitVelocity;delete s.exitFrom;delete s.exitTarget;if(driver){delete o.vehicleExitAt;delete o.vehicleExitDuration;delete o.exitBrakeRate}phase(p,'active',now)}return true}
   const a=movingExit?seat:from(s.exitFrom)||seat,target=exactExitBlend(a,q,elapsed/seconds);
   if(transferClear(w,p,p,target,c,collider,s.itemId))pose(p,target);
   if(elapsed>=seconds&&distance(p,q)<.08&&exitClear(w,p,q,c,collider)){s.exitTarget=xyz(q);pose(p,q);p.angle=(o.angle||0)+seatPose.facing*Math.PI/180;releasePossession(w,id,p,c,collider,false)}else if(elapsed>=seconds+d.approachTimeout){delete s.exitTarget;delete s.exitVelocity;delete s.exitFrom;exitPlans.delete(p);if(driver){delete o.vehicleExitAt;delete o.vehicleExitDuration}pose(p,seat);vehicleEntryFeedback(p,'exitBlocked',now);phase(p,'active',now)}return true
  }
  if(entering&&door&&!s.doorAttached){const attach=localPoint(o,row,door.attach);if(distance(p,attach)>.065){const ok=movePawn(w,p,attach,c,collider,floor,dt,Math.max(d.approachSpeed*actorSpeedScale(p,c),distance(p,attach)/Math.max(.05,seconds*.6-elapsed)),s.itemId,true);if(!ok){if(elapsed>seconds+d.approachTimeout)failVehicleEntry(w,id,p,c,collider,now,2);return true}}s.doorAttached=true}const q=point(entering?'seat':'exit'),arrived=movePawn(w,p,q,c,collider,floor,dt,Math.max(d.approachSpeed*actorSpeedScale(p,c),distance(p,q)/Math.max(.05,seconds-elapsed)),s.itemId,vehicle);
  if(arrived&&elapsed>=seconds){if(entering){if(vehicle&&(!freePoint(w,p,q,c,collider,s.itemId)||!looseClear(w,q,c,p))){if(elapsed>seconds+d.approachTimeout)failVehicleEntry(w,id,p,c,collider,now,3);return true;}if(driver)o.state='possessed';pose(p,q);p.angle=yaw;phase(p,'active',now)}else if(freePoint(w,p,q,c,collider)){pose(p,q);releasePossession(w,id,p,c,collider,false)}else {pose(p,point('seat'));phase(p,'active',now)}}
  else if(elapsed>seconds+d.approachTimeout){if(entering){if(vehicle)failVehicleEntry(w,id,p,c,collider,now,2);else releasePossession(w,id,p,c,collider)}else {pose(p,point('seat'));phase(p,'active',now)}}else if(entering&&vehicle&&!arrived){const old=approachProgress.get(p);if(!old||distance(old,p)>.08)approachProgress.set(p,{x:p.x,y:p.y,z:p.z,at:now});else if(now-old.at>2200){failVehicleEntry(w,id,p,c,collider,now,2)}}return true
 }
 if(vehicle&&!driver){pose(p,point('seat'));p.angle=yaw;p.grounded=true;p.action='possess_active';return true}
 const boarding=vehicle&&vehicleBoardingBusy(w,o,id);if(boarding)inp={...inp,x:0,z:0,vehicleDriving:true,vehicleBrake:true,vehicleReverse:false,driveAssist:false};
 if(d.preset==='vehicle'&&inp.vehicleDriving===false)inp={...inp,x:0,z:0,vehicleBrake:false,vehicleReverse:false,driveAssist:false};
 if(vehicle&&((o.vehicleImpactUntil||0)>now||Math.abs(o.impactYawRate||0)>.02)){stepExitConstraint(w,s.itemId,o,d,c,dt,collider,floor,d.vehicle.drag,p,id);pose(p,point('seat'));p.angle=(o.angle||0)+seatPose.facing*Math.PI/180;p.grounded=true;p.action='possess_active';return true}delete o.vehicleImpactUntil;
 if(p.aiSource&&d.preset==='vehicle'&&!boarding)inp=trafficRecovery(w,s.itemId,o,d,row,inp,c,dt,now,collider,floor,p);if(p.aiSource&&inp.trafficEmergency){o.driveSpeed=o.vx=o.vz=o.inertiaX=o.inertiaZ=0}if(vehicle)updateGears(o,{...d.vehicle,controlMode:inp.trafficRecoveryReverse?'classic':p.aiSource?'directional':vehicleStyle(c,d)},inp,actions,!!p.aiSource);if(boarding||!p.aiSource||!stepTrafficLODDrive(w,s.itemId,o,d,row,inp,c,dt))stepDrivenConstraint(w,s.itemId,o,d,row,inp,actions,c,dt,now,collider,floor,p,id,!!p.aiSource);
 pose(p,point('seat'));p.angle=(o.angle||0)+seatPose.facing*Math.PI/180;p.grounded=true;p.inputX=Number(inp.x)||0;p.inputZ=Number(inp.z)||0;p.walking=inp.walk===true;p.action='possess_active';return true
}
export function possessionAnimation(p,w,c,clips){
 const s=p.possession,o=w.items[s?.itemId];if(!s||!o||s.phase==='approach'||s.enterStaging||p.hp<=0||s.forcedExit&&p.action==='hit_reaction')return null;const d=itemDefinition(w,o,c).possession,phase=s.phase==='active'?(s.seatRole==='passenger'?'idle':Math.max(Math.abs(o.driveSpeed||0),Math.hypot(o.vx||0,o.vz||0))>.12?'move':'idle'):s.phase,actorVisual=p.actorType==='npc'||p.actorType==='enemy'||!!p.aiSource,{name,slot,hasClip}=resolveActorPossession(d,playerRigKey(c,actorVisual),phase==='enter'&&d.preset==='vehicle'?entryActorPhase(s.doorId):phase,clips);
 return name?{state:'possess_'+phase,name,serial:p.actionSerial,hasClip,playbackSlot:slot,constraintMode:hasClip&&['enter','exit'].includes(phase)?'hold':'loop',overlay:null,clear:true}:null
}

// Same authoritative chassis dynamics for occupied and autonomous vehicles.
export function stepDrivenConstraint(w,itemId,o,d,row,inp,actions,c,dt,now,collider,floor,driver=null,driverId=null,directional=false){if(!(dt>0))return;
 const scaled=scaledVehiclePossession(d,row),drive=d.preset==='vehicle'?{...scaled,vehicle:{...scaled.vehicle,controlMode:inp.trafficRecoveryReverse||inp.driveAssist&&!directional&&d.vehicle.assistEnabled!==false?'classic':directional?'directional':vehicleStyle(c,d),...(inp.trafficRecoveryReverse?{reverseSpeed:Math.min(1.5,scaled.vehicle.reverseSpeed)}:{})}}:d;const {assistSteer:_assistSteer,assistBlend:_assistBlend,assistSpeedCap:_assistSpeedCap,assistBrake:_assistBrake,...driverInput}=inp,control=d.preset==='vehicle'&&!directional?applyDriveAssist(w,o,drive,driverInput,dt,actions,driverId,c):driverInput,baseStep=driveStep(o,drive,control,dt);if(d.preset==='vehicle'){const active=Math.hypot(control.x||0,control.z||0)>.02||control.vehicleReverse===true||Math.abs(baseStep.driveSpeed||0)>.001||Math.abs(angleDelta(o.angle||0,baseStep.angle))>1e-5;if(sleepVehicleConstraint(w,itemId,o,d,c,dt,collider,floor,active)){o.vehicleState='idle';o.vehicleMotionLoss=0;o.vehicleContactFlags=1;o.vehicleStepMs=dt*1000;return}}const step=d.preset==='vehicle'?vehicleMotion(o,drive,baseStep,control,dt):baseStep,v=d[d.preset],r=d.radius,h=Math.max(2*r,d.height),wasGround=o.grounded!==false;let vy=o.vy||0;
 if(d.preset==='mounted'&&actions.jump&&wasGround&&v.jumpSpeed>0)vy=v.jumpSpeed;
 vy-=v.gravity*dt;const delta={x:step.dx,y:vy*dt,z:step.dz},start={x:o.x,y:o.y||0,z:o.z},next=moveConstraint(w,itemId,o,d,c,delta,step.angle,collider,floor,driver,d.preset==='vehicle'?{mass:physicsMass({kind:'constraint',possession:d}),bounce:d.vehicle.impactBounce,dt,vx:step.dx/dt,vz:step.dz/dt,holdSlope:control.vehicleBrake===true||control.assistBrake===true||(!control.vehicleReverse&&(drive.vehicle.controlMode==='classic'?Math.abs(control.z||0):Math.hypot(control.x||0,control.z||0))<.02)}:null,dt);
 const candidate={...o,...next},seat=localPoint(candidate,row,possessionSeat(d,driver?.possession?.doorId).seat),seatBlocked=d.preset!=='vehicle'&&(collider&&capsuleOverlap(collider,seat,actorRadius(driver,c),actorHeight(driver,c))||pawnObstacle(w,{...seat,actorScale:driver?.actorScale},c,itemId));
 const actualX=!seatBlocked&&next.y>-40?next.centerDX:0,actualZ=!seatBlocked&&next.y>-40?next.centerDZ:0;if(d.preset==='vehicle')o.vehiclePivot=constraintPivot(w,itemId,o,d);if(!seatBlocked&&next.y>-40){Object.assign(o,{x:next.x,y:next.y,z:next.z,angle:next.angle,terrainPitch:next.terrainPitch,terrainRoll:next.terrainRoll,driveSpeed:step.driveSpeed,steer:step.steer,vy:next.grounded?0:next.ceiling&&vy>0?0:vy,grounded:!!next.grounded});if(d.preset!=='vehicle'||!drive.vehicle.dynamics){if(next.blocked||Math.hypot(actualX-delta.x,actualZ-delta.z)>.015)o.driveSpeed=0}}else {o.driveSpeed=0;o.vy=0}

 const desiredX=step.dx+(next.slopeDX||0),desiredZ=step.dz+(next.slopeDZ||0),desiredLength=Math.hypot(desiredX,desiredZ),supportProgress=next.slopeSupport&&!seatBlocked&&!next.chassisImpact&&!next.massBlocked&&!(next.contacts?.length)&&desiredLength>.001&&Math.hypot(actualX,actualZ)>=desiredLength*.5&&(actualX*desiredX+actualZ*desiredZ)>0;
 if(d.preset==='vehicle'){if(!seatBlocked&&next.y>-40)queueVehiclePawnHit(w,next.pawnHit,driverId,d.vehicle.actorHit,step.dx,step.dz,dt);const before=Math.hypot(step.dx,step.dz)/dt;vehicleContact(o,drive,{...step,dx:supportProgress?actualX:desiredX,dz:supportProgress?actualZ:desiredZ},actualX,actualZ,dt,next.blocked||next.wall||seatBlocked);if(next.chassisImpact){const h=next.chassisImpact;applyChassisImpulse(o,h.x,h.z,d,now,d.vehicle.mass,h.otherMass,h,'vehicle collision')}else if(next.impactVelocity&&(!next.blocked||next.massBlocked)&&!next.wall&&!seatBlocked){const velocity=next.impactVelocity,after=Math.hypot(velocity.x,velocity.z);o.inertiaX=velocity.x;o.inertiaZ=velocity.z;o.driveSpeed=velocity.x*Math.sin(o.angle)+velocity.z*Math.cos(o.angle);o.impactLock=0;const e=next.contacts.at(-1);recordVehicleContact(o,e.kind,now,e.mass,e.otherMass,{...e,trace:e.trace||next.trace},before,after)}else if((next.blocked||next.wall||seatBlocked)&&before>.1&&(next.trace||Math.hypot(actualX-step.dx,actualZ-step.dz)>Math.max(.012,Math.hypot(step.dx,step.dz)*.15)))recordVehicleContact(o,seatBlocked?'seat blocked':next.pawnHit?'actor hit':next.wall?'wall':'blocked',now,d.vehicle.mass,Infinity,{trace:next.trace},before,Math.hypot(o.inertiaX||0,o.inertiaZ||0));o.vehicleState=next.chassisImpact?'impact':inp.vehicleBrake||control.assistBrake?'braking':o.impactLock>0?'impact':Math.abs(o.driveSpeed||0)<.05?'idle':o.skid>.2?'skid':o.driveSpeed<0?'reverse':Math.abs(o.driveSpeed-(Number.isFinite(o.gear)?gearLimit(o,d.vehicle.maxSpeed):d.vehicle.maxSpeed))<.05?'cruise':Math.hypot(inp.x||0,inp.z||0)>.05?'accelerate':'coast';}
 const travel=Math.hypot(actualX,actualZ)*Math.sign((actualX)*Math.sin(o.angle||0)+(actualZ)*Math.cos(o.angle||0));o.wheelRoll=((o.wheelRoll||0)+travel/drive.vehicle.wheelRadius)%(Math.PI*2);if(dt>0&&!next.chassisImpact){o.vx=(actualX)/dt;o.vz=(actualZ)/dt}if(d.preset==='vehicle'){o.vehicleStepMs=dt*1000;o.vehicleMotionLoss=supportProgress?0:Math.hypot(desiredX-actualX,desiredZ-actualZ);o.vehicleContactFlags=(next.grounded?1:0)|(next.wall?2:0)|(next.blocked?4:0)|(seatBlocked?8:0)|(next.ceiling?16:0)}

}

const trafficClock=new WeakMap();
function stepTrafficLODDrive(w,id,o,d,row,inp,c,dt){if(!o.trafficRoute||!o.trafficActive||o.trafficLOD>=2){trafficClock.delete(o);return false}
 if(o.trafficLOD===0||!inp.trafficTrack||inp.vehicleBrake){trafficClock.delete(o);o.vx=o.vy=o.vz=o.driveSpeed=o.steer=0;o.vehicleState='idle';return true}
 const accumulated=(trafficClock.get(o)||0)+dt;if(accumulated<.1){trafficClock.set(o,accumulated);return true}trafficClock.set(o,0);
 const elapsed=Math.min(.25,accumulated),scaled=scaledVehiclePossession(d,row),pivot=o.vehiclePivot||[0,0,0],center={...vehicleCenter(o,pivot),y:o.y||0},speed=gearTarget(o,Math.min(scaled.vehicle.maxSpeed,Math.hypot(inp.x||0,inp.z||0)*scaled.vehicle.maxSpeed),scaled.vehicle.maxSpeed),q=coordinateTraffic(inp.trafficTrack,center,inp.trafficProgress,speed,elapsed);if(!q){o.vx=o.vz=o.driveSpeed=0;return true}
 const angle=(o.angle||0)+clamp(angleDelta(o.angle||0,q.angle),-2.5*elapsed,2.5*elapsed),aligned=Math.abs(angleDelta(angle,q.angle))<Math.PI/2,origin=centeredOrigin(o,pivot,angle),dx=aligned?q.x-center.x:0,dz=aligned?q.z-center.z:0,edge=c.arena/2-scaled.radius;
 if(!shapeInsideBoundary(boundaryFor(capturedLayout(w),c),{x:origin.x+dx,z:origin.z+dz},constraintShape(w,id,{...o,angle},angle),scaled.radius)){o.vx=o.vz=o.driveSpeed=0;return true}
 const terrain=worldTerrain(w),probe={...o,x:origin.x+dx,z:origin.z+dz,angle},tilt=terrain?terrainPose(terrain,probe,scaled,pivot,elapsed,true):{},shape=terrain&&constraintShape(w,id,{...probe,...tilt},angle),support=terrain?vehicleTerrainFloor(terrain,probe,shape,scaled):null;Object.assign(o,{x:origin.x+dx,y:terrain&&support!==null?support+.005:aligned?q.y:o.y,z:origin.z+dz,angle,...tilt,vx:dx/elapsed,vz:dz/elapsed,vy:0,driveSpeed:Math.hypot(dx,dz)/elapsed,grounded:true,steer:0,bodyPitch:0,bodyRoll:0,vehicleState:aligned?'cruise':'idle',wheelRoll:((o.wheelRoll||0)+Math.hypot(dx,dz)/scaled.vehicle.wheelRadius)%(Math.PI*2)});return true
}

const recoveryMemory=new WeakMap();
// Host-only collision recovery. Probe the real chassis without applying impulses before choosing a maneuver.
export function trafficRecovery(w,id,o,d,row,input,c,dt,now,collider,floor,driver){
 if(!input.trafficRouteIntent||input.trafficYield||input.vehicleBrake||o.trafficActive&&o.trafficLOD<2){recoveryMemory.delete(o);return input}
 let r=recoveryMemory.get(o);if(!r){r={phase:'drive',until:0,attempts:0,blockedAt:0,side:1};recoveryMemory.set(o,r)}
 const stopped=Math.hypot(o.vx||0,o.vz||0)<.18,blocked=!!((o.vehicleContactFlags||0)&6)||o.vehicleMotionLoss>.03,brake=()=>({...input,x:0,z:0,vehicleBrake:true,vehicleReverse:false});
 const test=(dx,dz,angle)=>{const q=moveConstraint(w,id,o,d,c,{x:dx,y:0,z:dz},angle,collider,floor,driver,null);return !q.blocked&&!q.wall&&Math.hypot(q.centerDX-dx,q.centerDZ-dz)<.06};
 const a=o.angle||0,reverse=(side,len)=>{const turn=side*.28,mid=a+turn*.5;return test(-Math.sin(mid)*len,-Math.cos(mid)*len,a+turn)};
 if(r.phase==='drive'){if(blocked&&stopped)r.blockedAt ||=now;else if(!blocked){r.blockedAt=0;r.attempts=0}if(!(blocked&&stopped&&now-r.blockedAt>=200))return input;r.phase='brake';r.until=now+300}
 if(r.phase==='brake'){if(now<r.until||!stopped)return brake();const signs=r.attempts%2?[ -1,1,0]:[1,-1,0];const side=signs.find(sign=>reverse(sign,.65));if(side===undefined){r.phase='wait';r.until=now+900;return brake()}r.side=side;r.phase='reverse';r.until=now+850;r.attempts++;return brake()}
 if(r.phase==='reverse'){if(now<r.until&&reverse(r.side,Math.max(.18,1.5*dt+.08)))return {...input,x:r.side*.65,z:0,vehicleReverse:true,trafficRecoveryReverse:true,vehicleBrake:false};r.phase='settle';r.until=now+250;return brake()}
 if(r.phase==='settle'){if(now<r.until||!stopped)return brake();const heading=Math.atan2(input.x,input.z),choices=[r.side,-r.side,0].map(sign=>heading+sign*.65),angle=choices.find(h=>test(Math.sin(h)*.5,Math.cos(h)*.5,h));if(angle===undefined){r.phase='wait';r.until=now+900;return brake()}r.heading=angle;r.phase='rejoin';r.until=now+850}
 if(r.phase==='rejoin'){if(now<r.until&&!blocked&&test(Math.sin(r.heading)*.25,Math.cos(r.heading)*.25,r.heading))return {...input,x:Math.sin(r.heading)*.22,z:Math.cos(r.heading)*.22,vehicleBrake:false};r.phase='drive';r.blockedAt=0;return brake()}
 if(r.phase==='wait'){if(now<r.until)return brake();r.phase='brake';r.until=now+200;return brake()}return brake()
}

function freePoint(...args){if(!entryTraceScope())return freePointImpl(...args);const t=performance.now();let ok=false;try{return ok=freePointImpl(...args)}finally{entryMetric('free-point',performance.now()-t,!ok)}}

function looseClear(...args){if(!entryTraceScope())return looseClearImpl(...args);const t=performance.now();let ok=false;try{return ok=looseClearImpl(...args)}finally{entryMetric('loose-clear',performance.now()-t,!ok)}}

function transferClear(...args){if(!entryTraceScope())return transferClearImpl(...args);const t=performance.now();let ok=false;try{return ok=transferClearImpl(...args)}finally{entryMetric('transfer',performance.now()-t,!ok)}}

// Reattach every seated actor after the authoritative chassis update, independent of tick order or AI LOD.
export function syncVehicleSeats(w,c){for(const p of Object.values(w.players||{})){const s=p.possession;if(s?.phase!=='active')continue;const o=w.items?.[s.itemId];if(!o)continue;const d=itemDefinition(w,o,c).possession;if(d?.preset!=='vehicle')continue;const seat=possessionSeat(d,s.doorId);pose(p,localPoint(o,itemActor(w,o.actorId),seat.seat));p.angle=(o.angle||0)+seat.facing*Math.PI/180}}

export function explainVehicleRequest(w,p,c,now,targetId=null){if(p.possession||p.hp<=0)return false;let nearest=null;for(const [id,o] of (targetId?[[targetId,w.items?.[targetId]]]:Object.entries(w.items||{}))){if(o?.kind!=='constraint')continue;const d=itemDefinition(w,o,c);if(d.possession?.preset!=='vehicle')continue;const distance=possessionDistance(w,p,o,c);if(distance<=Math.max(d.pickupRange+2,4)&&(!nearest||distance<nearest.distance))nearest={o,d,distance}}if(!nearest)return false;const {o,d,distance}=nearest;if(distance>d.pickupRange)return vehicleEntryFeedback(p,'far',now);const status=vehicleEntryStatus(o,d.possession);return vehicleEntryFeedback(p,status.code==='ready'?'busy':status.code,now)}
