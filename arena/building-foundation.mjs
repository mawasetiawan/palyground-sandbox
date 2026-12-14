// Non-destructive DEM-grid foundation; explicit local footprint, Y reference and blend.
// Grid resolution bounds precision. Original elevation arrays are never mutated.
const cache=new WeakMap(),clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function foundationSignature(actors){return JSON.stringify((actors||[]).filter(a=>a.type==='building'&&a.entity?.foundation).map(a=>[a.id,a.position,a.rotation,a.scale,a.entity.foundationMode,a.entity.footprint,a.entity.reference,a.entity.foundationWidth,a.entity.foundationDepth,a.entity.foundationCenterX,a.entity.foundationCenterZ,a.entity.bottomOffset,a.entity.elevationOffset,a.entity.padding,a.entity.blend,a.entity.smoothness,a.entity.cut,a.entity.fill]))}
export function applyBuildingFoundations(raw,actors){
 if(!raw)return raw;const buildings=(actors||[]).filter(a=>a.type==='building'&&a.entity?.foundation&&a.entity.foundationMode==='flatten'&&a.entity.footprint==='box');
 if(!buildings.length)return raw;const key=foundationSignature(actors),old=cache.get(raw);if(old?.key===key)return old.g;
 const h=raw.size/2,step=raw.size/(raw.n-1),n=raw.n,heights=Float64Array.from(raw.heights);
 for(const row of buildings){const s=row.entity,[ox,y,oz]=row.position,[sx,sy,sz]=row.scale,a=(row.rotation[1]||0)*Math.PI/180,cs=Math.cos(a),sn=Math.sin(a),cx=(s.foundationCenterX||0)*sx,cz=(s.foundationCenterZ||0)*sz,x=ox+cx*cs+cz*sn,z=oz-cx*sn+cz*cs,hw=s.foundationWidth*sx/2+s.padding,hd=s.foundationDepth*sz/2+s.padding,base=(y+s.bottomOffset*sy+s.elevationOffset)*10;
 const extent=Math.hypot(hw,hd)+s.blend+step*Math.SQRT2;
 const ix0=clamp(Math.floor((x-extent+h)/step),0,n-1),ix1=clamp(Math.ceil((x+extent+h)/step),0,n-1),iz0=clamp(Math.floor((z-extent+h)/step),0,n-1),iz1=clamp(Math.ceil((z+extent+h)/step),0,n-1);
 for(let iz=iz0;iz<=iz1;iz++)for(let ix=ix0;ix<=ix1;ix++){const dx=ix*step-h-x,dz=iz*step-h-z,lx=dx*cs-dz*sn,lz=dx*sn+dz*cs,d=Math.hypot(Math.max(0,Math.abs(lx)-hw),Math.max(0,Math.abs(lz)-hd)),k=iz*n+ix;
 // At least one surrounding grid cell must be included for bilinear/triangle support.
 const core=step*Math.SQRT2,blend=s.blend;let t=d<=core?1:blend>0?clamp(1-(d-core)/blend,0,1):0;if(!t)continue;t=t*(1-s.smoothness)+t*t*(3-2*t)*s.smoothness;
 const diff=base-heights[k];if(diff<0&&!s.cut||diff>0&&!s.fill)continue;heights[k]+=diff*t;
 }}
 const g={...raw,heights};cache.set(raw,{key,g});return g
}
