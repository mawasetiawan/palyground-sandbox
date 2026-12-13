import assert from 'node:assert/strict';
import {proxyPivot,yawOffset,centeredOrigin,vehicleCenter,centerTravel,exactExitBlend} from '../vehicle-pivot.mjs';
import {smokeOutlet,emitterCount} from '../vehicle-emitter-policy.mjs';
import {emitterRate} from '../vehicle-feedback-policy.mjs';
import {normalizePossession} from '../possession-config.mjs';
const near=(a,b)=>Math.abs(a-b)<1e-8;
for(const yaw of [0,.5,Math.PI/2,-Math.PI/2,Math.PI]){const offset=yawOffset([2,.6,1],yaw),shape={min:offset.map(x=>x-1),max:offset.map(x=>x+1)},pivot=proxyPivot(shape,yaw),o={x:7,y:0,z:-3,angle:yaw};assert.ok(pivot.every((x,i)=>near(x,[2,.6,1][i])));const center=vehicleCenter(o,pivot);for(const turn of [-.7,.7,Math.PI]){const q=centeredOrigin(o,pivot,yaw+turn),b=vehicleCenter(q,pivot);assert.ok(near(center.x,b.x)&&near(center.z,b.z));const travel=centerTravel(o,q,pivot);assert.ok(near(travel.x,0)&&near(travel.z,0));const moved={...q,x:q.x+3,z:q.z-2},d=centerTravel(o,moved,pivot);assert.ok(near(d.x,3)&&near(d.z,-2))}}
assert.deepEqual(proxyPivot(null,0,2),[0,1,0]);assert.deepEqual(exactExitBlend({x:0,y:1,z:0},{x:3,y:.4,z:-2},1),{x:3,y:.4,z:-2});
const e={preset:'smoke',enabled:true,rate:12,minSpeed:2},o={state:'possessed',vx:0,vz:0,driveSpeed:0};assert.ok(emitterRate(e,o)>0);assert.equal(emitterRate({...e,idle:false},o),0);assert.equal(emitterRate({...e,enabled:false},o),0);assert.equal(emitterRate({...e,rate:0},o),0);assert.equal(emitterRate(e,{...o,state:'ground'}),0);assert.equal(emitterRate(e,{...o,driveSpeed:3}),12);assert.equal(emitterRate({...e,preset:'dust'},o),0);
for(const [p,axis,sign] of [[[0,.3,-.9],2,-1],[[0,.3,.9],2,1],[[-.9,.3,0],0,-1],[[.9,.3,0],0,1]]){const a=smokeOutlet(p,[-1,0,-1],[1,1,1],.2);assert.ok(near(a.point[axis],sign*1.2));assert.equal(a.direction[axis],sign)}
assert.deepEqual(smokeOutlet([0,.3,-2],[-1,0,-1],[1,1,1],.2).point,[0,.3,-2]);assert.equal(emitterCount(undefined,1,.016).count,1);assert.equal(emitterCount(0,1,.016).count,0);
const d=normalizePossession({seat:[1,.5,0],vehicleFX:[{id:'a',enabled:false,rate:0,minSpeed:4,idle:false,point:[.2,.3,-1]}]});assert.deepEqual(normalizePossession(JSON.parse(JSON.stringify(d))),d);assert.equal(d.vehicleFX[0].idle,false);assert.equal(d.vehicleFX[0].rate,0);assert.equal(Object.hasOwn(normalizePossession({vehicleFX:[{}]}).vehicleFX[0],'idle'),false);
console.log('Vehicle centered pivot, exact exit, idle exhaust and preservation passed');
