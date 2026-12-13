// Proxy rest bounds center in yaw-zero, already scaled coordinates.
export function yawOffset(v,a=0){const c=Math.cos(a),s=Math.sin(a);return [v[0]*c+v[2]*s,v[1],-v[0]*s+v[2]*c]}
export function proxyPivot(shape,yaw=0,height=0){return shape?.min&&shape?.max?yawOffset(shape.min.map((v,i)=>(v+shape.max[i])*.5),-yaw):[0,height*.5,0]}
export function centeredOrigin(o,pivot,angle){const a=yawOffset(pivot,o.angle||0),b=yawOffset(pivot,angle);return {...o,x:o.x+a[0]-b[0],z:o.z+a[2]-b[2],angle}}
export function vehicleCenter(o,pivot=[0,0,0]){const v=yawOffset(pivot,o.angle||0);return {x:o.x+v[0],y:(o.y||0)+v[1],z:o.z+v[2]}}
export function centerTravel(a,b,pivot){const x=vehicleCenter(a,pivot),y=vehicleCenter(b,pivot);return {x:y.x-x.x,z:y.z-x.z}}
export function exactExitBlend(a,b,t){if(t>=1)return {...b};const f=Math.max(0,t),u=f*f*(3-2*f);return {x:a.x+(b.x-a.x)*u,y:a.y+(b.y-a.y)*u,z:a.z+(b.z-a.z)*u}}
