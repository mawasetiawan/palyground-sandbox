import assert from 'node:assert/strict';
import {createVehiclePoseBuffer,interpolateVehiclePose} from '../vehicle-render-pose.mjs';
import {motionSmoothing,smoothVehiclePose,smoothWheelCorrection} from '../vehicle-motion-smoothing.mjs';
const p={x:0,y:0,z:0,angle:0,terrainPitch:0,terrainRoll:0,bodyPitch:0,bodyRoll:0,wheelRoll:0,steer:0,grounded:true,event:0,generation:1},rad=Math.PI/180;
assert.equal(motionSmoothing().strength,.75);
const mix=interpolateVehiclePose({...p,at:0},{...p,at:100,y:1,terrainPitch:.4,terrainRoll:-.2},50);assert.equal(mix.y,.5);assert(Math.abs(mix.terrainPitch-.2)<1e-10);assert(Math.abs(mix.terrainRoll+.1)<1e-10);
let last=p,rawPower=0,filteredPower=0,rawAngle=0,filteredAngle=0;
for(let i=0;i<240;i++){const sign=i%2===0?1:-1,target={...p,x:i*.08,y:sign*.015,terrainPitch:sign*.012,terrainRoll:sign*.02,bodyPitch:sign*.01};last=smoothVehiclePose(last,target,1/60);assert(Math.abs(last.x-target.x)<=.035*.75+1e-8);assert(Math.abs(last.y-target.y)<=.065*.75+1e-8);assert(Math.abs(last.terrainRoll-target.terrainRoll)<=3.5*rad*.75+1e-8);if(i>30){rawPower+=target.y**2;filteredPower+=last.y**2;rawAngle+=target.terrainRoll**2;filteredAngle+=last.terrainRoll**2}}
assert(filteredPower<rawPower*.15);assert(filteredAngle<rawAngle*.15);
const target={...p,y:1,terrainPitch:25*rad,bodyRoll:.2};last=p;for(let i=0;i<120;i++)last=smoothVehiclePose(last,target,1/60);assert(Math.abs(last.y-1)<.001);assert(Math.abs(last.terrainPitch-target.terrainPitch)<.001);assert(Math.abs(last.bodyRoll-.2)<.001);
const impulse={...p,bodyPitch:.1,event:1};assert(smoothVehiclePose(p,impulse,1/60).bodyPitch>smoothVehiclePose(p,{...impulse,event:0},1/60).bodyPitch);
const airborne={...p,y:2,terrainRoll:1,grounded:false};assert.deepEqual(smoothVehiclePose(p,airborne,1/60),airborne);assert.deepEqual(smoothVehiclePose(airborne,p,1/60),p);
const tele={...p,x:10,generation:2};assert.deepEqual(smoothVehiclePose(p,tele,1/60),tele);assert.deepEqual(smoothVehiclePose(p,target,1/60,{motionSmoothing:0}),target);
const wrap=smoothVehiclePose({...p,terrainRoll:Math.PI-.02},{...p,terrainRoll:-Math.PI+.02},1/60);assert(Math.abs(Math.abs(wrap.terrainRoll)-Math.PI)<.05);
const buffer=createVehiclePoseBuffer(),w=(at,o)=>({epoch:1,at,items:{car:{kind:'constraint',...p,...o}}});buffer.ingest(w(1000,{}));buffer.ingest(w(1100,{y:1,terrainPitch:.4}));const a=buffer.sample('car',1195);assert(Math.abs(a.y-.5)<1e-9);assert(Math.abs(a.terrainPitch-.2)<1e-9);buffer.ingest(w(1200,{x:100,y:2,terrainPitch:.6}));const b=buffer.sample('car',1200);assert.equal(b.x,100);assert(a.generation!==b.generation);buffer.clear();assert.equal(buffer.sample('car',1300),null);
let offset=0;for(let i=0;i<60;i++){const raw=i%2===0?.01:-.01;offset=smoothWheelCorrection(offset,raw,1/60);assert(offset>=raw-.008*.75-1e-8);assert(Math.abs(offset-raw)<=.035*.75+1e-8)}
assert.equal(smoothWheelCorrection(.1,0,1/60,{},true),0);assert.equal(smoothWheelCorrection(.1,0,1/60,{motionSmoothing:0}),0);
