// Runtime only: no authored settings are changed.
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export function findVehicleExit(marker,center,angle,reach,step,accept,maxCandidates=Infinity,scan=null,canWork=()=>true){
 if(!marker||![marker.x,marker.y,marker.z].every(Number.isFinite))return null;
 let count=0,index=0;const first=scan?.cursor||0;
 const check=q=>{const i=index++;if(i<first)return null;if(count>=maxCandidates||!canWork())return false;count++;if(scan)scan.cursor=index;return accept(q)||null};
 const direct=check(marker);if(direct===false)return null;if(direct)return direct;
 let dx=marker.x-center.x,dz=marker.z-center.z,n=Math.hypot(dx,dz);if(n<1e-5){dx=-Math.cos(angle||0);dz=Math.sin(angle||0);n=1}
 const distance=Math.max(0,Math.min(120,reach)),stride=Math.max(.1,step,distance/80),ux=dx/n,uz=dz/n,tx=-uz,tz=ux;
 for(let offset=0;offset<=distance+1e-6;offset+=stride){for(const side of [0,stride,-stride,Math.min(2,stride*3),-Math.min(2,stride*3)]){if(offset===0&&side===0)continue;const q=check({x:marker.x+ux*offset+tx*side,y:marker.y,z:marker.z+uz*offset+tz*side});if(q===false)return null;if(q)return q}}
 if(scan)scan.cursor=0;return null
}
export function exitMomentum(o){
 const x=Number.isFinite(o.vx)?o.vx:Number.isFinite(o.inertiaX)?o.inertiaX:Math.sin(o.angle||0)*(o.driveSpeed||0),z=Number.isFinite(o.vz)?o.vz:Number.isFinite(o.inertiaZ)?o.inertiaZ:Math.cos(o.angle||0)*(o.driveSpeed||0);
 return {x,z,speed:Math.hypot(x,z)}
}
export function exitImpact(v){
 const speed=Math.hypot(v.x,v.z);if(!Number.isFinite(speed)||speed<1)return null;
 return {x:v.x/speed,z:v.z/speed,speed,damage:Math.min(40,Math.max(1,Math.round((speed-1)*2))),force:.85,maxSpeed:14,duration:clamp(.35+speed*.025,.35,.85),lift:clamp(speed*.18,.2,2.6)};
}
export function brakeResidual(vx,vz,brake,dt){
 const speed=Math.hypot(vx,vz),next=Math.max(0,speed-Math.max(.1,brake)*Math.max(0,dt)),k=speed>0?next/speed:0;
 return {x:vx*k,z:vz*k,speed:next}
}

// Exit motion uses physical velocity, not the normal driver brake/grip governor.
export function exitBrakeRate(speed,seconds){return Math.max(0,Number.isFinite(speed)?speed:0)/clamp(Number.isFinite(seconds)?seconds:4,.5,12)}
export function exitCoastStep(vx,vz,rate,dt){
 const speed=Math.hypot(vx,vz),t=Math.max(0,dt),a=Math.max(0,rate);
 if(!(speed>0)||!(t>0))return {x:vx||0,z:vz||0,dx:0,dz:0,speed:speed||0};
 const moving=a>0?Math.min(t,speed/a):t,next=Math.max(0,speed-a*t),distance=Math.max(0,speed*moving-.5*a*moving*moving),k=next/speed;
 return {x:vx*k,z:vz*k,dx:vx/speed*distance,dz:vz/speed*distance,speed:next}
}
// Critically damped return to neutral, independent of the underlying terrain alignment.
export function settleExitBody(o,seconds,dt){
 const omega=8/clamp(Number.isFinite(seconds)?seconds:1.2,.2,4),t=Math.max(0,dt),decay=Math.exp(-omega*t),out={};let settled=true;
 for(const [pos,vel] of [['bodyPitch','pitchVelocity'],['bodyRoll','rollVelocity']]){
  const p=Number.isFinite(o[pos])?o[pos]:0,v=Number.isFinite(o[vel])?o[vel]:0,b=v+omega*p;
  let x=(p+b*t)*decay,u=(v-omega*b*t)*decay;
  if(Math.abs(x)<.0005&&Math.abs(u)<.003){x=u=0}else settled=false;
  out[pos]=x;out[vel]=u
 }
 return {...out,settled}
}
export function exitNeedsSimulation(o){return Math.abs(o.impactYawRate||0)>.02||Math.hypot(o.vx||0,o.vz||0)>.02||Math.abs(o.vy||0)>.02||o.grounded===false||Math.abs(o.bodyPitch||0)>=.0005||Math.abs(o.bodyRoll||0)>=.0005||Math.abs(o.pitchVelocity||0)>=.003||Math.abs(o.rollVelocity||0)>=.003}
