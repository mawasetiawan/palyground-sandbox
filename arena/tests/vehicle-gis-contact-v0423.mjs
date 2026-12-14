import assert from 'node:assert/strict';
import {createMeshCollider} from '../mesh-collision.mjs?v=0.3.20';
import {fitItemCollision} from '../item-collision.mjs?v=0.3.48';
import {exactShape} from '../constraint-exact-collision.mjs?v=0.3.93';
import {terrainTriangles} from '../world-gis.mjs?v=0.4.16';
import {bindGISTerrain} from '../gis-surface-policy.mjs?v=0.4.20';
import {supportVehicle} from '../vehicle-terrain-pose.mjs?v=0.4.22';
import {bindConstraintCollisions,moveConstraint} from '../constraint-physics.mjs?v=0.4.22';
const g={size:20,n:21,heights:Array.from({length:441},(_,i)=>100+Math.floor(i/21)*4+(i%21)*2)};
const d={preset:'vehicle',radius:.8,height:1.2,vehicle:{wheelbase:2.4,wheelRadius:.4,gravity:9.8,mass:100}},c={arena:20,playerRadius:.35,playerHeight:1.8};
const combined=createMeshCollider(terrainTriangles(g));combined.vehicleObstacles=null;
const points=[];for(const x of [-.8,.8])for(const y of [0,1.1])for(const z of [-1.2,1.2])points.push([x,y,z]);
const box=fitItemCollision('box',points),exact=exactShape(box.triangles.map(t=>t.v));
for(const [kind,shape] of [['legacy',null],['box',box],['convex',fitItemCollision('convex',points)],['circle',fitItemCollision('circle',points)],['exact',exact]])for(const sign of [-1,1]){
 const w={items:{},players:{}};bindGISTerrain(w,g);bindConstraintCollisions(w,shape?new Map([['car',{shape,yaw:0}]]):new Map());let o={x:0,y:0,z:0,angle:0,grounded:true};supportVehicle(g,o,shape,d);
 for(let i=0;i<40;i++){const q=moveConstraint(w,'car',o,d,c,{x:0,y:-.0245,z:sign*.12},0,combined,false,null,null,.05);assert.ok(!q.wall&&!q.blocked&&q.grounded,kind+' contact '+i);o={...o,...q}}
 assert.ok(Math.abs(o.z-sign*4.8)<1e-5,kind+' travel');
}
combined.vehicleObstacles=createMeshCollider([[[-5,-10,1],[5,50,1],[5,-10,1]],[[-5,-10,1],[-5,50,1],[5,50,1]]]);
const w={items:{},players:{}};bindGISTerrain(w,g);bindConstraintCollisions(w,new Map([['car',{shape:box,yaw:0}]]));let o={x:0,y:0,z:-2,angle:0,grounded:true};supportVehicle(g,o,box,d);
let stopped=false;for(let i=0;i<30;i++){const q=moveConstraint(w,'car',o,d,c,{x:0,y:-.0245,z:.12},0,combined,false,null,null,.05);o={...o,...q};if(q.wall||q.blocked){stopped=true;break}}
assert.ok(stopped,'real scene wall remains collidable');console.log('GIS vehicle contact fixtures passed');
