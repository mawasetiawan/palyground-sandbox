// Host-local rest state; collision proxies remain active.
const states=new WeakMap(),rad=Math.PI/180,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),n=(x,d,a,b)=>Number.isFinite(x)?clamp(x,a,b):d;
export function sleepSettings(v={}){return {enabled:v.autoPhysicsSleep!==false,delay:n(v.sleepDelay,.5,.1,3),linear:n(v.sleepLinearThreshold,.02,.005,.2),angular:n(v.sleepAngularThreshold,.5,.1,5)*rad}}
export function wakeVehicle(o){states.delete(o)}
export function vehicleSleeping(o){return states.get(o)?.sleeping===true}
const pose=o=>[o.x,o.y||0,o.z,o.angle||0,o.terrainPitch||0,o.terrainRoll||0],diff=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
const speed=o=>Math.max(Math.hypot(o.vx||0,o.vy||0,o.vz||0),Math.hypot(o.inertiaX||0,o.inertiaZ||0),Math.abs(o.driveSpeed||0));
function matching(a,b){return a&&b&&a.length===b.length&&a.every((x,i)=>Math.abs(x-b[i])<=.012)}
export function vehicleSleepTick(o,v,dt,{active=false,refs=[],support}={}){
 const cfg=sleepSettings(v),p=pose(o),event=o.vehicleEvent?.seq||0,now=Math.max(0,dt||0);let st=states.get(o);
 if(!cfg.enabled||active||o.grounded!==true||o.exitBraking||Math.abs(o.impactYawRate||0)>cfg.angular||o.impactLock>0||speed(o)>cfg.linear||Math.hypot(o.pitchVelocity||0,o.rollVelocity||0)>cfg.angular||Math.hypot(o.bodyPitch||0,o.bodyRoll||0)>.005){wakeVehicle(o);return false}
 const key=[cfg.delay,cfg.linear,cfg.angular,v.staticFriction,v.slidingFriction,v.stickness,v.maxSlope,v.slopeContact,v.gravity,v.wheelbase,v.wheelRadius].join('|');
 if(st&&(st.event!==event||st.key!==key||refs.length!==st.refs.length||refs.some((x,i)=>x!==st.refs[i]))){wakeVehicle(o);return false}
 if(st?.sleeping){if(p.some((x,i)=>Math.abs(x-st.pose[i])>1e-7)){wakeVehicle(o);return false}st.check+=now;if(st.check+1e-9>=.25){st.check=0;if(!matching(st.support,support?.())){wakeVehicle(o);return false}}return true}
 if(!st){states.set(o,{event,key,refs,pose:p,elapsed:0,check:0,sleeping:false});return false}
 const translation=Math.hypot(p[0]-st.pose[0],p[1]-st.pose[1],p[2]-st.pose[2]),angular=Math.max(...p.slice(3).map((x,i)=>diff(x,st.pose[i+3])));st.pose=p;
 if(translation>Math.max(.002,cfg.linear*now)||angular>Math.max(.0005,cfg.angular*now)){st.elapsed=0;return false}
 st.elapsed+=now;if(st.elapsed+1e-9<cfg.delay)return false;const signature=support?.();if(!signature){st.elapsed=0;return false}
 st.support=signature;st.sleeping=true;st.check=0;for(const k of ['vx','vy','vz','inertiaX','inertiaZ','driveSpeed','impactYawRate','pitchVelocity','rollVelocity','bodyPitch','bodyRoll','steer','skid'])o[k]=0;return true
}
