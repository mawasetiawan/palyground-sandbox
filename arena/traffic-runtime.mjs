import {capturedLayout,itemDefinition,itemActor,routeTrafficPaths} from './world-config.mjs?v=0.4.09';
import {routeTrack,projectTrack,routeSteering,coordinateTraffic,trafficTier,normalizeTrafficLOD} from './route-traffic-policy.mjs?v=0.4.09';
import {vehicleCenter,centeredOrigin} from './vehicle-pivot.mjs?v=0.4.06';
import {constraintPivot} from './constraint-physics.mjs?v=0.4.09';
import {stepDrivenConstraint} from './possession-runtime.mjs?v=0.4.09';
import {resetVehicleDynamics} from './vehicle-dynamics.mjs?v=0.3.95';
import {scaledVehiclePossession,angleDelta} from './possession-config.mjs?v=0.3.92';
const routes=new WeakMap(),states=new WeakMap(),dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function routeMap(layout){if(!layout)return new Map();let m=routes.get(layout);if(!m){m=new Map();for(const r of layout.actors){if(r.type!=='route'||!r.traffic?.spawn?.enabled||r.traffic.vehicleEnabled===false||r.traffic.spawn.autoDrive===false)continue;const points=routeTrafficPaths(r).vehicle,forward=routeTrack(points,r.closed),reverse=routeTrack([...points].reverse(),r.closed);if(forward.length>.5)m.set(r.id,{forward,reverse,speed:r.traffic.vehicleSpeed??4,lod:normalizeTrafficLOD(r.traffic.lod)})}routes.set(layout,m)}return m}
function stop(o){Object.assign(o,{vx:0,vy:0,vz:0,driveSpeed:0,steer:0,vehicleState:'idle'});resetVehicleDynamics(o)}
export function stepTraffic(w,c,dt,now,collider,floor){if(w.phase!=='playing'||!(dt>0))return;const map=routeMap(capturedLayout(w)),actors=Object.values(w.players||{}).filter(p=>p.hp>0),humans=actors.filter(p=>!p.aiSource),watchers=humans.length?humans:actors,rows=Object.entries(w.items||{}).filter(([,o])=>o.trafficRoute),active=[];
 for(const [id,o] of rows){const route=map.get(o.trafficRoute);if(!route||o.state!=='ground'||o.useBy){o.trafficActive=false;o.trafficLOD=2;states.delete(o);continue}const def=itemDefinition(w,o,c),d=def.possession,row=itemActor(w,o.actorId);if(d?.preset!=='vehicle')continue;
 const scaled=scaledVehiclePossession(d,row),pivot=o.vehiclePivot||constraintPivot(w,id,o,d),center={...vehicleCenter(o,pivot),y:o.y||0};o.vehiclePivot=pivot;
 let nearest=Infinity,actorNear=Infinity;for(const a of watchers)nearest=Math.min(nearest,dist(center,a));for(const a of actors)actorNear=Math.min(actorNear,dist(center,a));
 const near=Math.max(route.lod.physicsRadius,scaled.radius+Math.max(4,def.pickupRange||0)+3),tier=actorNear<=near+(o.trafficLOD===2?4:0)?2:trafficTier(nearest,o.trafficLOD,route.lod,near);
 let state=states.get(o);if(!state){state={direction:1,progress:null,acc:0,tier:-1,holdUntil:0};states.set(o,state)}
 if(state.tier!==tier){state.acc=0;if(tier!==2||state.tier===0)resetVehicleDynamics(o);if(tier===0)stop(o);state.tier=tier}o.trafficActive=true;o.trafficLOD=tier;active.push({id,o,d,row,scaled,pivot,route,state})}
 for(const {id,o,d,row,scaled,pivot,route,state} of active){if(!o.trafficLOD)continue;let elapsed=dt;if(o.trafficLOD===1){state.acc+=dt;if(state.acc<.1)continue;elapsed=Math.min(.25,state.acc);state.acc=0}
 const track=state.direction===1?route.forward:route.reverse,center={...o,...vehicleCenter(o,pivot),y:o.y||0},limit=Math.min(route.speed,d.vehicle.maxSpeed),hit=projectTrack(track,center,state.progress)||projectTrack(track,center);
 if(!hit){stop(o);state.progress=null;continue}state.progress=hit.distance;
 const end=!track.closed&&track.length-hit.distance<.65&&hit.error<.8;if(end){if(Math.hypot(o.vx||0,o.vz||0)<.3&&Math.abs(o.driveSpeed||0)<.3){state.direction*=-1;state.progress=null;state.holdUntil=now+350;stop(o);continue}if(o.trafficLOD===2)stepDrivenConstraint(w,id,o,d,row,{x:0,z:0,vehicleBrake:true},{},c,dt,now,collider,floor,null,null,true);else stop(o);continue}
 const heading=hit.angle,space=Math.max(2,scaled.radius*2+.7+Math.abs(o.driveSpeed||0)*.65),blocked=Object.entries(w.items||{}).some(([key,b])=>{if(key===id||b.kind!=='constraint'||Math.abs((b.y||0)-center.y)>2)return false;const q=vehicleCenter(b,b.vehiclePivot),dx=q.x-center.x,dz=q.z-center.z,forward=dx*Math.sin(heading)+dz*Math.cos(heading),side=Math.abs(dx*Math.cos(heading)-dz*Math.sin(heading));return forward>0&&forward<space&&side<Math.max(1,scaled.radius)});
 const brake=blocked||now<state.holdUntil||now<(o.trafficResumeAt||0);
 if(o.trafficLOD===2){const drive=routeSteering(track,center,state.progress,limit,d.vehicle.maxSpeed);stepDrivenConstraint(w,id,o,d,row,{x:brake||drive.lost?0:drive.x||0,z:brake||drive.lost?0:drive.z||0,vehicleBrake:brake||!!drive.lost||!!drive.end},{},c,dt,now,collider,floor,null,null,true);continue}
 if(brake){stop(o);continue}
 const q=coordinateTraffic(track,center,state.progress,limit,elapsed);if(!q){stop(o);continue}const angle=(o.angle||0)+Math.max(-2.5*elapsed,Math.min(2.5*elapsed,angleDelta(o.angle||0,q.angle))),aligned=Math.abs(angleDelta(angle,q.angle))<Math.PI/2,base=centeredOrigin(o,pivot,angle),dx=aligned?q.x-center.x:0,dz=aligned?q.z-center.z:0,half=c.arena/2-scaled.radius;if(Math.abs(center.x+dx)>half||Math.abs(center.z+dz)>half){stop(o);continue}
 Object.assign(o,{x:base.x+dx,z:base.z+dz,y:aligned?q.y:o.y,angle,vx:dx/elapsed,vz:dz/elapsed,vy:0,driveSpeed:Math.hypot(dx,dz)/elapsed,grounded:true,steer:0,bodyPitch:0,bodyRoll:0,vehicleState:aligned?'cruise':'idle',wheelRoll:((o.wheelRoll||0)+Math.hypot(dx,dz)/scaled.vehicle.wheelRadius)%(Math.PI*2)})
 }}
