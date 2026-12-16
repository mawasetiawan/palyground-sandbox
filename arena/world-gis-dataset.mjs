import {normalizeZones} from './gis-zone-hud.mjs?v=0.4.78-r3';
import {preparedGISRoads} from './gis-traffic-attributes.mjs?v=0.4.62';
import {detectJunctions,junctionRadius,junctionExtent} from './road-junctions.mjs?v=0.4.21';
import {gisSettings,smoothGISRoad,smoothGISRoute,gisRoadProfile,gradedTerrain} from './gis-surface-policy.mjs?v=0.4.20';
import {bounds,clipPath,polygonTriangles,heightAt,GIS_MAX_SIZE} from './world-gis.mjs?v=0.4.17';
export const GIS_MAX_BYTES=16*1024*1024;
export const GIS_MAX_ROADS=24000;
export const GIS_MAX_BUILDINGS=48000;
export function normalizeGISRef(ref){
 if(!ref||ref.version!==1||!['local','github'].includes(ref.source)||!/^[a-f0-9]{64}$/.test(ref.hash)||!Number.isFinite(ref.size)||ref.size<12||ref.size>GIS_MAX_SIZE)throw Error('Invalid GIS dataset reference.');
 return {version:1,source:ref.source,hash:ref.hash,size:ref.size}
}
export function normalizeDataset(raw){
 if(raw?.schema!=='roundbox.gis/2')throw Error('Invalid GIS dataset schema');
 const g=raw.gis,roads=raw.roads;
 if(!g||g.version!==1||![17,33,65,129,257].includes(g.n)||!Number.isFinite(g.base))throw Error('Invalid GIS grid.');
 bounds(g.lat,g.lon,g.size);
 if(!Array.isArray(g.heights)||g.heights.length!==g.n*g.n||g.heights.some(v=>!Number.isInteger(v)||v<0||v>100000))throw Error('Invalid GIS heights.');
 if(!Array.isArray(roads)||roads.length>GIS_MAX_ROADS||!Array.isArray(g.buildings)||g.buildings.length>GIS_MAX_BUILDINGS)throw Error('GIS dataset too dense; reduce arena size.');
 const ids=new Set(),h=g.size/2,valid=(v)=>Number.isFinite(v)&&Math.abs(v)<=h+.011;
 const buildings=g.buildings.map(b=>{if(!/^gis\d+$/.test(b.id)||ids.has(b.id)||!Array.isArray(b.points)||b.points.length<3||b.points.length>128||b.points.some(p=>!Array.isArray(p)||p.length!==2||!p.every(valid))||!polygonTriangles(b.points).length)throw Error('Invalid GIS footprint.');ids.add(b.id);return {id:b.id,points:b.points.map(p=>p.slice())}});
 const rows=roads.map(r=>{if(!/^gisroad_\d+_\d+$/.test(r.id)||ids.has(r.id)||!Array.isArray(r.points)||r.points.length<2||r.points.length>32||r.points.some(p=>!Array.isArray(p)||p.length!==3||!valid(p[0])||!valid(p[2])||!Number.isFinite(p[1]))||!Number.isFinite(r.road?.width)||r.road.width<.5||r.road.width>15)throw Error('Invalid GIS road.');ids.add(r.id);return {id:r.id,type:'route',name:String(r.name||'GIS road').slice(0,64),position:[0,0,0],rotation:[0,0,0],scale:[1,1,1],points:r.points.map(p=>[p[0],Math.round(heightAt(g,p[0],p[2])*100)/100,p[2]]),closed:false,smooth:false,road:{enabled:true,width:r.road.width,mark:r.road.mark==='none'?'none':'dashed'}}});
 const zones=normalizeZones(raw.zones,g);
 return {schema:'roundbox.gis/2',...(zones?.length?{zones}:{}),attribution:'© OpenStreetMap contributors (ODbL); Mapzen/AWS Terrain Tiles',license:'https://www.openstreetmap.org/copyright',gis:{version:1,lat:g.lat,lon:g.lon,size:g.size,n:g.n,base:g.base,heights:g.heights.slice(),buildings},roads:rows}
}
export function captureDataset(capture){return normalizeDataset({schema:'roundbox.gis/2',gis:capture.gis,roads:capture.roads,zones:capture.zones})}
export function chunkPlan(dataset,options,overrides={},seamless=false){
 const raw=dataset.gis,prepared=options?preparedGISRoads(dataset,options):null,g=prepared?.g||raw,n=g.n-1,div=Math.max(g.size>500?4:g.size>250?2:1,seamless?Math.ceil(n/128):1,g.size>1000?Math.min(n/4,2**Math.ceil(Math.log2(g.size/400))):1),cells=n/div,size=g.size/div,h=g.size/2,out=[];
 for(let z=0;z<div;z++)for(let x=0;x<div;x++)out.push({id:x+'_'+z,x:x*cells,z:z*cells,cells,minX:-h+x*size,minZ:-h+z*size,maxX:-h+(x+1)*size,maxZ:-h+(z+1)*size,roads:[],buildings:[]});
 const coord=v=>Math.max(0,Math.min(div-1,Math.floor((v+h)/size)));
 const settings=options?gisSettings(options):null,nodes=prepared?.nodes||[];out.junctions=nodes;const fixed=new Set(nodes.map(n=>Math.round(n.position[0]*10)+','+Math.round(n.position[2]*10)));for(const raw of dataset.roads){const r=settings?{...raw,road:gisRoadProfile(raw.road,settings),points:smoothGISRoute(raw,dataset.gis,settings,fixed)}:raw;
 const padding=seamless?15+2*Math.max(1.5,...Object.values(overrides||{})):0,x0=coord(Math.min(...r.points.map(p=>p[0]))-padding),x1=coord(Math.max(...r.points.map(p=>p[0]))+padding),z0=coord(Math.min(...r.points.map(p=>p[2]))-padding),z1=coord(Math.max(...r.points.map(p=>p[2]))+padding);
 for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){const c=out[z*div+x],cx=(c.minX+c.maxX)/2,cz=(c.minZ+c.maxZ)/2;
 const lines=clipPath(r.points.map(p=>[p[0]-cx,p[2]-cz]),size/2+padding);let part=0,fromSeg=0;
 const station=p=>{let best=Infinity,at=0,sum=0,chosen=0;for(let i=1;i<r.points.length;i++){const a=r.points[i-1],b=r.points[i],dx=b[0]-a[0],dz=b[2]-a[2],len=Math.hypot(dx,dz);if(len<1e-8)continue;const u=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[2]-a[2])*dz)/(len*len))),dist=Math.hypot(p[0]-a[0]-dx*u,p[2]-a[2]-dz*u);if(i>=fromSeg&&dist<best){best=dist;at=sum+u*len;chosen=i}sum+=len}fromSeg=chosen;return at};
 for(const line of lines){const points=line.map(([a,b])=>{const X=a+cx,Z=b+cz;return [X,heightAt(g,X,Z),Z]});if(points.length<2)continue;
 // A centerline exactly on an internal east/south edge belongs to the next chunk.
 if(!seamless&&(x<div-1&&points.every(p=>Math.abs(p[0]-c.maxX)<.011)||z<div-1&&points.every(p=>Math.abs(p[2]-c.maxZ)<.011)))continue;
 c.roads.push({...r,id:r.id+'_c'+c.id+'_'+part++,points,...(seamless?{markDistanceOffset:station(points[0])}:{})})}
 }}
 for(const q of prepared?.attributes.crosswalks||[]){const c=out[coord(q.z)*div+coord(q.x)];(c.crosswalks??=[]).push(q);const e=q.reach+2;for(let z=coord(q.z-e);z<=coord(q.z+e);z++)for(let x=coord(q.x-e);x<=coord(q.x+e);x++)(out[z*div+x].crosswalkClips??=[]).push(q)}
 for(const b of g.buildings){const x=b.points.reduce((s,p)=>s+p[0],0)/b.points.length,z=b.points.reduce((s,p)=>s+p[1],0)/b.points.length,c=out[coord(z)*div+coord(x)];c.buildings.push(b)}
 for(const j of nodes){const [x,,z]=j.position,e=seamless?junctionExtent(j,junctionRadius(j,overrides,1.5)):0;for(let iz=coord(z-e);iz<=coord(z+e);iz++)for(let ix=coord(x-e);ix<=coord(x+e);ix++){const c=out[iz*div+ix];(c.junctions??=[]).push(j)}}
 for(const c of out){c.bounds=[c.minX,c.minZ,c.maxX,c.maxZ];for(const b of c.buildings)for(const [x,z] of b.points){c.bounds[0]=Math.min(c.bounds[0],x);c.bounds[1]=Math.min(c.bounds[1],z);c.bounds[2]=Math.max(c.bounds[2],x);c.bounds[3]=Math.max(c.bounds[3],z)}for(const j of c.junctions||[]){const e=junctionExtent(j,junctionRadius(j,overrides,1.5)),[x,,z]=j.position;c.bounds[0]=Math.min(c.bounds[0],x-e);c.bounds[1]=Math.min(c.bounds[1],z-e);c.bounds[2]=Math.max(c.bounds[2],x+e);c.bounds[3]=Math.max(c.bounds[3],z+e)}}
 return out
}
export function terrainStep(distance,current=1){if(current===1)return distance>210?4:distance>95?2:1;if(current===2)return distance<75?1:distance>210?4:2;return distance<75?1:distance<175?2:4}
