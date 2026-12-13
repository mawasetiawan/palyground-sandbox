export function suggestBoneRole(name){
 const n=String(name||'').toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'');
 if(/^(dfl|dfr|dbl|dbr|door.*|.*_door.*|vehicle_root|root)$/.test(n))return '';
 if(/^(steering|steerwheel|steeringwheel|steering_wheel)(?:_(l|left|r|right))?$/.test(n)){const side=n.match(/_(l|left|r|right)$/)?.[1];return side?(side==='l'||side==='left'?'STEERING_L':'STEERING_R'):'STEERING'}
 const simple={fl:'FL',fr:'FR',bl:'RL',br:'RR',rl:'RL',rr:'RR',lf:'FL',rf:'FR',lb:'RL',rb:'RR',lr:'RL'};if(simple[n])return simple[n];
 if(!/(wheel|tire|tyre|rim)/.test(n))return '';
 const tokens=n.split('_');for(const k of tokens)if(simple[k])return simple[k];
 const left=tokens.some(k=>['left','l'].includes(k)),right=tokens.some(k=>['right','r'].includes(k)),front=tokens.some(k=>['front','f'].includes(k)),rear=tokens.some(k=>['rear','back','b'].includes(k));return (left!==right&&front!==rear)?(front?'F':'R')+(left?'L':'R'):''
}
export function resolveBoneBindings(parts,config){const known=new Set(parts.map(p=>p.id)),explicit=config?.bindings||{},out={};for(const [id,role] of Object.entries(explicit))if(known.has(id))out[id]=role;if(config?.mode!=='manual'){const used=new Set(Object.values(out));for(const p of parts){const role=suggestBoneRole(p.name);if(role&&!used.has(role)&&!out[p.id]){out[p.id]=role;used.add(role)}}}return out}
export function vehicleClipName(names,phase,configured=''){if(configured){const normalized=v=>String(v).toLowerCase().trim().replace(/^rb_slot_/,'').replace(/[^a-z0-9]+/g,'_');return names.includes(configured)?configured:names.find(n=>normalized(n)===normalized(configured))||'';}const tags=phase==='enter'?['vehicle_enter','player_enter','enter_vehicle','enter','door_open']:phase==='exit'?['vehicle_exit','player_exit','exit_vehicle','exit','door_close']:['vehicle_'+phase,phase];return names.find(n=>tags.includes(n.toLowerCase().replace(/^rb_slot_/,'').replace(/[^a-z0-9]+/g,'_')))||''}
