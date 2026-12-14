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

// Resumable A*: callbacks refreshed each slice, actual movement rechecks collision.
export function createApproachSearch(start,goal,{step=.45,padding=5,maxNodes=450}={}){
 const h=Math.max(.2,Math.min(.8,step)),first={x:0,z:0,p:{...start},g:0,f:length(start,goal),parent:null};
 return {start:{...start},goal:{...goal},h,maxNodes,minX:Math.floor((Math.min(start.x,goal.x)-padding-start.x)/h),maxX:Math.ceil((Math.max(start.x,goal.x)+padding-start.x)/h),minZ:Math.floor((Math.min(start.z,goal.z)-padding-start.z)/h),maxZ:Math.ceil((Math.max(start.z,goal.z)+padding-start.z)/h),open:[first],cost:new Map([['0,0,'+Math.round(start.y/.1),0]]),closed:new Set(),expanded:0,checks:0,direct:true,node:null,neighbor:0}
}
export function stepApproachSearch(s,clear,project,canWork){
 const key=(x,z,p)=>x+','+z+','+Math.round(p.y/.1),moves=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]],out=(status,path=null)=>({status,path,expanded:s.expanded,checks:s.checks}),edge=(a,b)=>{s.checks++;return clear(a,b)};
 while(canWork()){
  if(s.direct){s.direct=false;if(edge(s.start,s.goal))return out('ready',[s.goal]);continue}
  if(s.checks>=s.maxNodes*10)return out('missing');
  if(!s.node){if(!s.open.length||s.expanded>=s.maxNodes)return out('missing');let j=0;for(let i=1;i<s.open.length;i++)if(s.open[i].f<s.open[j].f)j=i;const n=s.open.splice(j,1)[0],k=key(n.x,n.z,n.p);if(s.closed.has(k)||n.g>s.cost.get(k)+1e-6)continue;s.closed.add(k);s.expanded++;s.node=n;s.neighbor=-1}
  const n=s.node;if(s.neighbor===-1){s.neighbor=0;if(length(n.p,s.goal)<=s.h*2.5+Math.abs(s.goal.y-s.start.y)&&edge(n.p,s.goal)){const path=[s.goal];for(let cur=n;cur.parent;cur=cur.parent)path.unshift(cur.p);return out('ready',path)}continue}
  if(s.neighbor>=moves.length){s.node=null;continue}const [dx,dz]=moves[s.neighbor++],x=n.x+dx,z=n.z+dz;if(x<s.minX||x>s.maxX||z<s.minZ||z>s.maxZ)continue;const result=project({x:s.start.x+x*s.h,y:n.p.y,z:s.start.z+z*s.h},n.p),points=Array.isArray(result)?result:result?[result]:[];for(const p of points){const k=key(x,z,p);if(s.closed.has(k))continue;const g=n.g+length(n.p,p);if(g>=(s.cost.get(k)??Infinity)-1e-6||!edge(n.p,p))continue;s.cost.set(k,g);s.open.push({x,z,p,g,f:g+length(p,s.goal),parent:n})}
 }return out('yield')
}
