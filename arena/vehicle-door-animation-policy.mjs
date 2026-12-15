// Door clips often contain a full rig bake, with only one moving rotation.
export function movingDoorTracks(clip){return (clip?.tracks||[]).filter(t=>{const size=t.getValueSize(),v=t.values;if(!size||v.length<=size)return false;const quat=/\.quaternion$/.test(t.name);for(let i=size;i<v.length;i+=size){let d=0,neg=0;for(let j=0;j<size;j++){d+=(v[i+j]-v[j])**2;neg+=(v[i+j]+v[j])**2}if((quat?Math.min(d,neg):d)>1e-10)return true}return false})}
export function isolateDoorClip(clip){const tracks=movingDoorTracks(clip);if(!tracks.length)return null;const c=clip.clone();c.tracks=tracks.map(t=>t.clone());return c}

export const DOOR_KEYS=['enter_fl','enter_fr','enter_rl','enter_rr'];
export const doorSlotId=key=>'vehicle_door_'+key.slice(6);
const doorBone={enter_fl:'dfl',enter_fr:'dfr',enter_rl:'dbl',enter_rr:'dbr'};
export function doorClipFor(clip,key){const expected=doorBone[key];if(!expected||!clip)return null;const tracks=movingDoorTracks(clip).filter(t=>{const binding=t.name.match(/\.bones\[([^\]]+)\]\./)?.[1],name=(binding||t.name.replace(/\.(quaternion|position|scale)$/,'')).replace(/^.*[|:/]/,'').replace(/[^a-z0-9]/gi,'').toLowerCase();return name===expected});if(!tracks.length||!tracks.some(t=>t.name.endsWith('.quaternion')))return null;const c=clip.clone();c.tracks=tracks.map(t=>t.clone());return c}
export function doorEventRows(occupants,o,d,now){const out=new Map();for(const p of occupants){const s=p?.possession,key='enter_'+String(s?.doorId||'').toLowerCase();if(!DOOR_KEYS.includes(key)||!['enter','exit'].includes(s.phase)||s.enterStaging||!Number.isFinite(s.phaseAt))continue;out.set(key,{stamp:s.phaseAt,duration:s.phase==='exit'?d.exitSeconds:d.entryDoors?.[s.doorId]?.enterSeconds||d.enterSeconds,phase:s.phase})}
 // A driver's exit can outlive the seat claim in the next network snapshot.
 const key='enter_'+String(o.vehicleExitDoor||'').toLowerCase(),stamp=o.vehicleExitAt,duration=o.vehicleExitDuration??d.exitSeconds;if(DOOR_KEYS.includes(key)&&!out.has(key)&&Number.isFinite(stamp)&&now>=stamp-250&&now<stamp+Math.max(.1,duration)*1000)out.set(key,{stamp,duration,phase:'exit'});return out}
