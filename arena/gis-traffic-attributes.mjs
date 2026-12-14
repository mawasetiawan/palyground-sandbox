// GIS-derived coordinates. Build once per dataset/settings; gameplay only selects points.
import {gisRouteRow,gisRoadProfile,gradedTerrain,gisSettings} from './gis-surface-policy.mjs?v=0.4.61';
import {detectJunctions} from './road-junctions.mjs?v=0.4.21';
import {trafficPaths} from './route-traffic-policy.mjs?v=0.4.07';
import {heightAt} from './world-gis.mjs?v=0.4.16';
const cache=new WeakMap(),clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const CROSSWALK_MAX_GAP=100;
export function stationPath(points){const segs=[];let length=0;for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],dx=b[0]-a[0],dz=b[2]-a[2],len=Math.hypot(dx,dz);if(len<.001)continue;segs.push({a,b,len,start:length,ux:dx/len,uz:dz/len});length+=len}return {segs,length}}
export function stationSample(path,s){if(!path.segs.length)return null;s=clamp(s,0,path.length);let lo=0,hi=path.segs.length-1;while(lo<hi){const mid=(lo+hi)>>1;if(path.segs[mid].start+path.segs[mid].len<s)lo=mid+1;else hi=mid}const a=path.segs[lo],t=clamp((s-a.start)/a.len,0,1);return {x:a.a[0]+(a.b[0]-a.a[0])*t,y:a.a[1]+(a.b[1]-a.a[1])*t,z:a.a[2]+(a.b[2]-a.a[2])*t,ux:a.ux,uz:a.uz,angle:Math.atan2(a.ux,a.uz),s,segment:lo}}
export function segmentDistance(p,a,b){const dx=b[0]-a[0],dz=b[2]-a[2],t=clamp(((p.x-a[0])*dx+(p.z-a[2])*dz)/(dx*dx+dz*dz||1),0,1);return Math.hypot(p.x-a[0]-dx*t,p.z-a[2]-dz*t)}
function random(s){let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return (h>>>0)/4294967296}
function spatial(cell=32){const bins=new Map(),large=[];const keys=(x,z,X,Z)=>{const a=Math.floor(x/cell),b=Math.floor(z/cell),c=Math.floor(X/cell),d=Math.floor(Z/cell);if((c-a+1)*(d-b+1)>4096)return null;const out=[];for(let i=a;i<=c;i++)for(let j=b;j<=d;j++)out.push(i+','+j);return out};return {add(e,x,z,X,Z){const ks=keys(x,z,X,Z);if(!ks){large.push(e);return}for(const k of ks){if(!bins.has(k))bins.set(k,[]);bins.get(k).push(e)}},near(p,r=0){const out=new Set(large);for(const k of keys(p.x-r,p.z-r,p.x+r,p.z+r)||[])for(const e of bins.get(k)||[])out.add(e);return [...out]}}}
export function buildGISAttributes(rows,nodes,terrain=null){
 const roads=spatial(),junctions=spatial(),crossIndex=spatial(),byRoad=new Map(),crosswalks=[];
 const yAt=p=>terrain?heightAt(terrain,p.x,p.z):p.y;
 for(const row of rows){if(!row.road?.enabled)continue;const half=row.road.width/2;for(const s of stationPath(row.points).segs){const e={id:row.id,half,a:s.a,b:s.b};roads.add(e,Math.min(s.a[0],s.b[0])-half,Math.min(s.a[2],s.b[2])-half,Math.max(s.a[0],s.b[0])+half,Math.max(s.a[2],s.b[2])+half)}}
 for(const j of nodes){const [x,,z]=j.position,reach=Math.max(...j.arms.map(a=>a.width/2))+3;junctions.add({x,z,reach,id:j.id},x-reach,z-reach,x+reach,z+reach)}
 const nearJ=(p,extra=0)=>junctions.near(p,extra).some(j=>dist(p,j)<j.reach+extra);
 const roadHits=(p,margin=0)=>roads.near(p,margin).filter(s=>segmentDistance(p,s.a,s.b)<s.half+margin);
 for(const row of rows){const half=row.road.width/2,path=stationPath(row.points),t=row.traffic||{},paths=trafficPaths(row.points,row.closed,t,row.road),vehicle=[],pedestrian=[],zebra=[],used=[];if(!path.length)continue;
 if(terrain){const drape=points=>points.map(([x,y,z])=>[x,heightAt(terrain,x,z),z]);paths.vehicle=drape(paths.vehicle);paths.vehicleLanes=paths.vehicleLanes.map(l=>({...l,points:drape(l.points)}));paths.pedestrian=paths.pedestrian.map(drape)}
 // Candidate crossings outside junction cores, straight enough for all stripe corners.
 const candidates=[];if(row.road.width>=2&&t.pedestrianEnabled!==false&&t.pedestrianSide!=='left'&&t.pedestrianSide!=='right')for(let s=3;s<=path.length-3;s+=2){const p=stationSample(path,s),a=stationSample(path,s-1.5),b=stationSample(path,s+1.5);if(a.ux*b.ux+a.uz*b.uz<.985||nearJ(p,1.6))continue;const nx=-p.uz,nz=p.ux,reach=Math.max(half+.45,t.pedestrianOffset||0),ends=[-1,1].map(sign=>({x:p.x+nx*reach*sign,y:p.y,z:p.z+nz*reach*sign}));if(ends.some(q=>roadHits(q,.2).length)||[-1,0,1].some(k=>roadHits({x:p.x+nx*half*k,z:p.z+nz*half*k},.12).some(q=>q.id!==row.id)))continue;
 const near=junctions.near(p,28).filter(j=>dist(p,j)<=28),priority=near.length&&random(row.id+':junction:'+Math.floor(s/10))<.7?2:random(row.id+':'+s);candidates.push({...p,nx,nz,reach,ends,priority})}
 // One safe crossing per <=100 m station window; prefer a junction approach, with deterministic optional extra.
 const choose=(list)=>list.slice().sort((a,b)=>b.priority-a.priority||a.s-b.s)[0];
 const insert=p=>{if(!p||used.some(s=>Math.abs(p.s-s)<12))return;const id=row.id+':z:'+Math.round(p.s*10),q={id,roadId:row.id,x:p.x,y:yAt(p),z:p.z,ux:p.ux,uz:p.uz,nx:p.nx,nz:p.nz,width:row.road.width,length:2.6,reach:p.reach,s:p.s,ends:p.ends.map(e=>({...e,y:yAt(e)}))};used.push(p.s);zebra.push(q);crosswalks.push(q);const e=p.reach+2;crossIndex.add(q,p.x-e,p.z-e,p.x+e,p.z+e)};
 const windows=Math.max(1,Math.ceil(path.length/80)),window=path.length/windows;for(let i=0;i<windows;i++){const list=candidates.filter(p=>p.s>=i*window&&p.s<(i+1)*window);const center=(i+.5)*window;const safe=list.filter(p=>Math.abs(p.s-center)<=20);insert(choose(safe.length?safe:list));if(random(row.id+':extra:'+i)<.25)insert(choose(list.filter(p=>used.every(s=>Math.abs(p.s-s)>=20))))}
 // Fill residual gaps where valid candidates exist. No fabricated crossing on unsafe curves.
 for(let pass=0;pass<3;pass++){const stations=[0,...used.slice().sort((a,b)=>a-b),path.length];let changed=false;for(let i=1;i<stations.length;i++){if(stations[i]-stations[i-1]<=CROSSWALK_MAX_GAP)continue;const mid=(stations[i]+stations[i-1])/2,p=candidates.filter(q=>q.s>stations[i-1]+12&&q.s<stations[i]-12).sort((a,b)=>Math.abs(a.s-mid)-Math.abs(b.s-mid))[0];if(p){insert(p);changed=true}}if(!changed)break}
 const sampleLane=(lane,points,gap,isCar)=>{const lp=stationPath(points);if(lp.length<2)return;const n=Math.max(1,Math.floor(lp.length/gap)),stride=lp.length/n;for(let i=0;i<n;i++){const p=stationSample(lp,(i+.5)*stride);if(nearJ(p,isCar?3:.6)||zebra.some(q=>dist(p,q)<(isCar?5:2.2)))continue;const hits=roadHits(p,isCar?0:.28);if(isCar?(!hits.some(q=>q.id===row.id)||hits.some(q=>q.id!==row.id)):hits.length)continue;const q={id:row.id+':'+lane+':'+i,x:p.x,y:yAt(p),z:p.z,angle:p.angle,lane,s:p.s};(isCar?vehicle:pedestrian).push(q)}};
 for(const lane of paths.vehicleLanes)sampleLane(lane.id,lane.points,Math.max(6,t.spawn?.spacing||6),true);
 paths.pedestrian.forEach((points,i)=>sampleLane(row.id+':'+i,points,Math.max(2,t.pedestrianSpawn?.spacing||3),false));
 byRoad.set(row.id,{vehicle,pedestrian,zebra,paths});
 }
 return {byRoad,crosswalks,roadHits,crossNear:p=>crossIndex.near(p,25)};
}
export function preparedGISRoads(dataset,settings){if(!dataset)return null;settings=gisSettings(settings);const key=JSON.stringify(settings),old=cache.get(dataset);if(old?.key===key)return old;const source=dataset.roads||[],nodes=source.length?detectJunctions(source.map(r=>({...r,road:gisRoadProfile(r.road,settings)})),{terrain:true}):[],fixed=new Set(nodes.map(n=>Math.round(n.position[0]*10)+','+Math.round(n.position[2]*10))),g=gradedTerrain(dataset.gis,source,settings),rows=source.map(r=>{const row=gisRouteRow(r,dataset.gis,settings,fixed);return {...row,gisTerrain:g,points:row.points.map(([x,y,z])=>[x,heightAt(g,x,z),z])}}),attributes=buildGISAttributes(rows,nodes,g);for(const row of rows)row.spawnAttributes=attributes.byRoad.get(row.id);const result={key,rows,g,nodes,attributes};cache.set(dataset,result);return result}
export function nearbySpawnPoints(points,observers,min=12,max=125,limit=24){return (points||[]).map(p=>({...p,d:observers.reduce((d,q)=>Math.min(d,dist(p,q)),Infinity)})).filter(p=>p.d>=min&&p.d<=max).sort((a,b)=>a.d-b.d||a.id.localeCompare(b.id)).slice(0,limit)}
export function inCrosswalk(p,q,margin=.2){const x=p.x-q.x,z=p.z-q.z;return Math.abs(x*q.ux+z*q.uz)<=q.length/2+margin&&Math.abs(x*q.nx+z*q.nz)<=q.reach+margin}
function allowedStep(attributes,a,b){const before=attributes.roadHits(a),after=attributes.roadHits(b);if(!after.length)return true;const crossings=attributes.crossNear(b);if(after.every(r=>crossings.some(q=>q.roadId===r.id&&inCrosswalk(b,q))))return true;
 // Already displaced onto asphalt: permit only movement towards the closest edge, never deeper.
 if(before.length&&after.every(r=>before.some(q=>q.id===r.id))){const depth=(p,h)=>Math.max(0,...h.map(q=>q.half-segmentDistance(p,q.a,q.b)));return depth(b,after)<depth(a,before)-.0001}return false
}
export function pedestrianMoveAllowed(attributes,a,b){if(!attributes)return true;const n=Math.max(1,Math.ceil(dist(a,b)/.25));let previous=a;for(let i=1;i<=n;i++){const t=i/n,q={x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t};if(!allowedStep(attributes,previous,q))return false;previous=q}return true}
export function zebraTriangles(q){const out=[],w=q.width-.22;if(w<=0)return out;const n=Math.max(3,Math.floor(w/.55)),stride=w/n,point=(a,b)=>[q.x+q.ux*a+q.nx*b,q.y,q.z+q.uz*a+q.nz*b];for(let i=0;i<n;i++){const b=-w/2+i*stride,a=b+stride*.6,L=-q.length/2,R=q.length/2;out.push(point(L,b),point(L,a),point(R,a),point(L,b),point(R,a),point(R,b))}return out}

// Select existing baked points; retain authored per-road count for small maps.
export function initialGISSpawnGroups(points,count){const n=Math.min(points.length,Math.max(1,count||1));if(!n)return [];const out=[];for(let i=0;i<n;i++){const k=Math.min(points.length-1,Math.floor((i+.5)*points.length/n));out.push([points[k],...points.slice(Math.max(0,k-4),k).reverse(),...points.slice(k+1,k+5)])}return out}
const crossings=new WeakMap();
export function crossingInput(attributes,p,profile,base,now,probe,items,random=Math.random){
 if(!attributes||!p.aiSource||p.possession||p.hp<=0||p.prone||p.flying)return null;
 let s=crossings.get(p);if(!s){s={next:0,last:null,active:null};crossings.set(p,s)}
 if(p.action==='hit_reaction'&&now<p.actionUntil){s.active=null;return null}
 if(s.active&&now>s.active.until){s.active=null;s.next=now+10000}
 if(!s.active&&now>=s.next){s.next=now+1800;let best=null;
 for(const q of attributes.crossNear(p)){if(profile.routeId&&profile.routeId!==q.roadId||q.id===s.last)continue;for(let i=0;i<2;i++){const d=dist(p,q.ends[i]);if(d<3.5&&(!best||d<best.d))best={q,i,d}}}
 if(best){s.last=best.q.id;s.next=now+12000;if(random()<.35)s.active={...best,phase:'approach',until:now+20000}}else s.last=null
 }
 const a=s.active;if(!a)return null;
 const from=a.q.ends[a.i],to=a.q.ends[1-a.i];let goal=a.phase==='approach'?from:to;
 if(dist(p,goal)<.28){if(a.phase==='approach'){a.phase='wait';goal=from}else if(a.phase==='cross'){s.active=null;s.next=now+15000;const lanes=attributes.byRoad.get(a.q.roadId)?.paths?.pedestrian;if(p.streamProfile&&profile.routeId===a.q.roadId&&lanes?.length===2){const d0=Math.min(...stationPath(lanes[0]).segs.map(s=>segmentDistance(to,s.a,s.b))),d1=Math.min(...stationPath(lanes[1]).segs.map(s=>segmentDistance(to,s.a,s.b)));p.streamProfile={...p.streamProfile,routeLane:a.q.roadId+':'+(d0<d1?0:1)}}return null}}
 if(a.phase==='wait'){const danger=Object.values(items||{}).some(o=>o.kind==='constraint'&&Math.hypot(o.vx||0,o.vz||0)>.6&&dist(o,a.q)<12&&((a.q.x-o.x)*(o.vx||0)+(a.q.z-o.z)*(o.vz||0))>0);if(danger){p.aiState='wait_crosswalk';return {...base,x:0,z:0,walk:true}}a.phase='cross';goal=to}
 const d=dist(p,goal),x=d?(goal.x-p.x)/d:0,z=d?(goal.z-p.z)/d:0;const free=probe?probe(p,x,z):1;p.aiState=a.phase==='cross'?'cross_zebra':'approach_zebra';return {...base,x:free>.1?x:0,z:free>.1?z:0,walk:true}
}
