// ACK-based delta delivery: each subscriber owns its own confirmed baseline.
// Full snapshots are kept for first subscription, phase/map changes and recovery.
import {worldDelta} from './network-wire.mjs';
const bad=new Set(['__proto__','constructor','prototype']);
export const fastWorldPath=p=>/^matches\/[^/]+\/world$/.test(p);
export const sameWorldPhase=(a,b)=>!!a&&!!b&&a.epoch===b.epoch&&a.phase===b.phase&&a.mapId===b.mapId&&a.wire===b.wire;
export function makeWorldChange(before,after,base,hash){if(!sameWorldPhase(before,after))return {hash,value:after};const patch=worldDelta(after,before);return JSON.stringify(patch).length<JSON.stringify(after).length?{hash,base,patch}:{hash,value:after}}
export function applyWorldPatch(before,patch){if(!before||!patch||typeof patch!=='object'||Array.isArray(patch))throw Error('Invalid delta');let result={...before};for(const [key,value] of Object.entries(patch)){const p=key.split('/');if(p.length>3||p.some(k=>!k||bad.has(k)))throw Error('Invalid delta path');let row=result;for(const k of p.slice(0,-1)){row[k]={...(row[k]||{})};row=row[k]}if(value===null)delete row[p.at(-1)];else row[p.at(-1)]=value}return result}
export const privateInterval=provider=>provider==='browser-p2p'?40:provider==='independent-lan'?50:100;
