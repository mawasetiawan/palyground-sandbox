// Exact static triangle surfaces; capsule and sphere narrow phase. No renderer or network dependency.
export const MAX_WORLD_TRIANGLES=40000;
export const MAX_ASSET_TRIANGLES=20000;
const EPS=1e-8,SKIN=.0005;
const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,s)=>a.map(v=>v*s),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len2=a=>dot(a,a),clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),norm=a=>mul(a,1/(Math.sqrt(len2(a))||1));
function pointTriangle(p,a,b,c){
 const ab=sub(b,a),ac=sub(c,a),ap=sub(p,a),d1=dot(ab,ap),d2=dot(ac,ap);if(d1<=0&&d2<=0)return a;
 const bp=sub(p,b),d3=dot(ab,bp),d4=dot(ac,bp);if(d3>=0&&d4<=d3)return b;
 const vc=d1*d4-d3*d2;if(vc<=0&&d1>=0&&d3<=0)return add(a,mul(ab,d1/(d1-d3)));
 const cp=sub(p,c),d5=dot(ab,cp),d6=dot(ac,cp);if(d6>=0&&d5<=d6)return c;
 const vb=d5*d2-d1*d6;if(vb<=0&&d2>=0&&d6<=0)return add(a,mul(ac,d2/(d2-d6)));
 const va=d3*d6-d5*d4;if(va<=0&&d4-d3>=0&&d5-d6>=0)return add(b,mul(sub(c,b),(d4-d3)/(d4-d3+d5-d6)));
 const inv=1/(va+vb+vc);return add(a,add(mul(ab,vb*inv),mul(ac,vc*inv)))
}
function segmentPair(a,b,c,d){
 const u=sub(b,a),v=sub(d,c),w=sub(a,c),aa=dot(u,u),bb=dot(v,v),ab=dot(u,v),aw=dot(u,w),bw=dot(v,w);let s=0,t=0;
 if(aa<=EPS&&bb<=EPS)return [a,c];
 if(aa<=EPS)t=clamp(bw/bb,0,1);
 else if(bb<=EPS)s=clamp(-aw/aa,0,1);
 else{const det=aa*bb-ab*ab;s=det>EPS?clamp((ab*bw-aw*bb)/det,0,1):0;t=(ab*s+bw)/bb;if(t<0){t=0;s=clamp(-aw/aa,0,1)}else if(t>1){t=1;s=clamp((ab-aw)/aa,0,1)}}
 return [add(a,mul(u,s)),add(c,mul(v,t))]
}
export function closestSegmentTriangle(p,q,t){
 const [a,b,c]=t.v,u=sub(q,p),den=dot(t.normal,u);if(Math.abs(den)>EPS){const f=dot(t.normal,sub(a,p))/den;if(f>=0&&f<=1){const h=add(p,mul(u,f));if(len2(sub(h,pointTriangle(h,a,b,c)))<EPS)return [h,h]}}
 let pair=[p,pointTriangle(p,a,b,c)],best=len2(sub(...pair));
 function consider(v){const d=len2(sub(...v));if(d<best){pair=v;best=d}}
 consider([q,pointTriangle(q,a,b,c)]);for(const [x,y] of [[a,b],[b,c],[c,a]])consider(segmentPair(p,q,x,y));return pair
}
const overlaps=(a,b)=>a.min.every((v,i)=>v<=b.max[i]&&a.max[i]>=b.min[i]);
function bounds(rows){const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];for(const t of rows)for(let i=0;i<3;i++){if(t.min[i]<min[i])min[i]=t.min[i];if(t.max[i]>max[i])max[i]=t.max[i]}return {min,max}}
function tree(rows){if(!rows.length)return null;const box=bounds(rows);if(rows.length<=12)return {...box,rows};const span=sub(box.max,box.min),axis=span.indexOf(Math.max(...span));rows.sort((a,b)=>a.min[axis]+a.max[axis]-b.min[axis]-b.max[axis]);const m=rows.length>>1;return {...box,left:tree(rows.slice(0,m)),right:tree(rows.slice(m))}}
export function createMeshCollider(raw,maxTriangles=MAX_WORLD_TRIANGLES){
 if(raw.length>Math.min(maxTriangles,MAX_WORLD_TRIANGLES+131072))throw Error('World collision triangle budget exceeded. No simplification applied.');
 const rows=[];for(const v of raw){if(v.length!==3||v.some(p=>p.length!==3||p.some(n=>!Number.isFinite(n))))throw Error('Invalid collision vertex');const n=cross(sub(v[1],v[0]),sub(v[2],v[0]));if(len2(n)<1e-18)continue;rows.push({v,normal:norm(n),min:[0,1,2].map(i=>Math.min(...v.map(p=>p[i]))),max:[0,1,2].map(i=>Math.max(...v.map(p=>p[i])))})}
 const root=tree(rows);return {count:rows.length,query(box){const out=[];function visit(t){if(!t||!overlaps(t,box))return;if(t.rows){for(const r of t.rows)if(overlaps(r,box))out.push(r)}else{visit(t.left);visit(t.right)}}visit(root);return out}}
}
// Exact terrain triangle queries without allocating a world-sized BVH. The cell diagonal
// matches world-gis.heightAt and terrainTriangles. Cached cells are bounded and disposable.
export function createTerrainCollider(g,obstacles=null){
 const n=g.n,step=g.size/(n-1),h=g.size/2,H=g.heights,cache=new Map(),limit=8192;
 const vertex=(x,z)=>[x*step-h,H[z*n+x]/10,z*step-h];
 const row=v=>({v,normal:norm(cross(sub(v[1],v[0]),sub(v[2],v[0]))),min:[0,1,2].map(i=>Math.min(v[0][i],v[1][i],v[2][i])),max:[0,1,2].map(i=>Math.max(v[0][i],v[1][i],v[2][i]))});
 function cells(x,z){const key=z*(n-1)+x;let rows=cache.get(key);if(rows)return rows;const a=vertex(x,z),b=vertex(x+1,z),c=vertex(x,z+1),d=vertex(x+1,z+1);rows=[row([a,c,b]),row([b,c,d])];if(cache.size>=limit)cache.delete(cache.keys().next().value);cache.set(key,rows);return rows}
 return {count:2*(n-1)**2+(obstacles?.count||0),vehicleObstacles:obstacles,query(box){const out=obstacles?obstacles.query(box):[];if(box.max[0]<-h||box.min[0]>h||box.max[2]<-h||box.min[2]>h)return out;
 const lo=v=>clamp(Math.ceil((v+h)/step)-1,0,n-2),hi=v=>clamp(Math.floor((v+h)/step),0,n-2),x0=lo(box.min[0]),x1=hi(box.max[0]),z0=lo(box.min[2]),z1=hi(box.max[2]);
 for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){const k=z*n+x,a=H[k]/10,b=H[k+1]/10,c=H[k+n]/10,d=H[k+n+1]/10;if(Math.max(a,b,c,d)<box.min[1]||Math.min(a,b,c,d)>box.max[1])continue;for(const t of cells(x,z))if(overlaps(t,box))out.push(t)}return out},get cachedCells(){return cache.size}}
}
function contacts(collider,p,r,h,previous){
 const a=[p.x,p.y+r,p.z],b=[p.x,p.y+Math.max(r,h-r),p.z],box={min:[p.x-r,p.y,p.z-r],max:[p.x+r,p.y+Math.max(2*r,h),p.z+r]},out=[];
 for(const t of collider.query(box)){const pair=closestSegmentTriangle(a,b,t),delta=sub(...pair),d=Math.sqrt(len2(delta));if(d>=r-SKIN)continue;let n;if(d>EPS)n=mul(delta,1/d);else{const mid=[previous.x,previous.y+h/2,previous.z];n=dot(t.normal,sub(mid,t.v[0]))>=0?t.normal:mul(t.normal,-1)}out.push({normal:n,depth:r-d,point:pair[1]})}
 return out.sort((a,b)=>b.depth-a.depth)
}
// Find a collision-free standing capsule on the local GIS surface without changing X/Z.
export function projectTerrainCapsule(collider,x,z,y,r,h){r=Math.min(r,h/2);if(!Number.isFinite(y))return null;const base={x,y,z},at=Y=>({x,y:Y,z}),limit=Math.max(.55,r*.9),hits=Y=>contacts(collider,at(Y),r,h,base),wall=rows=>rows.some(c=>c.depth>.003&&c.normal[1]<=.55);let low=y-.1,high=y+limit;const upper=hits(high);if(upper.some(c=>c.depth>.003)||wall(upper))return null;const lower=hits(low);if(wall(lower)||!lower.some(c=>c.depth>.003&&c.normal[1]>.55))return null;for(let i=0;i<10;i++){const mid=(low+high)/2,rows=hits(mid);if(wall(rows))return null;if(rows.some(c=>c.depth>.003))low=mid;else high=mid}const q=at(high+.006);if(capsuleOverlap(collider,q,r,h)||!hits(q.y-.025).some(c=>c.normal[1]>.55))return null;return q}
export function capsuleOverlap(collider,p,r,h){r=Math.min(r,h/2);return contacts(collider,p,r,h,p).some(c=>c.depth>.003)}
// Stance changes keep X/Z fixed. A wider lower sphere needs a small rise on a slope;
// shrinking needs the inverse adjustment. Only real walkable support authorizes either.
export function resizeSupportedCapsule(collider,p,oldR,oldH,newR,newH,floorEnabled=true){
 oldR=Math.min(oldR,oldH/2);newR=Math.min(newR,newH/2);
 const base={x:p.x,y:p.y||0,z:p.z},at=y=>({...base,y}),probe=(y,r,h)=>contacts(collider,at(y),r,h,base);
 const walkable=c=>c.normal[1]>.55,blocked=hits=>hits.some(c=>!walkable(c)&&c.depth>.003);
 const supported=(y,r,h)=>(floorEnabled&&y<=.001)||probe(y-.008,r,h).some(walkable);
 const oldSupport=!(p.vy>0)&&supported(base.y,oldR,oldH);
 let y=base.y,hits=probe(y,newR,newH);
 // No ceiling or side wall may be bypassed by adjusting the base.
 if(blocked(hits))return null;
 const limit=Math.abs(newR-oldR)*(1/.55-1)+.025;
 if(hits.some(c=>c.depth>.003)){
  if(!oldSupport)return null;
  // Vertical correction only; no moving out of a wall or snapping to a higher platform.
  for(let i=0;i<12;i++){
   hits=probe(y,newR,newH);if(blocked(hits))return null;
   const deep=hits.filter(c=>c.depth>.003);if(!deep.length)break;
   const lift=Math.max(...deep.map(c=>(c.depth+SKIN)/c.normal[1]));
   if(!(lift>0)||y+lift-base.y>limit)return null;y+=lift;
  }
  if(capsuleOverlap(collider,at(y),newR,newH))return null;
 }
 if(!oldSupport)return {y,grounded:false};
 if(!supported(y,newR,newH)){
  // Shrinking: find the same nearby supporting surface, never a distant floor.
  let high=y,found=false;const minY=floorEnabled?Math.max(0,y-limit):y-limit;
  for(let i=1;i<=12;i++){
   let low=y+(minY-y)*i/12;const rows=probe(low,newR,newH);
   if(blocked(rows))break;
   if(rows.some(walkable)||(floorEnabled&&low<=.001)){
    if(rows.length){for(let k=0;k<12;k++){const mid=(high+low)*.5;if(probe(mid,newR,newH).length)low=mid;else high=mid}y=high}else y=0;
    found=true;break;
   }
   high=low;
  }
  if(!found)return {y:base.y,grounded:false};
 }
 if(capsuleOverlap(collider,at(y),newR,newH))return null;
 return {y,grounded:supported(y,newR,newH)};
}

// Substep by a fraction of capsule radius, resolving exact triangle contacts. Ground probe handles resting contact.
export function moveMeshCapsule(collider,start,delta,r,h,floorEnabled=true){
 r=Math.min(r,h/2);const p={...start},stride=Math.max(.015,r*.35),rawSteps=Math.max(1,Math.ceil(Math.hypot(delta.x,delta.y,delta.z)/stride)),n=Math.min(24,rawSteps),ratio=n/rawSteps;delta={x:delta.x*ratio,y:delta.y*ratio,z:delta.z*ratio};let correctionLeft=.30;let floor=false,ceiling=false,wall=false,trace=null;
 for(let i=0;i<n;i++){const prev={...p};p.x+=delta.x/n;p.y+=delta.y/n;p.z+=delta.z/n;if(floorEnabled&&p.y<0){p.y=0;floor=true}
  let j=0;for(;j<8;j++){const c=contacts(collider,p,r,h,prev)[0];if(!c)break;const [x,y,z]=c.normal,k=Math.min(c.depth+SKIN,.075,correctionLeft);if(k<=.0001){wall=true;break}correctionLeft-=k;p.x+=x*k;p.y+=y*k;p.z+=z*k;if(y>.55)floor=true;else if(y<-.55)ceiling=true;else {wall=true;trace??={point:c.point,normal:c.normal}}if(floorEnabled&&p.y<0)p.y=0}
  if(correctionLeft<=.0001||j===8){const remaining=contacts(collider,p,r,h,prev)[0]?.depth||0;if(remaining>.003){const initial=contacts(collider,prev,r,h,prev)[0]?.depth||0;if(remaining>initial+.003)Object.assign(p,prev);wall=true;break}}
 }
 // Only final support counts as grounded, including walking off a platform.
 const probe={...p,y:p.y-.008};floor=delta.y<=0&&((floorEnabled&&p.y<=.001)||contacts(collider,probe,r,h,p).some(c=>c.normal[1]>.55));
 return {x:p.x,y:floorEnabled?Math.max(0,p.y):p.y,z:p.z,grounded:floor,ceiling,wall,...(trace?{trace}:{})}
}

// Follow continuous walkable GIS terrain at fixed X/Z; never follow a jump, ledge or wall.
export function followPawnTerrain(collider,start,result,delta,r,h,sampleHeight){
 if(!sampleHeight||result.grounded||result.wall||result.ceiling||delta.y>0)return result;
 const dx=result.x-start.x,dz=result.z-start.z,travel=Math.hypot(dx,dz);
 if(travel<.001)return result;
 const heights=[0,.25,.5,.75,1].map(t=>sampleHeight(start.x+dx*t,start.z+dz*t));
 if(heights.some(y=>!Number.isFinite(y))||heights[0]-heights[4]<.004)return result;
 const maxGrade=Math.tan(55*Math.PI/180);
 if(heights.slice(1).some((y,i)=>Math.abs(y-heights[i])>travel*.25*maxGrade+.005))return result;
 r=Math.min(r,h/2);
 const terrainContact=c=>{const y=sampleHeight(c.point[0],c.point[2]);return c.normal[1]>.55&&Number.isFinite(y)&&Math.abs(c.point[1]-y)<=.015};
 const probe=(base,y)=>contacts(collider,{x:base.x,y,z:base.z},r,h,base);
 if(!probe(start,start.y-.012).some(terrainContact))return result;
 const limit=Math.min(.65,travel*maxGrade+.035);
 let high=result.y;
 for(let depth=Math.min(.05,limit);depth<=limit+1e-8;depth=Math.min(depth+.05,limit)){
  let low=result.y-depth;const hits=probe(result,low);
  if(hits.length){
   if(!hits.some(terrainContact)||hits.some(c=>!terrainContact(c)))return result;
   for(let i=0;i<12;i++){const mid=(high+low)*.5;if(probe(result,mid).length)low=mid;else high=mid}
   if(!probe(result,high-.008).some(terrainContact))return result;
   return {...result,y:high,grounded:true};
  }
  high=low;if(depth>=limit-1e-8)break;
 }
 return result;
}

// Sweep a spherical projectile against the same mesh (projectile radius remains its gameplay setting).
export function sweepMeshSphere(collider,start,end,r){
 const d=sub(end,start),steps=Math.max(1,Math.ceil(Math.sqrt(len2(d))/Math.max(.01,r*.3)));
 const hit=t=>{const v=add(start,mul(d,t)),p={x:v[0],y:v[1]-r,z:v[2]};return contacts(collider,p,r,r*2,p)[0]||null};
 const initial=hit(0);if(initial)return {point:start,t:0,trace:{point:initial.point,normal:initial.normal}};for(let i=1;i<=steps;i++){const f=i/steps;if(!hit(f))continue;let lo=(i-1)/steps,hi=f;for(let k=0;k<9;k++){const mid=(lo+hi)/2;if(hit(mid))hi=mid;else lo=mid}const c=hit(hi);return {point:add(start,mul(d,lo)),t:lo,...(c?{trace:{point:c.point,normal:c.normal}}:{})}}return null
}
// Find a supporting triangle under a dropped item's origin; vertical walls are not floors.
export function groundHeightBelow(collider,x,z,from){
 let y=0;
 for(const t of collider.query({min:[x,0,z],max:[x,Math.max(0,from),z]})){
  if(Math.abs(t.normal[1])<.55)continue;const a=t.v[0],n=t.normal,py=a[1]-(n[0]*(x-a[0])+n[2]*(z-a[2]))/n[1];
  if(py<y||py>from+EPS)continue;const p=[x,py,z];if(len2(sub(p,pointTriangle(p,...t.v)))<EPS)y=py;
 }
 return y
}
const worlds=new WeakMap();
export function bindWorldCollider(world,collider,actors=0){if(collider?.count){worlds.set(world,collider);world.collision={triangles:collider.count,actors}}return world}
export function worldCollider(world){return worlds.get(world)||null}

// Query real supporting triangles around the reference floor, not the highest world surface.
// The reference height distinguishes stacked floors. No arbitrary vertical snap.
export function walkSurfaceCandidates(collider,x,z,reference,r,h,floorEnabled=true,{up=.5,down=.65}={}){
 if(![x,z,reference,r,h].every(Number.isFinite))return [];
 r=Math.min(r,h/2);const ys=[],lo=reference-down,hi=reference+up,add=y=>{if(Number.isFinite(y)&&y>=lo-.002&&y<=hi+.002&&!ys.some(v=>Math.abs(v-y)<.008))ys.push(y)};
 if(floorEnabled)add(0);
 if(collider)for(const t of collider.query({min:[x,lo-r,z],max:[x,hi+r,z]})){
 const n=t.normal,a=t.v[0];if(Math.abs(n[1])<.55)continue;const y=a[1]-(n[0]*(x-a[0])+n[2]*(z-a[2]))/n[1],p=[x,y,z];if(len2(sub(p,pointTriangle(p,...t.v)))<1e-6)add(y)}
 const out=[];for(const y of ys.sort((a,b)=>Math.abs(a-reference)-Math.abs(b-reference))){
 let q={x,y:y+.002,z};if(!collider){if(floorEnabled&&Math.abs(y)<.001)out.push({x,y:0,z});continue}
 // Resolve only upward walkable contact, never a wall or ceiling.
 let ok=true;for(let i=0;i<6;i++){const hit=contacts(collider,q,r,h,q).filter(c=>c.depth>.003);if(!hit.length)break;if(hit.some(c=>c.normal[1]<=.55)){ok=false;break}q.y+=Math.max(...hit.map(c=>(c.depth+SKIN)/c.normal[1]));if(q.y>hi+.02){ok=false;break}}
 if(!ok||capsuleOverlap(collider,q,r,h))continue;const support=floorEnabled&&q.y<=.012||contacts(collider,{...q,y:q.y-.035},r,h,q).some(c=>c.normal[1]>.55);if(support&&q.y>=lo-.02&&q.y<=hi+.02)out.push(q)
 }return out.sort((a,b)=>Math.abs(a.y-reference)-Math.abs(b.y-reference))
}
