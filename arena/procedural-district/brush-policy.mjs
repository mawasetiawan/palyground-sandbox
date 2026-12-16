import {routeSamples} from '../route-sampling.mjs';
// District brush: bounded deterministic paint mask, native GIS route/footprint overlay.
import {heightAt} from '../world-gis.mjs?v=0.4.16';
import {conflict,bounds,offset,validRing,polygonDistance} from '../procedural-building/sidewalk-surface.mjs';
export const BRUSH_CELL=4,MAX_BRUSH_CELLS=16000,MAX_BRUSH_LAYERS=12;
const C=BRUSH_CELL,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),n=(v,d,a,b)=>typeof v==='number'&&Number.isFinite(v)?clamp(v,a,b):d,key=(x,z)=>x+','+z,cell=(x,z)=>key(Math.floor(x/C),Math.floor(z/C)),xy=k=>k.split(',').map(Number),point=k=>xy(k).map(v=>(v+.5)*C),hash=s=>{let h=2166136261;for(const c of String(s))h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0},rnd=s=>hash(s)/4294967296;
const colors={village:'#8b7655',road:'#34383e',main:'#3c4149',highway:'#30343b'};
function objectOverrides(raw){const out={};for(const [id,v] of Object.entries(raw&&typeof raw==='object'?raw:{}).slice(0,512)){if(!/^gis(?:road_)?gen_[0-9a-f]+(?:_0)?$/.test(id)||!v||typeof v!=='object')continue;out[id]={x:n(v.x,0,-50,50),z:n(v.z,0,-50,50),rotation:n(v.rotation,0,-180,180),scale:n(v.scale,1,.5,2),width:n(v.width,0,0,15)}}return out}
export function brushLayer(raw={},index=0){const id=/^[a-z0-9_-]{1,32}$/i.test(raw.id||'')?raw.id:'layer_'+index,kind=Object.hasOwn(colors,raw.roadKind)?raw.roadKind:'road',min=n(raw.minSize,8,4,50),max=Math.max(min,n(raw.maxSize,16,4,60));return {id,name:String(raw.name||'District '+(index+1)).slice(0,48),enabled:raw.enabled!==false,locked:raw.locked===true,applied:raw.applied===true,height:Number.isFinite(raw.height)?clamp(raw.height,0,10000):null,offset:n(raw.offset,0,-100,100),smooth:n(raw.smooth,8,0,50),radius:n(raw.radius,25,4,150),seed:Math.round(n(raw.seed,1,0,999999)),density:n(raw.density,75,0,100),gap:n(raw.gap,3,.2,20),minSize:min,maxSize:max,shape:['rectangle','bevel','l','t','u','z','cross','mixed'].includes(raw.shape)?raw.shape:'mixed',infill:raw.infill!==false,fitSidewalk:raw.fitSidewalk!==false,profile:typeof raw.profile==='string'?raw.profile.slice(0,60):'auto',floors:Math.round(n(raw.floors,0,0,5)),roads:raw.roads!==false,roadKind:kind,roadWidth:n(raw.roadWidth,3,1,15),roadColor:/^#[a-f0-9]{6}$/i.test(raw.roadColor||'')?raw.roadColor:colors[kind],roadTexture:typeof raw.roadTexture==='string'&&/^assets\/[\w .\-/]+\.(png|jpg|jpeg|webp)$/i.test(raw.roadTexture)&&!raw.roadTexture.includes('..')?raw.roadTexture:'',mark:['none','solid','dashed','double'].includes(raw.mark)?raw.mark:'none',roadSpacing:n(raw.roadSpacing,38,15,150),curvature:n(raw.curvature,.15,0,.5),junction:n(raw.junction,1.5,0,8),setback:n(raw.setback,2,.2,12),sidewalk:n(raw.sidewalk,1.2,.1,5),overrides:objectOverrides(raw.overrides),cells:[...new Set((Array.isArray(raw.cells)?raw.cells:[]).filter(k=>typeof k==='string'&&/^-?\d{1,4},-?\d{1,4}$/.test(k)&&xy(k).every(v=>Math.abs(v)<=1250)))].slice(0,MAX_BRUSH_CELLS).sort(),excluded:[...new Set((Array.isArray(raw.excluded)?raw.excluded:[]).filter(v=>typeof v==='string'&&/^gis(?:road_)?gen_[0-9a-f]+(?:_0)?$/.test(v)))].slice(0,2000)}}
const normalizedLayers=new WeakMap();
export function brushLayers(raw){if(!Array.isArray(raw))return [];const cached=normalizedLayers.get(raw);if(cached)return cached;let count=0,ids=new Set();const result=(Array.isArray(raw)?raw:[]).slice(0,MAX_BRUSH_LAYERS).map((v,i)=>brushLayer(v||{},i)).filter(l=>{if(ids.has(l.id))return false;ids.add(l.id);l.cells=l.cells.slice(0,Math.max(0,MAX_BRUSH_CELLS-count));count+=l.cells.length;return true});normalizedLayers.set(raw,result);normalizedLayers.set(result,result);return result}
export function paintBrush(layer,x,z,y,erase=false,size=10000){const l=brushLayer(layer);if(l.locked||!Number.isFinite(x+z+y))return l;const set=new Set(l.cells),r=l.radius,h=size/2;
 if(!erase&&l.height===null)l.height=Math.round(y*1000)/1000;
 for(let j=Math.floor((z-r)/C);j<=Math.floor((z+r)/C);j++)for(let i=Math.floor((x-r)/C);i<=Math.floor((x+r)/C);i++){const X=(i+.5)*C,Z=(j+.5)*C;if(Math.abs(X)+C/2>h||Math.abs(Z)+C/2>h||Math.hypot(X-x,Z-z)>r)continue;const k=key(i,j);if(erase)set.delete(k);else if(set.size<MAX_BRUSH_CELLS)set.add(k)}l.cells=[...set].sort();return l}
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1]],add=(a,b)=>[a[0]+b[0],a[1]+b[1]],mul=(a,s)=>[a[0]*s,a[1]*s],dot=(a,b)=>a[0]*b[0]+a[1]*b[1],cross=(a,b)=>a[0]*b[1]-a[1]*b[0],len=a=>Math.hypot(...a),unit=a=>mul(a,1/(len(a)||1)),mix=(a,b,t)=>add(a,mul(sub(b,a),t));
const dist=(p,a,b)=>{const d=sub(b,a);return len(sub(p,mix(a,b,clamp(dot(sub(p,a),d)/(dot(d,d)||1),0,1))))};
function segDist(a,b,c,d){const u=sub(b,a),v=sub(d,c),w=sub(c,a),det=cross(u,v);if(Math.abs(det)>1e-8){const t=cross(w,v)/det,k=cross(w,u)/det;if(t>=0&&t<=1&&k>=0&&k<=1)return 0}return Math.min(dist(a,c,d),dist(b,c,d),dist(c,a,b),dist(d,a,b))}
const pad=(b,d)=>[b[0]-d,b[1]-d,b[2]+d,b[3]+d],over=(a,b)=>a[0]<=b[2]&&a[2]>=b[0]&&a[1]<=b[3]&&a[3]>=b[1];
class Grid{constructor(){this.bins=new Map()}keys(b){let a=[];for(let z=Math.floor(b[1]/48);z<=Math.floor(b[3]/48);z++)for(let x=Math.floor(b[0]/48);x<=Math.floor(b[2]/48);x++)a.push(key(x,z));return a}add(b,v){for(const k of this.keys(b)){let a=this.bins.get(k);if(!a)this.bins.set(k,a=[]);a.push(v)}}query(b){const s=new Set();for(const k of this.keys(b))for(const v of this.bins.get(k)||[])s.add(v);return [...s]}}
function authoredRoads(layout){return (layout?.actors||[]).filter(a=>a.type==='route'&&a.road?.enabled&&a.points?.length>=2).map(a=>({...a,source:'authored-brush-guard',points:routeSamples(a,true),closed:false}))}
function roadWidth(r,s){if(r.source==='authored-brush-guard'||r.road?.brushLayer)return r.road.width;const w=clamp((r.road?.width||4)*(s.roadWidth||1),.5,15),l=s.roadLimits||[3,6,9],k=w<l[0]?'village':w<l[1]?'road':w<l[2]?'main':'highway',a=s.roadStyles?.[k];return clamp(a?.widthMode==='fixed'?a.width:w*(a?.widthMultiplier||1),.5,15)}
function roadGrid(roads,settings){const grid=new Grid(),segments=[];for(const r of roads){if(r.road?.enabled===false)continue;for(let i=1;i<(r.points||[]).length;i++){const a=[r.points[i-1][0],r.points[i-1][2]],b=[r.points[i][0],r.points[i][2]],L=len(sub(b,a));if(L<.01)continue;const s={r,a,b,L,w:roadWidth(r,settings),i};grid.add(pad(bounds([a,b]),s.w/2),s);segments.push(s)}}return {grid,segments}}
function maskFor(layers){const m=new Map();for(const l of layers)for(const k of l.cells)m.set(k,l);return m}
const radiusPoly=(a,b,w)=>{const u=unit(sub(b,a)),v=mul([-u[1],u[0]],w/2);return [sub(a,v),sub(b,v),add(b,v),add(a,v)]};
const polygonBoxCache=new WeakMap();
function cachedBounds(p){let b=polygonBoxCache.get(p);if(!b){b=bounds(p);polygonBoxCache.set(p,b)}return b}
function pointInside(p,q){let yes=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a[1]>q[1])!==(b[1]>q[1])&&q[0]<(b[0]-a[0])*(q[1]-a[1])/(b[1]-a[1])+a[0])yes=!yes}return yes}
function pointSeg2(p,a,b){const x=b[0]-a[0],z=b[1]-a[1],t=clamp(((p[0]-a[0])*x+(p[1]-a[1])*z)/(x*x+z*z||1),0,1),X=p[0]-a[0]-x*t,Z=p[1]-a[1]-z*t;return X*X+Z*Z}
const orient=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
function fastConflict(a,b,gap=0){const e=Math.max(gap,1e-6),s=e*e;if(!over(pad(cachedBounds(a),e),cachedBounds(b)))return false;if(pointInside(a,b[0])||pointInside(b,a[0]))return true;
 for(let i=0;i<a.length;i++){const p=a[i],q=a[(i+1)%a.length],lx=Math.min(p[0],q[0])-e,hx=Math.max(p[0],q[0])+e,lz=Math.min(p[1],q[1])-e,hz=Math.max(p[1],q[1])+e;for(let j=0;j<b.length;j++){const r=b[j],t=b[(j+1)%b.length];if(Math.max(r[0],t[0])<lx||Math.min(r[0],t[0])>hx||Math.max(r[1],t[1])<lz||Math.min(r[1],t[1])>hz)continue;const x=orient(p,q,r),y=orient(p,q,t),u=orient(r,t,p),v=orient(r,t,q);if(x*y<0&&u*v<0||pointSeg2(p,r,t)<=s||pointSeg2(q,r,t)<=s||pointSeg2(r,p,q)<=s||pointSeg2(t,p,q)<=s)return true}}return false
}
function maskContains(poly,l,mask){if(poly.some(p=>mask.get(cell(...p))!==l))return false;const b=bounds(poly);for(let z=Math.floor(b[1]/C);z<=Math.floor(b[3]/C);z++)for(let x=Math.floor(b[0]/C);x<=Math.floor(b[2]/C);x++){const q=[[x*C,z*C],[(x+1)*C,z*C],[(x+1)*C,(z+1)*C],[x*C,(z+1)*C]];if(mask.get(key(x,z))!==l&&fastConflict(poly,q,0))return false}return true}
// Orthogonal, simple, counterclockwise silhouettes; no internal seams or overlapping masses.
export const FOOTPRINT_KINDS=['rectangle','bevel','l','t','u','z','cross'];
const signedArea=p=>p.reduce((s,a,i)=>s+a[0]*p[(i+1)%p.length][1]-p[(i+1)%p.length][0]*a[1],0)/2;
export function footprintShape(a,u,w,d,kind,variation=.5,flip=false){const t=.32+.12*clamp(variation,0,1),v=[-u[1],u[0]],s=1-t;let p;
 switch(kind){
 case 'l':p=[[0,0],[1,0],[1,t],[t,t],[t,1],[0,1]];break;
 case 't':p=[[0,0],[1,0],[1,t],[s,t],[s,1],[t,1],[t,t],[0,t]];break;
 case 'u':p=[[0,0],[1,0],[1,1],[s,1],[s,t],[t,t],[t,1],[0,1]];break;
 case 'z':p=[[0,0],[s,0],[s,t],[1,t],[1,1],[t,1],[t,s],[0,s]];break;
 case 'cross':p=[[t,0],[s,0],[s,t],[1,t],[1,s],[s,s],[s,1],[t,1],[t,s],[0,s],[0,t],[t,t]];break;
 case 'bevel':{const k=.10+.07*variation;p=[[k,0],[1-k,0],[1,k],[1,1-k],[1-k,1],[k,1],[0,1-k],[0,k]];break}
 default:p=[[0,0],[1,0],[1,1],[0,1]]
 }
 // Keep T/U/cross recesses wide enough for usable walls and sidewalk.
 if(['t','u','cross'].includes(kind)){const k=.23+.07*variation;p=p.map(([x,y])=>[x===t?k:x===s?1-k:x,y===t?k:y===s?1-k:y])}
 if(flip)p=p.map(([x,y])=>[1-x,y]).reverse();
 const out=p.map(([x,y])=>add(add(a,mul(u,(x-.5)*w)),mul(v,(y-.5)*d)));return signedArea(out)<0?out.reverse():out
}
export function generateBrush(dataset,settings,layout,{preview=false}={}){const g=dataset?.gis;if(!g)return {roads:[],lots:[],layers:[],mask:new Map()};const layers=brushLayers(settings?.brushLayers).filter(l=>l.enabled&&(preview||l.applied)&&l.height!==null&&l.cells.length),mask=maskFor(layers);if(!layers.length)return {roads:[],lots:[],layers,mask};
 const h=g.size/2,old=dataset.roads||[],native=roadGrid([...old,...authoredRoads(layout)],settings),grid=native.grid,segments=native.segments,original=segments.filter(s=>s.r.source!=='authored-brush-guard'),obstacles=new Grid(),roads=[],lots=[],ids=new Set([...old.map(r=>r.id),...(g.buildings||[]).filter(b=>b.brushLayerId).map(b=>b.id)]);
 
 for(const a of layout?.actors||[]){if(a.type==='route'||!['building','scene','spawn','item','npc','enemy','ally'].includes(a.type))continue;const [x,,z]=a.position||[];if(!Number.isFinite(x+z))continue;const r=Math.max(1.2,2*Math.max(1,...(a.scale||[1]).map(Math.abs)),Number(a.entity?.width||0)/2,Number(a.entity?.depth||0)/2),p=[[x-r,z-r],[x+r,z-r],[x+r,z+r],[x-r,z+r]];obstacles.add(bounds(p),p)}
 const roadFree=(a,b,w,parent=null,join=null)=>{const poly=radiusPoly(a,b,w+.5),bb=pad(bounds(poly),9);if(obstacles.query(bb).some(p=>conflict(poly,p)))return false;return !grid.query(bb).some(s=>{if(s===parent||join&&s.r.id===parent?.r.id&&dist(join,s.a,s.b)<s.w+2)return false;return segDist(a,b,s.a,s.b)<(w+s.w)/2+.5})};
 for(const l of layers){if(!l.roads||settings.roads===false)continue;let made=0,candidates=[];const region=mask;for(const s of original){if(s.r.road?.mark==='none')continue;const u=unit(sub(s.b,s.a)),v=[-u[1],u[0]],steps=Math.max(1,Math.ceil(s.L/l.roadSpacing));for(let i=0;i<steps;i++){const a=mix(s.a,s.b,(i+.5)/steps);for(const sign of [-1,1]){const d=mul(v,sign),start=add(a,mul(d,s.w/2+l.roadWidth/2+2));if(region.get(cell(...start))!==l)continue;const k=l.id+'|'+l.seed+'|'+s.r.id+'|'+s.i+'|'+i+'|'+sign;candidates.push({s,a,d,k,order:rnd(k)})}}}candidates.sort((a,b)=>a.order-b.order||a.k.localeCompare(b.k));
 for(const {s,a,d,k} of candidates.slice(0,400)){if(made>=64||roads.length>=256)break;if(roads.some(r=>len(sub([r.points[0][0],r.points[0][2]],a))<l.roadSpacing*.7))continue;const id='gisroad_gen_'+hash(k).toString(16)+'_0';if(ids.has(id)||l.excluded.includes(id))continue;const width=l.overrides[id]?.width||l.roadWidth;let b=null,pts=null;for(let L=Math.min(100,l.roadSpacing*2);L>=18;L-=4){const end=add(a,mul(d,L)),m=add(mix(a,end,.5),mul([-d[1],d[0]],L*l.curvature*(rnd(k+'bend')-.5))),start=add(a,mul(d,s.w/2+width/2+2));if(len(sub(m,a))<len(sub(start,a))+2)continue;const p1=radiusPoly(start,m,width+.2),p2=radiusPoly(m,end,width+.2);if(!maskContains(p1,l,mask)||!maskContains(p2,l,mask)||!roadFree(a,m,width,s,a)||!roadFree(m,end,width))continue;
 const y0=heightAt(g,...a),y1=l.height+l.offset;if(Math.abs(y1-y0)/Math.max(1,L*.65)>.20)continue;b=end;pts=[a,m,end];break}if(!b)continue;
 ids.add(id);const r={id,type:'route',name:l.name+' · '+l.roadKind,source:'brush',parentRoadId:s.r.id,brushLayerId:l.id,position:[0,0,0],rotation:[0,0,0],scale:[1,1,1],closed:false,smooth:false,points:pts.map((p,i)=>[p[0],i?l.height+l.offset:heightAt(g,...p),p[1]]),road:{enabled:true,width,mark:l.mark,color:l.roadColor,texture:l.roadTexture,brushLayer:l.id,brushKind:l.roadKind,brushJunction:l.junction}};roads.push(r);made++;for(let i=1;i<pts.length;i++){const q={r,a:pts[i-1],b:pts[i],L:len(sub(pts[i],pts[i-1])),w:width,i};grid.add(pad(bounds([q.a,q.b]),width/2),q);segments.push(q)}}}
 // Partition the remaining usable painted land, after roads, into fitted lots.
 // A compact road reservation includes curve/junction allowance. Mask is only a boundary, not a visible grid.
 const roadReserve=new Grid();
 for(const r of segments){const margin=Math.max(.10,Number(r.r.road?.brushJunction)||0)*.25+.12,p=radiusPoly(r.a,r.b,r.w+2*margin);roadReserve.add(pad(bounds(p),.05),p)}
 const polygonFree=(p,tree,gap=0)=>{const b=pad(cachedBounds(p),gap+.04);return !tree.query(b).some(q=>fastConflict(p,q,gap+.035))};
 const usedByLayer={};let attempts=0;
 for(const l of layers){if(settings.areas===false||l.density<=0)continue;
  const layerCells=l.cells.filter(k=>mask.get(k)===l),candidates=[];
  let usable=0,count=0,occupied=0,tries=0;
  for(const k of layerCells){const p=point(k),q=[p[0],p[1],p[0],p[1]];
   if(roadReserve.query(pad(q,l.setback+4)).some(r=>polygonDistance(r,p)<l.setback)||obstacles.query(q).some(r=>polygonDistance(r,p)<.01))continue;
   usable+=C*C;
   const seed=l.id+'|'+l.seed+'|'+k,id='gisgen_'+hash(seed).toString(16);
   candidates.push({p,seed,id,rank:rnd(seed+'order'),fine:false});
   if(l.infill)for(const [i,dx,dz] of [[0,-1,-1],[1,1,-1],[2,1,1],[3,-1,1]]){const s=seed+'|fill'+i;candidates.push({p:[p[0]+dx,p[1]+dz],seed:s,id:'gisgen_'+hash(s).toString(16),rank:rnd(s+'order'),fine:true})}
  }
  const target=usable*l.density/100;
  candidates.sort((a,b)=>Number(!!l.overrides[b.id])-Number(!!l.overrides[a.id])||Number(a.fine)-Number(b.fine)||a.rank-b.rank||a.id.localeCompare(b.id));
  // First pass lays medium/large masses, next pass uses adaptive sizes to occupy narrow residual plots.
  const pending=[],maxAttempts=Math.min(26000,Math.max(2400,layerCells.length*12));
  const attempt=(c,infill=false)=>{
   if(ids.has(c.id)||l.excluded.includes(c.id)||count>=600||lots.length>=1600||tries>=maxAttempts||attempts>=100000)return false;
   const {p,seed,id}=c,edit=l.overrides[id],center=[p[0]+(edit?.x||0),p[1]+(edit?.z||0)],scale=edit?.scale||1;
   if(mask.get(cell(...center))!==l)return false;
   const centerBox=[center[0],center[1],center[0],center[1]];if(!edit&&(obstacles.query(centerBox).some(q=>polygonDistance(q,center)<.05)||roadReserve.query(pad(centerBox,l.setback+1)).some(q=>polygonDistance(q,center)<l.setback)))return false;
   const near=grid.query(pad([center[0],center[1],center[0],center[1]],70)).map(s=>({s,d:dist(center,s.a,s.b)})).sort((a,b)=>a.d-b.d||a.s.r.id.localeCompare(b.s.r.id));
   const nearest=near[0]?.s,baseU=nearest?unit(sub(nearest.b,nearest.a)):[1,0];
   const wallGap=l.gap/2,min=l.minSize,max=l.maxSize,randomW=min+(max-min)*rnd(seed+'w'),randomD=min+(max-min)*rnd(seed+'d');
   const kind=l.shape==='mixed'?FOOTPRINT_KINDS[Math.floor(rnd(seed+'shape')*FOOTPRINT_KINDS.length)]:l.shape;
   const kinds=l.shape==='mixed'?[kind,...['l','t','u','z','cross','bevel','rectangle'].filter(k=>k!==kind).sort((a,b)=>rnd(seed+a)-rnd(seed+b))]:[kind];
   // Avoid quadratic attempts over already full sites. A concave mass may have a free notch, so use a small disk only.
   
   const sizes=infill?[[Math.max(min,randomW*.70),Math.max(min,randomD*.70)],[min,Math.max(min,randomD*.8)],[min,min]]:[[randomW,randomD],[Math.max(min,randomW*.8),Math.max(min,randomD*.8)]];
   const angles=edit?[edit.rotation||0]:infill?[0,90,15,-15]:[0,90];
   for(const [w0,d0] of sizes){for(const angle of angles){const theta=angle*Math.PI/180,u=[baseU[0]*Math.cos(theta)-baseU[1]*Math.sin(theta),baseU[0]*Math.sin(theta)+baseU[1]*Math.cos(theta)];
    // Most sites need only the chosen silhouette; mixed fallback is restricted to infill.
    for(const k of (infill?kinds.slice(0,3).concat(kinds.includes('rectangle')?['rectangle']:[]):[kind])){
     if(++tries>maxAttempts||++attempts>100000)return false;
     const shape=footprintShape(center,u,w0*scale,d0*scale,k,rnd(seed+'form'),rnd(seed+'mirror')<.5);
     if(!shape.every(q=>q.every(x=>Math.abs(x)<h-1)))continue;
     // The requested building gap is minimum wall-to-wall distance; a sidewalk need not add the gap twice.
     const widths=l.fitSidewalk?[l.sidewalk,Math.min(l.sidewalk,1.6),Math.min(l.sidewalk,.9),Math.min(l.sidewalk,.45),Math.min(l.sidewalk,.15)]:[l.sidewalk];
     const smallest=Math.min(...widths),smallReserve=offset(shape,Math.max(smallest,wallGap)+.025),smallOuter=offset(shape,smallest);
     // If minimum legal buffer cannot fit, no wider sidewalk can fit.
     if(!maskContains(smallReserve,l,mask)||!polygonFree(smallReserve,obstacles)||!polygonFree(smallOuter,roadReserve,l.setback)||!validRing(shape,smallReserve))continue;
     const reserveCache=new Map([[Math.max(smallest,wallGap),smallReserve]]);
     for(const sidewalk of [...new Set(widths)]){
      const key=Math.max(sidewalk,wallGap),outer=sidewalk===smallest?smallOuter:offset(shape,sidewalk);let reserved=reserveCache.get(key);
      if(reserved===false)continue;if(!reserved){reserved=offset(shape,key+.025);if(!maskContains(reserved,l,mask)||!polygonFree(reserved,obstacles)||!validRing(shape,reserved)){reserveCache.set(key,false);continue}reserveCache.set(key,reserved)}
      if(!polygonFree(outer,roadReserve,l.setback)||!validRing(shape,outer))continue;
      ids.add(id);lots.push({id,points:shape,outer,generated:true,sourceRoadId:nearest?.r.id||'',brushLayerId:l.id,brushHeight:l.height+l.offset,brushSidewalk:sidewalk,brushProfile:l.profile,brushFloors:l.floors,brushShape:k});obstacles.add(bounds(reserved),reserved);occupied+=Math.abs(signedArea(reserved));count++;return true
     }
    }
   }}
   return false
  };
  for(const c of candidates){if(c.fine&&!l.overrides[c.id]){pending.push(c);continue}if(occupied>=target&&!l.overrides[c.id])continue;if(!attempt(c))pending.push(c)}
  if(l.infill)for(const c of pending){if(occupied>=target||tries>=maxAttempts||attempts>=100000||count>=600||lots.length>=1600)break;attempt(c,true)}
  usedByLayer[l.id]={usable,occupied,count,target,attempts:tries};
 }

 return {roads,lots,layers,mask,packing:usedByLayer}
}
export function flattenBrushTerrain(g,generated,settings,roads){if(!generated.layers.length)return g;const adaptive=1+2**Math.ceil(Math.log2(Math.max(64,Math.min(1024,g.size/4)))),N=Math.max(g.n,settings.terrainResolution||129,adaptive),step=g.size/(N-1),h=g.size/2,H=new Float64Array(N*N),mask=generated.mask,{grid}=roadGrid(roads,settings),guard=step*Math.SQRT2+.04;
 const changes=new Map(),lo=v=>clamp(Math.ceil((v+h)/step),0,N-1),hi=v=>clamp(Math.floor((v+h)/step),0,N-1);
 for(const [k,l] of mask){const [i,j]=xy(k),L=i*C,T=j*C,R=L+C,B=T+C,edge=[[-1,0],[1,0],[0,-1],[0,1]].some(([dx,dz])=>mask.get(key(i+dx,j+dz))!==l),r=edge?l.smooth:0;for(let z=lo(T-r);z<=hi(B+r);z++)for(let x=lo(L-r);x<=hi(R+r);x++){const X=x*step-h,Z=z*step-h,d=Math.hypot(Math.max(L-X,0,X-R),Math.max(T-Z,0,Z-B)),own=mask.get(cell(X,Z));if(own&&own!==l||!own&&d>=r)continue;const u=own?1:clamp(1-d/r,0,1),w=u*u*(3-2*u),idx=z*N+x,old=changes.get(idx);if(!old||w>old.w)changes.set(idx,{l,w})}}
 for(let z=0;z<N;z++)for(let x=0;x<N;x++)H[z*N+x]=heightAt(g,x*step-h,z*step-h)*10;
 for(const [idx,{l,w}] of changes){const X=(idx%N)*step-h,Z=Math.floor(idx/N)*step-h;if(grid.query(pad([X,Z,X,Z],guard+9)).some(s=>dist([X,Z],s.a,s.b)<s.w/2+guard))continue;H[idx]+=(10*Math.max(0,l.height+l.offset)-H[idx])*w}
 return {...g,n:N,heights:H,brushFlattened:true}
}

const terrainCache=new WeakMap(),sourceCache=new WeakMap(),cache=new WeakMap();
export function brushOnlyTerrain(g){if(!g?.buildings?.some(b=>!b.brushLayerId))return g;let result=terrainCache.get(g);if(!result){result={...g,buildings:g.buildings.filter(b=>b.brushLayerId)};terrainCache.set(g,result)}return result}
function brushSource(dataset){const g=brushOnlyTerrain(dataset.gis);if(g===dataset.gis)return dataset;let value=sourceCache.get(dataset);if(!value){value={...dataset,gis:g};sourceCache.set(dataset,value)}return value}
export function brushDataset(dataset,settings,layout){if(!dataset?.gis)return dataset;dataset=brushSource(dataset);if(!settings?.brushLayers?.some(l=>l.applied&&l.enabled&&l.cells.length))return dataset;const k=JSON.stringify([settings.brushLayers,settings.terrainResolution,settings.roadWidth,settings.roadStyles,settings.roadLimits,settings.roads,settings.areas,layout?.actors]),prev=cache.get(dataset);if(prev?.key===k)return prev.value;const q=generateBrush(dataset,settings,layout),g=flattenBrushTerrain(dataset.gis,q,settings,[...(dataset.roads||[]),...authoredRoads(layout)]),value={...dataset,gis:{...g,buildings:q.lots},roads:[...(dataset.roads||[]),...q.roads],districtBrush:{roads:q.roads.length,lots:q.lots.length,layers:q.layers.length,packing:q.packing}};cache.set(dataset,{key:k,value});return value}
