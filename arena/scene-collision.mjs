import {districtDataset} from './procedural-building/district.mjs';
import {prepareBuildingTerrain} from './procedural-building/world.mjs';
import {createBuildingCollider} from './procedural-building/physics.mjs';
import {preparedGISRoads} from './gis-traffic-attributes.mjs?v=0.4.62';
import {applyBuildingFoundations} from './building-foundation.mjs?v=0.4.61';
import {vehicleTerrainFloor} from './vehicle-terrain-pose.mjs?v=0.4.22';
import {scaledVehiclePossession} from './possession-config.mjs?v=0.3.92';
import {bindGISTerrain,terrainSupport,gradedTerrain,gisSettings} from './gis-surface-policy.mjs?v=0.4.20';
import {loadGIS} from './world-gis-store.mjs?v=0.4.17';
import {terrainTriangles,heightAt} from './world-gis.mjs?v=0.4.16';
import {refreshLibrary,repositoryInventoryRevision} from './asset-library.mjs?v=0.3.55';
import {clone as cloneRig} from 'three/addons/utils/SkeletonUtils.js';
import {exactShape,exactWire,MAX_EXACT_ACTOR_TRIANGLES} from './constraint-exact-collision.mjs?v=0.3.93';
import {bindConstraintCollisions,constraintProxy} from './constraint-physics.mjs?v=0.3.93';
import {proxyWire} from './item-collision.mjs?v=0.3.48';
import {fitItemCollision,fallbackItemPoints,bindItemCollisions,rotateItemCollision} from './item-collision.mjs?v=0.3.48';
import {bindWorldCollider} from './mesh-collision.mjs?v=0.3.20';
// Read the rendered GLB geometry with its full node and actor transforms.
// Static only: never pretend a skeletal/morph/animated collision mesh updates at runtime.
import * as THREE from 'three';
import {loadGLB} from './avatar.mjs?v=0.3.56';
import {actorTransform} from './item-attachment.mjs?v=0.3.19';
import {normalizeWorldLayout,effectiveItemDefinition,runtimeItemActors,itemActor,itemDefinition,streamVehicleTemplates} from './world-config.mjs?v=0.3.56';
import {createMeshCollider,createTerrainCollider,MAX_ASSET_TRIANGLES,MAX_WORLD_TRIANGLES,capsuleOverlap} from './mesh-collision.mjs?v=0.3.20';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
const loader=new GLTFLoader();
export function sceneTriangles(root,actor=null,limit=MAX_ASSET_TRIANGLES,allowRestSkin=false){
 root.updateWorldMatrix(true,true);root.updateMatrixWorld(true);const transform=new THREE.Group();if(actor)actorTransform(transform,actor);
 const matrix=new THREE.Matrix4(),v=new THREE.Vector3(),instance=new THREE.Matrix4(),triangles=[];
 root.traverse(o=>{
  if(!o.isMesh)return;
  for(let n=o;n;n=n.parent)if(!n.visible)return;
  if((o.isSkinnedMesh||o.morphTargetInfluences?.length)&&!allowRestSkin)throw Error('Mesh collision requires static geometry (no skin/morph). Use Collision Off for animated objects.');if(allowRestSkin&&o.isSkinnedMesh)o.skeleton.update();
  const g=o.geometry,p=g?.attributes?.position;if(!p)return;const index=g.index,count=index?.count??p.count;
  const drawStart=Math.max(0,g.drawRange.start||0),end=Math.min(count,drawStart+(g.drawRange.count??Infinity));
  const instances=o.isInstancedMesh?o.count:1;
  for(let i=0;i<instances;i++){
   matrix.copy(transform.matrix).multiply(o.matrixWorld);if(o.isInstancedMesh){o.getMatrixAt(i,instance);matrix.multiply(instance)}
   for(let j=drawStart;j+2<end;j+=3){
    if(triangles.length>=limit)throw Error('Collision triangle budget exceeded ('+limit+'). No decimation. Use lower-poly GLB or Collision Off.');
    const t=[];for(let k=0;k<3;k++){const ix=index?index.getX(j+k):j+k;if(allowRestSkin)o.getVertexPosition(ix,v);else v.fromBufferAttribute(p,ix);v.applyMatrix4(matrix);t.push(v.toArray())}triangles.push(t);
   }
  }
 });return triangles
}
export async function validateWorldGLB(file,staticMesh=true){
 if(!file||file.size>10*1024*1024||!file.name.toLowerCase().endsWith('.glb'))throw Error('GLB maksimal 10 MB.');
 const bytes=await file.arrayBuffer(),v=new DataView(bytes);if(bytes.byteLength<20||v.getUint32(0,true)!==0x46546c67||v.getUint32(4,true)!==2||v.getUint32(8,true)!==bytes.byteLength||v.getUint32(16,true)!==0x4e4f534a||20+v.getUint32(12,true)>bytes.byteLength)throw Error('Invalid GLB v2');
 const doc=JSON.parse(new TextDecoder().decode(bytes.slice(20,20+v.getUint32(12,true))));if([...(doc.buffers||[]),...(doc.images||[])].some(x=>x.uri&&!x.uri.startsWith('data:')))throw Error('Embed all textures and buffers in GLB.');
 const g=await loader.parseAsync(bytes,'');let meshes=0;g.scene.traverse(o=>{if(o.isMesh)meshes++});if(!meshes)throw Error('No mesh found.');
 if(staticMesh&&g.animations.length)throw Error('Static mesh collider requires an unanimated scene GLB. Upload animated object as Item.');
 if(staticMesh&&!sceneTriangles(g.scene).length)throw Error('No collision triangles.');
 return {meshes,materials:doc.materials?.length||0,textures:doc.textures?.length||0}
}
// Fit static rest geometry in the same authored scale/rotation as the runtime item.
export function fitWorldItem(root,row,d,allowRestSkin=false){
 const transform=new THREE.Group(),rotation=new THREE.Group();actorTransform(transform,{...row,position:[0,0,0],rotation:[0,0,0]});actorTransform(rotation,{...row,position:[0,0,0],scale:[1,1,1]});const matrix=new THREE.Matrix4(),v=new THREE.Vector3(),instance=new THREE.Matrix4(),points=[];
 if(root){root.updateWorldMatrix(true,true);root.updateMatrixWorld(true);const inverse=root.parent?root.parent.matrixWorld.clone().invert():new THREE.Matrix4();
 root.traverse(o=>{if(!o.isMesh)return;for(let n=o;n&&n!==root.parent;n=n.parent)if(!n.visible)return;if((o.isSkinnedMesh||o.morphTargetInfluences?.length)&&!allowRestSkin)throw Error('Item collision fit requires rigid rest geometry. Use Legacy Radius for deforming meshes.');if(allowRestSkin&&o.isSkinnedMesh)o.skeleton.update();const p=o.geometry?.attributes?.position;if(!p)return;for(let i=0;i<(o.isInstancedMesh?o.count:1);i++){matrix.copy(transform.matrix).multiply(inverse).multiply(o.matrixWorld);if(o.isInstancedMesh){o.getMatrixAt(i,instance);matrix.multiply(instance)}for(let j=0;j<p.count;j++){if(points.length>=200000)throw Error('Item fit exceeds 200000 vertices');if(allowRestSkin)o.getVertexPosition(j,v);else v.fromBufferAttribute(p,j);points.push(v.applyMatrix4(matrix).toArray())}}});
 if(!points.length)throw Error('No visible item mesh vertices');
 }else for(const p of fallbackItemPoints(d.kind))points.push(v.fromArray(p).applyMatrix4(transform.matrix).toArray());
 return rotateItemCollision(fitItemCollision(d.itemCollision,points),p=>v.fromArray(p).applyMatrix4(rotation.matrix).toArray())
}
export function fitConstraintActor(root,row,d){const type=constraintProxy(d),pc=d.possession;if(type==='legacy')return null;if(type==='exact'){if(!root)throw Error('Exact Mesh requires a GLB');const copy=pc.preset==='vehicle'?cloneRig(root):root.clone(true);copy.updateWorldMatrix(true,true);return exactShape(sceneTriangles(copy,{...row,position:[0,0,0]},MAX_EXACT_ACTOR_TRIANGLES,pc.preset==='vehicle'))}
 let deforming=false;root?.traverse(n=>{if(n.isSkinnedMesh||n.morphTargetInfluences?.length)deforming=true});if(root&&(!deforming||pc.preset==='vehicle'))return fitWorldItem(deforming?cloneRig(root):root,row,{...d,itemCollision:type},pc.preset==='vehicle');
 const r=pc.radius,h=pc.height,points=[],scale=pc.preset==='vehicle'?row.scale||[1,1,1]:[1,1,1];for(const x of [-r,r])for(const y of [0,h])for(const z of [-r,r])points.push([x*scale[0],y*scale[1],z*scale[2]]);const shape=fitItemCollision(type,points),rotation=new THREE.Group(),v=new THREE.Vector3();actorTransform(rotation,{...row,position:[0,0,0],scale:[1,1,1]});return rotateItemCollision(shape,p=>v.fromArray(p).applyMatrix4(rotation.matrix).toArray())}
export function constraintWire(shape){return shape.type==='exact'?exactWire(shape):proxyWire(shape)}
export function bindPreparedCollision(world,prepared){if(prepared){bindWorldCollider(world,prepared.collider,prepared.actors);bindItemCollisions(world,prepared.itemShapes);bindConstraintCollisions(world,prepared.constraintShapes);bindGISTerrain(world,prepared.gis);if(prepared.gis&&world.phase==='loading'){let c={};try{c=JSON.parse(world.mapRules||'{}')}catch{}for(const [id,o] of Object.entries(world.items||{})){if(!o.trafficRoute||o.state!=='ground')continue;const row=itemActor(world,o.actorId),d=itemDefinition(world,o,c).possession;if(!row||d?.preset!=='vehicle')continue;const shape=prepared.constraintShapes?.get(id)?.shape,scaled=scaledVehiclePossession(d,row),y=vehicleTerrainFloor(prepared.gis,o,shape,scaled);if(Number.isFinite(y)){o.y=y+.02;o.vy=0;o.grounded=true}}}}return world}
export async function prepareWorldCollision(cfg){
 await refreshLibrary();const revision=repositoryInventoryRevision();
 const layout=normalizeWorldLayout(cfg.worldLayout,cfg),rows=(layout?.actors||[]).filter(a=>a.type==='scene'&&a.collision==='mesh'||a.type==='building'&&a.visual&&a.entity?.proxy!=='off');
 const sourceDataset=layout?.gisRef?await loadGIS(layout.gisRef):null,dataset=districtDataset(sourceDataset,gisSettings(layout?.gisSettings),layout),gis=prepareBuildingTerrain(applyBuildingFoundations(dataset?preparedGISRoads(dataset,layout.gisSettings).g:layout?.gis,layout?.actors),layout,dataset?.roads||(layout?.actors||[]).filter(a=>a.type==='route'&&a.road?.enabled));if(gis&&gis.size!==cfg.arena)throw Error('GIS dataset size differs from arena.');const itemShapes=new Map(),constraintShapes=new Map(),fitCache=new Map();for(const row of (layout&&(layout.gisRef?.size??layout.gis?.size??0)>=1000?[...layout.actors.filter(a=>a.type==='item'),...streamVehicleTemplates(layout,cfg)]:runtimeItemActors(layout,cfg))){const d=effectiveItemDefinition(layout,row,cfg);if(d?.kind==='constraint'){if(constraintProxy(d)!=='legacy')try{const g=d.visual?await loadGLB(d.visual):null;if(d.visual&&!g)throw Error('GLB unavailable');const shape=fitConstraintActor(g?.scene||null,row,d);constraintShapes.set(row.id,{shape,yaw:row.rotation[1]*Math.PI/180})}catch(e){throw Error('Constraint collision '+row.name+': '+e.message)}continue}if(d?.kind==='interact'||!d?.itemCollision||d.itemCollision==='legacy')continue;try{const key=JSON.stringify([d.visual||d.kind,d.itemCollision,row.scale,row.rotation]);let shape=fitCache.get(key);if(!shape){const g=d.visual?await loadGLB(d.visual):null;if(d.visual&&!g)throw Error('GLB unavailable');shape=fitWorldItem(g?.scene||null,row,d);fitCache.set(key,shape)}itemShapes.set(row.id,shape)}catch(e){throw Error('Item collision '+row.name+': '+e.message)}}
 if(revision!==repositoryInventoryRevision())throw Error('Assets changed during collision preparation; Update Scenario again.');
 if(!rows.length&&!gis)return itemShapes.size||constraintShapes.size?{collider:null,actors:0,itemShapes,constraintShapes}:null;
 const all=[];for(const a of rows){if(!a.visual)throw Error(a.name+': mesh collision needs a GLB.');try{const g=await loadGLB(a.visual);if(!g||g.animations.length)throw Error('Static GLB required');const tri=sceneTriangles(g.scene,a);if(!tri.length)throw Error('No triangles');if(all.length+tri.length>MAX_WORLD_TRIANGLES)throw Error('World triangle budget '+MAX_WORLD_TRIANGLES+' exceeded');for(const t of tri)all.push(t)}catch(e){throw Error('Collision '+a.name+': '+e.message)}}
 if(revision!==repositoryInventoryRevision())throw Error('Assets changed during collision preparation; Update Scenario again.');const authoredObstacles=all.length?createMeshCollider(all):null,obstacles=createBuildingCollider(gis,authoredObstacles,createMeshCollider),collider=gis?createTerrainCollider(gis,obstacles):obstacles;if(!collider.count)throw Error('No valid collision triangles');
 for(const a of layout.actors.filter(a=>a.type==='spawn'||!!a.ai)){const [x,y,z]=a.position;const radius=Math.min(cfg.playerRadius,cfg.playerHeight/2),safeY=gis?Math.max(y,terrainSupport(gis,x,z,[-radius,0,-radius],[radius,0,radius])??0):y;if(capsuleOverlap(collider,{x,y:safeY,z},radius,cfg.playerHeight))throw Error('Spawn '+a.name+' intersects mesh. Move spawn outside collider.')}
 return {collider,actors:rows.length+(gis?1:0),itemShapes,constraintShapes,gis}
}
