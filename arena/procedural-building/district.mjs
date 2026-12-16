import {brushDataset} from '../procedural-district/brush-policy.mjs';
/* Procedural district overlay: runtime-only, deterministic, no GIS writes. */
import {heightAt} from '../world-gis.mjs?v=0.4.16';
export function districtSettings(raw={}) {
 raw=raw||{};const n=(v,d,a,b)=>typeof v==="number"&&Number.isFinite(v)?Math.max(a,Math.min(b,v)):d;
 return {enabled:raw.enabled===true,seed:Math.round(n(raw.seed,1,0,999999)),density:Math.round(n(raw.density,65,0,100)),width:n(raw.width,4.5,3.5,6),length:n(raw.length,70,28,110),grade:n(raw.grade,12,3,20),maxBranches:Math.round(n(raw.maxBranches,48,1,128)),maxLots:Math.round(n(raw.maxLots,480,16,1000)),relief:n(raw.relief,1.2,.3,3)};
}
export function districtActorSignature(layout) {
 return JSON.stringify((layout?.actors||[]).map(a=>[a.id,a.type,a.position,a.rotation,a.scale,a.points,a.closed,a.road,a.generateArea,a.entity,a.visual,a.defId]));
}
function generateDistrict(dataset,settings,layout,heightAt) {
 const g=dataset?.gis,roads=dataset?.roads||[],c=districtSettings(settings?.proceduralDistrict);
 if(!g||!c.enabled||!c.density||settings.roads===false||settings.areas===false||settings.proceduralBuildings?.enabled===false||!roads.length)return dataset;
 const S=g.size,H=S/2,clearance=.6,ring=2.84,setback=3;
 const add=(a,b)=>[a[0]+b[0],a[1]+b[1]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1]],mul=(a,t)=>[a[0]*t,a[1]*t],dot=(a,b)=>a[0]*b[0]+a[1]*b[1],cross=(a,b)=>a[0]*b[1]-a[1]*b[0],len=a=>Math.hypot(...a),unit=a=>mul(a,1/(len(a)||1)),mix=(a,b,t)=>add(a,mul(sub(b,a),t)),clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const hash=s=>{let h=2166136261;for(const x of String(s))h=Math.imul(h^x.charCodeAt(0),16777619);return h>>>0},rnd=s=>hash(c.seed+"|"+s)/4294967296;
 const box=p=>[Math.min(...p.map(v=>v[0])),Math.min(...p.map(v=>v[1])),Math.max(...p.map(v=>v[0])),Math.max(...p.map(v=>v[1]))],pad=(b,d)=>[b[0]-d,b[1]-d,b[2]+d,b[3]+d],over=(a,b)=>a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1],boxPoly=b=>[[b[0],b[1]],[b[2],b[1]],[b[2],b[3]],[b[0],b[3]]];
 class Grid{
  constructor(){this.bins=new Map();this.large=[]}
  keys(b){const x=Math.floor(b[0]/48),z=Math.floor(b[1]/48),X=Math.floor(b[2]/48),Z=Math.floor(b[3]/48);if((X-x+1)*(Z-z+1)>256)return null;const k=[];for(let j=z;j<=Z;j++)for(let i=x;i<=X;i++)k.push(i+','+j);return k}
  put(b,v){const q={b,v},ks=this.keys(b);if(!ks){this.large.push(q);return}for(const k of ks){if(!this.bins.has(k))this.bins.set(k,[]);this.bins.get(k).push(q)}}
  get(b){const ks=this.keys(b),out=new Set(this.large);if(!ks){for(const a of this.bins.values())for(const q of a)out.add(q)}else for(const k of ks)for(const q of this.bins.get(k)||[])out.add(q);return [...out].filter(q=>over(pad(q.b,1e-7),b)).map(q=>q.v)}
 }
 const roadGrid=new Grid(),obstacle=new Grid(),segments=[],generated=[],lots=[],ids=new Set([...roads.map(r=>r.id),...(g.buildings||[]).map(b=>b.id)]);
 const ds=(p,a,b)=>{const v=sub(b,a);return len(sub(p,mix(a,b,clamp(dot(sub(p,a),v)/(dot(v,v)||1),0,1))))};
 function segDist(a,b,c,d){const u=sub(b,a),v=sub(d,c),w=sub(c,a),det=cross(u,v);if(Math.abs(det)>1e-8){const t=cross(w,v)/det,k=cross(w,u)/det;if(t>=0&&t<=1&&k>=0&&k<=1)return 0}return Math.min(ds(a,c,d),ds(b,c,d),ds(c,a,b),ds(d,a,b))}
 function inside(p,q){let yes=false;for(let i=0,j=p.length-1;i<p.length;j=i++){let a=p[i],b=p[j];if((a[1]>q[1])!==(b[1]>q[1])&&q[0]<(b[0]-a[0])*(q[1]-a[1])/(b[1]-a[1])+a[0])yes=!yes}return yes}
 function polyDist(p,a,b){if(inside(p,a)||inside(p,b))return 0;let d=Infinity;for(let i=0;i<p.length;i++)d=Math.min(d,segDist(a,b,p[i],p[(i+1)%p.length]));return d}
 function width(raw){const src=clamp((raw?.width||4)*(settings.roadWidth||1),.5,15),l=settings.roadLimits||[3,6,9],k=src<l[0]?'village':src<l[1]?'road':src<l[2]?'main':'highway',s=settings.roadStyles?.[k];return clamp(s?.widthMode==='fixed'?s.width:src*(s?.widthMultiplier||1),.5,15)}
 const valid=p=>p.every(x=>Number.isFinite(x)&&Math.abs(x)<=H-1);
 const h=p=>heightAt(g,...p),world=p=>[p[0],h(p),p[1]];
 const rect=(a,u,n,w,d)=>{const b=add(a,mul(u,w)),e=add(a,mul(n,d)),f=add(b,mul(n,d));return cross(u,n)>0?[a,b,f,e]:[b,a,e,f]};
 const gradeOK=(a,b)=>{const D=len(sub(a,b)),N=Math.max(1,Math.ceil(D/1.5));let prev=h(a);for(let i=1;i<=N;i++){const y=h(mix(a,b,i/N));if(!Number.isFinite(y)||Math.abs(y-prev)>D/N*c.grade/100+1e-6)return false;prev=y}return true};
 function segment(r,a,b,i,depth=0){const L=len(sub(b,a));if(L<.1)return null;const q={r,a,b,L,i,depth,width:width(r.road)};segments.push(q);roadGrid.put(pad(box([a,b]),q.width/2),q);return q}
 // Existing footprints are conservatively reserved with space for the old sidewalk.
 for(const b of g.buildings||[])if(b.points?.length>=3){const bb=pad(box(b.points),3.2);obstacle.put(bb,bb)}
 // Preserve authored actors and routes. For authored curves, reserve a conservative transformed
 // bounding box (including Catmull-Rom overshoot); do not synthesize roads through editor content.
 for(const a of layout?.actors||[]){const [x,,z]=a.position||[];if(!Number.isFinite(x+z))continue;const scale=a.scale||[1,1,1],m=Math.max(1,...scale.map(Math.abs));let radius=Math.max(2,2*m,Number(a.entity?.width||0)*m/2,Number(a.entity?.depth||0)*m/2);if(a.type==='route'&&a.points?.length){radius=Math.max(radius,...a.points.map(p=>Math.hypot(...p.map((v,i)=>v*(scale[i]||1)))*1.5+(a.road?.width||0)/2+4))}const b=[x-radius,z-radius,x+radius,z+radius];obstacle.put(b,b)}
 const ordered=roads.slice().sort((a,b)=>a.id.localeCompare(b.id));
 for(const r of ordered)if(r.road?.enabled!==false)for(let i=1;i<(r.points||[]).length;i++){const a=r.points[i-1],b=r.points[i];if(a&&b)segment(r,[a[0],a[2]],[b[0],b[2]],i-1)}
 const primary=segments.slice(),bw=width({width:c.width}),cap=Math.min(c.maxBranches,Math.max(1,Math.ceil(c.density/100*Math.max(4,(S/320)**2*28))));
 let candidates=[];function queue(e){if(e.L<8||e.r.road?.mark==='none'||e.depth>=2||e.width<bw*.72)return;const count=Math.max(1,Math.min(24,Math.floor(e.L/32)));for(let k=0;k<count;k++){const t=.30+.40*(k+.5)/count;for(const side of [-1,1]){const key=e.r.id+'|'+e.i+'|'+k+'|'+side;candidates.push({e,t,side,key,order:rnd(key)})}}}
 for(const e of primary)queue(e);candidates.sort((a,b)=>a.order-b.order||a.key.localeCompare(b.key));candidates=candidates.slice(0,1600);
 const branchParents=new Map();
 for(let ci=0;ci<candidates.length&&generated.length<cap&&ci<2200;ci++){
  const {e,t,side,key}=candidates[ci],a=mix(e.a,e.b,t),u=unit(sub(e.b,e.a)),n=mul([-u[1],u[0]],side);
  if((branchParents.get(e.r.id)||[]).some(p=>len(sub(p,a))<20))continue;
  if(Math.abs(a[0])>H-bw/2-4||Math.abs(a[1])>H-bw/2-4)continue;
  let chosen=null;
  for(const skew of [0,.28,-.28]){const dir=unit(add(n,mul(u,skew)));for(let D=c.length;D>=28;D-=7){
   const b=add(a,mul(dir,D));if(!valid(b)||Math.max(Math.abs(b[0]),Math.abs(b[1]))>H-bw/2-3)continue;
   const bb=pad(box([a,b]),bw/2+clearance);
   if(obstacle.get(bb).some(o=>polyDist(boxPoly(o),a,b)<bw/2+clearance))continue;
   const joinClear=Math.min(D*.5,(e.width/2+bw/2+2)/Math.abs(cross(u,dir))),start=add(a,mul(dir,joinClear));
   if(roadGrid.get(pad(bb,8)).some(o=>{if(o===e)return segDist(start,b,o.a,o.b)<(bw+o.width)/2+.5;const sameParent=o.r.id===e.r.id&&ds(a,o.a,o.b)<e.width+2;return segDist(sameParent?start:a,b,o.a,o.b)<(bw+o.width)/2+1.0}))continue;
   if(!gradeOK(a,b))continue;chosen=b;break
  }if(chosen)break}
  if(!chosen)continue;
  const id='gisroad_gen_'+hash(c.seed+'|'+key).toString(16)+'_0';if(ids.has(id))continue;ids.add(id);
  const r={id,type:'route',name:'Procedural secondary road',source:'generated',parentRoadId:e.r.id,position:[0,0,0],rotation:[0,0,0],scale:[1,1,1],points:[world(a),world(chosen)],closed:false,smooth:false,road:{enabled:true,width:c.width,mark:'dashed'}};
  generated.push(r);const q=segment(r,a,chosen,0,e.depth+1);if(!branchParents.has(e.r.id))branchParents.set(e.r.id,[]);branchParents.get(e.r.id).push(a);queue(q)
 }
 // Prioritize secondary frontage, then distribute the remaining lots deterministically on primary roads.
 const frontage=segments.filter(e=>e.r.road?.mark!=='none'&&e.L>=12).sort((a,b)=>b.depth-a.depth||rnd(a.r.id+'|'+a.i)-rnd(b.r.id+'|'+b.i)||a.r.id.localeCompare(b.r.id)||a.i-b.i).slice(0,2400);
 const lotCap=Math.min(c.maxLots,Math.max(1,Math.ceil(c.maxLots*c.density/100))),lotAttemptsMax=12000;
 let attempts=0;
 for(const e of frontage){if(lots.length>=lotCap||attempts>=lotAttemptsMax)break;const u=unit(sub(e.b,e.a)),margin=Math.max(5,e.width/2+3);
  for(const side of [-1,1]){const n=mul([-u[1],u[0]],side);let cursor=margin;
   for(let slot=0;cursor<e.L-margin-11&&lots.length<lotCap&&attempts++<lotAttemptsMax;slot++){
    const key=e.r.id+'|'+e.i+'|'+side+'|'+slot,w=Math.min(12+rnd(key+'w')*7,e.L-margin-cursor),d=13+rnd(key+'d')*9,origin=add(add(e.a,mul(u,cursor)),mul(n,e.width/2+setback));cursor+=w+1.2;if(w<11)break;
    if(rnd(key+'density')>Math.max(.15,c.density/100))continue;
    let chosen=null;
    for(const D of [d,d*.82,d*.66]){if(D<ring*2+4.5)continue;
     const outer=rect(origin,u,n,w,D),footprint=rect(add(add(origin,mul(u,ring)),mul(n,ring)),u,n,w-2*ring,D-2*ring),reserve=rect(add(origin,mul(n,-setback+.15)),u,n,w,D+setback-.15),bb=pad(box(reserve),.65);
     if(!outer.every(valid)||obstacle.get(bb).some(o=>over(o,bb)))continue;
     if(roadGrid.get(pad(bb,8)).some(o=>polyDist(outer,o.a,o.b)<o.width/2+clearance||o!==e&&polyDist(reserve,o.a,o.b)<o.width/2+.05))continue;
     let min=Infinity,max=-Infinity;for(let i=0;i<=5;i++)for(let j=0;j<=5;j++){const y=h(add(add(origin,mul(u,w*i/5)),mul(n,D*j/5)));min=Math.min(min,y);max=Math.max(max,y)}
     if(max-min>c.relief)continue;
     const start=add(add(origin,mul(u,w/2)),mul(n,-setback+.15));if(Math.abs(max+.145-h(start))>(setback-.15)*.35)continue;
     chosen={outer,footprint,bb};break
    }
    if(!chosen)continue;
    const id='gisgen_'+hash(c.seed+'|'+key).toString(16);if(ids.has(id))continue;ids.add(id);
    lots.push({id,points:chosen.footprint,outer:chosen.outer,generated:true,sourceRoadId:e.r.id,setback,front:0});obstacle.put(chosen.bb,chosen.bb);
   }
  }
 }
 if(!generated.length&&!lots.length)return dataset;
 return {...dataset,roads:[...roads,...generated],gis:{...g,buildings:[...(g.buildings||[]),...lots]},proceduralDistrict:{roads:generated.length,lots:lots.length}};
}
const cache=new WeakMap();
function legacyDistrictDataset(dataset,settings,layout){if(!dataset?.gis||!settings?.proceduralDistrict?.enabled||!layout?.gisRef)return dataset;const key=JSON.stringify([settings.proceduralDistrict,settings.roads,settings.areas,settings.proceduralBuildings?.enabled,settings.roadWidth,settings.roadLimits,settings.roadStyles,districtActorSignature(layout)]);let entries=cache.get(dataset.gis);if(!entries){entries=[];cache.set(dataset.gis,entries)}const prev=entries.find(v=>v.key===key&&v.roads===dataset.roads);if(prev)return prev.value;const value=generateDistrict(dataset,settings,layout,heightAt);entries.push({key,roads:dataset.roads,value});if(entries.length>3)entries.shift();return value}

export function districtDataset(dataset,settings,layout){return brushDataset(legacyDistrictDataset(dataset,settings,layout),settings,layout)}
