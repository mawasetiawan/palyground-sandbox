import * as THREE from 'three';
import {indexFor,pointOnAssist,pathPoint} from './drive-assist.mjs?v=0.4.27';
import {layoutTerrain,gisSettings} from './gis-surface-policy.mjs?v=0.4.27';
import {heightAt} from './world-gis.mjs?v=0.4.16';
// Thin world-space ribbons with longitudinal vertex alpha; no bloom or full-screen overlay.
export function createSmartDriveGuides(scene){
 const group=new THREE.Group();group.name='Smart Drive Guides';scene.add(group);let lastKey='',opacity=0;
 const material=new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,toneMapped:false});
 const markerMaterial=new THREE.MeshBasicMaterial({color:0xc7ff21,transparent:true,depthWrite:false,side:THREE.DoubleSide,toneMapped:false});
 const dot=new THREE.Mesh(new THREE.CircleGeometry(.13,20),markerMaterial);dot.rotation.x=-Math.PI/2;group.add(dot);
 const triangleShape=new THREE.Shape();triangleShape.moveTo(-.15,-.1);triangleShape.lineTo(.15,-.1);triangleShape.lineTo(0,.16);triangleShape.closePath();const hole=new THREE.Path();hole.moveTo(-.085,-.065);hole.lineTo(0,.085);hole.lineTo(.085,-.065);hole.closePath();triangleShape.holes.push(hole);
 const triangles=[new THREE.Mesh(new THREE.ShapeGeometry(triangleShape),markerMaterial),new THREE.Mesh(new THREE.ShapeGeometry(triangleShape),markerMaterial)];for(const m of triangles){m.rotation.x=-Math.PI/2;group.add(m)}
 const ribbons=Array.from({length:3},()=>{const m=new THREE.Mesh(new THREE.BufferGeometry(),material);m.renderOrder=15;m.frustumCulled=false;group.add(m);return m});group.visible=false;
 function ribbon(mesh,pts,selected,blocked,ground){
  const positions=[],colors=[],near=new THREE.Color(selected?0xd8ff1b:blocked?0xff5128:0xe4661f),far=new THREE.Color(selected?0x38b81f:0xa83220);
  const vertex=(p,side,i)=>{const a=pts[Math.max(0,i-1)],b=pts[Math.min(pts.length-1,i+1)],dx=b.x-a.x,dz=b.z-a.z,len=Math.max(.001,Math.hypot(dx,dz)),x=p.x+dz/len*.045*side,z=p.z-dx/len*.045*side,t=i/Math.max(1,pts.length-1),c=near.clone().lerp(far,t),y=ground(x,z,p.y);positions.push(x,y,z);colors.push(c.r,c.g,c.b,Math.pow(1-t,.85)*.94)};
  for(let i=0;i+1<pts.length;i++){const a=pts[i],b=pts[i+1];if(Math.hypot(a.x-b.x,a.z-b.z)<.01)continue;vertex(a,-1,i);vertex(a,1,i);vertex(b,1,i+1);vertex(a,-1,i);vertex(b,1,i+1);vertex(b,-1,i+1)}
  mesh.geometry.dispose();mesh.geometry=new THREE.BufferGeometry();mesh.geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));mesh.geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,4));mesh.visible=positions.length>0;
 }
 function update(layout,car,dt,enabled=true){const guide=enabled&&car?.assistHeld&&car.assistGuide,idx=guide&&indexFor(layout);opacity=THREE.MathUtils.lerp(opacity,guide&&idx?1:0,1-Math.exp(-dt*14));material.opacity=markerMaterial.opacity=opacity;group.visible=opacity>.015;if(!guide||!idx){lastKey='';return}
  const key=JSON.stringify([layout?.gisRef?.hash,guide]);if(key===lastKey)return;lastKey=key;const target=pointOnAssist(idx,guide.key,guide.along);if(!target){group.visible=false;return}const terrain=layoutTerrain(layout),settings=gisSettings(layout?.gisSettings),ground=(x,z,y)=>(terrain?heightAt(terrain,x,z)+settings.areaLift+settings.roadGap:y)+.045;
  const sample=(b,reverse=false)=>{const out=[];for(let d=1.2;d<=guide.look;d+=.6){const q=pathPoint(idx,target,d,reverse,b);if(q)out.push(q)}return out};
  const selected=guide.branch||guide.queued||(guide.side===1?guide.left:guide.side===-1?guide.right:null);ribbon(ribbons[0],sample(guide.branch,guide.reverse),!selected||!!guide.branch||guide.blocked||!!guide.queued,false,ground);
  const alternatives=[guide.left,guide.right];if(guide.queued)alternatives[guide.queued.turn>0?0:1]=guide.queued;
  for(const [i,b] of alternatives.entries()){if(!b||guide.branch?.key===b.key){ribbons[i+1].visible=false;continue}const active=selected?.key===b.key;let points=sample(b);if(!b.laneChange)points=points.filter((p,j)=>1.2+j*.6>=Math.max(1.2,b.distance-.6));ribbon(ribbons[i+1],points,active&&!guide.blocked,active&&guide.blocked,ground)}
  const marker=pointOnAssist(idx,target.key,target.along+(guide.reverse?-1:1)*1.2)||target;dot.position.set(marker.x,ground(marker.x,marker.z,marker.y)+.01,marker.z);
  for(let i=0;i<2;i++){const m=triangles[i],side=i===0?1:-1;m.visible=!!(i===0?guide.left:guide.right);const x=marker.x+Math.cos(marker.yaw)*side*.62,z=marker.z-Math.sin(marker.yaw)*side*.62;m.position.set(x,ground(x,z,marker.y)+.01,z);m.rotation.z=-marker.yaw+side*Math.PI/2}
 }
 return {update,dispose(){for(const m of [...ribbons,dot,...triangles])m.geometry.dispose();material.dispose();markerMaterial.dispose();group.removeFromParent()}}
}
