import {brushOnlyTerrain} from './procedural-district/brush-policy.mjs';
import {brushLayers} from './procedural-district/brush-policy.mjs';
import {populationSettings} from './population-stream-policy.mjs?v=0.4.97';
import {routeSamples} from './route-sampling.mjs';
import {biomeSettings} from './procedural-biome/points.mjs';
import {districtDataset,districtActorSignature} from './procedural-building/district.mjs';
import {buildingSettings,prepareBuildingTerrain,protectedBuildingSignature} from './procedural-building/world.mjs';
import {grassSettings} from './gis-grass-policy.mjs?v=0.4.63';
import {applyBuildingFoundations,foundationSignature} from './building-foundation.mjs?v=0.4.61';
import {checkedSnapY} from './actor-position-limits.mjs?v=0.4.41';
import {normalizeTraffic} from './route-traffic-policy.mjs?v=0.4.11';
import {normalizeRoad} from './road-network.mjs?v=0.3.64';
import {detectJunctions,junctionThrough} from './road-junctions.mjs?v=0.4.31';
import {heightAt} from './world-gis.mjs?v=0.4.16';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),number=(v,d,a,b)=>typeof v==='number'&&Number.isFinite(v)?clamp(v,a,b):d;
export const GIS_ROAD_CLASSES=['village','road','main','highway'];
export const DEFAULT_ROAD_LAYER_ORDER=['highway','main','road','village'];
export function roadLayerOrder(raw){const order=Array.isArray(raw)?[...new Set(raw.filter(k=>GIS_ROAD_CLASSES.includes(k)))]:[];return [...order,...DEFAULT_ROAD_LAYER_ORDER.filter(k=>!order.includes(k))]}
export function moveRoadLayer(raw,key,step){const order=roadLayerOrder(raw),i=order.indexOf(key),j=i+step;if(i<0||j<0||j>=order.length)return order;[order[i],order[j]]=[order[j],order[i]];return order}
const classColors=['#8b7655','#34383e','#3c4149','#30343b'];
export function gisRoadClass(width,limits=[3,6,9]){return width<limits[0]?'village':width<limits[1]?'road':width<limits[2]?'main':'highway'}
export function gisRoadStyles(raw={}){const out={};for(const [i,k] of GIS_ROAD_CLASSES.entries()){const v=raw?.[k]||{},road=normalizeRoad({color:classColors[i],mark:i===0?'none':'dashed',...v,enabled:true});out[k]={color:road.color,texture:road.texture,tile:road.tile,mark:road.mark,...(v.widthMode==='fixed'?{widthMode:'fixed',width:number(v.width, [2,4.5,7.5,10.5][i],.5,15)}:{}),...(typeof v.widthMultiplier==='number'?{widthMultiplier:number(v.widthMultiplier,1,.5,2)}:{}),...Object.fromEntries(['markColor','markWidth','dash','gap','clearance','roughness','metallic','sideOffset'].filter(k=>Object.hasOwn(v,k)).map(k=>[k,road[k]])),...(v.traffic?{traffic:(()=>{const t=normalizeTraffic(v.traffic);if(typeof v.traffic.pedestrianOffset!=='number')delete t.pedestrianOffset;return t})()}:{})}}return out}
export function gisRoadProfile(raw,settings){const c=gisSettings(settings);if(raw.brushLayer){const kind=GIS_ROAD_CLASSES.includes(raw.brushKind)?raw.brushKind:'road';return {...raw,...normalizeRoad({...raw,enabled:true}),layerKey:kind,layerPriority:3-c.roadLayerOrder.indexOf(kind)}}const sourceWidth=clamp(raw.width*c.roadWidth,.5,15),kind=gisRoadClass(sourceWidth,c.roadLimits),style=c.roadStyles[kind],width=style.widthMode==='fixed'?style.width:clamp(sourceWidth*(style.widthMultiplier??1),.5,15),layerPriority=3-c.roadLayerOrder.indexOf(kind);return {...raw,width,layerKey:kind,layerPriority,...(c.classifyRoads?{color:style.color,texture:style.texture,tile:style.tile,mark:raw.mark==='none'?'none':style.mark,...Object.fromEntries(['markColor','markWidth','dash','gap','clearance','roughness','metallic','sideOffset'].filter(k=>Object.hasOwn(style,k)).map(k=>[k,style[k]]))}:{}),enabled:true}}
export function gisRoadTraffic(raw={}){const out={};if(!raw||typeof raw!=='object'||Array.isArray(raw))return out;for(const [id,t] of Object.entries(raw)){if(!/^gisroad_(?:\d+|gen_[0-9a-f]+)_\d+$/.test(id)||!t||typeof t!=='object'||Array.isArray(t))continue;const v=normalizeTraffic(t);if(typeof t.pedestrianOffset!=='number')delete v.pedestrianOffset;out[id]=v}return out}
export function gisRouteRow(row,g,settings,fixed=new Set()){const c=gisSettings(settings),road=gisRoadProfile(row.road,c),kind=road.layerKey,style=c.roadStyles[kind];return {...row,road,gisTerrain:g,points:smoothGISRoute(row,g,c,fixed),traffic:normalizeTraffic({...row.traffic,...style.traffic,...c.roadTraffic?.[row.id],...(row.road.mark==='none'&&c.roadTraffic?.[row.id]?.vehicleEnabled!==true&&style.traffic?.spawn?.enabled!==true?{vehicleEnabled:false}:{}),...(!c.roads?{vehicleEnabled:false,pedestrianEnabled:false}:{})},road)}}
export function gisSettings(raw={}){const limits=[number(raw?.roadLimits?.[0],3,1,6),number(raw?.roadLimits?.[1],6,2,10),number(raw?.roadLimits?.[2],9,3,14)];limits[1]=Math.max(limits[0]+.5,limits[1]);limits[2]=Math.max(limits[1]+.5,limits[2]);return {brushLayers:brushLayers(raw?.brushLayers),populationLOD:populationSettings(raw?.populationLOD),proceduralBuildings:buildingSettings(raw?.proceduralBuildings),biome:biomeSettings(raw?.biome),grass:grassSettings(raw?.grass),gradeRoads:raw?.gradeRoads!==false,terrainResolution:[65,129,257,513,1025].includes(raw?.terrainResolution)?raw.terrainResolution:129,roadShoulder:number(raw?.roadShoulder,3,.5,12),roadsideClearance:number(raw?.roadsideClearance,.15,.05,2),classifyRoads:raw?.classifyRoads!==false,roadLayerOrder:roadLayerOrder(raw?.roadLayerOrder),roadLimits:limits,roadStyles:gisRoadStyles(raw?.roadStyles),...(raw?.roadTraffic?{roadTraffic:gisRoadTraffic(raw.roadTraffic)}:{}),areaLift:number(raw?.areaLift,.02,.015,.5),roadGap:number(raw?.roadGap,.025,.015,.5),smoothing:number(raw?.smoothing,.75,0,1),sampleSpacing:number(raw?.sampleSpacing,2,.75,8),roadWidth:number(raw?.roadWidth,1,.5,2),detailDistance:number(raw?.detailDistance,160,50,350),terrainColor:/^#[0-9a-f]{6}$/i.test(raw?.terrainColor||'')?raw.terrainColor:'#788b63',areas:raw?.areas!==false,roads:raw?.roads!==false,...(raw?.snapNormal===true?{snapNormal:true}:{})}}
// Do not expand existing saved map JSON with untouched new default style fields.
export function storedGISSettings(raw={}){const s=gisSettings(raw);for(const k of ['brushLayers','populationLOD','proceduralBuildings','biome','grass','classifyRoads','roadLimits','roadStyles','roadTraffic','roadLayerOrder','gradeRoads','terrainResolution','roadShoulder','roadsideClearance'])if(!Object.hasOwn(raw||{},k))delete s[k];return s}
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t),distance=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2]);
export function smoothGISRoad(points,g,raw,fixed=new Set()){const c=gisSettings(raw),p=points.filter((v,i)=>i===0||distance(v,points[i-1])>1e-5);if(p.length<2)return p;const rounded=[p[0]];
 // Round each interior corner by a bounded quadratic. Endpoints and straight roads remain fixed.
 for(let i=1;i<p.length-1;i++){const a=p[i-1],b=p[i],d=p[i+1],ab=distance(a,b),bd=distance(b,d),cos=((b[0]-a[0])*(d[0]-b[0])+(b[2]-a[2])*(d[2]-b[2]))/(ab*bd);if(fixed.has(Math.round(b[0]*10)+','+Math.round(b[2]*10))||!c.smoothing||cos>.999||cos<-.98){rounded.push(b);continue}const cut=Math.min(ab,bd)*.32*c.smoothing,from=mix(b,a,cut/ab),to=mix(b,d,cut/bd),steps=Math.max(3,Math.min(16,Math.ceil(cut*2/c.sampleSpacing)));rounded.push(from);for(let j=1;j<=steps;j++){const t=j/steps;rounded.push(mix(mix(from,b,t),mix(b,to,t),t))}}
 rounded.push(p.at(-1));const out=[];for(let i=0;i<rounded.length-1;i++){const a=rounded[i],b=rounded[i+1],n=Math.max(1,Math.ceil(distance(a,b)/c.sampleSpacing));for(let j=0;j<n;j++){const v=mix(a,b,j/n);out.push([v[0],heightAt(g,v[0],v[2]),v[2]])}}const last=rounded.at(-1);out.push([last[0],heightAt(g,last[0],last[2]),last[2]]);return out
}
const EPS=1e-8;
function clip(poly,fn){const out=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],fa=fn(a),fb=fn(b),ina=fa>=-EPS,inb=fb>=-EPS;if(ina)out.push(a);if(ina!==inb){const t=fa/(fa-fb);out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t])}}return out}
// Split every overlay triangle along actual DEM cell/diagonal boundaries, so the entire face
// lies on the exact collision heightfield (not just its original vertices).
export function drapeGIS(vertices,g,limit=300000){const out=[],h=g.size/2,step=g.size/(g.n-1),cell=v=>clamp(Math.floor((v+h)/step),0,g.n-2);
 for(let i=0;i+2<vertices.length;i+=3){const tri=vertices.slice(i,i+3).map(p=>[p[0],p[2]]),xs=tri.map(p=>p[0]),zs=tri.map(p=>p[1]);
 for(let z=cell(Math.min(...zs));z<=cell(Math.max(...zs));z++)for(let x=cell(Math.min(...xs));x<=cell(Math.max(...xs));x++){const l=x*step-h,t=z*step-h,r=l+step,b=t+step;
 let p=clip(tri,v=>v[0]-l);p=clip(p,v=>r-v[0]);p=clip(p,v=>v[1]-t);p=clip(p,v=>b-v[1]);if(p.length<3)continue;
 for(const sign of [1,-1]){const q=clip(p,v=>sign*(l+t+step-v[0]-v[1]));for(let k=1;k+1<q.length;k++){const a=q[0],b=q[k],c=q[k+1],area=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);if(Math.abs(area)<EPS)continue;if(out.length+3>limit)throw Error('GIS drape geometry budget exceeded');for(const [X,Z] of [a,b,c])out.push([X,heightAt(g,X,Z),Z])}}}
 }return out}
const terrains=new Map(),worlds=new WeakMap(),gradedCache=new WeakMap(),layoutGradeCache=new WeakMap();

// A road has a longitudinal profile, not DEM crossfall. Build a shared, bounded runtime grid.
// All clients use the same heights; visual LOD only changes tessellation, never host physics.
export function gradedTerrain(raw,roads,settings){
 const c=gisSettings(settings);if(!raw||!c.gradeRoads||!c.roads||!roads?.length||raw.roadGraded)return raw;
 const key=JSON.stringify([c.terrainResolution,c.roadShoulder,c.roadWidth,c.roadLimits,c.roadLayerOrder,c.roadStyles,c.smoothing,c.sampleSpacing,c.classifyRoads]),previous=gradedCache.get(raw);
 if(previous?.key===key&&previous.roads===roads)return previous.g;
 const n=Math.max(raw.n,c.terrainResolution),h=raw.size/2,step=raw.size/(n-1),pad=step*Math.SQRT2+.02,shoulder=c.roadShoulder+step;
 const source=roads.map(r=>({...r,road:gisRoadProfile(r.road,c)})),nodes=detectJunctions(source,{terrain:true}),fixed=new Set(nodes.map(j=>Math.round(j.position[0]*10)+','+Math.round(j.position[2]*10)));
 const rows=source.map(r=>({...r,points:smoothGISRoute(r,raw,c,fixed)})),heights=new Float64Array(n*n),best=new Float64Array(n*n).fill(Infinity),rank=new Int8Array(n*n).fill(-1),target=new Float64Array(n*n),weight=new Float32Array(n*n),ids=new Array(n*n);
 // Local through-road preference: priority only inside the junction neighbourhood.
 const bins=new Map(),cell=24;for(const j of nodes){const through=junctionThrough(j);if(!through.size)continue;const reach=Math.max(...j.arms.map(a=>a.width))*2+pad;for(let x=Math.floor((j.position[0]-reach)/cell);x<=Math.floor((j.position[0]+reach)/cell);x++)for(let z=Math.floor((j.position[2]-reach)/cell);z<=Math.floor((j.position[2]+reach)/cell);z++){const k=x+','+z;if(!bins.has(k))bins.set(k,[]);bins.get(k).push({j,through,reach})}}
 const trunk=(id,x,z)=>{for(const b of bins.get(Math.floor(x/cell)+','+Math.floor(z/cell))||[])if(b.through.has(id)&&Math.hypot(x-b.j.position[0],z-b.j.position[2])<=b.reach)return 4;return 0};
 for(let z=0;z<n;z++)for(let x=0;x<n;x++)heights[z*n+x]=heightAt(raw,x*step-h,z*step-h)*10;
 for(const row of rows){const half=row.road.width/2,core=half+pad,reach=core+shoulder;
  for(let i=1;i<row.points.length;i++){const a=row.points[i-1],b=row.points[i],dx=b[0]-a[0],dz=b[2]-a[2],len2=dx*dx+dz*dz;if(len2<1e-8)continue;
   const loX=Math.max(0,Math.floor((Math.min(a[0],b[0])-reach+h)/step)),hiX=Math.min(n-1,Math.ceil((Math.max(a[0],b[0])+reach+h)/step)),loZ=Math.max(0,Math.floor((Math.min(a[2],b[2])-reach+h)/step)),hiZ=Math.min(n-1,Math.ceil((Math.max(a[2],b[2])+reach+h)/step));
   for(let iz=loZ;iz<=hiZ;iz++)for(let ix=loX;ix<=hiX;ix++){const x=ix*step-h,z=iz*step-h,t=clamp(((x-a[0])*dx+(z-a[2])*dz)/len2,0,1),dist=Math.hypot(x-a[0]-dx*t,z-a[2]-dz*t);if(dist>reach)continue;
    const k=iz*n+ix,u=clamp((reach-dist)/shoulder,0,1),w=u*u*(3-2*u),p=(dist<=core?8:0)+row.road.layerPriority+trunk(row.id,x,z)+(raw.brushFlattened&&!row.road.brushLayer&&dist<=core?8:0);
    // Core always wins over a shoulder. Within the same road use closest segment.
    const score=dist/Math.max(.5,half);if(p<rank[k]||p===rank[k]&&(score>best[k]+1e-8||Math.abs(score-best[k])<=1e-8&&row.id>=ids[k]))continue;
    rank[k]=p;best[k]=score;target[k]=(a[1]+(b[1]-a[1])*t)*10;weight[k]=w;ids[k]=row.id;
   }
  }
 }
 for(let i=0;i<heights.length;i++)if(rank[i]>=0)heights[i]+=(target[i]-heights[i])*weight[i];
 const g={...raw,n,heights,roadGraded:true};gradedCache.set(raw,{key,roads,g});return g
}

export function rememberGISTerrain(hash,g,roads=[]){terrains.delete(hash);terrains.set(hash,{gis:g,roads});while(terrains.size>4)terrains.delete(terrains.keys().next().value)}
// Shared editor/host/streamed terrain preparation; use the same sampled road curves.
export function prepareGISSurface(raw,layout,roads=[]){if(!raw)return raw;if(raw.buildings?.some(b=>!b.brushLayerId))raw=brushOnlyTerrain(raw);const options=gisSettings(layout?.gisSettings),source=roads.map(r=>({...r,road:gisRoadProfile(r.road,options)})),nodes=source.length?detectJunctions(source,{terrain:true}):[],fixed=new Set(nodes.map(j=>Math.round(j.position[0]*10)+','+Math.round(j.position[2]*10))),rows=source.map(r=>({...r,points:smoothGISRoute(r,raw,options,fixed)})),authored=(layout?.actors||[]).filter(a=>a.type==='route'&&a.road?.enabled).map(a=>({...a,points:routeSamples(a,true),closed:a.closed})),j=authored.length?detectJunctions(authored,{terrain:!!layout?.gis}).map(v=>({...v,authored:true})):[],g=applyBuildingFoundations(gradedTerrain(raw,roads,options),layout?.actors);return prepareBuildingTerrain(g,layout,[...rows,...authored],{prepared:true,junctions:[...nodes,...j]})}
export function layoutTerrain(layout){if(layout?.gis)return prepareGISSurface(layout.gis,layout,[]);const d=terrains.get(layout?.gisRef?.hash);if(!d)return null;const options=gisSettings(layout.gisSettings),signature=JSON.stringify([layout.gisSettings,layout.areaConfig,layout.junctionOverrides,districtActorSignature(layout)]),old=layoutGradeCache.get(layout);if(old?.source===d&&old.signature===signature)return old.g;const derived=districtDataset(d,options,layout),g=prepareGISSurface(derived.gis,layout,derived.roads);layoutGradeCache.set(layout,{source:d,signature,g});return g}
export function bindGISTerrain(world,g){if(g)worlds.set(world,g)}
export function worldTerrain(world){return worlds.get(world)||null}
// Conservative support plane over proxy footprint. Include DEM grid crossings as well as
// footprint corners/centre; unlike triangle sweeps this is solid even from below.
export function terrainSupport(g,x,z,min=[0,0,0],max=[0,0,0]){if(!g)return null;const h=g.size/2,step=g.size/(g.n-1),l=x+min[0],r=x+max[0],t=z+min[2],b=z+max[2];if(r<-h||l>h||b<-h||t>h)return null;
 const samples=(a,b)=>{a=clamp(a,-h,h);b=clamp(b,-h,h);const out=[a,(a+b)/2,b];for(let i=Math.ceil((a+h)/step);i<=(b+h)/step;i++)out.push(i*step-h);return out};
 let y=-Infinity;for(const X of samples(l,r))for(const Z of samples(t,b))y=Math.max(y,heightAt(g,X,Z));return y-min[1]}
export function repairTerrainBody(g,p,shape,radius=0,epsilon=.005){const min=shape?.min||[-radius,0,-radius],max=shape?.max||[radius,0,radius],floor=terrainSupport(g,p.x,p.z,min,max);if(floor===null||p.y>=floor-epsilon)return false;p.y=floor+epsilon;p.grounded=true;return true}
// Editor-only exact rectangular footprint maximum on the triangulated height grid.
// Interior maxima occur at grid vertices; rectangle edges can cross cell diagonals.
// Tile maxima are cached only for the current snap batch and only if fully covered.
// Work depends on footprint/grid density, never vertical height.
export function snapTerrainSupport(g,x,z,min=[0,0,0],max=[0,0,0],tiles=new Map()){
 if(!g)return null;const n=g.n,h=g.size/2,step=g.size/(n-1),H=g.heights;
 let l=x+min[0],r=x+max[0],t=z+min[2],b=z+max[2];
 if(![l,r,t,b,min[1],step].every(Number.isFinite)||step<=0||l>r||t>b||r<-h||l>h||b<-h||t>h)return null;
 l=clamp(l,-h,h);r=clamp(r,-h,h);t=clamp(t,-h,h);b=clamp(b,-h,h);
 const u0=(l+h)/step,u1=(r+h)/step,v0=(t+h)/step,v1=(b+h)/step;
 let peak=-Infinity;
 const sample=(u,v)=>{const i=clamp(Math.floor(u),0,n-2),j=clamp(Math.floor(v),0,n-2),a=u-i,b=v-j,k=j*n+i;peak=Math.max(peak,(a+b<=1?H[k]+a*(H[k+1]-H[k])+b*(H[k+n]-H[k]):H[k+n+1]+(1-a)*(H[k+n]-H[k+n+1])+(1-b)*(H[k+1]-H[k+n+1]))/10)};
 // Edge endpoints, crossings with grid lines and the u+v=integer diagonals.
 for(const u of [u0,u1]){sample(u,v0);sample(u,v1);for(let v=Math.ceil(v0);v<=v1;v++)sample(u,v);for(let k=Math.ceil(u+v0);k<=u+v1;k++)sample(u,clamp(k-u,v0,v1))}
 for(const v of [v0,v1]){for(let u=Math.ceil(u0);u<=u1;u++)sample(u,v);for(let k=Math.ceil(v+u0);k<=v+u1;k++)sample(clamp(k-v,u0,u1),v)}
 const i0=Math.ceil(u0),i1=Math.floor(u1),j0=Math.ceil(v0),j1=Math.floor(v1),T=32;
 for(let tj=Math.floor(j0/T);tj<=Math.floor(j1/T)&&j0<=j1&&i0<=i1;tj++)for(let ti=Math.floor(i0/T);ti<=Math.floor(i1/T);ti++){
  const a=ti*T,c=tj*T,e=Math.min(n-1,a+T-1),f=Math.min(n-1,c+T-1),full=i0<=a&&i1>=e&&j0<=c&&j1>=f,key=tj*Math.ceil(n/T)+ti;
  let m=full?tiles.get(key):undefined;
  if(m===undefined){m=-Infinity;for(let j=Math.max(j0,c);j<=Math.min(j1,f);j++)for(let i=Math.max(i0,a);i<=Math.min(i1,e);i++)m=Math.max(m,H[j*n+i]);if(full)tiles.set(key,m)}
  peak=Math.max(peak,m/10)
 }
 return Number.isFinite(peak)?peak-min[1]:null
}
export function snapGISPosition(g,row,bounds,onlyBelow=false,clearance=.02,tiles){const [x,y,z]=row.position,floor=snapTerrainSupport(g,x,z,bounds?.min,bounds?.max,tiles);if(floor===null)return null;const target=Math.ceil((floor+clearance)*100)/100;if(onlyBelow&&y>=floor-.01)return null;return [x,checkedSnapY(target,row.type,row.name),z]}

export function terrainNormal(g,x,z,radius=.5){const h=g.size/2,r=Math.max(.05,radius);x=clamp(x,-h,h);z=clamp(z,-h,h);const l=Math.max(-h,x-r),right=Math.min(h,x+r),t=Math.max(-h,z-r),b=Math.min(h,z+r),dx=(heightAt(g,right,z)-heightAt(g,l,z))/Math.max(.001,right-l),dz=(heightAt(g,x,b)-heightAt(g,x,t))/Math.max(.001,b-t),len=Math.hypot(dx,1,dz);return [-dx/len,1/len,-dz/len]}

// On a tilted solid, use the actual bottom triangles, not the high corner of its AABB.
// Each triangle is split on the DEM planes; linear height difference is maximal at a split vertex.
export function meshTerrainSupport(g,x,z,shape){
 const rows=shape?.triangles;if(!rows?.length)return null;const h=g.size/2;let max=-Infinity,work=0;
 for(const row of rows){const t=(row.v||row).map(p=>[p[0]+x,p[1],p[2]+z]);for(const p of t)if(Math.abs(p[0])<=h&&Math.abs(p[2])<=h)max=Math.max(max,heightAt(g,p[0],p[2])-p[1]);const [a,b,c]=t,det=(b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]);if(Math.abs(det)<1e-8)continue;const split=drapeGIS(t,g,300000);work+=split.length;if(work>500000)throw Error('Surface snap geometry budget exceeded; use a fitted proxy');for(const p of split){const u=((p[0]-a[0])*(c[2]-a[2])-(p[2]-a[2])*(c[0]-a[0]))/det,v=((b[0]-a[0])*(p[2]-a[2])-(b[2]-a[2])*(p[0]-a[0]))/det;max=Math.max(max,p[1]-(a[1]+u*(b[1]-a[1])+v*(c[1]-a[1])))}}
 return Number.isFinite(max)?max:null
}
export function snapNormalPosition(g,row,shape,clearance=.02){const [x,,z]=row.position,exact=meshTerrainSupport(g,x,z,shape);if(exact===null)return snapGISPosition(g,row,shape,false,clearance);const y=Math.ceil((exact+clearance)*100)/100;return [x,checkedSnapY(y,row.type,row.name),z]}

export function smoothGISRoute(row,g,settings,fixed=new Set()){const out=smoothGISRoad(row.points,g,settings,fixed);if(!row.road?.brushLayer||out.length<2)return out;const y0=row.points[0][1],target=row.points.at(-1)[1],distance=Math.max(1,out.slice(1).reduce((d,p,i)=>d+Math.hypot(p[0]-out[i][0],p[2]-out[i][2]),0));let s=0;return out.map((p,i)=>{if(i)s+=Math.hypot(p[0]-out[i-1][0],p[2]-out[i-1][2]);const t=Math.min(1,s/(distance*.75)),u=t*t*(3-2*t);return [p[0],y0+(target-y0)*u,p[2]]})}
