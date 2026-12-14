// Surface navigation follows a physically supported floor and validates each swept edge.
export function surfaceEdge(a,b,project,safe,clear,r=.38){
 const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz),n=Math.max(1,Math.ceil(d/Math.max(.12,r*.65)));if(n>240)return false;let last=a;
 for(let i=1;i<=n;i++){const t=i/n,q={x:a.x+dx*t,y:last.y,z:a.z+dz*t},raw=project(q,last),list=Array.isArray(raw)?raw:raw?[raw]:[];let next=null;for(const v of list){const rise=v.y-last.y,run=Math.hypot(v.x-last.x,v.z-last.z);if(Math.abs(rise)>Math.max(.23,run*1.43+.04)||!safe(v))continue;if(clear(last,v)){next=v;break} // Short steps use an actual swept lift and horizontal transfer, not a wall bypass.
 if(Math.abs(rise)<=.23){const high=Math.max(last.y,v.y)+.012,lift={...last,y:high},across={...v,y:high};if(clear(last,lift)&&clear(lift,across)&&clear(across,v)){next=v;break}}
 }if(!next)return false;last=next}
 return Math.abs(last.y-b.y)<=.055&&safe(b)&&clear(last,b)
}
