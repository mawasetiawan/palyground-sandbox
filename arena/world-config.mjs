import {normalizeClassGraph} from './universal-class/registry.mjs';
import {routeSamples} from './route-sampling.mjs';
import {districtDataset,districtActorSignature} from './procedural-building/district.mjs';
import {teamKey,normalizeTeamRules,normalizeTeamOverride} from './team-policy.mjs?v=0.4.89';
import {normalizeEnemyBehavior} from './enemy-behavior-policy.mjs?v=0.4.88';
import {actorRole,defaultBehavior,migrateActorFaction} from './actor-faction-policy.mjs?v=0.4.88';
import {normalizeAllySettings} from './ally-behavior.mjs?v=0.4.87';
import {mergeClassPatch,diffClassPatch,sanitizeClassPatch,linkedVehicle} from './vehicle-class-inheritance.mjs?v=0.4.81';
import {normalizeEventBubbles} from './vehicle-entry-feedback.mjs?v=0.4.76-r2';
import {normalizeVehicleTuning,applyVehicleTuning,preserveVehicleInheritance} from './vehicle-global-policy.mjs?v=0.4.74';
import {decodeVehicleClasses,encodeVehicleClasses} from './vehicle-class-storage.mjs?v=0.4.72';
import {parkingFootprint,parkingCorners,parkingConflict} from './parking-clearance-policy.mjs?v=0.4.67';
import {preparedGISRoads,initialGISSpawnGroups} from './gis-traffic-attributes.mjs?v=0.4.62';
import {ENTITY_TYPES,normalizeEntity} from './entity-class-policy.mjs?v=0.4.61';
const streamDefinitionCache=new WeakMap();
import {normalizeReactiveAI,normalizeMumbles} from './reactive-ai-policy.mjs?v=0.4.59';
import {normalizeBoundary,boundaryFor,insideBoundary,projectBoundary} from './world-boundary.mjs?v=0.4.50';
import {normalizeObjectAnimation} from './object-animation-policy.mjs?v=0.4.47';
import {nearbyRouteRows} from './openworld-runtime-policy.mjs?v=0.4.44';
import {normalizeActorPosition} from './actor-position-limits.mjs?v=0.4.41';
import {cachedGIS} from './world-gis-store.mjs?v=0.4.20';
import {gisRouteRow,gisRoadProfile,storedGISSettings,gradedTerrain} from './gis-surface-policy.mjs?v=0.4.27';
import {normalizeJunctions,detectJunctions} from './road-junctions.mjs?v=0.4.21';
import {gisSettings,layoutTerrain,terrainSupport} from './gis-surface-policy.mjs?v=0.4.20';
import {normalizeGISRef} from './world-gis-dataset.mjs?v=0.4.17';
import {heightAt,normalizeGIS} from './world-gis.mjs?v=0.4.16';
import {normalizeVehiclePresets} from './vehicle-presets.mjs?v=0.3.97';
import {normalizePossession} from './possession-config.mjs?v=0.3.92';
import {normalizeAreaConfig} from './area-lots.mjs?v=0.3.66';
import {normalizeTraffic,trafficPaths,routeTrack,pointAt,routeSpawnDistances,distributedSpawnPoints,trafficSpawnCandidates,prioritizeTrafficPlans,MAX_ROUTE_VEHICLES,vehicleSpawnPool,rankVehiclePool} from './route-traffic-policy.mjs?v=0.4.07';
import {normalizeRoad} from './road-network.mjs?v=0.3.64';
import {normalizeSmartPatch,normalizeSmartLibrary} from './smart-material-policy.mjs?v=0.3.56';
import {CHARACTER_PARTS,SIDE_SLOTS} from './asset-slot-catalog.mjs?v=0.3.55';
import {consumeFxPreset} from './consume-fx-config.mjs?v=0.3.44';
import {normalizeEffects} from './actor-effects.mjs?v=0.3.44';
// Roundbox world document. Pure data, shared by the editor, host and renderer.
// World layout is captured when a round begins; editing a draft never moves live actors.
export const WORLD_SCHEMA='roundbox.world/1';
export const ITEM_KINDS=['light','heavy','interact','consume','constraint'];
export const ITEM_COLLISIONS=['legacy','box','convex','circle'];
export const HIT_FX_PRESETS=['smoke','dust','sparks','splash','none'];
export function hitFXPreset(v){return HIT_FX_PRESETS.includes(v)?v:'smoke'}
export function hitFXCode(v){return HIT_FX_PRESETS.indexOf(hitFXPreset(v))}
export const ACTOR_TYPES=['item','spawn','scene','npc','enemy','ally','ai_spawner','route',...ENTITY_TYPES];
export const AI_ACTOR_TYPES=['npc','enemy','ally','ai_spawner'];
export {CHARACTER_PARTS};
export const MAX_AI_ACTORS=12;
export const MAX_ITEM_DEFINITIONS=96;
export const MAX_WORLD_LAYOUT_CHARS=1048576;
export function checkedWorldLayoutText(value){if(value.length>MAX_WORLD_LAYOUT_CHARS)throw Error('World layout exceeds '+(MAX_WORLD_LAYOUT_CHARS/1048576)+' MiB. Remove unused definitions or reduce authored detail.');return value}
export const MAX_ROUTE_POINTS=32;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const num=(v,d,a,b)=>typeof v==='number'&&Number.isFinite(v)?clamp(v,a,b):d;
const text=(v,d='',n=100)=>typeof v==='string'?v.slice(0,n):d;
const id=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,48}$/.test(v);
const vec=(v,d,a,b)=>d.map((n,i)=>num(v?.[i],n,a,b));
export function worldAsset(value){
 let p=text(value,'',600).split(/[?#]/)[0];const deployed=new URL('../',import.meta.url).href;if(p.startsWith(deployed+'assets/'))p=p.slice(deployed.length);const prefix='https://raw.githubusercontent.com/mawasetiawan/roundbox-office-party/main/';
 for(const base of [prefix,'https://raw.githubusercontent.com/mawasetiawan/palyground-sandbox/main/','https://raw.githubusercontent.com/mawasetiawan/ababil-landing-page/main/'])if(p.startsWith(base)){p=p.slice(base.length);break}
 try{p=decodeURIComponent(p)}catch{return ''}
 return /^assets\/[\w .\-/]+\.glb$/i.test(p)&&!p.split('/').some(s=>s==='..'||s==='.')?p:''
}
export function normalizeConsumeRespawn(raw){const v=raw||{},min=num(v.min,5,.1,600),max=Math.max(min,num(v.max,15,.1,600));return {enabled:v.enabled===true,min,max}}
export function itemDefaults(kind,c={}){
 const heavy=kind==='heavy',interact=kind==='interact',pre=heavy?'heavy':'light';
 return {name:heavy?'Heavy Item':interact?'Interact Item':kind==='consume'?'Consume Item':kind==='constraint'?'Constraint Item':'Light Item',kind,visual:kind==='constraint'?'':worldAsset(c[interact?'interactAsset':pre+'Asset']),parentBone:text(c[pre+'Socket'])||'RightHand_016',socket:'',offset:[0,0,0],rotation:[0,0,0],scale:[1,1,1],release:[c[pre+'OffsetX']??(heavy?0:.48),c[pre+'OffsetY']??(heavy?1.35:1),c[pre+'OffsetZ']??(heavy?.65:.15)],damage:c[pre+'Damage']??(heavy?40:24),throwSpeed:c[pre+'Throw']??(heavy?8:13),cooldown:c[pre+'Cooldown']??(heavy?1.05:.45),pickupRange:interact?(c.interactRange??1.8):1.65,hitRadius:heavy?.45:.25,hitFX:'smoke',carrySpeed:heavy?.72:1,interactDuration:c.interactDuration??1.5,interactClip:text(c.interactClip),...(kind==='constraint'?{possession:normalizePossession()}:{}),...(kind==='consume'?{effects:{health:{enabled:true,amount:15}},consumeFx:'auto',consumeRespawn:normalizeConsumeRespawn()}:{})};
}
export function normalizeDefinition(raw,c={}){
 const kind=ITEM_KINDS.includes(raw?.kind)?raw.kind:'light',d=itemDefaults(kind,c),v=raw||{},tuning=kind==='constraint'&&v.possession?.preset!=='mounted'?normalizeVehicleTuning(v.vehicleTuning):{};
 return {id:v.id,...(Object.keys(tuning).length?{vehicleTuning:tuning}:{}),name:text(v.name,d.name,64)||d.name,kind,visual:worldAsset(v.visual),parentBone:text(v.parentBone,d.parentBone,100)||d.parentBone,socket:text(v.socket),offset:vec(v.offset,d.offset,-10,10),rotation:vec(v.rotation,d.rotation,-360,360),scale:vec(v.scale,d.scale,.001,50),release:vec(v.release,d.release,-3,4),damage:num(v.damage,d.damage,1,300),throwSpeed:num(v.throwSpeed,d.throwSpeed,1,40),cooldown:num(v.cooldown,d.cooldown,.1,10),pickupRange:num(v.pickupRange,d.pickupRange,.1,6),hitRadius:num(v.hitRadius,d.hitRadius,.05,3),...(ITEM_COLLISIONS.includes(v.itemCollision)&&v.itemCollision!=='legacy'?{itemCollision:v.itemCollision}:v.itemCollision==='legacy'?{itemCollision:'legacy'}:{}),hitFX:hitFXPreset(v.hitFX),...(['light','heavy','consume'].includes(kind)&&typeof v.physicsMass==='number'&&Number.isFinite(v.physicsMass)?{physicsMass:num(v.physicsMass,12,.1,10000)}:{}),carrySpeed:num(v.carrySpeed,d.carrySpeed,.1,2),interactDuration:num(v.interactDuration,d.interactDuration,.2,10),interactClip:text(v.interactClip,'',120),...(kind==='interact'&&v.objectAnimation?{objectAnimation:normalizeObjectAnimation(v.objectAnimation)}:{}),...(kind==='constraint'?{possession:normalizePossession(v.possession)}:{}),...(kind==='consume'?{effects:normalizeEffects(v.effects),consumeFx:consumeFxPreset(v.consumeFx),consumeRespawn:normalizeConsumeRespawn(v.consumeRespawn)}:{})};
}
// Templates are placement defaults. Sparse actor overrides do not mutate templates or consume extra definition slots.
const ITEM_FIELDS=['name','kind','visual','parentBone','socket','offset','rotation','scale','release','damage','throwSpeed','cooldown','pickupRange','hitRadius','physicsMass','itemCollision','hitFX','carrySpeed','interactDuration','interactClip','objectAnimation','effects','consumeFx','consumeRespawn','possession'];
export function normalizeItemOverrides(raw,base={},c={}){if(!raw||typeof raw!=='object'||Array.isArray(raw))return {};const merged=normalizeDefinition({...base,...Object.fromEntries(ITEM_FIELDS.filter(k=>Object.hasOwn(raw,k)).map(k=>[k,raw[k]]))},c),out={};for(const k of ITEM_FIELDS)if(Object.hasOwn(raw,k)&&Object.hasOwn(merged,k))out[k]=merged[k];return out}
export function authoredItemDefinition(base,a,c={}){const raw={...base,...a.itemOverrides,id:base.id};if(linkedVehicle(a)&&a.classPossessionPatch&&base.possession?.preset==='vehicle')raw.possession=mergeClassPatch(raw.possession,a.classPossessionPatch);return normalizeDefinition(raw,c)}
export function effectiveItemDefinition(layout,a,c={}){if(a?.type!=='item')return null;const base=layout?.definitions?.find(d=>d.id===a.defId);return base?applyVehicleTuning(authoredItemDefinition(base,a,c),layout.vehicleGlobal,base,a):null}
export function editItemActors(layout,ids,patch,c={},includeLinked=true){const selected=new Set(ids),edited=[],groups=new Set(includeLinked?(layout.actors||[]).filter(a=>a.type==='item'&&selected.has(a.id)&&a.itemAttributeGroup).map(a=>a.itemAttributeGroup):[]);for(const a of layout.actors||[]){if(a.type!=='item'||!selected.has(a.id)&&!groups.has(a.itemAttributeGroup))continue;const base=layout.definitions.find(d=>d.id===a.defId),d=effectiveItemDefinition(layout,a,c);if(!base||!d)continue;let delta=typeof patch==='function'?patch(d,a):patch;if(!delta)continue;delta=preserveVehicleInheritance(layout,base,a,d,authoredItemDefinition(base,a,c),delta);const raw={...a.itemOverrides,...delta};if(linkedVehicle(a)&&base.possession?.preset==='vehicle'&&Object.hasOwn(delta,'possession')){const p=diffClassPatch(base.possession,normalizeDefinition({...base,...raw},c).possession);if(Object.keys(p).length)a.classPossessionPatch=p;else delete a.classPossessionPatch;delete raw.possession}const next=normalizeItemOverrides(raw,base,c);if(Object.keys(next).length)a.itemOverrides=next;else delete a.itemOverrides;edited.push(a.id)}return edited}
// Copy only authoring configuration. Never reuse an actor id or runtime pickup state.
export function duplicateWorldActor(source,newId,arena,mode='individual',group=''){
 if(!source||newId===source.id||!id(newId))throw Error('Duplicate requires a fresh actor ID');
 const raw=JSON.parse(JSON.stringify(source));raw.id=newId;raw.name=(raw.name||raw.type)+' copy';raw.position[0]+=.5;
 if(raw.type==='item'){if(mode==='linked'&&id(group))raw.itemAttributeGroup=group;else delete raw.itemAttributeGroup}
 return normalizeActor(raw,arena)
}
export function changeItemKind(d,kind,c={}){if(!ITEM_KINDS.includes(kind)||d.kind===kind)return null;const n=itemDefaults(kind,c);return {kind,damage:n.damage,throwSpeed:n.throwSpeed,cooldown:n.cooldown,pickupRange:n.pickupRange,hitRadius:n.hitRadius,carrySpeed:n.carrySpeed,interactDuration:n.interactDuration,...(kind==='constraint'?{possession:n.possession}:{}),...(kind==='consume'?{effects:n.effects,consumeFx:n.consumeFx,consumeRespawn:n.consumeRespawn}:{})}}
export function normalizeAI(raw,type='enemy'){raw=raw||{};const role=actorRole(raw,type),parts={};for(const slot of CHARACTER_PARTS)if(typeof raw.parts?.[slot]==='string'&&/^[a-zA-Z0-9_-]{1,40}$/.test(raw.parts[slot]))parts[slot]=raw.parts[slot];for(const slot of SIDE_SLOTS)if(['left','right','both'].includes(raw.parts?.[slot+'_side']))parts[slot+'_side']=raw.parts[slot+'_side'];return {...normalizeReactiveAI(raw),...(Array.isArray(raw.mumbleTexts)?{mumbleTexts:normalizeMumbles(raw.mumbleTexts)}:{}),role,behavior:role==='enemy'?normalizeEnemyBehavior(raw.behavior):role==='npc'&&['roam','patrol','interact'].includes(raw.behavior)?raw.behavior:defaultBehavior(role),...(role==='ally'?normalizeAllySettings(raw):{}),count:type==='ai_spawner'?Math.round(num(raw.count,1,1,4)):1,visualMode:['default','random','custom'].includes(raw.visualMode)?raw.visualMode:'random',parts,awareness:num(raw.awareness,10,2,25),roamRadius:num(raw.roamRadius,5,1,18),courage:num(raw.courage,.5,0,1),throwRange:num(raw.throwRange,6,2,12),respawnEnabled:raw.respawnEnabled!==false,retaliationRadius:num(raw.retaliationRadius,8,2,25),retaliationTimeout:num(raw.retaliationTimeout,12,2,30),routeId:id(raw.routeId)?raw.routeId:'',routeChance:num(raw.routeChance,.65,0,1),routeJoinRadius:num(raw.routeJoinRadius,6,1,20),interactChance:num(raw.interactChance,role==='npc'&&raw.behavior==='interact'?1:.35,0,1),...(typeof raw.vehicleDrive==='boolean'?{vehicleDrive:raw.vehicleDrive}:role==='enemy'&&raw.behavior==='vehicle'?{vehicleDrive:true}:{}),...(typeof raw.vehicleSearch==='number'?{vehicleSearch:num(raw.vehicleSearch,12,2,40)}:{}),...(typeof raw.vehicleSeconds==='number'?{vehicleSeconds:num(raw.vehicleSeconds,60,5,300)}:{}),...(typeof raw.vehicleChance==='number'?{vehicleChance:num(raw.vehicleChance,.65,0,1)}:{}),...(typeof raw.pushEnabled==='boolean'?{pushEnabled:raw.pushEnabled}:{}),...(typeof raw.pushWait==='number'?{pushWait:num(raw.pushWait,1.5,.3,8)}:{}),...(typeof raw.pushForce==='number'?{pushForce:num(raw.pushForce,3,0,8)}:{}),...(['forward','side'].includes(raw.pushDirection)?{pushDirection:raw.pushDirection}:{}),...(typeof raw.pushCooldown==='number'?{pushCooldown:num(raw.pushCooldown,2,.5,10)}:{})}}
export function normalizeActor(raw,arena=22){
 raw=migrateActorFaction(raw);const type=ACTOR_TYPES.includes(raw?.type)?raw.type:null;if(!type||!id(raw.id))return null;
 const p=normalizeActorPosition(raw.position,type,arena),tuning=type==='item'?normalizeVehicleTuning(raw.vehicleTuning):{};
 return {id:raw.id,type,...(AI_ACTOR_TYPES.includes(type)&&teamKey(raw.teamId)?{teamId:teamKey(raw.teamId)}:{}),...(AI_ACTOR_TYPES.includes(type)&&Object.keys(normalizeTeamOverride(raw.teamAttackRules)).length?{teamAttackRules:normalizeTeamOverride(raw.teamAttackRules)}:{}),...(Object.keys(tuning).length?{vehicleTuning:tuning}:{}),...(typeof raw.minimapVisible==='boolean'?{minimapVisible:raw.minimapVisible}:{}),...(id(raw.entityClassId)?{entityClassId:raw.entityClassId}:{}),...(type==='item'&&id(raw.entityClassId)&&raw.vehicleClassLinked===true?{vehicleClassLinked:true,...(Object.keys(sanitizeClassPatch(raw.classPossessionPatch)).length?{classPossessionPatch:sanitizeClassPatch(raw.classPossessionPatch)}:{})}:{}),name:text(raw.name,type,64)||type,defId:type==='item'?text(raw.defId,'',48):'',...(type==='item'&&id(raw.itemAttributeGroup)?{itemAttributeGroup:raw.itemAttributeGroup}:{}),...(type==='item'&&raw.itemOverrides&&Object.keys(raw.itemOverrides).length?{itemOverrides:normalizeItemOverrides(raw.itemOverrides,{kind:raw.itemOverrides.kind||(raw.itemOverrides.possession?'constraint':'consume')})}:{}),visual:type==='scene'||ENTITY_TYPES.includes(type)?worldAsset(raw.visual):'',...(['scene','item','route'].includes(type)&&Object.keys(normalizeSmartPatch(raw.smartMaterial)).length?{smartMaterial:normalizeSmartPatch(raw.smartMaterial)}:{}),collision:type==='scene'&&raw.collision==='mesh'?'mesh':'off',...(ENTITY_TYPES.includes(type)?{entity:normalizeEntity(type,raw.entity)}:{}),position:p,rotation:vec(raw.rotation,[0,0,0],-360,360),scale:vec(raw.scale,[1,1,1],.01,50),...(AI_ACTOR_TYPES.includes(type)?{ai:normalizeAI(raw.ai,type)}:{}),...(type==='route'?{points:Array.isArray(raw.points)?raw.points.slice(0,MAX_ROUTE_POINTS).map(p=>vec(p,[0,0,0],-Math.max(1000,arena),Math.max(1000,arena))):[],closed:raw.closed===true,smooth:raw.smooth!==false,...(raw.generateArea===true?{generateArea:true}:{}),...(raw.road&&typeof raw.road==='object'?{road:normalizeRoad(raw.road)}:{}),...(raw.traffic&&typeof raw.traffic==='object'?{traffic:normalizeTraffic(raw.traffic,raw.road)}:{})}:{})};
}
export function normalizeWorldLayout(raw,c={}){
 if(typeof raw==='string'){try{raw=JSON.parse(checkedWorldLayoutText(raw))}catch{return null}}
 try{raw=decodeVehicleClasses(raw)}catch{return null}
 if(!raw||raw.schema!==WORLD_SCHEMA||!Array.isArray(raw.definitions)||!Array.isArray(raw.actors)||raw.definitions.length>MAX_ITEM_DEFINITIONS||raw.actors.length>64)return null;
 const definitions=[],actors=[],defs=new Set(),ids=new Set();
 for(const d of raw.definitions){if(!id(d?.id)||defs.has(d.id))return null;defs.add(d.id);definitions.push(normalizeDefinition(d,c))}
 for(const a of raw.actors){const row=normalizeActor(a,c.arena??22);if(!row||ids.has(row.id)||row.type==='item'&&!defs.has(row.defId)||row.type==='route'&&row.points.length<2)return null;if(row.type==='item'&&row.itemOverrides){row.itemOverrides=normalizeItemOverrides(row.itemOverrides,definitions.find(d=>d.id===row.defId),c);if(!Object.keys(row.itemOverrides).length)delete row.itemOverrides}if(linkedVehicle(row)){const base=definitions.find(d=>d.id===row.defId);if(base?.possession?.preset!=='vehicle'){delete row.vehicleClassLinked;delete row.classPossessionPatch}else if(row.classPossessionPatch){const authored=authoredItemDefinition(base,row,c),patch=diffClassPatch((row.itemOverrides?.possession||base.possession),authored.possession);if(Object.keys(patch).length)row.classPossessionPatch=patch;else delete row.classPossessionPatch}}ids.add(row.id);actors.push(row)}
 if(actors.reduce((sum,a)=>sum+(a.ai?.count||0),0)>MAX_AI_ACTORS)return null;
 if(raw.kind==='lobby'&&(definitions.length||actors.some(a=>!['spawn','scene'].includes(a.type))))return null;
 let gis,gisRef,junctionOverrides;try{junctionOverrides=normalizeJunctions(raw.junctionOverrides);if(raw.gisRef!==undefined){if(raw.kind==='lobby'||raw.gis!==undefined)return null;gisRef=normalizeGISRef(raw.gisRef)}if(raw.gis!==undefined){if(raw.kind==='lobby')return null;gis=normalizeGIS(raw.gis,raw.gis.size)}}catch{return null}let classGraph;try{if(raw.classGraph!==undefined)classGraph=normalizeClassGraph(raw.classGraph,ids)}catch{return null}const smartMaterials=normalizeSmartLibrary(raw.smartMaterials);let vehiclePresets=[];if(raw.vehiclePresets!==undefined)try{vehiclePresets=normalizeVehiclePresets(raw.vehiclePresets)}catch{return null}return {schema:WORLD_SCHEMA,definitions,actors,...(classGraph?{classGraph}:{}),...(raw.kind!=='lobby'&&raw.enemyTeamRules?{enemyTeamRules:normalizeTeamRules(raw.enemyTeamRules)}:{}),...(raw.kind!=='lobby'&&Object.keys(normalizeEventBubbles(raw.eventBubbles)).length?{eventBubbles:normalizeEventBubbles(raw.eventBubbles)}:{}),...(raw.kind!=='lobby'&&Object.keys(normalizeVehicleTuning(raw.vehicleGlobal)).length?{vehicleGlobal:normalizeVehicleTuning(raw.vehicleGlobal)}:{}),...(gis?{gis}:{}),...(gisRef?{gisRef}:{}),...(Object.keys(junctionOverrides).length?{junctionOverrides}:{}),...(raw.kind!=='lobby'&&raw.gisSettings?{gisSettings:storedGISSettings(raw.gisSettings)}:{}),...(vehiclePresets.length?{vehiclePresets}:{}),...(raw.kind!=='lobby'&&raw.areaConfig?{areaConfig:normalizeAreaConfig(raw.areaConfig)}:{}),...(Object.keys(smartMaterials).length?{smartMaterials}:{}),...(raw.kind==='lobby'?{kind:'lobby'}:{}),...(raw.floorEnabled===false?{floorEnabled:false}:{}),...(raw.boundary&&typeof raw.boundary==='object'&&!Array.isArray(raw.boundary)?{boundary:normalizeBoundary(raw.boundary)}:{})}
}
export function serializeWorldLayout(raw,c={}){
 if(typeof raw==='string')checkedWorldLayoutText(raw);const d=normalizeWorldLayout(raw,c);if(!d)throw Error('World layout invalid (max '+MAX_ITEM_DEFINITIONS+' item definitions / 64 actors).');
 if((d.gis||d.gisRef)&&c.arena!==undefined&&(d.gis||d.gisRef).size!==c.arena)throw Error('GIS capture size differs from arena. Restore arena size or undo capture.');
 if(d.kind!=='lobby'&&!d.actors.some(a=>a.type==='item')&&!runtimeItemActors(d,c).length)throw Error('World membutuhkan minimal satu Item untuk snapshot multiplayer.');
 if(!d.actors.some(a=>a.type==='spawn'))throw Error('Tambahkan minimal satu Spawn Point.');
 const split=encodeVehicleClasses(d);if(split.definitions.length+split.vehicleDefinitions.length>MAX_ITEM_DEFINITIONS)throw Error('Vehicle class migration exceeds definition limit; remove unused classes first.');return checkedWorldLayoutText(JSON.stringify(split))
}
export function blankArenaLayout(c={}){const arena=c.arena??22,definitions=ITEM_KINDS.filter(kind=>kind!=='constraint').map(kind=>({id:'item_'+kind,...itemDefaults(kind,c)})),actors=[normalizeActor({id:'spawn0',type:'spawn',name:'Player Spawn',position:[0,0,-arena*.22]},arena)];for(const [i,kind] of ['light','heavy','interact','consume'].entries())actors.push(normalizeActor({id:'test_'+kind,type:'item',name:'Test '+kind,defId:'item_'+kind,position:[(i-1.5)*arena*.12,0,arena*.18]},arena));return {schema:WORLD_SCHEMA,definitions,actors}}
export function defaultWorldLayout(c={}){
 const arena=c.arena??22,definitions=ITEM_KINDS.filter(kind=>kind!=='constraint').map(kind=>({id:'item_'+kind,...itemDefaults(kind,c)})),actors=[];
 for(let i=0;i<10;i++){const a=i*Math.PI*2/10;actors.push(normalizeActor({id:'prop'+i,type:'item',name:'Item '+(i+1),defId:i%3===0?'item_heavy':'item_light',position:[Math.cos(a)*arena*.32,0,Math.sin(a)*arena*.32]},arena))}
 for(let i=0;i<2;i++)actors.push(normalizeActor({id:'interact'+i,type:'item',name:'Interact '+(i+1),defId:'item_interact',position:[(i?1:-1)*arena*.2,0,0]},arena));
 for(let i=0;i<12;i++){const a=i*Math.PI*2/12;actors.push(normalizeActor({id:'spawn'+i,type:'spawn',name:'Spawn '+(i+1),position:[Math.cos(a)*arena*.28,0,Math.sin(a)*arena*.28],rotation:[0,0,0]},arena))}
 return {schema:WORLD_SCHEMA,definitions,actors}
}
const parsed=new Map();
export function capturedLayout(world){
 const raw=world?.layout;if(typeof raw!=='string'||!raw)return null;
 if(!parsed.has(raw)){if(parsed.size>=8)parsed.delete(parsed.keys().next().value);let size=1000;try{const doc=JSON.parse(raw),value=doc.gisRef?.size??doc.gis?.size??JSON.parse(world.mapRules||'{}').arena;if(Number.isFinite(value))size=Math.max(1000,Math.min(10000,value))}catch{}parsed.set(raw,normalizeWorldLayout(raw,{arena:size}))}
 return parsed.get(raw)
}
export function worldFloorEnabled(world){return capturedLayout(world)?.floorEnabled!==false}
const effectiveCache=new WeakMap();
export function itemDefinition(world,o,c={}){
 const layout=capturedLayout(world);if(layout&&o?.streamRow){let d=streamDefinitionCache.get(o.streamRow);if(!d){d=effectiveItemDefinition(layout,o.streamRow,c)||itemDefaults(o.kind,c);streamDefinitionCache.set(o.streamRow,d)}return d}if(layout&&o?.actorId){let map=effectiveCache.get(layout);const dataset=cachedGIS(layout.gisRef);if(!map||map.dataset!==dataset){map=new Map();for(const a of runtimeItemActors(layout,c))map.set(a.id,effectiveItemDefinition(layout,a,c));map.dataset=dataset;effectiveCache.set(layout,map)}const d=map.get(o.actorId);if(d)return d}
 const custom=o?.defId&&layout?.definitions.find(d=>d.id===o.defId);return custom?applyVehicleTuning(custom,layout.vehicleGlobal,custom,null):itemDefaults(o?.kind||'light',c)
}
export function itemActor(world,id){if(world?.items?.[id]?.streamRow)return world.items[id].streamRow;const layout=capturedLayout(world);if(!layout)return null;let rows=runtimeRowsCache.get(layout);const dataset=cachedGIS(layout.gisRef);if(!rows||rows.dataset!==dataset){let c={};try{c=JSON.parse(world.mapRules||'{}')}catch{}rows=runtimeItemActors(layout,c);rows.dataset=dataset;runtimeRowsCache.set(layout,rows)}return rows.find(a=>a.id===id)||null}
export function spawnFromLayout(layout,i,n,c){
 const points=layout?.actors.filter(a=>a.type==='spawn')||[];
 if(!points.length)return null;
 const a=points[i%points.length],edge=c.arena/2-c.playerRadius;
 // Extra players sharing a marker receive a small deterministic offset.
 const overflow=Math.floor(i/points.length),angle=overflow*2.399963;
 const {x,z}=projectBoundary(boundaryFor(layout,c),a.position[0]+Math.cos(angle)*overflow*.75,a.position[2]+Math.sin(angle)*overflow*.75,c.playerRadius||.38),g=layoutTerrain(layout),y=g?Math.max(a.position[1],terrainSupport(g,x,z,[-(c.playerRadius||.38),0,-(c.playerRadius||.38)],[c.playerRadius||.38,0,c.playerRadius||.38])??0):layout.gisRef||layout.floorEnabled===false||layout.actors.some(a=>a.type==='scene'&&a.collision==='mesh')?a.position[1]:0;return {x,z,y,angle:a.rotation[1]*Math.PI/180}
}
export function worldItemInstances(layout,c,authoredOnly=false){
 const items={};for(const a of authoredOnly?layout.actors.filter(a=>a.type==='item'):runtimeItemActors(layout,c)){const d=effectiveItemDefinition(layout,a,c);const edge=c.arena/2-c.playerRadius;const b=boundaryFor(layout,c),radius=b.enabled&&d.kind==='constraint'?Math.max(c.playerRadius||.38,d.possession.radius*Math.max(a.scale[0],a.scale[2])):c.playerRadius||.38;if(a.routeSpawn&&!insideBoundary(b,a.position[0],a.position[2],radius))continue;const {x,z}=projectBoundary(b,a.position[0],a.position[2],radius);items[a.id]={kind:d.kind,...(d.kind==='constraint'?{angle:a.rotation[1]*Math.PI/180,driveSpeed:0,steer:0,wheelRoll:0,grounded:d.possession?.preset!=='vehicle'}:{}),defId:d.id,actorId:a.id,...(a.routeSpawn?{trafficRoute:a.routeSpawn,trafficLane:a.trafficLane||'',...(a.spawnPointId?{spawnPointId:a.spawnPointId,spawnStation:a.spawnStation}:{}),trafficLOD:0,trafficActive:false}:{}),x,y:a.position[1],z,state:'ground',holder:'',owner:'',vx:0,vy:0,vz:0,expires:0,resetX:x,resetZ:z,useUntil:0,useSeq:0,useBy:''}}
 return items
}

// Shared curve samples in local coordinates and transformed world coordinates.
export {routeSamples};

// Spawned traffic actors are derived at runtime, not inserted into saved map rows.
const runtimeRowsCache=new WeakMap();
const gisRouteCache=new WeakMap(),datasetRouteCache=new WeakMap();
function generatedTrafficRoads(dataset,settings,key){return preparedGISRoads(dataset,settings)||{rows:[],g:null}}
const gisAttributeCache=new WeakMap();export function gisTrafficAttributes(layout){if(!layout?.gisRef)return null;const dataset=cachedGIS(layout.gisRef),old=gisAttributeCache.get(layout),district=layout.gisSettings?.brushLayers?.length?districtActorSignature(layout):null;if(old&&old.dataset===dataset&&old.settings===layout.gisSettings&&old.district===district)return old.attributes;const derived=districtDataset(dataset,gisSettings(layout.gisSettings),layout),attributes=preparedGISRoads(derived,layout.gisSettings)?.attributes||null;gisAttributeCache.set(layout,{dataset,settings:layout.gisSettings,district,attributes});return attributes}
export function trafficRouteRows(layout){if(!layout)return [];const dataset=cachedGIS(layout.gisRef),old=gisRouteCache.get(layout),authored=layout.actors.filter(r=>r.type==='route'),signature=layout.gisSettings?.brushLayers?.length?districtActorSignature(layout):JSON.stringify(authored),key=JSON.stringify(layout.gisSettings||{});if(old&&old.dataset===dataset&&old.key===key&&old.signature===signature&&old.inline===layout.gis)return old.rows;const shared=generatedTrafficRoads(districtDataset(dataset,gisSettings(layout.gisSettings),layout),layout.gisSettings,key),g=shared.g||layout.gis||null,rows=[...authored.map(r=>g?{...r,gisTerrain:g}:r),...shared.rows];gisRouteCache.set(layout,{dataset,key,signature,inline:layout.gis,rows});return rows}
const trafficLookupCache=new WeakMap();
export function trafficRowsNear(layout,p,routeId='',radius=8){return nearbyRouteRows(trafficRouteRows(layout),p,routeId,radius,trafficLookupCache)}
export function routeTrafficPaths(row){if(row.spawnAttributes?.paths)return row.spawnAttributes.paths;const paths=trafficPaths(routeSamples(row,true),row.closed,row.traffic,row.road);if(row.gisTerrain){const drape=points=>points.map(([x,y,z])=>[x,row.id.startsWith('gisroad_')?heightAt(row.gisTerrain,x,z):Math.max(y,heightAt(row.gisTerrain,x,z)),z]);paths.vehicle=drape(paths.vehicle);paths.vehicleLanes=paths.vehicleLanes.map(l=>({...l,points:drape(l.points)}));paths.pedestrian=paths.pedestrian.map(drape)}return paths}
export function vehicleSpawnSources(layout,c={}){const rows=[];for(const a of layout?.actors||[]){const d=effectiveItemDefinition(layout,a,c);if(d?.kind==='constraint'&&d.possession?.preset==='vehicle')rows.push({key:'actor:'+a.id,name:a.name+' (instance)',row:a,def:d})}for(const d of layout?.definitions||[])if(d.kind==='constraint'&&d.possession?.preset==='vehicle')rows.push({key:'def:'+d.id,name:d.name+' (definition)',row:null,def:applyVehicleTuning(d,layout.vehicleGlobal,d,null)});return rows}
export function runtimeItemActors(layout,c={}){if(!layout)return [];const rows=layout.actors.filter(a=>a.type==='item'),used=new Set(layout.actors.map(a=>a.id)),sources=vehicleSpawnSources(layout,c),plans=[],terrain=layoutTerrain(layout),edge=(c.arena??layout.gisRef?.size??layout.gis?.size??22)/2-(c.playerRadius??.38);let total=0;
 for(const r of trafficRouteRows(layout)){const t=r.traffic,s=t?.spawn;if(r.type!=='route'||!s?.enabled||t?.vehicleEnabled===false)continue;const pool=vehicleSpawnPool(s).filter(x=>x.weight>0).map(entry=>{const source=sources.find(x=>x.key===entry.source);if(!source)return null;const scale=entry.sourceScale||source.row?.scale||[1,1,1],radius=source.def.possession.radius*Math.max(scale[0],scale[2]),gap=Math.max(1.5,radius*2+.5);return {...entry,template:source,scale,radius,gap}}).filter(Boolean);if(!pool.length)continue;const key=JSON.stringify(pool.map(x=>[x.source,x.weight,x.scale]).sort((a,b)=>a[0].localeCompare(b[0])));plans.push({r,pool,key,gap:Math.max(...pool.map(x=>x.gap)),points:null,spawn:s})}
 // Keep authored route order. Prioritize explicit GIS overrides, then spread class-generated plans across the map.
 const authored=plans.filter(p=>!p.r.id.startsWith('gisroad_')),explicit=plans.filter(p=>p.r.id.startsWith('gisroad_')&&layout.gisSettings?.roadTraffic?.[p.r.id]),generated=plans.filter(p=>p.r.id.startsWith('gisroad_')&&!layout.gisSettings?.roadTraffic?.[p.r.id]),markers=layout.actors.filter(a=>a.type==='spawn').map(a=>a.position),near=prioritizeTrafficPlans(generated,markers);plans.splice(0,plans.length,...authored,...explicit,...near);
 // Share the existing global budget across roads, instead of exhausting it on the first route.
 const cohortCounts=new Map();
 while(total<MAX_ROUTE_VEHICLES&&plans.some(p=>p.points===null||p.points.length)){for(const plan of plans){if(total>=MAX_ROUTE_VEHICLES)break;const {r,pool,gap}=plan,points=plan.points??=(r.spawnAttributes?initialGISSpawnGroups(r.spawnAttributes.vehicle,plan.spawn.count):trafficSpawnCandidates(routeTrafficPaths(r).vehicleLanes,r.closed,plan.spawn,gap));let counts=cohortCounts.get(plan.key);if(!counts){counts=new Map();cohortCounts.set(plan.key,counts)}while(points.length){const candidates=points.shift();let chosen=null,p=null;for(const entry of rankVehiclePool(pool,counts)){const {template:source,scale,radius}=entry;for(const rawPoint of candidates){const fp=parkingFootprint(source.def.possession,scale),boundary=boundaryFor(layout,c),candidates=rawPoint.parking?(gisTrafficAttributes(layout)?.parkingCandidates(rawPoint,fp)||[]):[rawPoint];for(const candidate of candidates){if(!candidate||!insideBoundary(boundary,candidate.x,candidate.z,boundary.enabled?radius:c.playerRadius??.38)||rawPoint.parking&&parkingCorners(candidate,fp).some(p=>!insideBoundary(boundary,p.x,p.z,0)))continue;const g=r.gisTerrain||terrain,ground=g?terrainSupport(g,candidate.x,candidate.z,[-radius,0,-radius],[radius,0,radius]):null;if(g&&ground===null)continue;const q={...candidate,y:g?Math.max(candidate.y,ground+.02):candidate.y};if(rows.some(a=>{const def=effectiveItemDefinition(layout,a,c);if(def?.kind!=='constraint')return false;const other={x:a.position[0],y:a.position[1],z:a.position[2],angle:a.rotation[1]*Math.PI/180,roadId:a.routeSpawn,lane:a.trafficLane,spawnPointId:a.spawnPointId,s:a.spawnStation,height:def.possession.height*a.scale[1]},g=parkingFootprint(def.possession,a.scale);return parkingConflict({...q,height:source.def.possession.height*scale[1]},fp,other,g,a.routeSpawn===r.id?Math.max(gap,plan.spawn.spacing||0):0)}))continue;p=q;chosen=entry;break}if(chosen)break}if(chosen)break}if(!p)continue;const {template:source,scale}=chosen;let key='rv_'+r.id.slice(0,35)+'_'+total,salt=0;while(used.has(key))key='rv_'+r.id.slice(0,28)+'_'+total+'_'+(++salt);used.add(key);const rotation=source.row?.rotation||[0,0,0],row={...source.row,id:key,type:'item',name:source.def.name+' · '+r.name,defId:source.def.id,position:[p.x,p.y,p.z],rotation:[rotation[0],p.angle*180/Math.PI,rotation[2]],scale:[...scale],routeSpawn:r.id,trafficLane:p.lane,...(p.parking?{spawnPointId:p.id,spawnStation:p.s}:{})};delete row.itemAttributeGroup;rows.push(row);counts.set(chosen.source,(counts.get(chosen.source)||0)+1);total++;break}}}return rows}

export const streamTemplateKey=(source,scale)=>'stream_template:'+source+':'+JSON.stringify(scale);
export function streamVehicleTemplates(layout,c={}){
 const sources=vehicleSpawnSources(layout,c),byKey=new Map();
 for(const r of trafficRouteRows(layout)){if(!r.traffic?.spawn?.enabled||r.traffic.vehicleEnabled===false)continue;
 for(const entry of vehicleSpawnPool(r.traffic.spawn)){const source=sources.find(s=>s.key===entry.source);if(!source||entry.weight<=0)continue;const scale=entry.sourceScale||source.row?.scale||[1,1,1],key=streamTemplateKey(entry.source,scale),rot=source.row?.rotation||[0,0,0];
 if(!byKey.has(key))byKey.set(key,{...source.row,id:key,type:'item',name:source.def.name,defId:source.def.id,position:[0,0,0],rotation:[rot[0],0,rot[2]],scale:[...scale]})
 }}return [...byKey.values()]
}
