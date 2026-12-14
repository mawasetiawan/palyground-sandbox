import assert from 'node:assert/strict';
import {actorWidgetState,actorWidgetVisibility} from '../actor-widget-policy.mjs';
for(const actorType of ['npc','enemy','player']){const p={actorType,aiSource:actorType==='player'?'bot':null,hp:100,damageSeq:0};let s=actorWidgetState(null,p,1,100);
 assert.deepEqual(actorWidgetVisibility(p,s,100,''),{name:false,health:false,chat:false});
 assert.deepEqual(actorWidgetVisibility(p,s,100,'hello'),{name:false,health:false,chat:true});
 p.hp=85;p.damageSeq++;s=actorWidgetState(s,p,1,200);assert(actorWidgetVisibility(p,s,3199,'').health);assert(!actorWidgetVisibility(p,s,3200,'').health);
 p.hp=70;p.damageSeq++;s=actorWidgetState(s,p,1,3000);assert(actorWidgetVisibility(p,s,5999,'').health);
 p.hp=100;s=actorWidgetState(s,p,1,6100);assert(!actorWidgetVisibility(p,s,6100,'').health);
 s=actorWidgetState(s,p,2,6200);assert(!actorWidgetVisibility(p,s,6200,'').health);
}
const human={hp:100};assert.deepEqual(actorWidgetVisibility(human,null,100,'hello'),{name:true,health:true,chat:true});
