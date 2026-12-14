import {gisSettings} from './gis-surface-policy.mjs?v=0.4.20';
import * as THREE from 'three';
import {terrainTriangles} from './world-gis.mjs?v=0.4.16';
export function createGISTerrain(parent,prepare){
 const group=new THREE.Group();group.name='GIS Landscape';parent.add(group);let key='',material=null;
 function clear(){group.traverse(o=>o.geometry?.dispose());group.clear();material?.dispose();material=null}
 function sync(g,options,force=false){const next=JSON.stringify(g?[g.size,g.heights,gisSettings(options)]:null);if(!force&&next===key)return;key=next;clear();if(!g)return;material=new THREE.MeshStandardMaterial({color:gisSettings(options).terrainColor,roughness:1});const cells=4,spacing=g.size/(g.n-1);
 for(let z=0;z<g.n-1;z+=cells)for(let x=0;x<g.n-1;x+=cells){const lod=new THREE.LOD(),cx=(x+cells/2)*spacing-g.size/2,cz=(z+cells/2)*spacing-g.size/2;lod.position.set(cx,0,cz);for(const [step,d] of [[1,0]]){const pos=terrainTriangles(g,x,z,cells,step).flatMap(t=>t.flatMap(p=>[p[0]-cx,p[1],p[2]-cz])),geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.computeVertexNormals();geo.computeBoundingSphere();const mesh=new THREE.Mesh(geo,material);prepare?.(mesh,{cast:false});lod.addLevel(mesh,d,.12)}group.add(lod)}
 }
 return {group,sync,dispose(){clear();group.removeFromParent()}}
}
