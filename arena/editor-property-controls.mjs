// Viewport point selection is in screen pixels, independent of zoom and actor scale.
export function pickRoutePoint(candidates,x,y,radius=12){let best=null;for(const p of candidates){if(!Number.isFinite(p.x)||!Number.isFinite(p.y)||!Number.isFinite(p.depth)||p.depth< -1||p.depth>1)continue;const d=Math.hypot(p.x-x,p.y-y);if(d>radius)continue;if(!best||d<best.d-0.01||Math.abs(d-best.d)<=.01&&p.depth<best.depth)best={...p,d}}return best}
export function routePointValue(p,previous){return previous.map((v,i)=>Number.isFinite(p[i])?Math.round(Math.max(-1000,Math.min(1000,p[i]))*1000)/1000:v)}
export function removeRoutePoint(row,index){if(!row||row.type!=='route'||row.points.length<=2||!Number.isInteger(index)||index<0||index>=row.points.length)return false;row.points.splice(index,1);if(row.points.length<3)row.closed=false;return true}
export function usePropertySlider(lo,hi,step,{axis=false,large=false}={}){return !axis&&!large&&Number.isFinite(lo)&&Number.isFinite(hi)&&Number.isFinite(step)&&step>0&&hi>lo&&hi-lo<=720}
export function paintPropertyRange(range){const lo=Number(range.min),hi=Number(range.max);range.style.setProperty('--rb-range-fill',Math.max(0,Math.min(100,(Number(range.value)-lo)/Math.max(1e-12,hi-lo)*100))+'%')}
export function propertyValue(raw,old,lo,hi){if(String(raw).trim()===''||!Number.isFinite(Number(raw)))return old;return Math.max(lo,Math.min(hi,Number(raw)))}

export function transformSliderBounds(value,lo,hi,step){
 if(hi-lo<=720)return [lo,hi];
 const half=Math.max(step*10,Math.min(100,(hi-lo)/2)),v=Math.max(lo,Math.min(hi,value));let a=Math.max(lo,v-half),b=Math.min(hi,v+half);
 if(b-a<half){a=Math.max(lo,b-half);b=Math.min(hi,a+half)}
 return [a,b]
}
export function uniformScaleValue(scale){return Math.cbrt(scale.reduce((n,v)=>n*Math.max(.01,Math.min(50,Number(v)||1)),1))}
export function resizeUniformScale(scale,target){const a=scale.map(v=>Math.max(.01,Math.min(50,Number(v)||1))),base=uniformScaleValue(a),factor=Math.max(.01/Math.min(...a),Math.min(50/Math.max(...a),target/base));return a.map(v=>Math.max(.01,Math.min(50,v*factor)))}
