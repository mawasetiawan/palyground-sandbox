import {createBiomeLayer} from './procedural-biome/renderer.mjs';
import {districtDataset,districtActorSignature,districtSettings} from './procedural-building/district.mjs';
import {prepareBuildingTerrain,buildingIndex,protectedBuildingSignature} from './procedural-building/world.mjs';
import {createProceduralBuildingWorld} from './procedural-building/renderer.mjs';
import {createGrassLayer,createGrassSurface,setGrassSurface} from './gis-grass-material.mjs?v=0.4.63';
import {preparedGISRoads} from './gis-traffic-attributes.mjs?v=0.4.63-r2';
import {routeSamples} from './world-config.mjs?v=0.4.63-r2';
import {zebraTriangles} from './gis-traffic-attributes.mjs?v=0.4.62';
import {applyBuildingFoundations,foundationSignature} from './building-foundation.mjs?v=0.4.61';
import {gisSettings,gradedTerrain,prepareGISSurface} from './gis-surface-policy.mjs?v=0.4.20';
import * as THREE from 'three';
import {chunkPlan,terrainStep} from './world-gis-dataset.mjs?v=0.4.17';
import {loadGIS} from './world-gis-store.mjs?v=0.4.17';
import {terrainTriangles,heightAt} from './world-gis.mjs?v=0.4.17';
import {createRoadVisuals} from './road-visuals.mjs?v=0.4.17';
import {createAreaVisuals} from './area-visuals.mjs?v=0.3.66';
// Immutable raw dataset is loaded once. Only visible, nearby chunks acquire meshes.
export function createGISStream(parent,prepare,{onError=()=>{},editor=false}={}){
 const group=new THREE.Group();group.name='GIS streamed landscape';parent.add(group);const buildings=createProceduralBuildingWorld(group,prepare,{onError});
 const material=createGrassSurface(),grassLayer=createGrassLayer(group),biomeLayer=createBiomeLayer(group,{onError:message=>onError(message)});let grassKey='';
 const frustum=new THREE.Frustum(),matrix=new THREE.Matrix4(),live=new Map();
 let key='',layout=null,dataset=null,sourceDataset=null,runtimeDataset=null,plan=[],nodes=[],generation=0,loading=false,error='',disposed=false,firstReady=false;
 function drop(id){const e=live.get(id);if(!e)return;e.roads?.dispose();e.areas?.dispose();e.mesh.geometry.dispose();e.zebra?.geometry.dispose();e.zebra?.material.dispose();e.root.removeFromParent();live.delete(id)}
 function clear(){buildings.sync(null);grassLayer.clear();biomeLayer.clear();grassKey='';generation++;for(const id of [...live.keys()])drop(id);dataset=null;sourceDataset=null;runtimeDataset=null;plan=[];nodes=[];loading=false;firstReady=false;error=''}
 function fail(message){error=String(message);onError(error)}
 function syncGrass(){if(!dataset||!layout)return;const options=gisSettings(layout.gisSettings),actors=layout.actors||[],authored=actors.filter(a=>a.type==='route'&&a.road?.enabled).map(a=>({...a,points:routeSamples(a,true),closed:false})),signature=JSON.stringify([foundationSignature(actors),authored.map(r=>[r.id,r.road.width,r.points]),actors.filter(a=>a.type==='building').map(a=>[a.id,a.position,a.rotation,a.scale,a.entity]),layout.junctionOverrides]);const fullKey=JSON.stringify([signature,options.grass,options.biome,options.biome.enabled?districtActorSignature(layout):null]);if(fullKey===grassKey)return;grassKey=fullKey;const prepared=options.roads?preparedGISRoads(runtimeDataset,options):null;setGrassSurface(material,options.terrainColor,options.grass.enabled);grassLayer.sync(dataset.gis,options.grass,{roads:[...(prepared?.rows||[]),...authored],buildings:dataset.gis.buildings,actors,junctions:prepared?.nodes||[],overrides:layout.junctionOverrides||{},signature});biomeLayer.sync(dataset.gis,options.biome,{roads:[...(prepared?.rows||[]),...authored],buildings:dataset.gis.buildings,actors,signature:fullKey})}
 function sync(doc,force=false){const {grass,biome,...geometrySettings}=gisSettings(doc?.gisSettings);const next=JSON.stringify([doc?.gisRef||null,doc?.areaConfig||null,doc?.smartMaterials||null,geometrySettings,doc?.junctionOverrides||null,foundationSignature(doc?.actors),protectedBuildingSignature(doc),districtActorSignature(doc)]);if(!force&&next===key){layout=doc;syncGrass();return;}key=next;const oldNodes=layout?.gisRef?.hash===doc?.gisRef?.hash?nodes:[];clear();nodes=oldNodes;layout=doc;if(!doc?.gisRef||disposed)return;const gen=generation;loading=true;
 loadGIS(doc.gisRef,{retry:force}).then(d=>{if(disposed||gen!==generation)return;const options=gisSettings(doc.gisSettings);sourceDataset=d;runtimeDataset=districtDataset(d,options,doc);dataset={...runtimeDataset,gis:prepareGISSurface(runtimeDataset.gis,doc,runtimeDataset.roads)};buildings.sync(dataset.gis);setGrassSurface(material,options.terrainColor,options.grass.enabled);const max=dataset.gis.heights.reduce((m,y)=>Math.max(m,y),0)/10,min=dataset.gis.heights.reduce((m,y)=>Math.min(m,y),0)/10;const chunks=chunkPlan(runtimeDataset,options,doc.junctionOverrides,true);nodes=chunks.junctions||[];plan=chunks.map(c=>({...c,box:new THREE.Box3(new THREE.Vector3(c.bounds[0]-8,min-1,c.bounds[1]-8),new THREE.Vector3(c.bounds[2]+8,max+12,c.bounds[3]+8))}));syncGrass();loading=false}).catch(e=>{if(!disposed&&gen===generation){loading=false;fail(e.message)}})
 }
 function geometry(c,step){const geo=new THREE.BufferGeometry(),g=dataset.gis;if(step===1){const n=c.cells+1,p=new Float32Array(n*n*3),idx=new Uint16Array(c.cells*c.cells*6),spacing=g.size/(g.n-1);let k=0;for(let z=0;z<n;z++)for(let x=0;x<n;x++){p[k++]=(c.x+x)*spacing-g.size/2;p[k++]=g.heights[(c.z+z)*g.n+c.x+x]/10;p[k++]=(c.z+z)*spacing-g.size/2}k=0;for(let z=0;z<c.cells;z++)for(let x=0;x<c.cells;x++){const a=z*n+x,b=a+1,c=a+n,d=c+1;idx[k++]=a;idx[k++]=c;idx[k++]=b;idx[k++]=b;idx[k++]=c;idx[k++]=d}geo.setAttribute('position',new THREE.BufferAttribute(p,3));geo.setIndex(new THREE.BufferAttribute(idx,1))}else{const p=terrainTriangles(g,c.x,c.z,c.cells,step).flat(2);geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3))}geo.computeVertexNormals();geo.computeBoundingSphere();return geo}
 function build(c,step){const root=new THREE.Group();root.name='GIS chunk '+c.id;const mesh=new THREE.Mesh(geometry(c,step),material);mesh.userData.gisTerrain=true;root.add(mesh);group.add(root);prepare?.(mesh,{cast:false});const e={root,mesh,step,roads:null,areas:null,lastSeen:performance.now(),detail:false};if(layout.gisSettings?.roads!==false&&c.crosswalks?.length){const options=gisSettings(layout.gisSettings),pos=c.crosswalks.flatMap(zebraTriangles).flatMap(([x,y,z])=>[x,heightAt(dataset.gis,x,z)+options.areaLift+options.roadGap+.018,z]);const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geometry.computeVertexNormals();e.zebra=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color:0xf0eee6,roughness:.9,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,side:THREE.DoubleSide}));root.add(e.zebra);prepare?.(e.zebra,{cast:false})}live.set(c.id,e);return e}
 function detail(c,e,enable){
 if(enable===e.detail)return;
 if(!enable){e.roads?.dispose();e.areas?.dispose();e.roads=e.areas=null;e.detail=false;return}
 const options=gisSettings(layout.gisSettings),cfg={actors:options.roads?c.roads:[],gis:{...dataset.gis,buildings:options.areas?c.buildings:[]},gisSettings:options,junctionOverrides:layout.junctionOverrides,junctionNodes:c.junctions||[],crosswalkClips:c.crosswalkClips||[],roadClipBounds:[c.minX,c.minZ,c.maxX,c.maxZ],areaConfig:layout.areaConfig,smartMaterials:layout.smartMaterials};
 e.roads=createRoadVisuals(e.root,prepare,{lazyGIS:true,onError:fail});e.roads.sync(cfg);
 e.areas=createAreaVisuals(e.root,prepare,{editor,lazyGIS:true,onError:fail});e.areas.sync(cfg,dataset.gis.size);e.detail=true
 }
 function updateCamera(camera,{editor=false,player=null}={}){
 if(!dataset||disposed)return;grassLayer.updateCamera(camera);camera.updateMatrixWorld();frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
 const options=gisSettings(layout.gisSettings),detailRange=editor?Math.max(450,options.detailDistance):options.detailDistance,now=performance.now(),range=editor?Math.max(400,camera.position.length()+dataset.gis.size):Math.max(200,detailRange+40,(buildingIndex(dataset.gis)?.settings.far||0)+12);
 const visible=plan.map(c=>({c,d:Math.min(c.box.distanceToPoint(camera.position),player&&!editor?c.box.distanceToPoint(player):Infinity),near:!!player&&!editor&&c.box.distanceToPoint(player)<detailRange})).filter(({c,d,near})=>d<=range&&(near||frustum.intersectsBox(c.box))).sort((a,b)=>a.d-b.d);
 const wanted=new Set(visible.map(v=>v.c.id));for(const [id,e] of live){e.root.visible=wanted.has(id);if(!e.root.visible&&now-e.lastSeen>1500)drop(id)}
 let builds=0,detailBuilds=0,changes=0,areaBudget=12;
 for(const {c,d} of visible){let e=live.get(c.id);const step=d<detailRange?1:terrainStep(d,e?.step||1);if(!e){if(builds>=1)continue;e=build(c,step);builds++}e.lastSeen=now;e.root.visible=true;
 if(step!==e.step&&changes<2){const next=geometry(c,step);e.mesh.geometry.dispose();e.mesh.geometry=next;e.step=step;changes++}
 const show=d<detailRange&&e.step===1;if(!show&&e.detail)detail(c,e,false);else if(show&&!e.detail&&detailBuilds<1){detail(c,e,true);detailBuilds++}e.roads?.updateCamera(camera);if(e.areas&&areaBudget>0)areaBudget-=e.areas.updateCamera(camera,areaBudget);
 }
 const div=Math.round(Math.sqrt(plan.length)),side=dataset.gis.size/div,half=dataset.gis.size/2,chunkQuality=(x,z)=>{const ix=Math.max(0,Math.min(div-1,Math.floor((x+half)/side))),iz=Math.max(0,Math.min(div-1,Math.floor((z+half)/side))),e=live.get(ix+'_'+iz);return !e?.root.visible?0:e.step};const lodKey=[...live].filter(([,e])=>e.root.visible).map(([id,e])=>id+':'+e.step).sort().join('|');buildings.update(camera,{editor,player,chunkQuality,lodKey});biomeLayer.updateCamera(camera,editor?null:player,chunkQuality,lodKey);
 if(visible.every(({c})=>live.has(c.id))&&visible.filter(({d})=>d<detailRange).every(({c})=>live.get(c.id)?.detail))firstReady=true
 }
 function status(){if(!layout?.gisRef)return {total:0,ready:0,errors:[]};return {total:1,ready:!loading&&!error&&firstReady?1:0,errors:error?[error]:[]}}
 function rows(){return new Map([...live.values()].flatMap(e=>e.areas?[...e.areas.rows]:[]))}
 function select(ids){for(const e of live.values())e.areas?.select(ids)}
 function setVisibility({floor=true,road=true,area=true,hiddenIds=new Set()}={}){grassLayer.group.visible=floor;biomeLayer.group.visible=floor;buildings.setVisibility(area,hiddenIds);for(const e of live.values()){e.mesh.visible=floor;if(e.roads)e.roads.group.visible=road;if(e.areas){e.areas.group.visible=area;for(const [id,row] of e.areas.rows)row.root.visible=!hiddenIds.has(id)}}}
 return {group,sync,updateCamera,status,select,setVisibility,get areaRows(){return rows()},get data(){return sourceDataset},get district(){return runtimeDataset?.proceduralDistrict||null},get junctions(){return nodes},height(x,z){return dataset?heightAt(dataset.gis,x,z):null},dispose(){disposed=true;clear();buildings.dispose();grassLayer.dispose();biomeLayer.dispose();material.dispose();group.removeFromParent()}}
}
