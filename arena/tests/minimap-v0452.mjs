import assert from 'node:assert/strict';
import {minimapSettings,minimapSpan,minimapZoom,minimapPoint,minimapHeading,minimapOrientation,minimapUp} from '../minimap-policy.mjs';
assert.deepEqual(minimapSettings(),{span:100,fps:8,headingOnFoot:'north',headingInVehicle:'player',actors:true,vehicles:true,roads:true,buildings:true,props:true});
assert.deepEqual(minimapSettings({span:999,fps:0,heading:'player',actors:false,vehicles:false,textures:false}),{span:400,fps:2,headingOnFoot:'player',headingInVehicle:'player',actors:false,vehicles:false,roads:true,buildings:true,props:true});
assert.equal(minimapSpan(100,22),22);assert.equal(minimapZoom(100,-1,1000),80);assert.equal(minimapZoom(12,-1,1000),12);assert.equal(minimapZoom(400,1,1000),400);assert.equal(minimapZoom(22,1,22),22);
const near=(a,b)=>assert(Math.abs(a-b)<1e-9);let p=minimapPoint(10,-10,0,0,100,Math.PI);near(p.x,.6);near(p.y,.4);p=minimapPoint(10,0,0,0,100,Math.PI/2);near(p.x,.5);near(p.y,.4);p=minimapPoint(0,10,0,0,100,Math.PI/2);near(p.x,.6);near(p.y,.5);near(minimapHeading(Math.PI/2,Math.PI),Math.PI/2);near(minimapHeading(1,1),0);console.log('Minimap policy checks passed');

for(const foot of ['north','player'])for(const car of ['north','player']){const opts=minimapSettings({headingOnFoot:foot,headingInVehicle:car});assert.equal(minimapOrientation(opts,false),foot);assert.equal(minimapOrientation(opts,true),car);assert.equal(minimapUp(opts,false,1.25),foot==='north'?Math.PI:1.25);assert.equal(minimapUp(opts,true,1.25),car==='north'?Math.PI:1.25);assert.deepEqual(minimapSettings(JSON.parse(JSON.stringify(opts))),opts)}
assert.equal(minimapSettings({heading:'north'}).headingInVehicle,'player');assert.equal(minimapUp(minimapSettings(),true,NaN),0);
