// Universal Class System v0.5.0. Authoring metadata only; legacy solvers remain authoritative.
export const GRAPH_SCHEMA='sandbox.class-graph/1',MAX_CLASSES=128,MAX_DEPTH=24,MAX_BINDINGS=64;
const own=(o,k)=>Object.hasOwn(o,k),obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v),copy=v=>JSON.parse(JSON.stringify(v)),safe=k=>typeof k==='string'&&/^[a-zA-Z0-9_.:-]{1,64}$/.test(k)&&!['__proto__','constructor','prototype','toString','valueOf','hasOwnProperty'].includes(k),fail=m=>{throw Error(m)},freeze=o=>{for(const v of Object.values(o))if(v&&typeof v==='object')freeze(v);return Object.freeze(o)};
const spec=(label,legacy,requires=[])=>({label,legacy,requires});
export const COMPONENTS=freeze({
 transform:spec('Transform','actor transform'),visual:spec('Visual','GLB renderer'),smart_material:spec('Smart Material','smart material'),
 physics:spec('Physics','existing solvers'),collision:spec('Collision','collision proxies'),animation:spec('Animation','clip slots / retarget'),
 attachment:spec('Attachment','socket / bone'),interaction:spec('Interactable','interaction'),timed_interaction:spec('Timed Interaction','timed item',['interaction']),
 carry:spec('Carryable','held item',['interaction']),throwable:spec('Throwable','throw / hit',['carry']),collectible:spec('Collectible','count collection',['interaction']),
 consumable:spec('Consumable','item effects',['interaction']),respawn:spec('Respawn','item respawn'),possessable:spec('Possessable','possession'),
 character_movement:spec('Character Movement','character movement'),vehicle_movement:spec('Vehicle Movement','vehicle physics',['possessable']),
 mounted_movement:spec('Mounted Movement','mount physics',['possessable']),health:spec('Health','HP / healing'),combat:spec('Combat','melee / hit reactions'),
 ai:spec('AI Controller','NPC AI'),navigation:spec('Navigation','route / approach'),team:spec('Team','team policy'),trigger:spec('Trigger','overlap / activate'),
 extraction:spec('Extraction','goal runtime',['trigger']),regen:spec('Regen','heal area',['trigger']),damage:spec('Damage Area','damage area',['trigger']),team_selection:spec('Team Selection','team selection',['trigger']),
 foundation:spec('Foundation','building terrain'),audio:spec('Audio','sound events'),vfx:spec('VFX','effects'),widget:spec('Actor Widget','name / bubble / HP'),
 lod:spec('LOD & Streaming','streaming'),network:spec('Network Replication','existing snapshots'),
 spawn:spec('Spawner','spawn system'),path:spec('Path','route system'),road:spec('Road','road / traffic',['path']),
 platform_movement:spec('Platform Movement',null),camera:spec('Camera',null),cinematic:spec('Cinematic',null),
 inventory:spec('Inventory',null),equipment:spec('Equippable',null,['attachment']),weapon_attack:spec('Weapon Attack',null,['equipment']),
 ammunition:spec('Ammunition',null,['weapon_attack']),projectile:spec('Projectile',null),wearable:spec('Wearable',null,['equipment'])
});
const entry=(id,label,parentId,components=[],legacy=null,abstract=false)=>({id,label,parentId,abstract,legacy,components:Object.fromEntries(components.map(c=>[c,{enabled:true}]))});
export const BUILTIN_CLASSES=freeze([
 entry('actor','Actor Base',null,['transform','visual','lod','network'],null,true),
 entry('pawn','Pawn','actor',['physics','collision','animation','possessable'],null,true),
 entry('character','Character','pawn',['character_movement','health','combat','navigation','team','widget','audio','vfx'],null,true),
 entry('character.player','Player','character',[],'player'),
 entry('character.npc','NPC Generic','character',['ai'],'npc'),
 entry('character.enemy','Enemy','character.npc',[],'enemy'),
 entry('character.ally','Ally','character.npc',[],'ally'),
 entry('vehicle','Vehicle','pawn',['interaction','vehicle_movement','audio','vfx'],'item:constraint:vehicle'),
 entry('mounted','Mounted','pawn',['interaction','mounted_movement'],'item:constraint:mounted'),
 entry('item','Item','actor',['physics','collision','interaction','attachment'],null,true),
 entry('item.light','Light Item','item',['carry','throwable','audio','vfx'],'item:light'),
 entry('item.heavy','Heavy Item','item',['carry','throwable','audio','vfx'],'item:heavy'),
 entry('item.consume','Consumable','item',['consumable','respawn','vfx'],'item:consume'),
 entry('item.collectible','Collectible','item',['trigger','collectible','respawn'],'collectible'),
 entry('equipment','Equipment','item',['carry','equipment'],null,true),
 entry('equipment.tool','Tool','equipment'),entry('equipment.wearable','Wearable','equipment',['wearable']),
 entry('weapon','Weapon','equipment',['weapon_attack','audio','vfx'],null,true),
 entry('weapon.melee','Melee Weapon','weapon'),entry('weapon.ranged','Ranged Weapon','weapon',[],null,true),
 entry('weapon.firearm','Firearm','weapon.ranged',['ammunition'],null,true),
 entry('weapon.pistol','Pistol','weapon.firearm'),entry('weapon.rifle','Rifle','weapon.firearm'),entry('weapon.shotgun','Shotgun','weapon.firearm'),
 entry('weapon.bow','Bow','weapon.ranged'),
 entry('world','World Object','actor',[],null,true),
 entry('world.scene','Scene Object','world',['collision','smart_material'],'scene'),
 entry('world.building','Building','world',['foundation','collision'],'building'),
 entry('world.platform','Platform','world',['collision','platform_movement'],'platform'),
 entry('world.interaction','Timed Interaction','world',['interaction','timed_interaction','animation'],'item:interact'),
 entry('volume','Trigger Volume','actor',['trigger'],null,true),
 entry('volume.extraction','Extraction Area','volume',['extraction'],'extraction_area'),
 entry('volume.regen','Regen Area','volume',['regen'],'regen_area'),
 entry('volume.damage','Damage Area','volume',['damage'],'damage_area'),
 entry('volume.team','Team Selection Area','volume',['team_selection'],'team_selection_area'),
 entry('spawner','Spawner','actor',['spawn'],null,true),
 entry('spawner.player','Player Spawn','spawner',[],'spawn'),entry('spawner.ai','AI Spawner','spawner',['ai'],'ai_spawner'),
 entry('system','World System Actor','actor',[],null,true),
 entry('system.camera','World Camera','system',['camera'],'world_camera'),entry('system.cinematic','Cinematic World','system',['cinematic'],'cinematic_world'),
 entry('system.route','Route','system',['path'],'route'),entry('system.road','Road','system.route',['road'],'route:road'),
 entry('projectile','Projectile','actor',['physics','collision','projectile'])
]);
const builtin=new Map(BUILTIN_CLASSES.map(c=>[c.id,c])),legacyMap=new Map(BUILTIN_CLASSES.filter(c=>c.legacy).map(c=>[c.legacy,c.id]));
function jsonValue(v,depth=0,budget={n:0}){if(++budget.n>2048||depth>10)fail('Component settings too complex');if(v===null||typeof v==='boolean'||typeof v==='number'&&Number.isFinite(v))return v;if(typeof v==='string'&&v.length<=2048)return v;if(Array.isArray(v)&&v.length<=256)return v.map(x=>jsonValue(x,depth+1,budget));if(!obj(v))fail('Invalid component setting');const out={};for(const [k,x] of Object.entries(v)){if(!safe(k))fail('Invalid component property '+k);out[k]=jsonValue(x,depth+1,budget)}return out}
function patches(raw={}){if(!obj(raw))fail('Component patch must be an object');const out={};for(const [key,p] of Object.entries(raw)){if(!own(COMPONENTS,key)||!obj(p)||Object.keys(p).some(k=>!['enabled','config'].includes(k)))fail('Invalid component patch: '+key);const row={};if(own(p,'enabled')){if(typeof p.enabled!=='boolean')fail('Invalid enabled flag');row.enabled=p.enabled}if(own(p,'config')){if(!obj(p.config))fail('Component config must be an object');row.config=jsonValue(p.config)}if(Object.keys(row).length)out[key]=row}return out}
const merge=(base,patch)=>{const out=obj(base)?copy(base):{};for(const [k,v] of Object.entries(patch||{})){if(v===null)delete out[k];else out[k]=obj(v)?merge(out[k],v):copy(v)}return out};
function custom(raw){if(!obj(raw)||!safe(raw.id)||builtin.has(raw.id)||!raw.id.startsWith('custom.')||!safe(raw.parentId)||typeof raw.label!=='string'||!raw.label.trim()||raw.label.length>64)fail('Invalid custom class');return {id:raw.id,label:raw.label.trim(),parentId:raw.parentId,abstract:raw.abstract===true,components:patches(raw.components??{})}}
export function emptyGraph(){return {schema:GRAPH_SCHEMA,classes:[],bindings:{}}}
function graphIndex(graph){const map=new Map(builtin);for(const c of graph.classes){if(map.has(c.id))fail('Duplicate class '+c.id);map.set(c.id,c)}return map}
function ancestry(map,id){const seen=new Set(),chain=[];while(id!==null){if(seen.has(id)||chain.length>=MAX_DEPTH)fail('Class cycle or depth limit: '+id);const c=map.get(id);if(!c)fail('Missing class '+id);seen.add(id);chain.unshift(c);id=c.parentId}return chain}
function applyComponents(out,patch,source){for(const [key,p] of Object.entries(patch)){const prev=out[key]||{enabled:false,config:{},source:null,configSources:{}};const next={...prev,config:merge(prev.config,p.config),configSources:{...prev.configSources}};if(own(p,'enabled')){next.enabled=p.enabled;next.source=source}for(const k of Object.keys(p.config||{}))next.configSources[k]=source;out[key]=next}}
function validateDependencies(components){if(!components.transform?.enabled)fail('Transform is required');for(const [key,v] of Object.entries(components))if(v.enabled)for(const dep of COMPONENTS[key].requires)if(!components[dep]?.enabled)fail(COMPONENTS[key].label+' requires '+COMPONENTS[dep].label)}
function resolveIndexed(map,id,overrides={}){const chain=ancestry(map,id),components={};let legacy=null;for(const c of chain){applyComponents(components,c.components,c.id);if(c.legacy)legacy=c.legacy}applyComponents(components,overrides,'instance');validateDependencies(components);return {id,label:chain.at(-1).label,abstract:chain.at(-1).abstract,legacy,chain:chain.map(c=>c.id),components}}
export function normalizeClassGraph(raw,actorIds=null){if(raw==null)return emptyGraph();if(!obj(raw)||raw.schema!==GRAPH_SCHEMA||!Array.isArray(raw.classes)||raw.classes.length>MAX_CLASSES||!obj(raw.bindings)||Object.keys(raw.bindings).length>MAX_BINDINGS)fail('Invalid class graph');const graph={schema:GRAPH_SCHEMA,classes:raw.classes.map(custom),bindings:{}},map=graphIndex(graph);for(const c of graph.classes)resolveIndexed(map,c.id);
 for(const [id,b] of Object.entries(raw.bindings)){if(!safe(id)||!obj(b)||!safe(b.classId))fail('Invalid class binding');if(actorIds&&!actorIds.has(id))continue;const overrides=patches(b.overrides??{}),r=resolveIndexed(map,b.classId,overrides);if(r.abstract)fail('Cannot instantiate abstract class '+b.classId);graph.bindings[id]={classId:b.classId,overrides}}
 if(JSON.stringify(graph).length>196608)fail('Class graph exceeds 192 KiB');return graph}
export function resolveClass(graph,id,overrides={}){return resolveIndexed(graphIndex(normalizeClassGraph(graph)),id,patches(overrides))}
export function classList(graph){return [...BUILTIN_CLASSES,...normalizeClassGraph(graph).classes].map(copy)}
export function upsertClass(graph,row){const g=normalizeClassGraph(graph),c=custom(row),i=g.classes.findIndex(x=>x.id===c.id);if(i<0)g.classes.push(c);else g.classes[i]=c;return normalizeClassGraph(g)}
export function removeClass(graph,id){const g=normalizeClassGraph(graph);if(builtin.has(id))fail('Built-in class is immutable');if(g.classes.some(c=>c.parentId===id)||Object.values(g.bindings).some(b=>b.classId===id))fail('Class has children or instances');return normalizeClassGraph({...g,classes:g.classes.filter(c=>c.id!==id)})}
export function legacyClassId(actor,definition){if(!actor)return null;let key=actor.type||actor.actorType;if(key==='item'){const d=definition||actor;key='item:'+d.kind+(d.kind==='constraint'?':'+d.possession?.preset:'')}else if(key==='route'&&actor.road?.enabled)key='route:road';return legacyMap.get(key)||null}
export function inspectActorClass(graph,actor,definition){const g=normalizeClassGraph(graph),id=legacyClassId(actor,definition),binding=g.bindings[actor?.id];if(!id)return null;if(!binding)return {...resolveClass(g,id),binding:'legacy',overrides:{}};const r=resolveClass(g,binding.classId,binding.overrides);if(r.legacy!==resolveClass(g,id).legacy)return {...resolveClass(g,id),binding:'incompatible',overrides:{},warning:'Legacy mechanic changed; explicit class binding ignored until reset'};return {...r,binding:'explicit',overrides:copy(binding.overrides)}}
export function bindClass(graph,actor,definition,classId,overrides={}){const g=normalizeClassGraph(graph),legacy=legacyClassId(actor,definition),r=resolveClass(g,classId,overrides);if(!safe(actor?.id)||!legacy||r.abstract||r.legacy!==resolveClass(g,legacy).legacy)fail('Class is not compatible with this legacy actor');g.bindings[actor.id]={classId,overrides:patches(overrides)};return normalizeClassGraph(g)}
export function unbindClass(graph,id){const g=normalizeClassGraph(graph);delete g.bindings[id];return g}
