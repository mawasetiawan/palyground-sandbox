import * as THREE from 'three';
import {entryGuideState,ENTRY_GUIDE_LIMIT} from './entry-guide-policy.mjs?v=0.4.55';
// One reusable line, no navmesh query and no additional renderer.
export function createEntryGuide(scene){
 const geometry=new THREE.BufferGeometry(),positions=new Float32Array((ENTRY_GUIDE_LIMIT+1)*3);geometry.setAttribute('position',new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage));geometry.setDrawRange(0,0);
 const material=new THREE.LineBasicMaterial({color:0xf3cc65,transparent:true,opacity:.92,depthTest:false,depthWrite:false}),line=new THREE.Line(geometry,material);line.frustumCulled=false;line.renderOrder=30;line.visible=false;scene.add(line);
 const colors=[0xf3cc65,0x5cf19a,0xff5260];
 function update(p,root,now,active){const g=active&&entryGuideState(p,now);if(!g||!root){line.visible=false;return}positions[0]=root.x;positions[1]=(root.y||0)+.12;positions[2]=root.z;for(let i=2;i<g.length;i+=3){positions[i+1]=g[i];positions[i+2]=g[i+1]+.12;positions[i+3]=g[i+2]}geometry.setDrawRange(0,1+(g.length-2)/3);geometry.attributes.position.needsUpdate=true;material.color.setHex(colors[g[0]]);line.visible=true}
 return {update,dispose(){line.removeFromParent();geometry.dispose();material.dispose()}}
}
