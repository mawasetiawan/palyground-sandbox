// Local opt-in recorder: sparse 250ms aggregates, bounded events, no raw source or identities.
export const ENTRY_METRICS=['frame','host-frame','entry-step','stage','path','free-point','loose-clear','transfer','project','nav-edge','budget-yield'];
export const ENTRY_EVENTS=['start','approach','enter','active','release','stage-missing','stage-ready','path-missing','path-ready','blocked','timeout','navigation-failed'];
const WINDOW=250,MAX_BUCKETS=480,MAX_EVENTS=1024;let capture=null,raf=0,lastFrame=0,scope=0;
const clock=()=>performance.now();
export function entryTraceActive(){return !!capture?.active}
export function entryTraceScope(){return !!capture?.active&&scope>0}
export function beginEntryScope(){if(!entryTraceActive())return null;scope++;return clock()}
export function endEntryScope(t){if(t===null)return;scope=Math.max(0,scope-1);entryMetric('entry-step',clock()-t)}
function bucket(){if(!capture?.active)return null;const i=Math.floor((clock()-capture.start)/WINDOW);if(i>=MAX_BUCKETS){stopEntryRecorder();return null}let row=capture.buckets[i];if(!row)capture.buckets[i]=row=new Map();return row}
export function entryMetric(name,ms=0,failed=false){const row=bucket();if(!row)return;const k=ENTRY_METRICS.indexOf(name);if(k<0)return;let a=row.get(k);if(!a)row.set(k,a=[0,0,0,0]);const us=Math.max(0,Math.round(ms*1000));a[0]++;a[1]+=us;a[2]=Math.max(a[2],us);a[3]+=failed?1:0}
export function entryEvent(p,name,a=0,b=0){if(!bucket())return;const k=ENTRY_EVENTS.indexOf(name);if(k<0)return;let id=capture.actors.get(p);if(id===undefined){id=++capture.actorCount;capture.actors.set(p,id)}if(capture.events.length>=MAX_EVENTS){capture.dropped++;return}capture.events.push([Math.round(clock()-capture.start),id,k,Math.round(a),Math.round(b)])}
function frame(t){if(!entryTraceActive())return;if(lastFrame)entryMetric('frame',t-lastFrame);lastFrame=t;if(entryTraceActive()&&typeof requestAnimationFrame==='function')raf=requestAnimationFrame(frame)}
export function startEntryRecorder(){stopEntryRecorder();capture={active:true,start:clock(),ended:null,buckets:[],events:[],actors:new WeakMap(),actorCount:0,dropped:0};lastFrame=0;if(typeof requestAnimationFrame==='function')raf=requestAnimationFrame(frame)}
export function stopEntryRecorder(){if(capture?.active){capture.ended=clock();capture.active=false}if(raf&&typeof cancelAnimationFrame==='function')cancelAnimationFrame(raf);raf=0}
export function entryRecorderReport(){if(!capture)return null;const rows=[];capture.buckets.forEach((row,i)=>{if(row.size)rows.push([i,...Array.from(row,([k,a])=>[k,...a])])});return {schema:'roundbox.entry-trace/1',build:'0.4.51-r8',active:capture.active,windowMs:WINDOW,durationMs:Math.min(120000,Math.round((capture.ended??clock())-capture.start)),metrics:ENTRY_METRICS,metricFields:['metric','calls','totalUs','maxUs','failed'],eventCodes:ENTRY_EVENTS,eventFields:['ms','actor','code','a','b'],actors:capture.actorCount,dropped:capture.dropped,buckets:rows,events:capture.events.slice()}}
export function downloadEntryRecorder(){const report=entryRecorderReport();if(!report)return null;const data=JSON.stringify(report),url=URL.createObjectURL(new Blob([data],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='roundbox-entry-trace-'+Date.now()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return data.length}
