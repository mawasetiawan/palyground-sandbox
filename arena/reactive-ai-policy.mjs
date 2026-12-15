import {vehicleEntryFeedback} from './vehicle-entry-feedback.mjs?v=0.4.76-r2';
// Host-only reactive AI; one decision per encounter/event, never per rendered frame.
export const REACTIVE_AI_FIELDS=[
 ['behaviorLODRadius','Reactive behavior LOD radius (m)',35,5,140,1],
 ['vehicleFleeChance','Run from vehicle damage probability',.75,0,1,.05],
 ['vehicleFleeSeconds','Run from damage duration (s)',4,1,15,.5],
 ['annoyanceHits','Annoyance hit threshold',2,1,10,1],
 ['annoyanceSeconds','Annoyance blocking time (s)',2.5,.5,10,.5],
 ['meleeRetaliateChance','Melee retaliation probability',.65,0,1,.05],
 ['recruitChance','Recruit help probability',.5,0,1,.05],
 ['recruitRadius','Recruit radius (m)',8,1,25,.5],
 ['recruitAcceptChance','Helper acceptance probability',.65,0,1,.05],
 ['recruitLimit','Maximum helpers',3,0,8,1],
 ['vehicleDetectRadius','Vehicle detection radius (m)',12,2,30,.5],
 ['vehicleDodgeChance','Incoming vehicle dodge probability',.8,0,1,.05],
 ['vehicleJumpChance','Jump while dodging probability',.35,0,1,.05],
 ['mumbleChance','Mumble probability',.45,0,1,.05],
 ['mumbleInterval','Mumble interval (s)',12,3,60,1],
 ['mumbleDuration','Mumble bubble duration (s)',3,1,8,.5]
];
export const DEFAULT_MUMBLES=Object.freeze([
 'Hmm, hari ini sibuk juga.','Jam berapa sekarang?','Kopi dulu kali ya.','Aduh, lupa bawa bekal.','Pengen pulang cepat.','Cuacanya enak hari ini.','Makan apa nanti?','Jalan-jalan sebentar ah.','Kok rame banget ya?','Hari ini santai aja.',
 'Tadi aku mau ngapain ya?','Kayaknya aku salah jalan.','Semoga nggak hujan.','Panas juga di sini.','Dingin amat.','Bentar, mikir dulu.','Hmmm...','Capek juga jalan terus.','Cari tempat duduk ah.','Udah waktunya istirahat?',
 'Kerjaan belum selesai nih.','Besok libur nggak ya?','Wah, bagus tempatnya.','Kapan gajian?','Aku butuh cemilan.','Lapar...','Haus banget.','Duh, macet lagi.','Awas mobil lewat.','Pelan-pelan aja.',
 'Hmm, menarik.','Ada apa di sebelah sana?','Mau ke mana ya?','Aku lewat sini aja.','Jangan sampai telat.','Semangat, semangat.','Hari yang panjang.','Ah, sudahlah.','Kok sepi?','Wah, banyak orang.',
 'Mending jalan kaki.','Aku pengen es teh.','Nanti beli gorengan ah.','Banyak banget yang dipikirin.','Santai dulu.','Semoga hari ini lancar.','Waktunya cari angin.','Hmm, suara apa itu?','Oke, lanjut jalan.','Satu langkah lagi.'
]);
export function normalizeMumbles(raw){return Array.isArray(raw)?raw.filter(x=>typeof x==='string').map(x=>x.trim().slice(0,120)).filter(Boolean).slice(0,150):undefined}
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),memory=new WeakMap(),cache=new WeakMap();
export const isHuman=p=>!!p&&p.hp>0&&!p.aiSource&&p.actorType!=='npc'&&p.actorType!=='enemy';
export function normalizeReactiveAI(raw={}){return Object.fromEntries(REACTIVE_AI_FIELDS.map(([k,,d,lo,hi,step])=>{const v=typeof raw[k]==='number'&&Number.isFinite(raw[k])?clamp(raw[k],lo,hi):d;return [k,step===1?Math.round(v):v]}))}
export function behaviorLOD(p,humans,profile,wasNear=false){return humans.some(q=>dist(p,q)<=(profile.behaviorLODRadius??35)+(wasNear?5:0))}
function state(p){let s=memory.get(p);if(!s){s={near:false,anger:new Map(),threats:new Map(),nextScan:0};memory.set(p,s)}return s}
export function clearReactiveAI(p){memory.delete(p);delete p.aiBubble}
export function reactiveMeleeTarget(p,now){const s=memory.get(p);return s?.near&&s.attackUntil>now?s.attackTarget:null}
function frame(w){let f=cache.get(w);if(!f||f.tick!==w.tick){f={tick:w.tick,humans:Object.entries(w.players||{}).filter(([,p])=>isHuman(p)),cars:null};cache.set(w,f)}return f}
export function reactiveLOD(w,p,profile){if(!profile)return false;const s=state(p),near=behaviorLOD(p,frame(w).humans.map(([,q])=>q),profile,s.near);if(!near&&s.near){const bubble=p.aiBubble;clearReactiveAI(p);if(bubble?.[2]>1)p.aiBubble=bubble;return false}s.near=near;return near}
function vehicles(w,resolve){const f=frame(w);if(!f.cars){f.cars=[];for(const [id,o] of Object.entries(w.items||{})){if(o.kind!=='constraint'||!['ground','possessed','reserved'].includes(o.state)||Math.hypot(o.vx||0,o.vz||0)<1)continue;const car=resolve(id,o);if(car)f.cars.push(car)}}return f.cars}
function randomFor(salt){let h=2166136261;for(const ch of String(salt))h=Math.imul(h^ch.charCodeAt(0),16777619);h^=h>>>16;h=Math.imul(h,0x7feb352d);h^=h>>>15;return (h>>>0)/4294967296}
const roll=(chance,salt)=>chance>=1||chance>0&&randomFor(salt)<chance;
const salt=(w,id,event,now)=>(w.epoch||0)+'|'+id+'|'+event+'|'+now;
export function sayAIBubble(p,text,now,ms=2500,priority=2){if(!p?.aiSource||p.hp<=0||!text||p.aiBubble?.[1]>now&&p.aiBubble[2]>priority)return false;p.aiBubble=[text,now+ms,priority];return true}
export function aiBubbleText(p,now){return p?.hp>0&&p.aiBubble?.[1]>now?p.aiBubble[0]:''}
export function stepMumble(w,id,p,profile,now){const s=state(p);if(!s.near||p.hp<=0||p.possession||p.action==='hit_reaction'&&now<p.actionUntil||!['roam','patrol','follow_road','follow_route','idle','interact'].includes(p.aiState))return false;
 const interval=(profile.mumbleInterval??12)*1000;if(s.nextMumble==null){s.nextMumble=now+interval*(.5+randomFor(salt(w,id,'initial',now)));return false}if(now<s.nextMumble)return false;
 s.nextMumble=now+interval*(.75+.5*randomFor(salt(w,id,'interval',now)));const lines=profile.mumbleTexts??DEFAULT_MUMBLES;if(!lines.length||aiBubbleText(p,now)||!roll(profile.mumbleChance??.45,salt(w,id,'mumble',now)))return false;
 let i=Math.floor(randomFor(salt(w,id,'text',now))*lines.length);if(lines.length>1&&i===s.lastMumble)i=(i+1)%lines.length;s.lastMumble=i;return sayAIBubble(p,lines[i],now,(profile.mumbleDuration??3)*1000,1)}
function setAttack(s,target,now,profile){s.attackTarget=target;s.attackUntil=now+(profile.retaliationTimeout??12)*1000;s.fleeUntil=0}
function recruit(w,id,p,target,now,profile,profileFor){
 if(!roll(profile.recruitChance??.5,salt(w,id,'recruit',now)))return 0;
 let n=0;const rows=Object.entries(w.players||{}).filter(([k,q])=>k!==id&&q.aiSource&&q.hp>0&&!q.possession&&!q.held&&dist(p,q)<=(profile.recruitRadius??8)&&Math.abs((p.y||0)-(q.y||0))<1.5).sort((a,b)=>dist(p,a[1])-dist(p,b[1])||a[0].localeCompare(b[0]));
 for(const [k,q] of rows){if(n>=(profile.recruitLimit??3))break;const qp=profileFor(q);if(!qp||qp.role==='ally'||!reactiveLOD(w,q,qp))continue;const t=state(q);if(t.attackUntil>now||t.fleeUntil>now||!roll(qp.recruitAcceptChance??.65,salt(w,k,'help:'+id,now)))continue;setAttack(t,target,now,qp);n++}if(n)vehicleEntryFeedback(p,'recruit',now);return n
}
function annoy(w,id,p,attacker,now,profile,profileFor,kind){
 const q=w.players?.[attacker];if(!isHuman(q)||p.teamId&&p.teamId===q.teamId&&w.teams?.[p.teamId]?.friendlyFire!==true||!reactiveLOD(w,p,profile))return false;const s=state(p);
 if(s.attackTarget===attacker&&s.attackUntil>now)return true;
 let a=s.anger.get(attacker);if(!a||now-a.last>10000)a={hits:0,last:now,decided:false};a.last=now;if(kind==='hit')a.hits++;s.anger.set(attacker,a);
 if(kind==='hit'&&a.hits<(profile.annoyanceHits??2)||a.decided)return false;
 a.decided=true;if(!roll(profile.meleeRetaliateChance??.65,salt(w,id,'annoy:'+attacker,now)))return false;
 setAttack(s,attacker,now,profile);recruit(w,id,p,attacker,now,profile,profileFor);return true
}
export function noteReactiveDamage(w,id,p,attacker,now,profile,profileFor){return !!profile&&annoy(w,id,p,attacker,now,profile,profileFor,'hit')}
export function noteVehicleDamage(w,id,p,h,now,profile){if(!profile||!p.aiSource||p.hp<=0||!reactiveLOD(w,p,profile)||!roll(profile.vehicleFleeChance??.75,salt(w,id,'vehicle:'+String(h.driver),now)))return false;
 const s=state(p);s.fleeUntil=now+(profile.vehicleFleeSeconds??4)*1000+Math.max(h.s?.duration||0,1.2)*1000;s.fleeX=h.x||0;s.fleeZ=h.z||0;s.attackUntil=0;s.attackTarget=null;return true}
export function incomingVehicle(p,car,radius,range,horizon=1.5){
 const dx=p.x-car.x,dz=p.z-car.z,speed=Math.hypot(car.vx,car.vz);if(speed<1||Math.hypot(dx,dz)>range||Math.abs((p.y||0)-(car.y||0))>(car.height||2))return null;
 const cs=Math.cos(car.angle||0),sn=Math.sin(car.angle||0),x=dx*cs-dz*sn,z=dx*sn+dz*cs,vx=car.vx*cs-car.vz*sn,vz=car.vx*sn+car.vz*cs;
 if(dx*car.vx+dz*car.vz<=0)return null;
 let enter=0,exit=horizon;for(const [pos,v,extent] of [[x,vx,car.halfWidth+radius],[z,vz,car.halfLength+radius]]){if(Math.abs(v)<1e-6){if(Math.abs(pos)>extent)return null;continue}const a=(pos-extent)/v,b=(pos+extent)/v;enter=Math.max(enter,Math.min(a,b));exit=Math.min(exit,Math.max(a,b));if(enter>exit)return null}
 return {time:enter,x:car.vz/speed,z:-car.vx/speed}
}
function safeDirection(p,x,z,probe){const n=Math.hypot(x,z);if(n<1e-5)return [0,0];x/=n;z/=n;let best=[0,0],score=.05;for(const a of [0,.6,-.6,1.2,-1.2]){const vx=x*Math.cos(a)-z*Math.sin(a),vz=x*Math.sin(a)+z*Math.cos(a),free=probe?probe(p,vx,vz):1,quality=free*(.7+.3*Math.cos(a));if(quality>score){score=quality;best=[vx,vz]}}return best}
export function reactiveInput(w,id,p,c,profile,base,now,probe,resolveCar,profileFor,canTarget=()=>true){
 const s=state(p);if(!s.near||p.possession||p.hp<=0||p.prone||p.flying||p.action==='hit_reaction'&&now<p.actionUntil)return null;
 if(now>=s.nextScan){s.nextScan=now+200;
  for(const [k,a] of s.anger)if(now-a.last>10000)s.anger.delete(k);
  const fx=Math.sin(p.angle||0),fz=Math.cos(p.angle||0),blocker=frame(w).humans.find(([,q])=>{const dx=q.x-p.x,dz=q.z-p.z,d=Math.hypot(dx,dz);return !q.possession&&Math.abs((p.y||0)-(q.y||0))<1&&d<=(c.playerRadius||.38)*2+.4&&dx*fx+dz*fz>d*.5&&Math.hypot(p.inputX||0,p.inputZ||0)>.1});
  if(blocker){if(s.blocker!==blocker[0]){s.blocker=blocker[0];s.blockAt=now;s.blockDecided=false}else if(!s.blockDecided&&now-s.blockAt>=(profile.annoyanceSeconds??2.5)*1000){s.blockDecided=true;annoy(w,id,p,blocker[0],now,profile,profileFor,'block')}}else{s.blocker=null;s.blockDecided=false}
  let threat=null;const seen=new Set();for(const car of vehicles(w,resolveCar)){if(car.driver===id)continue;const h=incomingVehicle(p,car,c.playerRadius||.38,profile.vehicleDetectRadius??12);if(!h)continue;seen.add(car.id);if(!s.threats.has(car.id)){const ok=roll(profile.vehicleDodgeChance??.8,salt(w,id,'dodge:'+car.id,now));s.threats.set(car.id,ok?{jump:roll(profile.vehicleJumpChance??.35,salt(w,id,'jump:'+car.id,now)),used:false}:null)}const choice=s.threats.get(car.id);if(choice&&!choice.used&&(!threat||h.time<threat.time))threat={...h,choice,car}}
  for(const k of s.threats.keys())if(!seen.has(k))s.threats.delete(k);
  if(threat&&p.grounded){const {choice,car}=threat;choice.used=true;const dirs=[[threat.x,threat.z],[-threat.x,-threat.z]],score=([x,z])=>(probe?probe(p,x,z):1)+((p.x-car.x)*x+(p.z-car.z)*z)*.02;dirs.sort((a,b)=>score(b)-score(a));s.dodgeX=dirs[0][0];s.dodgeZ=dirs[0][1];s.dodgeUntil=now+900;s.jumpPending=choice.jump;vehicleEntryFeedback(p,'dodge',now)}
 }
 if(s.dodgeUntil>now){const [x,z]=safeDirection(p,s.dodgeX,s.dodgeZ,probe);const jump=s.jumpPending&&p.grounded;s.jumpPending=false;p.aiState=jump?'vehicle_jump':'vehicle_dodge';return {...base,x,z,walk:false,jump:(p.jump||0)+(jump?1:0)}}
 if(s.fleeUntil>now){const [x,z]=safeDirection(p,s.fleeX,s.fleeZ,probe);p.aiState='run_from_vehicle';vehicleEntryFeedback(p,'flee',now);return {...base,x,z,walk:false}}
 if(profile.role==='enemy'){s.attackTarget=null;s.attackUntil=0;return null}const target=reactiveMeleeTarget(p,now),q=target&&w.players?.[target];if(target&&(!isHuman(q)||p.teamId&&p.teamId===q.teamId&&w.teams?.[p.teamId]?.friendlyFire!==true||!canTarget(q)||dist(p,q)>(profile.retaliationRadius??8)*1.5||Math.abs((p.y||0)-(q.y||0))>(c.playerHeight||1.65)*.75)){s.attackUntil=0;s.attackTarget=null;return null}
 if(q){const d=dist(p,q),reach=(c.meleeRadius||1.5)+(c.playerRadius||.38),ready=now>=(p.cooldown||0),[x,z]=d>reach*.85?safeDirection(p,q.x-p.x,q.z-p.z,probe):[0,0];p.aiState=d<=reach?'retaliate_melee':'retaliate_chase';return {...base,x,z,walk:false,aim:Math.atan2(q.x-p.x,q.z-p.z),hit:(p.hit||0)+(d<=reach&&ready&&!p.held?1:0)}}
 return null
}
