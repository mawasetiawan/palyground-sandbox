import assert from 'node:assert/strict';
import {footstepStride} from '../footstep-policy.mjs';
const p={hp:100,grounded:true,action:'move',inputX:1,inputZ:0,x:1,z:0,teleportSeq:0},old={x:0,z:0,stepAllowed:true,stride:0,teleportSeq:0};
assert.ok(footstepStride(old,p,1000).emit);
for(const change of [{possession:{phase:'active'}},{possession:{phase:'enter'}},{possession:{phase:'exit'}},{possession:{phase:'approach'}},{grounded:false},{flying:true},{prone:true},{dashUntil:2000},{action:'hit_reaction'},{action:'idle'},{hp:0},{inputX:0}])assert.deepEqual(footstepStride(old,{...p,...change},1000),{allowed:false,stride:0,emit:false});
assert.equal(footstepStride({...old,stepAllowed:false},p,1000).emit,false);assert.equal(footstepStride(old,{...p,teleportSeq:1},1000).emit,false);assert.equal(footstepStride(old,{...p,x:10},1000).emit,false);
console.log('Footstep locomotion gate passed');
