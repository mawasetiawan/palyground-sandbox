import {rankEntryDoors,availableVehicleDoors} from './vehicle-door-policy.mjs?v=0.4.71';
import {heightAt} from './world-gis.mjs?v=0.4.21';
import {worldTerrain} from './gis-surface-policy.mjs?v=0.4.41';
import {localPoint} from './possession-config.mjs?v=0.3.92';
// Range uses the same ground-relative entry reference for human and AI. Keep the
// vertical check: a pawn on a different floor cannot enter through a ceiling.
function entryReference(w,o,d,row,point){const q=localPoint(o,row,point),g=worldTerrain(w);if(!g||d.preset!=='vehicle'||Math.abs(q.x)>g.size/2||Math.abs(q.z)>g.size/2)return q;const y=heightAt(g,q.x,q.z);return Number.isFinite(y)?{...q,y:Math.max(q.y,y)}:q}
export function vehicleEntryChoices(w,o,d,row,p,excluded=[],role=null){if(d.preset!=='vehicle')return [];const allowed=new Set(availableVehicleDoors(o,d,excluded,role,row?.scale,excluded.length?Object.values(o.seatClaims||{}).find(uid=>w.players?.[uid]===p)||'':'').map(q=>q.id));return rankEntryDoors(d,p,point=>entryReference(w,o,d,row,point),excluded).filter(q=>allowed.has(q.id))}
export function vehicleEntryReference(w,o,d,row,p=null){if(d.preset==='vehicle'&&p)return vehicleEntryChoices(w,o,d,row,p)[0]?.point||null;return entryReference(w,o,d,row,d.approach)}
export function entryDistance(p,q){if(!q)return Infinity;return Math.hypot(p.x-q.x,(p.y||0)-q.y,p.z-q.z)}
// Try the authored door side first, then bounded lateral alternatives, never the opposite door.
export function findEntryStage(marker,center,angle,extent,radius,project,safe,transfer,seat){
 const dx=marker.x-center.x,dz=marker.z-center.z,len=Math.hypot(dx,dz),vx=len>.01?dx/len:-Math.cos(angle),vz=len>.01?dz/len:Math.sin(angle),step=Math.max(.12,radius*.6),max=Math.min(16,extent+radius*2+1);
 for(let offset=0;offset<=max;offset+=step)for(const side of [0,-1,1,-2,2]){
  if(Math.abs(side)*step>Math.max(.7,radius*2))continue;
  const q=project({x:marker.x+vx*offset-vz*side*step,y:marker.y,z:marker.z+vz*offset+vx*side*step});if(!q||!safe(q))continue;
  if(transfer(q,marker)&&transfer(marker,seat))return {stage:q,via:marker};
  // A buried marker must not prevent entry if the actual seat is safely accessible
  // from the same side. The actual seat remains authored and is never adjusted.
  if(transfer(q,seat))return {stage:q,via:q};
 }return null
}

export function createEntryStageSearch(marker,center,angle,extent,radius,seat){
 const dx=marker.x-center.x,dz=marker.z-center.z,len=Math.hypot(dx,dz),vx=len>.01?dx/len:-Math.cos(angle),vz=len>.01?dz/len:Math.sin(angle),step=Math.max(.12,radius*.6),max=Math.min(16,extent+radius*2+1);
 return {marker:{...marker},seat:{...seat},vx,vz,step,max,radius,i:0,checks:0}
}
export function stepEntryStageSearch(s,project,safe,transfer,canWork){
 const sides=[0,-1,1,-2,2];let markerClear;
 while(canWork()){const offset=Math.floor(s.i/5)*s.step,side=sides[s.i++%5];if(offset>s.max)return {status:'missing',checks:s.checks};if(Math.abs(side)*s.step>Math.max(.7,s.radius*2))continue;s.checks++;const q=project({x:s.marker.x+s.vx*offset-s.vz*side*s.step,y:s.marker.y,z:s.marker.z+s.vz*offset+s.vx*side*s.step});if(!q||!safe(q))continue;
  if(transfer(q,s.marker)&&(markerClear??=transfer(s.marker,s.seat)))return {status:'ready',plan:{stage:q,via:s.marker},checks:s.checks};
  if(transfer(q,s.seat))return {status:'ready',plan:{stage:q,via:q},checks:s.checks}
 }return {status:'yield',checks:s.checks}
}

// Trigger range is measured at any enabled door, not just the free destination.
// Thus a player standing beside an occupied door can walk to a free door.
export function vehicleRequestReference(w,o,d,row,p){if(d.preset!=='vehicle')return vehicleEntryReference(w,o,d,row,p);return rankEntryDoors(d,p,point=>entryReference(w,o,d,row,point))[0]?.point||entryReference(w,o,d,row,d.approach)}
