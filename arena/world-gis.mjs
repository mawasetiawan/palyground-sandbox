// GIS capture: local meter coordinates, north = -Z. No external service at runtime.
const R=6378137,rad=Math.PI/180,round=v=>Math.round(v*100)/100,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export const GIS_GRID=17;
export const GIS_MAX_SIZE=10000;
export function bounds(lat,lon,size){
 if(![lat,lon,size].every(Number.isFinite)||Math.abs(lat)>80||Math.abs(lon)>179.9||size<12||size>GIS_MAX_SIZE)throw Error('GIS supports latitudes ±80°, longitude ±179.9°, arena 12–10000 m.');
 const dy=size/2/R/rad,dx=dy/Math.cos(lat*rad);return [lat-dy,lon-dx,lat+dy,lon+dx]
}
export function localPoint(lat,lon,centerLat,centerLon){return [round((lon-centerLon)*rad*R*Math.cos(centerLat*rad)),round((centerLat-lat)*rad*R)]}
export function worldPoint(x,z,lat,lon){return [lat-z/R/rad,lon+x/R/rad/Math.cos(lat*rad)]}
export function clipSegment(a,b,h){
 let lo=0,hi=1;const dx=b[0]-a[0],dz=b[1]-a[1];
 for(const [p,q] of [[-dx,a[0]+h],[dx,h-a[0]],[-dz,a[1]+h],[dz,h-a[1]]]){
 if(Math.abs(p)<1e-10){if(q<0)return null;continue}const t=q/p;if(p<0)lo=Math.max(lo,t);else hi=Math.min(hi,t);if(lo>hi)return null}
 return [lo,hi].map(t=>[round(clamp(a[0]+dx*t,-h,h)),round(clamp(a[1]+dz*t,-h,h))])
}
const equal=(a,b)=>a&&b&&Math.hypot(a[0]-b[0],a[1]-b[1])<.005;
export function clipPath(points,h){const paths=[];let row=[];for(let i=1;i<points.length;i++){const pair=clipSegment(points[i-1],points[i],h);if(!pair||equal(...pair)){if(row.length>1)paths.push(row);row=[];continue}if(!equal(row.at(-1),pair[0])){if(row.length>1)paths.push(row);row=[pair[0]]}row.push(pair[1])}if(row.length>1)paths.push(row);return paths}
export function clipPolygon(points,h){let p=points.slice();if(equal(p[0],p.at(-1)))p.pop();for(const [axis,edge,sign] of [[0,-h,1],[0,h,-1],[1,-h,1],[1,h,-1]]){const out=[];for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length],u=(a[axis]-edge)*sign,v=(b[axis]-edge)*sign;if(u>=0)out.push(a);if((u>=0)!==(v>=0)){const t=u/(u-v),q=a.map((x,k)=>round(x+(b[k]-x)*t));q[axis]=edge;out.push(q)}}p=out}return p.filter((x,i)=>!equal(x,p[(i+p.length-1)%p.length]))}
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
export function polygonTriangles(p){
 if(p.length<3)return [];const area=p.reduce((s,a,i)=>s+a[0]*p[(i+1)%p.length][1]-a[1]*p[(i+1)%p.length][0],0);
 if(Math.abs(area)<.01)return [];const idx=p.map((_,i)=>i);if(area<0)idx.reverse();const out=[];
 while(idx.length>3){let found=false;for(let j=0;j<idx.length;j++){const a=idx[(j+idx.length-1)%idx.length],b=idx[j],c=idx[(j+1)%idx.length];if(cross(p[a],p[b],p[c])<=1e-7)continue;if(idx.some(k=>k!==a&&k!==b&&k!==c&&cross(p[a],p[b],p[k])>=-1e-7&&cross(p[b],p[c],p[k])>=-1e-7&&cross(p[c],p[a],p[k])>=-1e-7))continue;out.push([p[a],p[c],p[b]]);idx.splice(j,1);found=true;break}if(!found)return []}
 if(cross(...idx.map(i=>p[i]))>1e-7)out.push([p[idx[0]],p[idx[2]],p[idx[1]]]);return out
}
export function heightAt(g,x,z){
 if(!g)return 0;const n=g.n,u=clamp((x/g.size+.5)*(n-1),0,n-1),v=clamp((z/g.size+.5)*(n-1),0,n-1),i=Math.min(n-2,Math.floor(u)),j=Math.min(n-2,Math.floor(v)),a=u-i,b=v-j,k=j*n+i,H=g.heights;
 return (a+b<=1?H[k]+a*(H[k+1]-H[k])+b*(H[k+n]-H[k]):H[k+n+1]+(1-a)*(H[k+n]-H[k+n+1])+(1-b)*(H[k+1]-H[k+n+1]))/10
}
export function normalizeGIS(g,arena){
 if(!g||g.version!==1||g.n!==GIS_GRID||g.size!==arena||!Number.isFinite(g.base))throw Error('Invalid GIS data or arena size changed.');
 bounds(g.lat,g.lon,g.size);
 if(!Array.isArray(g.heights)||g.heights.length!==g.n*g.n||g.heights.some(v=>!Number.isInteger(v)||v<0||v>100000))throw Error('Invalid GIS heightmap.');
 if(!Array.isArray(g.buildings)||g.buildings.length>256)throw Error('GIS footprint budget exceeded (256).');
 const ids=new Set();for(const b of g.buildings){if(!/^gis\d+$/.test(b.id)||ids.has(b.id)||!Array.isArray(b.points)||b.points.length<3||b.points.length>128||b.points.some(p=>!Array.isArray(p)||p.length!==2||p.some(x=>!Number.isFinite(x)||Math.abs(x)>g.size/2+.011))||!polygonTriangles(b.points).length)throw Error('Invalid GIS footprint.');ids.add(b.id)}
 return {version:1,lat:g.lat,lon:g.lon,size:g.size,n:g.n,base:g.base,heights:g.heights.slice(),buildings:g.buildings.map(b=>({id:b.id,points:b.points.map(p=>p.slice())}))}
}
export function terrainTriangles(g,x0=0,z0=0,cells=g.n-1,step=1){
 const out=[],n=g.n,vertex=(x,z)=>[(x/(n-1)-.5)*g.size,g.heights[z*n+x]/10,(z/(n-1)-.5)*g.size];
 for(let z=z0;z<z0+cells;z+=step)for(let x=x0;x<x0+cells;x+=step){
 const a=vertex(x,z),b=vertex(x+step,z),c=vertex(x,z+step),d=vertex(x+step,z+step);
 if(step===1){out.push([a,c,b],[b,c,d]);continue}
 // Keep every chunk boundary sample at all LODs; no T-junctions between adjacent chunks.
 const ring=[];for(let k=0;k<step;k+=(z===z0?1:step))ring.push(vertex(x+k,z));
 for(let k=0;k<step;k+=(x+step===x0+cells?1:step))ring.push(vertex(x+step,z+k));
 for(let k=0;k<step;k+=(z+step===z0+cells?1:step))ring.push(vertex(x+step-k,z+step));
 for(let k=0;k<step;k+=(x===x0?1:step))ring.push(vertex(x,z+step-k));
 const m=vertex(x+step/2,z+step/2);for(let i=0;i<ring.length;i++)out.push([m,ring[(i+1)%ring.length],ring[i]])
 }return out
}
const width=t=>{const w=Number(t.width);return Number.isFinite(w)&&w>0?clamp(w,.5,15):/motorway|trunk|primary/.test(t.highway)?8:/secondary|tertiary/.test(t.highway)?6:/footway|path|steps|cycleway/.test(t.highway)?1.5:3.5};
export function convertOSM(elements,g){
 const roads=[],buildings=[],warnings=[];let skipped=0;const h=g.size/2;
 for(const e of elements){if(e.type!=='way'||!Array.isArray(e.geometry)||!e.tags)continue;
 const p=e.geometry.map(v=>localPoint(v.lat,v.lon,g.lat,g.lon));if(p.some(v=>!v.every(Number.isFinite)))throw Error('Invalid OSM coordinates.');
 if(e.tags.highway&&!['construction','proposed','abandoned','razed'].includes(e.tags.highway)){
 if(e.tags.bridge&&e.tags.bridge!=='no'||e.tags.tunnel&&e.tags.tunnel!=='no'){skipped++;continue}
 let part=0;for(const line of clipPath(p,h)){for(let j=0;j<line.length-1;j+=31){const points=line.slice(j,j+32).map(([x,z])=>[x,round(heightAt(g,x,z)),z]);if(points.length<2)continue;roads.push({id:'gisroad_'+e.id+'_'+part++,type:'route',name:String(e.tags.name||e.tags.highway).slice(0,64),position:[0,0,0],rotation:[0,0,0],scale:[1,1,1],points,closed:false,smooth:false,road:{enabled:true,width:width(e.tags),mark:/footway|path|steps|cycleway/.test(e.tags.highway)?'none':'dashed'}})}}
 }else if(e.tags.building&&equal(p[0],p.at(-1))){
 const points=clipPolygon(p,h);if(points.length>=3&&points.length<=128&&polygonTriangles(points).length)buildings.push({id:'gis'+e.id,points});else if(points.length>=3)skipped++;
 }}
 if(skipped)warnings.push(skipped+' unsupported bridge, tunnel or invalid/complex footprint(s) omitted.');
 return {roads,buildings,warnings}
}
export function mercator(lat,lon,z){const n=256*2**z,s=Math.sin(clamp(lat,-85,85)*rad);return [(lon+180)/360*n,(.5-Math.log((1+s)/(1-s))/(4*Math.PI))*n]}
export function unmercator(x,y,z){const n=256*2**z;return [Math.atan(Math.sinh(Math.PI*(1-2*y/n)))/rad,x/n*360-180]}
// Public services for read-only GIS: at most one sequential attempt per provider.
export const OVERPASS_ENDPOINTS=['https://overpass.private.coffee/api/interpreter','https://maps.vk.com/osm/tools/overpass/api/interpreter'];
export const ASIA_OVERPASS='https://ovp.dresel.systems/api-as/interpreter';
export function osmProviders(lat,lon){return lat>=-11&&lat<=6&&lon>=95&&lon<=141?[ASIA_OVERPASS,...OVERPASS_ENDPOINTS]:OVERPASS_ENDPOINTS.slice()}
function abortError(){const e=Error('Capture cancelled');e.name='AbortError';return e}
function coordinate(lat,lon){if(lat==null||lon==null||lat===''||lon==='')throw Error('Missing OSM node coordinates');const a=Number(lat),b=Number(lon);if(!Number.isFinite(a)||!Number.isFinite(b)||Math.abs(a)>90||Math.abs(b)>180)throw Error('Invalid OSM node coordinates');return {lat:a,lon:b}}
export function decodeOSM(text,{parseXML=s=>new DOMParser().parseFromString(s,'application/xml'),maxElements=5000}={}){
 if(typeof text!=='string'||text.length>32*1024*1024)throw Error('OSM response exceeds 32 MiB');
 const raw=text.replace(/^\uFEFF/,'').trim();let elements,stamp;
 if(raw.startsWith('{')){
  let doc;try{doc=JSON.parse(raw)}catch{throw Error('Malformed OSM JSON')}
  if(doc?.remark||doc?.error)throw Error('OSM server error: '+String(doc.remark||doc.error).slice(0,180));
  if(!Array.isArray(doc?.elements))throw Error('Invalid OSM JSON envelope');
  stamp=doc.osm3s?.timestamp_osm_base;elements=doc.elements;
 }else if(raw.startsWith('<')){
  if(/^\s*(?:<!doctype\s+html|<html\b)/i.test(raw))throw Error('Server returned non-OSM HTML (server error or access page)');
  if(/<!DOCTYPE|<!ENTITY/i.test(raw))throw Error('Unsupported XML document type');
  const doc=parseXML(raw),root=doc.documentElement;
  if(!root||doc.querySelector('parsererror')||root.localName!=='osm')throw Error('Server returned non-OSM XML/HTML');
  const err=root.querySelector('remark,error');if(err)throw Error('OSM server error: '+String(err.textContent||'incomplete response').trim().slice(0,180));
  stamp=root.querySelector('meta')?.getAttribute('osm_base')||root.querySelector('bounds')?.getAttribute('minlat');
  elements=[];
  for(const node of root.children){if(node.localName==='node'){elements.push({type:'node',id:node.getAttribute('id'),lat:node.getAttribute('lat'),lon:node.getAttribute('lon')})}
   else if(node.localName==='way'){const tags=Object.fromEntries([...node.children].filter(c=>c.localName==='tag').map(c=>[c.getAttribute('k'),c.getAttribute('v')])),nds=[...node.children].filter(c=>c.localName==='nd');elements.push({type:'way',id:node.getAttribute('id'),tags,nodes:nds.map(n=>n.getAttribute('ref')),geometry:nds.every(n=>n.hasAttribute('lat')&&n.hasAttribute('lon'))?nds.map(n=>coordinate(n.getAttribute('lat'),n.getAttribute('lon'))):undefined})}}
 }else throw Error('Server returned non-OSM content');
 const nodes=new Map();for(const n of elements)if(n?.type==='node')nodes.set(String(n.id),coordinate(n.lat,n.lon));
 const ways=[],ids=new Set();
 for(const w of elements){if(w?.type!=='way'||!w.tags||!(w.tags.highway||w.tags.building))continue;
  if(!/^\d+$/.test(String(w.id))||ids.has(String(w.id)))throw Error('Invalid or duplicate OSM way ID');ids.add(String(w.id));
  const points=Array.isArray(w.geometry)?w.geometry.map(p=>coordinate(p?.lat,p?.lon)):Array.isArray(w.nodes)?w.nodes.map(id=>{const p=nodes.get(String(id));if(!p)throw Error('Incomplete OSM way: missing node '+id);return p}):[];
  if(points.length<2)throw Error('Incomplete OSM way geometry');
  ways.push({type:'way',id:Number(w.id),tags:w.tags,geometry:points});
  if(ways.length>maxElements){const e=Error('Capture too dense. Reduce arena size.');e.permanent=true;throw e}
 }
 if(!ways.length&&!stamp)throw Error('Unverified empty OSM response');
 return {elements:ways}
}
export async function fetchOSMWays(query,{signal,onProgress=()=>{},request=globalThis.fetch,timeoutMs=27000,maxElements=5000,providers=OVERPASS_ENDPOINTS,parseXML,onSuccess=()=>{},cooldowns=null}={}){
 const failures=[];
 for(let i=0;i<providers.length;i++){
  if(signal?.aborted)throw abortError();
  const endpoint=providers[i],host=new URL(endpoint).hostname;if((cooldowns?.get(endpoint)||0)>Date.now()){failures.push(host+': cooldown');continue}const ac=new AbortController();
  const cancel=()=>ac.abort();signal?.addEventListener('abort',cancel,{once:true});const timer=setTimeout(cancel,timeoutMs);
  try{
   onProgress('OSM server '+(i+1)+'/'+providers.length+': '+host+(i?' (fallback)':''));
   const response=await request(endpoint,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded;charset=UTF-8'},body:'data='+encodeURIComponent(query),signal:ac.signal});
   if(signal?.aborted)throw abortError();
   if(!response.ok){const e=Error('HTTP '+response.status);e.permanent=[413,414].includes(response.status);if(response.status===429||response.status===503){const retry=response.headers?.get?.('Retry-After'),seconds=retry&&/^\d+$/.test(retry)?Number(retry):retry?Math.max(0,(Date.parse(retry)-Date.now())/1000):0;cooldowns?.set(endpoint,Date.now()+Math.max(60000,Number.isFinite(seconds)?seconds*1000:0))}throw e}
   const osm=decodeOSM(await response.text(),{maxElements,parseXML});
   if(signal?.aborted)throw abortError();if(ac.signal.aborted)throw Error('Request timed out');
   onSuccess(endpoint);return osm
  }catch(e){
   if(signal?.aborted)throw abortError();if(e.permanent)throw Error(host+': '+e.message);
   if(ac.signal.aborted)cooldowns?.set(endpoint,Date.now()+60000);failures.push(host+': '+(ac.signal.aborted?'timeout':String(e.message||e).slice(0,220)));
  }finally{clearTimeout(timer);signal?.removeEventListener('abort',cancel)}
 }
 throw Error('All OSM servers unavailable ('+failures.join('; ')+'). Use Import OSM file or retry later. No world data was changed.')
}

// Download chunks sequentially; geometry is returned in full and merged by OSM way ID
// before clipping/conversion against the original full map extent.
const captureCache=new Map(),captureCooldowns=new Map(),captureSplits=new Map();let captureCacheBytes=0;
const CACHE_LIMIT=32*1024*1024,CACHE_TTL=30*60000;
export function clearOSMChunkCache(){captureCache.clear();captureSplits.clear();captureCacheBytes=0}
function cacheGet(key){const e=captureCache.get(key);if(!e)return null;if(Date.now()-e.at>CACHE_TTL){captureCache.delete(key);captureCacheBytes-=e.bytes;return null}captureCache.delete(key);captureCache.set(key,e);return e.data}
function cachePut(key,data){const bytes=new TextEncoder().encode(JSON.stringify(data)).length;if(bytes>CACHE_LIMIT)return;const old=captureCache.get(key);if(old)captureCacheBytes-=old.bytes;captureCache.delete(key);captureCache.set(key,{data,bytes,at:Date.now()});captureCacheBytes+=bytes;while(captureCacheBytes>CACHE_LIMIT||captureCache.size>128){const k=captureCache.keys().next().value;captureCacheBytes-=captureCache.get(k).bytes;captureCache.delete(k)}}
export function osmCaptureChunks(lat,lon,size,chunkSize=2500){const [s,w,n,e]=bounds(lat,lon,size),edge=clamp(Number(chunkSize)||2500,1000,5000),count=Math.ceil(size/edge),out=[];for(let y=0;y<count;y++)for(let x=0;x<count;x++)out.push({box:[s+(n-s)*y/count,w+(e-w)*x/count,s+(n-s)*(y+1)/count,w+(e-w)*(x+1)/count],size:size/count,depth:0});return out}
const splitChunk=c=>{const [s,w,n,e]=c.box,a=(s+n)/2,b=(w+e)/2;return [[s,w,a,b],[s,b,a,e],[a,w,n,b],[a,b,n,e]].map(box=>({box,size:c.size/2,depth:c.depth+1}))};
export function osmChunkQuery(box,timeout=60){return '[out:json][timeout:'+Math.round(clamp(timeout,30,120))+'];(way["highway"]('+box.join(',')+');way["building"]('+box.join(',')+'););out geom;'}
const chunkPause=(ms,signal)=>new Promise((resolve,reject)=>{if(signal?.aborted){reject(abortError());return}const done=()=>{signal?.removeEventListener('abort',cancel);resolve()},timer=setTimeout(done,ms),cancel=()=>{clearTimeout(timer);signal?.removeEventListener('abort',cancel);reject(abortError())};signal?.addEventListener('abort',cancel,{once:true})});
export async function captureOSMChunks(lat,lon,size,{signal,onProgress=()=>{},chunkSize=2500,timeout=60,provider='auto',maxElements=60000,request=globalThis.fetch,fetchChunk=fetchOSMWays,pause=chunkPause,cooldowns=captureCooldowns}={}){
 const queue=osmCaptureChunks(lat,lon,size,chunkSize),ways=new Map(),allowed=osmProviders(lat,lon);if(allowed.includes(provider)){allowed.splice(allowed.indexOf(provider),1);allowed.unshift(provider)}else if(provider!=='auto')throw Error('Selected OSM provider is not available for this region; select Auto.')
 let preferred=allowed[0],done=0,total=queue.length,network=0,cached=0;
 timeout=Math.round(clamp(Number(timeout)||60,30,120));
 while(queue.length){if(signal?.aborted)throw abortError();const c=queue.shift(),key='osm-v1:'+c.box.join(','),saved=cacheGet(key);if(!saved&&captureSplits.has(key)){if(Date.now()-captureSplits.get(key)<=CACHE_TTL&&total+3<=128){queue.unshift(...splitChunk(c));total+=3;continue}captureSplits.delete(key)}let data=saved;
  onProgress('OSM chunk '+(done+1)+'/'+total+' · '+Math.round(c.size)+' m'+(saved?' · cache':''));
  if(saved)cached++;
  else{
   if(network++)await pause(350,signal);
   const providers=provider==='auto'?[preferred,...allowed.filter(p=>p!==preferred)]:allowed.slice();
   try{data=await fetchChunk(osmChunkQuery(c.box,timeout),{signal,request,timeoutMs:(timeout+15)*1000,maxElements,providers,cooldowns,onProgress:s=>onProgress('Chunk '+(done+1)+'/'+total+' · '+s),onSuccess:p=>{preferred=p}});if(signal?.aborted)throw abortError();cachePut(key,data)}
   catch(e){if(signal?.aborted||e.name==='AbortError')throw abortError();const msg=String(e.message||e);
    // Split only explicit query workload failures. Do not multiply requests on generic network outage / rate limit.
    if(c.size>1000&&c.depth<3&&total+3<=128&&/too dense|exceeds 32 MiB|HTTP 413|HTTP 414|HTTP 504|runtime error.*(?:timeout|timed out|memory)|OSM server error:.*(?:timeout|timed out|memory)/i.test(msg)&&!/HTTP 429|cooldown/.test(msg)){
     captureSplits.set(key,Date.now());while(captureSplits.size>128)captureSplits.delete(captureSplits.keys().next().value);queue.unshift(...splitChunk(c));total+=3;onProgress('Chunk too heavy · splitting into 4 smaller areas');continue}
    throw Error('Chunk '+(done+1)+'/'+total+' failed: '+msg+' · '+done+' complete. Capture again with the same extent/chunk size to reuse cached chunks. No world data was changed.')
   }
  }
  for(const way of data.elements){const id=String(way.id),old=ways.get(id);if(!old||way.geometry.length>old.geometry.length)ways.set(id,way);if(ways.size>maxElements)throw Error('Capture too dense (total '+maxElements+' OSM ways). Reduce arena size. No world data was changed.')}
  done++;onProgress('OSM chunks '+done+'/'+total+' complete · '+ways.size+' unique ways · '+cached+' cached')
 }
 return {elements:[...ways.values()].sort((a,b)=>a.id-b.id)}
}

export async function captureGIS(lat,lon,size,signal,onProgress=()=>{},{stream=false,osmText,chunkSize=2500,timeout=60,provider='auto'}={}){
 bounds(lat,lon,size);
 const maxElements=stream?(size>1000?60000:20000):5000;const osm=osmText!==undefined?decodeOSM(osmText,{maxElements}):await captureOSMChunks(lat,lon,size,{signal,onProgress,maxElements,chunkSize,timeout,provider});
 onProgress('OSM data received. Loading elevation tiles…');
 const n=stream?(size>5000?257:size>2000?129:size>500?65:size>250?33:17):GIS_GRID,zoom=13,tiles=new Map();
 async function tile(tx,ty){const key=tx+'/'+ty;if(!tiles.has(key))tiles.set(key,(async()=>{const r=await fetch('https://s3.amazonaws.com/elevation-tiles-prod/terrarium/'+zoom+'/'+key+'.png',{signal});if(!r.ok)throw Error('DEM HTTP '+r.status);const bitmap=await createImageBitmap(await r.blob(),{colorSpaceConversion:'none'});try{const c=document.createElement('canvas');c.width=c.height=256;const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(bitmap,0,0);return ctx.getImageData(0,0,256,256).data}finally{bitmap.close()}})());return tiles.get(key)}
 async function pixel(x,y){const tx=Math.floor(x/256),ty=Math.floor(y/256),p=await tile(tx,ty),i=((y-ty*256)*256+x-tx*256)*4;if(p[i+3]!==255)throw Error('Missing DEM sample');return p[i]*256+p[i+1]+p[i+2]/256-32768}
 async function elevation(lat,lon){const [X,Y]=mercator(lat,lon,zoom).map(v=>v-.5),x=Math.floor(X),y=Math.floor(Y),u=X-x,v=Y-y;const [a,b,c,d]=await Promise.all([pixel(x,y),pixel(x+1,y),pixel(x,y+1),pixel(x+1,y+1)]);return a*(1-u)*(1-v)+b*u*(1-v)+c*(1-u)*v+d*u*v}
 const absolute=[];for(let start=0;start<n*n;start+=256){if(signal?.aborted)throw abortError();const batch=await Promise.all(Array.from({length:Math.min(256,n*n-start)},(_,k)=>{const i=start+k;return elevation(...worldPoint((i%n/(n-1)-.5)*size,(Math.floor(i/n)/(n-1)-.5)*size,lat,lon))}));for(const v of batch)absolute.push(v);if(start%8192===0)onProgress('Elevation samples '+absolute.length+'/'+n*n)}
 const base=Math.floor(absolute.reduce((m,v)=>Math.min(m,v),Infinity)*10)/10,g={version:1,lat,lon,size,n,base,heights:absolute.map(v=>Math.max(0,Math.round((v-base)*10))),buildings:[]};
 const result=convertOSM(osm.elements,g);g.buildings=result.buildings;return {gis:stream?g:normalizeGIS(g,size),roads:result.roads,warnings:result.warnings}
}
