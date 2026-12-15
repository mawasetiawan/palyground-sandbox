// Direct public broadcaster streams: no relay, recording, paid API, or multiplayer audio payload.
export const FM_STATIONS=Object.freeze([
 {fm:'87.9',name:'RRI Pro 2 Malang',url:'https://stream-node2.rri.co.id/streaming/18/9218/rrimalangpro2.mp3',site:'https://digital.rri.co.id/sharing/radio/010333'},
 {fm:'94.6',name:'RRI Pro 1 Malang',url:'https://stream-node2.rri.co.id/streaming/18/9218/rrimalangpro1.mp3',site:'https://digital.rri.co.id/sharing/radio/010332'},
 {fm:'105.3',name:'RRI Pro 4 Malang',url:'https://stream-node2.rri.co.id/streaming/18/9218/rrimalangpro4.mp3',site:'https://rri.co.id/stream/radio'}
]);
export const RADIO_KEYS=Object.freeze({keyVehicleRadioPower:'power',keyVehicleRadioPrev:'prev',keyVehicleRadioNext:'next',keyVehicleRadioVolumeDown:'down',keyVehicleRadioVolumeUp:'up'});
const clamp=v=>Math.max(0,Math.min(1,Number.isFinite(v)?v:.45));
export function createRadioController({makeAudio=()=>new Audio(),notify=()=>{},schedule=(f,t)=>setTimeout(f,t),cancel=t=>clearTimeout(t),initialVolume=.45,initialIndex=0}={}){
 let index=Number.isInteger(initialIndex)&&initialIndex>=0&&initialIndex<FM_STATIONS.length?initialIndex:0,volume=clamp(initialVolume),enabled=false,available=false,status='off',audio=null,timer=null,session='';
 const state=()=>({index,station:FM_STATIONS[index],volume,enabled,available,status});
 const emit=()=>notify(state());
 function clear(){if(timer!==null){cancel(timer);timer=null}const old=audio;audio=null;if(old){old.onplaying=old.onwaiting=old.onstalled=old.onerror=old.onended=null;old.pause();old.removeAttribute('src');old.load()}}
 function fail(a,why){if(a!==audio)return;clear();enabled=false;status=why;emit()}
 function connect(){clear();if(!available||!enabled)return;const a=makeAudio();audio=a;status='connecting';a.preload='none';a.volume=volume;a.muted=volume===0;
  const timeout=()=>{if(timer!==null)cancel(timer);timer=schedule(()=>fail(a,'unavailable'),15000)};
  a.onplaying=()=>{if(a!==audio)return;if(timer!==null){cancel(timer);timer=null}status='playing';emit()};
  a.onwaiting=a.onstalled=()=>{if(a!==audio)return;status='buffering';timeout();emit()};
  a.onerror=a.onended=()=>fail(a,'unavailable');a.src=FM_STATIONS[index].url;timeout();emit();
  try{const p=a.play();p?.catch(e=>fail(a,e?.name==='NotAllowedError'?'tap-to-play':'unavailable'))}catch(e){fail(a,e?.name==='NotAllowedError'?'tap-to-play':'unavailable')}
 }
 function stop(){clear();enabled=false;status='off';emit()}
 function setVolume(v){volume=clamp(v);if(audio){audio.volume=volume;audio.muted=volume===0}emit()}
 return {state,availability(active,key=''){const next=active?String(key):'';if(available===!!active&&next===session)return;available=!!active;session=next;stop()},action(op){if(!available)return false;if(op==='power'){if(enabled)stop();else{enabled=true;connect()}}else if(op==='prev'||op==='next'){index=(index+(op==='next'?1:-1)+FM_STATIONS.length)%FM_STATIONS.length;if(enabled)connect();else{status='off';emit()}}else if(op==='up'||op==='down')setVolume(Math.round((volume+(op==='up'?.1:-.1))*100)/100);else return false;return true},setVolume,dispose(){available=false;stop()}}
}
function savedRadio(){try{return JSON.parse(localStorage.getItem('rb3-fm-settings')||'{}')||{}}catch{return {}}}
export function mountVehicleRadio(host,{allowed=()=>true}={}){
 const root=document.createElement('div');root.className='rb3-fm-radio';root.hidden=true;
 const make=(tag,cls,txt)=>{const el=document.createElement(tag);el.className=cls;if(txt!=null)el.textContent=txt;return el};
 const pill=make('button','rb3-fm-pill'),frequency=make('span','rb3-fm-frequency','87.9 FM'),dot=make('span','rb3-fm-dot');pill.type='button';pill.setAttribute('aria-expanded','false');pill.append(dot,frequency);
 const controls=make('div','rb3-fm-controls'),top=make('div','rb3-fm-row'),status=make('div','rb3-fm-status'),row=make('div','rb3-fm-row'),volRow=make('div','rb3-fm-row');
 const button=(label,title,op)=>{const b=make('button','rb3-fm-button',label);b.type='button';b.title=title;b.setAttribute('aria-label',title);b.onclick=()=>{if(allowed())radio.action(op)};return b};
 const power=button('⏻','Radio on/off','power'),prev=button('‹','Previous FM station','prev'),next=button('›','Next FM station','next'),station=make('span','rb3-fm-station'),volume=make('input','rb3-fm-volume');
 volume.type='range';volume.min='0';volume.max='1';volume.step='.05';volume.setAttribute('aria-label','Radio volume');volume.oninput=()=>{if(allowed())radio.setVolume(+volume.value)};
 const volLabel=make('span','rb3-fm-volume-label','♫');top.append(make('span','rb3-fm-caption','RADIO FM'),power);row.append(prev,station,next);volRow.append(volLabel,volume);controls.append(top,row,volRow,status);root.append(pill,controls);host.append(root);
 let lastSaved='',expanded=false;
 function render(s){frequency.textContent=s.station.fm+' FM';station.textContent=s.station.fm+' FM';root.dataset.state=s.status;power.classList.toggle('is-active',s.enabled);power.setAttribute('aria-pressed',String(s.enabled));volume.value=String(s.volume);status.textContent=({off:'Off',connecting:'Connecting…',buffering:'Buffering…',playing:s.station.name,unavailable:'Stream unavailable', 'tap-to-play':'Tap power to play'})[s.status]||s.status;pill.title=s.station.name+' · '+status.textContent;root.hidden=!s.available;if(!s.available){expanded=false;root.classList.remove('is-expanded');pill.setAttribute('aria-expanded','false')}const value=JSON.stringify({index:s.index,volume:s.volume});if(value!==lastSaved){lastSaved=value;try{localStorage.setItem('rb3-fm-settings',value)}catch{}}}
 const stored=savedRadio(),radio=createRadioController({initialIndex:stored.index,initialVolume:stored.volume,notify:render});render(radio.state());
 pill.onclick=()=>{if(!allowed())return;expanded=!expanded;root.classList.toggle('is-expanded',expanded);pill.setAttribute('aria-expanded',String(expanded))};
 for(const event of ['pointerdown','pointerup','mousedown','mouseup','click','wheel','touchstart','touchend'])root.addEventListener(event,e=>e.stopPropagation());
 const visibility=()=>{if(document.hidden)radio.availability(false)};document.addEventListener('visibilitychange',visibility);
 return {sync(active,key){radio.availability(active&&!document.hidden,key)},action(op){return allowed()&&radio.action(op)},dispose(){document.removeEventListener('visibilitychange',visibility);radio.dispose();root.remove()}}
}
