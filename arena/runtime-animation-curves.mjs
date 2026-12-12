// Runtime spherical curve evaluation. Original track values are never written.
// Spherical cubic Bezier with time-aware log/exp tangents; adaptive local low-pass
// filter for suspicious angular intervals. Reference: Shoemake quaternion curves.
import {curveBoneAllowed} from './animation-curve-policy.mjs?v=0.3.87';
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),smooth=u=>{u=clamp(u,0,1);return u*u*(3-2*u)};
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const unit=a=>{const n=Math.hypot(...a);return n>1e-10?a.map(x=>x/n):[0,0,0,1]};
const neg=a=>a.map(x=>-x);
const mul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
const inv=q=>[-q[0],-q[1],-q[2],q[3]];
function logRelative(a,b){let q=unit(mul(inv(a),b));if(q[3]<0)q=neg(q);const n=Math.hypot(q[0],q[1],q[2]),f=n>1e-9?Math.atan2(n,q[3])/n:1;return q.slice(0,3).map(x=>x*f)}
function exp(v){const n=Math.hypot(...v),f=n>1e-9?Math.sin(n)/n:1;return [...v.map(x=>x*f),Math.cos(n)]}
export function slerp(a,b,u){let d=dot(a,b);if(d<0){b=neg(b);d=-d}d=clamp(d,-1,1);if(d>.9995)return unit(a.map((x,i)=>x+(b[i]-x)*u));const th=Math.acos(d),s=Math.sin(th);return unit(a.map((x,i)=>(x*Math.sin((1-u)*th)+b[i]*Math.sin(u*th))/s))}
export const angleDeg=(a,b)=>2*Math.acos(clamp(Math.abs(dot(a,b)),0,1))*180/Math.PI;
export function createQuaternionCurve(times,values,duration){
 const ts=Array.from(times),qs=ts.map((_,i)=>unit(Array.from(values.slice(i*4,i*4+4)))),n=ts.length;
 for(let i=1;i<n;i++)if(dot(qs[i-1],qs[i])<0)qs[i]=neg(qs[i]);
 const valid=n>=2&&ts.every((t,i)=>Number.isFinite(t)&&(!i||t>ts[i-1]))&&values.length===n*4;
 const spans=valid?ts.slice(1).map((t,i)=>({from:ts[i],to:t,deg:angleDeg(qs[i],qs[i+1]),dt:t-ts[i]})):[];
 const velocities=valid?qs.map((q,i)=>{const before=i?logRelative(q,qs[i-1]).map(x=>-x/(ts[i]-ts[i-1])):null,after=i<n-1?logRelative(q,qs[i+1]).map(x=>x/(ts[i+1]-ts[i])):null;return before&&after?before.map((x,j)=>(x+after[j])*.5):before||after}):[];
 function segment(t){if(t<=ts[0])return [0,0];if(t>=ts[n-1])return [n-2,1];let lo=0,hi=n-1;while(hi-lo>1){const m=(lo+hi)>>1;if(ts[m]<=t)lo=m;else hi=m}return [lo,(t-ts[lo])/(ts[hi]-ts[lo])]}
 function linear(t){if(!valid)return qs[0]||[0,0,0,1];const [i,u]=segment(t);return slerp(qs[i],qs[i+1],u)}
 let tensionSeen=-1,controls=[];
 function spline(t,tension){if(!valid)return linear(t);
  if(tensionSeen!==tension){tensionSeen=tension;controls=spans.map((span,i)=>{const max=span.deg*Math.PI/180/2*.75;
   const control=(q,v,sign)=>{let x=v.map(y=>y*span.dt*(1-tension)*sign/3),len=Math.hypot(...x);if(len>max&&len>0)x=x.map(y=>y*max/len);return unit(mul(q,exp(x)))};
   return [control(qs[i],velocities[i],1),control(qs[i+1],velocities[i+1],-1)]})}
  const [i,u]=segment(t),a=qs[i],b=qs[i+1],[c,d]=controls[i];
  const p=slerp(a,c,u),q=slerp(c,d,u),r=slerp(d,b,u);return slerp(slerp(p,q,u),slerp(q,r,u),u)
 }
 let thresholdSeen=-1,spikes=[];
 function evaluate(t,p){
  const original=linear(t);if(!valid||p.curveMode==='off'||p.curveStrength<=0)return original;
  // Full curve approximation, not threshold-gated. Symmetric Gaussian window
  // evaluates neighboring source poses in both time directions; no frame history/bake.
  if(p.curveMode==='approximate'){
   const radius=Math.min(p.curveRadius,duration*.75),seam=p.loop?Math.min(p.curveSeam,duration*.24):0;
   const center=seam>0?slerp(linear(0),linear(duration),.5):null;
   const sample=t=>{if(p.loop&&duration>0)t=((t%duration)+duration)%duration;let q=linear(t);if(seam>0){const d=Math.min(t,duration-t);if(d<seam)q=slerp(q,center,1-smooth(d/seam))}return q};
   const sum=[0,0,0,0];let prev=null;
   for(let i=-12;i<=12;i++){const u=i/12,w=APPROX_WEIGHTS[i+12],raw=sample(t+u*radius),q=prev&&dot(prev,raw)<0?neg(raw):raw;prev=q;for(let k=0;k<4;k++)sum[k]+=w*q[k]}
   return slerp(original,unit(sum),p.curveStrength)
  }
  let result=spline(t,p.curveTension);
  if(p.curveMode==='adaptive'){
   if(thresholdSeen!==p.curveThreshold){thresholdSeen=p.curveThreshold;spikes=spans.filter(s=>s.deg>=p.curveThreshold&&s.deg/s.dt>=600)}
   const radius=p.curveRadius;let influence=0;
   for(const s of spikes){const dist=Math.max(0,s.from-t,t-s.to);influence=Math.max(influence,1-smooth(dist/radius))}
   if(influence>0){
    // Symmetric temporal kernel, independent of FPS. Unwrap signs in sample order
    // to avoid cancellation from equivalent +/- quaternion representations.
    const sum=[0,0,0,0];let prev=null;
    for(let i=-4;i<=4;i++){const x=i/4,w=Math.exp(-2*x*x);let q=linear(t+x*radius);if(prev&&dot(prev,q)<0)q=neg(q);prev=q;for(let k=0;k<4;k++)sum[k]+=w*q[k]}
    const filtered=unit(sum);result=slerp(result,filtered,influence)
   }
  }
  // Optional symmetric loop-end correction, no duration or clock changes.
  const seam=p.loop?Math.min(p.curveSeam,duration*.24):0;
  if(seam>0){const d=Math.min(Math.max(0,t),Math.max(0,duration-t));if(d<seam){const center=slerp(linear(0),linear(duration),.5);result=slerp(result,center,1-smooth(d/seam))}}
  return slerp(original,result,p.curveStrength)
 }
 return {valid,linear,evaluate,spans}
}
const APPROX_WEIGHTS=Array.from({length:25},(_,i)=>Math.exp(-4.5*((i-12)/12)**2));
const installed=new WeakSet(),curveInfo=new WeakMap();
// Wrap native interpolants in place: Three still owns action clocks, resultBuffer,
// blending, one-shots and layers. Cloned event clips explicitly inherit the factory.
export function installRuntimeCurves(clips,resolve){
 for(const clip of clips)for(const track of clip.tracks||[]){
  if(installed.has(track)||!track.name.endsWith('.quaternion')||track.getValueSize()!==4||track.createInterpolant!==track.InterpolantFactoryMethodLinear)continue;
  const factory=track.createInterpolant,curve=createQuaternionCurve(track.times,track.values,clip.duration);
  if(!curve.valid)continue;const bone=track.name.slice(0,-11),info={curve,bone,evaluations:0,filtered:0,lastMode:null,resolve:()=>resolve(clip.name)};curveInfo.set(track,info);
  track.createInterpolant=function(result){const ip=factory.call(this,result),native=ip.evaluate.bind(ip);ip.evaluate=function(t){const p=resolve(clip.name);info.evaluations++;info.lastMode=p?.curveMode||'off';if(!p||p.curveMode==='off'||p.curveStrength<=0||!curveBoneAllowed(bone,p.curveMask))return native(t);const q=curve.evaluate(t,p);info.filtered++;this.resultBuffer.set(q,0);return this.resultBuffer};return ip};
  installed.add(track)
 }
}
export function inheritRuntimeCurves(source,clone){for(let i=0;i<(source.tracks?.length||0);i++)if(installed.has(source.tracks[i])){clone.tracks[i].createInterpolant=source.tracks[i].createInterpolant;installed.add(clone.tracks[i]);curveInfo.set(clone.tracks[i],curveInfo.get(source.tracks[i]))}return clone}

// On-demand diagnostics use the same curve evaluator as playback, never dummy charts.
export function runtimeCurveReport(clips){
 return Object.entries(clips||{}).map(([name,action])=>{const clip=action.getClip(),infos=clip.tracks.map(t=>curveInfo.get(t)).filter(Boolean),p=infos[0]?.resolve();if(!p)return {name,supportedTracks:0,rotationTracks:clip.tracks.filter(t=>t.name.endsWith('.quaternion')).length};
 const eligible=infos.filter(i=>curveBoneAllowed(i.bone,p.curveMask)),peak=i=>Math.max(0,...i.curve.spans.map(s=>s.deg)),chosen=eligible.reduce((a,b)=>!a||peak(b)>peak(a)?b:a,null);
 const row={name,policy:p,supportedTracks:infos.length,rotationTracks:clip.tracks.filter(t=>t.name.endsWith('.quaternion')).length,evaluations:infos.reduce((s,i)=>s+i.evaluations,0),filtered:infos.reduce((s,i)=>s+i.filtered,0),lastMode:infos.find(i=>i.evaluations)?.lastMode??null};
 if(chosen&&clip.duration>0){const ref=chosen.curve.linear(0),samples=[];for(let i=0;i<=120;i++){const t=clip.duration*i/120;samples.push({t,original:angleDeg(ref,chosen.curve.linear(t)),smoothed:angleDeg(ref,chosen.curve.evaluate(t,p))})}row.preview={bone:chosen.bone,measure:'Angular distance from first source pose (degrees)',samples}}
 return row})
}
