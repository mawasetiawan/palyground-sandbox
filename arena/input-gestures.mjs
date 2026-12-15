// Shared physical key, independent tap / double tap / hold bindings.
export const KEY_BEHAVIORS=Object.freeze({keyForward:'hold',keyBack:'hold',keyLeft:'hold',keyRight:'hold',keyInteract:'tap',keyAttack:'hold',keyOrbit:'hold',keyJump:'tap',keyWalk:'tap',keySprint:'hold',keyProne:'hold',keyFlyUp:'hold',keyFlyDown:'hold',keyDash:'tap'});
export const VEHICLE_BINDINGS=Object.freeze({keyVehicleForward:['KeyW','hold','Accelerate / forward'],keyVehicleBack:['KeyS','hold','Move down / classic reverse'],keyVehicleReverse:['KeyQ','hold','Reverse gear'],keyVehicleLeft:['KeyA','hold','Steer left'],keyVehicleRight:['KeyD','hold','Steer right'],keyVehicleBrake:['Space','hold','Brake'],keyVehicleEnter:['KeyE','tap','Enter vehicle'],keyVehicleExit:['KeyE','tap','Exit / cancel vehicle'],keyVehicleGearUp:['AltLeft','tap','Gear up'],keyVehicleGearDown:['ControlLeft','tap','Gear down'],keyVehicleAssist:['ShiftLeft','hold','Drive Assist'],keyVehicleHorn:['KeyH','tap','Horn / invite passenger'],keyVehicleRadioPower:['KeyK','tap','Radio on / off'],keyVehicleRadioPrev:['KeyJ','tap','Radio previous channel'],keyVehicleRadioNext:['KeyL','tap','Radio next channel'],keyVehicleRadioVolumeDown:['KeyU','tap','Radio volume down'],keyVehicleRadioVolumeUp:['KeyI','tap','Radio volume up']});
export const VEHICLE_KEYS=Object.keys(VEHICLE_BINDINGS),PAWN_KEYS=Object.keys(KEY_BEHAVIORS),INPUT_KEYS=[...PAWN_KEYS,...VEHICLE_KEYS],GESTURES=['tap','double','hold'];
export const VEHICLE_DEFAULTS=Object.fromEntries(VEHICLE_KEYS.map(k=>[k,VEHICLE_BINDINGS[k][0]]));
const vehicleDriveKeys=VEHICLE_KEYS.filter(k=>k!=='keyVehicleEnter');
export const sharedVehicleEnter=c=>c.keyVehicleEnter===c.keyInteract&&behaviors(c.inputBehaviors).keyVehicleEnter===behaviors(c.inputBehaviors).keyInteract;
export const vehicleStyle=(c,d)=>['classic','directional'].includes(c.vehicleControlMode)?c.vehicleControlMode:d?.vehicle?.controlMode||'directional';
export function contextBindings(c,context,flight=false){
 const ids=context==='vehicle'?['keyOrbit',...vehicleDriveKeys]:context==='vehicle-transition'?['keyOrbit','keyVehicleExit']:context==='mounted'?PAWN_KEYS.filter(k=>!['keyAttack','keyDash','keySprint','keyProne','keyFlyUp','keyFlyDown'].includes(k)):[...PAWN_KEYS.filter(k=>flight||!['keyFlyUp','keyFlyDown'].includes(k)),'keyVehicleEnter'];
 const allowed=new Set(ids);return {...c,...Object.fromEntries(INPUT_KEYS.filter(k=>!allowed.has(k)).map(k=>[k,'']))}
}
export function movementAxes(x,z,yaw,classic=false){const clamp=v=>Math.max(-1,Math.min(1,Number(v)||0));x=clamp(x);z=clamp(z);if(classic)return {x,z:-z};const len=Math.max(1,Math.hypot(x,z));return {x:(x*Math.cos(yaw)+z*Math.sin(yaw))/len,z:(-x*Math.sin(yaw)+z*Math.cos(yaw))/len}}
export function wireMovement(x,z,vehicleDriving=false){const clamp=v=>Math.max(-1,Math.min(1,Number(v)||0));x=clamp(x);z=clamp(z);const len=vehicleDriving?1:Math.max(1,Math.hypot(x,z));return {x:x/len,z:z/len}}
export function vehicleAxes(down,joystick={x:0,z:0}){
 const forward=!!down('keyVehicleForward'),back=!!down('keyVehicleBack'),reverse=!!down('keyVehicleReverse'),brake=!!down('keyVehicleBrake'),clamp=x=>Math.max(-1,Math.min(1,x));
 return {x:clamp(Number(!!down('keyVehicleRight'))-Number(!!down('keyVehicleLeft'))+(joystick.x||0)),z:reverse?1:forward&&back?0:clamp(Number(back)-Number(forward)+(joystick.z||0)),reverse,brake}
}
export function normalizeVehicleBindings(c,raw){
 const modes=behaviors(c.inputBehaviors),used=new Set([c.keyOrbit]);
 for(const k of vehicleDriveKeys)if(validKey(raw[k]||'')){c[k]=raw[k];used.add(c[k])}
 for(const k of vehicleDriveKeys){if(validKey(raw[k]||''))continue;const wanted=k==='keyVehicleExit'?c.keyInteract:VEHICLE_DEFAULTS[k];c[k]=[wanted,VEHICLE_DEFAULTS[k],...(k==='keyVehicleBack'?['ArrowDown']:[]),'KeyQ','KeyF','KeyR','KeyT','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftRight','ControlRight','AltRight','Digit8','Digit9'].find(x=>validKey(x)&&!used.has(x));used.add(c[k]);}
 if(!validKey(raw.keyVehicleEnter||'')){c.keyVehicleEnter=c.keyInteract;modes.keyVehicleEnter=modes.keyInteract}else c.keyVehicleEnter=raw.keyVehicleEnter;
 if(!validKey(raw.keyVehicleExit||''))modes.keyVehicleExit='tap';modes.keyVehicleAssist='hold';
 c.inputBehaviors=JSON.stringify(modes);
 if(!['perVehicle','classic','directional'].includes(c.vehicleControlMode))c.vehicleControlMode='perVehicle';return c;
}
export function vehicleInputNotice(c){const style=c.vehicleControlMode,back=c.keyVehicleBack,reverse=c.keyVehicleReverse;return (style==='classic'?'Classic: Back and Reverse gear both reverse; A/D steer relative to chassis.':style==='directional'?'Directional: W/A/S/D follow camera; Reverse gear backs along chassis heading.':'Use saved vehicle style: Directional follows camera; Classic uses throttle/steer.')+(back!=='KeyS'&&reverse==='KeyS'?' Existing Reverse=S retained. Set Reverse=Q then Back=S to restore WASD.':'')+(back===reverse?' Conflict: Back and Reverse share a key; remap one.':'')}
export const validKey=k=>/^(Key[A-Z]|Digit[0-9]|Arrow(Up|Down|Left|Right)|Space|Shift(Left|Right)|Control(Left|Right)|Alt(Left|Right)|Mouse[0-4])$/.test(k);
export function behaviors(raw){let a=raw;try{if(typeof a==='string')a=JSON.parse(a)}catch{a={}}return Object.fromEntries(INPUT_KEYS.map(k=>[k,k==='keySprint'||k==='keyProne'?'hold':GESTURES.includes(a?.[k])?a[k]:(KEY_BEHAVIORS[k]||VEHICLE_BINDINGS[k]?.[1])]))}
export function bindingConflict(cfg,key,code,mode){
 const modes=behaviors(cfg.inputBehaviors),contexts=k=>k==='keyOrbit'?['pawn','vehicle']:k==='keyVehicleEnter'?['pawn']:VEHICLE_KEYS.includes(k)?['vehicle']:['pawn'];
 return INPUT_KEYS.find(k=>k!==key&&cfg[k]===code&&contexts(k).some(x=>contexts(key).includes(x))&&
 !([k,key].includes('keyInteract')&&[k,key].includes('keyVehicleEnter')&&modes[k]===mode)&&
 (contexts(k).includes('vehicle')&&contexts(key).includes('vehicle')||modes[k]===mode))||'';
}
export function createGestures(config,start,end,clock=()=>performance.now()){
 const keys=new Map(),active=new Set(),pulses=new Map(),holdMs=230,doubleMs=280;
 const on=(id,e)=>{if(id&&!active.has(id)){active.add(id);start(id,e)}},off=(id,e)=>{if(id&&active.delete(id))end(id,e)};
 function pulse(id,e,t){if(!id)return;if(pulses.has(id))off(id,e);on(id,e);pulses.set(id,t+120)}
 function bindings(code){const c=config(),m=behaviors(c.inputBehaviors),out={};for(const id of INPUT_KEYS)if(c[id]===code&&!out[m[id]])out[m[id]]=id;return out}
 function advance(t=clock()){for(const [id,until] of pulses)if(t>=until){pulses.delete(id);off(id)}
  for(const [code,s] of keys){if(s.down&&s.b.hold&&!s.held&&t-s.at>=holdMs){s.held=true;s.pending=0;on(s.b.hold,s.event)}
   if(!s.down&&s.pending&&t>=s.pending){pulse(s.b.tap,s.event,t);s.pending=0}
   if(!s.down&&!s.pending)keys.delete(code)}}
 function press(code,e,t=clock()){advance(t);const b=bindings(code);if(!Object.keys(b).length)return false;const prior=keys.get(code);if(prior?.down)return true;const s={b,down:true,at:t,event:e,held:false,pending:prior?.pending||0};keys.set(code,s);
 if(b.hold&&!b.tap&&!b.double){s.held=true;on(b.hold,e)}else if(b.tap&&!b.hold&&!b.double){pulse(b.tap,e,t);s.fired=true}return true}
 function release(code,e,t=clock()){advance(t);const s=keys.get(code);if(!s?.down)return;s.down=false;if(s.held){off(s.b.hold,e);s.pending=0}else if(!s.fired){if(s.b.double){if(s.pending&&t<=s.pending){pulse(s.b.double,e,t);s.pending=0}else s.pending=t+doubleMs}else pulse(s.b.tap,e,t)}if(!s.pending)keys.delete(code)}
 function clear(){keys.clear();pulses.clear();for(const id of [...active])off(id)}
 return {press,release,advance,clear,active:id=>active.has(id)}
}
