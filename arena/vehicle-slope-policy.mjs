import {wheelFootprint,localOffset,upright} from './vehicle-wheel-support.mjs?v=0.4.66';
// Continuous four-tire slope follower; it must not bridge a missing wheel or abrupt step.
const rad=Math.PI/180,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function slopeSettings(v={}){const n=(k,d,a,b)=>Number.isFinite(v[k])?clamp(v[k],a,b):d;const staticFriction=n('staticFriction',.95,0,2);return {maxSlope:n('maxSlope',50,10,55),staticFriction,slidingFriction:Math.min(staticFriction,n('slidingFriction',.65,0,2)),slopeContact:n('slopeContact',.24,.08,.45)}}
function worldWheel(o,local){const v=localOffset(local,o);return {x:o.x+v[0],y:(o.y||0)+v[1],z:o.z+v[2]}}
export function slopeFrame(o,next,d,pivot,bottom,sample){
 if(!upright(o))return null;const cfg=slopeSettings(d.vehicle),wheels=wheelFootprint(d,pivot,bottom),max=Math.tan(cfg.maxSlope*rad),reach=cfg.slopeContact,from=[],to=[];
 for(const w of wheels){const a=worldWheel(o,w.local),b=worldWheel(next,w.local),A=sample(a,reach),B=sample({...b,y:A?.y??b.y},reach+.16);if(!A||!B||!Number.isFinite(A.y)||!Number.isFinite(B.y))return null;
 const travel=Math.hypot(b.x-a.x,b.z-a.z);if(Math.abs(B.y-A.y)>.045+travel*max)return null;
 if(A.normal&&A.normal[1]<Math.cos(cfg.maxSlope*rad)-.015||B.normal&&B.normal[1]<Math.cos(cfg.maxSlope*rad)-.015)return null;from.push(A);to.push(B)}
 const heights=to.map(q=>q.y),L=Math.max(.25,d.vehicle.wheelbase),W=Math.max(.3,d.radius*1.6),normal=averageNormal(to),yaw=next.angle||0,cs=Math.cos(yaw),sn=Math.sin(yaw),nx=normal[0]*cs-normal[2]*sn,nz=normal[0]*sn+normal[2]*cs,coherent=to.every(q=>q.normal&&q.normal.reduce((sum,v,i)=>sum+v*normal[i],0)>.985),pitch=coherent?Math.atan2(nz,normal[1]):Math.atan2((heights[2]+heights[3]-heights[0]-heights[1])/2,L),roll=coherent?Math.atan2(-nx,Math.hypot(normal[1],nz)):Math.atan2((heights[1]+heights[3]-heights[0]-heights[2])/2,W);
 if(Math.hypot(Math.tan(pitch),Math.tan(roll))>max+.03)return null;
 const pose={...next,terrainPitch:pitch,terrainRoll:roll};
 const align=(p,refs)=>{const hs=[];for(let i=0;i<wheels.length;i++){const v=worldWheel(p,wheels[i].local),hit=sample({...v,y:refs[i].y},reach);if(!hit)return null;hs.push(hit.y-(v.y-p.y))}if(Math.max(...hs)-Math.min(...hs)>reach)return null;return Math.max(...hs)+.008};
 const start={...o,angle:next.angle,terrainPitch:pitch,terrainRoll:roll},y0=align(start,from),y1=align(pose,to);if(y0===null||y1===null||Math.abs(y0-o.y)>reach||Math.abs(y1-y0)>.075+Math.hypot(next.x-o.x,next.z-o.z)*max)return null;
 return {start:{...start,y:y0},end:{...pose,y:y1},terrainOnly:[...from,...to].every(q=>q.source==='terrain'),normal:averageNormal(from)}
}
export function averageNormal(hits){const a=hits.filter(x=>x.normal).reduce((a,x)=>a.map((v,i)=>v+x.normal[i]),[0,0,0]),l=Math.hypot(...a);return l?a.map(x=>x/l):[0,1,0]}
export function slopeAcceleration(normal,vehicle={}){const {staticFriction,slidingFriction}=slopeSettings(vehicle),g=vehicle.gravity||16,ny=clamp(normal[1],0,1),sin=Math.hypot(normal[0],normal[2]);if(sin<1e-6||sin<=staticFriction*ny)return {x:0,z:0,stuck:true};const a=Math.max(0,g*(sin-slidingFriction*ny));return {x:normal[0]/sin*a*ny,z:normal[2]/sin*a*ny,stuck:false}}
