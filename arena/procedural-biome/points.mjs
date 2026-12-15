// Natural GIS biome points. Pure deterministic world-space sampling; tiles are only a cache.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),num=(v,d,a,b)=>typeof v==='number'&&Number.isFinite(v)?clamp(v,a,b):d;
export const BIOME_TILE=32;
export const SPECIES=['tree','bush','rock','grass'];
const radius={tree:3,bush:1.8,rock:2.6,grass:.7};
export function biomeFolder(v){v=String(v||'').trim().replace(/\\/g,'/').replace(/\/+$/,'');return /^assets\/(?:[\w .-]+\/)*[\w .-]+$/.test(v)&&!v.split('/').some(x=>x==='.'||x==='..')?v:'assets/biome/starter'}
export function biomeAsset(v){v=String(v||'');return /^assets\/[\w .\/-]+\.glb$/i.test(v)&&!v.split('/').some(x=>x==='.'||x==='..')?v:''}
export function biomeSettings(raw={}){raw=raw||{};const assets=[...new Set((Array.isArray(raw.assets)?raw.assets:[]).map(biomeAsset).filter(Boolean))].sort().slice(0,1000);return {enabled:raw.enabled===true,autoFolder:raw.autoFolder!==false,folder:biomeFolder(raw.folder),assets,seed:Math.round(num(raw.seed,1,0,999999)),density:num(raw.density,55,0,100),regionSize:num(raw.regionSize,90,24,240),cluster:num(raw.cluster,.68,0,1),spacing:num(raw.spacing,1,0.65,2),roadMargin:num(raw.roadMargin,1,0,8),buildingMargin:num(raw.buildingMargin,1.25,0,8),maxSlope:num(raw.maxSlope,38,5,60),near:num(raw.near,65,20,120),far:num(raw.far,150,40,250),maxInstances:Math.round(num(raw.maxInstances,1600,100,5000)),weights:Object.fromEntries(SPECIES.map(k=>[k,num(raw.weights?.[k],1,0,5)]))}}
export function speciesFor(path){const name=path.split('/').at(-1).toLowerCase();return /(?:tree|palm|pine)/.test(name)?'tree':/(?:bush|shrub|fern)/.test(name)?'bush':/(?:rock|stone|boulder)/.test(name)?'rock':/(?:grass|weed|flower)/.test(name)?'grass':'bush'}
export function biomeCatalog(paths,raw){const s=biomeSettings(raw),all=new Set(s.assets);if(s.autoFolder)for(const path of paths||[])if(path.startsWith(s.folder+'/')&&biomeAsset(path))all.add(path);return [...all].sort().slice(0,1000).map(path=>({path,kind:speciesFor(path)}))}
function hash(...v){let h=2166136261;for(const c of v.join('|'))h=Math.imul(h^c.charCodeAt(0),16777619);h^=h>>>16;h=Math.imul(h,0x7feb352d);h^=h>>>15;h=Math.imul(h,0x846ca68b);return (h^(h>>>16))>>>0}
const random=(...v)=>hash(...v)/4294967296,mix=(a,b,t)=>a+(b-a)*t,smooth=t=>t*t*(3-2*t);
function noise(x,z,seed){const i=Math.floor(x),j=Math.floor(z),a=smooth(x-i),b=smooth(z-j);return mix(mix(random(seed,i,j),random(seed,i+1,j),a),mix(random(seed,i,j+1),random(seed,i+1,j+1),a),b)}
// Jittered, domain-warped Voronoi regions; no rectangular visible biome boundaries.
export function biomeRegion(x,z,s){const L=s.regionSize,u=x/L+(noise(x/L*.9,z/L*.9,s.seed+29)-.5)*.9,v=z/L+(noise(x/L*.9,z/L*.9,s.seed+73)-.5)*.9,i=Math.floor(u),j=Math.floor(v);let best=Infinity,second=Infinity,ix=0,iz=0;
 for(let a=i-2;a<=i+2;a++)for(let b=j-2;b<=j+2;b++){const d=(u-a-.12-.76*random(s.seed,a,b,'x'))**2+(v-b-.12-.76*random(s.seed,a,b,'z'))**2;if(d<best){second=best;best=d;ix=a;iz=b}else second=Math.min(second,d)}
 const r=random(s.seed,ix,iz,'kind');return {id:ix+':'+iz,kind:r<.32?'woodland':r<.55?'scrub':r<.77?'meadow':'rocky',edge:clamp((Math.sqrt(second)-Math.sqrt(best))*3,0,1)}
}
const preferences={woodland:[4,2,.5,1.5],scrub:[.7,4,1,2],meadow:[.25,.7,.35,5],rocky:[.2,1,5,.7]};
function distSeg(x,z,a,b){const dx=b[0]-a[0],dz=b[1]-a[1],t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1),0,1);return Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t)}
const box=p=>[Math.min(...p.map(v=>v[0])),Math.min(...p.map(v=>v[1])),Math.max(...p.map(v=>v[0])),Math.max(...p.map(v=>v[1]))];
function inside(p,x,z){let b=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],q=p[j];if((a[1]>z)!==(q[1]>z)&&x<(q[0]-a[0])*(z-a[1])/(q[1]-a[1])+a[0])b=!b}return b}
function distPoly(p,x,z){if(inside(p,x,z))return 0;let d=Infinity;for(let i=0;i<p.length;i++)d=Math.min(d,distSeg(x,z,p[i],p[(i+1)%p.length]));return d}
export function biomeMask(roads=[],buildings=[],actors=[],s=biomeSettings()){const bins=new Map(),large=[],cell=40;function put(b,hit){const x0=Math.floor(b[0]/cell),z0=Math.floor(b[1]/cell),x1=Math.floor(b[2]/cell),z1=Math.floor(b[3]/cell);if((x1-x0+1)*(z1-z0+1)>2048){large.push(hit);return}for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){const k=x+':'+z;if(!bins.has(k))bins.set(k,[]);bins.get(k).push(hit)}}
 const add=(p,m,hit)=>{if(!p.length||!p.every(v=>v.every(Number.isFinite)))return;const b=box(p),pad=m+6;put([b[0]-pad,b[1]-pad,b[2]+pad,b[3]+pad],hit)};
 for(const r of roads){if(r.road?.enabled===false)continue;const m=(r.road?.width||4)/2+s.roadMargin;for(let i=1;i<(r.points||[]).length;i++){const a=[r.points[i-1][0],r.points[i-1][2]],b=[r.points[i][0],r.points[i][2]];add([a,b],m,(x,z,rad)=>distSeg(x,z,a,b)<m+rad)}}
 for(const b of buildings){const p=b.outer||b.points||[],m=s.buildingMargin+(b.outer?0:2.84);if(p.length>=3)add(p,m,(x,z,rad)=>distPoly(p,x,z)<m+rad)}
 for(const a of actors){if(a.type==='route')continue;const [x,,z]=a.position||[];if(!Number.isFinite(x+z))continue;const m=Math.max(2,2*Math.max(1,...(a.scale||[1]).map(Math.abs)),Number(a.entity?.width||0)/2,Number(a.entity?.depth||0)/2)+s.buildingMargin;add([[x,z]],m,(X,Z,r)=>Math.hypot(x-X,z-Z)<m+r)}
 return (x,z,r)=>[...large,...(bins.get(Math.floor(x/cell)+':'+Math.floor(z/cell))||[])].some(fn=>fn(x,z,r))
}
export function createBiomeSampler(g,raw,{roads=[],buildings=g?.buildings||[],actors=[],catalog=[],heightAt}={}){const s=biomeSettings(raw),mask=biomeMask(roads,buildings,actors,s),pools=Object.fromEntries(SPECIES.map(k=>[k,catalog.filter(a=>a.kind===k).map(a=>a.path).sort()])),cache=new Map(),H=(g?.size||0)/2;
 function candidates(tx,tz){const key=tx+':'+tz;if(cache.has(key))return cache.get(key);const out=[];if(!s.enabled||!s.density||!g)return out;
 const N=Math.ceil(100*s.density/100),L=BIOME_TILE;for(let i=0;i<N;i++){const tag=[s.seed,tx,tz,i],x=(tx+random(...tag,'x'))*L,z=(tz+random(...tag,'z'))*L;if(Math.abs(x)>H-5||Math.abs(z)>H-5)continue;const region=biomeRegion(x,z,s),p=noise(x/17,z/17,s.seed+91)*.7+noise(x/6,z/6,s.seed+42)*.3,prob=mix(.68,clamp((p-.27)*1.6,0,1),s.cluster)*(region.kind==='meadow'?.9:.78);if(random(...tag,'density')>prob)continue;
 const y=heightAt(g,x,z),dX=(heightAt(g,x+.6,z)-heightAt(g,x-.6,z))/1.2,dZ=(heightAt(g,x,z+.6)-heightAt(g,x,z-.6))/1.2,slope=Math.atan(Math.hypot(dX,dZ))*180/Math.PI;if(!Number.isFinite(y+slope)||slope>s.maxSlope)continue;
 const w=preferences[region.kind].map((v,j)=>pools[SPECIES[j]].length?v*s.weights[SPECIES[j]]*(SPECIES[j]==='rock'?1+slope/35:SPECIES[j]==='tree'?1-slope/90:1):0),sum=w.reduce((a,b)=>a+b,0);if(!sum)continue;let a=random(...tag,'species')*sum,k=0;for(;k<w.length-1;k++){a-=w[k];if(a<0)break}const kind=SPECIES[k],r=radius[kind]*s.spacing,foot=radius[kind];if(mask(x,z,foot))continue;
 const pool=pools[kind],path=pool[Math.min(pool.length-1,Math.floor(random(...tag,'asset')*pool.length))];out.push({id:tx+':'+tz+':'+i,x,y,z,kind,path,region:region.id,habitat:region.kind,r,foot,yaw:random(...tag,'yaw')*Math.PI*2,scale:.78+random(...tag,'scale')*.42,priority:random(...tag,'priority')})}
 cache.set(key,out);if(cache.size>160)cache.delete(cache.keys().next().value);return out}
 return {tile(tx,tz){const own=candidates(tx,tz),neighbours=[];for(let z=tz-1;z<=tz+1;z++)for(let x=tx-1;x<=tx+1;x++)neighbours.push(...candidates(x,z));return own.filter(a=>!neighbours.some(b=>b!==a&&(b.priority>a.priority||b.priority===a.priority&&b.id<a.id)&&Math.hypot(a.x-b.x,a.z-b.z)<Math.max(a.r,b.r,(a.foot+b.foot)*.72)))},settings:s}
}
