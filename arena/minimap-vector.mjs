import {districtDataset} from './procedural-building/district.mjs';
// Map-space X/Z only; 0.25 m quantization. No Three.js or model geometry.
const STEP=4,CELL=128;
const color=(v,d)=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v)?v:d;
export function packMapPoints(points){const values=[];for(const p of points){const x=p[0],z=p.length===3?p[2]:p[1];if(!Number.isFinite(x)||!Number.isFinite(z))continue;const a=Math.round(x*STEP),b=Math.round(z*STEP);if(values.at(-2)!==a||values.at(-1)!==b)values.push(a,b)}return values.every(v=>v>=-32768&&v<=32767)?Int16Array.from(values):Int32Array.from(values)}
export function createVectorIndex(size){return {size,cell:CELL,bins:new Map(),large:[],count:0}}
export function addMapFeature(index,kind,points,style,width=0,priority=0){
 const xy=packMapPoints(points);if(xy.length<(kind==='building'?6:4))return false;let l=Infinity,t=Infinity,r=-Infinity,b=-Infinity;for(let i=0;i<xy.length;i+=2){const x=xy[i]/STEP,z=xy[i+1]/STEP;l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,z);b=Math.max(b,z)}
 width=Number.isFinite(width)&&width>0?width:3.5;const pad=kind==='road'?width/2:0,bounds=[l-pad,t-pad,r+pad,b+pad],h=index.size/2;if(bounds[0]>h||bounds[1]>h||bounds[2]<-h||bounds[3]<-h)return false;
 const row={kind,xy,color:color(style,kind==='road'?'#555a61':'#b9ad99'),width,priority,bounds,id:index.count++};
 const x0=Math.floor(Math.max(-h,bounds[0])/CELL),x1=Math.floor(Math.min(h,bounds[2])/CELL),z0=Math.floor(Math.max(-h,bounds[1])/CELL),z1=Math.floor(Math.min(h,bounds[3])/CELL);
 if((x1-x0+1)*(z1-z0+1)>64){index.large.push(row);return true}
 for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){const k=x+','+z;let bin=index.bins.get(k);if(!bin)index.bins.set(k,bin=[]);bin.push(row)}return true
}
export function visibleMapFeatures(index,x,z,span,up=0){const half=span*.5*(Math.abs(Math.sin(up))+Math.abs(Math.cos(up))),l=x-half,t=z-half,r=x+half,b=z+half,seen=new Set(),out=[];const test=row=>{if(seen.has(row.id))return;seen.add(row.id);const q=row.bounds;if(q[0]<=r&&q[1]<=b&&q[2]>=l&&q[3]>=t)out.push(row)};for(let j=Math.floor(t/CELL);j<=Math.floor(b/CELL);j++)for(let i=Math.floor(l/CELL);i<=Math.floor(r/CELL);i++)for(const row of index.bins.get(i+','+j)||[])test(row);for(const row of index.large)test(row);return out}
export function* vectorFeatures(layout,dataset,{routeSamples,gisRoadProfile,gisSettings}){
 const settings=gisSettings(layout?.gisSettings);dataset=districtDataset(dataset,settings,layout);const g=dataset?.gis||layout?.gis,styles=new Map(),road=(r,isGIS)=>{let s=r.road||{};if(isGIS){const key=[s.width,s.mark,s.color,s.brushLayer,s.brushKind,s.texture].join('|');if(!styles.has(key))styles.set(key,gisRoadProfile(s,settings));s=styles.get(key)}return s};
 for(const r of dataset?.roads||[]){if(!settings.roads)break;const s=road(r,true);yield {kind:'road',points:r.points,color:s.color,width:s.width,priority:s.layerPriority||0}}
 for(const r of layout?.actors||[]){if(r.type!=='route'||!r.road?.enabled||r.minimapVisible===false)continue;const isGIS=!!g&&r.id.startsWith('gisroad_');if(isGIS&&!settings.roads)continue;const s=road(r,isGIS);yield {kind:'road',points:routeSamples(r,true),color:s.color,width:s.width,priority:s.layerPriority||0}}
 if(settings.areas)for(const b of (g?.buildings||[]).filter(b=>b.brushLayerId)){const s=layout?.areaConfig?.overrides?.[b.id];yield {kind:'building',points:b.points,color:s?.color||'#b9ad99'}}
}
export function advanceVectorIndex(index,iterator,{clock=()=>performance.now(),budget=2,max=256}={}){const start=clock();for(let i=0;i<max;i++){const next=iterator.next();if(next.done)return true;const r=next.value;addMapFeature(index,r.kind,r.points,r.color,r.width,r.priority);if(clock()-start>=budget)return false}return false}
export function mapActorEnabled(row,defaultValue=true){return typeof row?.minimapVisible==='boolean'?row.minimapVisible:defaultValue}
