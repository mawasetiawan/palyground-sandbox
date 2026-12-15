// Parking clearance uses oriented chassis bounds, not a circumscribed circle.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function parkingFootprint(d,scale=[1,1,1],shape=null){
 if(shape?.min?.length===3&&shape?.max?.length===3&&[...shape.min,...shape.max].every(Number.isFinite))return {minX:shape.min[0],maxX:shape.max[0],minZ:shape.min[2],maxZ:shape.max[2]};
 const r=Math.max(.1,d.radius||.85),sx=Math.abs(scale[0]||1),sz=Math.abs(scale[2]||1),x=r*sx,z=Math.max(r,(d.vehicle?.wheelbase||2.4)/2+(d.vehicle?.wheelRadius||.35)+.25)*sz;return {minX:-x,maxX:x,minZ:-z,maxZ:z}
}
export function parkingCorners(p,f){const c=Math.cos(p.angle||0),s=Math.sin(p.angle||0);return [[f.minX,f.minZ],[f.maxX,f.minZ],[f.maxX,f.maxZ],[f.minX,f.maxZ]].map(([x,z])=>({x:p.x+x*c+z*s,z:p.z-x*s+z*c}))}
export function parkingRadius(f){return Math.hypot(Math.max(Math.abs(f.minX),Math.abs(f.maxX)),Math.max(Math.abs(f.minZ),Math.abs(f.maxZ)))}
const pointSegment=(p,a,b)=>{const x=b.x-a.x,z=b.z-a.z,t=clamp(((p.x-a.x)*x+(p.z-a.z)*z)/(x*x+z*z||1),0,1);return Math.hypot(p.x-a.x-x*t,p.z-a.z-z*t)};
export function roadFootprintDistance(p,f,a,b){
 const c=Math.cos(p.angle||0),s=Math.sin(p.angle||0),local=v=>{const x=v[0]-p.x,z=v[2]-p.z;return {x:x*c-z*s,z:x*s+z*c}},A=local(a),B=local(b),dx=B.x-A.x,dz=B.z-A.z;
 let lo=0,hi=1,intersects=true;for(const [v,d,min,max] of [[A.x,dx,f.minX,f.maxX],[A.z,dz,f.minZ,f.maxZ]]){if(Math.abs(d)<1e-10){if(v<min||v>max)intersects=false;continue}const t1=(min-v)/d,t2=(max-v)/d;lo=Math.max(lo,Math.min(t1,t2));hi=Math.min(hi,Math.max(t1,t2));if(lo>hi)intersects=false}if(intersects)return 0;
 const toBox=q=>Math.hypot(q.x-clamp(q.x,f.minX,f.maxX),q.z-clamp(q.z,f.minZ,f.maxZ));
 return Math.min(toBox(A),toBox(B),...[[f.minX,f.minZ],[f.maxX,f.minZ],[f.maxX,f.maxZ],[f.minX,f.maxZ]].map(([x,z])=>pointSegment({x,z},A,B)))
}
export function parkingOffsets(q,f,clearance=.15){const corners=parkingCorners({...q,x:0,z:0},f),inward=Math.max(0,...corners.map(p=>-p.x*q.nx-p.z*q.nz)),min=inward+clamp(clearance,.05,2);return [0,.05,.1,.2,.35,.5,.75,1,1.5].map(v=>min+v)}
// Distance to the same XZ ribbon triangles used for the road mesh, including mitred corners.
export function roadPolygonDistance(p,f,poly){
 const corners=parkingCorners(p,f),c=Math.cos(p.angle||0),s=Math.sin(p.angle||0),inBox=v=>{const x=v[0]-p.x,z=v[2]-p.z,u=x*c-z*s,w=x*s+z*c;return u>=f.minX&&u<=f.maxX&&w>=f.minZ&&w<=f.maxZ};
 const cross=(a,b,q)=>(b[0]-a[0])*(q.z-a[2])-(b[2]-a[2])*(q.x-a[0]);
 if(poly.some(inBox)||corners.some(q=>{const sides=poly.map((a,i)=>cross(a,poly[(i+1)%poly.length],q));return sides.every(v=>v>=-1e-8)||sides.every(v=>v<=1e-8)}))return 0;
 return Math.min(...poly.map((a,i)=>roadFootprintDistance(p,f,a,poly[(i+1)%poly.length])));
}
