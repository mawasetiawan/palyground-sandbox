// Compact authoritative visual-only path. Never use this data for collision or movement.
export const ENTRY_FAILURE_TEXT='aku gk bisa lewat sini, pintu sebelah mungkin bisa';
export const ENTRY_GUIDE_LIMIT=64;
export function packEntryGuide(points){const out=[];for(const p of points||[]){if(!p||![p.x,p.y??0,p.z].every(Number.isFinite))continue;const q=[p.x,p.y??0,p.z].map(x=>Math.round(x*100)/100);if(out.length&&q.every((x,i)=>x===out[out.length-3+i]))continue;if(out.length>=ENTRY_GUIDE_LIMIT*3)break;out.push(...q)}return out}
export function setEntryGuide(p,status,points,until=0){if(p.aiSource)return;const next=[status,until,...packEntryGuide(points)];if(next.length<5)return;const old=p.entryGuide;if(!old||old.length!==next.length||next.some((v,i)=>old[i]!==v))p.entryGuide=next}
export function entryGuideState(p,now){const g=p?.entryGuide;if(!Array.isArray(g)||g.length<5||g.length>2+ENTRY_GUIDE_LIMIT*3||(g.length-2)%3||![0,1,2].includes(g[0])||g[1]&&g[1]<=now||p.hp<=0||(!p.possession&&(g[0]!==2||!g[1]))||g.slice(2).some(v=>!Number.isFinite(v)))return null;return g}
export function entryFailureFeedback(p,now){p.navigationFailUntil=now+4000}
export function entryFailureBubble(p,now){return p?.hp>0&&p.navigationFailUntil>now?ENTRY_FAILURE_TEXT:''}
