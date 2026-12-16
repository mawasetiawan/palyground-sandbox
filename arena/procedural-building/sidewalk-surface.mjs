// Shared full-ring sidewalk and terrain shoulder policy, XZ plane.
const EPS=1e-7,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const pad=(b,d)=>[b[0]-d,b[1]-d,b[2]+d,b[3]+d];
export const bounds=p=>[Math.min(...p.map(a=>a[0])),Math.min(...p.map(a=>a[1])),Math.max(...p.map(a=>a[0])),Math.max(...p.map(a=>a[1]))];
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]),area=p=>p.reduce((s,a,i)=>s+a[0]*p[(i+1)%p.length][1]-p[(i+1)%p.length][0]*a[1],0)/2;
function dist(p,a,b){const x=b[0]-a[0],z=b[1]-a[1],t=clamp(((p[0]-a[0])*x+(p[1]-a[1])*z)/(x*x+z*z||1),0,1);return Math.hypot(p[0]-a[0]-x*t,p[1]-a[1]-z*t)}
export function inside(p,q){let yes=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if(dist(q,a,b)<EPS)return true;if((a[1]>q[1])!==(b[1]>q[1])&&q[0]<(b[0]-a[0])*(q[1]-a[1])/(b[1]-a[1])+a[0])yes=!yes}return yes}
export function polygonDistance(p,q){return inside(p,q)?0:Math.min(...p.map((a,i)=>dist(q,a,p[(i+1)%p.length])))}
function intersects(a,b,c,d){return (cross(a,b,c)*cross(a,b,d)<-EPS&&cross(c,d,a)*cross(c,d,b)<-EPS)||dist(a,c,d)<EPS||dist(b,c,d)<EPS||dist(c,a,b)<EPS||dist(d,a,b)<EPS}
export function conflict(a,b,gap=.035){if(inside(a,b[0])||inside(b,a[0]))return true;for(let i=0;i<a.length;i++){const p=a[i],q=a[(i+1)%a.length];for(let j=0;j<b.length;j++){const r=b[j],s=b[(j+1)%b.length];if(intersects(p,q,r,s)||Math.min(dist(p,r,s),dist(q,r,s),dist(r,p,q),dist(s,p,q))<gap)return true}}return false}
export function offset(p,d){return p.map((b,i)=>{const a=p[(i+p.length-1)%p.length],c=p[(i+1)%p.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]),r=Math.hypot(c[0]-b[0],c[1]-b[1]),n=[(b[1]-a[1])/l,-(b[0]-a[0])/l],m=[(c[1]-b[1])/r,-(c[0]-b[0])/r],den=Math.max(.3,1+n[0]*m[0]+n[1]*m[1]);return [b[0]+d*(n[0]+m[0])/den,b[1]+d*(n[1]+m[1])/den]})}
export function validRing(p,q){if(!q.every(v=>v.every(Number.isFinite))||area(q)<=area(p)+EPS)return false;for(let i=0;i<p.length;i++){const j=(i+1)%p.length;if(cross(p[i],p[j],q[j])>=-EPS||cross(p[i],q[j],q[i])>=-EPS||!inside(q,p[i]))return false;for(let k=i+2;k<p.length;k++){if(i===0&&k===p.length-1)continue;if(intersects(q[i],q[j],q[k],q[(k+1)%q.length]))return false}for(let k=0;k<p.length;k++){if(k===i||k===(i+p.length-1)%p.length)continue;if(intersects(p[i],q[i],p[k],p[(k+1)%p.length]))return false}}return true}
export function platform(p,free,limit=2.84){for(const w of [limit,2.84,2.4,2,1.6,1.2,.9,.65,.45,.3,.2,.1].filter((x,i,a)=>x<=limit&&a.indexOf(x)===i)){const outer=offset(p,w);if(validRing(p,outer)&&free(outer))return {outer,width:w,status:w===limit?'full':'narrow'}}return {outer:p.map(v=>v.slice()),width:0,status:'conflict'}}
export function apron(p,outer,w,free){if(!w)return outer;for(const extra of [3,2,1,.5]){const a=offset(p,w+extra);if(validRing(outer,a)&&free(a))return a}return outer}
// Fill runtime grid inside the entire pad; preserve vertices of triangles touching roads/other lots.
export function grade(raw,rows,roadClear,otherClear){const n=raw.n,step=raw.size/(n-1),h=raw.size/2,guard=step*Math.SQRT2+.04,changes=new Map(),sorted=rows.slice().sort((a,b)=>a.id.localeCompare(b.id));
 for(const r of sorted){const blend=Number.isFinite(r.brushBlend)?clamp(r.brushBlend,0,50):Math.min(3,Math.max(step,.75)),reach=guard+blend,b=pad(bounds(r.maskOuter||r.platform),reach),lo=v=>clamp(Math.ceil((v+h)/step),0,n-1),hi=v=>clamp(Math.floor((v+h)/step),0,n-1);
  let cells=0;
  for(let z=lo(b[1]);z<=hi(b[3]);z++)for(let x=lo(b[0]);x<=hi(b[2]);x++){
   const q=[x*step-h,z*step-h],d=Math.min(polygonDistance(r.platform,q),...(r.patches||[]).map(p=>polygonDistance(p,q)));
   if(d>reach||!roadClear(q,guard)||!otherClear(r,q,d<=EPS?.035:Math.min(guard,d+.035)))continue;
   // Every vertex of a triangle crossing the platform is eligible for a flat target,
   // unless that vertex is also needed by a protected road or another lot.
   const u=d<=guard?1:blend>0?clamp(1-(d-guard)/blend,0,1):0,w=u*u*(3-2*u),k=z*n+x,priority=d<=EPS?2:d<=guard?1:0;
   if(w<=EPS)continue;const prev=changes.get(k);if(prev&&(prev.priority>priority||prev.priority===priority&&prev.d<=d+EPS))continue;
   changes.set(k,{r,priority,d,w});cells++
  }
  r.mode=cells?'local-cut-fill':'local-platform'
 }
 if(!changes.size)return raw.heights;const H=Float64Array.from(raw.heights);
 for(const [k,{r,w}] of changes){const target=Math.max(0,r.base)*10;H[k]=raw.heights[k]+(target-raw.heights[k])*w}
 return H
}


function ccw(p){return area(p)<0?p.slice().reverse():p.slice()}
function cleanPoly(p){const out=[];for(const a of p)if(!out.length||Math.hypot(a[0]-out.at(-1)[0],a[1]-out.at(-1)[1])>1e-6)out.push(a);if(out.length>1&&Math.hypot(out[0][0]-out.at(-1)[0],out[0][1]-out.at(-1)[1])<1e-6)out.pop();return out.length>=3&&Math.abs(area(out))>1e-6?ccw(out):[]}
function halfplane(p,a,b,positive){const out=[],side=q=>cross(a,b,q)*(positive?1:-1);for(let i=0;i<p.length;i++){const q=p[i],r=p[(i+1)%p.length],x=side(q),y=side(r),inside=x>=-EPS,next=y>=-EPS;if(inside)out.push(q);if(inside!==next){const t=x/(x-y);out.push([q[0]+(r[0]-q[0])*t,q[1]+(r[1]-q[1])*t])}}return cleanPoly(out)}
function subtractConvex(p,clip){let rest=p,out=[];for(let i=0;i<clip.length&&rest.length;i++){const a=clip[i],b=clip[(i+1)%clip.length],outside=halfplane(rest,a,b,false);if(outside.length)out.push(outside);rest=halfplane(rest,a,b,true)}return out}
function overlapBounds(a,b){return a[0]<=b[2]&&b[0]<=a[2]&&a[1]<=b[3]&&b[1]<=a[3]}
// Only for impossible complete rings: subtract actual conflicting geometry, never a whole edge
// because one sample point is obstructed. Every resulting polygon is convex.
export function clippedSidewalk(p,blockers,limit,triangulate){
 let outer=null;for(const w of [2.84,2.4,2,1.6,1.2,.9,.65,.45,.3,.2,.1]){const q=offset(p,w);if(validRing(p,q)){outer=q;break}}if(!outer)return {patches:[],outer:p};
 const clipBox=[[-limit,-limit],[limit,-limit],[limit,limit],[-limit,limit]],work=[];
 for(let i=0;i<p.length;i++){const j=(i+1)%p.length;for(const tri of [[p[i],p[j],outer[j]],[p[i],outer[j],outer[i]]]){let v=ccw(tri);for(let k=0;k<4&&v.length;k++)v=halfplane(v,clipBox[k],clipBox[(k+1)%4],true);if(v.length)work.push(v)}}
 const clips=[];for(const b of blockers){const q=ccw(b);if(!overlapBounds(bounds(q),bounds(outer)))continue;let ts;try{ts=q.length===3?[[0,1,2]]:triangulate(q)}catch{continue}for(const t of ts){const tri=t.map(i=>q[i]);if(Math.abs(area(tri))<EPS)continue;const off=offset(ccw(tri),.04);clips.push({p:off,b:bounds(off)})}}
 let pieces=work;for(const c of clips){const next=[];for(const v of pieces){if(!overlapBounds(bounds(v),c.b)||!conflict(v,c.p,0)){next.push(v);continue}next.push(...subtractConvex(v,c.p));if(next.length>1024)return {patches:[],outer:p,limited:true}}pieces=next;if(!pieces.length)break}
 return {patches:pieces.filter(v=>Math.abs(area(v))>.005),outer};
}
