import assert from 'node:assert/strict';
import {createMeshCollider} from '../mesh-collision.mjs';
import {fitItemCollision} from '../item-collision.mjs';
import {exactShape} from '../constraint-exact-collision.mjs';
import {bindConstraintCollisions,moveConstraint} from '../constraint-physics.mjs';
const d={preset:'vehicle',radius:1,height:1.2,vehicle:{wheelbase:2.4,wheelRadius:.35,gravity:16,mass:900,staticFriction:.95,slidingFriction:.65,maxSlope:50,slopeContact:.24,stickness:1}},c={arena:60,playerRadius:.35,playerHeight:1.8};
const pts=[];for(const x of [-.8,.8])for(const y of [0,1.1])for(const z of [-1.2,1.2])pts.push([x,y,z]);
const box=fitItemCollision('box',pts),exact=exactShape(box.triangles.map(t=>t.v)),g=Math.tan(25*Math.PI/180);
const tris=[],strip=(a,b,ya,yb)=>tris.push([[-10,ya,a],[10,ya,a],[10,yb,b]],[[-10,ya,a],[10,yb,b],[-10,yb,b]]);
strip(-10,0,0,0);strip(0,6,0,6*g);strip(6,14,6*g,6*g);
const ramp=createMeshCollider(tris),wall=createMeshCollider([...tris,[[-8,0,3],[8,0,3],[8,8,3]],[[-8,0,3],[8,8,3],[-8,8,3]]]);
const world=shape=>{const w={items:{},players:{}};bindConstraintCollisions(w,new Map([['car',{shape,yaw:0}]]));return w};
const move=(w,o,def,col,z)=>moveConstraint(w,'car',o,def,c,{x:0,y:-.04,z},0,col,true,null,null,.05);
for(const shape of [box,exact]){
 let w=world(shape),o={x:0,y:.008,z:-2,angle:0,grounded:true},support=0;
 for(let i=0;i<90;i++){const q=move(w,o,d,ramp,.12);assert(q.grounded&&!q.wall&&!q.blocked&&q.centerDZ>.06,'ramp progress '+i);if(q.slopeSupport)support++;o={...o,...q}}
 assert(o.z>7.5);assert(support>20);
 w=world(shape);o={x:0,y:.008,z:-2,angle:0,grounded:true};let blocked=false;
 for(let i=0;i<55;i++){const q=move(w,o,d,wall,.12);o={...o,...q};if(q.wall||q.blocked){blocked=true;break}}
 assert(blocked&&o.z<3,'wall remains obstacle');
}
const a=49*Math.PI/180,h=Math.tan(a),slope=createMeshCollider([[[-10,0,0],[10,0,0],[10,10*h,10]],[[-10,0,0],[10,10*h,10],[-10,10*h,10]]]);
for(const shape of [box,exact]){
 const start={x:0,y:4*h+.008,z:4,angle:0,terrainPitch:-a,grounded:true};
 const w=world(shape);let o=start;for(let i=0;i<20;i++){const q=move(w,o,d,slope,0);assert(q.grounded&&Math.abs(q.z-start.z)<.015,'hold on 49 degree slope');o={...o,...q}}
 const slip=move(world(shape),start,{...d,vehicle:{...d.vehicle,stickness:0}},slope,0);assert(slip.centerDZ<-.001,'stickness disabled slides');
}
