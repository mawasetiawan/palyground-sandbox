import {routeSamples} from '../route-sampling.mjs';
// District brush: bounded deterministic paint mask, native GIS route/footprint overlay.
import {heightAt} from '../world-gis.mjs?v=0.4.16';
import {conflict,bounds,offset,validRing,polygonDistance} from '../procedural-building/sidewalk-surface.mjs';
export const BRUSH_CELL=4,MAX_BRUSH_CELLS=16000,MAX_BRUSH_LAYERS=12;
const C=BRUSH_CELL,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),n=(v,d,a,b)=>typeof v==='number'&&Number.isFinite(v)?clamp(v,a,b):d,key=(x,z)=>x+','+z,cell=(x,z)=>key(Math.floor(x/C),Math.floor(z/C)),xy=k=>k.split(',').map(Number),point=k=>xy(k).map(v=>(v+.5)*C),hash=s=>{let h=2166136261;for(const c of String(s))h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0},rnd=s=>hash(s)/4294967296;
const colors={village:'#8b7655',road:'#34383e',main:'#3c4149',highway:'#30343b'};
function objectOverrides(raw){const out={};for(const [id,v] of Object.entries(raw&&typeof raw==='object'?raw:{}).slice(0,512)){if(!/^gis(?:road_)?gen_[0-9a-f]+(?:_0)?$/.test(id)||!v||typeof v!=='object')continue;out[id]={x:n(v.x,0,-50,50),z:n(v.z,0,-50,50),rotation:n(v.rotation,0,-180,180),scale:n(v.scale,1,.5,2),width:n(v.width,0,0,15)}}return out}
export function brushLayer(raw={},index=0){const id=/^[a-z0-9_-]{1,32}$/i.test(raw.id||'')?raw.id:'layer_'+index,kind=Object.hasOwn(colors,raw.roadKind)?raw.roadKind:'road',min=n(raw.minSize,8,4,50),max=Math.max(min,n(raw.maxSize,16,4,60));return {id,name:String(raw.name||'District '+(index+1)).slice(0,48),enabled:raw.enabled!==false,locked:raw.locked===true,applied:raw.applied===true,offset:n(raw.offset,0,-100,100),smooth:n(raw.smooth,8,0,50),radius:n(raw.radius,25,4,150),seed:Math.round(n(raw.seed,1,0,999999)),density:n(raw.density,75,0,100),gap:n(raw.gap,3,.2,20),minSize:min,maxSize:max,shape:['rectangle','bevel','l','t','u','z','cross','mixed'].includes(raw.shape)?raw.shape:'mixed',infill:raw.infill!==false,adaptive:raw.adaptive!==false,fitSidewalk:raw.fitSidewalk!==false,profile:typeof raw.profile==='string'?raw.profile.slice(0,60):'auto',floors:Math.round(n(raw.floors,0,0,5)),roads:raw.roads!==false,roadKind:kind,roadWidth:n(raw.roadWidth,3,1,15),roadColor:/^#[a-f0-9]{6}$/i.test(raw.roadColor||'')?raw.roadColor:colors[kind],roadTexture:typeof raw.roadTexture==='string'&&/^assets\/[\w .\-/]+\.(png|jpg|jpeg|webp)$/i.test(raw.roadTexture)&&!raw.roadTexture.includes('..')?raw.roadTexture:'',mark:['none','solid','dashed','double'].includes(raw.mark)?raw.mark:'none',roadSpacing:n(raw.roadSpacing,38,15,150),curvature:n(raw.curvature,.15,0,.5),junction:n(raw.junction,1.5,0,8),setback:n(raw.setback,2,.2,12),sidewalk:n(raw.sidewalk,1.2,.1,5),overrides:objectOverrides(raw.overrides),cells:[...new Set((Array.isArray(raw.cells)?raw.cells:[]).filter(k=>typeof k==='string'&&/^-?\d{1,4},-?\d{1,4}$/.test(k)&&xy(k).every(v=>Math.abs(v)<=1250)))].slice(0,MAX_BRUSH_CELLS).sort(),excluded:[...new Set((Array.isArray(raw.excluded)?raw.excluded:[]).filter(v=>typeof v==='string'&&/^gis(?:road_)?gen_[0-9a-f]+(?:_0)?$/.test(v)))].slice(0,2000)}}
const normalizedLayers=new WeakMap();
export function brushLayers(raw){if(!Array.isArray(raw))return [];const cached=normalizedLayers.get(raw);if(cached)return cached;let count=0,ids=new Set();const result=(Array.isArray(raw)?raw:[]).slice(0,MAX_BRUSH_LAYERS).map((v,i)=>brushLayer(v||{},i)).filter(l=>{if(ids.has(l.id))return false;ids.add(l.id);l.cells=l.cells.slice(0,Math.max(0,MAX_BRUSH_CELLS-count));count+=l.cells.length;return true});normalizedLayers.set(raw,result);normalizedLayers.set(result,result);return result}
export function paintBrush(layer,x,z,y,erase=false,size=10000){const l=brushLayer(layer);if(l.locked||!Number.isFinite(x+z+y))return l;const set=new Set(l.cells),r=l.radius,h=size/2;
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
// Mix the seed before sampling independent dimensions (FNV alone correlates short suffixes).
const shapeRand=(seed,k)=>{let h=hash(seed+'|'+k);h=Math.imul(h^(h>>>16),0x7feb352d);h=Math.imul(h^(h>>>15),0x846ca68b);return ((h^(h>>>16))>>>0)/4294967296};
export function footprintShape(a,u,w,d,kind,variation=.5,flip=false){const v=[-u[1],u[0]],r=(k,lo,hi)=>lo+(hi-lo)*shapeRand(String(variation),k);let p;
 switch(kind){
 case 'l':{const x=r('legWidth',.30,.68),y=r('barDepth',.27,.65);p=[[0,0],[1,0],[1,y],[x,y],[x,1],[0,1]];break}
 case 't':{const y=r('barDepth',.23,.48),x=r('stemStart',.12,.32),z=1-r('stemEnd',.12,.32);p=[[0,0],[1,0],[1,y],[z,y],[z,1],[x,1],[x,y],[0,y]];break}
 case 'u':{const x=r('leftWidth',.20,.34),z=1-r('rightWidth',.20,.34),y=r('baseDepth',.24,.48),left=r('leftLength',.76,1),right=r('rightLength',.76,1);p=[[0,0],[1,0],[1,right],[z,right],[z,y],[x,y],[x,left],[0,left]];break}
 case 'z':{const x=r('lowerWidth',.58,.82),z=r('upperStart',.18,.42),lo=r('lowerDepth',.22,.40),hi=r('upperStartY',.60,.79);p=[[0,0],[x,0],[x,lo],[1,lo],[1,1],[z,1],[z,hi],[0,hi]];break}
 case 'cross':{const x=r('stemLeft',.20,.34),z=1-r('stemRight',.20,.34),l0=r('leftFront',.18,.39),l1=r('leftBack',.62,.82),r0=r('rightFront',.18,.39),r1=r('rightBack',.62,.82),left=r('leftReach',0,.07),right=r('rightReach',.93,1);p=[[x,0],[z,0],[z,r0],[right,r0],[right,r1],[z,r1],[z,1],[x,1],[x,l1],[left,l1],[left,l0],[x,l0]];break}
 case 'bevel':{const j=r('cornerA',.08,.17),k=r('cornerB',.08,.17),m=r('cornerC',.08,.17),n=r('cornerD',.08,.17);p=[[j,0],[1-k,0],[1,k],[1,1-m],[1-m,1],[n,1],[0,1-n],[0,j]];break}
 default:p=[[0,0],[1,0],[1,1],[0,1]]
 }
 if(flip)p=p.map(([x,y])=>[1-x,y]).reverse();
 const out=p.map(([x,y])=>add(add(a,mul(u,(x-.5)*w)),mul(v,(y-.5)*d)));return signedArea(out)<0?out.reverse():out
}
function nearestSegment(center,grid,segments){let best=null,bd=Infinity;for(const radius of [48,96,192,384]){for(const s of grid.query(pad([center[0],center[1],center[0],center[1]],radius))){const d=dist(center,s.a,s.b);if(d<bd-1e-7||Math.abs(d-bd)<=1e-7&&best&&s.r.id+'|'+s.i<best.r.id+'|'+best.i){best=s;bd=d}}if(best&&bd<=radius)return best}if(!best||bd>384)for(const s of segments){const d=dist(center,s.a,s.b);if(d<bd){best=s;bd=d}}return best}
function closestOn(p,s){const d=sub(s.b,s.a);return mix(s.a,s.b,clamp(dot(sub(p,s.a),d)/(dot(d,d)||1),0,1))}
function roadFrame(center,s){if(!s)return [1,0];let u=unit(sub(s.b,s.a));const toward=sub(closestOn(center,s),center);if(dot([u[1],-u[0]],toward)<0)u=mul(u,-1);return u}
// Prefer a real road-facing edge parallel to the tangent, on the road side of the building.
// The edge and outward normal are stored so the building generator uses the same facade.
export function footprintFront(shape,s){let best=null;const tangent=s?unit(sub(s.b,s.a)):null;for(let i=0;i<shape.length;i++){const a=shape[i],b=shape[(i+1)%shape.length],d=sub(b,a),L=len(d);if(L<1.2)continue;const u=mul(d,1/L),normal=[u[1],-u[0]],mid=mix(a,b,.5),q=s?closestOn(mid,s):null,to=q?sub(q,mid):normal,distTo=len(to),facing=dot(normal,unit(to)),parallel=tangent?Math.abs(dot(u,tangent)):1,score=(s?facing*14+parallel*8-distTo*.16-(facing<=0?35:0):0)+Math.min(L,12)*.35;
 if(!best||score>best.score)best={edge:i,normal,point:q,score,facing,parallel}}
 return best||{edge:0,normal:[0,-1],point:null,score:0,facing:0,parallel:0}
}
function simpleFootprint(p,u,max){if(signedArea(p)<1)return false;const v=[-u[1],u[0]],xs=p.map(q=>dot(q,u)),zs=p.map(q=>dot(q,v));if(Math.max(...xs)-Math.min(...xs)>max+.001||Math.max(...zs)-Math.min(...zs)>max+.001)return false;
 for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];if(len(sub(b,a))<.75)return false;for(let j=i+2;j<p.length;j++){if(i===0&&j===p.length-1)continue;const c=p[j],d=p[(j+1)%p.length];if(segDist(a,b,c,d)<.06)return false}}return true}
function shiftEdge(p,i,delta){const j=(i+1)%p.length,a=p[i],b=p[j],d=unit(sub(b,a)),prev=unit(sub(a,p[(i+p.length-1)%p.length])),next=unit(sub(p[(j+1)%p.length],b));if(Math.abs(dot(d,prev))>.001||Math.abs(dot(d,next))>.001)return null;const normal=[d[1],-d[0]],q=p.map(v=>v.slice());q[i]=add(a,mul(normal,delta));q[j]=add(b,mul(normal,delta));return q}
export function generateBrush(dataset,settings,layout,{preview=false}={}){const g=dataset?.gis;if(!g)return {roads:[],lots:[],layers:[],mask:new Map()};const layers=brushLayers(settings?.brushLayers).filter(l=>l.enabled&&(preview||l.applied)&&l.cells.length),mask=maskFor(layers);if(!layers.length)return {roads:[],lots:[],layers,mask};
 const h=g.size/2,old=dataset.roads||[],native=roadGrid([...old,...authoredRoads(layout)],settings),grid=native.grid,segments=native.segments,original=segments.filter(s=>s.r.source!=='authored-brush-guard'),obstacles=new Grid(),roads=[],lots=[],ids=new Set([...old.map(r=>r.id),...(g.buildings||[]).filter(b=>b.brushLayerId).map(b=>b.id)]);
 
 for(const a of layout?.actors||[]){if(a.type==='route'||!['building','scene','spawn','item','npc','enemy','ally'].includes(a.type))continue;const [x,,z]=a.position||[];if(!Number.isFinite(x+z))continue;const r=Math.max(1.2,2*Math.max(1,...(a.scale||[1]).map(Math.abs)),Number(a.entity?.width||0)/2,Number(a.entity?.depth||0)/2),p=[[x-r,z-r],[x+r,z-r],[x+r,z+r],[x-r,z+r]];obstacles.add(bounds(p),p)}
 const roadFree=(a,b,w,parent=null,join=null)=>{const poly=radiusPoly(a,b,w+.5),bb=pad(bounds(poly),9);if(obstacles.query(bb).some(p=>conflict(poly,p)))return false;return !grid.query(bb).some(s=>{if(s===parent||join&&s.r.id===parent?.r.id&&dist(join,s.a,s.b)<s.w+2)return false;return segDist(a,b,s.a,s.b)<(w+s.w)/2+.5})};
 for(const l of layers){if(!l.roads||settings.roads===false)continue;let made=0,candidates=[];const region=mask;for(const s of original){if(s.r.road?.mark==='none')continue;const u=unit(sub(s.b,s.a)),v=[-u[1],u[0]],steps=Math.max(1,Math.ceil(s.L/l.roadSpacing));for(let i=0;i<steps;i++){const a=mix(s.a,s.b,(i+.5)/steps);for(const sign of [-1,1]){const d=mul(v,sign),start=add(a,mul(d,s.w/2+l.roadWidth/2+2));if(region.get(cell(...start))!==l)continue;const k=l.id+'|'+l.seed+'|'+s.r.id+'|'+s.i+'|'+i+'|'+sign;candidates.push({s,a,d,k,order:rnd(k)})}}}candidates.sort((a,b)=>a.order-b.order||a.k.localeCompare(b.k));
 for(const {s,a,d,k} of candidates.slice(0,400)){if(made>=64||roads.length>=256)break;if(roads.some(r=>len(sub([r.points[0][0],r.points[0][2]],a))<l.roadSpacing*.7))continue;const id='gisroad_gen_'+hash(k).toString(16)+'_0';if(ids.has(id)||l.excluded.includes(id))continue;const width=l.overrides[id]?.width||l.roadWidth;let b=null,pts=null;for(let L=Math.min(100,l.roadSpacing*2);L>=18;L-=4){const end=add(a,mul(d,L)),m=add(mix(a,end,.5),mul([-d[1],d[0]],L*l.curvature*(rnd(k+'bend')-.5))),start=add(a,mul(d,s.w/2+width/2+2));if(len(sub(m,a))<len(sub(start,a))+2)continue;const p1=radiusPoly(start,m,width+.2),p2=radiusPoly(m,end,width+.2);if(!maskContains(p1,l,mask)||!maskContains(p2,l,mask)||!roadFree(a,m,width,s,a)||!roadFree(m,end,width))continue;
 const y0=heightAt(g,...a),y1=heightAt(g,...end);if(Math.abs(y1-y0)/Math.max(1,L*.65)>.20)continue;b=end;pts=[a,m,end];break}if(!b)continue;
 ids.add(id);const r={id,type:'route',name:l.name+' · '+l.roadKind,source:'brush',parentRoadId:s.r.id,brushLayerId:l.id,position:[0,0,0],rotation:[0,0,0],scale:[1,1,1],closed:false,smooth:false,points:pts.map(p=>[p[0],heightAt(g,...p),p[1]]),road:{enabled:true,width,mark:l.mark,color:l.roadColor,texture:l.roadTexture,brushLayer:l.id,brushKind:l.roadKind,brushJunction:l.junction}};roads.push(r);made++;for(let i=1;i<pts.length;i++){const q={r,a:pts[i-1],b:pts[i],L:len(sub(pts[i],pts[i-1])),w:width,i};grid.add(pad(bounds([q.a,q.b]),width/2),q);segments.push(q)}}}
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
   const near=grid.query(pad(q,48)).reduce((d,s)=>Math.min(d,dist(p,s.a,s.b)-s.w/2),Infinity),band=Number.isFinite(near)?Math.min(5,Math.floor(Math.max(0,near)/12)):6;candidates.push({p,seed,id,rank:rnd(seed+'order'),band,fine:false});
   if(l.infill)for(const [i,dx,dz] of [[0,-1,-1],[1,1,-1],[2,1,1],[3,-1,1]]){const s=seed+'|fill'+i;candidates.push({p:[p[0]+dx,p[1]+dz],seed:s,id:'gisgen_'+hash(s).toString(16),rank:rnd(s+'order'),band,fine:true})}
  }
  const target=usable*l.density/100;
  candidates.sort((a,b)=>Number(!!l.overrides[b.id])-Number(!!l.overrides[a.id])||Number(a.fine)-Number(b.fine)||a.band-b.band||a.rank-b.rank||a.id.localeCompare(b.id));
  // First pass lays medium/large masses, next pass uses adaptive sizes to occupy narrow residual plots.
  const pending=[],maxAttempts=Math.min(26000,Math.max(2400,layerCells.length*12));
  const attempt=(c,infill=false)=>{
   if(ids.has(c.id)||l.excluded.includes(c.id)||count>=600||lots.length>=1600||tries>=maxAttempts||attempts>=100000)return false;
   const {p,seed,id}=c,edit=l.overrides[id],center=[p[0]+(edit?.x||0),p[1]+(edit?.z||0)],scale=edit?.scale||1;
   if(mask.get(cell(...center))!==l)return false;
   const centerBox=[center[0],center[1],center[0],center[1]];if(!edit&&(obstacles.query(centerBox).some(q=>polygonDistance(q,center)<.05)||roadReserve.query(pad(centerBox,l.setback+1)).some(q=>polygonDistance(q,center)<l.setback)))return false;
   const nearest=nearestSegment(center,grid,segments),baseU=roadFrame(center,nearest);
   const wallGap=l.gap/2,min=l.minSize,max=l.maxSize,randomW=min+(max-min)*shapeRand(seed,'w'),randomD=min+(max-min)*shapeRand(seed,'d');
   const kind=l.shape==='mixed'?FOOTPRINT_KINDS[Math.floor(shapeRand(seed,'kind')*FOOTPRINT_KINDS.length)]:l.shape;
   const kinds=l.shape==='mixed'?[kind,...FOOTPRINT_KINDS.filter(k=>k!==kind).sort((a,b)=>shapeRand(seed,a)-shapeRand(seed,b))]:[kind];
   const sizes=infill?[[Math.max(min,randomW*.73),Math.max(min,randomD*.73)],[min,Math.max(min,randomD*.85)],[Math.max(min,randomW*.85),min],[min,min]]:[[randomW,randomD],[Math.max(min,randomW*.8),Math.max(min,randomD*.8)]];
   // Automatic orientation never drifts off the road tangent. User rotation remains an explicit override.
   const angles=edit?[edit.rotation||0]:[0,90];
   const widths=[...new Set(l.fitSidewalk?[l.sidewalk,Math.min(l.sidewalk,1.6),Math.min(l.sidewalk,.9),Math.min(l.sidewalk,.45),Math.min(l.sidewalk,.15)]:[l.sidewalk])],smallest=Math.min(...widths);
   const fit=(shape,u)=>{
     if(tries>=maxAttempts||attempts>=100000)return null;tries++;attempts++;
     if(!shape.every(q=>q.every(x=>Math.abs(x)<h-1))||!simpleFootprint(shape,u,max*scale))return null;
     const smallReserve=offset(shape,Math.max(smallest,wallGap)+.025),smallOuter=offset(shape,smallest);
     if(!maskContains(smallReserve,l,mask)||!polygonFree(smallReserve,obstacles)||!polygonFree(smallOuter,roadReserve,l.setback)||!validRing(shape,smallReserve))return null;
     const reserveCache=new Map([[Math.max(smallest,wallGap),smallReserve]]);
     for(const sidewalk of widths){const key=Math.max(sidewalk,wallGap),outer=sidewalk===smallest?smallOuter:offset(shape,sidewalk);let reserved=reserveCache.get(key);
      if(reserved===false)continue;if(!reserved){reserved=offset(shape,key+.025);if(!maskContains(reserved,l,mask)||!polygonFree(reserved,obstacles)||!validRing(shape,reserved)){reserveCache.set(key,false);continue}reserveCache.set(key,reserved)}
      if(!polygonFree(outer,roadReserve,l.setback)||!validRing(shape,outer))continue;
      const front=footprintFront(shape,nearest);return {shape,outer,reserved,sidewalk,front,u,area:signedArea(shape),score:signedArea(shape)+sidewalk*.45+(nearest?front.facing*2+front.parallel:0)}
     }return null
   };
   let best=null,kindChosen=kind,baseFits=0;
   // Try independent aspect ratios and family proportions; keep the highest-scoring feasible fit.
   search:for(const [w0,d0] of sizes){for(const angle of angles){const theta=angle*Math.PI/180,u=[baseU[0]*Math.cos(theta)-baseU[1]*Math.sin(theta),baseU[0]*Math.sin(theta)+baseU[1]*Math.cos(theta)];
    const families=infill?[...new Set(kinds.slice(0,3).concat(kinds.includes('rectangle')?['rectangle']:[]))]:[kind];
    for(const k of families){for(let variant=0;variant<(infill?2:1);variant++){
      if(tries>=maxAttempts||attempts>=100000)break search;
      const shape=footprintShape(center,u,w0*scale,d0*scale,k,seed+'|form'+variant,shapeRand(seed,'mirror'+variant)<.5),candidate=fit(shape,u);if(!candidate)continue;
      if(!best||candidate.score>best.score){best=candidate;kindChosen=k}if(++baseFits>=2)break search
    }}
   }}
   if(!best)return false;
   // Grow individual orthogonal edges into the actual free space, not a global uniform scale.
   // Each trial is checked against the paint boundary, setbacks, sidewalks, neighbors and max size.
   // Explicit per-instance scale/rotation overrides keep the chosen proportions, without auto-growth.
   if(!edit&&l.adaptive){let growth=0;for(let round=0;round<2;round++){const order=best.shape.map((_,i)=>i).sort((a,b)=>shapeRand(seed,'grow'+round+'|'+a)-shapeRand(seed,'grow'+round+'|'+b));for(const edge of order){if(growth>=12||tries>=maxAttempts||attempts>=100000)break;const step=Math.max(.35,Math.min(2,(max-min)*.35||max*.12))*(round?.5:1),q=shiftEdge(best.shape,edge,step);if(!q)continue;growth++;const next=fit(q,best.u);if(next&&next.area>best.area+.05&&next.score>=best.score)best=next}}}
   const {shape,outer,reserved,sidewalk,front}=best,bb=bounds(shape),anchor=[(bb[0]+bb[2])/2,(bb[1]+bb[3])/2];
   ids.add(id);lots.push({id,points:shape,outer,generated:true,sourceRoadId:nearest?.r.id||'',brushLayerId:l.id,brushHeight:Math.max(0,heightAt(g,...anchor)+l.offset),brushAnchor:anchor,brushBlend:l.smooth,brushSidewalk:sidewalk,brushProfile:l.profile,brushFloors:l.floors,brushShape:kindChosen,brushFront:front.edge,brushFacing:front.normal,brushRoadPoint:front.point});obstacles.add(bounds(reserved),reserved);occupied+=Math.abs(signedArea(reserved));count++;return true

  };
  for(const c of candidates){if(c.fine&&!l.overrides[c.id]){pending.push(c);continue}if(occupied>=target&&!l.overrides[c.id])continue;if(!attempt(c))pending.push(c)}
  if(l.infill)for(const c of pending){if(occupied>=target||tries>=maxAttempts||attempts>=100000||count>=600||lots.length>=1600)break;attempt(c,true)}
  usedByLayer[l.id]={usable,occupied,count,target,attempts:tries};
 }

 return {roads,lots,layers,mask,packing:usedByLayer}
}
// No district-wide flattening. Resample the original DEM to a bounded runtime grid;
// each individual lot is cut/filled AFTER road grading by prepareBuildingTerrain.
export function prepareBrushTerrain(g,generated,settings){if(!generated.layers.length)return g;const adaptive=1+2**Math.ceil(Math.log2(Math.max(64,Math.min(1024,g.size/4)))),N=Math.max(g.n,settings.terrainResolution||129,adaptive);
 if(N===g.n)return {...g,brushLocalPads:true};const step=g.size/(N-1),h=g.size/2,H=new Float64Array(N*N);
 for(let z=0;z<N;z++)for(let x=0;x<N;x++)H[z*N+x]=heightAt(g,x*step-h,z*step-h)*10;
 return {...g,n:N,heights:H,brushLocalPads:true}
}

const terrainCache=new WeakMap(),sourceCache=new WeakMap(),cache=new WeakMap();
export function brushOnlyTerrain(g){if(!g?.buildings?.some(b=>!b.brushLayerId))return g;let result=terrainCache.get(g);if(!result){result={...g,buildings:g.buildings.filter(b=>b.brushLayerId)};terrainCache.set(g,result)}return result}
function brushSource(dataset){const g=brushOnlyTerrain(dataset.gis);if(g===dataset.gis)return dataset;let value=sourceCache.get(dataset);if(!value){value={...dataset,gis:g};sourceCache.set(dataset,value)}return value}
export function brushDataset(dataset,settings,layout){if(!dataset?.gis)return dataset;dataset=brushSource(dataset);if(!settings?.brushLayers?.some(l=>l.applied&&l.enabled&&l.cells.length))return dataset;const k=JSON.stringify([settings.brushLayers,settings.terrainResolution,settings.roadWidth,settings.roadStyles,settings.roadLimits,settings.roads,settings.areas,layout?.actors]),prev=cache.get(dataset);if(prev?.key===k)return prev.value;const q=generateBrush(dataset,settings,layout),g=prepareBrushTerrain(dataset.gis,q,settings),value={...dataset,gis:{...g,buildings:q.lots},roads:[...(dataset.roads||[]),...q.roads],districtBrush:{roads:q.roads.length,lots:q.lots.length,layers:q.layers.length,packing:q.packing}};cache.set(dataset,{key:k,value});return value}
