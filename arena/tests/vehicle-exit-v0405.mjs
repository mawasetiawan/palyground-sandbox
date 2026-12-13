import assert from 'node:assert/strict';
import {normalizePossession,localPoint} from '../possession-config.mjs';
import {settings,createWorld,tick,removeRoomPlayer} from '../core.mjs';
import {releasePossession} from '../possession-runtime.mjs';
import {defaultWorldLayout,normalizeDefinition,normalizeActor,serializeWorldLayout,itemDefinition,itemActor} from '../world-config.mjs';
import {pawnObstacle} from '../constraint-physics.mjs';
import {encodeWorld,decodeWorld} from '../network-binary.mjs';
import {normalizeActorHit,queueVehiclePawnHit} from '../vehicle-pawn-hit.mjs';
function setup(scale=1,rotation=0,hit){
 const c=settings({arena:100,timeTrial:false,autoRespawn:false}),layout=defaultWorldLayout(c);layout.actors=layout.actors.filter(a=>a.type==='spawn').slice(0,1);layout.actors[0].position=[-5,0,0];
 const d=normalizePossession({approach:[-2,0,0],seat:[0,.7,0],exit:[-2.3,0,.4],enterSeconds:.35,exitSeconds:.35,vehicle:{maxSpeed:8,dynamics:false,...(hit?{actorHit:hit}:{})}});
 layout.definitions=[normalizeDefinition({id:'car',kind:'constraint',pickupRange:12,possession:d},c),normalizeDefinition({id:'ball',kind:'light',damage:15,hitRadius:.2},c)];
 layout.actors.push(normalizeActor({id:'car_a',type:'item',defId:'car',position:[0,0,0],scale:[scale,scale,scale],rotation:[0,rotation,0]},100),normalizeActor({id:'ball_a',type:'item',defId:'ball',position:[-20,0,0]},100));c.worldLayout=serializeWorldLayout(layout,c);
 const w=createWorld({p:{name:'p'},q:{name:'q'}},c,1000,'playing',{ms:500,rate:1}),p=w.players.p,q=w.players.q,o=w.items.car_a,ball=w.items.ball_a,config=itemDefinition(w,o,c).possession,row=itemActor(w,o.actorId);
 let now=1000;Object.assign(p,localPoint(o,row,d.approach));Object.assign(q,{x:20,y:0,z:20});
 const input=(conn,extra={})=>({x:0,z:0,pick:0,hit:0,throw:0,jump:0,dash:0,walk:false,conn,...extra});
 const step=(a={})=>tick(w,{p:input('p',a),q:input('q')},c,.05,now+=50);
 function mount(){step({pick:1});for(let i=0;i<40;i++)step({pick:1});assert.equal(p.possession?.phase,'active');assert.equal(o.useBy,'p')}
 return {w,c,p,q,o,ball,config,row,step,mount,exit:()=>localPoint(o,row,config.exit)}
}
const near=(p,q)=>Math.hypot(p.x-q.x,(p.y||0)-q.y,p.z-q.z)<.02;
for(const [scale,rotation] of [[1,0],[2,90],[3,180]]){const f=setup(scale,rotation);f.mount();const e=f.exit();assert.ok(releasePossession(f.w,'p',f.p,f.c));assert.ok(near(f.p,e));assert.equal(f.o.useBy,'');assert.ok(!pawnObstacle(f.w,f.p,f.c));assert.ok(!f.p.possession)}
{
 const f=setup();f.mount();for(let i=0;i<35;i++)f.step({pick:1,z:1});const e=f.exit();f.step({pick:2});for(let i=0;i<35;i++)f.step({pick:2});assert.ok(!f.p.possession);assert.ok(near(f.p,e));assert.equal(f.o.state,'ground');
}
{
 const f=setup();f.mount();const e=f.exit();Object.assign(f.q,e);assert.ok(releasePossession(f.w,'p',f.p,f.c));assert.ok(!near(f.p,e));assert.ok(!pawnObstacle(f.w,f.p,f.c));assert.ok(Math.hypot(f.p.x-f.q.x,f.p.z-f.q.z)>=f.c.playerRadius*2-.02);
}
{
 const f=setup();f.mount();const e=f.exit();f.p.action='hit_reaction';f.p.actionUntil=99999;f.p.reactionAt=1000;assert.ok(releasePossession(f.w,'p',f.p,f.c));assert.ok(near(f.p,e));assert.equal(f.p.action,'hit_reaction');assert.equal(f.p.actionUntil,99999);
}
{
 const f=setup();f.mount();const e=f.exit();const hp=f.p.hp;Object.assign(f.ball,{state:'flying',owner:'q',x:f.p.x,y:f.p.y+f.c.playerHeight*.85,z:f.p.z+.5,vx:0,vy:0,vz:-20,expires:99999});f.step({pick:1});assert.ok(f.p.hp<hp);assert.ok(!f.p.possession);assert.ok(near(f.p,e));assert.equal(f.p.action,'hit_reaction');assert.equal(f.o.useBy,'');
}
{
 const f=setup();f.mount();assert.ok(removeRoomPlayer(f.w,'p',f.c));assert.equal(f.o.useBy,'');assert.ok(!f.w.players.p);
}
{
 const f=setup();f.mount();f.step({pick:2});const e=f.exit();Object.assign(f.q,e);for(let i=0;i<40;i++)f.step({pick:2});assert.ok(!f.p.possession);assert.ok(!near(f.p,e));assert.ok(!pawnObstacle(f.w,f.p,f.c));
}
{
 const f=setup();f.mount();const old=f.c.arena;f.c.arena=1;assert.equal(releasePossession(f.w,'p',f.p,f.c),false);assert.equal(f.o.useBy,'p');assert.equal(f.p.possession.forcedExit,true);assert.equal(f.o.driveSpeed,0);assert.equal(decodeWorld(encodeWorld(f.w)).players.p.possession.forcedExit,true);f.c.arena=old;f.step({pick:1});assert.ok(!f.p.possession);assert.ok(near(f.p,f.exit()));
}
for(const amount of [0,15,35,200]){
 const f=setup(1,0,{damage:amount,force:0,reaction:false}),hp=f.q.hp;assert.equal(normalizeActorHit({damage:amount}).damage,amount);
 assert.ok(queueVehiclePawnHit(f.w,{id:'q'},'p',f.config.vehicle.actorHit,0,.4,.05));f.step();assert.equal(f.q.hp,Math.max(0,hp-amount));assert.equal(f.q.damageSeq||0,amount?1:0);if(amount>=hp)assert.equal(f.q.action,'death');else assert.notEqual(f.q.action,'hit_reaction');
 if(f.q.hp>0){const hp2=f.q.hp;queueVehiclePawnHit(f.w,{id:'q'},'p',f.config.vehicle.actorHit,0,.4,.05);f.step();assert.equal(f.q.hp,hp2)}
}
{
 const f=setup();f.mount();Object.assign(f.q,{x:0,y:0,z:3});const hp=f.q.hp;for(let i=0;i<30&&f.q.hp===hp;i++)f.step({pick:1,z:1});assert.equal(f.q.hp,hp-15);assert.equal(f.q.action,'hit_reaction');
}
console.log('Vehicle exit, projectile, actor impact damage, cooldown and cleanup passed');
