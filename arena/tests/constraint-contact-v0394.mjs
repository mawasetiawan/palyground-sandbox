import assert from 'node:assert/strict';
import {settings,createWorld,tick} from '../core.mjs';
import {normalizeDefinition,normalizeActor,defaultWorldLayout,serializeWorldLayout,normalizeWorldLayout,effectiveItemDefinition} from '../world-config.mjs';
import {normalizePossession} from '../possession-config.mjs';
import {fitItemCollision,bindItemCollisions} from '../item-collision.mjs';
import {bindConstraintCollisions,pawnObstacle,blockPawnChassis} from '../constraint-physics.mjs';
import {createMeshCollider,bindWorldCollider} from '../mesh-collision.mjs';
import {exactShape} from '../constraint-exact-collision.mjs';
const pts=[];for(const x of [-1.2,1.2])for(const y of [0,1.8])for(const z of [-1,1])pts.push([x,y,z]);
const exactWall=exactShape([[[0,0,-1],[0,1.8,-1],[0,1.8,1]],[[0,0,-1],[0,1.8,1],[0,0,1]]]);
function setup(proxy='box',fitted=false){
 const c=settings({arena:50,timeTrial:false,autoRespawn:false}),layout=defaultWorldLayout(c);layout.actors=layout.actors.filter(a=>a.type==='spawn').slice(0,1);layout.actors[0].position=[-2.5,0,0];
 const config=normalizePossession({proxy,approach:[-.25,0,0],seat:[0,.7,0],exit:[-3,0,0],facing:12,enterSeconds:.35,exitSeconds:.35,vehicle:{maxSpeed:17},wheels:{'0.1:abcd':'FL'},animations:{enter:'custom_enter'}});
 layout.definitions=[normalizeDefinition({id:'car',kind:'constraint',pickupRange:4,possession:config},c),normalizeDefinition({id:'ball',kind:'light',hitRadius:.2,damage:30,...(fitted?{itemCollision:'box'}:{})},c)];
 layout.actors.push(normalizeActor({id:'vehicle',type:'item',defId:'car',position:[0,0,0]},50),normalizeActor({id:'ball',type:'item',defId:'ball',position:[-8,0,0]},50));c.worldLayout=serializeWorldLayout(layout,c);
 assert.deepEqual(effectiveItemDefinition(normalizeWorldLayout(c.worldLayout,c),layout.actors.at(-2),c).possession,config);
 const w=createWorld({p:{name:'p'},q:{name:'q'}},c,1000,'playing');Object.assign(w.players.p,{x:-2.5,y:0,z:0});Object.assign(w.players.q,{x:7,y:0,z:0});const car=w.items.vehicle,ball=w.items.ball;
 if(proxy!=='legacy')bindConstraintCollisions(w,new Map([['vehicle',{shape:proxy==='exact'?exactWall:fitItemCollision(proxy,pts),yaw:0}]]));
 if(fitted){const ps=[];for(const x of [-.2,.2])for(const y of [0,.4])for(const z of [-.2,.2])ps.push([x,y,z]);bindItemCollisions(w,new Map([['ball',fitItemCollision('box',ps)]]))}
 let now=1000;const input=(conn,extra={})=>({x:0,z:0,pick:0,hit:0,throw:0,jump:0,dash:0,walk:false,conn,...extra});
 function step(a={},b={}){now+=50;tick(w,{p:input('p',a),q:input('q',b)},c,.05,now)}
 return {w,c,car,ball,step}
}
let {w,c,car,ball,step}=setup();step({pick:1});for(let i=0;i<40;i++)step({pick:1});assert.equal(w.players.p.possession?.phase,'active');assert.equal(car.useBy,'p');
const other={x:0,y:0,z:0};assert.ok(blockPawnChassis(w,other,{x:-3,y:0,z:0},c));assert.ok(other.x< -1.2);
step({pick:2});for(let i=0;i<40;i++)step({pick:2});assert.ok(!w.players.p.possession);assert.equal(car.state,'ground');assert.ok(!pawnObstacle(w,w.players.p,c));
({w,c,car,ball,step}=setup());step({pick:1});for(let i=0;i<12;i++)step({pick:1});step({pick:2});assert.ok(!w.players.p.possession);assert.ok(!pawnObstacle(w,w.players.p,c));assert.equal(car.useBy,'');
({w,c,car,ball,step}=setup());bindWorldCollider(w,createMeshCollider([[[-1.8,0,-2],[-1.8,3,-2],[-1.8,3,2]],[[-1.8,0,-2],[-1.8,3,2],[-1.8,0,2]]]),1);step({pick:1});for(let i=0;i<25;i++)step({pick:1});assert.equal(w.players.p.possession?.phase,'approach');assert.ok(w.players.p.x< -1.8);
for(const proxy of ['legacy','box','circle','convex','exact'])for(const fitted of [false,true]){
 ({w,c,car,ball,step}=setup(proxy,fitted));Object.assign(w.players.p,{x:-8,z:5});Object.assign(w.players.q,{x:2,z:0});const hp=w.players.q.hp;
 Object.assign(ball,{state:'flying',owner:'p',x:-3,y:.9,z:0,vx:100,vy:0,vz:0,expires:999999});step();assert.equal(ball.state,'ground');assert.ok(ball.x<0);assert.equal(w.players.q.hp,hp);
 ({w,c,car,ball,step}=setup(proxy,fitted));Object.assign(w.players.p,{x:-8,z:5});Object.assign(ball,{state:'ground',x:-3,y:.6,z:0,vx:18,vy:0,vz:0});for(let i=0;i<8;i++)step();assert.ok(ball.x<0);
}
console.log('Owner-only approach exception, wall remains solid, cancellation, all five proxies block legacy and fitted projectile/ground physics passed');
