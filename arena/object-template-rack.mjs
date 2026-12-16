import {legacyClassId,normalizeClassGraph,upsertClass,bindClass} from './universal-class/registry.mjs';
import {itemDefaults} from './world-config.mjs?v=0.4.17';
import {migrateActorFaction} from './actor-faction-policy.mjs?v=0.4.88';
import {linkedVehicle,diffClassPatch} from './vehicle-class-inheritance.mjs?v=0.4.81';
import {isVehicleDefinition} from './vehicle-class-storage.mjs?v=0.4.72';
import {ENTITY_TYPES} from './entity-class-policy.mjs?v=0.4.61';
import {effectiveItemDefinition,normalizeActor,normalizeDefinition,serializeWorldLayout,MAX_AI_ACTORS,MAX_ITEM_DEFINITIONS} from './world-config.mjs?v=0.4.17';
export const RACK_KEY='rb3.sandbox.objectTemplates.v1',RACK_LIMIT=128;
const clone=v=>JSON.parse(JSON.stringify(v)),schema='roundbox.object-template-rack/1',types=['scene','item','spawn','npc','enemy','ally','ai_spawner','route',...ENTITY_TYPES];
function validId(v){return typeof v==='string'&&/^[A-Za-z0-9_-]{1,48}$/.test(v)}
export function validateRack(raw){if(raw?.entries?.some(t=>t.actor?.type==='vehicle'))raw={...raw,entries:raw.entries.map(t=>{if(t.actor?.type!=='vehicle')return t;if(!isVehicleDefinition(t.vehicleDefinition))throw Error('Invalid vehicle class template');const {vehicleDefinition,...rest}=t;return {...rest,actor:{...t.actor,type:'item'},definition:vehicleDefinition}})};if(raw?.schema!==schema||!Array.isArray(raw.entries)||raw.entries.length>RACK_LIMIT)throw Error('Invalid object rack; original data preserved.');raw={...raw,entries:raw.entries.map(t=>t?.actor?{...t,actor:migrateActorFaction(t.actor)}:t)};const seen=new Set();for(const t of raw.entries){if(!validId(t?.id)||seen.has(t.id)||typeof t.name!=='string'||!t.name.trim()||t.name.length>64||typeof t.scope!=='string'||t.entryKind!==undefined&&!['entity','setup'].includes(t.entryKind)||!types.includes(t.actor?.type)||!validId(t.actor.id)||t.actor.type==='item'&&!t.definition)throw Error('Invalid object template; original data preserved.');seen.add(t.id)}return raw}
export function readRack(storage=localStorage){const text=storage.getItem(RACK_KEY);if(text===null)return {schema,entries:[]};try{return validateRack(JSON.parse(text))}catch(e){throw Error('Object rack cannot be read. Export/recover original storage before editing: '+e.message)}}
export function writeRack(doc,storage=localStorage){doc=validateRack(doc);const text=JSON.stringify({...doc,entries:doc.entries.map(t=>{if(!isVehicleDefinition(t.definition)||t.actor.type!=='item')return t;const {definition,...rest}=t;return {...rest,actor:{...t.actor,type:'vehicle'},vehicleDefinition:definition}})});if(new Blob([text]).size>2*1024*1024)throw Error('Object rack exceeds 2 MiB; no changes saved.');storage.setItem(RACK_KEY,text);return doc}
export const isBankEntity=t=>t?.origin==='class'||t?.origin!=='world'&&t?.entryKind==='entity'&&t?.actor?.id==='template';
function authoredTemplateDefinition(layout,actor,cfg,flattenInstance=false){if(!actor)return null;const base=layout.definitions.find(d=>d.id===actor.defId),definition=effectiveItemDefinition({...layout,vehicleGlobal:undefined,definitions:layout.definitions.map(d=>({...d,vehicleTuning:undefined}))},{...actor,vehicleTuning:undefined},cfg);if(!definition)return null;const tuning={...base?.vehicleTuning,...(flattenInstance?actor.vehicleTuning:{})};if(Object.keys(tuning).length)definition.vehicleTuning=clone(tuning);return definition}
export function makeTemplate(layout,actor,cfg,scope,id,entryKind='setup'){
 if(!types.includes(actor?.type)||!validId(id))throw Error('Select a valid world actor.');const row=clone(actor);let definition=null;
 if(row.type==='item'){definition=authoredTemplateDefinition(layout,actor,cfg);if(!definition)throw Error('Item definition unavailable.');delete row.itemAttributeGroup;delete row.itemOverrides;delete row.vehicleClassLinked;delete row.classPossessionPatch;delete row.entityClassId}
 if(row.type==='route'&&row.traffic?.spawn?.source){const [kind,key]=row.traffic.spawn.source.split(':');definition=kind==='actor'?authoredTemplateDefinition(layout,layout.actors.find(a=>a.id===key),cfg,true):layout.definitions.find(d=>d.id===key);if(!definition)throw Error('Route vehicle source unavailable.')}
 return {id,name:String(actor.name||actor.type).slice(0,64),scope:String(scope),origin:'world',entryKind:entryKind==='entity'?'entity':'setup',actor:row,...(definition?{definition:clone(definition)}:{})}
}
export function createEntityTemplate({id,name,type,visual='',definition=null,scope='bank'},cfg){
 if(!validId(id)||typeof name!=='string'||!name.trim()||!['scene','item','spawn','npc','enemy','ally','ai_spawner',...ENTITY_TYPES].includes(type))throw Error('Invalid entity definition');
 if(type==='item'&&!definition)throw Error('Select an item definition');
 const d=type==='item'?normalizeDefinition({...definition,id:'definition'},cfg):null;
 const actor=normalizeActor({id:'template',type,name:name.trim().slice(0,64),defId:d?.id,visual,collision:type==='scene'&&visual?'mesh':'off',position:[0,0,0]},cfg.arena);
 const result={id,name:actor.name,scope:String(scope),origin:'class',entryKind:'entity',actor,...(d?{definition:d}:{})};
 validateRack({schema,entries:[result]});return result
}
const equalDefinition=(a,b)=>{const {id:ai,...aa}=a,{id:bi,...bb}=b;return JSON.stringify(aa)===JSON.stringify(bb)};
export function instantiateTemplate(template,layout,cfg,{actorId,definitionId,position,scope,lobbyOnly=false,clearRoute=false}){
 template=validateRack({schema,entries:[template]}).entries[0];const a=clone(template.actor);
 if(!validId(actorId)||layout.actors.some(r=>r.id===actorId))throw Error('Fresh actor ID required.');if(lobbyOnly&&!['scene','spawn'].includes(a.type))throw Error('This actor type is not allowed in Lobby.');
 if(layout.actors.length>=64)throw Error('Maximum 64 actors.');const next={...layout,actors:layout.actors.slice(),definitions:layout.definitions.slice()};a.id=actorId;a.name=template.name;a.position=position.slice();delete a.itemAttributeGroup;if(template.entryKind==='entity')a.entityClassId=template.id;
 if(a.ai?.routeId&&(template.scope!==scope||!layout.actors.some(r=>r.type==='route'&&r.id===a.ai.routeId))){if(!clearRoute)throw Error('Template route belongs to another map. Confirm to place without that route.');a.ai.routeId=''}
 if(template.definition){const normal=normalizeDefinition({...template.definition,id:definitionId},cfg),linked=isBankEntity(template)&&isVehicleDefinition(normal)&&a.type==='item',existing=linked&&next.actors.find(row=>linkedVehicle(row)&&row.entityClassId===template.id),usedByMaster=new Set(next.actors.filter(linkedVehicle).map(row=>row.defId));let d=existing?next.definitions.find(d=>d.id===existing.defId):linked?null:next.definitions.find(d=>!usedByMaster.has(d.id)&&equalDefinition(normalizeDefinition(d,cfg),normal));if(!d){if(next.definitions.length>=MAX_ITEM_DEFINITIONS)throw Error('Maximum '+MAX_ITEM_DEFINITIONS+' item definitions; rack unchanged.');if(!validId(definitionId)||next.definitions.some(d=>d.id===definitionId))throw Error('Fresh definition ID required.');d=normal;next.definitions.push(d)}
 if(a.type==='item'){a.defId=d.id;delete a.itemOverrides;delete a.classPossessionPatch;delete a.vehicleClassLinked;if(linked)a.vehicleClassLinked=true}
 if(a.type==='route'&&a.traffic?.spawn?.source)a.traffic.spawn.source='def:'+d.id
 }
 const row=normalizeActor(a,cfg.arena);if(!row)throw Error('Invalid template actor.');next.actors.push(row);
 if(next.actors.reduce((n,a)=>n+(a.ai?.count||0),0)>MAX_AI_ACTORS)throw Error('Maximum '+MAX_AI_ACTORS+' AI actors.');
 if(isBankEntity(template)){const d=next.definitions.find(x=>x.id===row.defId),parentId=legacyClassId(row,d);if(parentId){let graph=normalizeClassGraph(next.classGraph),classId='custom.rack.'+template.id;const previous=graph.classes.find(c=>c.id===classId);if(previous&&previous.parentId!==parentId)throw Error('Rack master mechanic changed; create a separate master');if(!previous)graph=upsertClass(graph,{id:classId,label:template.name,parentId,components:{}});next.classGraph=bindClass(graph,row,d,classId)}}
 serializeWorldLayout(next,cfg);return {layout:next,actor:row}
}

// Map snapshots remain authoritative in multiplayer. Synchronize a rack master explicitly per map.
export function syncVehicleMaster(layout,template,cfg){if(!isBankEntity(template)||!isVehicleDefinition(template.definition))throw Error('Vehicle rack master unavailable');const ids=new Set(layout.actors.filter(a=>linkedVehicle(a)&&a.entityClassId===template.id).map(a=>a.defId));if(!ids.size)return 0;layout.definitions=layout.definitions.map(d=>ids.has(d.id)?normalizeDefinition({...template.definition,id:d.id},cfg):d);return layout.actors.filter(a=>linkedVehicle(a)&&a.entityClassId===template.id).length}
export function linkVehicleMaster(layout,actor,template,cfg,definitionId){if(!isVehicleDefinition(template?.definition)||!isBankEntity(template)||actor?.type!=='item')throw Error('Select a vehicle class');const old=authoredTemplateDefinition(layout,actor,cfg,true);if(!isVehicleDefinition(old))throw Error('Not a vehicle');let d=layout.definitions.find(d=>layout.actors.some(a=>linkedVehicle(a)&&a.entityClassId===template.id&&a.defId===d.id));if(!d){if(!validId(definitionId)||layout.definitions.some(x=>x.id===definitionId)||layout.definitions.length>=96)throw Error('Definition limit');d=normalizeDefinition({...template.definition,id:definitionId},cfg);layout.definitions.push(d)}const patch=diffClassPatch(d.possession,old.possession),over={};for(const [k,v] of Object.entries(old))if(!['id','name','vehicleTuning','possession'].includes(k)&&JSON.stringify(v)!==JSON.stringify(d[k]))over[k]=clone(v);actor.defId=d.id;actor.entityClassId=template.id;actor.vehicleClassLinked=true;delete actor.itemOverrides;delete actor.classPossessionPatch;delete actor.itemAttributeGroup;if(Object.keys(over).length)actor.itemOverrides=over;if(Object.keys(patch).length)actor.classPossessionPatch=patch;const tune=old.vehicleTuning||{};if(Object.keys(tune).length)actor.vehicleTuning=clone(tune);else delete actor.vehicleTuning;return actor}

// Starter masters use the legacy mechanisms that are actually available, not planned weapon metadata.
export function starterMasters(cfg){
 const rows=[['scene','Scene Object','scene'],['spawn','Player Spawn','spawn'],['npc','NPC Generic','npc'],['enemy','Enemy','enemy'],['ally','Ally','ally'],['ai_spawner','AI Spawner','ai_spawner'],...ENTITY_TYPES.map(type=>[type,type.split('_').map(s=>s[0].toUpperCase()+s.slice(1)).join(' '),type]),['light','Light Item','item','light'],['heavy','Heavy Item','item','heavy'],['interact','Timed Interaction','item','interact'],['consume','Consumable','item','consume'],['vehicle','Vehicle','item','constraint','vehicle'],['mounted','Mounted','item','constraint','mounted']];
 const masters=rows.map(([key,name,type,kind,preset])=>{const d=kind?{...itemDefaults(kind,cfg),name,...(preset?{possession:{...itemDefaults(kind,cfg).possession,preset}}:{})}:null;return createEntityTemplate({id:'master_'+key,name:name+' Master',type,definition:d,scope:'starter'},cfg)});
 for(const road of [false,true]){const key=road?'road':'route',name=(road?'Road':'Route')+' Master',actor=normalizeActor({id:'template',type:'route',name,position:[0,0,0],points:[[0,0,0],[Math.min(4,(cfg.arena||22)/4),0,0]],...(road?{road:{enabled:true}}:{})},cfg.arena);masters.push({id:'master_'+key,name,scope:'starter',origin:'class',entryKind:'entity',actor})}
 return validateRack({schema,entries:masters}).entries
}
export function ensureStarterMasters(cfg,storage=localStorage,{force=false}={}){
 const key=RACK_KEY+'.starter.v1',rack=readRack(storage);if(!force&&storage.getItem(key)==='1')return rack;
 const existing=new Set(rack.entries.map(x=>x.id)),missing=starterMasters(cfg).filter(x=>!existing.has(x.id));if(rack.entries.length+missing.length>RACK_LIMIT)throw Error('Rack is full; starter masters not added');
 const saved=missing.length?writeRack({...rack,entries:[...rack.entries,...missing]},storage):rack;storage.setItem(key,'1');return saved
}
