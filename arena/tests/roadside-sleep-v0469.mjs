import assert from 'node:assert/strict';
import {vehicleSleepTick,vehicleSleeping,wakeVehicle,sleepSettings} from '../vehicle-sleep-policy.mjs?v=0.4.69';
import {applyChassisImpulse} from '../vehicle-contact.mjs';
import {parkingFootprint,roadPolygonDistance} from '../parking-clearance-policy.mjs';
import {buildGISAttributes} from '../gis-traffic-attributes.mjs';
import {roadParkingRibbon,normalizeRoad} from '../road-network.mjs';
import {normalizeTraffic} from '../route-traffic-policy.mjs';
const car=()=>({x:0,y:0,z:0,angle:0,grounded:true}),v={};let o=car(),calls=0,signature=[0,0,1,0],refs=[{}],support=()=>{calls++;return signature},step=(active=false)=>vehicleSleepTick(o,v,.05,{active,refs,support});
assert.equal(sleepSettings().linear,.02);assert.equal(sleepSettings().delay,.5);
for(let i=0;i<10;i++)assert(!step());assert(step());assert(vehicleSleeping(o));
const pose=[o.x,o.y,o.z];for(let i=0;i<40;i++)assert(step());assert(calls<=9);assert(pose.every((x,i)=>x===[o.x,o.y,o.z][i]));
assert(!step(true));assert(!vehicleSleeping(o));for(let i=0;i<11;i++)step();assert(vehicleSleeping(o));
signature=null;for(let i=0;i<5;i++)step();assert(!vehicleSleeping(o));
signature=[0,0,1,0];for(let i=0;i<11;i++)step();assert(vehicleSleeping(o));refs=[{}];assert(!step());assert(!vehicleSleeping(o));
for(let i=0;i<11;i++)step();assert(vehicleSleeping(o));applyChassisImpulse(o,2,0,{vehicle:{maxSpeed:12,impactPitch:20}},100,900,900,{yaw:0},'hit');assert(!vehicleSleeping(o));assert.equal(o.vx,2);
o=car();o.grounded=false;for(let i=0;i<20;i++)assert(!step());o=car();o.vx=.1;for(let i=0;i<20;i++)assert(!step());o=car();for(let i=0;i<20;i++)assert(!vehicleSleepTick(o,{autoPhysicsSleep:false},.05,{support}));
const row=(id,points,width=8)=>({id,points,closed:false,road:normalizeRoad({enabled:true,width}),traffic:normalizeTraffic({pedestrianEnabled:false},normalizeRoad({enabled:true,width}))});
const f=parkingFootprint({radius:.85,vehicle:{wheelbase:2.4,wheelRadius:.35}},[1,1,1],{min:[-1,0,-2],max:[1,1.5,2]});
for(const r of [row('straight',[[0,0,-50],[0,0,50]]),row('curve',[[0,0,-50],[0,0,-10],[2,0,10],[8,0,50]])]){
 const polys=roadParkingRibbon(r.points,r.road.width,r.closed).flatMap(x=>x.polys),a=buildGISAttributes([r],[]);let accepted=0;
 for(const q of a.byRoad.get(r.id).vehicle){const p=a.parkingCandidates(q,f)[0];if(!p)continue;accepted++;const gap=Math.min(...polys.map(poly=>roadPolygonDistance(p,f,poly)));assert(gap>=.15-1e-6);assert(gap<.45);}
 assert(accepted>2);
 const b=buildGISAttributes([r],[],null,.4),q=b.byRoad.get(r.id).vehicle[0],p=b.parkingCandidates(q,f)[0];assert(p);assert(Math.min(...polys.map(poly=>roadPolygonDistance(p,f,poly)))>=.4-1e-6);
}
