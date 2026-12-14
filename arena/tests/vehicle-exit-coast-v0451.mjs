import assert from 'node:assert/strict';
import {exitBrakeRate,exitCoastStep,settleExitBody,exitNeedsSimulation} from '../vehicle-exit-policy.mjs';
import {normalizePossession} from '../possession-config.mjs';
import {vehicleTuning} from '../vehicle-presets.mjs';
const config=normalizePossession({}).vehicle;assert.equal(config.exitStopSeconds,4);assert.equal(config.exitSettleSeconds,1.2);assert.equal(normalizePossession({vehicle:{exitStopSeconds:99}}).vehicle.exitStopSeconds,12);assert.equal(vehicleTuning({exitStopSeconds:7}).exitStopSeconds,7);
for(const dt of [.05,.033,.075]){let vx=0,vz=12,z=0,t=0,rate=exitBrakeRate(12,4);while(vz>.000001&&t<5){const s=exitCoastStep(vx,vz,rate,dt);assert(s.speed<=Math.hypot(vx,vz)+1e-8);vx=s.x;vz=s.z;z+=s.dz;t+=dt}assert(Math.abs(z-24)<1e-6);assert(Math.abs(t-4)<dt+1e-6)}
const reverse=exitCoastStep(0,-6,exitBrakeRate(6,3),.1);assert(reverse.z<0&&reverse.dz<0);
let car={bodyPitch:.2,bodyRoll:-.1,pitchVelocity:.8,rollVelocity:-.5,terrainPitch:.3,terrainRoll:.1,grounded:true,vx:0,vz:0,vy:0};assert(exitNeedsSimulation(car));for(let i=0;i<120;i++)Object.assign(car,settleExitBody(car,1.2,.05));assert.equal(car.bodyPitch,0);assert.equal(car.bodyRoll,0);assert.equal(car.terrainPitch,.3);assert.equal(car.terrainRoll,.1);assert(!exitNeedsSimulation(car));assert(exitNeedsSimulation({...car,grounded:false}));console.log('Vehicle exit coast checks passed');
