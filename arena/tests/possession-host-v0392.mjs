import assert from 'node:assert/strict';
import {settings,createWorld,tick,removeRoomPlayer} from '../core.mjs';
import {normalizeDefinition,normalizeActor,defaultWorldLayout,serializeWorldLayout,normalizeWorldLayout,effectiveItemDefinition} from '../world-config.mjs';
import {encodeWorld,decodeWorld} from '../network-binary.mjs';
function setup(preset='vehicle'){
 const cfg=settings({arena:50,timeTrial:false}),layout=defaultWorldLayout(cfg);layout.actors=layout.actors.filter(a=>a.type==='spawn').slice(0,1);layout.actors[0].position=[-2,0,0];
 layout.definitions=[normalizeDefinition({id:'car',kind:'constraint',pickupRange:3,possession:{preset,approach:[-2,0,0],seat:[0,.7,0],exit:[-2,0,0]}},cfg)];
 layout.actors.push(normalizeActor({id:'vehicle',type:'item',defId:'car',position:[0,0,0],itemOverrides:{possession:{...layout.definitions[0].possession,enterSeconds:.5}}},50));cfg.worldLayout=serializeWorldLayout(layout,cfg);
 const parsed=normalizeWorldLayout(cfg.worldLayout,cfg);assert.equal(effectiveItemDefinition(parsed,parsed.actors.at(-1),cfg).possession.enterSeconds,.5);
 const w=createWorld({p:{name:'p'},q:{name:'q'}},cfg,1000,'playing');Object.assign(w.players.q,{x:-2,z:1.2});let now=1000;
 const input=(conn,extra={})=>({x:0,z:0,pick:0,hit:0,throw:0,jump:0,dash:0,walk:false,conn,...extra});
 function step(a={},b={}){now+=50;tick(w,{...(a===null?{}:{p:input('p',a)}),q:input('q',b)},cfg,.05,now)}
 function mount(){step({pick:1},{pick:1});assert.equal(w.items.vehicle.useBy,'p');assert.ok(!w.players.q.possession);for(let i=0;i<25;i++)step({pick:1},{pick:1});assert.equal(w.players.p.possession.phase,'active')}
 return {w,cfg,step,mount}
}
let {w,cfg,step,mount}=setup();mount();for(let i=0;i<40;i++)step({pick:1,z:1},{pick:1});assert.ok(w.items.vehicle.z>8);assert.equal(w.players.p.z,w.items.vehicle.z);assert.equal(decodeWorld(encodeWorld(w)).items.vehicle.useBy,'p');step({pick:2},{pick:1});for(let i=0;i<25;i++)step({pick:2},{pick:1});assert.ok(!w.players.p.possession);assert.equal(w.items.vehicle.state,'ground');
({w,cfg,step,mount}=setup());mount();step(null);assert.ok(!w.players.p.possession);assert.equal(w.items.vehicle.useBy,'');
({w,cfg,step,mount}=setup());mount();assert.ok(removeRoomPlayer(w,'p',cfg));assert.equal(w.items.vehicle.state,'ground');
({w,cfg,step,mount}=setup());step({pick:1});step({pick:2});assert.ok(!w.players.p.possession);assert.equal(w.items.vehicle.useBy,'');
({w,cfg,step,mount}=setup('mounted'));mount();for(let i=0;i<40;i++)step({pick:1,x:1});assert.ok(w.items.vehicle.x>6);step({pick:1,jump:1});assert.ok(w.items.vehicle.y>0);assert.equal(w.players.p.y,w.items.vehicle.y+.7);
console.log('Host core.tick possession claim, movement, seat, exit, disconnect, leave, cancel, mounted jump and saved overrides passed');
