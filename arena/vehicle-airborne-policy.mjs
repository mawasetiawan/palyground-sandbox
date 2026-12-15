// A tire can push against a surface, never pull the chassis down onto a crest.
export function supportVerticalSpeed(normal,vx,vz){return normal?.[1]>.2?-(normal[0]*vx+normal[2]*vz)/normal[1]:0}
export function crestLaunch(from,to,vx,vz,dt,gravity,previous=null){
 if(!(dt>0)||Math.hypot(vx,vz)<1.5||!from||!to)return null;
 const initial=Number.isFinite(previous)?previous:supportVerticalSpeed(from,vx,vz),next=supportVerticalSpeed(to,vx,vz),g=Math.max(.1,gravity||16);
 // Only release when the downward acceleration required by the terrain exceeds gravity.
 return initial-next>g*dt+.12&&initial>-.1?initial:null
}
export function airVelocity(initial,gravity,dt){return initial-Math.max(.1,gravity||16)*dt}
export function airStep(o,step,dt){const vx=Number.isFinite(o.vx)?o.vx:o.inertiaX||0,vz=Number.isFinite(o.vz)?o.vz:o.inertiaZ||0;return {...step,angle:o.angle||0,steer:o.steer||0,driveSpeed:vx*Math.sin(o.angle||0)+vz*Math.cos(o.angle||0),dx:vx*dt,dz:vz*dt,dynamics:{inertiaX:vx,inertiaZ:vz,bodyPitch:o.bodyPitch||0,bodyRoll:o.bodyRoll||0,pitchVelocity:o.pitchVelocity||0,rollVelocity:o.rollVelocity||0,impactLock:Math.max(0,(o.impactLock||0)-dt),skid:0}}}
