// Administrative zone overlay. OSM relations are downloaded once per map, never per position.
import {bounds,localPoint,osmProviders} from './world-gis.mjs?v=0.4.21';
const MAX_VERTICES=180000,TTL=7*86400000,cache=new Map(),pending=new Map();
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
// Persist only closed, named polygons; never invent boundaries from point labels.
const indonesia=g=>g.lat>=-11&&g.lat<=6&&g.lon>=95&&g.lon<=141;
export function normalizeZones(raw,g){
 if(raw===undefined)return undefined;if(!Array.isArray(raw)||raw.length>400)throw Error('Invalid GIS zone list');
 const seen=new Set();let vertices=0;const result=[],half=g.size/2;
 for(const q of raw){if(!q||typeof q.id!=='string'||!q.id||q.id.length>80||seen.has(q.id)||typeof q.name!=='string'||!q.name.trim()||!Number.isInteger(q.level)||q.level<5||q.level>11||!Array.isArray(q.outer)||!q.outer.length||!Array.isArray(q.inner))throw Error('Invalid GIS zone');
  const rings=rows=>rows.map(r=>{vertices+=r?.length||0;if(vertices>MAX_VERTICES||!Array.isArray(r)||r.length<4||r.some(p=>!Array.isArray(p)||p.length!==2||p.some(v=>!Number.isFinite(v)||Math.abs(v)>4e7))||!same(r[0],r.at(-1)))throw Error('Invalid GIS zone ring');return r.map(p=>p.slice())});
  const outer=rings(q.outer),inner=rings(q.inner),bbox=box(outer),area=outer.reduce((n,p)=>n+ringArea(p),0)-inner.reduce((n,p)=>n+ringArea(p),0);if(area<=0)throw Error('Invalid GIS zone area');seen.add(q.id);
  if(bbox[0]>half||bbox[1]>half||bbox[2]<-half||bbox[3]<-half)continue;
  result.push({id:q.id,name:q.name.trim().slice(0,120),level:q.level,kind:q.kind==='named'?'named':'administrative',...(typeof q.designation==='string'?{designation:q.designation.slice(0,50)}:{}),outer,inner,bbox,area});
 }return result
}
export function decodeZones(doc,g){
 if(doc?.remark||doc?.error||!Array.isArray(doc?.elements))throw Error('Incomplete OSM zone response');
 let vertices=0;const zones=[],seen=new Set(),half=g.size/2;
 const ordered=doc.elements.slice().sort((a,b)=>(b.tags?.boundary==='administrative')-(a.tags?.boundary==='administrative')||Number(a.tags?.admin_level||11)-Number(b.tags?.admin_level||11));
 for(const r of ordered){
  const tags=r.tags||{},admin=tags.boundary==='administrative',level=admin?Number(tags.admin_level):11,name=String(tags['name:id']||tags.name||'').trim().slice(0,120),id=r.type+'/'+r.id;
  const named=!admin&&(/^(village|hamlet|suburb|quarter|neighbourhood|locality)$/.test(tags.place||'')||/^(residential|commercial|industrial|retail|recreation_ground)$/.test(tags.landuse||''));
  if(!['relation','way'].includes(r.type)||!name||(!admin&&!named)||!Number.isInteger(level)||level<(indonesia(g)?5:6)||level>11||seen.has(id))continue;
  const outer=[],inner=[];let valid=true,cost=0;
  for(const member of r.type==='way'?[{type:'way',role:'outer',geometry:r.geometry}]:(r.members||[])){
   if(member.type!=='way'||!['outer','inner',''].includes(member.role||''))continue;
   if(!Array.isArray(member.geometry)||member.geometry.length<2||member.geometry.some(p=>!Number.isFinite(p.lat)||!Number.isFinite(p.lon))){valid=false;break}
   cost+=member.geometry.length;if(vertices+cost>MAX_VERTICES){valid=false;break}
   (member.role==='inner'?inner:outer).push(member.geometry.map(p=>[p.lon,p.lat]));
  }
  if(!valid||!outer.length)continue;
  const o=joinRings(outer),h=joinRings(inner);if(!o||!h)continue;
  const project=ring=>ring.map(([lon,lat])=>localPoint(lat,lon,g.lat,g.lon)),out=o.map(project),holes=h.map(project),bbox=box(out);
  if(bbox[0]>half||bbox[1]>half||bbox[2]<-half||bbox[3]<-half)continue;
  const area=out.reduce((n,p)=>n+ringArea(p),0)-holes.reduce((n,p)=>n+ringArea(p),0);if(area<=0)continue;
  vertices+=cost;seen.add(id);zones.push({id,name,level,kind:admin?'administrative':'named',designation:tags.designation||tags.place||'',outer:out,inner:holes,bbox,area});
  if(zones.length>=400)break;
 }return normalizeZones(zones,g)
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
 const name=zone.name;if(!indonesia(g)||zone.kind==='named')return name;
 if(/^(kecamatan|kec\.?|desa|kelurahan|kel\.?|kampung|dusun|rw|rt|kabupaten|kab\.?|kota)\s/i.test(name))return name;
 const prefix=zone.level===6?'Kecamatan':zone.level===7?(/kelurahan/i.test(zone.designation||'')?'Kelurahan':/desa/i.test(zone.designation||'')?'Desa':''):'';
 return prefix?prefix+' '+name:name
}
export function zoneQuery(g,{named=true}={}){
 const b=bounds(g.lat,g.lon,g.size),bb=b.join(','),tag='["boundary"="administrative"]["admin_level"~"^('+(indonesia(g)?'5|6|7|8':'6|7|8|9|10')+')$"]',points=[[g.lat,g.lon],[b[0],b[1]],[b[0],b[3]],[b[2],b[1]],[b[2],b[3]]];
 const extra=named?['["name"]["place"~"^(village|hamlet|suburb|quarter|neighbourhood|locality)$"]','["name"]["landuse"~"^(residential|commercial|industrial|retail|recreation_ground)$"]'].map(t=>'way'+t+'('+bb+');rel'+t+'('+bb+');').join(''):'';
 return '[out:json][timeout:25];'+points.map(([lat,lon],i)=>'is_in('+lat+','+lon+')->.a'+i+';').join('')+'(rel'+tag+'('+bb+');way'+tag+'('+bb+');'+points.map((_,i)=>'rel(pivot.a'+i+')'+tag+';').join('')+extra+');out geom;'
}
const keyFor=g=>[g.lat,g.lon,g.size].join(':');
function readStored(key){try{const raw=localStorage.getItem('rb3-gis-zone-v2:'+key);if(!raw||raw.length>6*1024*1024)return null;const x=JSON.parse(raw);if(Date.now()-x.at>TTL||!Array.isArray(x.zones))return null;return x.zones}catch{return null}}
function remember(key,zones){cache.delete(key);cache.set(key,zones);while(cache.size>4)cache.delete(cache.keys().next().value);return zones}
export function loadZones(g,{request=globalThis.fetch,signal}={}){
 const key=keyFor(g);if(cache.has(key))return Promise.resolve(cache.get(key));if(pending.has(key))return pending.get(key);
 const stored=readStored(key);if(stored)try{return Promise.resolve(remember(key,normalizeZones(stored,g)))}catch{}
 const job=(async()=>{for(const [i,endpoint] of osmProviders(g.lat,g.lon).entries()){if(signal?.aborted)return [];
  const ac=new AbortController(),abort=()=>ac.abort(),timer=setTimeout(abort,30000);signal?.addEventListener('abort',abort,{once:true});
  try{const res=await request(endpoint,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded;charset=UTF-8'},body:'data='+encodeURIComponent(zoneQuery(g,{named:i===0})),signal:ac.signal});if(!res.ok)continue;
   const raw=await res.text();if(raw.length>16*1024*1024)continue;const zones=decodeZones(JSON.parse(raw),g);if(ac.signal.aborted)continue;
   if(!zones.length)continue;try{const text=JSON.stringify({at:Date.now(),zones});if(text.length<=6*1024*1024)localStorage.setItem('rb3-gis-zone-v2:'+key,text)}catch{}return remember(key,zones);
  }catch{}finally{clearTimeout(timer);signal?.removeEventListener('abort',abort)}
 }return []})();
 pending.set(key,job);job.finally(()=>pending.delete(key));return job
}
// Stable transitions: two consecutive observations of a different zone, not a timer per frame.
export function createZoneTracker(){
 let current='',candidate='',count=0,initialized=false;
 return {update(next){if(initialized&&next===current){candidate='';count=0;return false}if(candidate!==next){candidate=next;count=1}else count++;if(count<2)return false;current=next;initialized=true;candidate='';count=0;return true},reset(){current=candidate='';count=0;initialized=false}}
}
export function zoneHUDLabels(found,g){const primary=found[0];if(!primary)return {name:'',village:'',parent:''};const name=zoneName(primary,g),village=indonesia(g)?found.find(q=>q.kind!=='named'&&q.level===7)||found.find(q=>q.kind==='named'&&/^(village|hamlet)$/.test(q.designation||'')):null,villageName=village&&village.id!==primary.id?zoneName(village,g):'';const parent=found.slice(1).filter(q=>q.id!==village?.id).map(q=>zoneName(q,g)).filter((n,i,a)=>n!==name&&n!==villageName&&a.indexOf(n)===i).slice(0,3).join(' · ');return {name,village:villageName,parent}}
export function createGISZoneNode(doc=document,{preview=false}={}){
 const node=doc.createElement('div'),title=doc.createElement('div'),name=doc.createElement('strong'),village=doc.createElement('div'),parent=doc.createElement('div');
 node.className='rb3-gis-area-name';node.hidden=!preview;node.setAttribute('role','status');node.setAttribute('aria-live','polite');
 node.style.cssText='position:absolute;top:calc(max(12px,env(safe-area-inset-top,0px)) + 76px);right:14px;z-index:4;max-width:min(62vw,320px);text-align:right;pointer-events:none;color:white;text-shadow:0 1px 5px #000;box-sizing:border-box;padding:8px 12px;border-right:2px solid #ffd052;background:linear-gradient(270deg,#141926d9,#14192633);border-radius:7px 0 0 7px;overflow-wrap:anywhere';
 title.style.cssText='font:600 10px system-ui;letter-spacing:.14em;color:#ffd052;text-transform:uppercase';name.style.cssText='display:block;font:700 clamp(16px,2.5vw,23px)/1.15 system-ui';village.className='rb3-gis-village-name';village.style.cssText='font:600 13px system-ui;color:#f0f1f5';village.hidden=true;parent.style.cssText='font:500 12px system-ui;color:#dce1eb';
 node.append(title,name,village,parent);if(preview){title.textContent='Memasuki';name.textContent='Kawasan Permukiman';village.textContent='Desa Sumberpasir';village.hidden=false;parent.textContent='Kecamatan Pakis · Kabupaten Malang';node.removeAttribute('aria-live')}return {node,title,name,village,parent}
}
export function createGISZoneHUD(container){
 const {node,title,name,village,parent}=createGISZoneNode(container.ownerDocument);container.append(node);
 let key='',generation=0,rows=[],last=-Infinity,until=0,shown=false,dead=false,attempts=0,retryAt=0,loading=false,storedApplied=false;const tracker=createZoneTracker();
 function reset(){generation++;key='';rows=[];last=-Infinity;until=0;attempts=0;retryAt=0;loading=false;storedApplied=false;tracker.reset();shown=false;node.hidden=true}
 return {update(g,position,t,active,mapKey='',storedZones){
  if(dead)return;
  if(!g||!active||!position){if(key)reset();return}
  const next=mapKey+'|'+keyFor(g);if(next!==key){reset();key=next}if(!storedApplied&&Array.isArray(storedZones)&&storedZones.length){storedApplied=true;rows=storedZones;tracker.reset()}if(!rows.length&&!loading&&attempts<3&&t>=retryAt){loading=true;attempts++;const gen=generation;loadZones(g).then(z=>{if(!dead&&generation===gen&&!storedApplied)rows=z}).catch(()=>{}).finally(()=>{if(generation===gen){loading=false;retryAt=t+45000}})}
  if(!rows.length)return;
  if(t-last>=300){last=t;const found=zonesAt(rows,position.x,position.z,g.size),primary=found[0],signature=found.map(q=>q.id).join('/');
   if(tracker.update(signature)){shown=!!primary;if(primary){const labels=zoneHUDLabels(found,g);name.textContent=labels.name;village.textContent=labels.village;village.hidden=!labels.village;parent.textContent=labels.parent;title.textContent='Memasuki';until=t+4000;}node.hidden=!shown}
  }
  if(shown&&t>=until&&title.textContent!=='Wilayah')title.textContent='Wilayah';
 },dispose(){dead=true;reset();node.remove()}}
}
