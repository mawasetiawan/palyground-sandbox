import assert from 'node:assert/strict';
import {classifyAttackHit,classifyVehicleHit,classifyLandingHit,hitReactionTiming,normalizeHitEvents} from '../hit-event-policy.mjs';
const c={health:200,gravity:9.8};
assert.equal(classifyAttackHit(30,c).amount,30);assert.equal(classifyAttackHit(70,c).slot,'hit_damage');assert.equal(classifyAttackHit(80,c).slot,'hit_crouch');assert.equal(classifyAttackHit(200,c).amount,120);assert.equal(classifyAttackHit(0,c).amount,0);assert.equal(classifyAttackHit(4,c).amount,30);
for(const [speed,slot,percent] of [[0,'hit_damage',15],[10,'hit_crouch',30],[25,'hit_fall',50],[50,'hit_fall',80],[51,'hit_fall',90]]){const e=classifyVehicleHit(speed/3.6,15,c);assert.equal(e.slot,slot);assert.ok(Math.abs(e.percent-percent)<1e-7)}
assert.equal(classifyVehicleHit(5,15,c,true).slot,'hit_fall');assert.equal(classifyVehicleHit(20,0,c).amount,0);assert.equal(classifyLandingHit(4,c),null);assert.equal(classifyLandingHit(Math.sqrt(2*9.8*3),c).amount,100);assert.equal(classifyLandingHit(Math.sqrt(2*9.8*12),c).amount,160);assert.equal(classifyAttackHit(7,{...c,hitEventsEnabled:false}).amount,7);assert.equal(hitReactionTiming({reaction:{profiles:{hit_fall:{ms:800,rate:2}}}},c,'hit_fall').ms,800);assert.equal(normalizeHitEvents({hitVehicleCrouchSpeed:40,hitVehicleFallSpeed:20}).hitVehicleFallSpeed,41);assert.equal(hitReactionTiming({},c,'hit_fall').ms,1200);

// Native host landing / playback integration (run with node after checkout).
import {settings,createWorld,tick,emptyInput} from '../core.mjs';
import {animationPlan} from '../animation-layers.mjs';
const cfg=settings({arena:100,health:100,timeTrial:false,hitFallHeightMin:3,hitFallHeightMax:10});const w=createWorld({p:{name:'p'}},cfg,1000,'playing'),p=w.players.p;w.items={};Object.assign(p,{y:.1,vy:-Math.sqrt(2*cfg.gravity*5),grounded:false});tick(w,{p:emptyInput()},cfg,.05,1050);assert.equal(p.hitEvent,'hit_fall');assert.ok(p.hp<50&&p.hp>20);const hp=p.hp;tick(w,{p:emptyInput()},cfg,.05,1100);assert.equal(p.hp,hp);const clips={RB_slot_hit_fall:{},RB_slot_hit_reaction:{},RB_slot_idle:{}};assert.equal(animationPlan(p,1100,clips,{},{},{}).playbackSlot,'hit_fall');
