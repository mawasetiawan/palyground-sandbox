import assert from 'node:assert/strict';
import {actorScale,actorSpeedScale,actorRadius,actorHeight} from '../actor-effects.mjs';
import {localPoint,normalizePossession} from '../possession-config.mjs';
import {findVehicleExit} from '../vehicle-exit-policy.mjs';
import {emitterOutlet} from '../vehicle-emitter-policy.mjs';
import {emitterRate} from '../vehicle-feedback-policy.mjs';
import {resizeUniformScale,uniformScaleValue,transformSliderBounds} from '../editor-property-controls.mjs';
import {encodeWorld,decodeWorld} from '../network-binary.mjs';
import {settings,createWorld} from '../core.mjs';
import {defaultWorldLayout,normalizeDefinition,normalizeActor,serializeWorldLayout,itemActor,itemDefinition} from '../world-config.mjs';
import {vehicleExitPoint,releasePossession} from '../possession-runtime.mjs';
import {pawnObstacle} from '../constraint-physics.mjs';
const close=(a,b)=>Math.abs(a-b)<1e-8;
const c=settings({arena:100,modelScale:1,timeTrial:false});
for(const k of [.5,1,2,4]){const p={actorScale:[k,k,k]};assert.ok(close(actorSpeedScale(p,c),k));assert.ok(close(actorRadius(p,c),c.playerRadius*k));assert.ok(close(actorHeight(p,c),c.playerHeight*k));const v=resizeUniformScale([1,2,4],k);assert.ok(close(v[1]/v[0],2)&&close(v[2]/v[1],2)&&close(uniformScaleValue(v),k))}
assert.deepEqual(actorScale({actorScale:[2,1,3]},{...c,modelScale:2}),[4,2,6]);
assert.deepEqual(transformSliderBounds(4500,-5000,5000,.01),[4400,4600]);
for(const preset of ['smoke','dust','sparks']){const marker=[0,.5,0],out=emitterOutlet(marker,[-1,0,-1],[1,1,1],.1,preset);assert.deepEqual(marker,[0,.5,0]);assert.ok(out.point.some((v,i)=>v<[-1,0,-1][i]||v>[1,1,1][i]));const e={preset,enabled:true,rate:12,minSpeed:0};assert.equal(emitterRate(e,{state:'ground',vx:5}),0);assert.equal(emitterRate(e,{state:'possessed',driverActive:false,vx:5}),0);assert.equal(emitterRate(e,{state:'possessed',driverActive:true,vx:5}),12)}
assert.ok(findVehicleExit({x:-1,y:0,z:0},{x:0,y:0,z:0},0,4,.2,p=>p.x<=-1&&Math.abs(p.z)>=.5?p:null));
const layout=defaultWorldLayout(c);layout.definitions=[normalizeDefinition({id:'car',kind:'constraint',possession:normalizePossession({radius:.85,height:1.2,exit:[-.3,0,0]})},c)];
layout.actors=[normalizeActor({id:'spawn_a',type:'spawn',position:[-15,0,0]},100),normalizeActor({id:'car_a',type:'item',defId:'car',position:[8,0,-4],rotation:[0,90,0],scale:[2,2,2]},100)];
c.worldLayout=serializeWorldLayout(layout,c);const w=createWorld({p:{name:'p'}},c,1000,'playing'),p=w.players.p,o=w.items.car_a,row=itemActor(w,o.actorId),d=itemDefinition(w,o,c).possession;
Object.assign(o,{state:'possessed',useBy:'p'});Object.assign(p,localPoint(o,row,d.seat),{possession:{itemId:'car_a',phase:'active',phaseAt:1000}});
const authored=localPoint(o,row,d.exit);assert.ok(close(authored.x,8)&&close(authored.z,-3.4));assert.ok(pawnObstacle(w,authored,c));const target=vehicleExitPoint(w,p,o,d,row,c,null,true,true);assert.ok(target&&!pawnObstacle(w,target,c));assert.ok(target.z>o.z);assert.ok(releasePossession(w,'p',p,c));assert.ok(!p.possession&&!pawnObstacle(w,p,c));assert.ok(p.z>o.z);
const packed=decodeWorld(encodeWorld({players:{npc:{actorScale:[2,.75,3],hp:100}},items:{}}));assert.deepEqual(packed.players.npc.actorScale,[2,.75,3]);
console.log('0.4.38 emitter, transform scale and safe exit checks passed');
