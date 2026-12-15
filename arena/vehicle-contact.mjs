import {wakeVehicle} from './vehicle-sleep-policy.mjs?v=0.4.69';
// Host-only two-body horizontal normal impulse. Mass is a tuning value in kg.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function physicsMass(d){return d?.kind==='constraint'?d.possession?.preset==='vehicle'?(d.possession.vehicle.mass??900):250:d?.kind==='interact'?Infinity:d?.physicsMass??(d?.kind==='heavy'?60: d?.kind==='consume'?3:12)}
export function collisionImpulse(a,b,nx,nz,ma,mb,e=.2){const length=Math.hypot(nx,nz);if(!Number.isFinite(length)||length<1e-8||!(ma>0)||!(mb>0)||!Number.isFinite(ma))return null;nx/=length;nz/=length;const ax=a.x||0,az=a.z||0,bx=b.x||0,bz=b.z||0,closing=(ax-bx)*nx+(az-bz)*nz;if(closing<=.001)return null;const j=(1+clamp(e,0,.65))*closing/(1/ma+1/mb);return {ax:ax-j/ma*nx,az:az-j/ma*nz,bx:bx+j/mb*nx,bz:bz+j/mb*nz,impulse:j,closing}}
export function recordVehicleContact(o,kind,now,mass,otherMass,result,before,after){o.vehicleEvent={seq:(o.vehicleEvent?.seq||0)+1,at:now,kind,mass,otherMass:Number.isFinite(otherMass)?otherMass:null,impulse:Math.round(result?.impulse||0),before:Math.round(before*1000)/1000,after:Math.round(after*1000)/1000,...(Array.isArray(result?.trace?.point)&&result.trace.point.length===3&&result.trace.point.every(Number.isFinite)?{point:result.trace.point.map(v=>Math.round(v*1000)/1000),...(Array.isArray(result.trace.normal)&&result.trace.normal.length===3&&result.trace.normal.every(Number.isFinite)?{normal:result.trace.normal.map(v=>Math.round(v*1000)/1000)}:{})}: {})}}
export function receiveVehicleImpulse(o,result,d,now,mass,otherMass,kind){wakeVehicle(o);const before=Math.hypot(o.vx||0,o.vz||0),after=Math.hypot(result.bx,result.bz);o.vx=result.bx;o.vz=result.bz;o.inertiaX=result.bx;o.inertiaZ=result.bz;o.driveSpeed=result.bx*Math.sin(o.angle||0)+result.bz*Math.cos(o.angle||0);o.impactLock=0;o.bodyPitch=clamp((o.bodyPitch||0)+(before-after)/Math.max(1,d.vehicle.maxSpeed)*d.vehicle.impactPitch*Math.PI/180,-d.vehicle.impactPitch*Math.PI/180,d.vehicle.impactPitch*Math.PI/180);recordVehicleContact(o,kind,now,mass,otherMass,result,before,after)}

// Approximate planar chassis inertia using scaled rest proxy dimensions.
export function chassisYawInertia(mass,width,length){return mass*Math.max(.02,(width*width+length*length)/12)}
// Midpoint of overlapping support faces prevents triangle seams from creating spurious yaw.
export function chassisContactPoint(a,b,nx,nz,trace){
 const l=Math.hypot(nx,nz);if(!(l>1e-8))return null;nx/=l;nz/=l;
 const point=trace?.point,valid=Array.isArray(point)&&point.length===3&&point.every(Number.isFinite);
 if((a.shape?.type==='exact'||b.shape?.type==='exact')&&valid)return point;
 const tx=-nz,tz=nx;
 function face(body,sign){const s=body.shape,o=body.origin,center=body.center;
  if(!s||s.type==='circle'||!s.vertices?.length){const r=s?.radius??body.radius;const x=center.x+sign*nx*r,z=center.z+sign*nz*r,t=x*tx+z*tz;return {lo:t,hi:t,n:x*nx+z*nz}}
  const verts=s.vertices.map(v=>[v[0]+o.x,v[2]+o.z]),edge=Math.max(...verts.map(v=>sign*(v[0]*nx+v[1]*nz))),f=verts.filter(v=>sign*(v[0]*nx+v[1]*nz)>=edge-.005),ts=f.map(v=>v[0]*tx+v[1]*tz);
  return {lo:Math.min(...ts),hi:Math.max(...ts),n:edge*sign}
 }
 const A=face(a,1),B=face(b,-1),lo=Math.max(A.lo,B.lo),hi=Math.min(A.hi,B.hi);
 const t=lo<=hi?(lo+hi)/2:A.hi<B.lo?(A.hi+B.lo)/2:(B.hi+A.lo)/2,n=B.n;
 return [n*nx+t*tx,valid?point[1]:(a.center.y+b.center.y)/2,n*nz+t*tz]
}
export function vehiclePairImpulse(a,b,nx,nz,ma,mb,ea,eb,geometry=null){
 const e=Math.min(ea??.22,eb??.22);
 if(!geometry)return collisionImpulse(a,b,nx,nz,ma,mb,e);
 const len=Math.hypot(nx,nz),{point,centerA,centerB,inertiaA,inertiaB}=geometry;
 if(!(len>1e-8)||![ma,mb,inertiaA,inertiaB].every(x=>Number.isFinite(x)&&x>0)||!point?.every(Number.isFinite))return collisionImpulse(a,b,nx,nz,ma,mb,e);
 nx/=len;nz/=len;
 const ra=(point[2]-centerA.z)*nx-(point[0]-centerA.x)*nz,rb=(point[2]-centerB.z)*nx-(point[0]-centerB.x)*nz;
 const wa=a.yaw||0,wb=b.yaw||0,ax=a.x||0,az=a.z||0,bx=b.x||0,bz=b.z||0;
 const closing=(ax-bx)*nx+(az-bz)*nz+wa*ra-wb*rb;
 if(!Number.isFinite(closing)||closing<=.001)return null;
 const j=(1+clamp(e,0,.65))*closing/(1/ma+1/mb+ra*ra/inertiaA+rb*rb/inertiaB);
 return {ax:ax-j/ma*nx,az:az-j/ma*nz,bx:bx+j/mb*nx,bz:bz+j/mb*nz,yawA:clamp(wa-j*ra/inertiaA,-5,5),yawB:clamp(wb+j*rb/inertiaB,-5,5),impulse:j,closing};
}
// Analytic angular damping, independent of frame rate.
export function impactYawStep(rate,dt){const w=Number.isFinite(rate)?clamp(rate,-5,5):0,t=Math.max(0,dt),decay=Math.exp(-2.6*t),next=w*decay;return {turn:w*(1-decay)/2.6,rate:Math.abs(next)<.02?0:next}}

export function applyChassisImpulse(o,x,z,d,now,ma,mb,hit,kind){wakeVehicle(o);
 const oldX=o.vx||0,oldZ=o.vz||0,a=o.angle||0,dx=x-oldX,dz=z-oldZ,limit=(d.vehicle.impactPitch??20)*Math.PI/180,scale=limit/Math.max(1,d.vehicle.maxSpeed||12);
 Object.assign(o,{vx:x,vz:z,inertiaX:x,inertiaZ:z,driveSpeed:x*Math.sin(a)+z*Math.cos(a),vehicleState:'impact',steer:0,impactLock:0,bodyPitch:clamp((o.bodyPitch||0)-(dx*Math.sin(a)+dz*Math.cos(a))*scale,-limit,limit),bodyRoll:clamp((o.bodyRoll||0)+(dx*Math.cos(a)-dz*Math.sin(a))*scale,-limit,limit),pitchVelocity:0,rollVelocity:0});
 if(Number.isFinite(hit?.yaw))o.impactYawRate=hit.yaw;
 if(o.trafficRoute){o.trafficActive=false;o.trafficLOD=2}
 if(o.state==='ground'){o.exitBraking=true;o.exitBrakeRate=Math.hypot(x,z)/clamp(d.vehicle.impactCoastSeconds??2.5,.5,8)}
 else o.vehicleImpactUntil=Math.max(o.vehicleImpactUntil||0,now+550);
 recordVehicleContact(o,kind,now,ma,mb,hit,Math.hypot(oldX,oldZ),Math.hypot(x,z));
}
