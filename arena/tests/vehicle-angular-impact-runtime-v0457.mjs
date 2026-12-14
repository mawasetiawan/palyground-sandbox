import assert from 'node:assert/strict';
import {normalizePossession} from '../possession-config.mjs';
import {blankArenaLayout,itemDefaults,serializeWorldLayout} from '../world-config.mjs';
import {fitItemCollision} from '../item-collision.mjs';
import {bindConstraintCollisions,moveConstraint,stepParkedConstraints} from '../constraint-physics.mjs';
import {vehicleCenter} from '../vehicle-pivot.mjs';
const c={arena:200,playerRadius:.38,playerHeight:1.65};
const d=normalizePossession({preset:'vehicle',radius:.8,height:1.4,vehicle:{mass:900,impactBounce:.22}});
const box=fitItemCollision('box',[-.8,.8].flatMap(x=>[0,1.4].flatMap(y=>[-1.5,1.5].map(z=>[x,y,z]))));
function world(offset){const doc=blankArenaLayout(c);doc.definitions.push({id:'car',...itemDefaults('constraint',c),possession:d});
 const car=(x,z,state,vz)=>({kind:'constraint',defId:'car',state,x,y:0,z,angle:0,vx:0,vz,grounded:true});
 const w={phase:'playing',at:1000,tick:1,players:{},items:{a:car(offset,0,'possessed',15),b:car(0,3.15,'ground',0)},layout:serializeWorldLayout(doc,c)};
 bindConstraintCollisions(w,new Map([['a',{shape:box,yaw:0}],['b',{shape:box,yaw:0}]]));return w;}
for(const offset of [0,1,-1]){const w=world(offset),a=w.items.a,b=w.items.b;
 const hit=moveConstraint(w,'a',a,d,c,{x:0,y:0,z:.75},0,null,true,null,{mass:900,bounce:.22,dt:.05,vx:0,vz:15},.05);
 assert(hit.chassisImpact);assert(b.vz>0);assert(b.exitBraking);if(offset===0)assert(Math.abs(b.impactYawRate)<1e-6);else assert(Math.sign(b.impactYawRate)===-Math.sign(offset));
 delete w.items.a;const start=vehicleCenter(b,b.vehiclePivot||[0,0,0]);
 for(let i=0;i<180;i++){w.tick++;w.at+=50;stepParkedConstraints(w,c,.05,null,true)}
 assert(b.z>start.z+1);assert.equal(b.impactYawRate,0);assert(!b.exitBraking);if(offset===0)assert(Math.abs(b.angle)<1e-6);else assert(Math.sign(b.angle)===-Math.sign(offset)&&Math.abs(b.angle)>.05);
}
console.log('Vehicle angular impact runtime fixtures passed');
