import {isVehicleDefinition} from './vehicle-class-storage.mjs?v=0.4.72';
import {ENTITY_TYPES} from './entity-class-policy.mjs?v=0.4.61';
import {effectiveItemDefinition,normalizeActor,normalizeDefinition,serializeWorldLayout,MAX_AI_ACTORS} from './world-config.mjs?v=0.4.17';
export const RACK_KEY='rb3.objectTemplates.v1',RACK_LIMIT=128;
const clone=v=>JSON.parse(JSON.stringify(v)),schema='roundbox.object-template-rack/1',types=['scene','item','spawn','npc','enemy','ai_spawner','route',...ENTITY_TYPES];
function validId(v){return typeof v==='string'&&/^[A-Za-z0-9_-]{1,48}$/.test(v)}
export function validateRack(raw){if(raw?.entries?.some(t=>t.actor?.type==='vehicle'))raw={...raw,entries:raw.entries.map(t=>{if(t.actor?.type!=='vehicle')return t;if(!isVehicleDefinition(t.vehicleDefinition))throw Error('Invalid vehicle class template');const {vehicleDefinition,...rest}=t;return {...rest,actor:{...t.actor,type:'item'},definition:vehicleDefinition}})};if(raw?.schema!==schema||!Array.isArray(raw.entries)||raw.entries.length>RACK_LIMIT)throw Error('Invalid object rack; original data preserved.');const seen=new Set();for(const t of raw.entries){if(!validId(t?.id)||seen.has(t.id)||typeof t.name!=='string'||!t.name.trim()||t.name.length>64||typeof t.scope!=='string'||t.entryKind!==undefined&&!['entity','setup'].includes(t.entryKind)||!types.includes(t.actor?.type)||!validId(t.actor.id)||t.actor.type==='item'&&!t.definition)throw Error('Invalid object template; original data preserved.');seen.add(t.id)}return raw}
export function readRack(storage=localStorage){const text=storage.getItem(RACK_KEY);if(text===null)return {schema,entries:[]};try{return validateRack(JSON.parse(text))}catch(e){throw Error('Object rack cannot be read. Export/recover original storage before editing: '+e.message)}}
export function writeRack(doc,storage=localStorage){doc=validateRack(doc);const text=JSON.stringify({...doc,entries:doc.entries.map(t=>{if(!isVehicleDefinition(t.definition)||t.actor.type!=='item')return t;const {definition,...rest}=t;return {...rest,actor:{...t.actor,type:'vehicle'},vehicleDefinition:definition}})});if(new Blob([text]).size>2*1024*1024)throw Error('Object rack exceeds 2 MiB; no changes saved.');storage.setItem(RACK_KEY,text);return doc}
export const isBankEntity=t=>t?.origin==='class'||t?.origin!=='world'&&t?.entryKind==='entity'&&t?.actor?.id==='template';
function authoredTemplateDefinition(layout,actor,cfg,flattenInstance=false){if(!actor)return null;const base=layout.definitions.find(d=>d.id===actor.defId),definition=effectiveItemDefinition({...layout,vehicleGlobal:undefined,definitions:layout.definitions.map(d=>({...d,vehicleTuning:undefined}))},{...actor,vehicleTuning:undefined},cfg);if(!definition)return null;const tuning={...base?.vehicleTuning,...(flattenInstance?actor.vehicleTuning:{})};if(Object.keys(tuning).length)definition.vehicleTuning=clone(tuning);return definition}
export function makeTemplate(layout,actor,cfg,scope,id,entryKind='setup'){
 if(!types.includes(actor?.type)||!validId(id))throw Error('Select a valid world actor.');const row=clone(actor);let definition=null;
 if(row.type==='item'){definition=authoredTemplateDefinition(layout,actor,cfg);if(!definition)throw Error('Item definition unavailable.');delete row.itemAttributeGroup;delete row.itemOverrides}
 if(row.type==='route'&&row.traffic?.spawn?.source){const [kind,key]=row.traffic.spawn.source.split(':');definition=kind==='actor'?authoredTemplateDefinition(layout,layout.actors.find(a=>a.id===key),cfg,true):layout.definitions.find(d=>d.id===key);if(!definition)throw Error('Route vehicle source unavailable.')}
 return {id,name:String(actor.name||actor.type).slice(0,64),scope:String(scope),origin:'world',entryKind:entryKind==='entity'?'entity':'setup',actor:row,...(definition?{definition:clone(definition)}:{})}
}
export function createEntityTemplate({id,name,type,visual='',definition=null,scope='bank'},cfg){
 if(!validId(id)||typeof name!=='string'||!name.trim()||!['scene','item','spawn','npc','enemy','ai_spawner',...ENTITY_TYPES].includes(type))throw Error('Invalid entity definition');
 if(type==='item'&&!definition)throw Error('Select an item definition');
 const d=type==='item'?normalizeDefinition({...definition,id:'definition'},cfg):null;
 const actor=normalizeActor({id:'template',type,name:name.trim().slice(0,64),defId:d?.id,visual,collision:type==='scene'&&visual?'mesh':'off',position:[0,0,0]},cfg.arena);
 const result={id,name:actor.name,scope:String(scope),origin:'class',entryKind:'entity',actor,...(d?{definition:d}:{})};
 validateRack({schema,entries:[result]});return result
}
const equalDefinition=(a,b)=>{const {id:ai,...aa}=a,{id:bi,...bb}=b;return JSON.stringify(aa)===JSON.stringify(bb)};
export function instantiateTemplate(template,layout,cfg,{actorId,definitionId,position,scope,lobbyOnly=false,clearRoute=false}){
 validateRack({schema,entries:[template]});const a=clone(template.actor);
 if(!validId(actorId)||layout.actors.some(r=>r.id===actorId))throw Error('Fresh actor ID required.');if(lobbyOnly&&!['scene','spawn'].includes(a.type))throw Error('This actor type is not allowed in Lobby.');
 if(layout.actors.length>=64)throw Error('Maximum 64 actors.');const next={...layout,actors:layout.actors.slice(),definitions:layout.definitions.slice()};a.id=actorId;a.name=template.name;a.position=position.slice();delete a.itemAttributeGroup;if(template.entryKind==='entity')a.entityClassId=template.id;
 if(a.ai?.routeId&&(template.scope!==scope||!layout.actors.some(r=>r.type==='route'&&r.id===a.ai.routeId))){if(!clearRoute)throw Error('Template route belongs to another map. Confirm to place without that route.');a.ai.routeId=''}
 if(template.definition){const normal=normalizeDefinition({...template.definition,id:definitionId},cfg);let d=next.definitions.find(d=>equalDefinition(normalizeDefinition(d,cfg),normal));if(!d){if(next.definitions.length>=24)throw Error('Maximum 24 item definitions; rack unchanged.');if(!validId(definitionId)||next.definitions.some(d=>d.id===definitionId))throw Error('Fresh definition ID required.');d=normal;next.definitions.push(d)}
 if(a.type==='item'){a.defId=d.id;delete a.itemOverrides}
 if(a.type==='route'&&a.traffic?.spawn?.source)a.traffic.spawn.source='def:'+d.id
 }
 const row=normalizeActor(a,cfg.arena);if(!row)throw Error('Invalid template actor.');next.actors.push(row);
 if(next.actors.reduce((n,a)=>n+(a.ai?.count||0),0)>MAX_AI_ACTORS)throw Error('Maximum '+MAX_AI_ACTORS+' AI actors.');
 serializeWorldLayout(next,cfg);if(JSON.stringify(next).length>24000)throw Error('World layout exceeds 24 KB. Template not placed.');return {layout:next,actor:row}
}
