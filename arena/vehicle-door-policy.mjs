// Four alternative doors, one exclusive driver. +Z forward, +X driver's left.
export const ENTRY_DOORS=['FL','FR','RL','RR'];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),num=(v,d,a,b)=>Number.isFinite(v)?clamp(v,a,b):d,vec=(v,d)=>d.map((x,i)=>num(v?.[i],x,-20,20));
export function normalizeEntryDoors(d={}){const a=d.approach||[-1.4,0,0],seat=d.seat||[0,.65,0],legacy=(a[2]<-.1?'R':'F')+(a[0]<0?'R':'L'),x=Math.max(.5,Math.abs(a[0]),(d.radius||.85)+.25),z=Math.max(.3,(d.vehicle?.wheelbase||2.4)*.25),raw=d.entryDoors;
return Object.fromEntries(ENTRY_DOORS.map(id=>{const r=raw?.[id],fallback=id===legacy?a:[id.endsWith('L')?x:-x,a[1],id.startsWith('F')?z:-z];return [id,{enabled:raw?r?.enabled===true:id===legacy,approach:vec(r?.approach,fallback),attach:vec(r?.attach,seat),seat:vec(r?.seat,seat),seatFacing:num(r?.seatFacing,d.facing||0,-180,180),facing:num(r?.facing,d.facing||0,-180,180),enterSeconds:num(r?.enterSeconds,d.enterSeconds||.65,.1,5)}]}))}
export function activeEntryDoors(d){return Object.entries(normalizeEntryDoors(d)).filter(([,door])=>door.enabled).map(([id,door])=>({id,...door}))}
export function vehicleAvailable(o){return !!o&&o.kind==='constraint'&&o.state==='ground'&&!o.useBy&&!o.exitBraking}
export function entryActorPhase(id){return ENTRY_DOORS.includes(id)?'enter_'+id.toLowerCase():'enter'}
export function selectedEntryDoor(d,id){return activeEntryDoors(d).find(q=>q.id===id)||null}
export function rankEntryDoors(d,p,project,excluded=[]){return activeEntryDoors(d).filter(q=>!excluded.includes(q.id)).map(q=>({...q,point:project(q.approach)})).filter(q=>q.point&&[q.point.x,q.point.y,q.point.z].every(Number.isFinite)).sort((a,b)=>Math.hypot(p.x-a.point.x,(p.y||0)-a.point.y,p.z-a.point.z)-Math.hypot(p.x-b.point.x,(p.y||0)-b.point.y,p.z-b.point.z)||a.id.localeCompare(b.id))}

// A disabled door cannot be chosen for entry, but an already occupied seat must
// remain stable. Old snapshots without a doorId use their legacy shared seat.
export function possessionSeat(d,doorId){const door=d.preset==='vehicle'&&ENTRY_DOORS.includes(doorId)?d.entryDoors?.[doorId]:null;return {seat:door?.seat||d.seat,facing:door?.seatFacing??d.facing??0}}
