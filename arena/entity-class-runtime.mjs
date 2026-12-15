import {teamCatalog,teamOptions,applyTeamChoice} from './team-policy.mjs?v=0.4.89';
import {ENTITY_RUNTIME_TYPES,entityContains,teamAreaContains,targetMatches,inventoryFor,collectibleCount,goalEligible,goalWinners,entityKey,addEntityScore} from './entity-class-policy.mjs?v=0.4.61';
const memory=new WeakMap(),human=p=>p&&!p.aiSource&&p.actorType!=='npc'&&p.actorType!=='enemy';
function state(w){let s=memory.get(w);if(!s){s={rows:new Map(),next:0};memory.set(w,s)}return s}
function local(w,row){const m=state(w).rows;if(!m.has(row.id))m.set(row.id,{actors:new Map(),done:new Set()});return m.get(row.id)}
function actorState(s,id){let a=s.actors.get(id);if(!a){a={inside:false,started:null,elapsed:0,next:null,ready:false};s.actors.set(id,a)}return a}
function inside(row,p){return p.hp>0&&!p.possession&&entityContains(row,p)}
export function entityWantsInteract(w,layout,id,p,now,c={}){if(w.phase!=='playing'||!human(p)||p.hp<=0)return false;return (layout?.actors||[]).some(row=>['extraction_area','team_selection_area','collectible'].includes(row.type)&&row.entity.activation==='interact'&&(row.type==='team_selection_area'?p.hp>0&&!p.possession&&teamAreaContains(row,p,c):inside(row,p))&&!(row.type==='collectible'&&w.entityState?.[row.id]?.hidden)&&!(row.type==='extraction_area'&&(!goalEligible(w,id,row.entity)||local(w,row).done.has(id)&&!row.entity.repeatable))&&!(row.type==='team_selection_area'&&!teamOptions(w,row,p).some(t=>!t.disabled)))}
function setGoal(p,row,a,now){const until=a.ready?now:now+Math.max(0,row.entity.duration*1000-a.elapsed);const old=p.goalProgress;if(old?.id!==row.id||old.ready!==a.ready||Math.abs(old.until-until)>250)p.goalProgress={id:row.id,name:row.name,until,ready:a.ready}}
function clearGoal(p,row){if(p.goalProgress?.id===row.id)delete p.goalProgress}
function complete(w,row,ids,now,teleport){const s=row.entity;
 if(s.onSuccess==='teleport'){if(!teleport(ids,s.destination))return false}
 if(s.reward>0)for(const id of ids)addEntityScore(w,id,s.reward);
 w.lastGoal={id:row.id,name:row.name,winners:ids.slice(),action:s.onSuccess,at:now};
 if(s.onSuccess==='finish'){w.roundOutcome={reason:'extraction',goalId:row.id,goalName:row.name,winners:ids.slice(),at:now};w.phase='finished';w.endAt=now}
 return true
}
export function stepEntityClasses(w,layout,c,now,interacts,{damage=()=>false,teleport=()=>false,teamChoices={}}={}){
 if(w.phase!=='playing'||!layout)return;const rows=layout.actors.filter(a=>ENTITY_RUNTIME_TYPES.includes(a.type));w.teams??=teamCatalog(layout);if(!rows.length)return;
 const offered=new Set();for(const row of rows.filter(r=>r.type==='team_selection_area')){const m=local(w,row),s=row.entity;for(const [id,p] of Object.entries(w.players)){if(!human(p))continue;const a=actorState(m,id),inZone=p.hp>0&&!p.possession&&teamAreaContains(row,p,c);if(!inZone){a.started=null;a.selected=false;continue}if(a.selected||offered.has(id))continue;const options=teamOptions(w,row,p);if(!options.length)continue;if(a.started==null&&(s.activation==='overlap'||interacts.has(id)))a.started=now;if(a.started==null||now-a.started<s.duration*1000)continue;offered.add(id);const offer={area:row.id,name:row.name,options};if(JSON.stringify(p.teamOffer)!==JSON.stringify(offer))p.teamOffer=offer;if(applyTeamChoice(w,id,row,teamChoices[id],inZone)){a.selected=true;offered.delete(id)}}}for(const [id,p] of Object.entries(w.players))if(!offered.has(id)&&p.teamOffer)delete p.teamOffer;
 // Collectibles and team assignments resolve first so goal checks see same-tick changes.
 const sorted=rows.slice().sort((a,b)=>Number(a.type==='extraction_area')-Number(b.type==='extraction_area'));
 for(const row of sorted){const s=row.entity,m=local(w,row),ready=new Set();
 if(row.type==='collectible'){
  const key=entityKey(s.collectibleId);if(!key||!entityKey(row.id))continue;
  w.entityState??={};let rs=w.entityState[row.id];
  if(rs?.hidden&&rs.until>0&&now>=rs.until){delete w.entityState[row.id];rs=null}
  if(rs?.hidden)continue;
  for(const [id,p] of Object.entries(w.players)){if(!human(p)||!inside(row,p)||s.activation==='interact'&&!interacts.has(id))continue;const inv=inventoryFor(w,id,s.ownership),before=Number(inv[key]||0);if(before>=s.maxStack)continue;inv[key]=Math.min(s.maxStack,before+Math.max(1,Math.round(s.amount)));w.entityState[row.id]={hidden:true,until:s.respawn?now+s.respawnDelay*1000:0};break}
  continue
 }
 for(const [id,p] of Object.entries(w.players)){const a=actorState(m,id),inZone=inside(row,p),entered=inZone&&!a.inside,dt=a.last==null?0:Math.max(0,Math.min(250,now-a.last));a.last=now;a.inside=inZone;
 if(row.type==='regen_area'||row.type==='damage_area'){
  if(!inZone||!targetMatches(s,p)){a.next=null;continue}
  if(a.next==null)a.next=now+(row.type==='regen_area'?s.delay*1000:s.onEnter?0:s.interval*1000);
  if(now<a.next)continue;a.next=now+s.interval*1000;const max=c.health||100,amount=s.amountMode==='percent'?max*s.amount/100:s.amountMode==='instant'?p.hp:s.amount;
  if(row.type==='regen_area')p.hp=Math.min(max,p.hp+amount);else if(amount>0)damage(id,amount,s.reaction);continue
 }
 if(!human(p))continue;
 if(row.type==='team_selection_area')continue;
 if(!goalEligible(w,id,s)||m.done.has(id)&&!s.repeatable){a.started=null;a.elapsed=0;a.ready=false;clearGoal(p,row);continue}
 if(!inZone){if(s.cancelOnExit){a.started=null;a.elapsed=0;a.ready=false;clearGoal(p,row)}else{a.started=null;clearGoal(p,row)}continue}
 if(a.started==null&&(s.activation==='overlap'||interacts.has(id)))a.started=now;
 if(a.started!=null&&!a.ready){if(!entered)a.elapsed+=dt;a.ready=a.elapsed>=s.duration*1000}
 if(a.ready)ready.add(id);if(a.started!=null||a.ready)setGoal(p,row,a,now)
 }
 for(const id of [...m.actors.keys()])if(!w.players[id]){m.actors.delete(id);m.done.delete(id)}
 if(row.type!=='extraction_area')continue;
 for(const id of ready){if(m.done.has(id)&&!s.repeatable)continue;const ids=goalWinners(w,id,s,ready);if(!ids.length)continue;if(!complete(w,row,ids,now,teleport))continue;
 for(const k of ids){const a=actorState(m,k);m.done.add(k);a.started=null;a.elapsed=0;a.ready=false;clearGoal(w.players[k],row);ready.delete(k)}
 if(w.phase==='finished')return
 }
 }
}
