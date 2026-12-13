// Runtime transmission; authored speed, acceleration, brake and drag unchanged.
export const GEAR_RATIOS=Object.freeze([.22,.42,.62,.82,1]);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const gearNumber=o=>clamp(Math.floor(Number(o?.gear)||1),1,5);
export const gearLimit=(o,maxSpeed)=>Math.max(0,maxSpeed)*GEAR_RATIOS[gearNumber(o)-1];
export function gearTarget(o,target,maxSpeed){return target>0&&Number.isFinite(o?.gear)?Math.min(target,gearLimit(o,maxSpeed)):target}
export function resetGears(o,auto=false){o.gear=1;o.gearAuto=!!auto;o.gearReverse=false}
export const GEAR_ACTIONS=['gearUp','gearDown','gearMode'];
export const gearCounter=v=>Number.isFinite(Number(v))?clamp(Math.floor(Number(v)),0,1e9):0;
export function consumeGearActions(p,input,fresh,actions){for(const key of GEAR_ACTIONS){const old=gearCounter(p[key]),next=gearCounter(input[key]),delta=Math.max(0,next-old);actions[key]=fresh?Math.min(key==='gearMode'?1e9:5,delta):0;p[key]=Math.max(old,next)}}
export function updateGears(o,v,input,actions={},ai=false){if(!Number.isFinite(o.gear))resetGears(o,ai);o.gear=gearNumber(o);if(ai)o.gearAuto=true;else {
 if((Number(actions.gearMode)||0)%2===1)o.gearAuto=!o.gearAuto;
 const shift=clamp((Number(actions.gearUp)||0)-(Number(actions.gearDown)||0),-5,5);
 if(shift){o.gearAuto=false;o.gear=clamp(o.gear+shift,1,5)}
 }
 const reverse=input.vehicleReverse===true||v.controlMode==='classic'&&(Number(input.z)||0)<-.02;
 o.gearReverse=reverse||(o.driveSpeed||0)<-.05;
 if(!o.gearAuto||reverse||!Number.isFinite(v.maxSpeed)||v.maxSpeed<=0)return o.gear;
 const speed=Math.max(0,Number(o.driveSpeed)||0),demand=input.vehicleBrake?0:clamp(v.controlMode==='classic'?(Number(input.z)||0):Math.hypot(input.x||0,input.z||0),0,1)*v.maxSpeed;
 if(o.gear<5&&demand>gearLimit(o,v.maxSpeed)+.001&&speed>=gearLimit(o,v.maxSpeed)*.88)o.gear++;
 else while(o.gear>1){const lower=v.maxSpeed*GEAR_RATIOS[o.gear-2];if(speed<lower*.45||speed<lower*.70&&demand<=lower)o.gear--;else break}
 return o.gear
}
export function gearLabel(o){return (o?.gearReverse||o?.driveSpeed<-.05?'R':String(gearNumber(o)))+' · '+(o?.gearAuto?'AUTO':'MANUAL')}
