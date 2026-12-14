// Opt-in host-local recorder. No network, persistence or changes to simulation.
const LIMIT=1800;let actor='',enabled=false,rows=[],dropped=0;
export function startPawnGroundTrace(id){actor=id||'';enabled=!!actor;rows=[];dropped=0}
export function stopPawnGroundTrace(){enabled=false}
export function clearPawnGroundTrace(){rows=[];dropped=0}
export function pawnGroundTrace(){return {schema:'roundbox.pawn-ground/1',enabled,frames:rows.slice(),dropped}}
export function recordPawnGroundStep(id,w,dt,p,start,delta,raw,resolved,wasGrounded){
 if(!enabled||id!==actor)return;
 const row={tick:w.tick,epoch:w.epoch??null,at:w.at,dt,action:p.action,input:[p.inputX||0,p.inputZ||0],walking:!!p.walking,verticalVelocity:p.vy||0,jumpSeq:p.jumpSeq||0,landSeq:p.landSeq||0,wasGrounded:!!wasGrounded,rawGrounded:!!raw.grounded,grounded:!!resolved.grounded,followed:raw!==resolved,wall:!!raw.wall,ceiling:!!raw.ceiling,start:[start.x,start.y,start.z],delta:[delta.x,delta.y,delta.z],raw:[raw.x,raw.y,raw.z],resolved:[resolved.x,resolved.y,resolved.z]};
 rows.push(row);if(rows.length>LIMIT){rows.shift();dropped++}
}
