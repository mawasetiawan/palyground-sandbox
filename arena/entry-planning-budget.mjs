// Cooperative time budget per host tick; one atomic geometry check may overrun.
const ticks=new WeakMap(),frames=new WeakMap();
export function beginEntryPlanningFrame(w){frames.set(w,{used:0})}
export function endEntryPlanningFrame(w){frames.delete(w)}
export function entryPlanningSlice(w,run,clock=()=>performance.now()){let s=ticks.get(w);if(!s||s.tick!==w.tick){s={tick:w.tick,used:0};ticks.set(w,s)}const frame=frames.get(w);if(s.used>=6||(frame?.used||0)>=8)return {status:'yield'};const start=clock(),limit=Math.min(3,6-s.used,8-(frame?.used||0));let first=true;const canWork=()=>{if(first){first=false;return true}return clock()-start<limit};try{return run(canWork)}finally{const elapsed=Math.max(0,clock()-start);s.used+=elapsed;if(frame)frame.used+=elapsed}}
export function entryPoseChanged(a,b){return !a||Math.hypot(a.x-b.x,(a.y||0)-(b.y||0),a.z-b.z)>.10||Math.abs(Math.atan2(Math.sin((a.angle||0)-(b.angle||0)),Math.cos((a.angle||0)-(b.angle||0))))>.05||Math.abs((a.terrainPitch||0)-(b.terrainPitch||0))>.04||Math.abs((a.terrainRoll||0)-(b.terrainRoll||0))>.04}
