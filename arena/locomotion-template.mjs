import {GROUND_GAITS,publishedGait} from './published-gait-policy.mjs?v=0.4.77';
import {WALK_DIRECTIONS,directionalWalkRows} from './aim-walk.mjs?v=0.3.91';
// Skeleton-independent reusable locomotion graph.
import {playbackRule} from './animation-playback.mjs?v=0.3.45';
export const LOCOMOTION_TEMPLATE=Object.freeze({id:'roundbox-humanoid-v1',slots:Object.freeze(['idle','walk','run','sprint']),states:Object.freeze(['idle','walk','run','sprint','jump','fall','land','prone_idle','dash_loop','fly_idle','fly_move','hit','hit_reaction','charge','throw','pickup','interact','death'])});
const limit=(x,a,b)=>Math.min(b,Math.max(a,x));
export const locomotionState=s=>GROUND_GAITS.includes(s);
export function locomotionSpeed(input,c,multiplier=1){const m=Math.min(1,Math.hypot(Number(input?.x)||0,Number(input?.z)||0));return Math.max(0,m*(input?.sprint?(c.sprintSpeed||c.moveSpeed):input?.walk?c.walkSpeed:c.moveSpeed)*multiplier)}
export function speedWeights(speed,walkSpeed,runSpeed,available={idle:true,walk:true,run:true},sprintSpeed=runSpeed){
 const max=Math.max(.001,runSpeed),walk=limit(walkSpeed,0,max),s=limit(Number(speed)||0,0,Math.max(max,sprintSpeed)),points=[];
 if(available.idle)points.push({slot:'idle',at:0});if(available.walk)points.push({slot:'walk',at:walk});if(available.run&&(!available.walk||max-walk>.00001))points.push({slot:'run',at:max});if(available.sprint&&sprintSpeed>max+.00001)points.push({slot:'sprint',at:sprintSpeed});
 if(!points.length)return {};if(s<=points[0].at)return {[points[0].slot]:1};
 for(let i=1;i<points.length;i++)if(s<=points[i].at){const a=points[i-1],b=points[i],f=limit((s-a.at)/Math.max(.00001,b.at-a.at),0,1);return {[a.slot]:1-f,[b.slot]:f}}
 return {[points.at(-1).slot]:1}
}
export function locomotionTargets({speed,c,clips,map,auto,playback,layers,direction=0,walkLocked=false,sprinting=false}){
 const idle=publishedGait(clips,'idle'),walk=publishedGait(clips,'walk'),run=publishedGait(clips,'run'),sprint=publishedGait(clips,'sprint'),hasDirection=WALK_DIRECTIONS.some(d=>clips['RB_slot_'+d.id]),names={idle,walk:walk||(hasDirection?'@directional':null),run:walkLocked?null:run,sprint:!walkLocked&&sprinting?sprint:null};
 const max=walkLocked?c.walkSpeed:sprinting?Math.max(c.moveSpeed,c.sprintSpeed||c.moveSpeed):c.moveSpeed;
 const weights=speedWeights(Math.min(speed,max),c.walkSpeed,c.moveSpeed,names,c.sprintSpeed||c.moveSpeed),targets=[];
 for(const [slot,weight] of Object.entries(weights)){if(weight<=1e-6)continue;const name=names[slot],rule=playbackRule(playback,slot,layers,false);if(slot==='walk'&&hasDirection&&walkLocked){for(const row of directionalWalkRows(direction,clips,walk,k=>playbackRule(playback,k,layers,false)))targets.push({...row,weight:row.weight*weight});continue}if(name==='@directional'){for(const row of directionalWalkRows(0,clips,null,k=>playbackRule(playback,k,layers,false)))targets.push({...row,weight:row.weight*weight});continue}if(rule.mode!=='loop')return null;
 const reference=slot==='walk'?Math.max(.001,c.walkSpeed):slot==='sprint'?Math.max(.001,c.sprintSpeed||c.moveSpeed):Math.max(.001,c.moveSpeed),single=slot!=='idle'&&!(names.walk&&names.run),rate=rule.rate*(single?limit(speed/reference,.65,1.6):1);
 targets.push({key:'gait:'+name,name,slot,weight,rule:{...rule,rate},sync:slot!=='idle'})}
 return targets.length?targets:null
}
export function smoothWeight(current,target,dt,duration){if(duration<=0)return target;const n=current+(target-current)*(1-Math.exp(-4.605170186*Math.max(0,dt)/duration));return Math.abs(n-target)<.0001?target:n}
