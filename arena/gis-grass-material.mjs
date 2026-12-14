import * as THREE from 'three';
import {grassSettings,grassTiles,grassAnchors,grassMask,GRASS_TILE} from './gis-grass-policy.mjs?v=0.4.63';
import {heightAt} from './world-gis.mjs?v=0.4.16';
// V5: instanced curved blades; shared GPU uniforms, no per-blade tick.
const vertex=`
uniform float uTime,uHeight,uWidth,uLean,uWind,uWindSpeed,uWindAngle,uGust,uRange,uFadeDistance,uDensityFalloff,uRootWidth,uTipWidth,uRootBulge,uTipSharpness,uTaperCurve,uBendCurve,uHeightRandomness,uWidthRandomness;
attribute vec2 blade;
attribute vec4 anchor;
varying float vT,vSeed,vShade;
#include <fog_pars_vertex>
float rbRand(vec2 p){vec3 v=fract(vec3(p.xyx)*.1031);v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);}
void main(){
 vec3 root=(modelMatrix*vec4(anchor.xyz,1.)).xyz;
 float t=blade.y,r=rbRand(root.xz+vec2(13.9,anchor.w*43.1));
 float angle=anchor.w*6.2831853;vec2 axis=vec2(cos(angle),sin(angle));
 float d=distance(root,cameraPosition),fade=1.-smoothstep(max(0.,uRange-uFadeDistance),uRange,d);
 float keep=1.-smoothstep(.35*uRange,uRange,d)*uDensityFalloff;
 float thin=1.-smoothstep(keep-.08,keep+.001,anchor.w);
 float scale=fade*thin;
 float h=uHeight*max(.1,1.+(r*2.-1.)*uHeightRandomness)*scale;
 float width=uWidth*max(.1,1.+(anchor.w*2.-1.)*uWidthRandomness)*scale;
 float profile=mix(uTipWidth,uRootWidth,pow(max(0.,1.-t),uTaperCurve))+uRootBulge*4.*t*(1.-t)*(1.-t);
 profile=mix(profile,uTipWidth,max(0.,(t-.72)/.28)*uTipSharpness);
 float gust=sin(dot(root.xz,vec2(.72,.36))-uTime*uWindSpeed*2.1)*.5+.5;
 float breeze=sin(dot(root.xz,vec2(.21,-.41))-uTime*uWindSpeed*.9);
 vec2 wind=vec2(cos(uWindAngle),sin(uWindAngle));
 vec2 bend=(axis*uLean*(.35+r*.65)+wind*uWind*(.25+uGust*(.5*gust+.12*breeze)))*h*pow(t,uBendCurve);
 vec2 xz=axis*blade.x*width*max(0.,profile)+bend;
 vShade=.76+.24*abs(dot(vec2(-axis.y,axis.x),normalize(vec2(-.6,.4))));vSeed=r;vT=t;
 vec4 mvPosition=viewMatrix*vec4(root+vec3(xz.x,t*h,xz.y),1.);
 gl_Position=projectionMatrix*mvPosition;
 #include <fog_vertex>
}`;
const fragment=`
uniform vec3 uRoot,uMid,uTip;
uniform float uVariation,uDepth,uGradientStart,uGradientLength,uGradientMid,uGradientSoftness;
varying float vT,vSeed,vShade;
#include <fog_pars_fragment>
void main(){
 float g=clamp((vT-uGradientStart)/max(.001,uGradientLength),0.,1.),mid=clamp(uGradientMid,.05,.95);
 float lo=clamp(g/mid,0.,1.),hi=clamp((g-mid)/(1.-mid),0.,1.);
 lo=mix(lo,lo*lo*(3.-2.*lo),uGradientSoftness);hi=mix(hi,hi*hi*(3.-2.*hi),uGradientSoftness);
 vec3 c=mix(mix(uRoot,uMid,lo),uTip,hi);
 float v=mix(.78,1.16,vSeed),ao=mix(.72,1.,smoothstep(0.,.4,vT));
 gl_FragColor=vec4(c*mix(1.,v,uVariation)*mix(1.,vShade*ao,uDepth),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 #include <fog_fragment>
}`;
const uniformKeys=['height','width','lean','wind','windSpeed','windAngle','gust','range','fadeDistance','densityFalloff','rootWidth','tipWidth','rootBulge','tipSharpness','taperCurve','bendCurve','heightRandomness','widthRandomness','variation','depth','gradientStart','gradientLength','gradientMid','gradientSoftness'];
const uKey=k=>'u'+k[0].toUpperCase()+k.slice(1);
export function createGrassMaterial(raw={}){const s=grassSettings(raw),uniforms=THREE.UniformsUtils.merge([THREE.UniformsLib.fog,{uTime:{value:0}}]);for(const k of uniformKeys)uniforms[uKey(k)]={value:k==='windAngle'?s[k]*Math.PI/180:s[k]};for(const k of ['root','mid','tip'])uniforms[uKey(k)]={value:new THREE.Color(s[k])};return new THREE.ShaderMaterial({uniforms,side:THREE.DoubleSide,fog:true,vertexShader:vertex,fragmentShader:fragment})}
// Far terrain stays one lit standard material; two smooth world-space noise scales.
export function createGrassSurface(color='#788b63',enabled=true){const material=new THREE.MeshStandardMaterial({color,roughness:1}),enabledUniform={value:enabled?1:0};material.userData.grassEnabled=enabledUniform;material.onBeforeCompile=shader=>{shader.uniforms.rbGrassEnabled=enabledUniform;shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 rbGround;').replace('#include <begin_vertex>','#include <begin_vertex>\nrbGround=(modelMatrix*vec4(transformed,1.0)).xyz;');shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
 varying vec3 rbGround;uniform float rbGrassEnabled;
 float rbHash(vec2 p){vec3 v=fract(vec3(p.xyx)*.1031);v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);}
 float rbNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(rbHash(i),rbHash(i+vec2(1.,0.)),f.x),mix(rbHash(i+vec2(0.,1.)),rbHash(i+vec2(1.,1.)),f.x),f.y);}
 `).replace('#include <color_fragment>',`#include <color_fragment>
 float rbN=rbNoise(rbGround.xz*.24),rbFine=rbNoise(rbGround.xz*1.7);
 diffuseColor.rgb*=mix(vec3(1.),mix(vec3(.78,.86,.75),vec3(1.18,1.12,.88),rbN)*mix(.95,1.05,rbFine),rbGrassEnabled);
 `)};material.customProgramCacheKey=()=> 'rb-gis-grass-surface-v5';return material}
export function setGrassSurface(material,color,enabled){material.color.set(color);material.userData.grassEnabled.value=enabled?1:0}
const blade=new Float32Array([-.5,0,.5,0,-.5,.3,.5,.3,-.5,.6,.5,.6,-.5,.85,.5,.85,-.5,1,.5,1]),indices=[0,1,2,1,3,2,2,3,4,3,5,4,4,5,6,5,7,6,6,7,8,7,9,8];
export function createGrassLayer(parent){
 const group=new THREE.Group();group.name='GIS Grass V5';parent.add(group);
 let g=null,s=grassSettings(),mask=()=>true,material=null,key='',placementKey='',wanted=[],next=0,live=new Map(),total=0,empty=new Set();
 const frustum=new THREE.Frustum(),matrix=new THREE.Matrix4(),sphere=new THREE.Sphere();
 function drop(id){const e=live.get(id);if(!e)return;total-=e.count;e.mesh.removeFromParent();e.mesh.geometry.dispose();live.delete(id)}
 function clear(){for(const id of live.keys())drop(id);empty.clear();wanted=[];material?.dispose();material=null;g=null;key='';placementKey='';next=0}
 function sync(terrain,raw,{roads=[],buildings=[],actors=[],junctions=[],overrides={},signature=''}={}){const opt=grassSettings(raw),k=JSON.stringify([opt,signature]),placement=JSON.stringify([signature,...['enabled','density','seed','height','width','heightRandomness','widthRandomness','lean','wind','range','maxInstances','tileCap','maxSlope','roadMargin','maskBuildings'].map(k=>opt[k])]);if(g===terrain&&key===k)return;if(g===terrain&&material&&placementKey===placement){s=opt;key=k;for(const k of uniformKeys)material.uniforms[uKey(k)].value=k==='windAngle'?s[k]*Math.PI/180:s[k];for(const k of ['root','mid','tip'])material.uniforms[uKey(k)].value.set(s[k]);return}clear();g=terrain;s=opt;key=k;placementKey=placement;if(!g||!s.enabled||!s.density)return;material=createGrassMaterial(s);mask=grassMask(roads,buildings,actors,junctions,s,overrides)}
 function build(tile,capacity){const heights=(x,z)=>heightAt(g,x,z),slope=Math.tan(s.maxSlope*Math.PI/180),half=g.size/2,clamp=v=>Math.max(-half,Math.min(half,v));const allow=(x,z)=>{if(!mask(x,z))return false;const dx=heights(clamp(x+.2),z)-heights(clamp(x-.2),z),dz=heights(x,clamp(z+.2))-heights(x,clamp(z-.2));return Math.hypot(dx,dz)<=slope*.4};const data=grassAnchors(tile,s,heights,allow).slice(0,capacity*4);if(!data.length){empty.add(tile.id);return}
 const geo=new THREE.InstancedBufferGeometry();geo.setAttribute('blade',new THREE.BufferAttribute(blade,2));geo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(30),3));geo.setAttribute('anchor',new THREE.InstancedBufferAttribute(new Float32Array(data),4));geo.setIndex(indices);geo.instanceCount=data.length/4;
 let low=Infinity,high=-Infinity;for(let i=1;i<data.length;i+=4){low=Math.min(low,data[i]);high=Math.max(high,data[i])}const pad=1+s.height*2*(1+s.lean+s.wind);
 geo.boundingBox=new THREE.Box3(new THREE.Vector3(-pad,low-pad,-pad),new THREE.Vector3(GRASS_TILE+pad,high+pad,GRASS_TILE+pad));geo.boundingSphere=geo.boundingBox.getBoundingSphere(new THREE.Sphere());
 const mesh=new THREE.Mesh(geo,material);mesh.position.set(tile.x,0,tile.z);mesh.castShadow=mesh.receiveShadow=false;group.add(mesh);live.set(tile.id,{mesh,count:geo.instanceCount});total+=geo.instanceCount;
 }
 function updateCamera(camera){if(!g||!material||!group.visible)return;const now=performance.now(),eye=camera.position;material.uniforms.uTime.value=now/1000;camera.updateMatrixWorld();frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));if(now>=next){next=now+180;const ground=heightAt(g,Math.max(-g.size/2,Math.min(g.size/2,eye.x)),Math.max(-g.size/2,Math.min(g.size/2,eye.z)));wanted=Math.abs(eye.y-ground)>s.range+3?[]:grassTiles(eye,g.size,s);const ids=new Set(wanted.map(t=>t.id));for(const [id,e] of live){sphere.copy(e.mesh.geometry.boundingSphere);sphere.center.add(e.mesh.position);sphere.radius+=GRASS_TILE;if(!ids.has(id)||!frustum.intersectsSphere(sphere))drop(id)}for(const id of empty)if(!ids.has(id))empty.delete(id)}
 // One bounded tile per frame; geometry is cached until it leaves the camera radius.
 let built=0;
 for(const tile of wanted){if(live.has(tile.id)||empty.has(tile.id))continue;const capacity=s.maxInstances-total;if(capacity<200)break;const x=tile.x+GRASS_TILE/2,z=tile.z+GRASS_TILE/2,y=heightAt(g,Math.max(-g.size/2,Math.min(g.size/2,x)),Math.max(-g.size/2,Math.min(g.size/2,z)));sphere.center.set(x,y,z);sphere.radius=GRASS_TILE*2+s.height*3;if(!frustum.intersectsSphere(sphere))continue;build(tile,capacity);if(++built>=1)break}
 }
 return {group,sync,clear,updateCamera,get instanceCount(){return total},dispose(){clear();group.removeFromParent()}}
}
