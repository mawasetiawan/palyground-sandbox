import {createMatrixGate} from './locomotion-transition-matrix.mjs?v=0.3.91';
import {inheritRuntimeCurves} from './runtime-animation-curves.mjs?v=0.3.87';
// Normalized, interruption-safe crossfade. No authoritative writes.
import {createTransitionController} from './animation-transition-rules.mjs?v=0.3.91';
export function createPoseMixer(mixer,clips,{loopOnce,loopRepeat}){
 const live=new Map(),transition=createTransitionController(),gate=createMatrixGate();let phase=0,primary=null,epoch=null,lastTargets=new Map();
 function drop(key,row){row.ac.stop();if(row.clone)mixer.uncacheAction(row.ac.getClip());live.delete(key)}
 function reset(){for(const [k,r] of live)drop(k,r);phase=0;primary=null;lastTargets.clear();transition.reset();gate.reset()}
 function update(targets,dt,worldEpoch,context=null){
  if(epoch!==worldEpoch){reset();epoch=worldEpoch}dt=Math.max(0,dt);
  if(context?.matrixEnv){const gated=gate.update(targets.filter(t=>clips[t.name]&&t.weight>0),context,transition.diagnostics());targets=gated.targets;context={...context,state:gated.state,rule:gated.rule}}
  const wanted=new Map(targets.filter(t=>clips[t.name]&&t.weight>0).map(t=>[t.key,t]));
  lastTargets=wanted;
  for(const [key,t] of wanted){let r=live.get(key);if(!r){const base=clips[t.name],clone=!t.key.startsWith('gait:'),ac=clone?mixer.clipAction(inheritRuntimeCurves(base.getClip(),base.getClip().clone())):base;
   ac.reset();ac.setLoop(t.rule.mode==='loop'?loopRepeat:loopOnce,t.rule.mode==='loop'?Infinity:1);ac.clampWhenFinished=t.rule.mode!=='loop';ac.setEffectiveWeight(0);ac.setEffectiveTimeScale(t.rule.rate);if(Number.isFinite(t.startTime))ac.time=Math.min(ac.getClip().duration,Math.max(0,t.startTime));ac.play();r={ac,clone,weight:0,rule:t.rule,slot:t.slot,sync:t.sync};live.set(key,r)}
   r.rule=t.rule;r.slot=t.slot;r.sync=t.sync}
  const dominant=[...wanted.values()].sort((a,b)=>b.weight-a.weight)[0];const weights=transition.update([...wanted.values()],dt,context||{state:dominant?.slot||'idle',rule:dominant?.rule});
  for(const [key,r] of live){r.weight=weights.get(key)||0;if(!wanted.has(key)&&r.weight===0)drop(key,r)}
  let total=0,cycleWeight=0,cycles=0;for(const r of live.values()){total+=r.weight;if(r.sync&&r.weight>0){cycleWeight+=r.weight;cycles+=r.weight*r.rule.rate/Math.max(.001,r.ac.getClip().duration)}}
  if(cycleWeight>0)phase=(phase+dt*cycles/cycleWeight)%1;
  primary=null;let best=-1;for(const [key,r] of live){r.ac.setEffectiveWeight(total>0?r.weight/total:0);if(r.sync){r.ac.setEffectiveTimeScale(0);r.ac.time=phase*r.ac.getClip().duration}else r.ac.setEffectiveTimeScale(r.rule.rate);if(wanted.has(key)&&wanted.get(key).weight>best){best=wanted.get(key).weight;primary=r.ac}}
  mixer.update(dt);return primary
 }
 return {update,reset,transitionDiagnostics:transition.diagnostics,matrixDiagnostics:gate.diagnostics,diagnostics:()=>[...live].map(([key,r])=>({key,clip:r.ac.getClip().name,slot:r.slot,weight:r.ac.getEffectiveWeight(),rawWeight:r.weight,targetWeight:lastTargets.get(key)?.weight||0,time:r.ac.time,duration:r.ac.getClip().duration,rate:r.rule.rate,blendIn:r.rule.blendIn,blendOut:r.rule.blendOut,mode:r.rule.mode,enabled:r.ac.enabled,paused:r.ac.paused,sync:!!r.sync}))}
}
