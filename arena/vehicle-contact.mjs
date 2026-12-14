// Host-only two-body horizontal normal impulse. Mass is a tuning value in kg.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function physicsMass(d){return d?.kind==='constraint'?d.possession?.preset==='vehicle'?(d.possession.vehicle.mass??900):250:d?.kind==='interact'?Infinity:d?.physicsMass??(d?.kind==='heavy'?60: d?.kind==='consume'?3:12)}
export function collisionImpulse(a,b,nx,nz,ma,mb,e=.2){const length=Math.hypot(nx,nz);if(!Number.isFinite(length)||length<1e-8||!(ma>0)||!(mb>0)||!Number.isFinite(ma))return null;nx/=length;nz/=length;const ax=a.x||0,az=a.z||0,bx=b.x||0,bz=b.z||0,closing=(ax-bx)*nx+(az-bz)*nz;if(closing<=.001)return null;const j=(1+clamp(e,0,.65))*closing/(1/ma+1/mb);return {ax:ax-j/ma*nx,az:az-j/ma*nz,bx:bx+j/mb*nx,bz:bz+j/mb*nz,impulse:j,closing}}
export function recordVehicleContact(o,kind,now,mass,otherMass,result,before,after){o.vehicleEvent={seq:(o.vehicleEvent?.seq||0)+1,at:now,kind,mass,otherMass:Number.isFinite(otherMass)?otherMass:null,impulse:Math.round(result?.impulse||0),before:Math.round(before*1000)/1000,after:Math.round(after*1000)/1000,...(Array.isArray(result?.trace?.point)&&result.trace.point.length===3&&result.trace.point.every(Number.isFinite)?{point:result.trace.point.map(v=>Math.round(v*1000)/1000),...(Array.isArray(result.trace.normal)&&result.trace.normal.length===3&&result.trace.normal.every(Number.isFinite)?{normal:result.trace.normal.map(v=>Math.round(v*1000)/1000)}:{})}: {})}}
export function receiveVehicleImpulse(o,result,d,now,mass,otherMass,kind){const before=Math.hypot(o.vx||0,o.vz||0),after=Math.hypot(result.bx,result.bz);o.vx=result.bx;o.vz=result.bz;o.inertiaX=result.bx;o.inertiaZ=result.bz;o.driveSpeed=result.bx*Math.sin(o.angle||0)+result.bz*Math.cos(o.angle||0);o.impactLock=0;o.bodyPitch=clamp((o.bodyPitch||0)+(before-after)/Math.max(1,d.vehicle.maxSpeed)*d.vehicle.impactPitch*Math.PI/180,-d.vehicle.impactPitch*Math.PI/180,d.vehicle.impactPitch*Math.PI/180);recordVehicleContact(o,kind,now,mass,otherMass,result,before,after)}

export function vehiclePairImpulse(a,b,nx,nz,ma,mb,ea,eb){return collisionImpulse(a,b,nx,nz,ma,mb,Math.min(ea??.22,eb??.22))}
export function applyChassisImpulse(o,x,z,d,now,ma,mb,hit,kind){
 const oldX=o.vx||0,oldZ=o.vz||0,a=o.angle||0,dx=x-oldX,dz=z-oldZ,limit=(d.vehicle.impactPitch??20)*Math.PI/180,scale=limit/Math.max(1,d.vehicle.maxSpeed||12);
 Object.assign(o,{vx:x,vz:z,inertiaX:x,inertiaZ:z,driveSpeed:x*Math.sin(a)+z*Math.cos(a),vehicleState:'impact',steer:0,impactLock:0,bodyPitch:clamp((o.bodyPitch||0)-(dx*Math.sin(a)+dz*Math.cos(a))*scale,-limit,limit),bodyRoll:clamp((o.bodyRoll||0)+(dx*Math.cos(a)-dz*Math.sin(a))*scale,-limit,limit),pitchVelocity:0,rollVelocity:0});
 if(o.trafficRoute){o.trafficActive=false;o.trafficLOD=2}
 if(o.state==='ground'){o.exitBraking=true;o.exitBrakeRate=Math.hypot(x,z)/clamp(d.vehicle.impactCoastSeconds??2.5,.5,8)}
 else o.vehicleImpactUntil=Math.max(o.vehicleImpactUntil||0,now+550);
 recordVehicleContact(o,kind,now,ma,mb,hit,Math.hypot(oldX,oldZ),Math.hypot(x,z));
}
