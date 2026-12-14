// Bounded local pedestrian A* for a reserved vehicle. No serialized path or world-wide navmesh.
const length=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z,(a.y||0)-(b.y||0));
export function findApproachPath(start,goal,clear,{step=.45,padding=5,maxNodes=900,project=p=>p}={}){
 if(![start.x,start.y,start.z,goal.x,goal.y,goal.z].every(Number.isFinite))return null;
 if(clear(start,goal))return [{...goal}];
 const h=Math.max(.2,Math.min(.8,step)),minX=Math.floor((Math.min(start.x,goal.x)-padding-start.x)/h),maxX=Math.ceil((Math.max(start.x,goal.x)+padding-start.x)/h),minZ=Math.floor((Math.min(start.z,goal.z)-padding-start.z)/h),maxZ=Math.ceil((Math.max(start.z,goal.z)+padding-start.z)/h);
 const key=(x,z)=>x+','+z,point=(x,z)=>project({x:start.x+x*h,y:start.y,z:start.z+z*h});
 const first={x:0,z:0,p:{...start},g:0,f:length(start,goal),parent:null},open=[first],cost=new Map([[key(0,0),0]]),closed=new Set(),moves=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
 let expanded=0,checks=0;
 const edge=(a,b)=>++checks<=maxNodes*10&&clear(a,b);
 while(open.length&&expanded<maxNodes&&checks<maxNodes*10){
  let j=0;for(let i=1;i<open.length;i++)if(open[i].f<open[j].f)j=i;const n=open.splice(j,1)[0],k=key(n.x,n.z);if(closed.has(k)||n.g>cost.get(k)+1e-6)continue;closed.add(k);expanded++;
  if(length(n.p,goal)<=h*2.5+Math.abs(goal.y-start.y)&&edge(n.p,goal)){
   const path=[{...goal}];for(let cur=n;cur.parent;cur=cur.parent)path.unshift(cur.p);
   // Shortcut only when the full swept path remains clear.
   const result=[];let from=start,i=0;while(i<path.length){let j=path.length-1;while(j>i&&!edge(from,path[j]))j--;result.push(path[j]);from=path[j];i=j+1}return result;
  }
  for(const [dx,dz] of moves){const x=n.x+dx,z=n.z+dz,k=key(x,z);if(x<minX||x>maxX||z<minZ||z>maxZ||closed.has(k))continue;const p=point(x,z);if(!p)continue;const g=n.g+length(n.p,p);if(g>=(cost.get(k)??Infinity)-1e-6||!edge(n.p,p))continue;cost.set(k,g);open.push({x,z,p,g,f:g+length(p,goal),parent:n})}
 }
 return null;
}
export function approachPathLength(start,path){let total=0,p=start;for(const q of path||[]){total+=length(p,q);p=q}return total}
