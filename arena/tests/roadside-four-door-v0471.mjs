import assert from 'node:assert/strict';
import {normalizeEntryDoors,activeEntryDoors,rankEntryDoors,vehicleAvailable,entryActorPhase} from '../vehicle-door-policy.mjs';
import {parkingOverlap,parkingConflict,parkingFootprint,roadPolygonDistance,spreadParkingPoints} from '../parking-clearance-policy.mjs';
import {setActorClipChoice,normalizeActorClipProfiles,resolveActorPossession} from '../player-rig-policy.mjs';
import {buildGISAttributes} from '../gis-traffic-attributes.mjs';
import {normalizeRoad,roadParkingRibbon} from '../road-network.mjs';
import {normalizeTraffic} from '../route-traffic-policy.mjs';
const d={preset:'vehicle',radius:1,approach:[-1.4,0,0],seat:[0,.65,0],enterSeconds:.65,vehicle:{wheelbase:2.4}};
const legacy=normalizeEntryDoors(d);assert.deepEqual(activeEntryDoors(d).map(x=>x.id),['FR']);assert.deepEqual(legacy.FR.approach,d.approach);assert.deepEqual(legacy.FR.attach,d.seat);
const all=normalizeEntryDoors(d);for(const q of Object.values(all))q.enabled=true;const config={...d,entryDoors:all};
assert.equal(activeEntryDoors(config).length,4);const project=a=>({x:a[0],y:a[1],z:a[2]});
for(const id of ['FL','FR','RL','RR']){const doors=normalizeEntryDoors(config);for(const q of Object.values(doors))q.enabled=false;doors[id].enabled=true;const x={...config,entryDoors:doors};assert.equal(rankEntryDoors(x,{x:0,y:0,z:0},project)[0].id,id);assert.equal(rankEntryDoors(x,{x:0,y:0,z:0},project,[id]).length,0)}
const r=rankEntryDoors(config,{x:3,y:0,z:3},project);assert.equal(r[0].id,'FL');assert.equal(rankEntryDoors(config,{x:3,y:0,z:3},project,['FL']).length,3);
const off=normalizeEntryDoors(config);for(const q of Object.values(off))q.enabled=false;assert.equal(activeEntryDoors({...config,entryDoors:off}).length,0);
const o={kind:'constraint',state:'ground',useBy:''};assert(vehicleAvailable(o));Object.assign(o,{state:'reserved',useBy:'npc1'});assert(!vehicleAvailable(o));o.state='possessed';assert(!vehicleAvailable(o));o.state='ground';assert(!vehicleAvailable(o));o.useBy='';o.exitBraking=true;assert(!vehicleAvailable(o));o.exitBraking=false;assert(vehicleAvailable(o));
let pc={...d,actorClipProfiles:[]};for(const id of ['FL','FR','RL','RR'])pc.actorClipProfiles=setActorClipChoice(pc,'modular',entryActorPhase(id),'clip_'+id);assert.equal(normalizeActorClipProfiles(pc.actorClipProfiles).length,1);
for(const id of ['FL','FR','RL','RR'])assert.equal(resolveActorPossession(pc,'modular',entryActorPhase(id),['clip_FL','clip_FR','clip_RL','clip_RR']).name,'clip_'+id);
assert.equal(resolveActorPossession(pc,'modular','enter_fl',['RB_slot_vehicle_enter']).name,'RB_slot_vehicle_enter');
const f={minX:-1,maxX:1,minZ:-2,maxZ:2},a={x:0,y:0,z:0,angle:0,roadId:'r',lane:'left',id:'slot',s:10},b={...a,z:5,spawnPointId:'slot',s:15};
assert(parkingConflict(a,f,b,f,0));delete b.spawnPointId;assert(!parkingConflict(a,f,b,f,0));assert(parkingConflict(a,f,b,f,6));assert(parkingOverlap(a,f,{x:1.5,z:0,angle:0},f));assert(!parkingOverlap(a,f,{x:3,z:0,angle:0},f));assert(parkingOverlap(a,f,{x:0,z:3,angle:Math.PI/2},f));assert(!parkingOverlap(a,f,{x:0,z:6,angle:Math.PI/2},f));assert(!parkingConflict(a,f,{...a,y:8},f,0));
const road=normalizeRoad({enabled:true,width:8}),row={id:'r',points:[[0,0,-60],[0,0,60]],closed:false,road,traffic:normalizeTraffic({pedestrianEnabled:false},road)},attrs=buildGISAttributes([row],[]),polys=roadParkingRibbon(row.points,road.width,false).flatMap(q=>q.polys),pts=attrs.byRoad.get('r').vehicle;
let accepted=[];for(const q of spreadParkingPoints(pts,[])){const choices=attrs.parkingCandidates(q,f);assert(choices.length<=1);if(!choices.length)continue;const p=choices[0];assert(Math.abs(Math.min(...polys.map(poly=>roadPolygonDistance(p,f,poly)))-.15)<1e-6);if(accepted.some(b=>parkingConflict(p,f,b,f,8)))continue;accepted.push({...p,spawnPointId:p.id})}
assert(accepted.length>4);for(let i=0;i<accepted.length;i++)for(let j=i+1;j<accepted.length;j++)assert(!parkingConflict(accepted[i],f,accepted[j],f,8));
