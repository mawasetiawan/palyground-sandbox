import {assistSteeringRate,assistSteeringLimit} from './possession-config.mjs?v=0.4.29';
import {worldCollider,sweepMeshSphere} from './mesh-collision.mjs?v=0.3.20';
import {capturedLayout,routeTrafficPaths,trafficRouteRows,itemDefinition} from './world-config.mjs?v=0.4.21';
import {cachedGIS} from './world-gis-store.mjs?v=0.4.20';
import {gisSettings,smoothGISRoad} from './gis-surface-policy.mjs?v=0.4.21';
import {trafficPaths} from './route-traffic-policy.mjs?v=0.4.11';
import {vehicleCenter} from './vehicle-pivot.mjs?v=0.4.06';
import {GEAR_RATIOS,gearNumber} from './vehicle-gears.mjs?v=0.4.14';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),num=(v,d,a,b)=>typeof v==='number'&&Number.isFinite(v)?clamp(v,a,b):d,delta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a)),cache=new WeakMap(),locks=new WeakMap(),rad=Math.PI/180;
export function assistSettings(v={}){
 const radius=num(v.assistRadius,5,.5,20);
 return {enabled:v.assistEnabled!==false,radius,steerRate:assistSteeringRate(v),steerLimit:assistSteeringLimit(v),lookAhead:Math.max(radius+2,num(v.assistLookAhead,24,4,80)),weight:num(v.assistWeight,.65,0,1),pullSpeed:num(v.assistPullSpeed,3,.1,8),response:num(v.assistResponse,5,.5,15),autoBrake:v.assistAutoBrake!==false,autoGear:v.assistAutoGear!==false,cruise:v.assistCruise===true,cruiseSpeed:num(v.assistCruiseSpeed,8,.5,40)};
}
export function buildAssistIndex(lanes){
 const bins=new Map(),size=10,large=[],tracks=new Map();
 for(const lane of lanes){const pts=lane.points,segments=[];let distance=0;
  for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],dx=b[0]-a[0],dz=b[2]-a[2],len=Math.hypot(dx,dz);if(len<.001)continue;
   const s={key:lane.id,a,b,dx,dz,len,yaw:Math.atan2(dx,dz),start:distance};distance+=len;segments.push(s);
   const x0=Math.floor(Math.min(a[0],b[0])/size),x1=Math.floor(Math.max(a[0],b[0])/size),z0=Math.floor(Math.min(a[2],b[2])/size),z1=Math.floor(Math.max(a[2],b[2])/size);
   if((x1-x0+1)*(z1-z0+1)>256){large.push(s);continue}for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){const k=x+','+z;if(!bins.has(k))bins.set(k,[]);bins.get(k).push(s)}
  }
  if(segments.length)tracks.set(lane.id,{key:lane.id,segments,length:distance,closed:Math.hypot(pts[0][0]-pts.at(-1)[0],pts[0][2]-pts.at(-1)[2])<.1});
 }
 return {bins,large,size,tracks}
}
function nearby(index,p,radius){const {bins,large,size}=index,rows=new Set(large);for(let x=Math.floor((p.x-radius)/size);x<=Math.floor((p.x+radius)/size);x++)for(let z=Math.floor((p.z-radius)/size);z<=Math.floor((p.z+radius)/size);z++)for(const s of bins.get(x+','+z)||[])rows.add(s);return rows}
function projection(s,p){const t=clamp(((p.x-s.a[0])*s.dx+(p.z-s.a[2])*s.dz)/(s.len*s.len),0,1),x=s.a[0]+s.dx*t,z=s.a[2]+s.dz*t,y=s.a[1]+(s.b[1]-s.a[1])*t;return {x,z,y,d:Math.hypot(x-p.x,z-p.z),yaw:s.yaw,key:s.key,along:s.start+s.len*t}}
export function nearestAssist(index,p,heading,radius,prior='',strict=false){
 if(!index)return null;let best=null;
 for(const s of nearby(index,p,radius)){if(strict&&s.key!==prior)continue;const q=projection(s,p),angle=Math.abs(delta(heading,s.yaw));if(q.d>radius||!strict&&angle>Math.PI*.65||Math.abs((p.y||0)-q.y)>5)continue;
  const score=q.d+angle*radius*.45-(s.key===prior?radius*.18:0);if(!best||score<best.score)best={...q,score}
 }
 return best
}
export function pointOnAssist(index,key,along){
 const t=index?.tracks.get(key);if(!t)return null;
 along=t.closed?((along%t.length)+t.length)%t.length:clamp(along,0,t.length);
 let lo=0,hi=t.segments.length-1;while(lo<hi){const mid=(lo+hi)>>1,s=t.segments[mid];if(along>s.start+s.len)lo=mid+1;else hi=mid}
 const s=t.segments[lo],f=clamp((along-s.start)/s.len,0,1);return {x:s.a[0]+s.dx*f,y:s.a[1]+(s.b[1]-s.a[1])*f,z:s.a[2]+s.dz*f,yaw:s.yaw,key,along}
}
// Search only connected-looking turning lanes, not a parallel lane in the opposite direction.
export function chooseAssistBranch(index,target,intent,lookAhead,joinRadius=2){
 if(Math.abs(intent)<.18)return null;const track=index.tracks.get(target.key);if(!track)return null;let best=null;
 const step=Math.min(2,Math.max(.7,joinRadius*.75));
 for(let distance=0;distance<=lookAhead;distance+=step){
  if(!track.closed&&target.along+distance>track.length+step)break;
  const p=pointOnAssist(index,target.key,target.along+distance);if(!p)break;
  for(const s of nearby(index,p,joinRadius)){if(s.key===target.key)continue;const q=projection(s,p),turn=delta(p.yaw,s.yaw),abs=Math.abs(turn);if(q.d>joinRadius||Math.abs(q.y-p.y)>1.4||abs<25*rad||abs>145*rad||Math.sign(turn)!==Math.sign(intent))continue;
   const outgoing=index.tracks.get(s.key);if(!outgoing.closed&&outgoing.length-q.along<2)continue;
   const ahead=pointOnAssist(index,s.key,q.along+Math.max(2,joinRadius));if(!ahead||Math.hypot(ahead.x-p.x,ahead.z-p.z)<1)continue;
   const score=distance+q.d*2+Math.abs(abs-Math.PI/2)*2;if(!best||score<best.score)best={key:q.key,along:q.along,joinAlong:p.along,distance,turn,score}
  }
 }
 return best
}
export function pathPoint(index,target,distance,reverse,branch){
 if(!reverse&&branch?.laneChange){const u=clamp((target.along+distance-branch.joinAlong)/branch.length,0,1),a=pointOnAssist(index,target.key,target.along+distance),b=pointOnAssist(index,branch.key,branch.along+target.along+distance-branch.joinAlong);if(a&&b){const t=u*u*(3-2*u);return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t,yaw:a.yaw+delta(a.yaw,b.yaw)*t,key:u>=1?b.key:a.key}}}
 if(!reverse&&branch&&distance>branch.distance)return pointOnAssist(index,branch.key,branch.along+distance-branch.distance);
 return pointOnAssist(index,target.key,target.along+(reverse?-distance:distance))
}
export function forecastAssist(index,target,branch,reverse,v,cfg,speed=0){
 const max=reverse?v.reverseSpeed:v.maxSpeed,step=Math.max(1,Math.min(3,v.wheelbase||2.4)),brake=Math.max(.1,v.brake||10),lat=Math.max(1,v.lateralLimit||7);let cap=max,reason='',prior=pathPoint(index,target,0,reverse,branch),prevHeading=null;
 const consider=(safe,d,r)=>{const approach=Math.sqrt(safe*safe+2*brake*.7*Math.max(0,d-step));if(approach<cap){cap=approach;reason=r}};
 for(let d=step;d<=cfg.lookAhead+step*.01;d+=step){
  const q=pathPoint(index,target,d,reverse,branch);if(!q||!prior)break;const len=Math.hypot(q.x-prior.x,q.z-prior.z);if(len<.05){prior=q;continue}
  const heading=Math.atan2(q.x-prior.x,q.z-prior.z),grade=(q.y-prior.y)/len;
  if(prevHeading!==null){const curvature=Math.abs(delta(prevHeading,heading))/Math.max(.5,len);if(curvature>.025)consider(Math.max(.7,Math.sqrt(lat*.65/curvature)),d-step,'curve')}
  if(Math.abs(grade)>.12)consider(Math.max(.8,max/(1+Math.abs(grade)*(grade<0?3.4:2))),d-step,'grade');
  prevHeading=heading;prior=q
 }
 if(branch&&!reverse){const curvature=Math.abs(branch.turn)/Math.max(1.5,v.wheelbase||2.4);consider(Math.max(.7,Math.sqrt(lat*.65/curvature)),branch.distance,'junction')}
 return {speedCap:clamp(cap,0,max),reason}
}
export function planAssist(index,p,heading,reverse,input,v,cfg,previous={},dt=.05,speed=0){
 if(!index||!cfg.enabled||cfg.weight<=0)return null;
 const strict=!!previous.key;let target=nearestAssist(index,p,heading,cfg.radius,previous.key||'',strict);
 if(!target&&strict&&reverse)return null;
 if(!target)target=nearestAssist(index,p,heading,cfg.radius);
 if(!target)return null;
 const intent=v.controlMode==='classic'||reverse?-clamp(input.x||0,-1,1):Math.hypot(input.x||0,input.z||0)>.08?clamp(delta(heading,Math.atan2(input.x,input.z))/(Math.PI*.5),-1,1):0;
 let branch=null;
 if(!reverse){
  const track=index.tracks.get(target.key),old=previous.branch;
  if(old&&old.key!==target.key&&track&&old.distance>=0){const distance=track.closed?((old.joinAlong-target.along)%track.length+track.length)%track.length:old.joinAlong-target.along;
   if(distance>=-2&&distance<=cfg.lookAhead&&(!Math.abs(intent)||Math.sign(intent)===Math.sign(old.turn)))branch={...old,distance:Math.max(0,distance)};
  }
  if(!branch)branch=chooseAssistBranch(index,target,intent,cfg.lookAhead,clamp(cfg.radius*.45,1,3));
  if(branch&&branch.distance<=Math.max(1.5,v.wheelbase||2.4)){
   const next=nearestAssist(index,p,heading,cfg.radius,branch.key,true);
   if(next&&next.d<=Math.max(1.3,cfg.radius*.6)&&Math.abs(delta(heading,next.yaw))<.65&&next.along>=branch.along-.5){target=next;branch=null}
  }
  // At a lane end, acquire an aligned continuation without selecting an opposing lane.
  const tr=index.tracks.get(target.key);if(!branch&&tr&&!tr.closed&&tr.length-target.along<.8){const next=nearestAssist(index,p,heading,Math.min(cfg.radius,2.5));if(next&&next.key!==target.key&&Math.abs(delta(heading,next.yaw))<.7)target=next}
 }
 const gain=Math.min(1,(previous.key===target.key?previous.gain||0:0)+dt*cfg.response),blend=cfg.weight*gain;
 const look=clamp((v.wheelbase||2.4)*.7+Math.abs(speed)*.35,1.2,Math.max(1.2,cfg.radius));
 const q=pathPoint(index,target,look,reverse,branch)||target,travelHeading=heading+(reverse?Math.PI:0),error=delta(travelHeading,Math.atan2(q.x-p.x,q.z-p.z)),distance=Math.max(.6,Math.hypot(q.x-p.x,q.z-p.z));
 const steer=clamp(Math.atan((reverse?-1:1)*2*(v.wheelbase||2.4)*Math.sin(error)/distance),-assistSteeringLimit(v)*rad,assistSteeringLimit(v)*rad);
 const forecast=forecastAssist(index,target,branch,reverse,v,cfg,speed);
 return {key:target.key,target,branch,gain,steer,blend,speedCap:forecast.speedCap,reason:forecast.reason,reverse};
}
// Legacy helper kept for standalone fixtures: only angular steering, no lateral pull.
export function assistStep(step,p,target,cfg,dt,reverse=false,gain=1){
 if(!target||!cfg.enabled||cfg.weight<=0||dt<=0)return step;const speed=Math.hypot(step.dx,step.dz)/dt;if(speed<.03)return step;
 const sign=reverse?-1:1,look=2,aim=Math.atan2(target.x+Math.sin(target.yaw)*look*sign-p.x,target.z+Math.cos(target.yaw)*look*sign-p.z),error=delta(step.angle+(reverse?Math.PI:0),aim),turn=clamp(error*cfg.response*cfg.weight*gain*dt,-1.8*dt,1.8*dt),angle=step.angle+turn;return {...step,angle,dx:Math.sin(angle)*speed*dt*sign,dz:Math.cos(angle)*speed*dt*sign}
}

export function indexFor(layout){if(!layout)return null;const gis=cachedGIS(layout.gisRef);let row=cache.get(layout);if(row&&row.gis===gis)return row.index;const lanes=[];for(const r of trafficRouteRows(layout))if(r.road?.enabled)for(const l of routeTrafficPaths(r).vehicleLanes)lanes.push({id:r.id+':'+l.id,points:l.points});const index=buildAssistIndex(lanes);cache.set(layout,{gis,index});return index}
export function chooseSmartLane(index,target,side,lookAhead,radius,speed=0){
 const join=chooseAssistBranch(index,target,side,lookAhead,clamp(radius*.45,1,3));let parallel=null;const len=clamp(5+Math.abs(speed)*.65,6,18),p=pointOnAssist(index,target.key,target.along);
 for(const s of nearby(index,p,Math.min(12,radius+5))){if(s.key===target.key)continue;const q=projection(s,p),yaw=delta(p.yaw,q.yaw),lateral=(q.x-p.x)*Math.cos(p.yaw)-(q.z-p.z)*Math.sin(p.yaw);if(Math.abs(yaw)>.35||Math.sign(lateral)!==side||Math.abs(lateral)<.65||q.d>radius+5||Math.abs(q.y-p.y)>1.1)continue;
  const track=index.tracks.get(q.key),ahead=pointOnAssist(index,q.key,q.along+len),current=pointOnAssist(index,target.key,target.along+len);if(!ahead||!current||!track.closed&&track.length-q.along<len||Math.hypot(ahead.x-current.x,ahead.z-current.z)>radius+5||Math.abs(delta(ahead.yaw,current.yaw))>.5)continue;
  const score=q.d+Math.abs(yaw)*3;if(!parallel||score<parallel.score)parallel={key:q.key,along:q.along,joinAlong:target.along,length:len,distance:0,turn:side*.25,laneChange:true,score}
 }
 return parallel&&(!join||join.distance>len)?parallel:join
}
export function smartTrafficCap(index,target,branch,reverse,center,speed,v,obstacles,radius,lookAhead,staticProbe=null){
 const max=reverse?v.reverseSpeed:v.maxSpeed,brake=Math.max(.1,v.brake||10),reach=Math.min(lookAhead,Math.max(5,speed*.8+speed*speed/(2*brake)+5)),front=Math.max(radius,v.wheelbase*.65),travel=reverse?-1:1;let cap=max,blocked=false,prior=null;
 for(let d=0;d<=reach;d+=1){const p=pathPoint(index,target,d,reverse,branch);if(!p)break;if(staticProbe&&prior&&staticProbe(prior,p)){const gap=Math.max(0,d-front-1.5-speed*.25);cap=Math.min(cap,Math.sqrt(2*brake*.6*gap));blocked=true}prior=p;for(const b of obstacles){if(Math.abs(b.y-p.y)>2.5)continue;const t=clamp(d/Math.max(1,Math.abs(speed)),0,1),x=b.x+(b.vx||0)*t,z=b.z+(b.vz||0)*t,side=Math.hypot(x-p.x,z-p.z),clear=radius+b.radius+.25;if(side>clear)continue;
  if(d===0){const forward=((b.x-center.x)*Math.sin(target.yaw)+(b.z-center.z)*Math.cos(target.yaw))*travel;if(forward<-.25)continue}
  const gap=Math.max(0,d-front-b.radius-1.1-speed*.25),leader=Math.max(0,((b.vx||0)*Math.sin(p.yaw)+(b.vz||0)*Math.cos(p.yaw))*travel);cap=Math.min(cap,Math.sqrt(leader*leader+2*brake*.6*gap));blocked=true
 }}
 return {cap,blocked}
}
function obstaclesFor(w,o,driverId,c){const out=[];for(const [id,p] of Object.entries(w.players||{}))if(id!==driverId&&p.hp>0&&!p.possession)out.push({x:p.x,y:p.y||0,z:p.z,radius:c?.playerRadius||.38,vx:0,vz:0});for(const other of Object.values(w.items||{})){if(other===o||other.state!=='ground'&&other.state!=='possessed'&&other.state!=='reserved')continue;const d=itemDefinition(w,other,c||{});if(other.kind==='interact')continue;out.push({x:other.x,y:other.y||0,z:other.z,radius:Math.max(.2,other.kind==='constraint'?d?.possession?.radius||.85:d?.hitRadius||.3),vx:other.vx||0,vz:other.vz||0})}return out}
export function smartSelection(index,p,heading,reverse,input,v,cfg,state={},dt=.05,speed=0,obstacles=[],radius=.85,staticProbe=null){
 const target0=nearestAssist(index,p,heading,cfg.radius,state.key||'',!!state.key),destination=!reverse&&!target0&&state.branch?nearestAssist(index,p,heading,cfg.radius,state.branch.key,true):null,target=target0||destination||(!state.key?nearestAssist(index,p,heading,cfg.radius):null);if(!target)return null;if(destination)state={...state,key:destination.key,branch:null,queued:null};
 const max=reverse?v.reverseSpeed:v.maxSpeed,lookAhead=clamp(Math.max(cfg.lookAhead,Math.abs(speed)*1.25+speed*speed/(2*Math.max(.1,v.brake))),cfg.radius+2,100),dynamic={...cfg,lookAhead},side=reverse?0:Math.abs(input.x||0)>.25?-Math.sign(input.x):0;
 let locked=target,branch=reverse?null:state.branch||null,queued=reverse?null:state.queued||null,held=side?side===state.side?(state.held||0)+dt:dt:0;
 const left=reverse?null:chooseSmartLane(index,target,1,lookAhead,cfg.radius,speed),right=reverse?null:chooseSmartLane(index,target,-1,lookAhead,cfg.radius,speed),candidate=side===1?left:side===-1?right:null;
 if(side){queued=null} else if(state.side&&state.held>=.12&&!branch&&!reverse){queued=state.pending||null}
 if(branch){const tr=index.tracks.get(target.key);let progress=target.along-branch.joinAlong;if(tr?.closed&&progress< -2)progress+=tr.length;branch={...branch,distance:Math.max(0,-progress)};
  const dest=nearestAssist(index,p,heading,cfg.radius,branch.key,true);if(dest&&dest.d<Math.max(.65,radius*.8)&&Math.abs(delta(heading,dest.yaw))<.55&&(!branch.laneChange||progress>=branch.length*.65)&&(!tr||progress>=-1)){locked=dest;branch=null;queued=null}
  else if(!branch.laneChange&&progress>Math.max(5,cfg.radius*2)){branch=null;queued=null}
 }
 if(queued&&!branch){const tr=index.tracks.get(locked.key),distance=queued.laneChange?0:queued.joinAlong-locked.along;
  if(!tr||!queued.laneChange&&distance< -1)queued=null;else {const q=queued.laneChange?{...queued,joinAlong:locked.along,along:nearestAssist(index,p,heading,cfg.radius+5,queued.key,true)?.along??queued.along,distance:0}:{...queued,distance:Math.max(0,distance)},safety=smartTrafficCap(index,locked,q,false,p,Math.abs(speed),v,obstacles,radius,lookAhead,staticProbe);
   // Check the target lane behind and beside the car as well, not just its future path.
   const dest=pointOnAssist(index,q.key,q.along),gap=obstacles.some(b=>dest&&Math.abs(b.y-dest.y)<2.5&&Math.hypot(b.x-dest.x,b.z-dest.z)<radius+b.radius+Math.max(2,Math.abs(speed)*.5));
   if(!safety.blocked&&!gap){branch=q;queued=null}
  }
 }
 // Continue straight onto a connected lane at a segment boundary.
 if(!reverse&&!branch){const tr=index.tracks.get(locked.key);if(tr&&!tr.closed&&tr.length-locked.along<Math.max(1,cfg.radius*.4)){const end=pointOnAssist(index,locked.key,tr.length);let next=null;for(const s of nearby(index,end,2)){if(s.key===locked.key)continue;const q=projection(s,end);if(q.d<1.8&&Math.abs(delta(end.yaw,q.yaw))<.6&&Math.abs(q.y-end.y)<1.2&&(!next||q.d<next.d))next=q}if(next){branch={key:next.key,along:next.along,joinAlong:tr.length,distance:Math.max(0,tr.length-locked.along),turn:delta(end.yaw,next.yaw)}}}}
 const look=clamp((v.wheelbase||2.4)*.8+Math.abs(speed)*.4,1.2,Math.max(1.2,cfg.radius)),q=pathPoint(index,locked,look,reverse,branch)||locked,travelHeading=heading+(reverse?Math.PI:0),error=delta(travelHeading,Math.atan2(q.x-p.x,q.z-p.z)),distance=Math.max(.6,Math.hypot(q.x-p.x,q.z-p.z)),steer=clamp(Math.atan((reverse?-1:1)*2*(v.wheelbase||2.4)*Math.sin(error)/distance),-assistSteeringLimit(v)*rad,assistSteeringLimit(v)*rad);
 const forecast=forecastAssist(index,locked,branch,reverse,v,dynamic,speed),traffic=smartTrafficCap(index,locked,branch,reverse,p,Math.abs(speed),v,obstacles,radius,lookAhead,staticProbe),tr=index.tracks.get(locked.key),remain=reverse?locked.along:tr.length-locked.along,terminal=!tr.closed&&!branch?Math.sqrt(2*Math.max(.1,v.brake)*.7*Math.max(0,remain-.6)):max,cap=Math.min(cfg.autoBrake?forecast.speedCap:max,traffic.cap,terminal);
 const blocked=!!queued||!!(candidate&&smartTrafficCap(index,locked,candidate,false,p,Math.abs(speed),v,obstacles,radius,lookAhead,staticProbe).blocked),queueCap=queued&&!queued.laneChange?Math.sqrt(2*Math.max(.1,v.brake)*.7*Math.max(0,queued.joinAlong-locked.along-1)):max;
 return {key:locked.key,target:locked,branch,queued,side,held,pending:held>=.12?candidate:null,left,right,blocked,steer,blend:1,gain:1,speedCap:Math.min(cap,queueCap),reason:queued?'waiting':traffic.cap<max?'traffic':terminal<max?'end':forecast.reason,reverse,lookAhead}
}
// Smart mode owns steering. A/D are selectors, never raw steering; release Shift restores manual.
export function resetDriveAssist(o){locks.delete(o);delete o.assistGuide;o.assistHeld=o.assistActive=false}
export function applyDriveAssist(w,o,d,inp,dt,actions={},driverId=null,c={}){
 const cfg=assistSettings(d.vehicle),held=cfg.enabled&&inp.driveAssist===true&&inp.vehicleDriving!==false;o.assistHeld=held;o.assistActive=false;
 if(!held){resetDriveAssist(o);return inp}
 const v=d.vehicle,reverse=(o.driveSpeed||0)<-.02||inp.vehicleReverse===true||(inp.z||0)<-.02,heading=o.angle||0,p=vehicleCenter(o,o.vehiclePivot||[0,0,0]),previous=locks.get(o)||{},speed=Math.hypot(o.vx||0,o.vz||0),base={...inp,x:0,assistBlend:1,assistSteer:0};
 if(o.grounded===false||o.impactLock>0){delete o.assistGuide;return {...base,z:0,assistSpeedCap:0,assistBrake:true}}
 const collider=worldCollider(w),walls=collider&&Object.hasOwn(collider,'vehicleObstacles')?collider.vehicleObstacles:collider,probeRadius=clamp((d.radius||.85)*.65,.2,.6),staticProbe=walls?.count?(a,b)=>{const y=probeRadius+.3,hit=sweepMeshSphere(walls,[a.x,a.y+y,a.z],[b.x,b.y+y,b.z],probeRadius);return !!hit&&(!hit.trace||hit.trace.normal[1]<.55)}:null;
 const plan=smartSelection(indexFor(capturedLayout(w)),p,heading,reverse,inp,v,cfg,previous,dt,speed,obstaclesFor(w,o,driverId,c),d.radius||.85,staticProbe);
 if(!plan){delete o.assistGuide;return {...base,z:0,assistSpeedCap:0,assistBrake:true}}
 o.assistActive=true;
 let cruise=!!previous.cruise;if(inp.vehicleBrake||reverse||!cfg.cruise)cruise=false;else if((inp.z||0)>.05)cruise=true;
 let throttle=inp.z||0;if(cruise&&Math.abs(throttle)<.05)throttle=clamp(cfg.cruiseSpeed/v.maxSpeed,0,1);
 const max=reverse?v.reverseSpeed:v.maxSpeed,cap=plan.speedCap;
 if(cfg.autoGear&&!reverse&&!actions.gearUp&&!actions.gearDown&&Number.isFinite(o.gear)){let allowed=GEAR_RATIOS.findIndex(r=>r*max>=cap*.98)+1;if(!allowed)allowed=5;const current=gearNumber(o);if(current>allowed)o.gear=allowed;else if(current<allowed&&throttle>.1&&speed>=GEAR_RATIOS[current-1]*max*.85)o.gear=current+1}
 locks.set(o,{...plan,cruise});
 // Compact local render descriptor, no world geometry transmitted.
 const pack=b=>b?{key:b.key,along:Math.round(b.along*10)/10,joinAlong:Math.round(b.joinAlong*10)/10,distance:Math.round(b.distance*10)/10,turn:b.turn,...(b.laneChange?{laneChange:true,length:b.length}:{})}:null;
 o.assistGuide={key:plan.key,along:Math.round(plan.target.along*10)/10,left:pack(plan.left),right:pack(plan.right),branch:pack(plan.branch),queued:pack(plan.queued),side:plan.side,blocked:plan.blocked,reverse:plan.reverse,look:Math.round(Math.min(42,plan.lookAhead)),reason:plan.reason};
 return {...base,z:throttle,assistSteer:plan.steer,assistSpeedCap:cap,assistBrake:cap<speed-.03};
}
