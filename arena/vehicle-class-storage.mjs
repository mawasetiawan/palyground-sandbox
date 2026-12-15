// Independent persisted vehicle classes; the legacy solver receives a constraint adapter.
export const isVehicleDefinition=d=>d?.kind==='constraint'&&d.possession?.preset==='vehicle';
export function decodeVehicleClasses(raw){
 if(!raw||raw.vehicleDefinitions===undefined&&!raw.actors?.some(a=>a.type==='vehicle'))return raw;
 if(!Array.isArray(raw.definitions)||!Array.isArray(raw.vehicleDefinitions)||!Array.isArray(raw.actors))return null;
 const ids=new Set(raw.vehicleDefinitions.map(d=>d.id));if(ids.size!==raw.vehicleDefinitions.length||raw.vehicleDefinitions.some(d=>!isVehicleDefinition(d)))return null;
 if(raw.definitions.some(d=>ids.has(d.id)))return null;
 const actors=raw.actors.map(a=>{if(a.type!=='vehicle')return a;const {vehicleClassId,vehicleOverrides,vehicleAttributeGroup,...rest}=a;if(!ids.has(vehicleClassId))throw Error('Vehicle class missing: '+vehicleClassId);return {...rest,type:'item',defId:vehicleClassId,...(vehicleOverrides?{itemOverrides:vehicleOverrides}:{}),...(vehicleAttributeGroup?{itemAttributeGroup:vehicleAttributeGroup}:{})}});
 const {vehicleDefinitions,...rest}=raw;return {...rest,definitions:[...raw.definitions,...vehicleDefinitions],actors}
}
export function encodeVehicleClasses(layout){
 const items=[],vehicles=[],byId=new Map(layout.definitions.map(d=>[d.id,d])),ids=new Set(byId.keys());
 for(const d of layout.definitions)(isVehicleDefinition(d)?vehicles:items).push(d);
 const actors=layout.actors.map(a=>{if(a.type!=='item')return a;const base=byId.get(a.defId);if(!base)return a;const effective={...base,...a.itemOverrides};let classId=a.defId,overrides=a.itemOverrides;
 // Rare legacy overrides changed a mechanic across class boundaries. Materialize a dedicated class, not a broken cross-class reference.
 if(isVehicleDefinition(effective)!==isVehicleDefinition(base)){let n=0;classId=('vc_'+a.id).slice(0,43);while(ids.has(classId))classId=('vc_'+a.id).slice(0,40)+'_'+(++n);ids.add(classId);const d={...effective,id:classId};(isVehicleDefinition(d)?vehicles:items).push(d);overrides=undefined}
 if(!isVehicleDefinition(effective)){return {...a,defId:classId,...(overrides?{itemOverrides:overrides}:{itemOverrides:undefined})}}
 const {defId,itemOverrides,itemAttributeGroup,...rest}=a;return {...rest,type:'vehicle',vehicleClassId:classId,...(overrides?{vehicleOverrides:overrides}:{}),...(itemAttributeGroup?{vehicleAttributeGroup:itemAttributeGroup}:{})}
 });return {...layout,definitions:items,vehicleDefinitions:vehicles,actors}
}
