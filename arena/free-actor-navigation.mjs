// Bounded local path search for free-moving combatants. Host-only state, no network fields.
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),point=p=>({x:p.x,y:p.y||0,z:p.z});
const unit=(p,g)=>{const d=dist(p,g);return d>.001?[(g.x-p.x)/d,(g.z-p.z)/d]:[0,0]};
const budgets=new WeakMap(),DIRS=[[1,0],[0,1],[-1,0],[0,-1],[1,1],[-1,1],[-1,-1],[1,-1]];
function budget(w){let b=budgets.get(w);if(!b||b.tick!==w.tick){b={tick:w.tick,left:72};budgets.set(w,b)}return b}
export function clearFreeNavigation(s){delete s.freeNav}
function search(p,g,step){const origin=point(p),dx=g.x-p.x,dz=g.z-p.z,d=dist(p,g),scale=Math.min(1,12/d),target={x:p.x+dx*scale,z:p.z+dz*scale,y:g.y??p.y??0},root={i:0,j:0,...origin,cost:0,parent:null};return {origin,target,step,open:[root],nodes:new Map([['0,0',root]]),closed:new Set(),best:root,expanded:0}}
function nodePath(n){const path=[];while(n?.parent){path.push(point(n));n=n.parent}return path.reverse()}
function advanceSearch(q,walk,b){let expanded=0;while(q.open.length&&q.expanded<150&&expanded<5&&b.left>=8){q.open.sort((a,b)=>a.cost+dist(a,q.target)*1.12-b.cost-dist(b,q.target)*1.12);const n=q.open.shift(),key=n.i+','+n.j;if(q.closed.has(key))continue;q.closed.add(key);q.expanded++;expanded++;if(dist(n,q.target)<dist(q.best,q.target))q.best=n;if(dist(n,q.target)<=q.step*1.1&&n.parent)return {path:nodePath(n),complete:true};for(const [di,dj] of DIRS){const i=n.i+di,j=n.j+dj,k=i+','+j;if(q.closed.has(k)||Math.abs(i)>16||Math.abs(j)>16)continue;const cost=n.cost+Math.hypot(di,dj)*q.step,old=q.nodes.get(k);if(old&&old.cost<=cost)continue;const next={i,j,x:q.origin.x+i*q.step,z:q.origin.z+j*q.step,y:n.y,cost,parent:n};b.left--;const v=walk(n,next);if(!v)continue;next.y=typeof v==='object'&&Number.isFinite(v.y)?v.y:n.y;q.nodes.set(k,next);q.open.push(next)}}if(!q.open.length||q.expanded>=150)return {path:dist(q.best,q.origin)>q.step*1.1?nodePath(q.best):[],complete:false};return null}
export function freeNavigate(w,p,s,g,now,{probe,segment,project=x=>x,step=.7,away=false}={}){
 if(!g||!Number.isFinite(g.x)||!Number.isFinite(g.z))return [0,0];if(away){const [x,z]=unit(g,p);g={x:p.x+x*5,z:p.z+z*5,y:p.y}}g=project(g);
 const d=dist(p,g);if(d<.16){clearFreeNavigation(s);return [0,0]}if(!probe&&!segment)return unit(p,g);
 let n=s.freeNav;if(!n||now-n.at>1300||dist(p,n.last)>5){n={at:now,last:point(p),progress:point(p),progressAt:now,path:[],goal:point(g),next:0,output:[0,0],side:s.side||1};s.freeNav=n}n.at=now;n.last=point(p);
 const walk=(a,b)=>{const q=project(b);if(dist(q,b)>.12)return false;if(segment)return segment({...p,...a},q);const [x,z]=unit(a,q);return probe({...p,...a},x,z,dist(a,q))>=.85?{y:a.y||0}:false};
 const check=(a,b,max=1.2)=>{const d=dist(a,b);if(d<.001)return true;const f=Math.min(1,max/d);return !!walk(a,{x:a.x+(b.x-a.x)*f,y:a.y||0,z:a.z+(b.z-a.z)*f})};
 if(dist(p,n.progress)>.35){n.progress=point(p);n.progressAt=now}const stuck=Math.hypot(...n.output)>.2&&now-n.progressAt>1100;if(n.search&&!stuck)n.progressAt=now;
 if(dist(g,n.goal)>(n.path.length||n.search?4.5:2.4)){n.path=[];n.search=null;n.goal=point(g);n.next=0}
 if(now<n.next&&!stuck)return n.output;n.next=now+160;
 // Keep a detour until a real direct segment is clear. Do not switch sides every frame.
 while(n.path.length&&dist(p,n.path[0])<.32)n.path.shift();
 if(check(p,g,1.25)&&(!n.path.length&&!n.search||dist(p,g)<=1.25)&&!stuck){n.path=[];n.search=null;n.goal=point(g);n.output=unit(p,g);return n.output}
 if(n.path.length){if(check(p,n.path[0],1.25)&&!stuck){n.output=unit(p,n.path[0]);return n.output}n.path=[];n.search=null}
 if(stuck){n.progress=point(p);n.progressAt=now;n.search=null;n.side*=-1}
 if(!n.search&&now>=(n.retryAt||0))n.search=search(p,g,clamp(step,.38,.85));
 if(n.search){const found=advanceSearch(n.search,walk,budget(w));if(found){n.search=null;n.path=found.path;n.retryAt=now+(n.path.length?0:650);if(n.path.length){n.output=unit(p,n.path[0]);return n.output}}}
 // During planning, wait rather than oscillate into a wall. Search resumes next decision.
 n.output=[0,0];n.progressAt=now;return n.output
}
// Sample actual leader motion. A bounded breadcrumb trail follows traversed corners,
// not a straight line through a building or into the leader's capsule.
export function updateLeaderTrail(s,leader,now){const p=point(leader),old=s.trail?.at(-1);if(!old||old.teleport!==leader.teleportSeq||dist(old,p)>12||now-old.at>30000)s.trail=[];if(!s.trail.length||dist(s.trail.at(-1),p)>.55){s.trail.push({...p,at:now,teleport:leader.teleportSeq});if(s.trail.length>72)s.trail.shift()}return s.trail}
export function followTrailGoal(s,leader,follow){const trail=s.trail||[];let q=point(leader),remaining=follow;for(let i=trail.length-1;i>=0;i--){const p=trail[i],d=dist(q,p);if(d>=remaining&&d>.001){const f=remaining/d;return {x:q.x+(p.x-q.x)*f,y:q.y+(p.y-q.y)*f,z:q.z+(p.z-q.z)*f}}remaining-=d;q=p}return trail.length>1?q:point(leader)}
export function trailDetourGoal(s,p,g,canReach){const trail=s.trail||[];if(!canReach||trail.length<3)return g;let best=null;for(let i=trail.length-1;i>=Math.max(0,trail.length-18);i--){const q=trail[i],d=dist(p,q);if(d<.5||d>5||dist(q,g)>dist(p,g)+2.5)continue;if(canReach(p,q)){best=q;break}}return best||g}
