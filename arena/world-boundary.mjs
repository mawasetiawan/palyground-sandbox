// Analytic rounded rectangle; no mesh collider allocations or additional network state.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),num=(v,d)=>typeof v==='number'&&Number.isFinite(v)?v:d;
export const BOUNDARY_SIDES=['left','right','top','bottom'];
export function normalizeBoundary(raw={}){return {enabled:raw.enabled!==false,auto:raw.auto!==false,linked:raw.linked!==false,padding:Object.fromEntries(BOUNDARY_SIDES.map(k=>[k,clamp(num(raw.padding?.[k],20),0,4900)])),roundness:clamp(num(raw.roundness,15),0,100)}}
export function boundaryFor(layout,c={}){
 const size=Math.max(1,num(layout?.gisRef?.size,num(layout?.gis?.size,num(c.arena,22)))),half=size/2,raw=layout?.boundary,enabled=raw?raw.enabled!==false:!!(layout?.gis||layout?.gisRef),v=normalizeBoundary(raw),max=half*.85;
 const auto=Math.min(max,Math.ceil(100+num(c.maxZoom,28)+(c.vehicleZoomEnabled===false?0:num(c.vehicleZoomExtra,4)+num(c.vehicleZoomSpeedExtra,6))+8));
 const p=Object.fromEntries(BOUNDARY_SIDES.map(k=>[k,enabled?Math.min(max,v.auto?auto:v.padding[k]):0]));
 const minX=-half+p.left,maxX=half-p.right,minZ=-half+p.top,maxZ=half-p.bottom,hx=(maxX-minX)/2,hz=(maxZ-minZ)/2;
 return {enabled,size,padding:p,cx:(minX+maxX)/2,cz:(minZ+maxZ)/2,hx,hz,r:enabled?Math.min(hx,hz)*v.roundness/100:0}
}
export function projectBoundary(b,x,z,margin=0){
 const hx=Math.max(0,b.hx-margin),hz=Math.max(0,b.hz-margin),r=Math.max(0,Math.min(hx,hz,b.r-margin)),a=clamp(x-b.cx,-hx,hx),d=clamp(z-b.cz,-hz,hz),ix=hx-r,iz=hz-r,u=Math.max(0,Math.abs(a)-ix),v=Math.max(0,Math.abs(d)-iz),l=Math.hypot(u,v);
 if(l>r&&l>0)return {x:b.cx+Math.sign(a)*(Math.min(Math.abs(a),ix)+u*r/l),z:b.cz+Math.sign(d)*(Math.min(Math.abs(d),iz)+v*r/l)};
 return {x:b.cx+a,z:b.cz+d}
}
export function insideBoundary(b,x,z,margin=0){if(margin>b.hx||margin>b.hz)return false;const p=projectBoundary(b,x,z,margin);return Math.abs(p.x-x)<1e-6&&Math.abs(p.z-z)<1e-6}
export function shapeInsideBoundary(b,q,shape,r){if(!shape)return insideBoundary(b,q.x,q.z,r);return [shape.min[0],shape.max[0]].every(x=>[shape.min[2],shape.max[2]].every(z=>insideBoundary(b,q.x+x,q.z+z)))}
export function boundaryOutline(b,segments=16){const out=[];for(const [sx,sz,start] of [[1,1,0],[-1,1,90],[-1,-1,180],[1,-1,270]])for(let i=0;i<=segments;i++){const a=(start+i*90/segments)*Math.PI/180;out.push([b.cx+sx*(b.hx-b.r)+Math.cos(a)*b.r,b.cz+sz*(b.hz-b.r)+Math.sin(a)*b.r])}return out}
export function boundaryTrace(b,q,shape,r){const center={x:q.x+(shape?(shape.min[0]+shape.max[0])/2:0),z:q.z+(shape?(shape.min[2]+shape.max[2])/2:0)},corners=shape?[shape.min[0],shape.max[0]].flatMap(x=>[shape.min[2],shape.max[2]].map(z=>({x:q.x+x,z:q.z+z}))):[center];let best=null,loss=0;for(const p of corners){const v=projectBoundary(b,p.x,p.z,shape?0:r),d=Math.hypot(p.x-v.x,p.z-v.z);if(d>loss){loss=d;best={point:[v.x,q.y||0,v.z],normal:[(v.x-p.x)/d,0,(v.z-p.z)/d]}}}return best}
