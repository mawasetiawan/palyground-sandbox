import {isolateDoorClip} from './vehicle-door-animation-policy.mjs?v=0.4.76';
import {loadGLB,parseLocalAnimationGLB} from './avatar.mjs?v=0.4.72';
import {sharedClipResult,compatibleObjectSlots} from './shared-object-animation.mjs?v=0.4.47';
import {VEHICLE_CLIP_KEYS} from './vehicle-media-policy.mjs?v=0.4.72';
const prefix='RB_vehicle_slot_';
export function vehicleSlotId(key){return 'vehicle_'+key}
export async function validateVehicleAnimationSource(source,targets){if(source?.animations?.length!==1)throw Error('Vehicle animation GLB must contain exactly one clip');if(!targets.length)throw Error('Select vehicle model first');for(const path of new Set(targets)){const target=await loadGLB(path);if(!target||!sharedClipResult(source,target).clips.some(c=>c.name===source.animations[0].name))throw Error('Incompatible vehicle bones: '+path)}return source.animations[0].name}
export async function validateLocalVehicleAnimation(file,targets){return validateVehicleAnimationSource(await parseLocalAnimationGLB(file),targets)}
export async function resolveVehicleSlotClips(target,base,config){
 const clips=base.slice(),assignments={...config.vehicleClips},active={},published={...await compatibleObjectSlots(target)};
 await Promise.all(VEHICLE_CLIP_KEYS.map(async key=>{
  const row=config.vehicleClipSources?.[key];if(row)try{const source=await loadGLB(row.source),clip=source&&sharedClipResult(source,target).clips.find(c=>c.name===row.clip);if(clip){const c=key.startsWith('enter_')?isolateDoorClip(clip):clip.clone();if(!c)throw Error('Door motion missing');c.name=prefix+key;clips.push(c);assignments[key]=c.name;active[key]={name:c.name,label:row.source.split('/').pop().replace(/^[0-9a-f-]{36}-/i,''),type:'local'};return}}catch{}
  const chosen=assignments[key],existing=clips.find(c=>c.name===chosen);if(existing&&(!key.startsWith('enter_')||isolateDoorClip(existing))){active[key]={name:chosen,label:chosen.startsWith('RB_slot_')?(published[chosen.slice(8)]?.action||chosen):chosen,type:'assigned'};return}
  const item=published[vehicleSlotId(key)];if(!item)return;const c=key.startsWith('enter_')?isolateDoorClip(item.animation):item.animation;if(!c){delete published[vehicleSlotId(key)];delete assignments[key];return}const index=clips.findIndex(x=>x.name===c.name);if(index<0)clips.push(c);else clips[index]=c;assignments[key]=c.name;active[key]={name:c.name,label:item.action||item.clip,type:'shared'};
 }));return {clips,assignments,active,published}
}
