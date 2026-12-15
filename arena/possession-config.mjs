import {normalizeVehicleSounds,normalizeVehicleClipSources} from './vehicle-media-policy.mjs?v=0.4.72';
import {normalizeEntryDoors} from './vehicle-door-policy.mjs?v=0.4.71';
import {tiltVector} from './vehicle-terrain-pose.mjs?v=0.4.22';
import {normalizeActorClipProfiles} from './player-rig-policy.mjs?v=0.4.19';
// Data-driven class compatibility: preserve existing serialized type/kind.
import {gearTarget} from './vehicle-gears.mjs?v=0.4.14';
import {normalizeActorHit} from './vehicle-pawn-hit.mjs?v=0.4.04';
export const classOf=(row,definition)=>{const t=row?.type||row?.actorType,k=definition?.kind||row?.kind;return ['player','npc','enemy'].includes(t)?{class:'Character',subclass:t}:t==='item'||k?{class:'Interactable',subclass:k==='constraint'?'Constraint':k==='consume'?'Consumable':k==='interact'?'Timed Interaction':'Throwable'}:{class:'World',subclass:t||'scene'}};
export const POSSESSION_PHASES=['enter','idle','move','exit'];
export const VEHICLE_ACTOR_PHASES=["enter_l","enter_r","exit_l","exit_r","idle","move","passenger_idle"];
export const POSSESSION_SLOTS=[...POSSESSION_PHASES.map(s=>({id:'mounted_'+s,label:'Mounted · '+s,mode:['enter','exit'].includes(s)?'once':'loop',event:'mounted_'+s})),...[{"id":"vehicle_enter_l","label":"Actor · Enter L","mode":"once","event":"vehicle_enter_l"},{"id":"vehicle_enter_r","label":"Actor · Enter R","mode":"once","event":"vehicle_enter_r"},{"id":"vehicle_exit_l","label":"Actor · Exit L","mode":"once","event":"vehicle_exit_l"},{"id":"vehicle_exit_r","label":"Actor · Exit R","mode":"once","event":"vehicle_exit_r"},{"id":"vehicle_idle","label":"Actor · Driver Idle","mode":"loop","event":"vehicle_idle"},{"id":"vehicle_move","label":"Actor · Driver Move","mode":"loop","event":"vehicle_move"},{"id":"vehicle_passenger_idle","label":"Actor · Passenger Idle","mode":"loop","event":"vehicle_passenger_idle"}],...['fl','fr','rl','rr'].map(id=>({id:'vehicle_door_'+id,label:'Vehicle · Door Open / Close '+id.toUpperCase(),mode:'once',event:'vehicle_door_'+id}))];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),num=(v,d,a,b)=>typeof v==='number'&&Number.isFinite(v)?clamp(v,a,b):d;
const vector=(v,d)=>d.map((x,i)=>num(v?.[i],x,-20,20));
export const VEHICLE_FIELDS={maxSpeed:[12,.5,40,.1],reverseSpeed:[4,.5,15,.1],acceleration:[5,.1,30,.1],brake:[10,.1,40,.1],drag:[1.5,.1,15,.1],exitStopSeconds:[4,.5,12,.1],exitSettleSeconds:[1.2,.2,4,.1],impactCoastSeconds:[2.5,.5,8,.1],wheelbase:[2.4,.25,12,.05],steerAngle:[32,1,65,1],steerRate:[100,5,360,5],wheelRadius:[.35,.05,3,.01],gravity:[16,1,40,.1]};
export const VEHICLE_DYNAMICS_FIELDS={mass:[900,20,10000,10],grip:[7,.5,20,.1],lateralLimit:[7,1,30,.1],spinout:[.65,0,2,.05],bodyRoll:[16,0,60,1],bodyPitch:[12,0,35,1],spring:[16,2,50,1],damping:[7,1,20,.5],impactBounce:[.22,0,.65,.01],impactPitch:[20,0,60,1],staticFriction:[.95,0,2,.05],stickness:[1,0,1,.05],slidingFriction:[.65,0,2,.05],maxSlope:[50,10,55,1],slopeContact:[.24,.08,.45,.01],sleepDelay:[.5,.1,3,.1],sleepLinearThreshold:[.02,.005,.2,.005],sleepAngularThreshold:[.5,.1,5,.1],motionSmoothing:[.75,0,1,.05],heaveResponse:[9,2,40,1],tiltResponse:[10,2,40,1],bodyResponse:[14,2,40,1],wheelResponse:[12,2,40,1]};
export const MOUNT_FIELDS={maxSpeed:[6,.5,18,.1],walkSpeed:[2.5,.2,12,.1],acceleration:[16,1,60,.1],turnRate:[540,30,1440,10],jumpSpeed:[4.5,0,12,.1],gravity:[16,1,40,.1]};
export const COMMON_FIELDS={approachSpeed:[2.6,.2,10,.1],enterSeconds:[.65,.1,5,.05],exitSeconds:[.65,.1,5,.05],approachTimeout:[6,1,20,.5],radius:[.85,.15,5,.05],height:[1.2,.3,6,.05],facing:[0,-180,180,1]};
// Authored vehicle dimensions are at actor scale 1; preserve mass/speed and all stored values.
export function scaledVehiclePossession(d,row){if(d?.preset!=='vehicle')return d;const s=(row?.scale||[1,1,1]).map(v=>Number.isFinite(v)&&Math.abs(v)>1e-6?Math.abs(v):1);if(s.every(v=>v===1))return d;return {...d,radius:d.radius*Math.max(s[0],s[2]),height:d.height*s[1],vehicle:{...d.vehicle,wheelbase:d.vehicle.wheelbase*s[2],wheelRadius:d.vehicle.wheelRadius*Math.sqrt(s[1]*s[2])}}}
export const WHEEL_ROLES=['FL','FR','RL','RR'];
export const BONE_ROLES=[...WHEEL_ROLES,'STEERING','STEERING_L','STEERING_R'];
export const defaultBoneRig=()=>({mode:'auto',bindings:{},rollAxis:'X',steerAxis:'Y',steeringAxis:'Y',steeringRatio:3,steeringSign:1});
export function normalizeBoneRig(raw={}){const d=defaultBoneRig(),out={...d,mode:raw.mode==='manual'?'manual':'auto'};for(const [id,role] of Object.entries(raw.bindings||{}).slice(0,64))if(/^bone:[0-9.]+:[^\s]{1,240}$/.test(id)&&BONE_ROLES.includes(role))out.bindings[id]=role;for(const k of ['rollAxis','steerAxis','steeringAxis'])if(['X','Y','Z'].includes(raw[k]))out[k]=raw[k];out.steeringRatio=num(raw.steeringRatio,3,0,12);out.steeringSign=raw.steeringSign===-1?-1:1;return out}
export function normalizeVehicleFX(raw=[]){return (Array.isArray(raw)?raw:[]).slice(0,8).map((e,i)=>({id:typeof e?.id==='string'?e.id.slice(0,40):'fx'+i,point:vector(e?.point,[0,.3,-1]),bone:typeof e?.bone==='string'?e.bone.slice(0,260):'',enabled:e?.enabled!==false,...(typeof e?.idle==='boolean'?{idle:e.idle}:{}),rate:num(e?.rate,12,0,60),size:num(e?.size,.22,.02,2),life:num(e?.life,.9,.1,4),minSpeed:num(e?.minSpeed,.5,0,20),rise:num(e?.rise,.6,-2,5),preset:['smoke','dust','sparks'].includes(e?.preset)?e.preset:'smoke'}))}
import {normalizeObjectAnimation} from './object-animation-policy.mjs?v=0.4.47';
export function normalizeVehicleClips(raw={}){return Object.fromEntries(['idle','move',...['enter_fl','enter_fr','enter_rl','enter_rr'].filter(k=>typeof raw?.[k]==='string'&&raw[k])].map(k=>[k,typeof raw?.[k]==='string'?raw[k].slice(0,120):'']))}
export function normalizePossession(raw={}){
 const v=raw||{},preset=v.preset==='mounted'?'mounted':'vehicle',defaults={approach:[-1.4,0,0],seat:[0,.65,0],exit:[-1.4,0,0]},out={preset,approach:vector(v.approach,defaults.approach),seat:vector(v.seat,defaults.seat),exit:vector(v.exit,defaults.exit)};
 for(const [k,[d,a,b]] of Object.entries(COMMON_FIELDS))out[k]=num(v[k],d,a,b);
 for(const [key,fields] of [['vehicle',VEHICLE_FIELDS],['mounted',MOUNT_FIELDS]]){const src=v[key]||{},vals={};for(const [k,[d,a,b]] of Object.entries(fields))vals[k]=num(src[k],d,a,b);out[key]=vals}
 const slots={};for(const phase of POSSESSION_PHASES){const s=v.animations?.[phase];slots[phase]=typeof s==='string'&&/^[a-z][a-z0-9_]{0,47}$/.test(s)?s:preset+'_'+phase}out.animations=slots;const profiles=normalizeActorClipProfiles(v.actorClipProfiles);if(profiles.length)out.actorClipProfiles=profiles;
 out.wheels={};for(const [id,role] of Object.entries(v.wheels||{}).slice(0,64))if(/^[\d.]+:[\da-f]+$/.test(id)&&WHEEL_ROLES.includes(role))out.wheels[id]=role;
 for(const [k,[def,lo,hi]] of Object.entries(VEHICLE_DYNAMICS_FIELDS))out.vehicle[k]=num(v.vehicle?.[k],def,lo,hi);out.vehicle.dynamics=v.vehicle?.dynamics!==false;out.vehicle.autoPhysicsSleep=v.vehicle?.autoPhysicsSleep!==false;for(const k of ['assistEnabled','assistAutoBrake','assistAutoGear','assistCruise'])if(typeof v.vehicle?.[k]==='boolean')out.vehicle[k]=v.vehicle[k];for(const [k,d,lo,hi] of [['assistRadius',5,.5,20],['assistWeight',.65,0,1],['assistPullSpeed',3,.1,8],['assistResponse',5,.5,15],['assistSteerRate',100,5,360],['assistSteerLimit',32,1,65],['assistLookAhead',24,4,80],['assistCruiseSpeed',8,.5,40]])if(typeof v.vehicle?.[k]==='number')out.vehicle[k]=num(v.vehicle[k],d,lo,hi);if(v.vehicle?.actorHit&&typeof v.vehicle.actorHit==='object')out.vehicle.actorHit=normalizeActorHit(v.vehicle.actorHit);
 if(['directional','classic'].includes(v.vehicle?.controlMode))out.vehicle.controlMode=v.vehicle.controlMode;if(['legacy','box','circle','convex','exact'].includes(v.proxy))out.proxy=v.proxy;out.spinSign=v.spinSign===-1?-1:1;if(v.boneRig)out.boneRig=normalizeBoneRig(v.boneRig);if(Array.isArray(v.vehicleFX))out.vehicleFX=normalizeVehicleFX(v.vehicleFX);if(v.vehicleClips)out.vehicleClips=normalizeVehicleClips(v.vehicleClips);if(v.objectAnimation)out.objectAnimation=normalizeObjectAnimation(v.objectAnimation);if(preset==='vehicle'){const h=v.vehicleHorn;if(h&&typeof h==='object'){const n={};if(typeof h.enabled==='boolean')n.enabled=h.enabled;for(const [key,def,lo,hi] of [['radius',4,1,50],['chance',.7,0,1],['cooldown',2.2,2.2,10]])if(typeof h[key]==='number'&&Number.isFinite(h[key]))n[key]=num(h[key],def,lo,hi);if(Object.keys(n).length)out.vehicleHorn=n}out.entryDoors=normalizeEntryDoors({...v,...out});const sounds=normalizeVehicleSounds(v.vehicleSounds),sources=normalizeVehicleClipSources(v.vehicleClipSources);if(Object.keys(sounds).length)out.vehicleSounds=sounds;if(Object.keys(sources).length)out.vehicleClipSources=sources}out.mountClips={idle:typeof v.mountClips?.idle==='string'?v.mountClips.idle.slice(0,120):'',move:typeof v.mountClips?.move==='string'?v.mountClips.move.slice(0,120):''};return out
}
export function localPoint(o,row,point){
 const [rx,ry,rz]=(row?.rotation||[0,0,0]).map(a=>a*Math.PI/180),s=row?.scale||[1,1,1],a=(o.angle??ry)-ry;let [x,y,z]=point.map((v,i)=>v*s[i]);
 [x,y]=[x*Math.cos(rz)-y*Math.sin(rz),x*Math.sin(rz)+y*Math.cos(rz)];[x,z]=[x*Math.cos(ry)+z*Math.sin(ry),-x*Math.sin(ry)+z*Math.cos(ry)];[y,z]=[y*Math.cos(rx)-z*Math.sin(rx),y*Math.sin(rx)+z*Math.cos(rx)];
 const p=tiltVector([x*Math.cos(a)+z*Math.sin(a),y,-x*Math.sin(a)+z*Math.cos(a)],o.angle||0,o.terrainPitch||0,o.terrainRoll||0);return {x:o.x+p[0],y:(o.y||0)+p[1],z:o.z+p[2]}
}
export const angleDelta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
export const approachValue=(a,b,max)=>a+Math.sign(b-a)*Math.min(Math.abs(b-a),max);
// A continuous speed governor, not a brake pulse at the speed limit.
export function vehicleSpeedStep(old,target,v,dt,braking=false){
 if(braking)return approachValue(old,0,v.brake*dt);
 if(old*target<0)return approachValue(old,0,v.brake*dt);
 if(Math.abs(target)<Math.abs(old))return approachValue(old,target,v.drag*dt);
 const gap=Math.abs(target-old),direction=Math.sign(target-old),zone=Math.max(.15,Math.abs(target)*.12),rate=v.acceleration;
 if(gap<.0001)return target;
 const linearTime=Math.max(0,(gap-zone)/rate),linear=Math.min(dt,linearTime),rest=dt-linear,remaining=gap-linear*rate;
 const nextGap=remaining*Math.exp(-rate*rest/zone);
 return nextGap<.0001?target:target-direction*nextGap
}
// Independent Smart Mode steering slew rate; legacy vehicles inherit their manual rate until edited.
export function assistSteeringRate(v){return num(v.assistSteerRate,num(v.steerRate,100,5,360),5,360)}
export function assistSteeringLimit(v){return num(v.assistSteerLimit,num(v.steerAngle,32,1,65),1,65)}
export function driveStep(o,d,input,dt){
 const a=o.angle||0,blend=clamp(Number(input.assistBlend)||0,0,1),assistSteer=Number(input.assistSteer)||0,cap=Number.isFinite(input.assistSpeedCap)?Math.max(0,input.assistSpeedCap):Infinity,limitTarget=t=>Math.sign(t)*Math.min(Math.abs(t),cap),stepSpeed=(old,target,v)=>input.assistBrake===true&&Math.abs(old)>cap&&old*target>=0&&!input.vehicleBrake?approachValue(old,Math.sign(old)*Math.min(Math.abs(target),cap),v.brake*dt):vehicleSpeedStep(old,limitTarget(target),v,dt,input.vehicleBrake===true);
 if(d.preset==='vehicle'&&d.vehicle.controlMode!=='classic'&&input.vehicleReverse!==true){
  const v=d.vehicle,x=Number(input.x)||0,z=Number(input.z)||0,mag=Math.min(1,Math.hypot(x,z)),heading=Math.atan2(x,z),error=mag>.02?angleDelta(a,heading):0,old=o.driveSpeed||0;
  // Camera-relative movement intent, with a bounded yaw response at rest.
  const rate=(blend>0?v.steerRate*(1-blend)+assistSteeringRate(v)*blend:v.steerRate)*Math.PI/180,limit=v.steerAngle*Math.PI/180,smartLimit=assistSteeringLimit(v)*Math.PI/180,steer=approachValue(o.steer||0,clamp(error,-limit,limit)*(1-blend)+clamp(assistSteer,-smartLimit,smartLimit)*blend,rate*dt);
  const maxYaw=Math.min(rate,Math.max(rate*.35,Math.abs(old)/v.wheelbase*Math.tan(limit*(1-blend)+smartLimit*blend)));
  const playerYaw=clamp(error,-maxYaw*dt,maxYaw*dt),assistYaw=clamp(Math.max(0,old)/v.wheelbase*Math.tan(steer)*dt,-maxYaw*dt,maxYaw*dt),turn=playerYaw*(1-blend)+assistYaw*blend,angle=angleDelta(0,a+turn),remaining=Math.abs(angleDelta(angle,heading));
  const target=mag>.02?gearTarget(o,mag*v.maxSpeed,v.maxSpeed):0,aligned=old>.1||remaining<Math.PI/2;const speed=stepSpeed(old,aligned?target:0,v);
  return {angle,driveSpeed:speed,steer,dx:Math.sin(angle)*speed*dt,dz:Math.cos(angle)*speed*dt}
 }
 if(d.preset==='vehicle'){
  const v=d.vehicle,throttle=input.vehicleReverse===true?-1:clamp(input.z||0,-1,1),steering=-clamp(input.x||0,-1,1),target=throttle>=0?gearTarget(o,throttle*v.maxSpeed,v.maxSpeed):throttle*v.reverseSpeed,old=o.driveSpeed||0;
  // +Z is vehicle forward; driver's right is local -X in the right-handed world.
  const speed=stepSpeed(old,target,v),limit=v.steerAngle*Math.PI/180,smartLimit=assistSteeringLimit(v)*Math.PI/180,steer=approachValue(o.steer||0,steering*limit*(1-blend)+clamp(assistSteer,-smartLimit,smartLimit)*blend,(blend>0?v.steerRate*(1-blend)+assistSteeringRate(v)*blend:v.steerRate)*Math.PI/180*dt),delta=speed/v.wheelbase*Math.tan(steer)*dt,angle=angleDelta(0,a+delta);
  return {angle,driveSpeed:speed,steer,dx:Math.sin(a+delta*.5)*speed*dt,dz:Math.cos(a+delta*.5)*speed*dt}
 }
 const v=d.mounted,x=input.x||0,z=input.z||0,mag=Math.min(1,Math.hypot(x,z)),speed=approachValue(o.driveSpeed||0,mag*(input.walk?v.walkSpeed:v.maxSpeed),v.acceleration*dt),target=mag>.02?Math.atan2(x,z):a,angle=a+clamp(angleDelta(a,target),-v.turnRate*Math.PI/180*dt,v.turnRate*Math.PI/180*dt);
 return {angle,driveSpeed:speed,steer:0,dx:Math.sin(angle)*speed*dt,dz:Math.cos(angle)*speed*dt}
}
