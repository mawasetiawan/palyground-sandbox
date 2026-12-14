// Additive camera offset; never overwrite the user's manual zoom.
export function vehicleZoomOffset(current,active,speed,c,dt){
 const target=active&&c.vehicleZoomEnabled!==false?Math.max(0,c.vehicleZoomExtra)+Math.max(0,c.vehicleZoomSpeedExtra)*Math.min(1,Math.max(0,speed)/Math.max(.1,c.vehicleZoomReferenceSpeed)):0;
 const gain=1-Math.exp(-Math.max(.1,c.vehicleZoomResponse)*Math.max(0,dt));
 const next=current+(target-current)*gain;return Math.abs(next-target)<.001?target:next
}
