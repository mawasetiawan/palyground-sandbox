import assert from 'node:assert/strict';
import {canonicalActorEntries,actorSlotMulti,distinctActorAssets} from '../actor-equipment-policy.mjs';
import {actorAvatar} from '../actor-ai.mjs';
const pony={id:'pony',slot:'hair',url:'assets/library/model/avatar.hair/pony.glb'},twin={id:'twin',slot:'hair',url:'assets/library/model/avatar.hair/twin.glb'},hat={id:'hat',slot:'headwear',url:'assets/library/model/avatar.headwear/hat.glb'},ear={id:'ear',slot:'earwear',url:'assets/library/model/avatar.earwear/ear.glb'};
const stale=[{...pony,slot:'accessory_head'},twin,{...twin,id:'old-twin',slot:'top'},hat,ear],repo=[pony,twin,hat,ear],rows=canonicalActorEntries(stale,repo,x=>x,e=>e.slot);
assert.equal(rows[0].slot,'hair');assert.equal(rows[2].slot,'hair');assert.equal(rows[2].id,'old-twin');assert.equal(distinctActorAssets(rows.filter(e=>e.slot==='hair')).length,2);
assert.equal(actorSlotMulti('hair',['hair','earwear']),false);assert.equal(actorSlotMulti('earwear',['hair','earwear']),true);
for(const role of ['npc','enemy'])for(let seed=0;seed<1000;seed++){const parts=JSON.parse(actorAvatar({visualMode:'random',role,parts:{}},rows,seed).parts);assert.ok(!Array.isArray(parts.hair));assert.ok(!parts.accessory_head&&!parts.top);assert.ok(!parts.hair_side);assert.ok(!parts.hair||['pony','twin','old-twin'].includes(parts.hair))}
const custom=JSON.parse(actorAvatar({visualMode:'custom',role:'npc',parts:{hair:'twin',accessory_head:'pony',hair_side:'both'}},rows,2).parts);
assert.equal(custom.hair,'twin');assert.equal(custom.hair_side,undefined);assert.equal(custom.accessory_head,undefined);
console.log('Actor catalog remapping, path deduplication, hair single slot, 2000 seeded NPC/enemy selections passed');
