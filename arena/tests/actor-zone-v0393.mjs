import assert from 'node:assert/strict';
import {normalizePossession,driveStep} from '../possession-config.mjs';
const old=normalizePossession({approach:[0,0,-3],seat:[.2,.8,0],exit:[-2,0,1],facing:45,vehicle:{maxSpeed:19,reverseSpeed:7,steerAngle:25},wheels:{'0.1:abcd':'FL','0.2:efab':'FL'},mountClips:{idle:'Rest',move:'Trot'},animations:{enter:'custom_enter',idle:'custom_idle',move:'custom_move',exit:'custom_exit'}});
assert.deepEqual(normalizePossession(JSON.parse(JSON.stringify(old))),old);
const newConfig=normalizePossession({...old,proxy:'exact',vehicle:{...old.vehicle,controlMode:'directional'}});
assert.deepEqual({...newConfig,vehicle:old.vehicle,proxy:undefined},{...old,proxy:undefined});
for(const [x,z,target] of [[0,1,0],[1,0,Math.PI/2],[-1,0,-Math.PI/2],[0,-1,Math.PI]]){let o={angle:0,driveSpeed:0};for(let i=0;i<200;i++)o=driveStep(o,newConfig,{x,z},.05);assert.ok(Math.abs(Math.atan2(Math.sin(o.angle-target),Math.cos(o.angle-target)))<.02);assert.ok(o.driveSpeed>0)}
console.log('Actor Zone preservation and camera-relative directional driving passed');
