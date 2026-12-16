import {legacyMaps,mapIndex,normalizeMap,updateMapRecords,deleteArena,LOBBY_ID,LEGACY_ARENA_ID} from './map-catalog.mjs?v=0.3.56';
const KEY='rb3.sandbox.maps.v1',MARKS=KEY+'.authored';
export function localMapStore(storage,legacy,layouts={}){
 let records,marks;try{records=JSON.parse(storage.getItem(KEY));mapIndex(records)}catch{records=legacyMaps(legacy,layouts)}
 try{marks=JSON.parse(storage.getItem(MARKS));if(!Array.isArray(marks))throw Error()}catch{marks=Object.values(records).filter(r=>r.revision>1||![LOBBY_ID,LEGACY_ARENA_ID].includes(r.id)).map(r=>r.id)}
 let index=mapIndex(records),authored=new Set(marks.filter(id=>index[id]));
 const write=(next,mark)=>{const idx=mapIndex(next);storage.setItem(KEY,JSON.stringify(next));records=next;index=idx;authored=mark;try{storage.setItem(MARKS,JSON.stringify([...mark]))}catch{}};
 return {index:()=>index,authoredIndex:()=>Object.fromEntries(Object.entries(index).filter(([id])=>authored.has(id))),read:id=>{if(!records[id])throw Error('Map not found');return normalizeMap(records[id])},
 save:(record,expected)=>{write(updateMapRecords(records,record,expected),new Set([...authored,record.id]));return normalizeMap(records[record.id])},
 saveCopy:(record,expected)=>{if((records[record.id]?.revision||0)!==expected)throw Error('Local map changed; reopen editor');const m=normalizeMap({...record,revision:Math.max(expected+1,(record.revision||0)+1)});write({...records,[m.id]:m},new Set([...authored,m.id]));return m},
 adoptPublished:record=>{const m=normalizeMap(record),mark=new Set(authored);mark.delete(m.id);write({...records,[m.id]:m},mark);return m},
 dropCached:id=>{if(authored.has(id)||!records[id]||id===LOBBY_ID)return;const next={...records};delete next[id];if(!Object.values(next).some(r=>r.kind==='arena'))next[LEGACY_ARENA_ID]=legacyMaps(legacy,layouts)[LEGACY_ARENA_ID];write(next,new Set(authored))},
 remove:(id,expected)=>{const mark=new Set(authored);mark.delete(id);write(deleteArena(records,id,expected),mark)}}
}
