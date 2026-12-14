// Runtime only: no authored settings are changed.
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export function findVehicleExit(marker,center,angle,reach,step,accept){
 if(!marker||![marker.x,marker.y,marker.z].every(Number.isFinite))return null;
 const direct=accept(marker);if(direct)return direct;
 let dx=marker.x-center.x,dz=marker.z-center.z,n=Math.hypot(dx,dz);if(n<1e-5){dx=-Math.cos(angle||0);dz=Math.sin(angle||0);n=1}
 const distance=Math.max(0,Math.min(120,reach)),stride=Math.max(.1,step,distance/80),ux=dx/n,uz=dz/n,tx=-uz,tz=ux;
 // Stay on the authored side; small tangential offsets allow exit around a pawn or prop.
 for(let offset=0;offset<=distance+1e-6;offset+=stride){for(const side of [0,stride,-stride,Math.min(2,stride*3),-Math.min(2,stride*3)]){if(offset===0&&side===0)continue;const q=accept({x:marker.x+ux*offset+tx*side,y:marker.y,z:marker.z+uz*offset+tz*side});if(q)return q}}
 return null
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
