import assert from 'node:assert/strict';
import {driveStep,normalizePossession,assistSteeringRate} from '../possession-config.mjs';
const d=normalizePossession({preset:'vehicle',vehicle:{controlMode:'classic',steerRate:100,assistSteerRate:20}}),o={angle:0,driveSpeed:3,steer:0,gear:5},input={x:-1,z:1},smart={x:0,z:1,assistBlend:1,assistSteer:Math.PI/6};
assert.ok(Math.abs(driveStep(o,d,input,.05).steer*180/Math.PI-5)<1e-8);
assert.ok(Math.abs(driveStep(o,d,smart,.05).steer*180/Math.PI-1)<1e-8);
assert.equal(assistSteeringRate({steerRate:80}),80);
assert.equal(normalizePossession(JSON.parse(JSON.stringify(d))).vehicle.assistSteerRate,20);
