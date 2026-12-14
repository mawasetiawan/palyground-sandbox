import assert from 'node:assert/strict';
import {queueVehiclePawnHit,drainVehiclePawnHits,vehicleKnockback,queueNavigationPush} from '../vehicle-pawn-hit.mjs';
for(const actorType of ['player','npc','enemy'])for(const phase of ['approach','enter']){
 const p={hp:100,actorType,action:'move',possession:{itemId:'car',phase},entryGuide:[1]},w={phase:'playing',players:{p}},hit={id:'p'};
 assert.equal(queueVehiclePawnHit(w,hit,'driver',{damage:15},.5,0,.05),true);
 let canceled=0;assert.equal(drainVehiclePawnHits(w,1000,(p,h)=>{assert.equal(p.possession,undefined);p.hp-=h.s.damage},{cancelEntry:p=>{canceled++;delete p.possession;delete p.entryGuide}}),1);
 assert.equal(canceled,1);assert.equal(p.hp,85);assert.equal(p.entryGuide,undefined);assert.equal(p.action,'hit_reaction');assert(vehicleKnockback(p,1050,.05).active);
}
for(const phase of ['active','exit']){const p={hp:100,possession:{itemId:'car',phase}},w={phase:'playing',players:{p}};assert.equal(queueVehiclePawnHit(w,{id:'p'},'driver',{},.5,0,.05),false)}
{const p={hp:100,possession:{itemId:'car',phase:'approach'}},w={phase:'playing',players:{p}};assert.equal(queueVehiclePawnHit(w,{id:'p'},'p',{},.5,0,.05),false);assert.equal(queueNavigationPush(w,'p','other',0,2),false);assert.equal(queueVehiclePawnHit(w,{id:'p'},'other',{enabled:false},.5,0,.05),false);}
{const p={hp:100,possession:{itemId:'car',phase:'approach'}},w={phase:'playing',players:{p}};assert(queueVehiclePawnHit(w,{id:'p'},'driver',{},.5,0,.05));p.possession.phase='active';assert.equal(drainVehiclePawnHits(w,1000,()=>{},{cancelEntry:p=>{delete p.possession}}),1);assert.equal(p.possession,undefined);}
{const p={hp:100,possession:{itemId:'car',phase:'approach'}},w={phase:'playing',players:{p}};assert(queueVehiclePawnHit(w,{id:'p'},'driver',{},.5,0,.05));p.possession={itemId:'different',phase:'active'};assert.equal(drainVehiclePawnHits(w,1000,()=>{},{cancelEntry:()=>{throw Error('unrelated occupant')}}),0);}
