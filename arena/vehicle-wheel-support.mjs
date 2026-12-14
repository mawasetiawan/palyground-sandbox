// Four virtual tire contacts. Gravity torque is computed about the support polygon,
// rather than treating the highest point under the chassis as a horizontal floor.
import {tiltVector} from './vehicle-terrain-pose.mjs?v=0.4.22';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),rad=Math.PI/180;
export function wheelFootprint(d,pivot,bottom=0){const L=Math.max(.25,d.vehicle.wheelbase),W=Math.max(.3,d.radius*1.6);return [[-W/2,L/2],[W/2,L/2],[-W/2,-L/2],[W/2,-L/2]].map(([x,z],i)=>({id:i,local:[pivot[0]+x,bottom,pivot[2]+z]}))}
export function localOffset(local,o){const a=o.angle||0,c=Math.cos(a),s=Math.sin(a);return tiltVector([local[0]*c+local[2]*s,local[1],-local[0]*s+local[2]*c],a,o.terrainPitch||0,o.terrainRoll||0)}
export function wheelContacts(o,d,pivot,bottom,sample){const reach=Math.max(.025,Math.min(.075,d.vehicle.wheelRadius*.15)),out=[];if(!upright(o))return out;for(const wheel of wheelFootprint(d,pivot,bottom)){const v=localOffset(wheel.local,o),p={x:o.x+v[0],y:(o.y||0)+v[1],z:o.z+v[2]},hit=sample(p,reach);if(hit&&Number.isFinite(hit.y)&&hit.y>=p.y-reach&&hit.y<=p.y+reach)out.push({...wheel,p,hit})}return out}
function closest(a,b,p){const dx=b.x-a.x,dz=b.z-a.z,t=clamp(((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz||1),0,1);return {x:a.x+t*dx,z:a.z+t*dz}}
function cross(a,b,c){return (b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x)}
function hull(points){const p=points.slice().sort((a,b)=>a.x-b.x||a.z-b.z);if(p.length<3)return p;const half=rows=>{const out=[];for(const q of rows){while(out.length>1&&cross(out.at(-2),out.at(-1),q)<=1e-8)out.pop();out.push(q)}return out};return [...half(p).slice(0,-1),...half(p.reverse()).slice(0,-1)]}
export function supportBalance(o,pivot,contacts){if(!contacts.length)return {stable:false,dx:0,dz:0,anchor:null};const v=localOffset(pivot,o),com={x:o.x+v[0],z:o.z+v[2]},poly=hull(contacts.map(c=>c.p));let nearest=poly[0],best=Infinity;const inside=poly.length>=3&&poly.every((a,i)=>cross(a,poly[(i+1)%poly.length],com)>=-1e-7);if(!inside)for(let i=0;i<poly.length;i++){const q=closest(poly[i],poly[(i+1)%poly.length],com),d=Math.hypot(q.x-com.x,q.z-com.z);if(d<best){best=d;nearest=q}}else {nearest=com;best=0}
 const a=o.angle||0,c=Math.cos(a),s=Math.sin(a),dx=com.x-nearest.x,dz=com.z-nearest.z;
 // Pivot about the nearest point on the actual supporting edge, interpolated in local wheel space.
 let anchor=null,err=Infinity;for(const u of contacts)for(const v of contacts){const q=closest(u.p,v.p,nearest),e=Math.hypot(q.x-nearest.x,q.z-nearest.z);if(e>=err)continue;err=e;const l=Math.hypot(v.p.x-u.p.x,v.p.z-u.p.z),t=l?Math.hypot(q.x-u.p.x,q.z-u.p.z)/l:0;anchor=u.local.map((x,i)=>x+(v.local[i]-x)*t)}
 return {stable:best<.045,dx:dx*c-dz*s,dz:dx*s+dz*c,anchor}
}
function slope(contacts,d,o){const avg=ids=>{const a=contacts.filter(c=>ids.includes(c.id));return a.length?a.reduce((s,c)=>s+c.hit.y,0)/a.length:null},front=avg([0,1]),rear=avg([2,3]),left=avg([0,2]),right=avg([1,3]);return {pitch:front!==null&&rear!==null?Math.atan2(rear-front,Math.max(.25,d.vehicle.wheelbase)):o.terrainPitch||0,roll:left!==null&&right!==null?Math.atan2(right-left,Math.max(.3,d.radius*1.6)):o.terrainRoll||0}}
export function supportTilt(o,d,pivot,contacts,rate,dt){const b=supportBalance(o,pivot,contacts),pitch=o.terrainPitch||0,roll=o.terrainRoll||0;let pv=rate.pitch||0,rv=rate.roll||0;dt=clamp(dt,0,.1);
 if(!contacts.length){pv*=Math.exp(-.4*dt);rv*=Math.exp(-.4*dt)}
 else if(b.stable){const tires=contacts.filter(c=>!c.body);if(tires.length===4&&upright(o)&&!contacts.some(c=>c.body)){const t=slope(tires,d,o),k=1-Math.exp(-12*dt);if(tires.every(q=>q.hit.normal)){const n=tires.reduce((a,q)=>a.map((v,i)=>v+q.hit.normal[i]),[0,0,0]),a=o.angle||0,c=Math.cos(a),s=Math.sin(a),x=n[0]*c-n[2]*s,z=n[0]*s+n[2]*c;t.pitch=Math.atan2(z,n[1]);t.roll=Math.atan2(-x,Math.hypot(n[1],z))}const diff=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));pv=dt?diff(pitch,clamp(t.pitch,-55*rad,55*rad))*k/dt:0;rv=dt?diff(roll,clamp(t.roll,-55*rad,55*rad))*k/dt:0}else {pv*=Math.exp(-12*dt);rv*=Math.exp(-12*dt);if(Math.abs(pv)<.025)pv=0;if(Math.abs(rv)<.025)rv=0}}
 else {const g=d.vehicle.gravity||16,m=Math.max(20,d.vehicle.mass||900),L=Math.max(.25,d.vehicle.wheelbase),W=Math.max(.3,d.radius*1.6),H=Math.max(.2,d.height),v=localOffset(pivot,o),a=b.anchor?localOffset(b.anchor,o):v,dy=v[1]-a[1],ip=m*((L*L+H*H)/12+b.dz*b.dz+dy*dy),ir=m*((W*W+H*H)/12+b.dx*b.dx+dy*dy);pv=(pv+m*g*b.dz/ip*dt)*Math.exp(-.75*dt);rv=(rv-m*g*b.dx/ir*dt)*Math.exp(-.75*dt)}
 pv=clamp(pv,-4.5,4.5);rv=clamp(rv,-4.5,4.5);return {pitch:pitch+pv*dt,roll:roll+rv*dt,rate:{pitch:pv,roll:rv},balance:b}
}
export function rotateAboutSupport(o,pitch,roll,local){const a=localOffset(local,o),q={...o,terrainPitch:pitch,terrainRoll:roll},b=localOffset(local,q);q.x+=a[0]-b[0];q.y=(q.y||0)+a[1]-b[1];q.z+=a[2]-b[2];return q}

// A fitted chassis can support the car when wheels no longer touch (rocker/roof).
export function upright(o){return Math.cos(o.terrainPitch||0)*Math.cos(o.terrainRoll||0)>.55}
export function massCenter(o,d,pivot){return pivot} // geometric COM proxy; same gravity acceleration for any mass
export function centerHeight(o,com){return (o.y||0)+localOffset(com,o)[1]}
const bodyCache=new WeakMap();
export function chassisSupportPoints(rest){
 if(!rest)return [];const old=bodyCache.get(rest);if(old)return old;
 const vertices=rest.vertices?.length?rest.vertices:(rest.triangles||[]).flatMap(t=>t.v||t);
 const points=[],keys=new Set();
 for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let z=-1;z<=1;z++){if(!x&&!y&&!z)continue;let best=null,score=-Infinity;for(const v of vertices){const q=x*v[0]+y*v[1]+z*v[2];if(q>score){score=q;best=v}}if(best){const k=best.map(v=>v.toFixed(4)).join(',');if(!keys.has(k)){keys.add(k);points.push(best.slice())}}}
 // Include vertices nearest the center of each face, to capture a narrow platform edge.
 if(vertices.length&&rest.min&&rest.max){const mid=rest.min.map((v,i)=>(v+rest.max[i])/2);for(let axis=0;axis<3;axis++)for(const side of [-1,1]){let best=null,score=Infinity;const edge=side<0?rest.min[axis]:rest.max[axis];for(const v of vertices){const d=Math.abs(v[axis]-edge)*4+Math.hypot(...v.map((q,i)=>i===axis?0:q-mid[i]));if(d<score){score=d;best=v}}if(best){const k=best.map(v=>v.toFixed(4)).join(',');if(!keys.has(k)){keys.add(k);points.push(best.slice())}}}}
 bodyCache.set(rest,points);return points
}
export function bodyContacts(o,points,sample){const out=[];for(let i=0;i<points.length;i++){const local=points[i],v=localOffset(local,o),p={x:o.x+v[0],y:(o.y||0)+v[1],z:o.z+v[2]},hit=sample(p,.035);if(hit&&Math.abs(hit.y-p.y)<=.035)out.push({id:4+i,local,p,hit,body:true})}return out}
export function gravityPoseAllowed(before,after,com,stable=false,airborne=false){return airborne||stable||centerHeight(after,com)<=centerHeight(before,com)+.001}

export function surfaceBodyContact(o,point){if(!Array.isArray(point)||point.length!==3||!point.every(Number.isFinite))return null;const v=[point[0]-o.x,point[1]-(o.y||0),point[2]-o.z],local=[[1,0,0],[0,1,0],[0,0,1]].map(axis=>localOffset(axis,o).reduce((sum,x,i)=>sum+x*v[i],0));return {id:100,local,p:{x:point[0],y:point[1],z:point[2]},hit:{y:point[1],source:'chassis'},body:true}}
