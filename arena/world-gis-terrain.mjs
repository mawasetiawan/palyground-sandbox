import {createGrassLayer,createGrassSurface,setGrassSurface} from './gis-grass-material.mjs?v=0.4.63';
import {routeSamples} from './world-config.mjs?v=0.4.63-r2';
import {gisSettings} from './gis-surface-policy.mjs?v=0.4.20';
import * as THREE from 'three';
import {terrainTriangles} from './world-gis.mjs?v=0.4.16';
export function createGISTerrain(parent,prepare){
 const group=new THREE.Group();group.name='GIS Landscape';parent.add(group);let key='',material=null;const grassLayer=createGrassLayer(group);
 function clear(){grassLayer.clear();for(const child of [...group.children])if(child!==grassLayer.group){child.traverse(o=>o.geometry?.dispose());group.remove(child)}material?.dispose();material=null}
 function sync(g,options,force=false,layout=null){const {grass,...geometrySettings}=gisSettings(options),next=JSON.stringify(g?[g.size,g.heights,geometrySettings]:null),actors=layout?.actors||[],authored=actors.filter(a=>a.type==='route'&&a.road?.enabled).map(a=>({...a,points:routeSamples(a,true),closed:false})),signature=JSON.stringify([authored.map(a=>[a.id,a.road.width,a.points]),actors.filter(a=>a.type==='building').map(a=>[a.id,a.position,a.rotation,a.scale,a.entity])]);if(!force&&next===key){if(g&&material){setGrassSurface(material,geometrySettings.terrainColor,grass.enabled);grassLayer.sync(g,grass,{roads:authored,buildings:g.buildings,actors,signature})}return}key=next;clear();if(!g)return;material=createGrassSurface(geometrySettings.terrainColor,grass.enabled);grassLayer.sync(g,grass,{roads:authored,buildings:g.buildings,actors,signature});const cells=4,spacing=g.size/(g.n-1);
 for(let z=0;z<g.n-1;z+=cells)for(let x=0;x<g.n-1;x+=cells){const lod=new THREE.LOD(),cx=(x+cells/2)*spacing-g.size/2,cz=(z+cells/2)*spacing-g.size/2;lod.position.set(cx,0,cz);for(const [step,d] of [[1,0]]){const pos=terrainTriangles(g,x,z,cells,step).flatMap(t=>t.flatMap(p=>[p[0]-cx,p[1],p[2]-cz])),geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.computeVertexNormals();geo.computeBoundingSphere();const mesh=new THREE.Mesh(geo,material);prepare?.(mesh,{cast:false});lod.addLevel(mesh,d,.12)}group.add(lod)}
 }
 return {group,sync,updateCamera(camera){if(group.visible)grassLayer.updateCamera(camera)},dispose(){clear();grassLayer.dispose();group.removeFromParent()}}
}
