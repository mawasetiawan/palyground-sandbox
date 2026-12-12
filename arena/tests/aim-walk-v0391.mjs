import assert from 'node:assert/strict';
import {aimWalkActive,effectiveWalk,localWalkVector,directionWeights,WALK_DIRECTIONS,directionalWalkRows} from '../aim-walk.mjs';
import {locomotionTargets} from '../locomotion-template.mjs';
import {createTransitionController} from '../animation-transition-rules.mjs';
import {createMatrixGate} from '../locomotion-transition-matrix.mjs';
import {encodeWorld,decodeWorld} from '../network-binary.mjs';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6),pawn={hp:100,held:'item',actorType:'player'},input={walk:false,charging:true};
assert.ok(aimWalkActive(pawn,input));assert.ok(effectiveWalk(input,true));assert.equal(input.walk,false);assert.equal(effectiveWalk(input,false),false);assert.equal(effectiveWalk({walk:true},false),true);
assert.ok(!aimWalkActive({...pawn,held:''},input));assert.ok(!aimWalkActive({...pawn,aiSource:'npc'},input));assert.ok(!aimWalkActive(pawn,input,false));assert.ok(!aimWalkActive({...pawn,action:'hit',actionUntil:100},input,true,1));
// Anatomical right = local -X. Test each direction after rotating into world axes.
for(const yaw of [0,Math.PI/4,Math.PI/2,Math.PI,-Math.PI/2,1.234])for(const d of WALK_DIRECTIONS){const r=d.angle*Math.PI/180,lx=-Math.sin(r),lz=Math.cos(r),a=localWalkVector(lx*Math.cos(yaw)+lz*Math.sin(yaw),-lx*Math.sin(yaw)+lz*Math.cos(yaw),yaw);near(((a.angle-d.angle+540)%360)-180,0);near(a.horizontal,lx);near(a.vertical,lz);assert.equal(directionWeights(a.angle)[0].id,d.id)}
near(localWalkVector(-1,0,0).angle,90);near(localWalkVector(1,0,0).angle,-90);near(localWalkVector(0,0,2).angle,0);near(localWalkVector(-.5,0,0).magnitude,.5);
near(localWalkVector(1,0,Math.PI/2).vertical,1);near(localWalkVector(0,-1,Math.PI/2).horizontal,1);near(directionWeights(22.5)[0].weight,.5);near(directionWeights(-22.5)[1].weight,.5);
const clips=Object.fromEntries(['idle','walk','run',...WALK_DIRECTIONS.map(d=>d.id)].map(s=>['RB_slot_'+s,{}])),c={walkSpeed:2,moveSpeed:6},opts={c,clips,map:{},auto:{},playback:{},layers:{},walkLocked:true};
let rows=locomotionTargets({...opts,speed:1,direction:22.5});near(rows.find(r=>r.slot==='idle').weight,.5);near(rows.find(r=>r.name==='RB_slot_walk_0').weight,.25);near(rows.find(r=>r.name==='RB_slot_walk_45').weight,.25);
rows=locomotionTargets({...opts,speed:6,direction:90});assert.equal(rows.length,1);assert.equal(rows[0].name,'RB_slot_walk_90');assert.equal(rows[0].slot,'walk');
for(const yaw of [0,Math.PI/2,Math.PI,-Math.PI/2])for(const d of WALK_DIRECTIONS){const r=d.angle*Math.PI/180,lx=-Math.sin(r),lz=Math.cos(r),a=localWalkVector(lx*Math.cos(yaw)+lz*Math.sin(yaw),-lx*Math.sin(yaw)+lz*Math.cos(yaw),yaw),targets=locomotionTargets({...opts,speed:2,direction:a.angle});assert.equal(targets.length,1);assert.equal(targets[0].name,'RB_slot_'+d.id);near(targets[0].weight,1)}
for(const sign of [-1,1]){const r=sign*67.5*Math.PI/180,a=localWalkVector(-Math.sin(r),Math.cos(r)),targets=locomotionTargets({...opts,speed:2,direction:a.angle});assert.deepEqual(targets.map(t=>t.name).sort(),sign>0?['RB_slot_walk_45','RB_slot_walk_90']:['RB_slot_walk_n45','RB_slot_walk_n90']);for(const t of targets)near(t.weight,.5)}
const partial={RB_slot_walk_0:{},RB_slot_walk:{}};rows=directionalWalkRows(45,partial,'RB_slot_walk',()=>({rate:1}));assert.equal(rows[0].name,'RB_slot_walk');
rows=directionalWalkRows(90,{RB_slot_walk_0:{}},null,()=>({rate:1}));assert.equal(rows[0].name,'RB_slot_walk_0');
const ctrl=createTransitionController(),context={state:'walk',continuousGait:true,rule:{blendIn:.28,blendOut:.28}};ctrl.update([{key:'0',weight:1}],.016,context);let w=ctrl.update([{key:'45',weight:1}],.016,context);assert.equal(ctrl.diagnostics(),null);assert.ok(w.get('0')>0&&w.get('45')>0);near([...w.values()].reduce((a,b)=>a+b,0),1);
const gate=createMatrixGate(),gaitRows=locomotionTargets({...opts,speed:.2,direction:90});assert.equal(gate.update(gaitRows,{state:'walk',walkLock:true,config:{},matrixEnv:{grounded:true,speed:.2}},null).state,'walk');
const encoded=decodeWorld(encodeWorld({players:{p:{aiming:true,walking:true}},items:{}}));assert.equal(encoded.players.p.aiming,true);
console.log('Aim gait restoration, 8-way axes/weights, fallbacks, continuous crossfade, matrix and RB1 extra field passed');
