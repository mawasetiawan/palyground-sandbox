import {ENTITY_TYPES} from './entity-class-policy.mjs?v=0.4.61';
import {MAX_WORLD_LAYOUT_CHARS} from './world-config.mjs?v=0.4.51-r5';
// Draft-only class-scoped editing. No storage, global preset or identity mutations.
const clone=v=>v===undefined?undefined:JSON.parse(JSON.stringify(v));
const object=v=>v&&typeof v==='object'&&!Array.isArray(v);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const transform=['position','rotation','scale'],shape=['points','closed','smooth'];
const settingKeys={...Object.fromEntries(ENTITY_TYPES.map(t=>[t,['entity','visual','minimapVisible']])),route:['road','traffic','generateArea','smartMaterial','minimapVisible'],scene:['visual','collision','smartMaterial','minimapVisible'],item:['smartMaterial','minimapVisible'],npc:['ai','minimapVisible'],enemy:['ai','minimapVisible'],ai_spawner:['ai','minimapVisible'],spawn:['minimapVisible']};
export function propertyClass(a,d){if(!a)return '';return a.type==='item'?d?'item:'+d.kind+(d.kind==='constraint'?':'+d.possession?.preset:''):'':a.type==='ai_spawner'?a.type+':'+a.ai?.role:a.type}
export function classTargets(layout,ids,source,resolve){const key=propertyClass(source,resolve(source));return key?layout.actors.filter(a=>ids.has(a.id)&&propertyClass(a,resolve(a))===key):[]}
function setPath(row,path,value){const [k,...rest]=path;if(!rest.length){if(value===undefined)delete row[k];else row[k]=clone(value);return}row[k]=Array.isArray(row[k])?row[k].slice():{...row[k]};setPath(row[k],rest,value)}
function mergeKnown(raw,normalized){if(!object(raw)||!object(normalized))return clone(normalized);const out={...raw};for(const [k,v] of Object.entries(normalized))out[k]=mergeKnown(raw[k],v);return out}
export function patchActorPath(row,path,value,normalize){const next=clone(row),k=path[0];setPath(next,path,value);const normalized=normalize(next);if(!normalized)throw Error('Invalid actor properties');if(!Object.hasOwn(normalized,k))delete next[k];else if(path.length===1)next[k]=clone(normalized[k]);else{next[k]=mergeKnown(next[k],normalized[k]);if(value===undefined){let n=normalized;for(const p of path)n=n?.[p];if(n===undefined)setPath(next,path,undefined)}}return next}
export function validatePropertyDraft(layout,maxAI=12,maxBytes=MAX_WORLD_LAYOUT_CHARS){if(layout.actors.reduce((n,a)=>n+(a.ai?.count||0),0)>maxAI)throw Error('Maximum '+maxAI+' AI actors per round.');if(JSON.stringify(layout).length>maxBytes)throw Error('World layout exceeds '+Math.round(maxBytes/1024)+' KiB. Properties not applied.');return layout}
export function copyProperties(row,definition){const key=propertyClass(row,definition);if(!key)throw Error('Select a valid actor');const values={};for(const k of [...transform,...(settingKeys[row.type]||[]),...(row.type==='route'?shape:[])])values[k]=clone(row[k]);const item=definition?clone(definition):null;if(item){delete item.id;delete item.name;delete item.kind}return {key,type:row.type,name:row.name,values,item}}
export function pasteProperties(layout,ids,packet,scope,{resolve,normalize,editItem,maxAI=12,maxBytes=MAX_WORLD_LAYOUT_CHARS}){
 if(!packet||!['settings','transform','shape','all'].includes(scope))throw Error('Copy properties first');if(scope==='shape'&&packet.type!=='route')throw Error('Route shape requires Route class');
 const targets=layout.actors.filter(a=>ids.has(a.id));if(!targets.length||targets.some(a=>propertyClass(a,resolve(a))!==packet.key))throw Error('Select actors of the copied class');
 const draft=clone(layout),keys=scope==='transform'?transform:scope==='shape'?shape:scope==='all'?[...transform,...(settingKeys[packet.type]||[]),...(packet.type==='route'?shape:[])]:settingKeys[packet.type]||[];
 if(packet.item&&(scope==='settings'||scope==='all')){const groups=new Set(targets.map(a=>a.itemAttributeGroup).filter(Boolean));if(layout.actors.some(a=>groups.has(a.itemAttributeGroup)&&!ids.has(a.id)))throw Error('Select all linked copies or Make Individual before pasting item settings.')}
 for(const a of draft.actors){if(!ids.has(a.id))continue;for(const k of keys){if(packet.values[k]===undefined)delete a[k];else a[k]=clone(packet.values[k])}const n=normalize(a);if(!n)throw Error('Invalid pasted actor');for(const k of keys){if(Object.hasOwn(n,k)){if(object(a[k]))a[k]=mergeKnown(a[k],n[k]);else a[k]=clone(n[k])}else delete a[k]}}
 if(packet.item&&(scope==='settings'||scope==='all')){for(const a of draft.actors.filter(a=>ids.has(a.id))){const old=a.itemOverrides||{},patch={...packet.item};for(const k of ['physicsMass','itemCollision'])if(!Object.hasOwn(patch,k)&&Object.hasOwn(old,k))delete old[k];if(!Object.hasOwn(patch,'itemCollision'))patch.itemCollision='legacy';// effective source default mass follows source mechanic; explicit default avoids inheriting a target-specific mass
 if(!Object.hasOwn(patch,'physicsMass')&&['light','heavy','consume'].includes(packet.key.split(':')[1]))patch.physicsMass=packet.key==='item:heavy'?60:packet.key==='item:consume'?3:12;
 editItem(draft,[a.id],patch)}}
 return validatePropertyDraft(draft,maxAI,maxBytes)
}
