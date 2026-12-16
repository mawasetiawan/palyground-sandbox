// Structural collision generated lazily per nearby building, independent of visual LOD.
// Interior furnishings and upper stairs are decorative in this revision.
import {buildingIndex} from './world.mjs';
import {heightAt} from '../world-gis.mjs?v=0.4.16';
const at=(p,y)=>[p[0],y,p[1]],quad=(a,b,c,d)=>[[a,b,c],[a,c,d]];
function globalPoints(p){return p.points.map(([x,z])=>[x+p.origin[0],z+p.origin[2]])}
export function foundationExtras(plan,g){
 const p=plan.sidewalkOuter||globalPoints(plan),Y=plan.origin[1],out=[];
 for(let i=0;i<p.length;i++){
  const a=p[i],b=p[(i+1)%p.length],length=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.min(40,Math.ceil(length/2)));
  for(let j=0;j<n;j++){const t=j/n,u=(j+1)/n,x=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t],z=[a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u],h0=Math.min(Y,heightAt(g,...x)-.02),h1=Math.min(Y,heightAt(g,...z)-.02);if(Y-h0>.015||Y-h1>.015)out.push(...quad(at(x,h0),at(z,h1),at(z,Y),at(x,Y)))}
 }
 for(const d of plan.doors){if(!d.accessible)continue;const [nx,,nz]=d.normal,tx=-nz,tz=nx,w=d.clearWidth/2,entry=d.position,run=Math.min(.45,(plan.sidewalkWidth||0)*.65),outer=[entry[0]+nx*run,Y+.18,entry[2]+nz*run];const a=[outer[0]+tx*w,outer[1]+.015,outer[2]+tz*w],b=[outer[0]-tx*w,outer[1]+.015,outer[2]-tz*w],c=[entry[0]-tx*w,entry[1],entry[2]-tz*w],e=[entry[0]+tx*w,entry[1],entry[2]+tz*w];out.push(...quad(a,b,c,e));const i=[entry[0]-nx*.18-tx*w,entry[1],entry[2]-nz*.18-tz*w],j=[entry[0]-nx*.18+tx*w,entry[1],entry[2]-nz*.18+tz*w];out.push(...quad(e,c,i,j))}
 if(plan.approach){const {from,to,normal,width}=plan.approach,tx=-normal[2]*width/2,tz=normal[0]*width/2,a=[from[0]+tx,from[1]+.015,from[2]+tz],b=[from[0]-tx,from[1]+.015,from[2]-tz],c=[to[0]-tx,to[1],to[2]-tz],d=[to[0]+tx,to[1],to[2]+tz];out.push(...quad(a,b,c,d))}
 // Fallback pavement polygons are shared with the visual mesh through foundationExtras.
 for(const p of plan.sidewalkPatches||[]){for(let i=1;i<p.length-1;i++)out.push([at(p[0],Y+.18),at(p[i+1],Y+.18),at(p[i],Y+.18)]);for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length],h0=Math.min(Y,heightAt(g,...a)-.015),h1=Math.min(Y,heightAt(g,...b)-.015);if(Y-h0>.01||Y-h1>.01)out.push(...quad(at(a,h0),at(b,h1),at(b,Y+.18),at(a,Y+.18)))}}
 return out
}
export function structuralTriangles(plan,g){
 const p=globalPoints(plan),Y=plan.origin[1],floor=Y+.24,H=Y+plan.height,wallY=Y+.18,out=[...foundationExtras(plan,g),...terrainApronTriangles(plan,g)];
 if(plan.sidewalkOuter&&plan.sidewalkWidth!==0){const outer=plan.sidewalkOuter,inner=p.map((v,i)=>v.map((x,k)=>x+(outer[i][k]-x)*2.65/2.84));for(let i=0;i<p.length;i++){const j=(i+1)%p.length;out.push(...quad(at(p[i],Y+.18),at(p[j],Y+.18),at(inner[j],Y+.18),at(inner[i],Y+.18)),...quad(at(inner[i],Y+.18),at(inner[j],Y+.18),at(outer[j],Y+.145),at(outer[i],Y+.145)))}}const cap=y=>{for(const [a,b,c] of plan.triangles)out.push([at(p[a],y),at(p[c],y),at(p[b],y)])};cap(floor);for(let f=1;f<plan.floors;f++)cap(Y+.18+3.65+(f-1)*3.1+.14);cap(H);
 for(let i=0;i<p.length;i++){
  const a=p[i],b=p[(i+1)%p.length],len=Math.hypot(b[0]-a[0],b[1]-a[1]),pt=u=>[a[0]+(b[0]-a[0])*u/len,a[1]+(b[1]-a[1])*u/len];
  const wall=(l,r,y0,y1)=>{if(r-l>.001&&y1-y0>.001)out.push(...quad(at(pt(l),y0),at(pt(l),y1),at(pt(r),y1),at(pt(r),y0)))};
  const d=plan.doors.find(d=>d.edge===i&&d.kind==='entry'&&d.state==='open');if(!d){wall(0,len,wallY,H);continue}const left=d.u-d.clearWidth/2,right=d.u+d.clearWidth/2;wall(0,left,wallY,H);wall(right,len,wallY,H);wall(left,right,Y+.18+d.height-.065,H)
 }
 return out
}
export function createBuildingCollider(g,authored,createMesh){
 const idx=buildingIndex(g);if(!idx?.rows.length)return authored;const cache=new Map(),limit=192;
 return {count:(authored?.count||0)+idx.rows.length,query(box){
  const out=authored?.query(box)||[],b=[box.min[0]-18,box.min[2]-18,box.max[0]+18,box.max[2]+18];
  for(const row of idx.query(b)){const p=idx.plan(row.id);if(box.min[1]>p.origin[1]+p.height+1)continue;let c=cache.get(row.id);if(!c){c=createMesh(structuralTriangles(p,g));if(cache.size>=limit)cache.delete(cache.keys().next().value);cache.set(row.id,c)}else{cache.delete(row.id);cache.set(row.id,c)}out.push(...c.query(box))}
  return out
 },get cachedBuildings(){return cache.size}}
}

// Fine local terrain shoulder, identical in renderer and collision.
export function terrainApronTriangles(plan,g){const p=plan.sidewalkOuter,q=plan.apronOuter,Y=plan.origin[1],out=[];if(!p||!q||!plan.sidewalkWidth)return out;
 const mix=(a,b,t)=>a.map((v,k)=>v+(b[k]-v)*t);
 for(let i=0;i<p.length;i++){const j=(i+1)%p.length,a=p[i],b=p[j],c=q[j],d=q[i],n=Math.max(1,Math.min(100,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1]))));if(Math.hypot(a[0]-d[0],a[1]-d[1])+Math.hypot(b[0]-c[0],b[1]-c[1])<.001)continue;
 for(let k=0;k<n;k++){const u=k/n,v=(k+1)/n,A=mix(a,b,u),B=mix(a,b,v),C=mix(d,c,v),D=mix(d,c,u),hC=heightAt(g,...C),hD=heightAt(g,...D);if(Math.abs(Y-hC)<.015&&Math.abs(Y-hD)<.015)continue;out.push(...quad(at(A,Y),at(B,Y),at(C,hC+.003),at(D,hD+.003)))}}return out}
