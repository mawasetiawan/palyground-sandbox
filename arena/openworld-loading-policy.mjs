// Visual-only streaming policy. Host simulation and collision remain authoritative.
export const AVATAR_LOAD_RADIUS=160,MAX_AVATAR_BUILDS=3;
export function isLargeGIS(layout){return (layout?.gisRef?.size??layout?.gis?.size??0)>=1000}
const distance=(p,q)=>p&&q?Math.hypot(p.x-q.x,(p.y||0)-(q.y||0),p.z-q.z):Infinity;
export const isStreamedAI=p=>!!p?.aiSource||['npc','enemy','ally','ai'].includes(String(p?.actorType||'').toLowerCase());
// Only the controlled avatar blocks entry. Other humans and all AI are visual streams.
export function initialAvatarGate(players,me){return new Set(players?.[me]?[me]:[])}
export function avatarIsRequired(id,p,critical){return critical.has(id)}
export function avatarLoadOrder(players,me,critical,large,loading,radius=AVATAR_LOAD_RADIUS,camera=null){
 const center=loading?players?.[me]:(camera||players?.[me]);
 return Object.entries(players||{}).map(([id,p])=>({id,p,d:distance(p,center),required:id===me||avatarIsRequired(id,p,critical)}))
 .filter(x=>loading?x.required:!large||!isStreamedAI(x.p)||x.id===me||x.d<=radius)
 .sort((a,b)=>(a.id===me?-1:b.id===me?1:0)||Number(b.required)-Number(a.required)||Number(isStreamedAI(a.p))-Number(isStreamedAI(b.p))||a.d-b.d||a.id.localeCompare(b.id)).map(x=>x.id)
}
