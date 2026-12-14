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
// Validate all TRS targets, even channels intentionally not played by humanoid retarget.
const boneTransforms=new Set(['quaternion','position','scale']);
export function rigTrackBindings(source,target,clip,parseTrack){
 if(!source||!target||!clip?.tracks?.length)return null;const src=index(source),dst=index(target,true),bindings=new Map(),used=new Map();let playable=0;
 for(const t of clip.tracks){const p=parse(t,parseTrack);if(!p||!boneTransforms.has(p.propertyName)||p.propertyIndex!=null||(p.objectName&&p.objectName!=='bones'))return null;
 const name=p.objectName==='bones'?p.objectIndex:p.nodeName,s=find(src,name),d=find(dst,name,true),size=p.propertyName==='quaternion'?4:3;
 if(!name||!s||s.isMesh||!d||!d.isBone||t.getValueSize?.()!==size)return null;
 if(used.has(d)&&used.get(d)!==s)return null;used.set(d,s);
 if(p.propertyName==='quaternion'||(p.propertyName==='position'&&retargetBoneKey(name)==='hips'||s.name===d.name&&['position','scale'].includes(p.propertyName)&&!['root','rootmotion','motionroot','rootbone','armatureroot'].includes(retargetBoneKey(name))))playable++;
 bindings.set(t,{source:s,target:d,property:p.propertyName})
 }return playable?bindings:null
}
export function rigClipCompatible(source,target,clip,parseTrack){return !!rigTrackBindings(source,target,clip,parseTrack)}
export function compatibleActorNativeClips(root,clips,parseTrack){const bones=index(root,true);return compatibleNativeClips(root,clips,parseTrack).filter(c=>c.tracks.some(t=>{const p=parse(t,parseTrack);return !!p&&boneTransforms.has(p.propertyName)&&!!find(bones,p.objectName==='bones'?p.objectIndex:p.nodeName)}))}
