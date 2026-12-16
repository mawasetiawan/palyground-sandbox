import assert from 'node:assert/strict';
import {createPeerState} from '../network-peer-state.mjs';
import {applyWorldPatch} from '../network-fast-wire.mjs';
let n=0;const s=createPeerState({uid:()=>String(++n),clock:()=>1000}),h=s.open(true),g=s.open();
const rpc=(u,q)=>s.rpc(u.token,q),set=(u,path,value)=>rpc(u,{op:'set',path,value}),get=(u,path)=>rpc(u,{op:'get',path}).value;
// PeerJS BinaryPack expects ordinary object constructors, including nested values.
function packable(v){if(v===null||typeof v!=='object')return v!==undefined;if(Array.isArray(v))return v.every(packable);return v.constructor===Object&&Object.values(v).every(packable)}
set(h,'profiles/'+h.uid,{name:'Host'});set(g,'profiles/'+g.uid,{name:'Guest'});
set(h,'lobbies/r',{host:h.uid,protocol:'0.5.1',phase:'waiting',members:{[h.uid]:{name:'Host'}}});
assert.ok(get(g,'lobbies').r.phase==='waiting'); // no presence needed to discover host
set(g,'seats/'+g.uid,{room:'r',conn:'c',at:{'.sv':'timestamp'}});
set(g,'requests/r/'+g.uid,{kind:'join',protocol:'0.5.1',name:'Guest',at:{'.sv':'timestamp'}});
assert.equal(get(h,'requests/r/'+g.uid).at,1000);
const before=get(h,'lobbies/r');assert.ok(rpc(h,{op:'cas',path:'lobbies/r',expected:before,value:{...before,members:{...before.members,[g.uid]:{name:'Guest',ready:false}}}}).committed);
assert.ok(get(g,'lobbies/r').members[g.uid]);
set(h,'matches/r/world',{epoch:1,phase:'waiting',mapId:'lobby',wire:'rb1',players:{[h.uid]:{m:'old'},[g.uid]:{m:'join'}},items:{},layout:'x'.repeat(2000),tick:1});
const poll=hash=>rpc(g,{op:'poll',subs:[{id:1,path:'matches/r/world',hash,delta:true}]});
const full=poll(null);assert.ok(packable(full));
rpc(h,{op:'update',path:'matches/r/world',value:{tick:2,['players/'+g.uid+'/m']:'move'}});
const next=poll(full.changes[0].hash);assert.ok(packable(next));assert.equal(applyWorldPatch(full.changes[0].value,next.changes[0].patch).players[g.uid].m,'move');
for(let i=0;i<40;i++)assert.ok(rpc(g,{op:'onDisconnect',path:'presence/'+g.uid+'/c'}).ok);
assert.throws(()=>set(g,'profiles/'+g.uid+'/__proto__',{}));
assert.throws(()=>set(g,'matches/r/world/tick',99));
console.log('Private join + full snapshot BinaryPack shape + delta + repeated cleanup passed');
