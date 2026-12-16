import assert from 'node:assert/strict';
import {isLargeGIS,initialAvatarGate,avatarIsRequired,avatarLoadOrder,MAX_AVATAR_BUILDS,isStreamedAI} from '../openworld-loading-policy.mjs';
const players={local:{x:0,y:850,z:0},human:{x:1000,y:850,z:0},near:{x:80,y:850,z:0,aiSource:'p'},far:{x:1000,y:850,z:0,aiSource:'q'},above:{x:0,y:1100,z:0,aiSource:'r'},ally:{x:1,y:850,z:0,actorType:'ally'},enemy:{x:5,y:850,z:0,actorType:'enemy'}};
for(const large of [false,true]){
 const critical=initialAvatarGate(players,'local',large);
 assert.deepEqual([...critical],['local']);
 assert.deepEqual(avatarLoadOrder(players,'local',critical,large,true),['local']);
 for(const id of ['human','near','far','above','ally','enemy'])assert.equal(avatarIsRequired(id,players[id],critical,large),false);
 const gameplay=avatarLoadOrder(players,'local',critical,large,false);
 assert.deepEqual(gameplay.slice(0,2),['local','human']);
 assert.ok(gameplay.includes('ally')&&gameplay.includes('enemy')&&gameplay.includes('near'));
 assert.equal(gameplay.includes('far'),!large);
 assert.equal(gameplay.includes('above'),!large);
 assert.ok(avatarLoadOrder({...players,far:{...players.far,x:120}},'local',critical,large,false).includes('far'));
}
assert.deepEqual([...initialAvatarGate(players,'absent')],[]);
assert.equal(isStreamedAI(players.ally),true);
assert.equal(isStreamedAI(players.human),false);
assert.equal(isLargeGIS({gisRef:{size:10000}}),true);assert.equal(MAX_AVATAR_BUILDS,3);
console.log('Avatar streaming: all small and large map readiness/order checks passed');
