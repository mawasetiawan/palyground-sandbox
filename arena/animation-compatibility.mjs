import {retargetBoneKey} from './rig-retarget-profile.mjs';
// Binding validation is read-only. Saved choices are not rewritten when scanning fails.
function index(root,bonesOnly=false){const names=new Map(),aliases=new Map();root?.traverse(n=>{if(bonesOnly&&!n.isBone)return;if(!n.name)return;const put=(m,k)=>{if(!k)return;m.set(k,m.has(k)?null:n)};put(names,n.name);put(aliases,retargetBoneKey(n.name))});return {names,aliases}}
function find(idx,name,alias=false){if(idx.names.has(name))return idx.names.get(name);return alias?idx.aliases.get(retargetBoneKey(name)):null}
function parse(track,parseTrack){try{return parseTrack(track.name)}catch{return null}}
export function nativeClipCompatible(root,clip,parseTrack){
 if(!root||!clip?.tracks?.length)return false;const idx=index(root);
 return clip.tracks.every(t=>{const p=parse(t,parseTrack);if(!p)return false;const name=p.objectName==='bones'?p.objectIndex:p.nodeName;const n=name?find(idx,name):root;if(!n||p.objectName==='bones'&&!n.isBone)return false;
 if(p.objectName&&p.objectName!=='bones'&&p.objectName!=='material'&&p.objectName!=='materials')return false;
 const property=p.propertyName,size=t.getValueSize?.();
 if(property==='quaternion')return !!n.quaternion&&size===4;
 if(property==='position'||property==='scale')return !!n[property]&&size===3;
 if(property==='morphTargetInfluences')return Array.isArray(n.morphTargetInfluences)&&(!p.propertyIndex||Object.hasOwn(n.morphTargetDictionary||{},p.propertyIndex)||/^\d+$/.test(p.propertyIndex)&&Number(p.propertyIndex)<n.morphTargetInfluences.length);
 if(p.objectName==='material')return !!n.material&&property in n.material;
 return property in n
 })
}
export function compatibleNativeClips(root,clips,parseTrack){return (clips||[]).filter(c=>nativeClipCompatible(root,c,parseTrack))}
export function rigClipCompatible(source,target,clip,parseTrack){
 if(!source||!target||!clip?.tracks?.length)return false;const src=index(source),dst=index(target,true);let matched=0;
 for(const t of clip.tracks){const p=parse(t,parseTrack);if(!p)return false;const name=p.objectName==='bones'?p.objectIndex:p.nodeName,key=retargetBoneKey(name),s=find(src,name,true);
 // Runtime retargeter only consumes rotation and pelvis translation; other animated properties are not retargeted.
 if(p.propertyName!=='quaternion'&&!(p.propertyName==='position'&&key==='hips'))continue;
 if(!s||s.isMesh||!find(dst,name,true))return false;
 if(t.getValueSize?.()!==(p.propertyName==='quaternion'?4:3))return false;
 matched++
 }
 return matched>0
}
