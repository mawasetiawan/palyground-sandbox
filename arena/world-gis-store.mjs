import {rememberGISTerrain} from './gis-surface-policy.mjs?v=0.4.20';
import {normalizeDataset,normalizeGISRef,GIS_MAX_BYTES} from './world-gis-dataset.mjs?v=0.4.17';
const memory=new Map(),inflight=new Map(),DB='roundbox.sandbox.gis.cache.v1',STORE='datasets',REPO='mawasetiawan/palyground-sandbox',ROOT=new URL('../gis-data/',import.meta.url).href;
const encoder=new TextEncoder();
export async function datasetHash(text){const bytes=encoder.encode(text);if(bytes.length>GIS_MAX_BYTES)throw Error('GIS dataset exceeds 16 MiB. Reduce arena size.');if(!crypto.subtle){const r=await fetch('/lan-api/hash',{method:'POST',body:bytes,headers:{'Content-Type':'application/octet-stream'}});if(!r.ok)throw Error('SHA-256 unavailable; use localhost or LAN server');const j=await r.json();if(!/^[a-f0-9]{64}$/.test(j.hash))throw Error('Invalid LAN hash');return j.hash}const hash=await crypto.subtle.digest('SHA-256',bytes);return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')}
function remember(hash,d){rememberGISTerrain(hash,d.gis,d.roads);memory.delete(hash);memory.set(hash,d);while(memory.size>4)memory.delete(memory.keys().next().value);return d}
export const cachedGIS=ref=>ref?memory.get(ref.hash)||null:null;
function database(){return new Promise((resolve,reject)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore(STORE);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error||Error('GIS cache unavailable'));r.onblocked=()=>reject(Error('GIS cache blocked'))})}
async function cacheOp(mode,fn){const db=await database();try{return await new Promise((resolve,reject)=>{const tx=db.transaction(STORE,mode),r=fn(tx.objectStore(STORE));tx.oncomplete=()=>resolve(r.result);tx.onerror=()=>reject(tx.error||Error('GIS cache operation failed'));tx.onabort=()=>reject(tx.error||Error('GIS cache aborted'))})}finally{db.close()}}
const readCache=hash=>cacheOp('readonly',s=>s.get(hash)),writeCache=(hash,text)=>cacheOp('readwrite',s=>s.put(text,hash));
async function verify(text,ref){if(typeof text!=='string'||await datasetHash(text)!==ref.hash)throw Error('GIS dataset hash mismatch');const d=normalizeDataset(JSON.parse(text));if(d.gis.size!==ref.size)throw Error('GIS dataset size mismatch');return remember(ref.hash,d)}
export async function storeLocalGIS(dataset){const d=normalizeDataset(dataset),text=JSON.stringify(d),hash=await datasetHash(text),ref={version:1,source:'local',hash,size:d.gis.size};await writeCache(hash,text);remember(hash,d);return ref}
export async function publishGIS(dataset,token){
 if(!token)throw Error('Connect GitHub upload token first.');const d=normalizeDataset(dataset),text=JSON.stringify(d),hash=await datasetHash(text),ref={version:1,source:'github',hash,size:d.gis.size};
 const bytes=encoder.encode(text);let binary='';for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
 const url='https://api.github.com/repos/'+REPO+'/contents/gis-data/'+hash+'.json',headers={Authorization:'Bearer '+token,Accept:'application/vnd.github+json','Content-Type':'application/json'};
 const existing=await fetch(url+'?ref=main',{headers,cache:'no-store'});
 if(existing.ok){const file=await existing.json();if(file.encoding==='base64'&&typeof file.content==='string'){const bytes=Uint8Array.from(atob(file.content.replace(/\s/g,'')),c=>c.charCodeAt(0));await verify(new TextDecoder().decode(bytes),ref)}else{const raw=await fetch(url+'?ref=main',{headers:{...headers,Accept:'application/vnd.github.raw+json'},cache:'no-store'});if(!raw.ok)throw Error('Existing GIS file read HTTP '+raw.status);await verify(await raw.text(),ref)}}
 else if(existing.status===404){const response=await fetch(url,{method:'PUT',headers,body:JSON.stringify({branch:'main',message:'Publish immutable GIS dataset '+hash.slice(0,12),content:btoa(binary)})});if(!response.ok)throw Error('GIS publish HTTP '+response.status);}
 else throw Error('GitHub GIS lookup HTTP '+existing.status);
 try{await writeCache(hash,text)}catch{}remember(hash,d);return ref
}
export async function loadGIS(raw,{retry=false}={}){
 const ref=normalizeGISRef(raw);if(!retry&&memory.has(ref.hash)){const d=memory.get(ref.hash);if(d.gis.size!==ref.size)throw Error('GIS dataset size mismatch');return d}
 if(inflight.has(ref.hash)){const d=await inflight.get(ref.hash);if(d.gis.size!==ref.size)throw Error('GIS dataset size mismatch');return d}
 const task=(async()=>{let text;try{text=await readCache(ref.hash)}catch{}if(typeof text==='string')try{return await verify(text,ref)}catch{}
 if(ref.source==='local'){const r=await fetch('/lan-api/gis/'+ref.hash,{cache:'no-store'}).catch(()=>null);if(!r?.ok)throw Error('Local GIS dataset missing or damaged. Import original capture or let LAN host share it.');text=await r.text();const d=await verify(text,ref);try{await writeCache(ref.hash,text)}catch{}return d}
 let r=await fetch(ROOT+ref.hash+'.json',{cache:'no-store'}).catch(()=>null);if(!r?.ok)r=await fetch('https://raw.githubusercontent.com/'+REPO+'/main/gis-data/'+ref.hash+'.json',{cache:'no-store'});if(!r.ok)throw Error('GIS dataset HTTP '+r.status);text=await r.text();const d=await verify(text,ref);try{await writeCache(ref.hash,text)}catch{}return d})();
 inflight.set(ref.hash,task);try{return await task}finally{inflight.delete(ref.hash)}
}
