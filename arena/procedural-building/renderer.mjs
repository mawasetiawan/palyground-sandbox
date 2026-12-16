// Three.js adapter; 4 logical layers, merged into one Solid and one Glass draw mesh per building.
import * as THREE from 'three';
import {ATLAS_SRC,LAYERS} from './library.mjs';
import {generateBuilding} from './generator.mjs';
import {buildingIndex,selectBuildingLOD,buildingAttributes} from './world.mjs';
import {foundationExtras,terrainApronTriangles} from './physics.mjs';
export function createProceduralBuildingWorld(parent,prepare,{onError=()=>{}}={}){
 const group=new THREE.Group();group.name='Procedural GIS buildings';parent.add(group);
 const texture=new THREE.TextureLoader().load(ATLAS_SRC);texture.colorSpace=THREE.SRGBColorSpace;texture.wrapS=texture.wrapT=THREE.ClampToEdgeWrapping;texture.anisotropy=2;texture.minFilter=THREE.LinearMipmapLinearFilter;
 const solid=new THREE.MeshStandardMaterial({map:texture,roughness:.9,metalness:0,vertexColors:true,side:THREE.DoubleSide}),glass=new THREE.MeshStandardMaterial({map:texture,roughness:.22,metalness:0,transparent:true,opacity:.46,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true,vertexColors:true});
 const apronMaterial=new THREE.MeshStandardMaterial({color:0x788b63,roughness:1,side:THREE.DoubleSide});let terrain=null,index=null,live=new Map(),wanted=[],nextScan=0,nextBuild=0,visible=true,hiddenIds=new Set(),disposed=false;const failed=new Set();
 function drop(id){const e=live.get(id);if(!e)return;e.root.traverse(o=>{if(o.isMesh)o.geometry.dispose()});e.root.removeFromParent();live.delete(id)}
 function clear(){for(const id of [...live.keys()])drop(id);wanted=[];failed.clear();nextScan=nextBuild=0}
 function sync(g){if(terrain===g)return;clear();terrain=g;index=buildingIndex(g)}
 function makeGeometry(pos,uv,col){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.computeVertexNormals();g.computeBoundingSphere();return g}
 function make(id,lod){const plan=index.plan(id);if(!plan)return false;let model;const effective=plan.huge?2:lod;try{model=generateBuilding(plan,effective)}catch(e){if(effective===2)throw e;model=generateBuilding(plan,2);if(!failed.has(id)){failed.add(id);onError('Procedural building '+id+': detailed shape fallback ('+e.message+')')}}
 const bins=[{p:[],uv:[],c:[]},{p:[],uv:[],c:[]}],root=new THREE.Group();root.name=plan.id;root.position.fromArray(plan.origin);root.userData.areaId=plan.lotId;root.userData.buildingId=id;root.userData.building=buildingAttributes(terrain,id);root.userData.layers=LAYERS.map((name,i)=>({name,triangles:model.counts[i],modules:[...new Set(model.elements[i])]}));
 for(const a of model.mesh){for(let i=0;i<a.length;i+=7){const b=bins[a[i+6]===1?1:0],shade=Math.min(1,a[i+5]);b.p.push(a[i],a[i+1],a[i+2]);b.uv.push(a[i+3],1-a[i+4]);b.c.push(shade,shade,shade)}}
 // Level foundation skirt and entry ramp; same triangles used for host collision.
 for(const t of foundationExtras(plan,terrain)){for(const q of t){bins[0].p.push(q[0]-plan.origin[0],q[1]-plan.origin[1],q[2]-plan.origin[2]);bins[0].uv.push(2.5/8,1-(.5/8));bins[0].c.push(.85,.85,.85)}}
 for(let i=0;i<2;i++){const b=bins[i];if(!b.p.length)continue;const m=new THREE.Mesh(makeGeometry(b.p,b.uv,b.c),i?glass:solid);m.userData.areaId=plan.lotId;m.userData.buildingId=id;root.add(m);prepare?.(m,{cast:i===0&&lod===0})}
 const apron=terrainApronTriangles(plan,terrain);if(apron.length){const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(apron.flatMap(t=>t.flatMap(q=>q.map((v,i)=>v-plan.origin[i]))),3));geo.computeVertexNormals();const m=new THREE.Mesh(geo,apronMaterial);m.userData.areaId=plan.lotId;root.add(m);prepare?.(m,{cast:false})}drop(id);group.add(root);live.set(id,{root,lod,actual:model.lod,lastSeen:performance.now()});root.visible=visible&&!hiddenIds.has(plan.lotId);return true
 }
 let lastLODKey='';function update(camera,{player=null,editor=false,chunkQuality=null,lodKey=''}={}){if(disposed||!index||!camera)return;const now=performance.now(),p=(!editor&&player)||camera.position;if(!p||!Number.isFinite(p.x+p.z))return;const s=index.settings;if(lastLODKey!==lodKey){lastLODKey=lodKey;nextScan=0}
 if(now>=nextScan){nextScan=now+220;const list=index.near(p.x,p.z,s.far+10),selected=[];let high=0,medium=0;for(const row of list){const bounds=index.plan(row.id)?.bounds,quality=chunkQuality&&bounds?chunkQuality((bounds[0]+bounds[2])/2,(bounds[1]+bounds[3])/2):1;if(!quality)continue;let lod=Math.max(quality===4?2:quality===2?1:0,selectBuildingLOD(row.d,live.get(row.id)?.lod,s));if(lod>=3)continue;if(lod===0&&high++>=12)lod=1;if(lod===1&&medium++>=32)lod=2;if(selected.length>=224)break;selected.push({...row,lod})}wanted=selected;const ids=new Set(wanted.map(r=>r.id));for(const [id,e] of live){if(ids.has(id)){e.lastSeen=now;e.root.visible=visible&&!hiddenIds.has(e.root.userData.areaId)}else{e.root.visible=false;if(now-e.lastSeen>1000||live.size>250)drop(id)}}}
 if(now<nextBuild)return;const missing=wanted.find(r=>!live.has(r.id)&&!failed.has(r.id)),upgrade=wanted.find(r=>live.has(r.id)&&live.get(r.id).lod!==r.lod&&!failed.has(r.id));const row=missing&&missing.d<15?missing:upgrade&&upgrade.d<index.settings.near?upgrade:missing||upgrade;if(!row)return;const target=live.has(row.id)?row.lod:Math.max(1,row.lod);nextBuild=now+(target===0?95:target===1?50:24);
 try{make(row.id,target)}catch(e){failed.add(row.id);onError('Procedural building '+row.id+': '+e.message)}
 }
 function setVisibility(v,hidden=new Set()){visible=v;hiddenIds=hidden;group.visible=v;for(const e of live.values())if(e.root.visible||v)e.root.visible=v&&!hidden.has(e.root.userData.areaId)&&wanted.some(r=>r.id===e.root.userData.buildingId)}
 return {group,sync,update,setVisibility,get live(){return live},dispose(){disposed=true;clear();texture.dispose();solid.dispose();glass.dispose();apronMaterial.dispose();group.removeFromParent()}}
}
