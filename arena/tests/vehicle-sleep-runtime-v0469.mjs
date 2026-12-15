import assert from 'node:assert/strict';
import {createMeshCollider} from '../mesh-collision.mjs';
import {fitItemCollision} from '../item-collision.mjs';
import {exactShape} from '../constraint-exact-collision.mjs';
import {bindConstraintCollisions,moveConstraint,sleepVehicleConstraint,obstacleCollider} from '../constraint-physics.mjs';
import {vehicleSleeping} from '../vehicle-sleep-policy.mjs?v=0.4.69';
import {applyChassisImpulse} from '../vehicle-contact.mjs';
const d={preset:'vehicle',radius:1,height:1.2,vehicle:{wheelbase:2.4,wheelRadius:.35,gravity:16,mass:900,staticFriction:.95,slidingFriction:.65,maxSlope:50,slopeContact:.24,stickness:1}},c={arena:60,playerRadius:.35,playerHeight:1.8};
const points=[];for(const x of [-.8,.8])for(const y of [0,1.1])for(const z of [-1.2,1.2])points.push([x,y,z]);
const box=fitItemCollision('box',points),exact=exactShape(box.triangles.map(t=>t.v));
const plane=(a)=>{const g=Math.tan(a);return createMeshCollider([[[-10,2-10*g,-10],[10,2-10*g,-10],[10,2+10*g,10]],[[-10,2-10*g,-10],[10,2+10*g,10],[-10,2+10*g,10]]])};
for(const shape of [box,exact])for(const degrees of [0,25,49]){
 const a=degrees*Math.PI/180,mesh=plane(a),o={x:0,y:2.008,z:0,angle:0,terrainPitch:-a,grounded:true,vx:0,vy:0,vz:0};const w={items:{},players:{}};bindConstraintCollisions(w,new Map([['car',{shape,yaw:0}]]));
 const dt=.05, sleep=(col=mesh,active=false)=>sleepVehicleConstraint(w,'car',o,d,c,dt,col,false,active);let steps=0;
 for(let i=0;i<80;i++){if(sleep())continue;steps++;const q=moveConstraint(w,'car',o,d,c,{x:0,y:-.04,z:0},0,mesh,false,null,null,dt);Object.assign(o,{x:q.x,y:q.y,z:q.z,angle:q.angle,terrainPitch:q.terrainPitch,terrainRoll:q.terrainRoll,grounded:q.grounded});}
 assert(vehicleSleeping(o),'failed to sleep '+degrees+' '+shape.type);assert(steps<25);const p=[o.x,o.y,o.z,o.terrainPitch,o.terrainRoll];for(let i=0;i<20;i++)assert(sleep());assert(p.every((x,i)=>x===[o.x,o.y,o.z,o.terrainPitch,o.terrainRoll][i]));
 assert(!sleep(mesh,true));for(let i=0;i<11;i++)sleep();assert(vehicleSleeping(o));assert(!sleep(null));assert(!vehicleSleeping(o));const q=moveConstraint(w,'car',o,d,c,{x:0,y:-.04,z:0},0,null,false,null,null,dt);assert(q.y<o.y&&!q.grounded);
 if(degrees===49){const slipping={...d,vehicle:{...d.vehicle,stickness:0}};for(let i=0;i<20;i++)assert(!sleepVehicleConstraint(w,'car',o,slipping,c,dt,mesh,false));}
 for(let i=0;i<12;i++)sleep();assert(vehicleSleeping(o));applyChassisImpulse(o,1,0,{vehicle:{maxSpeed:12,impactPitch:20}},100,900,900,{yaw:0},'hit');assert(!vehicleSleeping(o));assert(o.vx===1);
}
