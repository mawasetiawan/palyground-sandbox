import {contactSamples,snapWheel} from './wheel-contact-visual.mjs?v=0.4.00';
import {createBoneWheelRig,scanVehicleBones} from './vehicle-bone-rig.mjs?v=0.3.96';
import * as THREE from 'three';
import {looseParts} from './wheel-topology.mjs?v=0.3.92';
// Read rigid mesh components, preserving material groups and attribute seams.
export function scanWheelParts(root,skipSkinned=false){
 root.updateWorldMatrix(true,true);const inv=root.matrixWorld.clone().invert(),parts=[];let budget=0;
 const visit=(node,path)=>{if(node.isMesh&&!(skipSkinned&&(node.isSkinnedMesh||node.isInstancedMesh||node.morphTargetInfluences?.length))){if(node.isSkinnedMesh||node.isInstancedMesh||node.morphTargetInfluences?.length)throw Error('Wheel editor supports rigid GLB meshes only');const g=node.geometry,pos=g.attributes.position;if(pos){const xyz=Array.from({length:pos.count*3},(_,i)=>pos.getComponent?pos.getComponent(Math.floor(i/3),i%3):[pos.getX(Math.floor(i/3)),pos.getY(Math.floor(i/3)),pos.getZ(Math.floor(i/3))][i%3]),idx=g.index?Array.from({length:g.index.count},(_,i)=>g.index.getX(i)):null,matrix=inv.clone().multiply(node.matrixWorld);budget+=(idx?.length||pos.count)/3;if(budget>150000)throw Error('Wheel scan exceeds 150,000 triangle budget');
 for(const island of looseParts(xyz,idx)){const bounds=new THREE.Box3(),v=new THREE.Vector3();for(const t of island.triangles)for(let k=0;k<3;k++){v.fromBufferAttribute(pos,idx?idx[t*3+k]:t*3+k).applyMatrix4(matrix);bounds.expandByPoint(v)}
 parts.push({id:path+':'+island.hash,node,triangles:island.triangles,matrix,bounds,idx,name:node.name||'Mesh'});if(parts.length>256)throw Error('More than 256 loose parts; simplify proxy GLB first')}
 }}node.children.forEach((child,i)=>visit(child,path+'.'+i))};visit(root,'0');return parts
}
function componentGeometry(part){
 const src=part.node.geometry,g=new THREE.BufferGeometry(),tris=part.triangles,idx=part.idx,groups=src.groups||[];
 for(const [name,attr] of Object.entries(src.attributes)){const array=new (attr.array||attr.data.array).constructor(tris.length*3*attr.itemSize);let offset=0;for(const t of tris)for(let k=0;k<3;k++){const i=idx?idx[t*3+k]:t*3+k;for(let j=0;j<attr.itemSize;j++)array[offset++]=(attr.array||attr.data.array)[attr.isInterleavedBufferAttribute?i*attr.data.stride+attr.offset+j:i*attr.itemSize+j]}g.setAttribute(name,new THREE.BufferAttribute(array,attr.itemSize,attr.normalized))}
 let last=-1,start=0;for(let i=0;i<tris.length;i++){const m=groups.find(x=>tris[i]*3>=x.start&&tris[i]*3<x.start+x.count)?.materialIndex||0;if(m!==last){if(last>=0)g.addGroup(start*3,(i-start)*3,last);last=m;start=i}}if(last>=0)g.addGroup(start*3,(tris.length-start)*3,last);
 g.applyMatrix4(part.matrix);g.computeBoundingBox();g.computeBoundingSphere();return g
}
export function createWheelRig(root,assignments={},preview=false,boneConfig){const scan=scanVehicleBones(root);if(scan.skins.length&&scan.parts.length){const bones=createBoneWheelRig(root,boneConfig,preview);if(preview||!Object.keys(assignments).length)return bones;try{const known=new Set(scanWheelParts(root,true).map(p=>p.id)),valid=Object.fromEntries(Object.entries(assignments).filter(([id])=>known.has(id)));if(!Object.keys(valid).length)return bones;const rigid=createRigidWheelRig(root,valid,false,true);return {...bones,update(angle,roll,sign){bones.update(angle,roll,sign);rigid.update(angle,roll,sign)},snap(surface){bones.snap(surface);rigid.snap(surface)},dispose(){rigid.dispose();bones.dispose()}}}catch{return bones}}return createRigidWheelRig(root,assignments,preview)}
function createRigidWheelRig(root,assignments={},preview=false,skipSkinned=false){
 const parts=scanWheelParts(root,skipSkinned),known=new Set(parts.map(p=>p.id));if(!preview&&Object.keys(assignments).some(id=>!known.has(id)))throw Error('Wheel mapping is stale; rescan the GLB');
 const rig=new THREE.Group(),meshes=new Map(),wheels=new Map(),original=new Map(),geometries=[],materials=[];root.add(rig);
 const selectedNodes=new Set(parts.filter(p=>preview||assignments[p.id]).map(p=>p.node));
 for(const part of parts){if(!selectedNodes.has(part.node))continue;if(!original.has(part.node))original.set(part.node,part.node.geometry)
 const g=componentGeometry(part);geometries.push(g);let mat=part.node.material;if(preview){mat=(Array.isArray(mat)?mat:[mat]).map(m=>{const a=m.clone();materials.push(a);return a});if(!Array.isArray(part.node.material))mat=mat[0]}
 const mesh=new THREE.Mesh(g,mat);mesh.castShadow=mesh.receiveShadow=true;mesh.userData.partId=part.id;meshes.set(part.id,mesh);rig.add(mesh)
 }
 for(const [node] of original){const empty=new THREE.BufferGeometry();empty.setAttribute('position',new THREE.Float32BufferAttribute([],3));node.geometry=empty;geometries.push(empty)}
 if(!preview)for(const role of ['FL','FR','RL','RR']){const chosen=parts.filter(p=>assignments[p.id]===role),bounds=new THREE.Box3();for(const part of chosen)bounds.union(part.bounds);if(!chosen.length)continue;const pivot=bounds.getCenter(new THREE.Vector3()),steer=new THREE.Group(),roll=new THREE.Group();steer.position.copy(pivot);rig.add(steer);steer.add(roll);for(const part of chosen){const mesh=meshes.get(part.id);mesh.position.copy(pivot).multiplyScalar(-1);roll.add(mesh)}const samples=[];for(const part of chosen){const attr=meshes.get(part.id).geometry.attributes.position;for(let i=0;i<attr.count;i++)samples.push([attr.getX(i)-pivot.x,attr.getY(i)-pivot.y,attr.getZ(i)-pivot.z])}wheels.set(role,{steer,roll,pivot,samples:contactSamples(samples)})}
 return {parts,meshes,wheels,update(angle,roll,sign=1){for(const [role,w] of wheels){w.steer.position.copy(w.pivot);w.steer.rotation.y=role.startsWith('F')?angle:0;w.roll.rotation.x=roll*sign}},snap(surface){for(const w of wheels.values()){const before=w.roll.position.clone();snapWheel(w.roll,w.samples,surface);const shift=w.roll.position.clone().sub(before);w.roll.position.copy(before);w.steer.position.add(shift.applyQuaternion(w.steer.quaternion));w.steer.updateWorldMatrix(false,true)}},dispose(){rig.removeFromParent();for(const [node,geometry] of original)node.geometry=geometry;for(const g of geometries)g.dispose();for(const m of materials)m.dispose()}}
}
