// Local lane windows and host population interest. No camera-specific authority.
export const POPULATION_SPAWN_RADIUS=125,POPULATION_DESPAWN_RADIUS=155,POPULATION_MIN_SPAWN=12,POPULATION_INTERVAL=650;
export const POPULATION_PED_BUDGET=30,POPULATION_CAR_BUDGET=10;
export const distanceXZ=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const nearestObserver=(p,observers)=>observers.reduce((d,q)=>Math.min(d,distanceXZ(p,q)),Infinity);
export function populationObservers(players){return Object.values(players||{}).filter(p=>p.hp>0&&!p.aiSource&&p.actorType!=='npc'&&p.actorType!=='enemy')}
export function populationBudget(n){const multiplier=Math.max(1,Math.min(4,n));return {pedestrians:POPULATION_PED_BUDGET*multiplier,vehicles:POPULATION_CAR_BUDGET*multiplier}}
export function shouldRetire(p,observers){return observers.length>0&&nearestObserver(p,observers)>POPULATION_DESPAWN_RADIUS}
export function canSpawnAt(p,observers,occupied,clearance=1,min=POPULATION_MIN_SPAWN){const d=nearestObserver(p,observers);return d<=POPULATION_SPAWN_RADIUS&&d>=min&&!occupied.some(q=>Math.abs((p.y||0)-(q.y||0))<Math.max(1.5,q.height||0)&&distanceXZ(p,q)<clearance+(q.radius||0))}
export function localLaneSamples(points,closed,observers,spacing,limit=12,min=POPULATION_MIN_SPAWN){
 const segments=[];let total=0;for(let i=0;i<points.length-(closed?0:1);i++){const a=points[i],b=points[(i+1)%points.length],len=Math.hypot(b[0]-a[0],b[2]-a[2]);if(len>1e-5){segments.push({a,b,len,start:total});total+=len}}
 if(!total||!observers.length)return [];const gap=Math.max(1,spacing),seen=new Set(),out=[];
 for(const s of segments){const dx=s.b[0]-s.a[0],dz=s.b[2]-s.a[2];for(const q of observers){const along=((q.x-s.a[0])*dx+(q.z-s.a[2])*dz)/s.len,perp=Math.abs((q.x-s.a[0])*dz-(q.z-s.a[2])*dx)/s.len;if(perp>POPULATION_SPAWN_RADIUS)continue;const reach=Math.sqrt(POPULATION_SPAWN_RADIUS**2-perp**2),lo=Math.max(0,along-reach),hi=Math.min(s.len,along+reach);if(hi<lo)continue;
 const first=Math.ceil((s.start+lo)/gap),last=Math.floor((s.start+hi)/gap);
 for(let k=first;k<=last;k++){if(seen.has(k))continue;const t=Math.max(0,Math.min(1,(k*gap-s.start)/s.len)),p={x:s.a[0]+dx*t,y:s.a[1]+(s.b[1]-s.a[1])*t,z:s.a[2]+dz*t,angle:Math.atan2(dx,dz),slot:k};const d=nearestObserver(p,observers);if(d<min||d>POPULATION_SPAWN_RADIUS)continue;seen.add(k);out.push({...p,d})}
 }}return out.sort((a,b)=>a.d-b.d||a.slot-b.slot).slice(0,limit)
}
export function stablePopulationKey(value){let n=2166136261;for(const c of String(value))n=Math.imul(n^c.charCodeAt(0),16777619);return (n>>>0).toString(36)}
export function renderRetireSince(previous,visible,now,delay=900){if(visible)return {since:null,retire:false};const since=previous??now;return {since,retire:now-since>=delay}}
