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
const cache=new WeakMap();
export function stepTraffic(w,c,dt,now,collider,floor){if(w.phase!=='playing'||!(dt>0))return;const layout=capturedLayout(w);let routes=layout&&cache.get(layout);const source=trafficRouteRows(layout);if(!routes||routes.source!==source){routes=new Map(source.map(r=>[r.id,r]));routes.source=source;if(layout)cache.set(layout,routes)}const actors=Object.values(w.players||{}).filter(p=>p.hp>0);
 for(const [id,o] of Object.entries(w.items||{})){if(!o.trafficRoute)continue;if(o.exitBraking){o.trafficActive=false;o.trafficLOD=2;continue}const def=itemDefinition(w,o,c),d=def.possession,row=itemActor(w,o.actorId);if(d?.preset!=='vehicle')continue;
 const driver=w.players?.[o.useBy],occupied=o.state==='possessed'&&driver?.aiSource&&driver.hp>0&&driver.possession?.phase==='active'&&driver.possession.itemId===id;if(!occupied&&(o.state!=='ground'||o.useBy)){o.trafficActive=false;o.trafficLOD=2;continue}
 const scaled=scaledVehiclePossession(d,row),terrain=worldTerrain(w);if(terrain&&!occupied)supportVehicle(terrain,o,constraintShape(w,id,o),scaled);const pivot=o.vehiclePivot||constraintPivot(w,id,o,d),center=vehicleCenter(o,pivot);o.vehiclePivot=pivot;
 const nearest=actors.reduce((n,a)=>a===driver?n:Math.min(n,Math.hypot(a.x-center.x,a.z-center.z)),Infinity),near=scaled.radius+Math.max(4,def.pickupRange||0)+3,tier=trafficTier(nearest,o.trafficLOD,normalizeTrafficLOD(routes.get(o.trafficRoute)?.traffic?.lod),near);
 // A parked vehicle must acquire real support before distance LOD may freeze it.
 if(!occupied&&(o.grounded!==true||Math.abs(o.vy||0)>.01)){o.trafficLOD=2;o.trafficActive=false;continue}
 if(occupied&&o.trafficLOD!==tier)resetVehicleDynamics(o);o.trafficLOD=tier;o.trafficActive=tier<2;
 if(tier===0||!occupied&&tier<2){o.vx=o.vy=o.vz=o.driveSpeed=o.steer=0;o.vehicleState='idle'}
 }}
