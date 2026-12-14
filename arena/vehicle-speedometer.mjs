import {gearNumber} from './vehicle-gears.mjs?v=0.4.14';
// Pure HUD presentation; never mutate chassis, transmission or authored settings.
const ARC='M 28 96 A 82 82 0 0 1 192 96';
let serial=0;
export function speedometerMarkup(id='rb3-speed-'+(++serial)){
 const dividers=Array.from({length:7},(_,i)=>{const a=Math.PI+(i+1)*Math.PI/8,c=Math.cos(a),s=Math.sin(a);return '<line x1="'+(110+c*73).toFixed(3)+'" y1="'+(96+s*73).toFixed(3)+'" x2="'+(110+c*91).toFixed(3)+'" y2="'+(96+s*91).toFixed(3)+'"/>'}).join('');
 return '<svg class="rb3-speed-arc" viewBox="0 0 220 125" aria-hidden="true"><defs><linearGradient id="'+id+'" gradientUnits="userSpaceOnUse" x1="28" y1="0" x2="192" y2="0"><stop offset="0%" stop-color="#ffde43"/><stop offset="50%" stop-color="#ffad32"/><stop offset="100%" stop-color="#ff6422"/></linearGradient></defs><path class="rb3-speed-outline" d="'+ARC+'"/><path class="rb3-speed-track" d="'+ARC+'"/><path class="rb3-speed-fill" d="'+ARC+'" stroke="url(#'+id+')" pathLength="100" stroke-dasharray="0 100"/><g class="rb3-speed-dividers">'+dividers+'</g><g class="rb3-speed-reverse"><rect class="rb3-speed-slot" x="4" y="88" width="44" height="28" rx="14"/><text x="26" y="102">R</text></g><g class="rb3-speed-transmission"><rect class="rb3-speed-slot" x="172" y="88" width="44" height="28" rx="14"/><text class="rb3-speed-gear-number" x="194" y="102">1</text></g><text class="rb3-speed-value" x="110" y="99"><tspan class="rb3-speed-number">0</tspan><tspan class="rb3-speed-unit" dx="4">km/h</tspan></text><text class="rb3-speed-mode" x="110" y="115">MANUAL</text></svg>';
}
export function speedometerState(car,vehicle,shownSpeed){
 const speed=Number.isFinite(shownSpeed)?Math.max(0,shownSpeed):0,reverse=!!car?.gearReverse||(car?.driveSpeed||0)<-.05,max=(car?.driveSpeed||0)<0?vehicle?.reverseSpeed:vehicle?.maxSpeed;
 return {speed:String(Math.round(speed*3.6)),fill:(Math.max(0,Math.min(100,speed/Math.max(.1,Number(max)||.1)*100))).toFixed(2)+' 100',gear:String(gearNumber(car)),reverse,mode:car?.assistHeld?'SMART':car?.gearAuto?'AUTO':'MANUAL'};
}
export function bindSpeedometer(element){
 element.innerHTML=speedometerMarkup();
 const fill=element.querySelector('.rb3-speed-fill'),speed=element.querySelector('.rb3-speed-number'),gear=element.querySelector('.rb3-speed-gear-number'),reverse=element.querySelector('.rb3-speed-reverse'),mode=element.querySelector('.rb3-speed-mode');
 let last=null;
 return (car,vehicle,shownSpeed)=>{const next=speedometerState(car,vehicle,shownSpeed);if(next.fill!==last?.fill)fill.setAttribute('stroke-dasharray',next.fill);if(next.speed!==last?.speed)speed.textContent=next.speed;if(next.gear!==last?.gear)gear.textContent=next.gear;if(next.reverse!==last?.reverse)reverse.classList.toggle('is-active',next.reverse);if(next.mode!==last?.mode)mode.textContent=next.mode;if(next.speed!==last?.speed||next.gear!==last?.gear||next.reverse!==last?.reverse||next.mode!==last?.mode)element.setAttribute('aria-label',next.speed+' km/h, gear '+next.gear+', '+next.mode+(next.reverse?', reverse':''));last=next;return next}
}
