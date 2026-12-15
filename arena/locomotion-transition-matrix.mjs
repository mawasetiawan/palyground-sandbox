// Locomotion visual transition permissions, independent of authoritative movement.
export const MATRIX_STATES=Object.freeze(['idle','walk','run','sprint','move','jump','fall','land','dash_loop','prone_idle','fly_idle','fly_move']);
export const MATRIX_LABELS={idle:'Idle',walk:'Walk',run:'Run',sprint:'Sprint',move:'Move fallback',jump:'Jump',fall:'Fall',land:'Land',dash_loop:'Dash',prone_idle:'Prone',fly_idle:'Fly Idle',fly_move:'Fly Move'};
const states=new Set(MATRIX_STATES),ground=new Set(['idle','walk','run','sprint','move']),flight=new Set(['fly_idle','fly_move']);
export const matrixKey=(a,b)=>'transition_'+a+'_'+b;
export const matrixCategory=s=>ground.has(s)?'Ground':flight.has(s)?'Fly':['jump','fall','land'].includes(s)?'Air':s==='dash_loop'?'Dash':'Prone';
export const isMatrixState=s=>states.has(s);
export function protectedEdge(a,b){return states.has(a)&&states.has(b)&&a!==b&&((!ground.has(a)&&b==='idle')||(a==='jump'&&['fall','land'].includes(b))||(a==='fall'&&b==='land'))}
export function sanitizeMatrixFields(v={}){const r={};if(typeof v.enabled==='boolean')r.enabled=v.enabled;if(typeof v.interruptible==='boolean')r.interruptible=v.interruptible;if(['any','grounded','air'].includes(v.condition))r.condition=v.condition;if(typeof v.minSpeed==='number'&&Number.isFinite(v.minSpeed))r.minSpeed=Math.max(0,Math.min(30,v.minSpeed));return r}
export function matrixEdge(cfg,a,b){const v=sanitizeMatrixFields(cfg?.[matrixKey(a,b)]),locked=protectedEdge(a,b);return {enabled:locked||v.enabled!==false,interruptible:locked||v.interruptible!==false,condition:locked?'any':v.condition||'any',minSpeed:locked?0:v.minSpeed||0,locked,custom:Object.keys(v).length>0}}
export function matrixAllows(cfg,a,b,env={}){if(a===b||!states.has(a)||!states.has(b))return true;const r=matrixEdge(cfg,a,b);return r.enabled&&(r.condition==='any'||r.condition==='grounded'&&env.grounded===true||r.condition==='air'&&env.grounded===false)&&(Number(env.speed)||0)>=r.minSpeed}
const dominant=rows=>rows.reduce((a,b)=>!a||b.weight>a.weight?b:a,null);
const normalized=rows=>{const sum=rows.reduce((n,r)=>n+r.weight,0);return sum?rows.map(r=>({...r,weight:r.weight/sum})):[]};
// Resolve a shortest allowed route only through compatible ground or flight poses.
// Intermediate nodes require a real available clip; no fabricated state or physics write.
export function matrixRoute(cfg,from,to,env,resolve){
 const candidates=ground.has(to)?['walk','idle','run','sprint','move']:flight.has(to)?['fly_idle','fly_move']:[];
 const queue=[[from]],seen=new Set([from]);while(queue.length){const path=queue.shift(),a=path.at(-1);
  if(a!==from&&matrixAllows(cfg,a,to,env))return [...path,to];
  for(const b of candidates){if(b===to||seen.has(b)||!matrixAllows(cfg,a,b,env)||!resolve(b)?.length)continue;seen.add(b);queue.push([...path,b])}
 }return null
}
export function createMatrixGate(){
 let accepted=null,previous=[],pendingRoute=null,last=null,counts={};
 function reset(){accepted=null;previous=[];pendingRoute=null;last=null;counts={}}
 function update(targets,ctx,active){
  const raw=ctx.state,env=ctx.matrixEnv||{},cfg=ctx.config||{},resolve=ctx.resolveState||(()=>null);
  const main=dominant(targets),requested=ctx.walkLock&&raw==='walk'?'walk':ground.has(raw)&&main&&ground.has(main.slot)?main.slot:raw;
  let next=requested,rows=targets,status='allowed',route=null;const from=accepted;
  const choose=state=>{const existing=targets.filter(t=>t.slot===state);return existing.length?normalized(existing):resolve(state)};
  if(from&&from!==requested&&states.has(from)&&states.has(requested)){
   const direct=matrixAllows(cfg,from,requested,env);
   if(active&&pendingRoute===requested){next=from;rows=previous;status='routing-wait'}
   else if(active&&matrixEdge(cfg,active.from,active.to).interruptible===false&&!protectedEdge(from,requested)){next=from;rows=previous;status='waiting'}
   else if(!direct){
    route=matrixRoute(cfg,from,requested,env,choose);
    if(route){next=route[1];rows=choose(next)||previous;pendingRoute=requested;status='routed'}
    else{next=from;rows=previous;status='blocked';pendingRoute=null}
   }else pendingRoute=null;
  }else pendingRoute=null;
  // A blocked secondary gait clip may not sneak into the blendspace via analog weights.
  if(ground.has(next)&&rows.length&&rows.every(t=>ground.has(t.slot))){
   const filtered=rows.filter(t=>matrixAllows(cfg,next,t.slot,env)&&(!from||!ground.has(from)||from===next||matrixAllows(cfg,from,t.slot,env)||t.slot===next));
   if(filtered.length)rows=normalized(filtered);else rows=choose(next)||previous;
  }
  if(!rows.length){rows=targets;next=requested;status='missing-clip-fallback'}
  if(from&&from!==next){const k=matrixKey(from,next);counts[k]=(counts[k]||0)+1}
  if(from!==requested||status!=='allowed'||!last||last.requested!==requested)last={from,requested,accepted:next,status,route};
  accepted=next;previous=rows;return {targets:rows,state:next,rule:dominant(rows)?.rule||ctx.rule,decision:{from,requested,accepted:next,status,route}}
 }
 return {update,reset,diagnostics:()=>({accepted,last,counts:{...counts}})}
}
export function validateMatrix(cfg){const issues=[];for(const a of MATRIX_STATES){const peers=MATRIX_STATES.filter(b=>b!==a);if(!peers.some(b=>matrixEdge(cfg,a,b).enabled))issues.push(a+' has no outgoing edge');if(!peers.some(b=>matrixEdge(cfg,b,a).enabled))issues.push(a+' has no incoming edge')}
 const reach=start=>{const seen=new Set([start]),q=[start];while(q.length){const a=q.shift();for(const b of MATRIX_STATES)if(!seen.has(b)&&matrixEdge(cfg,a,b).enabled){seen.add(b);q.push(b)}}return seen};
 const fromIdle=reach('idle');for(const a of MATRIX_STATES){if(!fromIdle.has(a))issues.push(a+' unreachable from Idle');if(!reach(a).has('idle'))issues.push(a+' cannot return to Idle')}
 const cond=MATRIX_STATES.flatMap(a=>MATRIX_STATES.filter(b=>a!==b&&matrixEdge(cfg,a,b).enabled&&(matrixEdge(cfg,a,b).condition!=='any'||matrixEdge(cfg,a,b).minSpeed>0)).map(b=>a+' → '+b));if(cond.length)issues.push(cond.length+' conditional edges: reachability assumes conditions can be met.');return issues}
