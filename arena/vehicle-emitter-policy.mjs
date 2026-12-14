// Runtime mesh clearance, preserve authored marker. Choose nearest horizontal face.
export function smokeOutlet(p,min,max,clearance){const q=[...p],pad=Math.max(.001,clearance);if(![...p,...min,...max].every(Number.isFinite))return {point:q,direction:[0,0,-1]};const center=min.map((v,i)=>(v+max[i])/2),dir=[q[0]-center[0],0,q[2]-center[2]],faces=[{axis:0,sign:-1,value:min[0]-pad},{axis:0,sign:1,value:max[0]+pad},{axis:2,sign:-1,value:min[2]-pad},{axis:2,sign:1,value:max[2]+pad}];if(q[1]>=min[1]-pad&&q[1]<=max[1]+pad&&q[0]>=min[0]-pad&&q[0]<=max[0]+pad&&q[2]>=min[2]-pad&&q[2]<=max[2]+pad){const f=faces.sort((a,b)=>Math.abs(q[a.axis]-a.value)-Math.abs(q[b.axis]-b.value))[0];q[f.axis]=f.value;dir[0]=dir[2]=0;dir[f.axis]=f.sign}const n=Math.hypot(dir[0],dir[2]);return {point:q,direction:n>1e-6?dir.map(v=>v/n):[0,0,-1]}}
// Keep the authored marker; only the particle outlet is corrected, independently of physics.
export function emitterOutlet(p,min,max,clearance,preset='smoke'){
 if(preset==='smoke')return smokeOutlet(p,min,max,clearance);
 const q=[...p],pad=Math.max(.001,clearance);
 if(![...p,...min,...max].every(Number.isFinite)||!q.every((v,i)=>v>=min[i]-pad&&v<=max[i]+pad))return {point:q,direction:[0,0,0]};
 const faces=[{axis:0,sign:-1,value:min[0]-pad},{axis:0,sign:1,value:max[0]+pad},{axis:2,sign:-1,value:min[2]-pad},{axis:2,sign:1,value:max[2]+pad},{axis:1,sign:1,value:max[1]+pad}];
 const face=faces.sort((a,b)=>Math.abs(q[a.axis]-a.value)-Math.abs(q[b.axis]-b.value))[0],direction=[0,0,0];q[face.axis]=face.value;direction[face.axis]=face.sign;return {point:q,direction}
}
export function emitterCount(previous,rate,dt){if(!(rate>0))return {count:0,carry:0};const total=(previous??1)+Math.max(0,dt)*rate;return {count:Math.min(8,Math.floor(total)),carry:total-Math.floor(total)}}
