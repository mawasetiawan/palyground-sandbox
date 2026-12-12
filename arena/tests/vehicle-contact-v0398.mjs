import assert from 'node:assert/strict';
import {collisionImpulse,physicsMass} from '../vehicle-contact.mjs';
import {createVehicleMonitor} from '../vehicle-monitor.mjs';
import {normalizePossession} from '../possession-config.mjs';
import {normalizeDefinition,normalizeActor,normalizeWorldLayout,serializeWorldLayout,defaultWorldLayout,effectiveItemDefinition,worldItemInstances} from '../world-config.mjs';
import {fitItemCollision,bindItemCollisions} from '../item-collision.mjs';
import {bindConstraintCollisions,moveConstraint,projectileVehicleContact,obstacleCollider} from '../constraint-physics.mjs';
import {createMeshCollider,sweepMeshSphere} from '../mesh-collision.mjs';
function box(x,y,z){const a=[];for(const i of [-x,x])for(const j of [0,y])for(const k of [-z,z])a.push([i,j,k]);return fitItemCollision('box',a)}
function setup(mass=12,wall=false,proxy='box'){
 const c={arena:60,playerRadius:.38,playerHeight:1.65},doc=defaultWorldLayout(c);
 doc.actors=doc.actors.filter(a=>a.type==='spawn').slice(0,1);doc.actors[0].position=[-4,0,-4];
 const possession=normalizePossession({proxy,vehicle:{controlMode:'classic',mass:900,maxSpeed:12,impactBounce:.2},radius:.85,height:1.2,seat:[0,.7,0],approach:[-1,0,0],exit:[-2,0,0],wheels:{'0.1:abcd':'FL'},vehicleFX:[{rate:0}]});
 doc.definitions=[normalizeDefinition({id:'car',kind:'constraint',pickupRange:4,possession},c),normalizeDefinition({id:'prop',kind:'light',hitRadius:.25,physicsMass:mass},c)];
 doc.actors.push(normalizeActor({id:'car_a',type:'item',defId:'car',position:[0,0,0]},60),normalizeActor({id:'prop_a',type:'item',defId:'prop',position:[0,0,1.25]},60));
 c.worldLayout=serializeWorldLayout(doc,c);const p={x:-4,y:0,z:-4,hp:100},world={epoch:1,phase:'playing',layout:c.worldLayout,items:worldItemInstances(normalizeWorldLayout(c.worldLayout,c),c),players:{p}},car=world.items.car_a,b=world.items.prop_a;
 if(proxy==='box')bindConstraintCollisions(world,new Map([['car_a',{shape:box(.8,1.2,.85),yaw:0}]]));bindItemCollisions(world,new Map([['prop_a',box(.25,.5,.25)]]));
 const collider=wall?createMeshCollider([[[-2,0,1.51],[2,0,1.51],[2,3,1.51]],[[-2,0,1.51],[2,3,1.51],[-2,3,1.51]]]):null;
 return {c,world,car,b,p,possession,collider}
}
for(const mass of [12,60,900,2200]){const hit=collisionImpulse({x:10,z:0},{x:0,z:0},1,0,900,mass,.2);assert.ok(Math.abs(900*10-900*hit.ax-mass*hit.bx)<1e-8);assert.ok(hit.bx>0);if(mass<900)assert.ok(hit.ax>8)}
for(const proxy of ['box','legacy']){
 const {c,world,car,b,p,possession}=setup(12,false,proxy);
 const result=moveConstraint(world,'car_a',car,possession,c,{x:0,y:0,z:.6},0,null,true,p,{mass:900,bounce:.2,dt:.05,vx:0,vz:12});
 assert.equal(result.blocked,false);assert.ok(result.z>.59);assert.ok(b.z>1.25);assert.ok(b.vz>12);assert.ok(result.impactVelocity.z>11);assert.equal(result.contacts.length,1);
}
{const {c,world,car,b,p,possession,collider}=setup(12,true);const result=moveConstraint(world,'car_a',car,possession,c,{x:0,y:0,z:.6},0,collider,true,p,{mass:900,bounce:.2,dt:.05,vx:0,vz:12});assert.ok(result.blocked||result.wall);assert.ok(b.z<=1.261)}
{const {c,world,car,b,p,possession}=setup(2200);const result=moveConstraint(world,'car_a',car,possession,c,{x:0,y:0,z:.6},0,null,true,p,{mass:900,bounce:.2,dt:.05,vx:0,vz:12});assert.ok(result.blocked);assert.equal(b.z,1.25);assert.ok(result.massBlocked);assert.ok(b.vz>0);assert.ok(result.impactVelocity.z<5);assert.equal(result.contacts.at(-1).otherMass,2200)}
{const {world,car,p}=setup();p.possession={itemId:'car_a',phase:'active'};car.vehicleEvent={seq:1,kind:'push light'};car.vz=12;const monitor=createVehicleMonitor(4);monitor.sample(world,p,{maxSpeed:12,mass:900},{},100);monitor.sample(world,p,{maxSpeed:12,mass:900},{},200);assert.equal(monitor.report().samples.length,2);assert.equal(monitor.report().events.filter(e=>e.kind==='push light').length,1);monitor.clear();assert.equal(monitor.report().samples.length,0)}
{const {c,possession}=setup(37);const doc=normalizeWorldLayout(c.worldLayout,c),reloaded=normalizeWorldLayout(serializeWorldLayout(doc,c),c);assert.deepEqual(effectiveItemDefinition(reloaded,reloaded.actors.find(a=>a.id==='car_a'),c).possession,possession);assert.equal(physicsMass(effectiveItemDefinition(reloaded,reloaded.actors.find(a=>a.id==='prop_a'),c)),37)}
{const {c,world,car,b}=setup();Object.assign(b,{state:'flying',vx:0,vz:10});const start=[0,.6,-3],end=[0,.6,0],sweep=(col,s,e)=>sweepMeshSphere(col,s,e,.2),hit=sweep(obstacleCollider(world,c,null),start,end);assert.ok(hit);const result=projectileVehicleContact(world,c,b,start,end,hit,sweep,1200);assert.ok(result);assert.ok(car.vz>0&&car.vz<1);assert.ok(result.vz<0);assert.equal(car.vehicleEvent.otherMass,12)}
console.log('Mass contact, swept pickup push, wall blocking, projectile exchange, monitor and persistence passed');

import {stepPossession} from '../possession-runtime.mjs';
{const {c,world,car,b,p}=setup();Object.assign(p,{possession:{itemId:'car_a',phase:'active',phaseAt:1000,safe:[-2,0,0]},x:0,y:.7,z:0,hp:100,grounded:true});Object.assign(car,{state:'possessed',useBy:'p',driveSpeed:12,inertiaX:0,inertiaZ:12,vz:12});stepPossession(world,'p',p,{x:0,z:1,vehicleDriving:true,vehicleExit:0},{},c,.05,1050,null,true,true);assert.ok(car.driveSpeed>10);assert.ok(b.vz>0);assert.equal(car.vehicleEvent.kind,'push light');assert.equal(car.vehicleEvent.otherMass,12);assert.equal(car.impactLock,0);assert.equal(p.possession.phase,'active');assert.ok(car.z>.59)}

// v0.3.99: remainder substeps must not divide displacement by an artificial 1 ms floor.
for(const proxy of ['box','legacy'])for(const dynamics of [true,false]){const {c,world,car,b,p}=setup(12,false,proxy);delete world.items.prop_a;const def=normalizeWorldLayout(c.worldLayout,c);def.definitions.find(d=>d.id==='car').possession.vehicle.maxSpeed=8;def.definitions.find(d=>d.id==='car').possession.vehicle.dynamics=dynamics;c.worldLayout=serializeWorldLayout(def,c);world.layout=c.worldLayout;Object.assign(p,{possession:{itemId:'car_a',phase:'active',phaseAt:1000,safe:[-2,0,0]},x:0,y:.7,z:0,hp:100,grounded:true});Object.assign(car,{state:'possessed',useBy:'p',driveSpeed:8,inertiaX:0,inertiaZ:8,vz:8});let now=1000;for(const dt of [.05,.0002,.05,.00001,.05,.0009,.05,.0000011,.05]){now+=dt*1000;stepPossession(world,'p',p,{x:0,z:1,vehicleDriving:true},{},c,dt,now,null,true,true);assert.ok(Math.abs(car.vz-8)<1e-5);assert.equal(car.driveSpeed,8);if(dynamics)assert.ok(Math.abs(car.inertiaZ-8)<1e-5);assert.ok(Math.abs(car.vehicleStepMs-dt*1000)<1e-9);assert.equal(car.vehicleContactFlags,1)}}
