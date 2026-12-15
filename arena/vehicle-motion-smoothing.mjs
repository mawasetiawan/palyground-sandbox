// Presentation-only filter, no authoritative position, velocity, wheel contact or collision writes.
const rad=Math.PI/180,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),num=(v,d,a,b)=>Number.isFinite(v)?clamp(v,a,b):d,angleDelta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
export function motionSmoothing(v={}){return {strength:num(v.motionSmoothing,.75,0,1),height:num(v.heaveResponse,9,2,40),tilt:num(v.tiltResponse,10,2,40),body:num(v.bodyResponse,14,2,40),wheel:num(v.wheelResponse,12,2,40)}}
function follow(old,target,dt,hz,limit,angle=false){const error=angle?angleDelta(old,target):target-old;const residual=clamp(error*Math.exp(-hz*dt),-limit,limit);return Math.abs(residual)<1e-5?target:target-residual}
// Bound positional lag by a small absolute distance. Filter vertical and angular contacts more strongly than horizontal movement.
export function smoothVehiclePose(previous,target,dt,vehicle={}){
 const cfg=motionSmoothing(vehicle),k=cfg.strength,t=clamp(dt||0,0,.1),fast=target.grounded===false||previous?.grounded===false||target.event!==previous?.event;
 if(!previous||!k||previous.generation!==target.generation||dt>.2||Math.hypot(target.x-previous.x,target.y-previous.y,target.z-previous.z)>2||target.grounded===false||previous.grounded===false)return {...target};
 const out={...target},gain=fast?4:1,rate=x=>gain*x/Math.max(.15,k);
 for(const f of ['x','z'])out[f]=follow(previous[f]??target[f],target[f],t,rate(24),.035*k);
 out.y=follow(previous.y??target.y,target.y,t,rate(cfg.height),.065*k);
 out.angle=follow(previous.angle??target.angle,target.angle,t,rate(24),1.2*rad*k,true);
 for(const f of ['terrainPitch','terrainRoll'])out[f]=follow(previous[f]??target[f],target[f],t,rate(cfg.tilt),3.5*rad*k,true);
 for(const f of ['bodyPitch','bodyRoll'])out[f]=follow(previous[f]??target[f],target[f],t,rate(cfg.body),4*rad*k,true);
 return out
}
// Wheel suspension is visual. Do not let a filtered upward correction leave a wheel visibly buried.
export function smoothWheelCorrection(old,target,dt,vehicle={},reset=false){const cfg=motionSmoothing(vehicle),k=cfg.strength;if(reset||!Number.isFinite(old)||!k||dt>.2)return target;const out=follow(old,target,clamp(dt||0,0,.1),cfg.wheel/Math.max(.15,k),.035*k);return Math.max(target-.008*k,out)}
