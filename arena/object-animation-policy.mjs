import {convertBoneTranslation,convertBoneScale,rigLengthRatio} from './bone-proportion-policy.mjs?v=0.4.55';
// Object rigs use exact bone names and hierarchy, not humanoid aliases.
export function normalizeObjectAnimation(raw){const mode=['embedded','auto','manual'].includes(raw?.mode)?raw.mode:'auto',source=typeof raw?.source==='string'&&/^assets\/[\w .\-/]+\.glb$/i.test(raw.source)&&!raw.source.split('/').some(x=>x==='.'||x==='..')?raw.source:'';return {mode,...(source?{source}:{})}}
// Per-bone exact identity, including the complete ancestor chain. Missing branches are optional.
export function matchingObjectBones(source,target){
 const matched=new Set(),memo=new Map(),visiting=new Set();
 if(!source?.size||!target?.size)return matched;
 function match(name){if(memo.has(name))return memo.get(name);if(visiting.has(name))return false;const s=source.get(name),t=target.get(name);if(!s||!t||s.parent!==t.parent){memo.set(name,false);return false}visiting.add(name);const ok=!s.parent||match(s.parent);visiting.delete(name);memo.set(name,ok);return ok}
 for(const name of source.keys())if(match(name))matched.add(name);return matched
}
export function rigCompatible(source,target){return matchingObjectBones(source,target).size>0}
const mul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]],unit=q=>{const d=Math.hypot(...q);return d>1e-8?q.map(x=>x/d):[0,0,0,1]},inv=q=>[-q[0],-q[1],-q[2],q[3]],rotate=(q,v)=>mul(mul(q,[...v,0]),inv(q)).slice(0,3);
export function relativeObjectValue(property,values,s,t,fallback=1){
 if(property==='quaternion'){const basis=unit(mul(inv(unit(t.world)),unit(s.world))),delta=mul(inv(unit(s.q)),unit(values));return unit(mul(mul(unit(t.q),basis),mul(delta,inv(basis))))}
 if(property==='position'){if(s.parentBasis&&t.parentBasis)return convertBoneTranslation(values,s,t,fallback);const basis=unit(mul(inv(unit(t.parentWorld)),unit(s.parentWorld))),delta=rotate(basis,values.map((x,i)=>x-s.position[i])),a=Math.hypot(...s.position),b=Math.hypot(...t.position),r=a>1e-7&&b>1e-7?b/a:fallback;return t.position.map((x,i)=>x+delta[i]*r)}
 if(property==='scale')return convertBoneScale(values,s,t);
 return null
}
export function transferObjectClip(clip,source,target,parse){const matched=matchingObjectBones(source,target);if(!matched.size||!clip?.tracks?.length)return null;const tracks=[],ratio=rigLengthRatio(new Map([...source].filter(([name])=>matched.has(name))),target);for(const track of clip.tracks){let p;try{p=parse(track.name)}catch{return null}const name=p.objectName==='bones'?p.objectIndex:p.nodeName,property=p.propertyName,s=source.get(name),t=target.get(name),size=property==='quaternion'?4:['position','scale'].includes(property)?3:0;if(!s||!size||track.getValueSize()!==size||p.propertyIndex!=null||(p.objectName&&p.objectName!=='bones'))return null;if(!t||!matched.has(name))continue;const copy=track.clone();copy.name=name+'.'+property;let previous=null;for(let i=0;i<copy.values.length;i+=size){let q=relativeObjectValue(property,Array.from(track.values.slice(i,i+size)),s,t,ratio);if(!q||q.some(x=>!Number.isFinite(x)))return null;if(property==='quaternion'&&previous&&q.reduce((v,x,j)=>v+x*previous[j],0)<0)q=q.map(x=>-x);copy.values.set(q,i);previous=q}tracks.push(copy)}return tracks.length?tracks:null}
export function mergeObjectClips(embedded,shared){const seen=new Set();return [...embedded,...shared].filter(c=>!seen.has(c.name)&&seen.add(c.name))}
