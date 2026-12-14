// Runtime only: no authored settings are changed.
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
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
