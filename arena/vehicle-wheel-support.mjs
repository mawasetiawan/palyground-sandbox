// Four virtual tire contacts. Gravity torque is computed about the support polygon,
// rather than treating the highest point under the chassis as a horizontal floor.
import {tiltVector} from './vehicle-terrain-pose.mjs?v=0.4.22';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),rad=Math.PI/180;
export function wheelFootprint(d,pivot,bottom=0){const L=Math.max(.25,d.vehicle.wheelbase),W=Math.max(.3,d.radius*1.6);return [[-W/2,L/2],[W/2,L/2],[-W/2,-L/2],[W/2,-L/2]].map(([x,z],i)=>({id:i,local:[pivot[0]+x,bottom,pivot[2]+z]}))}
export function localOffset(local,o){const a=o.angle||0,c=Math.cos(a),s=Math.sin(a);return tiltVector([local[0]*c+local[2]*s,local[1],-local[0]*s+local[2]*c],a,o.terrainPitch||0,o.terrainRoll||0)}
export function wheelContacts(o,d,pivot,bottom,sample){const reach=Math.max(.12,Math.min(.32,d.vehicle.wheelRadius*.7)),out=[];for(const wheel of wheelFootprint(d,pivot,bottom)){const v=localOffset(wheel.local,o),p={x:o.x+v[0],y:(o.y||0)+v[1],z:o.z+v[2]},hit=sample(p,reach);if(hit&&Number.isFinite(hit.y)&&hit.y>=p.y-reach&&hit.y<=p.y+reach)out.push({...wheel,p,hit})}return out}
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
 else if(b.stable){const t=slope(contacts,d,o),k=1-Math.exp(-12*dt);pv=dt?(clamp(t.pitch,-55*rad,55*rad)-pitch)*k/dt:0;rv=dt?(clamp(t.roll,-55*rad,55*rad)-roll)*k/dt:0}
 else {const g=d.vehicle.gravity||16,L=Math.max(.25,d.vehicle.wheelbase),W=Math.max(.3,d.radius*1.6),H=Math.max(.2,d.height),ip=(L*L+H*H)/12+b.dz*b.dz,ir=(W*W+H*H)/12+b.dx*b.dx;pv=(pv+g*b.dz/ip*dt)*Math.exp(-1.8*dt);rv=(rv-g*b.dx/ir*dt)*Math.exp(-1.8*dt)}
 pv=clamp(pv,-2.8,2.8);rv=clamp(rv,-2.8,2.8);return {pitch:clamp(pitch+pv*dt,-100*rad,100*rad),roll:clamp(roll+rv*dt,-100*rad,100*rad),rate:{pitch:pv,roll:rv},balance:b}
}
export function rotateAboutSupport(o,pitch,roll,local){const a=localOffset(local,o),q={...o,terrainPitch:pitch,terrainRoll:roll},b=localOffset(local,q);q.x+=a[0]-b[0];q.y=(q.y||0)+a[1]-b[1];q.z+=a[2]-b[2];return q}
