import {minimapSettings,minimapSpan,minimapZoom,minimapPoint,minimapHeading,minimapOrientation,minimapUp} from './minimap-policy.mjs?v=0.4.82';
import {createVectorIndex,advanceVectorIndex,visibleMapFeatures,vectorFeatures} from './minimap-vector.mjs?v=0.4.54';
export function createMinimap(panel,adapters={}){
 if(!panel)return {update(){},dispose(){}};
 const surface=panel.querySelector('.rb3-minimap-surface'),canvas=panel.querySelector('.rb3-minimap-markers'),slider=panel.querySelector('.rb3-minimap-zoom'),scale=panel.querySelector('.rb3-minimap-scale'),status=panel.querySelector('.rb3-minimap-status'),ctx=canvas.getContext('2d');
 let last=-Infinity,span=100,size=100,settingKey='',mapKey='',options=minimapSettings(),disposed=false,index=null,iterator=null,layoutRef=null,dataRef=null,building=false,ground='#35434b',failed=false,lastOrientation='';
 const abort=new AbortController(),signal=abort.signal;
 function syncZoom(){const min=Math.min(12,size),max=Math.min(400,size),value=Math.round(span);if(slider){if(slider.min!==String(min))slider.min=String(min);if(slider.max!==String(max))slider.max=String(max);if(slider.value!==String(value))slider.value=String(value);slider.disabled=max<=min;slider.setAttribute('aria-valuetext',value+' m')}if(scale.textContent!==value+' m')scale.textContent=value+' m'}
 function zoom(dir){span=minimapZoom(span,dir,size);syncZoom();last=-Infinity}
 slider?.addEventListener('input',e=>{e.stopPropagation();const n=Number(slider.value);if(Number.isFinite(n)){span=minimapSpan(n,size);syncZoom();last=-Infinity}},{signal});
 surface.addEventListener('wheel',e=>{e.preventDefault();e.stopPropagation();zoom(e.deltaY>0?1:-1)},{passive:false,signal});
 function draw(center,yaw,up,actors,vehicles,props,layout){
  const w=canvas.width,h=canvas.height,k=w/span,s=Math.sin(up),c=Math.cos(up);
  ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#20252d';ctx.fillRect(0,0,w,h);
  // Project packed world coordinates using one affine transform for all local paths.
  ctx.save();ctx.setTransform(-c*k,-s*k,s*k,-c*k,w/2+k*(c*center.x-s*center.z),h/2+k*(s*center.x+c*center.z));ctx.fillStyle=ground;ctx.fillRect(-size/2,-size/2,size,size);
  const rows=visibleMapFeatures(index,center.x,center.z,span,up),groups=new Map();
  for(const r of rows){if(r.kind==='road'&&!options.roads||r.kind==='building'&&!options.buildings)continue;const q=r.bounds;if(r.kind==='building'&&Math.max(q[2]-q[0],q[3]-q[1])*k<.65)continue;const key=r.kind+'|'+r.color+'|'+r.width+'|'+r.priority;let g=groups.get(key);if(!g)groups.set(key,g={kind:r.kind,color:r.color,width:r.width,priority:r.priority,rows:[]});g.rows.push(r)}
  const ordered=[...groups.values()].sort((a,b)=>(a.kind==='road'?1:0)-(b.kind==='road'?1:0)||a.priority-b.priority);
  for(const g of ordered){ctx.beginPath();for(const r of g.rows){const xy=r.xy;ctx.moveTo(xy[0]/4,xy[1]/4);for(let i=2;i<xy.length;i+=2)ctx.lineTo(xy[i]/4,xy[i+1]/4);if(g.kind==='building')ctx.closePath()}if(g.kind==='road'){ctx.strokeStyle=g.color;ctx.lineWidth=Math.max(.8/k,g.width||3.5);ctx.lineCap='round';ctx.lineJoin='round';ctx.stroke()}else{ctx.fillStyle=g.color;ctx.fill()}}
  ctx.restore();
  const dot=(p,color,car=false)=>{const q=minimapPoint(p.x,p.z,center.x,center.z,span,up);if(q.x<0||q.y<0||q.x>1||q.y>1)return;ctx.save();ctx.translate(q.x*w,q.y*h);ctx.fillStyle=color;ctx.strokeStyle='#1c2129';ctx.lineWidth=1.4;if(car){ctx.rotate(minimapHeading(p.angle||0,up));ctx.fillRect(-2.5,-4,5,8);ctx.strokeRect(-2.5,-4,5,8)}else{ctx.beginPath();ctx.arc(0,0,2.5,0,Math.PI*2);ctx.fill();ctx.stroke()}ctx.restore()};
  if(options.props)for(const p of props)dot(p,'#d9b78c');if(options.vehicles)for(const p of vehicles)dot(p,'#a7d8ff',true);if(options.actors)for(const p of actors)dot(p,p.aiSource?'#ded8bf':'#82edbd');
  ctx.save();ctx.translate(w/2,h/2);ctx.rotate(minimapHeading(yaw,up));ctx.beginPath();ctx.moveTo(0,-9);ctx.lineTo(6,6);ctx.lineTo(0,3);ctx.lineTo(-6,6);ctx.closePath();ctx.fillStyle='#ffd052';ctx.strokeStyle='#151b22';ctx.lineWidth=1.7;ctx.fill();ctx.stroke();ctx.restore()
 }
 function update(t,{active,center,yaw=0,inVehicle=false,sources=()=>({}),layout=null,dataset=null,mapSize=100,key=''}){
  if(disposed)return;panel.hidden=!active;if(!active||!center||!ctx||panel.dataset.rbLayoutHidden==='true'||!panel.getClientRects().length)return;
  const raw=panel.dataset.minimapOptions||'',nextKey=key+'|'+raw;if(nextKey!==settingKey){let data;try{data=JSON.parse(raw||'{}')}catch{data={}}options=minimapSettings(data);settingKey=nextKey;span=options.span;last=-Infinity}size=Math.max(1,mapSize||100);span=minimapSpan(span,size);syncZoom();
  if(key!==mapKey||layout!==layoutRef||dataset!==dataRef||!index||index.size!==size){mapKey=key;layoutRef=layout;dataRef=dataset;index=createVectorIndex(size);iterator=vectorFeatures(layout,dataset,adapters);building=true;failed=false;ground=layout?.gis||layout?.gisRef?adapters.gisSettings(layout?.gisSettings).terrainColor:'#35434b';last=-Infinity}
  // Bounded incremental indexing even on large GIS maps; no work when HUD hidden.
  if(failed)return;if(building)try{building=!advanceVectorIndex(index,iterator)}catch(e){failed=true;status.textContent='Minimap unavailable';console.warn('Minimap index',e);return}
  const orientation=minimapOrientation(options,inVehicle);if(orientation!==lastOrientation){last=-Infinity;lastOrientation=orientation}if(t-last<1000/options.fps)return;last=t;const up=minimapUp(options,inVehicle,yaw);
  try{const {actors=[],vehicles=[],props=[]}=sources(options);draw(center,yaw,up,actors,vehicles,props,layout);status.textContent=building?'Indexing map…':''}catch(e){failed=true;status.textContent='Minimap unavailable';console.warn('Minimap coordinates',e)}
 }
 function dispose(){disposed=true;abort.abort();index=iterator=layoutRef=dataRef=null;ctx?.clearRect(0,0,canvas.width,canvas.height);panel.hidden=true}
 return {update,dispose}
}
