// Runtime-only feedback. No authored settings, physics or network writes.
const running=o=>o?.state==='possessed'&&(!o.trafficRoute||o.trafficLOD===2);
export function vehicleSpeed(o){return Math.max(Math.hypot(o?.vx||0,o?.vz||0),running(o)?Math.abs(o?.driveSpeed||0):0)}
export function emitterActive(e,o){const s=vehicleSpeed(o);return running(o)&&o?.driverActive!==false&&!!e?.enabled&&e.rate>0&&s>=Math.max(0,e.minSpeed??.5)}
export function emitterRate(e,o){if(!running(o)||o?.driverActive===false||!e?.enabled||!(e.rate>0))return 0;if(emitterActive(e,o))return e.rate;if(e.preset==='smoke'&&e.idle!==false&&running(o))return Math.min(e.rate,Math.max(1,e.rate*.35));return 0}
export function impactFresh(e,prior,now){return !!e&&Number.isFinite(e.at)&&Number.isFinite(e.seq)&&e.at<=now+250&&now-e.at<=750&&(!prior||e.at!==prior.at||e.seq!==prior.seq)}
export function impactPoint(e){return Array.isArray(e?.point)&&e.point.length===3&&e.point.every(Number.isFinite)?e.point:null}
export function focusExtent(saved,distance){return Math.min(saved,Math.max(8,distance*.8+5))}
export function vehicleLoopKey(o){return o?.kind==='constraint'&&running(o)&&o.vehicleState?(vehicleSpeed(o)>.12?'vehicleMove':'vehicleIdle'):null}
export function vehicleTransition(o,old){if(!old)return [];const next=vehicleLoopKey(o),prev=vehicleLoopKey(old),events=[];if(o.trafficRoute&&old.trafficRoute&&o.trafficLOD!==old.trafficLOD)return events;if(next&&!prev)events.push('vehicleStart');if(!next&&prev)events.push('vehicleStop');if(next&&old.vehicleState!==o.vehicleState){if(o.vehicleState==='braking'&&vehicleSpeed(old)>.3)events.push('vehicleBrake');if(o.vehicleState==='skid')events.push('vehicleSkid');if(o.vehicleState==='reverse')events.push('vehicleReverse')}return events}
