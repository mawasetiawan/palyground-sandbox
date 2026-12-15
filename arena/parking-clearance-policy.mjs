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

// Separating-axis test on actual oriented footprints; margin is total required gap.
export function parkingOverlap(a,fa,b,fb,margin=.25){const A=parkingCorners(a,fa),B=parkingCorners(b,fb);for(const angle of [a.angle||0,b.angle||0])for(const [x,z] of [[Math.cos(angle),-Math.sin(angle)],[Math.sin(angle),Math.cos(angle)]]){const u=A.map(p=>p.x*x+p.z*z),v=B.map(p=>p.x*x+p.z*z);if(Math.max(...u)+margin<=Math.min(...v)||Math.max(...v)+margin<=Math.min(...u))return false}return true}
export function parkingConflict(p,f,other,g,spacing=0){
 if(p.id&&p.id===other.spawnPointId)return true;
 if(Math.abs((p.y||0)-(other.y||0))>=Math.max(2,other.height||0,p.height||0))return false;
 if(parkingOverlap(p,f,other,g,.25))return true;
 if(p.roadId&&p.roadId===other.roadId&&p.lane===other.lane){const a=p.angle||0,dx=other.x-p.x,dz=other.z-p.z,along=Math.abs(dx*Math.sin(a)+dz*Math.cos(a)),across=Math.abs(dx*Math.cos(a)-dz*Math.sin(a)),long=(f.maxZ-f.minZ+g.maxZ-g.minZ)*.5+.35,wide=(f.maxX-f.minX+g.maxX-g.minX)*.5;
 if(Number.isFinite(p.s)&&Number.isFinite(other.s)&&Math.abs(p.s-other.s)<Math.max(spacing,long)&&across<wide+1)return true;
 if(across<wide+.5&&along<Math.max(long,spacing))return true}
 return false
}
// Prefer a free longitudinal region, while keeping bounded near-observer interest.
export function spreadParkingPoints(points,occupied=[],limit=64){const rows=points.slice(),out=[],used=occupied.slice();while(rows.length&&out.length<limit){let best=0,score=-Infinity;for(let i=0;i<rows.length;i++){const p=rows[i],same=used.filter(q=>q.roadId===p.roadId&&q.lane===p.lane),gap=same.length?Math.min(...same.map(q=>Math.hypot(q.x-p.x,q.z-p.z))):60,n=Math.min(60,gap)-.05*(p.d||0);if(n>score){score=n;best=i}}const p=rows.splice(best,1)[0];out.push(p);used.push(p)}return out}
