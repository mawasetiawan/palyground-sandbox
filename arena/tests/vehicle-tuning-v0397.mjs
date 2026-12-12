import assert from 'node:assert/strict';
import {driveStep,normalizePossession} from '../possession-config.mjs';
import {vehicleMotion,vehicleContact} from '../vehicle-dynamics.mjs';
import {movementAxes,wireMovement} from '../input-gestures.mjs';
import {BUILTIN_VEHICLE_PRESETS,applyVehiclePreset,upsertVehiclePreset,normalizeVehiclePresets} from '../vehicle-presets.mjs';
import {normalizeWorldLayout,serializeWorldLayout,editItemActors,effectiveItemDefinition,defaultWorldLayout} from '../world-config.mjs';
const classic=normalizePossession({vehicle:{controlMode:'classic',maxSpeed:12}}),dir=normalizePossession({vehicle:{controlMode:'directional',maxSpeed:12}});
for(const yaw of [0,Math.PI/2,Math.PI,-Math.PI/2]){assert.deepEqual(movementAxes(-1,-1,yaw,true),{x:-1,z:1});assert.deepEqual(wireMovement(-1,1,true),{x:-1,z:1})}
assert.ok(driveStep({angle:0},classic,{x:-1,z:1},.05).angle>0);assert.ok(driveStep({angle:0},classic,{x:1,z:1},.05).angle<0);
const o={angle:0,driveSpeed:0};let prior=0;for(let i=0;i<600;i++){const s=vehicleMotion(o,classic,driveStep(o,classic,{z:1},.05),{},.05);Object.assign(o,{angle:s.angle,driveSpeed:s.driveSpeed,steer:s.steer});vehicleContact(o,classic,s,s.dx,s.dz,.05,false);const speed=Math.hypot(o.inertiaX,o.inertiaZ);assert.ok(speed>=prior-1e-10);if(i>=500)assert.ok(Math.abs(speed-12)<1e-5);prior=speed}
assert.equal(driveStep({angle:0,driveSpeed:12},classic,{x:1,z:1},.05).driveSpeed,12);assert.equal(driveStep({angle:0,driveSpeed:12},dir,{x:.5,z:Math.sqrt(.75)},.05).driveSpeed,12);assert.equal(driveStep({angle:0,driveSpeed:12},classic,{z:1,vehicleBrake:true},.05).driveSpeed,11.5);
const original=normalizePossession({vehicle:{maxSpeed:8,impactBounce:0,dynamics:false},wheels:{'0.1:abcd':'FL'},seat:[1,1,0],vehicleFX:[{rate:0}],boneRig:{mode:'manual',bindings:{'bone:0.1:custom':'FR'}},vehicleClips:{enter:'Door'}});
const lib=upsertVehiclePreset([],'vp_test','My preset',original.vehicle);assert.deepEqual(normalizeVehiclePresets(JSON.parse(JSON.stringify(lib))),lib);
const doc=defaultWorldLayout({arena:60});doc.definitions.push({id:'car_test',name:'Car',kind:'constraint',possession:original});doc.actors.push({id:'car_a',type:'item',defId:'car_test',position:[0,0,0],itemAttributeGroup:'group_test'},{id:'car_b',type:'item',defId:'car_test',position:[4,0,0],itemAttributeGroup:'group_test'});doc.vehiclePresets=lib;
const before=normalizeWorldLayout(doc,{arena:60});const sibling=effectiveItemDefinition(before,before.actors.find(a=>a.id==='car_b'));editItemActors(before,['car_a'],d=>({possession:applyVehiclePreset(d.possession,BUILTIN_VEHICLE_PRESETS[1])}),{arena:60},false);
const after=normalizeWorldLayout(serializeWorldLayout(before,{arena:60}),{arena:60});assert.deepEqual(effectiveItemDefinition(after,after.actors.find(a=>a.id==='car_b')),sibling);assert.equal(effectiveItemDefinition(after,after.actors.find(a=>a.id==='car_a')).possession.vehicle.maxSpeed,22);assert.deepEqual(after.vehiclePresets,lib);console.log('Independent vehicle tuning, presets, steering and top-speed tests passed');
