// Authoritative locomotion is displacement after collision, not requested input.
export const LOCOMOTION_IDLE_SPEED=.12;
export function idleSpeed(walkSpeed){return Math.max(LOCOMOTION_IDLE_SPEED,Math.max(0,Number(walkSpeed)||0)*.08)}
export function actualMotion(before,after,dt,enabled=true){if(!enabled||!Number.isFinite(dt)||dt<=1e-6)return {motionVX:0,motionVZ:0};const x=(after.x-before.x)/dt,z=(after.z-before.z)/dt;if(!Number.isFinite(x)||!Number.isFinite(z))return {motionVX:0,motionVZ:0};return {motionVX:Math.round(x*1000)/1000,motionVZ:Math.round(z*1000)/1000}}
export function actorMotion(p,walkSpeed){if(!Number.isFinite(p.motionVX)||!Number.isFinite(p.motionVZ))return null;const speed=Math.hypot(p.motionVX,p.motionVZ);return speed<=idleSpeed(walkSpeed)?{x:0,z:0,speed:0}:{x:p.motionVX/speed,z:p.motionVZ/speed,speed}}
export function measuredGait(p,walkSpeed,runSpeed){const m=actorMotion(p,walkSpeed);if(!m)return null;if(m.speed===0)return 'idle';if(p.sprinting===true)return 'sprint';const mid=(Math.max(0,Number(walkSpeed)||0)+Math.max(Number(walkSpeed)||0,Number(runSpeed)||0))/2;return m.speed<=mid?'walk':'run'}
