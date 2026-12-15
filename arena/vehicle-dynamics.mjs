import {airStep} from './vehicle-airborne-policy.mjs?v=0.4.81';
// Arcade inertia and damped body response. All translation uses the existing swept collider.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),delta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a)),rad=Math.PI/180;
export function resetVehicleDynamics(o){for(const k of ['inertiaX','inertiaZ','bodyPitch','bodyRoll','pitchVelocity','rollVelocity','impactLock','skid','impactYawRate'])delete o[k]}
export function vehicleMotion(o,d,step,input,dt){
 const v=d.vehicle;if(dt>0&&o.grounded===false)return airStep(o,step,dt);if(!v.dynamics||dt<=0)return step;
 const heading=step.angle,oldX=Number.isFinite(o.inertiaX)?o.inertiaX:Math.sin(o.angle||0)*(o.driveSpeed||0),oldZ=Number.isFinite(o.inertiaZ)?o.inertiaZ:Math.cos(o.angle||0)*(o.driveSpeed||0),speed=Math.hypot(oldX,oldZ),yaw=delta(o.angle||0,heading),lateral=speed*Math.abs(yaw)/dt,slip=clamp((lateral-v.lateralLimit)/Math.max(1,v.lateralLimit),0,1),locked=(o.impactLock||0)>0;
 const gain=1-Math.exp(-v.grip*(1-slip*.8)*dt),tx=locked?0:Math.sin(heading)*step.driveSpeed,tz=locked?0:Math.cos(heading)*step.driveSpeed;
 let vx=oldX+(tx-oldX)*gain,vz=oldZ+(tz-oldZ)*gain;if(!locked&&Math.abs(step.driveSpeed)<.001&&Math.hypot(vx,vz)<.02)vx=vz=0;
 if((input.vehicleBrake===true||input.assistBrake===true)&&!locked){const next=Math.max(input.vehicleBrake===true?0:Math.min(speed,Math.max(0,input.assistSpeedCap||0)),speed-v.brake*dt),len=Math.hypot(vx,vz);if(len>next&&len>0){vx*=next/len;vz*=next/len}}
 const angle=heading+clamp(yaw*slip*v.spinout,-.14,.14),rollTarget=clamp(yaw/dt*speed/Math.max(1,v.lateralLimit),-1,1)*v.bodyRoll*rad,pitchTarget=clamp(((o.driveSpeed||0)-step.driveSpeed)/dt/Math.max(1,v.brake),-1,1)*v.bodyPitch*rad;
 const spring=(pos,vel,target,max)=>{let p=Number(pos)||0,u=Number(vel)||0;u+=(v.spring*(target-p)-v.damping*u)*dt;p=clamp(p+u*dt,-max,max);return [p,u]};
 const [bodyPitch,pitchVelocity]=spring(o.bodyPitch,o.pitchVelocity,pitchTarget,Math.max(v.bodyPitch,v.impactPitch)*rad),[bodyRoll,rollVelocity]=spring(o.bodyRoll,o.rollVelocity,rollTarget,v.bodyRoll*rad);
 return {...step,angle,driveSpeed:locked?0:step.driveSpeed,dx:vx*dt,dz:vz*dt,dynamics:{inertiaX:vx,inertiaZ:vz,bodyPitch,bodyRoll,pitchVelocity,rollVelocity,impactLock:Math.max(0,(o.impactLock||0)-dt),skid:slip}};
}
export function vehicleContact(o,d,step,actualX,actualZ,dt,blocked=false){
 if(!step.dynamics||!(dt>0))return;
 Object.assign(o,step.dynamics);const v=d.vehicle,requested=Math.hypot(step.dx,step.dz),loss=Math.hypot(step.dx-actualX,step.dz-actualZ);
 if(requested>.001&&(blocked||loss>.015)&&loss>Math.max(.012,requested*.15)){
  const impact=clamp(loss/dt,0,v.maxSpeed),severity=clamp(impact/Math.max(1,v.maxSpeed),0,1);
  o.inertiaX=(actualX-step.dx)/dt*v.impactBounce;o.inertiaZ=(actualZ-step.dz)/dt*v.impactBounce;o.driveSpeed=0;o.impactLock=.15;
  o.bodyPitch=clamp((o.bodyPitch||0)+severity*v.impactPitch*rad*Math.sign(step.driveSpeed||1),-v.impactPitch*rad,v.impactPitch*rad);o.pitchVelocity=0;
 }else{o.inertiaX=actualX/dt;o.inertiaZ=actualZ/dt}
}
