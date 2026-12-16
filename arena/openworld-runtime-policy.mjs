// Runtime interest is per human on host, per camera on client. Remote AI cannot wake another AI.
export const HOST_WAKE_RADIUS=140,HOST_SLEEP_RADIUS=160,CLIENT_VISUAL_MARGIN=10,TRAFFIC_VISIBLE_SIM_RADIUS=120;
export const largeGIS=layout=>(layout?.gisRef?.size??layout?.gis?.size??0)>=1000;
export const distanceXZ=(a,b)=>a&&b?Math.hypot(a.x-b.x,a.z-b.z):Infinity;
export function humanObservers(players){return Object.values(players||{}).filter(p=>!p.aiSource&&p.actorType!=='npc'&&p.actorType!=='enemy')}
export function observerDistance(p,observers){let d=Infinity;for(const q of observers)d=Math.min(d,distanceXZ(p,q));return d}
export function shouldSleepAI(p,observers,wasSleeping,now,vehicle=null,lod=null){
 if(!p.aiSource||!observers.length)return false;
 if(Math.min(observerDistance(p,observers),vehicle?observerDistance(vehicle,observers):Infinity)<=(wasSleeping?(lod?.wake??HOST_WAKE_RADIUS):(lod?.sleep??HOST_SLEEP_RADIUS)))return false;
 if(p.possession&&p.possession.phase!=='active')return false;
 if(p.hp>0&&!p.possession&&(p.grounded!==true||p.flying||Math.abs(p.vy||0)>.05||p.dashUntil>now))return false;
 if(p.hp>0&&['hit','hit_reaction','interact','charge','pickup'].includes(p.action)&&p.actionUntil>now)return false;
 return true
}
export function visualInRange(p,camera,far=100){return !!p&&!!camera&&Math.hypot(p.x-camera.x,(p.y||0)-camera.y,p.z-camera.z)<=far+CLIENT_VISUAL_MARGIN}
export function nearbyRouteRows(rows,p,routeId='',radius=8,indexCache=new WeakMap()){
 let index=indexCache.get(rows);if(!index){const byId=new Map(),bounds=[];for(const row of rows){byId.set(row.id,row);let box=null;if(row.id.startsWith('gisroad_')&&row.points?.length){let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;for(const q of row.points){x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);z0=Math.min(z0,q[2]);z1=Math.max(z1,q[2])}box=[x0,z0,x1,z1]}bounds.push({row,box})}index={byId,bounds};indexCache.set(rows,index)}
 if(routeId){const r=index.byId.get(routeId);return r?[r]:[]}
 if(!p)return rows;const pad=Math.max(0,radius)+30;
 return index.bounds.filter(({box})=>!box||(p.x>=box[0]-pad&&p.x<=box[2]+pad&&p.z>=box[1]-pad&&p.z<=box[3]+pad)).map(x=>x.row)
}

 // Project onto segments, not just sparse GIS waypoints. Return a reachable direction along the lane.
export function pedestrianLaneJoin(row,p,profile,edge,terrainHeight=null){
 const pts=row.points||[],count=pts.length;if(count<2)return null;let best=null;
 for(let i=0;i<count-(row.closed?0:1);i++){const a=pts[i],j=(i+1)%count,b=pts[j],dx=b[0]-a[0],dz=b[2]-a[2],len=dx*dx+dz*dz;if(len<1e-10)continue;
 const t=Math.max(0,Math.min(1,((p.x-a[0])*dx+(p.z-a[2])*dz)/len)),x=a[0]+dx*t,z=a[2]+dz*t,y=terrainHeight?terrainHeight(x,z):a[1]+(b[1]-a[1])*t,d=Math.hypot(p.x-x,p.z-z);
 if(!Number.isFinite(y)||Math.abs(x)>edge||Math.abs(z)>edge||Math.abs((p.y||0)-y)>=1||d>profile.routeJoinRadius)continue;
 let dir=1,index=j;if(!row.closed&&j===count-1&&Math.hypot(p.x-b[0],p.z-b[2])<.48){dir=-1;index=i}
 if(Math.abs(pts[index][0])>edge||Math.abs(pts[index][2])>edge){dir=-dir;index=index===j?i:j}
 if(Math.abs(pts[index][0])>edge||Math.abs(pts[index][2])>edge)continue;
 if(!best||d<best.d)best={...row,i:index,d,dir,remaining:count}
 }
 return best
}
