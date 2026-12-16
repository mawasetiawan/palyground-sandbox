// Application-payload budgets, not Firebase billing measurements. Control-plane traffic is separate.
export const WORLD_INTERVAL_MS=500,WORLD_BYTES_PER_SEC=4096,WORLD_BURST_BYTES=98304,INPUT_INTERVAL_MS=250,INPUT_IDLE_MS=1000;
export function createWorldBudget({rate=WORLD_BYTES_PER_SEC,burst=WORLD_BURST_BYTES,interval=WORLD_INTERVAL_MS}={}){
 let tokens=burst,last=null,attempt=-Infinity;
 return {reset(){tokens=burst;last=null;attempt=-Infinity},permit({now,peers,allDirect,bytes}){
  if(peers<=0)return 'solo';if(allDirect)return 'direct';if(!Number.isFinite(now)||!Number.isFinite(bytes)||bytes<0)return 'invalid';
  if(last===null)last=now;const dt=Math.max(0,now-last);last=Math.max(last,now);tokens=Math.min(burst,tokens+dt*rate/1000);
  if(now-attempt<interval)return 'interval';const cost=(bytes+256)*Math.max(1,peers);
  if(cost>tokens)return 'budget';tokens-=cost;attempt=now;return 'send'
 },get remaining(){return Math.round(tokens)}}
}
export function createInputGate(){let last=-Infinity,signature=null;return {reset(){last=-Infinity;signature=null},permit(packet,now,direct){if(direct){last=-Infinity;signature=null;return false}const {seq,at,...stable}=packet,key=JSON.stringify(stable),age=now-last;if(age<INPUT_INTERVAL_MS||key===signature&&age<INPUT_IDLE_MS)return false;last=now;signature=key;return true}}}
export function createTrafficMeter(windowMs=5000){let rows=[];const trim=now=>{rows=rows.filter(r=>r.at>now-windowMs&&r.at<=now)};return {reset(){rows=[]},add(kind,bytes,now){if(!Number.isFinite(bytes)||bytes<0||!Number.isFinite(now))return;trim(now);const bucket=Math.floor(now/250)*250,tail=rows.at(-1);if(tail?.at===bucket)tail[kind]=(tail[kind]||0)+bytes;else rows.push({at:bucket,[kind]:bytes})},rates(now){trim(now);const out={cloudTxBps:0,cloudRxBps:0,directTxBps:0,directRxBps:0};for(const r of rows)for(const k of Object.keys(out))out[k]+=(r[k]||0)*1000/windowMs;for(const k of Object.keys(out))out[k]=Math.round(out[k]);return out}}}
