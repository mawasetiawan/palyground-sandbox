// Visual-only streaming policy. Host simulation and collision remain authoritative.
export const AVATAR_LOAD_RADIUS=160,MAX_AVATAR_BUILDS=3;
export function isLargeGIS(layout){return (layout?.gisRef?.size??layout?.gis?.size??0)>=1000}
const distance=(p,q)=>p&&q?Math.hypot(p.x-q.x,(p.y||0)-(q.y||0),p.z-q.z):Infinity;
const isAI=p=>!!p?.aiSource||p?.actorType==='npc'||p?.actorType==='enemy';
export function initialAvatarGate(players,me,large,radius=AVATAR_LOAD_RADIUS){
 const center=players?.[me];return new Set(Object.entries(players||{}).filter(([id,p])=>!large||!center||id===me||!isAI(p)||distance(p,center)<=radius).map(([id])=>id))
}
export function avatarIsRequired(id,p,critical,large){return !large||!isAI(p)||critical.has(id)}
export function avatarLoadOrder(players,me,critical,large,loading,radius=AVATAR_LOAD_RADIUS,camera=null){
 const center=loading?players?.[me]:(camera||players?.[me]);return Object.entries(players||{}).map(([id,p])=>({id,p,d:distance(p,center),required:avatarIsRequired(id,p,critical,large)})).filter(x=>loading?x.required:!large||!isAI(x.p)||x.id===me||x.d<=radius).sort((a,b)=>(a.id===me?-1:b.id===me?1:0)||Number(b.required)-Number(a.required)||a.d-b.d||a.id.localeCompare(b.id)).map(x=>x.id)
}
