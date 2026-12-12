// NPC/AI only: repository category is authoritative over stale map/global catalog rows.
// Keep legacy IDs addressable; enforce uniqueness when selecting physical equipment.
export function canonicalActorEntries(rows,repository,normalize,classify){
 const byId=new Map(),byPath=new Map();
 for(const e of repository||[]){if(!e?.id||!e.url)continue;byId.set(e.id,e);byPath.set(normalize(e.url),e)}
 return rows.map(e=>{if(!e)return e;const current=byId.get(e.id)||byPath.get(normalize(e.url));return current?{...e,...current,id:e.id,slot:classify(current)}:{...e,slot:classify(e)}})
}
export const actorSlotMulti=(slot,multi)=>slot!=='hair'&&multi.includes(slot);
export function distinctActorAssets(rows,normalize=v=>v,used=new Set()){
 const seenIds=new Set();return rows.filter(e=>{if(!e?.id||seenIds.has(e.id))return false;const path=e.url?normalize(e.url):'id:'+e.id;if(used.has(path))return false;seenIds.add(e.id);used.add(path);return true})
}
