import {parkingFootprint,parkingCorners} from './parking-clearance-policy.mjs?v=0.4.67';
import {nearbySpawnPoints} from './gis-traffic-attributes.mjs?v=0.4.62';
import {populationObservers,populationBudget,shouldRetire,canSpawnAt,localLaneSamples,stablePopulationKey,POPULATION_INTERVAL} from './population-stream-policy.mjs?v=0.4.60';
import {capturedLayout,trafficRowsNear,routeTrafficPaths,vehicleSpawnSources,streamTemplateKey,normalizeAI,gisTrafficAttributes} from './world-config.mjs?v=0.4.60';
import {normalizePedestrianSpawn,vehicleSpawnPool,rankVehiclePool,trafficDriverChance} from './route-traffic-policy.mjs?v=0.4.07';
import {actorAvatar} from './actor-ai.mjs?v=0.4.60';
import {normalizeGlobalAI,effectiveAIProfile} from './ai-global-policy.mjs?v=0.4.45';
import {layoutTerrain,terrainSupport} from './gis-surface-policy.mjs?v=0.4.20';
import {boundaryFor,insideBoundary} from './world-boundary.mjs?v=0.4.50';
import {capsuleOverlap} from './mesh-collision.mjs?v=0.3.20';
import {forgetStreamConstraint,constraintShape} from './constraint-physics.mjs?v=0.4.60';
import {scaledVehiclePossession} from './possession-config.mjs?v=0.3.92';
import {vehicleTerrainFloor} from './vehicle-terrain-pose.mjs?v=0.4.22';
const memories=new WeakMap(),pathCache=new WeakMap();
function cachedPaths(row){let paths=pathCache.get(row);if(!paths){paths=routeTrafficPaths(row);pathCache.set(row,paths)}return paths}
function memory(w){let m=memories.get(w);if(!m){m={next:0,serial:0,catalog:[]};memories.set(w,m)}return m}
export function rememberPopulationCatalog(w,entries){memory(w).catalog=entries||[]}
const uid=(w,m,kind)=>'stream_'+kind+'_'+String(w.epoch)+'_'+(++m.serial);
export function stepPopulationStream(w,c,now,collider,makePawn,resetAI){
 const layout=capturedLayout(w),observers=populationObservers(w.players);if(!layout||!observers.length)return;
 const m=memory(w);if(now<m.next)return;m.next=now+POPULATION_INTERVAL;
 const removePawn=(id,p)=>{resetAI(p);delete w.players[id]};
 const removeCar=(id)=>{forgetStreamConstraint(w,id);delete w.items[id]};
 for(const [id,p] of Object.entries(w.players)){if(!p.streamProfile||!shouldRetire(p,observers)||p.held)continue;if(p.possession){const key=p.possession.itemId,o=w.items[key];if(!o?.streamRow||o.useBy!==id||!shouldRetire(o,observers)||o.exitBraking||(o.vehicleImpactUntil||0)>now)continue;removeCar(key)}removePawn(id,p)}
 for(const [id,o] of Object.entries(w.items)){if(o.streamRow&&o.state==='ground'&&!o.useBy&&!o.exitBraking&&!(o.vehicleImpactUntil>now)&&Math.abs(o.impactYawRate||0)<.02&&shouldRetire(o,observers))removeCar(id)}
 const budget=populationBudget(observers.length),peds=Object.values(w.players).filter(p=>p.streamProfile),cars=Object.values(w.items).filter(o=>o.streamRow),routes=new Map();
 w.populationStream={pedestrians:peds.length,vehicles:cars.length,pedBudget:budget.pedestrians,carBudget:budget.vehicles,spawnRoutes:0,carCandidates:0,reject:{}};if(peds.length>=budget.pedestrians&&cars.length>=budget.vehicles)return;
 for(const q of observers)for(const row of trafficRowsNear(layout,q,'',125)){if(row.traffic?.pedestrianSpawn?.enabled||row.traffic?.spawn?.enabled)routes.set(row.id,row)}
 const attrs=gisTrafficAttributes(layout),sources=vehicleSpawnSources(layout,c),terrain=layoutTerrain(layout),boundary=boundaryFor(layout,c),occupied=[...Object.values(w.players).filter(p=>p.hp>0).map(p=>({...p,radius:c.playerRadius||.38,height:c.playerHeight||1.65})),...Object.values(w.items).filter(o=>o.kind==='constraint').map(o=>({...o,radius:o.streamRadius||1.5,height:2}))],pedCandidates=[],carCandidates=[],global=normalizeGlobalAI(c.aiBehavior),reject={noPool:0,noAnchor:0,roadClearance:0,boundary:0,occupiedOrRange:0,noGround:0,collision:0},footprints=new Map();
 for(const row of routes.values()){const t=row.traffic,ps=normalizePedestrianSpawn(t?.pedestrianSpawn),vs=t?.spawn;if(!ps.enabled&&!vs?.enabled)continue;const paths=cachedPaths(row);
 if(ps.enabled&&t.pedestrianEnabled!==false&&peds.length<budget.pedestrians){const present=peds.filter(p=>p.streamProfile.routeId===row.id).length;if(present<ps.count&&row.spawnAttributes){for(const q of nearbySpawnPoints(row.spawnAttributes.pedestrian,observers,12,125,Math.min(40,ps.count*8)))pedCandidates.push({q,row,ps,lane:q.lane,limit:ps.count-present})}else if(present<ps.count)for(let i=0;i<paths.pedestrian.length;i++){for(const q of localLaneSamples(paths.pedestrian[i],row.closed,observers,Math.max(ps.spacing,1),Math.min(20,ps.count*4)))pedCandidates.push({q,row,ps,lane:row.id+':'+i,limit:ps.count-present})}}
 if(vs?.enabled&&t.vehicleEnabled!==false&&cars.length<budget.vehicles){const present=cars.filter(o=>o.trafficRoute===row.id).length,limit=vs.count-present;if(limit<=0)continue;const pool=vehicleSpawnPool(vs).filter(e=>e.weight>0).map(e=>{const source=sources.find(s=>s.key===e.source);if(!source)return null;const scale=e.sourceScale||source.row?.scale||[1,1,1],radius=source.def.possession.radius*Math.max(scale[0],scale[2]);return {...e,sourceData:source,scale,radius}}).filter(Boolean);if(!pool.length){reject.noPool++;continue}const gap=Math.max(vs.spacing||5,...pool.map(e=>e.radius*2+.5));if(row.spawnAttributes){const nearby=nearbySpawnPoints(row.spawnAttributes.vehicle,observers,8,133,Math.min(64,vs.count*12));if(!nearby.length)reject.noAnchor++;for(const q of nearby)carCandidates.push({q,row,lane:q.lane,pool,limit})}else for(const lane of paths.vehicleLanes)for(const q of localLaneSamples(lane.points,row.closed,observers,gap,Math.min(20,vs.count*4)))carCandidates.push({q,row,lane:lane.id,pool,limit})}
 }
 const used=new Map(),counts=new Map();let addedCars=0,addedPeds=0;const byDistance=(a,b)=>a.q.d-b.q.d||a.row.id.localeCompare(b.row.id);const interleave=rows=>{const buckets=observers.map(()=>[]);for(const a of rows.sort(byDistance)){let i=0,d=Infinity;observers.forEach((q,j)=>{const n=Math.hypot(a.q.x-q.x,a.q.z-q.z);if(n<d){d=n;i=j}});buckets[i].push(a)}const out=[];for(let i=0;buckets.some(q=>i<q.length);i++)for(const q of buckets)if(i<q.length)out.push(q[i]);return out};
 for(const entry of interleave(carCandidates)){if(cars.length+addedCars>=budget.vehicles)break;const {q:rawPoint,row,lane,pool,limit}=entry,k='c:'+row.id;if((used.get(k)||0)>=limit)continue;
 const cohort=JSON.stringify(pool.map(e=>[e.source,e.weight,e.scale]));let weights=counts.get(cohort);if(!weights){weights=new Map();counts.set(cohort,weights)}
 let accepted=false;for(const e of rankVehiclePool(pool,weights)){const {radius,scale,sourceData:source}=e,g=terrain||row.gisTerrain,template=streamTemplateKey(e.source,scale);let footprint=footprints.get(template);if(!footprint){const rest=constraintShape(w,template,{streamTemplate:template,angle:0},0);footprint=parkingFootprint(source.def.possession,scale,rest);footprints.set(template,footprint)}
 const points=rawPoint.parking?(attrs?.parkingCandidates(rawPoint,footprint)||[]):[rawPoint];if(!points.length){reject.roadClearance++;continue}
 for(const q of points){if(!insideBoundary(boundary,q.x,q.z,radius)||rawPoint.parking&&parkingCorners(q,footprint).some(p=>!insideBoundary(boundary,p.x,p.z,0))){reject.boundary++;continue}if(!canSpawnAt(q,observers,occupied,radius+.4)){reject.occupiedOrRange++;continue}
 const ground=g?terrainSupport(g,q.x,q.z,[-radius,0,-radius],[radius,0,radius]):q.y;if(ground==null){reject.noGround++;continue}
 const id=uid(w,m,'car'),rot=source.row?.rotation||[0,0,0],streamRow={...source.row,id,type:'item',name:source.def.name+' · '+row.name,defId:source.def.id,position:[q.x,Math.max(q.y,ground+.02),q.z],rotation:[rot[0],q.angle*180/Math.PI,rot[2]],scale:[...scale],routeSpawn:row.id,trafficLane:lane};delete streamRow.itemAttributeGroup;
 const o={kind:'constraint',defId:source.def.id,actorId:id,streamRow,streamTemplate:template,streamRadius:radius,spawnPointId:q.id||'',trafficRoute:row.id,trafficLane:lane,trafficLOD:0,trafficActive:false,x:q.x,y:streamRow.position[1],z:q.z,angle:q.angle,driveSpeed:0,steer:0,wheelRoll:0,grounded:false,state:'ground',holder:'',owner:'',vx:0,vy:0,vz:0,expires:0,resetX:q.x,resetZ:q.z,useUntil:0,useSeq:0,useBy:''};
 const shape=constraintShape(w,id,o),floor=g?vehicleTerrainFloor(g,o,shape,scaledVehiclePossession(source.def.possession,streamRow)):null;if(Number.isFinite(floor)){o.y=floor+.02;o.grounded=true}
 if(collider&&capsuleOverlap(collider,{x:o.x,y:o.y+.12,z:o.z},Math.min(radius,.5),Math.max(1,source.def.possession.height))) {reject.collision++;forgetStreamConstraint(w,id);continue}
 w.items[id]=o;occupied.push({...o,radius,height:source.def.possession.height});weights.set(e.source,(weights.get(e.source)||0)+1);used.set(k,(used.get(k)||0)+1);addedCars++;accepted=true;break
 }if(accepted)break
 }}

 for(const {q,row,ps,lane,limit} of interleave(pedCandidates)){if(peds.length+addedPeds>=budget.pedestrians)break;const k='p:'+row.id,radius=c.playerRadius||.38;if((used.get(k)||0)>=limit||!insideBoundary(boundary,q.x,q.z,radius)||!canSpawnAt(q,observers,occupied,Math.max(radius+.1,ps.spacing*.55)))continue;
 const g=terrain||row.gisTerrain,floor=g?terrainSupport(g,q.x,q.z,[-radius,0,-radius],[radius,0,radius]):q.y;if(floor==null)continue;const home={x:q.x,y:Math.max(q.y,floor+.025),z:q.z,angle:q.angle};if(collider&&capsuleOverlap(collider,home,radius,c.playerHeight||1.65))continue;
 const id=uid(w,m,'ped'),profile={...normalizeAI({role:ps.role,behavior:'patrol',count:1,routeId:row.id,routeJoinRadius:8,routeChance:1,respawnEnabled:ps.respawn,vehicleDrive:true},ps.role),routeLane:lane},effective=effectiveAIProfile(profile,global),seed=parseInt(stablePopulationKey(id),36),member={name:ps.role==='enemy'?'Traffic AI':'Pedestrian NPC',avatar:actorAvatar(profile,m.catalog,seed),actorType:ps.role,aiSource:id,aiHome:home,actorScale:[1,1,1],respawnEnabled:effective.respawnEnabled,vehicleIntent:(seed%10000)/10000<trafficDriverChance(effective)};
 const p=makePawn(member,home);p.streamProfile=profile;p.spawnPointId=q.id||'';w.players[id]=p;occupied.push({...p,radius,height:c.playerHeight});used.set(k,(used.get(k)||0)+1);addedPeds++;
 }
 w.populationStream={pedestrians:peds.length+addedPeds,vehicles:cars.length+addedCars,pedBudget:budget.pedestrians,carBudget:budget.vehicles,spawnRoutes:routes.size,carCandidates:carCandidates.length,reject}
}
