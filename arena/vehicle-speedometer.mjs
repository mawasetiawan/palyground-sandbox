import {gearNumber} from './vehicle-gears.mjs?v=0.4.14';
// Pure presentation: counts authoritative occupied seats, never reservations.
const CX=118,CY=111,R=87,START=Math.PI,END=Math.PI*1.79;
const point=(r,a)=>[CX+r*Math.cos(a),CY+r*Math.sin(a)];
const end=point(R,END),ARC='M 31 111 A 87 87 0 0 1 '+end.map(n=>n.toFixed(3)).join(' ');
let serial=0;
export function speedometerMarkup(id='rb3-speed-'+(++serial)){
 const dividers=Array.from({length:7},(_,i)=>{const a=START+(i+1)*(END-START)/8,p=point(R-9,a),q=point(R+9,a);return '<line x1="'+p[0].toFixed(3)+'" y1="'+p[1].toFixed(3)+'" x2="'+q[0].toFixed(3)+'" y2="'+q[1].toFixed(3)+'"/>'}).join('');
 return '<svg class="rb3-speed-arc" viewBox="0 0 248 144" aria-hidden="true"><defs><linearGradient id="'+id+'" gradientUnits="userSpaceOnUse" x1="31" y1="0" x2="205" y2="0"><stop offset="0%" stop-color="#ffdf43"/><stop offset="70%" stop-color="#ffd33b"/><stop offset="100%" stop-color="#ffae32"/></linearGradient></defs><path class="rb3-speed-outline" d="'+ARC+'"/><path class="rb3-speed-track" d="'+ARC+'"/><path class="rb3-speed-fill" d="'+ARC+'" stroke="url(#'+id+')" pathLength="100" stroke-dasharray="0 100"/><g class="rb3-speed-dividers">'+dividers+'</g><g class="rb3-speed-reverse"><rect class="rb3-speed-slot" x="5" y="99" width="49" height="33" rx="16.5"/><text x="29.5" y="115.5">R</text></g><g class="rb3-speed-transmission"><rect class="rb3-speed-slot" x="163" y="41" width="53" height="34" rx="17"/><text class="rb3-speed-gear-number" x="189.5" y="58">1</text></g><text class="rb3-speed-value" x="112" y="109"><tspan class="rb3-speed-number">0</tspan><tspan class="rb3-speed-unit" dx="4">km/h</tspan></text><text class="rb3-speed-mode" x="112" y="129">MANUAL</text><g class="rb3-speed-people"><circle cx="181" cy="92" r="6.3"/><path d="M 170 108 L 170 104 Q 170 99 176 98 L 186 98 Q 192 99 192 104 L 192 108 Z"/><text class="rb3-speed-people-count" x="204" y="108">0</text><text class="rb3-speed-people-label" x="193" y="129">orang</text></g></svg>';
}
export function seatedVehicleCount(car,players,itemId){
 if(!car||!players||!itemId)return 0;
 const ids=new Set([car.useBy,...Object.values(car.seatClaims||{})].filter(Boolean));
 let n=0;for(const id of ids){const p=players[id],s=p?.possession;if(p?.hp>0&&s?.itemId===itemId&&s.phase==='active'&&(car.useBy===id||car.seatClaims?.[s.doorId]===id))n++}return n
}
export function speedometerState(car,vehicle,shownSpeed,people=0){
 const speed=Number.isFinite(shownSpeed)?Math.max(0,shownSpeed):0,reverse=!!car?.gearReverse||(car?.driveSpeed||0)<-.05,max=reverse?vehicle?.reverseSpeed:vehicle?.maxSpeed;
 return {speed:String(Math.round(speed*3.6)),fill:(Math.max(0,Math.min(100,speed/Math.max(.1,Number(max)||.1)*100))).toFixed(2)+' 100',gear:String(gearNumber(car)),reverse,mode:car?.assistHeld?'SMART':car?.gearAuto?'AUTO':'MANUAL',people:String(Math.max(0,Math.floor(Number(people)||0)))};
}
export function bindSpeedometer(element){
 element.innerHTML=speedometerMarkup();
 const fill=element.querySelector('.rb3-speed-fill'),speed=element.querySelector('.rb3-speed-number'),gear=element.querySelector('.rb3-speed-gear-number'),reverse=element.querySelector('.rb3-speed-reverse'),mode=element.querySelector('.rb3-speed-mode'),people=element.querySelector('.rb3-speed-people-count');
 let last=null;
 return (car,vehicle,shownSpeed,count=0)=>{const next=speedometerState(car,vehicle,shownSpeed,count);if(next.fill!==last?.fill)fill.setAttribute('stroke-dasharray',next.fill);if(next.speed!==last?.speed)speed.textContent=next.speed;if(next.gear!==last?.gear)gear.textContent=next.gear;if(next.reverse!==last?.reverse)reverse.classList.toggle('is-active',next.reverse);if(next.mode!==last?.mode)mode.textContent=next.mode;if(next.people!==last?.people)people.textContent=next.people;if(next.speed!==last?.speed||next.gear!==last?.gear||next.reverse!==last?.reverse||next.mode!==last?.mode||next.people!==last?.people)element.setAttribute('aria-label',next.speed+' km/h, gear '+next.gear+', '+next.mode+(next.reverse?', reverse':'')+', '+next.people+' orang');last=next;return next}
}
