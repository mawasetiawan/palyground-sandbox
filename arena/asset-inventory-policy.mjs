// A published inventory is playback-only, never proof that a saved file was deleted.
const INDEX_SCHEMA='roundbox.asset-inventory/1';
export function validatePublishedInventory(j){
 if(j?.schema!==INDEX_SCHEMA||!/^[a-f0-9]{40}$/.test(j.commit)||j.truncated!==false||!Array.isArray(j.tree)||!j.tree.length||j.tree.length>50000)throw Error('Invalid published asset inventory');
 const seen=new Set();for(const row of j.tree){if(row?.type!=='blob'||typeof row.path!=='string'||!row.path.startsWith('assets/')||row.path.split('/').some(p=>!p||p==='.'||p==='..')||!/^[a-f0-9]{40}$/.test(row.sha)||seen.has(row.path))throw Error('Invalid published asset inventory entry');seen.add(row.path)}
 if(!seen.has('assets/characters/catalog.json'))throw Error('Published asset catalog missing');
 return j
}
export async function fetchAssetInventory(api,raw,{headers={},request=globalThis.fetch,playback=false,localURL=new URL('../asset-inventory.json',import.meta.url).href}={}){
 let reason='';
 // Players use the static index first, avoiding the shared anonymous GitHub REST quota.
 if(!playback)try{const r=await request(api+'/git/trees/main?recursive=1',{headers,cache:'no-store'});if(!r.ok)throw Error('GitHub library HTTP '+r.status);const j=await r.json();if(j.truncated||!Array.isArray(j.tree))throw Error('GitHub tree tidak lengkap.');return {j,verified:true}}catch(e){reason=e.message}
 for(const url of [raw+'asset-inventory.json',localURL])try{const r=await request(url,{cache:'no-cache'});if(!r.ok)throw Error('HTTP '+r.status);return {j:validatePublishedInventory(await r.json()),verified:false,reason}}catch(e){reason=[reason,e.message].filter(Boolean).join('; ')}
 if(playback){const r=await request(api+'/git/trees/main?recursive=1',{headers,cache:'no-store'});if(!r.ok)throw Error('GitHub library HTTP '+r.status+' · published inventory unavailable');const j=await r.json();if(j.truncated||!Array.isArray(j.tree))throw Error('GitHub tree tidak lengkap.');return {j,verified:true}}
 throw Error(reason||'GitHub asset inventory unavailable')
}
