// Four independent door/seat pairs, one exclusive driver. +Z forward, +X driver's left.
export const ENTRY_DOORS=['FL','FR','RL','RR'];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),num=(v,d,a,b)=>Number.isFinite(v)?clamp(v,a,b):d,vec=(v,d)=>d.map((x,i)=>num(v?.[i],x,-20,20));
export function groundEntryPoint(v,fallback=[0,0,0]){const a=vec(v,fallback);a[1]=0;return a}
export function normalizeEntryDoors(d={}){const a=d.approach||[-1.4,0,0],seat=d.seat||[0,.65,0],legacy=(a[2]<-.1?'R':'F')+(a[0]<0?'R':'L'),x=Math.max(.5,Math.abs(a[0]),(d.radius||.85)+.25),z=Math.max(.3,(d.vehicle?.wheelbase||2.4)*.25),raw=d.entryDoors;
const enabled=ENTRY_DOORS.filter(id=>raw?raw[id]?.enabled===true:id===legacy),driver=enabled.find(id=>raw?.[id]?.role==='driver')||(enabled.includes(legacy)?legacy:enabled[0]);
return Object.fromEntries(ENTRY_DOORS.map(id=>{const r=raw?.[id],fallback=id===legacy?a:[id.endsWith('L')?x:-x,a[1],id.startsWith('F')?z:-z];return [id,{role:id===driver?'driver':'passenger',enabled:raw?r?.enabled===true:id===legacy,approach:groundEntryPoint(r?.approach,fallback),seat:vec(r?.seat,seat),seatFacing:num(r?.seatFacing,d.facing||0,-180,180),facing:num(r?.facing,d.facing||0,-180,180),enterSeconds:num(r?.enterSeconds,d.enterSeconds||.65,.1,5)}]}))}
export function activeEntryDoors(d){return Object.entries(normalizeEntryDoors(d)).filter(([,door])=>door.enabled).map(([id,door])=>({id,...door}))}
export function vehicleAvailable(o){return !!o&&o.kind==='constraint'&&o.state==='ground'&&!o.useBy&&!o.exitBraking}
export function entryActorPhase(id,phase='enter'){return ENTRY_DOORS.includes(id)?phase+'_'+id.slice(-1).toLowerCase():phase}
export function selectedEntryDoor(d,id){return activeEntryDoors(d).find(q=>q.id===id)||null}
export function rankEntryDoors(d,p,project,excluded=[]){return activeEntryDoors(d).filter(q=>!excluded.includes(q.id)).map(q=>({...q,point:project(q.approach)})).filter(q=>q.point&&[q.point.x,q.point.y,q.point.z].every(Number.isFinite)).sort((a,b)=>Math.hypot(p.x-a.point.x,(p.y||0)-a.point.y,p.z-a.point.z)-Math.hypot(p.x-b.point.x,(p.y||0)-b.point.y,p.z-b.point.z)||a.id.localeCompare(b.id))}

// A disabled door cannot be chosen for entry, but an already occupied seat must
// remain stable. Old snapshots without a doorId use their legacy shared seat.
export function possessionSeat(d,doorId){const door=d.preset==='vehicle'&&ENTRY_DOORS.includes(doorId)?d.entryDoors?.[doorId]:null;return {seat:door?.seat||d.seat,facing:door?.seatFacing??d.facing??0}}

// useBy remains the single authoritative driver; seatClaims includes every boarding actor.
export const vehicleSeatCount=o=>Object.values(o?.seatClaims||{}).filter(Boolean).length;
export const seatOwner=(o,id)=>o?.seatClaims?.[id]||'';
export const vehicleHasSeat=(o,uid,door)=>!!uid&&(seatOwner(o,door)===uid||(!vehicleSeatCount(o)&&o?.useBy===uid));
export const seatedWith=(p,itemId)=>p?.possession?.itemId===itemId&&['enter','active','exit'].includes(p.possession.phase);
export const vehicleBoardable=o=>!!o&&o.kind==='constraint'&&['ground','reserved','possessed'].includes(o.state)&&!o.exitBraking&&o.grounded!==false&&Math.hypot(o.vx||0,o.vz||0)<.65&&Math.abs(o.driveSpeed||0)<.65;
const seatGap=(a,b,scale=[1,1,1])=>Math.hypot(...a.seat.map((v,i)=>(v-b.seat[i])*(scale?.[i]??1)));
export function availableVehicleDoors(o,d,excluded=[],role=null,scale=[1,1,1],ignoreOwner=''){if(!vehicleBoardable(o))return [];const doors=activeEntryDoors(d),claimed=Object.entries(normalizeEntryDoors(d)).filter(([id])=>seatOwner(o,id)&&seatOwner(o,id)!==ignoreOwner).map(([id,x])=>({...x,id}));if(o.useBy&&!vehicleSeatCount(o))return [];const free=doors.filter(x=>!excluded.includes(x.id)&&!seatOwner(o,x.id)&&!claimed.some(y=>seatGap(x,y,scale)<.25));const driver=free.find(x=>x.role==='driver');if(role==='driver'||!role&&!o.useBy&&driver)return driver?[driver]:[];return free.filter(x=>x.role==='passenger')}
export function claimVehicleSeat(o,d,door,uid,scale=[1,1,1],role=null){if(!uid||Object.values(o.seatClaims||{}).includes(uid)||o.useBy===uid)return false;const chosen=availableVehicleDoors(o,d,[],role,scale).find(x=>x.id===door);if(!chosen)return false;o.seatClaims={...o.seatClaims,[door]:uid};if(chosen.role==='driver'){o.useBy=uid;o.state='reserved'}return true}
export function releaseVehicleSeat(o,uid,door){if(seatOwner(o,door)!==uid)return false;const next={...o.seatClaims};delete next[door];if(Object.keys(next).length)o.seatClaims=next;else delete o.seatClaims;return true}
export function swapVehicleSeat(o,d,uid,from,to,scale=[1,1,1]){const old=activeEntryDoors(d).find(x=>x.id===from);if(!old||seatOwner(o,from)!==uid||old.role==='driver')return false;const choice=availableVehicleDoors(o,d,[from],'passenger',scale,uid).find(x=>x.id===to);if(!choice)return false;o.seatClaims={...o.seatClaims,[to]:uid};delete o.seatClaims[from];return true}
export function vehicleBoardingBusy(w,o,driverId){return Object.values(o.seatClaims||{}).some(uid=>uid!==driverId&&(['approach','enter','exit'].includes(w.players?.[uid]?.possession?.phase)||w.players?.[uid]?.possession?.exitPending===true))}

export function vehicleEntryStatus(o,d,scale=[1,1,1],role=null){const doors=activeEntryDoors(d),claims=o?.seatClaims||{},occupied=doors.filter(x=>claims[x.id]),empty=doors.filter(x=>!claims[x.id]);if(!doors.length)return {code:'disabled',capacity:0,free:0};if(!vehicleBoardable(o))return {code:o?.exitBraking||Math.hypot(o?.vx||0,o?.vz||0)>=.65||Math.abs(o?.driveSpeed||0)>=.65?'moving':'unavailable',capacity:doors.length,free:empty.length};if(o.useBy&&!vehicleSeatCount(o))return {code:'reserved',capacity:doors.length,free:empty.length};if(!empty.length)return {code:'full',capacity:doors.length,free:0};const choices=availableVehicleDoors(o,d,[],role,scale);return {code:choices.length?'ready':empty.some(x=>occupied.some(y=>seatGap(x,y,scale)<.25))?'overlap':'unavailable',capacity:doors.length,free:empty.length}}

// Repair only orphaned or mismatched reservations, never live boarding/exit claims.
export function reconcileVehicleClaims(w,id,o){if(!o.seatClaims)return 0;let removed=0;const next={...o.seatClaims};for(const [door,uid] of Object.entries(next)){const s=w.players?.[uid]?.possession;if(!s||s.itemId!==id||s.doorId!==door&&!(o.useBy===uid&&!s.doorId)){delete next[door];removed++}}if(!removed)return 0;if(Object.keys(next).length)o.seatClaims=next;else delete o.seatClaims;if(o.useBy&&!Object.values(next).includes(o.useBy)){const s=w.players?.[o.useBy]?.possession;if(!s||s.itemId!==id){o.useBy='';o.state='ground';o.trafficActive=false;o.driveSpeed=0;o.vx=o.vz=o.inertiaX=o.inertiaZ=0}}return removed}
