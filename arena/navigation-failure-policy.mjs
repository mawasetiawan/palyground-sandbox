export const NAVIGATION_FAILED='navigation_failed';
export const NAVIGATION_FAILURE_MS=1200;
export function navigationFailed(p,now){if(!p||p.hp<=0||p.possession||p.action==='hit_reaction'||p.action==='death'||p.action===NAVIGATION_FAILED&&p.actionUntil>now)return false;Object.assign(p,{action:NAVIGATION_FAILED,actionUntil:now+NAVIGATION_FAILURE_MS,actionSerial:(p.actionSerial||0)+1,inputX:0,inputZ:0,chargeAt:0,dashUntil:0,landUntil:0,aiming:false,cooldown:Math.max(p.cooldown||0,now+NAVIGATION_FAILURE_MS)});return true}
