import {loadGLB,parseLocalAnimationGLB} from './avatar.mjs?v=0.4.72';
import {sharedClipResult} from './shared-object-animation.mjs?v=0.4.47';
import {VEHICLE_CLIP_KEYS} from './vehicle-media-policy.mjs?v=0.4.72';
const prefix='RB_vehicle_slot_';
export async function validateVehicleAnimationSource(source,targets){if(source?.animations?.length!==1)throw Error('Vehicle animation GLB must contain exactly one clip');if(!targets.length)throw Error('Select vehicle model first');for(const path of new Set(targets)){const target=await loadGLB(path);if(!target||!sharedClipResult(source,target).clips.some(c=>c.name===source.animations[0].name))throw Error('Incompatible vehicle bones: '+path)}return source.animations[0].name}
export async function validateLocalVehicleAnimation(file,targets){return validateVehicleAnimationSource(await parseLocalAnimationGLB(file),targets)}
export async function resolveVehicleSlotClips(target,base,config){const clips=base.slice(),assignments={...config.vehicleClips};await Promise.all(VEHICLE_CLIP_KEYS.map(async key=>{const row=config.vehicleClipSources?.[key];if(!row)return;try{const source=await loadGLB(row.source),clip=source&&sharedClipResult(source,target).clips.find(c=>c.name===row.clip);if(!clip)return;const c=clip.clone();c.name=prefix+key;clips.push(c);assignments[key]=c.name}catch{}}));return {clips,assignments}}
