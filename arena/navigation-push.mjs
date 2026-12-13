import {queueNavigationPush} from './vehicle-pawn-hit.mjs?v=0.4.11';
const memory=new WeakMap(),clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),navStates=new Set(['roam','patrol','interact','follow_route','follow_road','seek_interact','seek_consume','seek_vehicle','seek_item','vehicle_approach']);
export function navigationEligible(p,profile,now){return !!profile&&profile.pushEnabled!==false&&p.hp>0&&(!p.possession||p.possession.phase==='approach')&&!p.held&&p.grounded&&!p.prone&&!p.flying&&!(p.dashUntil>now)&&!p.retaliationTarget&&['idle','move'].includes(p.action)&&navStates.has(p.aiState)}
export function navigationBlocker(w,id,p,c){
 const fx=Math.sin(p.angle||0),fz=Math.cos(p.angle||0),reach=c.playerRadius*2+.25;let best=null;
 for(const [key,a] of Object.entries(w.players||{})){if(key===id||a.hp<=0||a.possession||a.flying||Math.abs((a.y||0)-(p.y||0))>c.playerHeight*.65)continue;const dx=a.x-p.x,dz=a.z-p.z,d=Math.hypot(dx,dz),forward=dx*fx+dz*fz,side=Math.abs(dx*fz-dz*fx);if(d<=reach&&forward>.04&&forward>=d*.55&&side<=c.playerRadius*1.5&&(!best||d<best.d))best={key,d}}
return best}
export function stepNavigationPush(w,id,p,profile,c,now,dt){if(!navigationEligible(p,profile,now)){memory.delete(p);return false}
 const intent=Math.hypot(p.inputX||0,p.inputZ||0);if(intent<.1){memory.delete(p);return false}
 const prior=memory.get(p),state=prior||{x:p.x,z:p.z,target:null,since:now,next:0},progress=Math.hypot(p.x-state.x,p.z-state.z);state.x=p.x;state.z=p.z;memory.set(p,state);
 const best=navigationBlocker(w,id,p,c);
 const speed=(p.walking?c.walkSpeed:c.moveSpeed)||2.6,stalled=progress<speed*intent*Math.max(.001,dt)*.85;
 if(!best||!prior||!stalled){state.target=null;state.since=now;return false}if(state.target!==best.key){state.target=best.key;state.since=now;return false}
 if(now-state.since<clamp(profile.pushWait??1.5,.3,8)*1000||now<state.next)return false;
 if(!queueNavigationPush(w,best.key,id,p.angle||0,clamp(profile.pushForce??3,0,8)))return false;state.next=now+clamp(profile.pushCooldown??2,.5,10)*1000;state.since=now;return true
}
