// Administrative zone overlay. OSM relations are downloaded once per map, never per position.
import {bounds,localPoint,osmProviders} from './world-gis.mjs?v=0.4.21';
const MAX_VERTICES=250000,TTL=7*86400000,cache=new Map(),pending=new Map();
const coordKey=p=>p[0].toFixed(7)+','+p[1].toFixed(7);
const same=(a,b)=>coordKey(a)===coordKey(b);
export function joinRings(parts){
 const remaining=parts.filter(p=>p.length>=2).map(p=>p.slice()),rings=[];
 while(remaining.length){
  const ring=remaining.pop();while(!same(ring[0],ring.at(-1))){
   const end=ring.at(-1),i=remaining.findIndex(p=>same(p[0],end)||same(p.at(-1),end));
   if(i<0)break;const next=remaining.splice(i,1)[0];if(!same(next[0],end))next.reverse();for(let j=1;j<next.length;j++)ring.push(next[j]);
  }
  if(ring.length<4||!same(ring[0],ring.at(-1)))return null;
  rings.push(ring);
 }return rings
}
function box(rings){let a=Infinity,b=Infinity,c=-Infinity,d=-Infinity;for(const ring of rings)for(const [x,z] of ring){a=Math.min(a,x);b=Math.min(b,z);c=Math.max(c,x);d=Math.max(d,z)}return [a,b,c,d]}
function containsBox(b,x,z){return x>=b[0]&&z>=b[1]&&x<=b[2]&&z<=b[3]}
function ringArea(r){let a=0;for(let i=1;i<r.length;i++)a+=r[i-1][0]*r[i][1]-r[i][0]*r[i-1][1];return Math.abs(a/2)}
export function decodeZones(doc,g){
 if(doc?.remark||doc?.error||!Array.isArray(doc?.elements))throw Error('Incomplete OSM zone response');
 let vertices=0;const zones=[],seen=new Set();
 for(const r of doc.elements){
  const level=Number(r.tags?.admin_level),name=String(r.tags?.['name:id']||r.tags?.name||'').trim().slice(0,120);
  if(r.type!=='relation'||r.tags?.boundary!=='administrative'||!name||!Number.isInteger(level)||level<6||level>10||!Array.isArray(r.members)||seen.has(r.id))continue;
  const outer=[],inner=[];let valid=true;
  for(const m of r.members){
   if(m.type!=='way'||!['outer','inner',''].includes(m.role||''))continue;
   if(!Array.isArray(m.geometry)||m.geometry.length<2||m.geometry.some(p=>!Number.isFinite(p.lat)||!Number.isFinite(p.lon))){valid=false;break}
   vertices+=m.geometry.length;if(vertices>MAX_VERTICES)throw Error('OSM zone geometry budget exceeded');
   (m.role==='inner'?inner:outer).push(m.geometry.map(p=>[p.lon,p.lat]));
  }
  if(!valid||!outer.length)continue;
  const o=joinRings(outer),h=joinRings(inner);if(!o||!h)continue;
  const project=ring=>ring.map(([lon,lat])=>localPoint(lat,lon,g.lat,g.lon)),out=o.map(project),holes=h.map(project),b=box(out),half=g.size/2;
  if(b[0]>half||b[1]>half||b[2]<-half||b[3]<-half)continue;
  const area=out.reduce((n,p)=>n+ringArea(p),0)-holes.reduce((n,p)=>n+ringArea(p),0);if(area<=0)continue;
  seen.add(r.id);zones.push({id:String(r.id),name,level,outer:out,inner:holes,bbox:b,area});
  if(zones.length>400)throw Error('OSM zone count exceeded');
 }return zones
}
export function inRing(r,x,z){
 let inside=false;for(let i=1;i<r.length;i++){
  const [a,b]=r[i-1],[c,d]=r[i],dx=c-a,dz=d-b;
  if(Math.abs(dx*(z-b)-dz*(x-a))<=1e-7*Math.max(1,Math.hypot(dx,dz))&&x>=Math.min(a,c)-1e-7&&x<=Math.max(a,c)+1e-7&&z>=Math.min(b,d)-1e-7&&z<=Math.max(b,d)+1e-7)return true;
  if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)inside=!inside;
 }return inside
}
export function zonesAt(zones,x,z,size){
 if(!Number.isFinite(x)||!Number.isFinite(z)||Math.abs(x)>size/2||Math.abs(z)>size/2)return [];
 const hits=zones.filter(q=>containsBox(q.bbox,x,z)&&q.outer.some(r=>inRing(r,x,z))&&!q.inner.some(r=>inRing(r,x,z))).sort((a,b)=>b.level-a.level||a.area-b.area||a.id.localeCompare(b.id));
 return hits.filter((q,i)=>hits.findIndex(a=>a.level===q.level)===i)
}
export function zoneName(zone,g){
 const name=zone.name,indo=g.lat>=-11&&g.lat<=6&&g.lon>=95&&g.lon<=141;
 if(!indo)return name;
 const prefix=zone.level===7?'Kecamatan':'';
 return prefix&&!/^(kecamatan|kec\.?)\s/i.test(name)?prefix+' '+name:name
}
export function zoneQuery(g){
 const b=bounds(g.lat,g.lon,g.size),tag='["boundary"="administrative"]["admin_level"~"^(6|7|8|9|10)$"]',points=[[g.lat,g.lon],[b[0],b[1]],[b[0],b[3]],[b[2],b[1]],[b[2],b[3]]];
 return '[out:json][timeout:25];'+points.map(([lat,lon],i)=>'is_in('+lat+','+lon+')->.a'+i+';').join('')+'(rel'+tag+'('+b.join(',')+');'+points.map((_,i)=>'rel(pivot.a'+i+')'+tag+';').join('')+');out geom;'
}
const keyFor=g=>[g.lat,g.lon,g.size].join(':');
function readStored(key){try{const raw=localStorage.getItem('rb3-gis-zone-v1:'+key);if(!raw||raw.length>6*1024*1024)return null;const x=JSON.parse(raw);if(Date.now()-x.at>TTL||!Array.isArray(x.zones))return null;return x.zones}catch{return null}}
function remember(key,zones){cache.delete(key);cache.set(key,zones);while(cache.size>4)cache.delete(cache.keys().next().value);return zones}
export function loadZones(g,{request=globalThis.fetch}={}){
 const key=keyFor(g);if(cache.has(key))return Promise.resolve(cache.get(key));if(pending.has(key))return pending.get(key);
 const stored=readStored(key);if(stored)return Promise.resolve(remember(key,stored));
 const job=(async()=>{for(const endpoint of osmProviders(g.lat,g.lon)){
  const ac=new AbortController(),timer=setTimeout(()=>ac.abort(),30000);
  try{const res=await request(endpoint,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded;charset=UTF-8'},body:'data='+encodeURIComponent(zoneQuery(g)),signal:ac.signal});if(!res.ok)continue;
   const raw=await res.text();if(raw.length>16*1024*1024)continue;const zones=decodeZones(JSON.parse(raw),g);if(ac.signal.aborted)continue;
   if(!zones.length)continue;try{const text=JSON.stringify({at:Date.now(),zones});if(text.length<=6*1024*1024)localStorage.setItem('rb3-gis-zone-v1:'+key,text)}catch{}return remember(key,zones);
  }catch{}finally{clearTimeout(timer)}
 }return []})();
 pending.set(key,job);job.finally(()=>pending.delete(key));return job
}
// Stable transitions: two consecutive observations of a different zone, not a timer per frame.
export function createZoneTracker(){
 let current='',candidate='',count=0,initialized=false;
 return {update(next){if(initialized&&next===current){candidate='';count=0;return false}if(candidate!==next){candidate=next;count=1}else count++;if(count<2)return false;current=next;initialized=true;candidate='';count=0;return true},reset(){current=candidate='';count=0;initialized=false}}
}
export function createGISZoneHUD(container){
 const node=document.createElement('div'),title=document.createElement('div'),name=document.createElement('strong'),parent=document.createElement('div');
 node.hidden=true;node.setAttribute('role','status');node.setAttribute('aria-live','polite');
 node.style.cssText='position:absolute;top:calc(max(12px,env(safe-area-inset-top,0px)) + 76px);right:14px;z-index:4;max-width:min(62vw,320px);text-align:right;pointer-events:none;color:white;text-shadow:0 1px 5px #000;box-sizing:border-box;padding:8px 12px;border-right:2px solid #ffd052;background:linear-gradient(270deg,#141926d9,#14192633);border-radius:7px 0 0 7px;overflow-wrap:anywhere';
 title.style.cssText='font:600 10px system-ui;letter-spacing:.14em;color:#ffd052;text-transform:uppercase';name.style.cssText='display:block;font:700 clamp(16px,2.5vw,23px)/1.15 system-ui';parent.style.cssText='font:500 12px system-ui;color:#dce1eb';
 node.append(title,name,parent);container.append(node);
 let key='',generation=0,rows=[],last=-Infinity,until=0,shown=false,dead=false;const tracker=createZoneTracker();
 function reset(){generation++;key='';rows=[];last=-Infinity;until=0;tracker.reset();shown=false;node.hidden=true}
 return {update(g,position,t,active,mapKey=''){
  if(dead)return;
  if(!g||!active||!position){if(key)reset();return}
  const next=mapKey+'|'+keyFor(g);if(next!==key){reset();key=next;const gen=generation;loadZones(g).then(z=>{if(!dead&&generation===gen)rows=z}).catch(()=>{})}
  if(!rows.length)return;
  if(t-last>=300){last=t;const found=zonesAt(rows,position.x,position.z,g.size),primary=found[0],signature=found.map(q=>q.id).join('/');
   if(tracker.update(signature)){shown=!!primary;if(primary){name.textContent=zoneName(primary,g);parent.textContent=found.slice(1,3).map(q=>zoneName(q,g)).join(' · ');title.textContent='Memasuki';until=t+4000;}node.hidden=!shown}
  }
  if(shown&&t>=until&&title.textContent!=='Wilayah')title.textContent='Wilayah';
 },dispose(){dead=true;reset();node.remove()}}
}
