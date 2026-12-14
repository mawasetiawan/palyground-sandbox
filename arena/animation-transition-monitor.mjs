// Opt-in, local-only frame capture. Never changes animation playback.
export const SNAP_DEG=25, FRAME_LIMIT=1800;
const round=n=>Math.round(n*1000)/1000;
export function rotationDelta(a,b){if(!a||!b)return 0;const len=Math.hypot(...a)*Math.hypot(...b);if(!len)return 0;return 2*Math.acos(Math.min(1,Math.abs(a.reduce((s,x,i)=>s+x*b[i],0)/len)))*180/Math.PI}
export function readBonePose(bones){return bones.map(b=>({name:b.name,q:[b.quaternion.x,b.quaternion.y,b.quaternion.z,b.quaternion.w],p:[b.position.x,b.position.y,b.position.z]}))}
function changes(old,now){if(!old)return {deg:0,bone:null,position:0,top:[]};const rows=[];let position=0;for(let i=0;i<now.length;i++){const a=old[i],b=now[i];if(!a||a.name!==b.name)continue;const deg=rotationDelta(a.q,b.q),pos=Math.hypot(...b.p.map((x,j)=>x-a.p[j]));position=Math.max(position,pos);rows.push({bone:b.name,deg:round(deg),position:round(pos)})}rows.sort((a,b)=>b.deg-a.deg);return {deg:rows[0]?.deg||0,bone:rows[0]?.bone||null,position:round(position),top:rows.slice(0,3)}}
export function createTransitionMonitor(limit=FRAME_LIMIT){
 let enabled=false,frames=[],last=null,base=null,final=null,start=null,seq=0,dropped=0;
 function reset(){frames=[];last=base=final=null;start=null;seq=dropped=0}
 function record(data,basePose,finalPose){if(!enabled)return null;
  const {t,rigKey,epoch,teleportKey,frameMs,state,clip,actions=[],crossfade=null,matrix=null,targets=[],overlay=[],correctionMs=0,root=[],speed=0,aiming=false,walkLocked=false,directional=null,actionSerial,ground=null,editor=false}=data;
  if(editor){last=base=final=null;return null}
  start??=t;const boundary=!last||last.rigKey!==rigKey||last.epoch!==epoch||last.teleportKey!==teleportKey||t-last.t>250;
  const b=changes(boundary?null:base,basePose),f=changes(boundary?null:final,finalPose),weight=actions.reduce((s,a)=>s+a.weight,0);
  const signature=JSON.stringify([state,clip,actionSerial,targets.map(a=>a.key).sort(),overlay.filter(a=>!a.fadingOut).map(a=>[a.event,a.clip])]);
  const transition=!boundary&&signature!==last.signature,flags=[];
  if(boundary)flags.push('baseline');
  if(!boundary&&frameMs>50)flags.push('frame-hitch');
  if(!boundary&&frameMs<=50&&f.deg>=SNAP_DEG)flags.push('pose-jump');
  if(!boundary&&frameMs<=50&&b.deg>=SNAP_DEG)flags.push('base-jump');
  if(!boundary&&f.deg>=SNAP_DEG&&b.deg<SNAP_DEG)flags.push('overlay-suspect');
  if(actions.length&&Math.abs(weight-1)>.02)flags.push('weight-gap');
  if(correctionMs>=120)flags.push('clock-correction');
  if(!actions.length)flags.push('no-active-clip');
  if(!boundary&&ground&&last.ground&&ground.grounded!==last.ground.grounded)flags.push('ground-state-change');
  if(!boundary&&crossfade?.interrupted&&crossfade.id!==last.fadeId)flags.push('crossfade-restart');
  const row={seq:++seq,ms:round(t-start),frameMs:round(frameMs),state,clip,actionSerial,speed:round(speed),aiming,walkLocked,directional,transition,from:transition?last.state:null,fromClip:transition?last.clip:null,baseDeg:b.deg,finalDeg:f.deg,bone:f.bone,baseBone:b.bone,bonePositionDelta:f.position,topBones:f.top,baseTopBones:b.top,rootDelta:boundary?0:round(Math.hypot(...root.map((x,i)=>x-last.root[i]))),weightSum:round(weight),crossfade,matrix,ground,actions,targets,overlay,correctionMs:round(correctionMs),flags};
  last={t,rigKey,epoch,teleportKey,signature,state,clip,root,ground,fadeId:crossfade?.id};base=basePose;final=finalPose;frames.push(row);if(frames.length>limit){frames.shift();dropped++}return row
 }
 return {start(){reset();enabled=true},stop(){enabled=false;last=base=final=null},clear(){reset()},record,get enabled(){return enabled},get latest(){return frames.at(-1)||null},report(){return {schema:'roundbox.animation-transition/1',enabled,thresholdDeg:SNAP_DEG,frames:frames.slice(),dropped}}}
}
export function summarizeTransitions(report){const rows=report?.frames||[],events=rows.filter(r=>r.transition||r.flags.some(f=>f!=='baseline'));return {frames:rows.length,transitions:rows.filter(r=>r.transition).length,snaps:rows.filter(r=>r.flags.includes('pose-jump')).length,baseJumps:rows.filter(r=>r.flags.includes('base-jump')).length,overlaySuspects:rows.filter(r=>r.flags.includes('overlay-suspect')).length,clockCorrections:rows.filter(r=>r.flags.includes('clock-correction')).length,hitches:rows.filter(r=>r.flags.includes('frame-hitch')).length,groundChanges:rows.filter(r=>r.flags.includes('ground-state-change')).length,fadeRestarts:rows.filter(r=>r.flags.includes('crossfade-restart')).length,maxDeg:Math.max(0,...rows.map(r=>r.finalDeg)),events}}
