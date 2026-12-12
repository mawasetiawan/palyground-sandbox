// Scoped inspector layout: do not inherit the window's vertical label direction.
// Same 42:58 sizing contract as PROGRESS_0.3.79, including modal mode.
import {blendAlpha} from './animation-transition-rules.mjs?v=0.3.88';
export function matrixInspectorField(name,control){
 const row=document.createElement('label'),label=document.createElement('span');row.className='rb3-matrix-inspector-field';label.textContent=name;
 row.style.cssText='display:grid;grid-template-columns:minmax(0,42fr) minmax(0,58fr);flex-direction:row;align-items:center;column-gap:6px;row-gap:0;min-width:0;width:100%;box-sizing:border-box;text-align:left;margin:0;font-size:11px;line-height:1.25;color:#cbd5e1';
 label.style.cssText='min-width:0;text-align:left;overflow-wrap:anywhere;word-break:normal';
 control.style.cssText=control.type==='checkbox'?'width:30px;max-width:100%;min-width:30px;height:17px;justify-self:end;margin:0;box-sizing:border-box;cursor:pointer;accent-color:#eac369':'width:100%;max-width:100%;min-width:0;box-sizing:border-box;justify-self:stretch;margin:0;min-height:25px;padding:3px 6px;border:1px solid #ffffff20;border-radius:5px;background:#111722;color:#e7edf5;font:11px system-ui';
 row.append(label,control);return row
}
export function matrixBlendGraph(curve,duration){
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 320 70');svg.setAttribute('preserveAspectRatio','none');svg.setAttribute('role','img');svg.setAttribute('aria-label','Incoming animation weight, '+curve+', '+duration.toFixed(2)+' seconds');svg.style.cssText='display:block;width:100%;height:70px;min-width:0;background:#151b26;border-radius:5px';
 const add=(tag,attrs,text)=>{const node=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))node.setAttribute(k,String(v));if(text!=null)node.textContent=text;svg.append(node);return node};
 for(const x of [10,85,160,235,310])add('line',{x1:x,x2:x,y1:7,y2:53,stroke:'#ffffff15'});
 for(const y of [7,30,53])add('line',{x1:10,x2:310,y1:y,y2:y,stroke:'#ffffff15'});
 const d=duration===0?'M10 53 L10 7 H310':Array.from({length:65},(_,i)=>{const u=i/64;return (i?'L':'M')+(10+300*u).toFixed(2)+' '+(53-46*blendAlpha(u,curve)).toFixed(2)}).join(' ');
 add('path',{d,stroke:'#eac369','stroke-width':2,fill:'none','vector-effect':'non-scaling-stroke','stroke-linejoin':'round'});
 add('text',{x:10,y:65,fill:'#a9b4c5','font-size':9},'0 s');add('text',{x:310,y:65,fill:'#a9b4c5','font-size':9,'text-anchor':'end'},duration.toFixed(2)+' s');return svg
}
