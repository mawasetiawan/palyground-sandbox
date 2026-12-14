import assert from 'node:assert/strict';
import {createTerrainCollider,projectTerrainCapsule,capsuleOverlap} from '../mesh-collision.mjs';
import {findEntryStage} from '../vehicle-entry-policy.mjs';
for(const y of [0,850,2346])for(const slope of [-1,-.6,-.2,0,.2,.6,1])for(const radius of [.24,.38,.75]){const g={size:20,n:3,heights:Array.from({length:9},(_,i)=>Math.round((y+15+(i%3-1)*10*slope)*10))},c=createTerrainCollider(g),p=projectTerrainCapsule(c,0,0,y+15,radius,radius*4);assert.ok(p&&!capsuleOverlap(c,p,radius,radius*4));}
const marker={x:-1,y:850,z:0},center={x:0,y:850,z:0},seat={x:0,y:850.8,z:0};const p=findEntryStage(marker,center,0,3,.38,v=>({...v,y:850}),v=>v.x<-1.45,(a,b)=>b===seat,seat);assert.ok(p?.stage.x<-1.45&&p.via===p.stage);assert.equal(findEntryStage(marker,center,0,3,.38,v=>v,()=>true,()=>false,seat),null);
