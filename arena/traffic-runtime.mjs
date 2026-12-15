import {vehicleBoardingBusy} from './vehicle-door-policy.mjs?v=0.4.73';
import {TRAFFIC_VISIBLE_SIM_RADIUS} from './openworld-runtime-policy.mjs?v=0.4.44';
import {supportVehicle} from './vehicle-terrain-pose.mjs?v=0.4.22';
import {worldTerrain} from './gis-surface-policy.mjs?v=0.4.20';
import {constraintShape} from './constraint-physics.mjs?v=0.4.20';
import {capturedLayout,itemDefinition,itemActor,trafficRouteRows} from './world-config.mjs?v=0.4.11';
import {trafficTier,normalizeTrafficLOD} from './route-traffic-policy.mjs?v=0.4.11';
import {vehicleCenter} from './vehicle-pivot.mjs?v=0.4.06';
import {constraintPivot} from './constraint-physics.mjs?v=0.4.09';
import {resetVehicleDynamics} from './vehicle-dynamics.mjs?v=0.3.95';
import {scaledVehiclePossession} from './possession-config.mjs?v=0.3.92';
// Empty traffic stays parked. Occupied AI traffic keeps simulation LOD, excluding its own driver from wake radius.
const cache=new WeakMap(),parkedSupport=new WeakMap();
export function stepTraffic(w,c,dt,now,collider,floor,interest=null){if(w.phase!=='playing'||!(dt>0))return;const layout=capturedLayout(w);let routes=layout&&cache.get(layout);const source=trafficRouteRows(layout);if(!routes||routes.source!==source){routes=new Map(source.map(r=>[r.id,r]));routes.source=source;if(layout)cache.set(layout,routes)}const actors=Object.values(w.players||{}).filter(p=>p.hp>0&&(!interest||interest.activeSet.has(p)));
 for(const [id,o] of Object.entries(w.items||{})){if(!o.trafficRoute)continue;if(o.exitBraking||(o.vehicleImpactUntil||0)>now||Math.abs(o.impactYawRate||0)>.02){o.trafficActive=false;o.trafficLOD=2;continue}const def=itemDefinition(w,o,c),d=def.possession,row=itemActor(w,o.actorId);if(d?.preset!=='vehicle')continue;
 const driver=w.players?.[o.useBy],occupied=o.state==='possessed'&&driver?.aiSource&&driver.hp>0&&driver.possession?.phase==='active'&&driver.possession.itemId===id;if(vehicleBoardingBusy(w,o,o.useBy)||!occupied&&(o.state!=='ground'||o.useBy)){o.trafficActive=false;o.trafficLOD=2;continue}
 const scaled=scaledVehiclePossession(d,row),terrain=worldTerrain(w);if(terrain&&!occupied&&o.grounded!==true){const previous=parkedSupport.get(o),stationary=o.grounded===true&&Math.hypot(o.vx||0,o.vz||0,o.vy||0)<.01;if(!stationary||!previous||previous.terrain!==terrain||previous.x!==o.x||previous.y!==o.y||previous.z!==o.z||previous.angle!==o.angle||previous.pitch!==o.terrainPitch||previous.roll!==o.terrainRoll){const support=supportVehicle(terrain,o,constraintShape(w,id,o),scaled);if(support!==null&&o.grounded===true)parkedSupport.set(o,{terrain,x:o.x,y:o.y,z:o.z,angle:o.angle,pitch:o.terrainPitch,roll:o.terrainRoll})}}const pivot=o.vehiclePivot||constraintPivot(w,id,o,d),center=vehicleCenter(o,pivot);o.vehiclePivot=pivot;
 const nearest=actors.reduce((n,a)=>a===driver?n:Math.min(n,Math.hypot(a.x-center.x,a.z-center.z)),Infinity),human=interest?interest.observers.reduce((n,a)=>Math.min(n,Math.hypot(a.x-center.x,a.z-center.z)),Infinity):nearest,near=scaled.radius+Math.max(4,def.pickupRange||0)+3,lod=normalizeTrafficLOD(routes.get(o.trafficRoute)?.traffic?.lod),humanLOD=interest?{...lod,simulationRadius:Math.max(lod.simulationRadius,TRAFFIC_VISIBLE_SIM_RADIUS)}:lod,humanTier=trafficTier(human,o.trafficLOD,humanLOD,near),tier=interest&&interest.observers.length?(occupied&&!interest.activeSet.has(driver)?0:humanTier===0?(occupied&&interest.activeSet.has(driver)?1:0):Math.max(humanTier,trafficTier(nearest,o.trafficLOD,lod,near))):trafficTier(nearest,o.trafficLOD,lod,near);
 // A parked vehicle must acquire real support before distance LOD may freeze it.
 if(!occupied&&(o.grounded!==true||Math.abs(o.vy||0)>.01)){o.trafficLOD=2;o.trafficActive=false;continue}
 if(occupied&&o.trafficLOD!==tier)resetVehicleDynamics(o);o.trafficLOD=tier;o.trafficActive=occupied&&tier<2;
 if(occupied&&tier===0){o.vx=o.vy=o.vz=o.driveSpeed=o.steer=0;o.vehicleState='idle'}
 }}
