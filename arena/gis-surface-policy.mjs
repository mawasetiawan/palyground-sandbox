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
export function gisRoadProfile(raw,settings){const c=gisSettings(settings),sourceWidth=clamp(raw.width*c.roadWidth,.5,15),kind=gisRoadClass(sourceWidth,c.roadLimits),style=c.roadStyles[kind],width=style.widthMode==='fixed'?style.width:clamp(sourceWidth*(style.widthMultiplier??1),.5,15),layerPriority=3-c.roadLayerOrder.indexOf(kind);return {...raw,width,layerKey:kind,layerPriority,...(c.classifyRoads?{color:style.color,texture:style.texture,tile:style.tile,mark:raw.mark==='none'?'none':style.mark,...Object.fromEntries(['markColor','markWidth','dash','gap','clearance','roughness','metallic','sideOffset'].filter(k=>Object.hasOwn(style,k)).map(k=>[k,style[k]]))}:{}),enabled:true}}
export function gisRoadTraffic(raw={}){const out={};if(!raw||typeof raw!=='object'||Array.isArray(raw))return out;for(const [id,t] of Object.entries(raw)){if(!/^gisroad_\d+_\d+$/.test(id)||!t||typeof t!=='object'||Array.isArray(t))continue;const v=normalizeTraffic(t);if(typeof t.pedestrianOffset!=='number')delete v.pedestrianOffset;out[id]=v}return out}
export function gisRouteRow(row,g,settings,fixed=new Set()){const c=gisSettings(settings),road=gisRoadProfile(row.road,c),kind=road.layerKey,style=c.roadStyles[kind];return {...row,road,gisTerrain:g,points:smoothGISRoad(row.points,g,c,fixed),traffic:normalizeTraffic({...row.traffic,...style.traffic,...c.roadTraffic?.[row.id],...(row.road.mark==='none'?{vehicleEnabled:false}:{}),...(!c.roads?{vehicleEnabled:false,pedestrianEnabled:false}:{})},road)}}
export function gisSettings(raw={}){const limits=[number(raw?.roadLimits?.[0],3,1,6),number(raw?.roadLimits?.[1],6,2,10),number(raw?.roadLimits?.[2],9,3,14)];limits[1]=Math.max(limits[0]+.5,limits[1]);limits[2]=Math.max(limits[1]+.5,limits[2]);return {gradeRoads:raw?.gradeRoads!==false,terrainResolution:[65,129,257,513,1025].includes(raw?.terrainResolution)?raw.terrainResolution:129,roadShoulder:number(raw?.roadShoulder,3,.5,12),classifyRoads:raw?.classifyRoads!==false,roadLayerOrder:roadLayerOrder(raw?.roadLayerOrder),roadLimits:limits,roadStyles:gisRoadStyles(raw?.roadStyles),...(raw?.roadTraffic?{roadTraffic:gisRoadTraffic(raw.roadTraffic)}:{}),areaLift:number(raw?.areaLift,.02,.015,.5),roadGap:number(raw?.roadGap,.025,.015,.5),smoothing:number(raw?.smoothing,.75,0,1),sampleSpacing:number(raw?.sampleSpacing,2,.75,8),roadWidth:number(raw?.roadWidth,1,.5,2),detailDistance:number(raw?.detailDistance,160,50,350),terrainColor:/^#[0-9a-f]{6}$/i.test(raw?.terrainColor||'')?raw.terrainColor:'#788b63',areas:raw?.areas!==false,roads:raw?.roads!==false,...(raw?.snapNormal===true?{snapNormal:true}:{})}}
// Do not expand existing saved map JSON with untouched new default style fields.
export function storedGISSettings(raw={}){const s=gisSettings(raw);for(const k of ['classifyRoads','roadLimits','roadStyles','roadTraffic','roadLayerOrder','gradeRoads','terrainResolution','roadShoulder'])if(!Object.hasOwn(raw||{},k))delete s[k];return s}
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t),distance=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2]);
export function smoothGISRoad(points,g,raw,fixed=new Set()){const c=gisSettings(raw),p=points.filter((v,i)=>i===0||distance(v,points[i-1])>1e-5);if(p.length<2)return p;const rounded=[p[0]];
 // Round each interior corner by a bounded quadratic. Endpoints and straight roads remain fixed.
 for(let i=1;i<p.length-1;i++){const a=p[i-1],b=p[i],d=p[i+1],ab=distance(a,b),bd=distance(b,d),cos=((b[0]-a[0])*(d[0]-b[0])+(b[2]-a[2])*(d[2]-b[2]))/(ab*bd);if(fixed.has(Math.round(b[0]*10)+','+Math.round(b[2]*10))||!c.smoothing||cos>.999||cos<-.98){rounded.push(b);continue}const cut=Math.min(ab,bd)*.32*c.smoothing,from=mix(b,a,cut/ab),to=mix(b,d,cut/bd),steps=Math.max(3,Math.min(16,Math.ceil(cut*2/c.sampleSpacing)));rounded.push(from);for(let j=1;j<=steps;j++){const t=j/steps;rounded.push(mix(mix(from,b,t),mix(b,to,t),t))}}
 rounded.push(p.at(-1));const out=[];for(let i=0;i<rounded.length-1;i++){const a=rounded[i],b=rounded[i+1],n=Math.max(1,Math.ceil(distance(a,b)/c.sampleSpacing));for(let j=0;j<n;j++){const v=mix(a,b,j/n);out.push([v[0],heightAt(g,v[0],v[2]),v[2]])}}const last=rounded.at(-1);out.push([last[0],heightAt(g,last[0],last[2]),last[2]]);return out
}
const EPS=1e-8;
const preparedRoadsCache=new WeakMap();
export function prepareGISRoads(raw,roads,settings){
 const c=gisSettings(settings),key=JSON.stringify([c.roadWidth,c.roadLimits,c.roadLayerOrder,c.roadStyles,c.smoothing,c.sampleSpacing,c.classifyRoads]),old=preparedRoadsCache.get(raw);if(old?.roads===roads&&old.key===key)return old.value;
 const source=roads.map(r=>({...r,road:gisRoadProfile(r.road,c)})),original=detectJunctions(source,{terrain:true}),by=new Map(),fixed=new Set();
 for(const j of original){fixed.add(Math.round(j.position[0]*10)+','+Math.round(j.position[2]*10));for(const id of new Set(j.arms.map(a=>a.road))){if(!by.has(id))by.set(id,[]);by.get(id).push(j.position)}}
 const rows=source.map(r=>{const pts=[],nodes=by.get(r.id)||[];for(let i=1;i<r.points.length;i++){const a=r.points[i-1],b=r.points[i],dx=b[0]-a[0],dz=b[2]-a[2],l=dx*dx+dz*dz;pts.push(a);if(l<1e-8)continue;const inside=[];for(const p of nodes){const t=((p[0]-a[0])*dx+(p[2]-a[2])*dz)/l;if(t>1e-5&&t<1-1e-5&&Math.hypot(p[0]-a[0]-dx*t,p[2]-a[2]-dz*t)<.015)inside.push({p,t})}inside.sort((a,b)=>a.t-b.t);for(const x of inside)pts.push(x.p)}pts.push(r.points.at(-1));
 const p=smoothGISRoad(pts,raw,c,fixed),ys=p.map(v=>v[1]);for(let i=1;i<p.length-1;i++){if(fixed.has(Math.round(p[i][0]*10)+','+Math.round(p[i][2]*10)))continue;const a=p[i-1],b=p[i],d=p[i+1],t=distance(a,b)/Math.max(.001,distance(a,b)+distance(b,d));ys[i]=b[1]*.5+(a[1]+(d[1]-a[1])*t)*.5}return {...r,smooth:false,points:p.map((v,i)=>[v[0],ys[i],v[2]])}});
 const nodes=detectJunctions(rows,{terrain:true}),value={rows,nodes};preparedRoadsCache.set(raw,{roads,key,value});return value
}
// Shared independent cross-section: centerline grade, no terrain crossfall.
// Joined arms converge on the same local plane so the road surfaces meet in Y.
function roadSurfaceField(raw,rows,nodes,pad,shoulder){
 const bins=new Map(),cell=16,put=(box,obj)=>{for(let x=Math.floor(box[0]/cell);x<=Math.floor(box[2]/cell);x++)for(let z=Math.floor(box[1]/cell);z<=Math.floor(box[3]/cell);z++){const k=x+','+z;if(!bins.has(k))bins.set(k,[]);bins.get(k).push(obj)}},junctions=new Map();
 for(const node of nodes){const through=junctionThrough(node),arms=node.arms,ids=new Set(arms.map(a=>a.road)),a=arms.find(a=>through.has(a.road))||arms.slice().sort((a,b)=>b.width-a.width||a.road.localeCompare(b.road))[0],x=node.position[0],z=node.position[2],core=Math.max(...arms.map(a=>a.width))/2+Math.max(2,pad),reach=core+Math.max(5,core),u=a.u,delta=2,y=heightAt(raw,x,z),slope=through.size?(heightAt(raw,x+u[0]*delta,z+u[1]*delta)-heightAt(raw,x-u[0]*delta,z-u[1]*delta))/(2*delta):0,obj={ids,through,x,z,core,reach,u,y,slope};for(let i=Math.floor((x-reach)/cell);i<=Math.floor((x+reach)/cell);i++)for(let j=Math.floor((z-reach)/cell);j<=Math.floor((z+reach)/cell);j++){const k=i+','+j;if(!junctions.has(k))junctions.set(k,[]);junctions.get(k).push(obj)}}
 const blend=(id,x,z,y,js)=>{let best=null;for(const j of js){if(!j.ids.has(id))continue;const d=Math.hypot(x-j.x,z-j.z);if(d>=j.reach)continue;if(!best||d<best.d)best={j,d}}if(!best)return y;const {j,d}=best,t=clamp((j.reach-d)/(j.reach-j.core),0,1),w=t*t*(3-2*t),target=j.y+j.slope*((x-j.x)*j.u[0]+(z-j.z)*j.u[1]);return y+(target-y)*w};
 for(const row of rows){const half=row.road.width/2,core=half+pad,reach=core+shoulder;for(let i=1;i<row.points.length;i++){const a=row.points[i-1],b=row.points[i],dx=b[0]-a[0],dz=b[2]-a[2],len2=dx*dx+dz*dz;if(len2<1e-8)continue;const seg={id:row.id,priority:row.road.layerPriority,a,b,dx,dz,len2,half,core,reach};put([Math.min(a[0],b[0])-reach,Math.min(a[2],b[2])-reach,Math.max(a[0],b[0])+reach,Math.max(a[2],b[2])+reach],seg)}}
 const sample=(x,z,id=null,force=false)=>{const k=Math.floor(x/cell)+','+Math.floor(z/cell),js=junctions.get(k)||[];let best=null;
 for(const s of bins.get(k)||[]){if(id&&s.id!==id)continue;const t=clamp(((x-s.a[0])*s.dx+(z-s.a[2])*s.dz)/s.len2,0,1),d=Math.hypot(x-s.a[0]-s.dx*t,z-s.a[2]-s.dz*t);if(d>s.reach&&!force)continue;let rank=(d<=s.core?8:0)+s.priority;for(const j of js)if(j.through.has(s.id)&&Math.hypot(x-j.x,z-j.z)<=j.reach){rank+=4;break}const score=d/Math.max(.5,s.half);if(best&&(rank<best.rank||rank===best.rank&&(score>best.score+1e-9||Math.abs(score-best.score)<=1e-9&&s.id>=best.id)))continue;const q=clamp((s.reach-d)/shoulder,0,1);best={id:s.id,rank,score,y:blend(s.id,x,z,s.a[1]+(s.b[1]-s.a[1])*t,js),weight:q*q*(3-2*q)}}
 return best};
 return {sample}
}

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
 const {rows,nodes}=prepareGISRoads(raw,roads,c),field=roadSurfaceField(raw,rows,nodes,pad,shoulder),heights=new Float64Array(n*n);
 for(let z=0;z<n;z++)for(let x=0;x<n;x++){const X=x*step-h,Z=z*step-h,original=heightAt(raw,X,Z),v=field.sample(X,Z);heights[z*n+x]=(v?original+(v.y-original)*v.weight:original)*10}
 const g={...raw,n,heights,roadGraded:true,roadSurface:field};gradedCache.set(raw,{key,roads,g});return g
}
export function projectGISRoad(vertices,g,id,limit=300000){
 if(!g.roadSurface)return drapeGIS(vertices,g,limit);
 const base=id.replace(/_c(?:junction|\d+_\d+_\d+)$/,'');
 return drapeGIS(vertices,g,limit).map(([x,y,z])=>[x,g.roadSurface.sample(x,z,base,true)?.y??g.roadSurface.sample(x,z)?.y??y,z])
}

export function rememberGISTerrain(hash,g,roads=[]){terrains.delete(hash);terrains.set(hash,{gis:g,roads});while(terrains.size>4)terrains.delete(terrains.keys().next().value)}
export function layoutTerrain(layout){if(layout?.gis)return layout.gis;const d=terrains.get(layout?.gisRef?.hash);if(!d)return null;const old=layoutGradeCache.get(layout);if(old?.source===d&&old.settings===layout.gisSettings)return old.g;const g=gradedTerrain(d.gis,d.roads,layout.gisSettings);layoutGradeCache.set(layout,{source:d,settings:layout.gisSettings,g});return g}
export function bindGISTerrain(world,g){if(g)worlds.set(world,g)}
export function worldTerrain(world){return worlds.get(world)||null}
// Conservative support plane over proxy footprint. Include DEM grid crossings as well as
// footprint corners/centre; unlike triangle sweeps this is solid even from below.
export function terrainSupport(g,x,z,min=[0,0,0],max=[0,0,0]){if(!g)return null;const h=g.size/2,step=g.size/(g.n-1),l=x+min[0],r=x+max[0],t=z+min[2],b=z+max[2];if(r<-h||l>h||b<-h||t>h)return null;
 const samples=(a,b)=>{a=clamp(a,-h,h);b=clamp(b,-h,h);const out=[a,(a+b)/2,b];for(let i=Math.ceil((a+h)/step);i<=(b+h)/step;i++)out.push(i*step-h);return out};
 let y=-Infinity;for(const X of samples(l,r))for(const Z of samples(t,b))y=Math.max(y,heightAt(g,X,Z));return y-min[1]}
export function repairTerrainBody(g,p,shape,radius=0,epsilon=.005){const min=shape?.min||[-radius,0,-radius],max=shape?.max||[radius,0,radius],floor=terrainSupport(g,p.x,p.z,min,max);if(floor===null||p.y>=floor-epsilon)return false;p.y=floor+epsilon;p.grounded=true;return true}
export function snapGISPosition(g,row,bounds,onlyBelow=false,clearance=.02){const [x,y,z]=row.position,floor=terrainSupport(g,x,z,bounds?.min,bounds?.max);if(floor===null)return null;const target=Math.ceil((floor+clearance)*100)/100;if(onlyBelow&&y>=floor-.01)return null;if(row.type!=='scene'&&(target<0||target>40))throw Error(row.name+': terrain snap outside existing 0–40 m actor Y range');return [x,target,z]}

export function terrainNormal(g,x,z,radius=.5){const h=g.size/2,r=Math.max(.05,radius);x=clamp(x,-h,h);z=clamp(z,-h,h);const l=Math.max(-h,x-r),right=Math.min(h,x+r),t=Math.max(-h,z-r),b=Math.min(h,z+r),dx=(heightAt(g,right,z)-heightAt(g,l,z))/Math.max(.001,right-l),dz=(heightAt(g,x,b)-heightAt(g,x,t))/Math.max(.001,b-t),len=Math.hypot(dx,1,dz);return [-dx/len,1/len,-dz/len]}

// On a tilted solid, use the actual bottom triangles, not the high corner of its AABB.
// Each triangle is split on the DEM planes; linear height difference is maximal at a split vertex.
export function meshTerrainSupport(g,x,z,shape){
 const rows=shape?.triangles;if(!rows?.length)return null;const h=g.size/2;let max=-Infinity,work=0;
 for(const row of rows){const t=(row.v||row).map(p=>[p[0]+x,p[1],p[2]+z]);for(const p of t)if(Math.abs(p[0])<=h&&Math.abs(p[2])<=h)max=Math.max(max,heightAt(g,p[0],p[2])-p[1]);const [a,b,c]=t,det=(b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]);if(Math.abs(det)<1e-8)continue;const split=drapeGIS(t,g,300000);work+=split.length;if(work>500000)throw Error('Surface snap geometry budget exceeded; use a fitted proxy');for(const p of split){const u=((p[0]-a[0])*(c[2]-a[2])-(p[2]-a[2])*(c[0]-a[0]))/det,v=((b[0]-a[0])*(p[2]-a[2])-(b[2]-a[2])*(p[0]-a[0]))/det;max=Math.max(max,p[1]-(a[1]+u*(b[1]-a[1])+v*(c[1]-a[1])))}}
 return Number.isFinite(max)?max:null
}
export function snapNormalPosition(g,row,shape,clearance=.02){const [x,,z]=row.position,exact=meshTerrainSupport(g,x,z,shape);if(exact===null)return snapGISPosition(g,row,shape,false,clearance);const y=Math.ceil((exact+clearance)*100)/100;if(row.type!=='scene'&&(y<0||y>40))throw Error(row.name+': terrain snap outside existing 0–40 m actor Y range');return [x,y,z]}
