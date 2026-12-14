// A controlled GLB is a map setting, separate from the legacy modular animation-source GLB.
export const PHASES=['enter','idle','move','exit'];
export function playerModelPath(v){if(typeof v!=='string')return '';const p=v.trim();return p.length<=500&&/^assets\/[^?#\\]+\.glb$/i.test(p)&&p.split('/').every(x=>x&&x!=='.'&&x!=='..')?p:''}
export function playerRigKey(cfg,actorVisual=false){return !actorVisual&&playerModelPath(cfg?.playerModelUrl)||'modular'}
export function normalizeActorClipProfiles(raw){const out=[],seen=new Set();if(!Array.isArray(raw))return out;for(const row of raw.slice(0,8)){const rig=row?.rig==='modular'?'modular':playerModelPath(row?.rig);if(!rig||seen.has(rig))continue;seen.add(rig);const clips={};for(const phase of PHASES){const v=row.clips?.[phase];if(typeof v==='string'&&v.length>0&&v.length<=120)clips[phase]=v}if(Object.keys(clips).length)out.push({rig,clips})}return out}
export function actorClipChoice(d,rig,phase){return d?.actorClipProfiles?.find(x=>x.rig===rig)?.clips?.[phase]||''}
export function setActorClipChoice(d,rig,phase,name){if(!PHASES.includes(phase)||rig!=='modular'&&!playerModelPath(rig)||typeof name!=='string'||name.length>120)throw Error('Invalid actor animation selection');const list=normalizeActorClipProfiles(d.actorClipProfiles),row=list.find(x=>x.rig===rig);if(!row&&name){if(list.length>=8)throw Error('Maximum 8 character rig profiles per object');list.push({rig,clips:{[phase]:name}})}else if(row){if(name)row.clips[phase]=name;else delete row.clips[phase]}return list.filter(x=>Object.keys(x.clips).length)}
const canon=n=>String(n).toLowerCase().trim().replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'');
export function isPossessionClipName(name){return /(?:^|_)(?:vehicle|driver|mounted|mount|ride|rider)(?:_|$)/.test(canon(name))}
export function autoActorPossession(names,preset,phase){const p=preset==='mounted'?'mounted':'vehicle',verbs=phase==='enter'?['enter','get_in','board','mount']:phase==='exit'?['exit','get_out','dismount']:phase==='idle'?['idle','sit','seated']:['move','drive','ride','steer'];
 const candidates=[];for(const v of verbs)candidates.push('driver_'+p+'_'+v,'actor_'+p+'_'+v,'player_'+p+'_'+v,p+'_driver_'+v,p+'_actor_'+v,'driver_'+v,'actor_'+v,'player_'+v,p+'_'+v,v+'_'+p);
 for(const candidate of candidates){const name=names.find(n=>!n.startsWith('RB_slot_')&&canon(n)===candidate);if(name)return name}return ''}
export function resolveActorPossession(d,rig,phase,names){const list=Array.isArray(names)?names:Object.keys(names||{}),has=n=>list.includes(n),legacy=d.animations?.[phase]||d.preset+'_'+phase,old='RB_slot_'+legacy,explicit=actorClipChoice(d,rig,phase),automatic=autoActorPossession(list,d.preset,phase);
 const chosen=explicit?(has(explicit)?explicit:''):rig==='modular'?(has(old)?old:automatic):(automatic||(has(old)?old:''));
 if(chosen)return {name:chosen,slot:chosen.startsWith('RB_slot_')?chosen.slice(8):legacy,hasClip:true};
 const idle=has('RB_slot_idle')?'RB_slot_idle':list.find(n=>canon(n)==='idle')||'';return {name:idle,slot:'idle',hasClip:false}}
