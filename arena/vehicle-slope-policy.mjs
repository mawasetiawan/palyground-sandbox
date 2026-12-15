import {wheelFootprint,localOffset,upright} from './vehicle-wheel-support.mjs?v=0.4.66';
// Continuous four-tire slope follower; it must not bridge a missing wheel or abrupt step.
const rad=Math.PI/180,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function slopeSettings(v={}){const n=(k,d,a,b)=>Number.isFinite(v[k])?clamp(v[k],a,b):d;const staticFriction=n('staticFriction',.95,0,2);return {maxSlope:n('maxSlope',50,10,55),staticFriction,stickness:n('stickness',1,0,1),slidingFriction:Math.min(staticFriction,n('slidingFriction',.65,0,2)),slopeContact:n('slopeContact',.24,.08,.45)}}
function worldWheel(o,local){const v=localOffset(local,o);return {x:o.x+v[0],y:(o.y||0)+v[1],z:o.z+v[2]}}
export function slopeFrame(o,next,d,pivot,bottom,sample){
 if(!upright(o))return null;const cfg=slopeSettings(d.vehicle),wheels=wheelFootprint(d,pivot,bottom),max=Math.tan(cfg.maxSlope*rad),reach=cfg.slopeContact,from=[],to=[];
 for(const w of wheels){const a=worldWheel(o,w.local),b=worldWheel(next,w.local),A=sample(a,reach),B=sample({...b,y:A?.y??b.y},reach+.16);if(!A||!B||!Number.isFinite(A.y)||!Number.isFinite(B.y))return null;
 const travel=Math.hypot(b.x-a.x,b.z-a.z);if(Math.abs(B.y-A.y)>.045+travel*max)return null;
 if(A.normal&&A.normal[1]<Math.cos(cfg.maxSlope*rad)-.015||B.normal&&B.normal[1]<Math.cos(cfg.maxSlope*rad)-.015)return null;from.push({...A,x:a.x,z:a.z});to.push({...B,x:b.x,z:b.z})}
 const heights=to.map(q=>q.y),L=Math.max(.25,d.vehicle.wheelbase),W=Math.max(.3,d.radius*1.6),normal=averageNormal(to),yaw=next.angle||0,cs=Math.cos(yaw),sn=Math.sin(yaw),nx=normal[0]*cs-normal[2]*sn,nz=normal[0]*sn+normal[2]*cs,coherent=to.every(q=>q.normal&&q.normal.reduce((sum,v,i)=>sum+v*normal[i],0)>.985),pitch=coherent?Math.atan2(nz,normal[1]):Math.atan2((heights[2]+heights[3]-heights[0]-heights[1])/2,L),roll=coherent?Math.atan2(-nx,Math.hypot(normal[1],nz)):Math.atan2((heights[1]+heights[3]-heights[0]-heights[2])/2,W);
 if(Math.hypot(Math.tan(pitch),Math.tan(roll))>max+.03)return null;
 const pose={...next,terrainPitch:pitch,terrainRoll:roll};
 const align=(p,refs)=>{const hs=[],hits=[];for(let i=0;i<wheels.length;i++){const v=worldWheel(p,wheels[i].local),r=refs[i],travel=Math.hypot(v.x-r.x,v.z-r.z),pred=planeHeight(r,v.x,v.z),hit=sample({...v,y:pred},reach);if(!hit||Math.abs(hit.y-r.y)>.045+travel*max||hit.normal&&Math.abs(hit.normal[1])<Math.cos(cfg.maxSlope*rad)-.015)return null;hs.push(hit.y-(v.y-p.y));hits.push({...hit,x:v.x,z:v.z})}if(Math.max(...hs)-Math.min(...hs)>reach)return null;return {y:Math.max(...hs)+.008,hits}};
 const start={...o,angle:next.angle,terrainPitch:pitch,terrainRoll:roll},a0=align(start,from),a1=align(pose,to);if(!a0||!a1||Math.abs(a0.y-o.y)>reach||Math.abs(a1.y-a0.y)>.075+Math.hypot(next.x-o.x,next.z-o.z)*max)return null;
 return {start:{...start,y:a0.y},end:{...pose,y:a1.y},startHits:a0.hits,endHits:a1.hits,terrainOnly:[...from,...to,...a0.hits,...a1.hits].every(q=>q.source==='terrain'),normal:averageNormal(a0.hits)}
}
export function averageNormal(hits){const a=hits.filter(x=>x.normal).reduce((a,x)=>a.map((v,i)=>v+x.normal[i]),[0,0,0]),l=Math.hypot(...a);return l?a.map(x=>x/l):[0,1,0]}
// Only extend actual wheel support planes; a nearby wall or unrelated step is not a support plane.
function planeHeight(h,x,z){const n=h.normal||[0,1,0];return h.y-(n[0]*(x-h.x)+n[2]*(z-h.z))/Math.max(.001,n[1])}
export function slopeChassisLift(pose,points,hits,sample,vehicle={},floorY=-Infinity){
 const cfg=slopeSettings(vehicle),reach=cfg.slopeContact;let lift=Math.max(0,floorY-pose.y);
 for(const q of points){const x=pose.x+q[0],y=pose.y+q[1],z=pose.z+q[2],hit=sample({x,y,z},reach);
  if(!hit||hit.y+.008<=y||!hit.normal||hit.normal[1]<Math.cos(cfg.maxSlope*rad)-.015)continue;
  const supported=hits.some(h=>h.normal&&h.normal.reduce((v,n,i)=>v+n*hit.normal[i],0)>.985&&Math.abs(planeHeight(h,x,z)-hit.y)<.035);
  if(supported)lift=Math.max(lift,hit.y+.008-y);
 }return lift<=reach?lift:null
}
// Stickness is extra low-speed holding traction, not a gravity multiplier or a position lock.
export function slopeAcceleration(normal,vehicle={},speed=Infinity){const {staticFriction,slidingFriction,stickness,maxSlope}=slopeSettings(vehicle),g=vehicle.gravity||16,ny=clamp(normal[1],0,1),sin=Math.hypot(normal[0],normal[2]),blend=clamp(1-Math.max(0,speed)/.15,0,1),hold=staticFriction+Math.max(0,Math.tan(maxSlope*rad)-staticFriction)*stickness*blend;if(sin<1e-6||sin<=hold*ny+1e-7)return {x:0,z:0,stuck:true};const a=Math.max(0,g*(sin-slidingFriction*ny));return {x:normal[0]/sin*a*ny,z:normal[2]/sin*a*ny,stuck:false}}

