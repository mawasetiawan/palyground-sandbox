// Rigid concave triangle surfaces, without hull substitution.
import {createMeshCollider,closestSegmentTriangle} from './mesh-collision.mjs?v=0.3.20';
const E=1e-8,SKIN=.0005,add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,s)=>a.map(v=>v*s),dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len=a=>Math.hypot(...a),unit=a=>mul(a,1/(len(a)||1)),neg=a=>mul(a,-1);
export const MAX_EXACT_ACTOR_TRIANGLES=10000;
const bounds=points=>({min:[0,1,2].map(i=>Math.min(...points.map(p=>p[i]))),max:[0,1,2].map(i=>Math.max(...points.map(p=>p[i])))});
const interval=(p,n)=>{const x=p.map(v=>dot(v,n));return [Math.min(...x),Math.max(...x)]},edges=t=>t.v.map((v,i)=>sub(t.v[(i+1)%3],v)),centroid=t=>mul(t.v.reduce(add,[0,0,0]),1/3),at=(t,offset)=>({v:t.v.map(v=>add(v,offset)),normal:t.normal,min:add(t.min,offset),max:add(t.max,offset)});
export function exactShape(raw){if(!raw.length||raw.length>MAX_EXACT_ACTOR_TRIANGLES)throw Error('Exact Mesh: use 1–'+MAX_EXACT_ACTOR_TRIANGLES+' rigid triangles; no automatic fallback.');const collider=createMeshCollider(raw),box=bounds(raw.flat()),triangles=collider.query(box);if(!triangles.length)throw Error('Exact Mesh: no valid triangles');return {type:'exact',...box,triangles,collider}}
// Keep the original local-space BVH: transform query boxes instead of rebuilding every steering tick.
export function rotateExact(shape,rotate){
 const basis=[[1,0,0],[0,1,0],[0,0,1]].map(rotate),inverse=p=>basis.map(n=>dot(n,p)),corners=box=>{const out=[];for(const x of [box.min[0],box.max[0]])for(const y of [box.min[1],box.max[1]])for(const z of [box.min[2],box.max[2]])out.push([x,y,z]);return out};
 const box=bounds(corners(shape).map(rotate)),map=t=>{const v=t.v.map(rotate);return {...t,v,normal:rotate(t.normal),...bounds(v)}};
 const collider={count:shape.collider.count,query(box){const local=bounds(corners(box).map(inverse));return shape.collider.query(local).map(map).filter(t=>t.min.every((n,i)=>n<=box.max[i]&&t.max[i]>=box.min[i]))}};
 return {type:'exact',...box,collider,get triangles(){return shape.triangles.map(map)}}
}
export function exactWire(shape){return shape.triangles.flatMap(t=>[t.v[0],t.v[1],t.v[1],t.v[2],t.v[2],t.v[0]])}
function axes(a,b){const out=[],put=n=>{if(len(n)<E)return;n=unit(n);if(!out.some(x=>Math.abs(dot(x,n))>1-1e-6))out.push(n)};put(a.normal);put(b.normal);const ae=edges(a),be=edges(b);for(const x of ae)for(const y of be)put(cross(x,y));for(const x of ae)put(cross(a.normal,x));for(const x of be)put(cross(b.normal,x));return out}
export function sweepTriangle(a,b,d){let enter=-Infinity,exit=Infinity,normal=null;
 for(const n of axes(a,b)){const [lo,hi]=interval(a.v,n),[l,h]=interval(b.v,n),s=dot(d,n);if(Math.abs(s)<E){if(hi<l-E||lo>h+E)return null;continue}let t0=(l-hi)/s,t1=(h-lo)/s;if(t0>t1)[t0,t1]=[t1,t0];if(t0>enter){enter=t0;normal=s>0?neg(n):n}exit=Math.min(exit,t1);if(enter>exit+E)return null}
 if(exit<-E||enter>1+E)return null;if(enter<=E){const n=dot(b.normal,sub(centroid(a),b.v[0]))>=0?b.normal:neg(b.normal);if(dot(d,n)>=-E)return null;return {t:0,normal:n,depth:0}}return normal?{t:Math.min(1,Math.max(0,enter)),normal,depth:0}:null}
function crosses(a,b){const signed=a.v.map(v=>dot(b.normal,sub(v,b.v[0])));return Math.min(...signed)<-SKIN&&Math.max(...signed)>SKIN}
function intersects(a,b){if(!crosses(a,b)&&!crosses(b,a))return false;for(const n of axes(a,b)){const [l,h]=interval(a.v,n),[m,k]=interval(b.v,n);if(h<m-E||k<l-E)return false}return true}
const swept=(shape,start,end)=>({min:shape.min.map((v,i)=>v+Math.min(start[i],end[i])-SKIN),max:shape.max.map((v,i)=>v+Math.max(start[i],end[i])+SKIN)});
export function exactOverlap(collider,shape,start){if(!collider?.count)return false;for(const b of collider.query(swept(shape,start,start)))for(const a of shape.collider.query({min:b.min.map((v,i)=>v-start[i]-SKIN),max:b.max.map((v,i)=>v-start[i]+SKIN)}))if(intersects(at(a,start),b))return true;return false}
export function sweepExact(collider,shape,start,end){if(!collider?.count)return null;const d=sub(end,start);if(len(d)<E)return null;let best=null;
 for(const b of collider.query(swept(shape,start,end))){const box={min:b.min.map((v,i)=>v-Math.max(start[i],end[i])-SKIN),max:b.max.map((v,i)=>v-Math.min(start[i],end[i])+SKIN)};for(const a of shape.collider.query(box)){const hit=sweepTriangle(at(a,start),b,d);if(hit&&(!best||hit.t<best.t-E||Math.abs(hit.t-best.t)<=E&&dot(hit.normal,d)<dot(best.normal,d)))best=hit}}
 return best&&{...best,point:add(start,mul(d,Math.max(0,best.t-SKIN/(len(d)||1))))}}
export function moveExact(collider,shape,start,delta,floorEnabled=true){let pos=[start.x,start.y||0,start.z],remaining=[delta.x,delta.y||0,delta.z],wall=false,ceiling=false;const floor=-shape.min[1];if(floorEnabled&&pos[1]<floor)pos[1]=floor;
 for(let i=0;i<4;i++){const end=add(pos,remaining);if(floorEnabled&&end[1]<floor)end[1]=floor;remaining=sub(end,pos);const hit=sweepExact(collider,shape,pos,end);if(!hit){pos=end;break}const n=hit.normal;if(n[1]<-.55)ceiling=true;else if(Math.abs(n[1])<=.55)wall=true;pos=add(hit.point,mul(n,SKIN));if(floorEnabled&&pos[1]<floor)pos[1]=floor;const rest=mul(remaining,1-hit.t),into=dot(rest,n);remaining=into<0?sub(rest,mul(n,into)):rest;if(len(remaining)<E)break}
 const probe=sweepExact(collider,shape,pos,add(pos,[0,-.008,0]));return {x:pos[0],y:pos[1],z:pos[2],grounded:delta.y<=0&&(floorEnabled&&pos[1]<=floor+.001||probe?.normal?.[1]>.55),wall,ceiling}}
export function exactTouchesPawn(shape,origin,p,r,h,margin=0){const a=[p.x-origin[0],(p.y||0)+r-origin[1],p.z-origin[2]],b=[a[0],(p.y||0)+Math.max(r,h-r)-origin[1],a[2]],rad=r+margin,box={min:a.map((v,i)=>Math.min(v,b[i])-rad),max:a.map((v,i)=>Math.max(v,b[i])+rad)};for(const t of shape.collider.query(box)){const pair=closestSegmentTriangle(a,b,t);if(len(sub(...pair))<rad-SKIN)return true}return false}
