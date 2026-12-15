const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),num=(v,d,a,b)=>typeof v==='number'&&Number.isFinite(v)?clamp(v,a,b):d;
export function minimapSettings(raw={}){raw=raw||{};return {span:num(raw.span,100,12,400),fps:Math.round(num(raw.fps,8,2,15)),headingOnFoot:['north','player'].includes(raw.headingOnFoot)?raw.headingOnFoot:raw.heading==='player'?'player':'north',headingInVehicle:raw.headingInVehicle==='north'?'north':'player',actors:raw.actors!==false,vehicles:raw.vehicles!==false,roads:raw.roads!==false,buildings:raw.buildings!==false,props:raw.props!==false}}
export function minimapSpan(span,size){return clamp(span,Math.min(12,Math.max(1,size)),Math.max(1,Math.min(400,size)))}
export function minimapZoom(span,dir,size){return minimapSpan(span*Math.pow(1.25,dir),size)}
// World +Z is character forward at yaw 0; geographic north is -Z.
export function minimapPoint(x,z,cx,cz,span,up){const dx=x-cx,dz=z-cz,s=Math.sin(up),c=Math.cos(up);return {x:.5+(-dx*c+dz*s)/span,y:.5-(dx*s+dz*c)/span}}
export function minimapHeading(yaw,up){return Math.atan2(Math.sin(up-yaw),Math.cos(up-yaw))}

export function minimapOrientation(options,inVehicle=false){return (inVehicle?options.headingInVehicle:options.headingOnFoot)==='player'?'player':'north'}
export function minimapUp(options,inVehicle,yaw){return minimapOrientation(options,inVehicle)==='player'?(Number.isFinite(yaw)?yaw:0):Math.PI}
