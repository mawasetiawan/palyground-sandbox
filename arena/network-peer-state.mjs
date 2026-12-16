import {fastWorldPath,makeWorldChange} from './network-fast-wire.mjs';
// Ephemeral host-owned room database for browser P2P. No cloud persistence.
const bad=new Set(['__proto__','constructor','prototype']);
const copy=v=>v==null?null:JSON.parse(JSON.stringify(v));
const eq=(a,b)=>JSON.stringify(a??null)===JSON.stringify(b??null);
function path(s){if(typeof s!=='string'||s.length>1024)throw Error('Invalid path');const p=s?s.split('/'):[];if(p.length>12||p.some(k=>!k||k.length>128||bad.has(k)||!/^[A-Za-z0-9_.:-]+$/.test(k)))throw Error('Invalid path');return p}
function get(t,p){for(const k of p){if(!t||typeof t!=='object'||!Object.hasOwn(t,k))return null;t=t[k]}return t??null}
function put(t,p,v){if(!p.length)throw Error('Root write denied');for(const k of p.slice(0,-1)){if(!Object.hasOwn(t,k)||!t[k]||typeof t[k]!=='object'||Array.isArray(t[k]))t[k]={};t=t[k]}if(v===null)delete t[p.at(-1)];else t[p.at(-1)]=v}
// Copy only affected branches; existing subscriber baselines remain immutable.
function cow(t,p,v){const out={...t};let row=out;for(const k of p.slice(0,-1)){row[k]={...(Object.hasOwn(row,k)&&row[k]&&typeof row[k]==='object'?row[k]:{})};row=row[k]}if(v===null)delete row[p.at(-1)];else row[p.at(-1)]=v;return out}
function resolve(v,now){if(v===null||typeof v!=='object')return v;if(Array.isArray(v))return v.map(x=>resolve(x,now));if(eq(v,{'.sv':'timestamp'}))return now;const out={};for(const [k,x] of Object.entries(v)){if(bad.has(k))throw Error('Invalid key');out[k]=resolve(x,now)}return out}
export function createPeerState({clock=Date.now,uid=()=>crypto.randomUUID()}={}){
 let tree={},serial=0,size=2;const sessions=new Map();
 const member=(id,r)=>get(tree,['lobbies',r,'members',id])!==null;
 const host=(id,r)=>get(tree,['lobbies',r,'host'])===id;
 function allowed(s,p,v){const [k,r,a,b,c]=p,id=s.uid;if(!r||['admins','settings','maps','lan'].includes(k))return false;
 if(['profiles','presence','seats'].includes(k))return r===id;
 if(k==='lobbies'){if(host(id,r))return !(a==='host'&&v!==id)&&!(p.length===2&&v!==null&&v?.host!==id);if(p.length===2&&v&&get(tree,p)===null)return s.host&&v.host===id&&Object.keys(v.members||{}).length===1&&!!v.members[id]&&v.phase==='waiting';return p.length===5&&a==='members'&&b===id&&c==='ready'&&member(id,r)&&typeof v==='boolean'&&get(tree,['lobbies',r,'phase'])==='waiting'}
 if(k==='matches')return host(id,r);
 if(['inputs','requests','ready'].includes(k)&&p.length>=3){if(host(id,r))return k==='requests'||a===id;if(a!==id)return false;return v===null||member(id,r)||(k==='requests'&&v?.kind==='join'&&get(tree,['lobbies',r,'phase'])==='waiting')}
 if(k==='messages')return p.length===3&&member(id,r)&&v?.uid===id&&typeof v.text==='string'&&v.text.length<=180;
 if(k==='lobbyChat')return p.length===2&&v?.uid===id&&typeof v.text==='string'&&v.text.length<=180;
 if(k==='invites')return p.length===3&&((r===id&&v===null)||(member(id,a)&&v?.from===id));
 if(k==='results')return p.length===2&&host(id,v?.room);
 return false}
 function open(isHost=false){if(sessions.size>=12)throw Error('Room full');const token=uid(),id='peer_'+uid().replaceAll('-','');sessions.set(token,{uid:id,host:isHost,cleanup:[],seen:new Map(),last:clock()});return {token,uid:id,now:clock()}}
 function close(token){const s=sessions.get(token);if(!s)return;sessions.delete(token);for(const p of s.cleanup)put(tree,p,null);for(const k of ['profiles','presence','seats','invites'])put(tree,[k,s.uid],null);for(const [r,m] of Object.entries(tree.lobbies||{})){if(m.host===s.uid){for(const k of ['lobbies','matches','requests','ready','inputs','messages'])put(tree,[k,r],null)}else{for(const k of ['inputs','ready','requests'])put(tree,[k,r,s.uid],null);put(tree,['lobbies',r,'members',s.uid],null)}}}
 function read(p,limit){if(!p.length)throw Error('Root read denied');let v=get(tree,p);if(Number.isInteger(limit)&&limit>0&&limit<=100&&v&&typeof v==='object'&&!Array.isArray(v))v=Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b)).slice(-limit));return v}
 function rpc(token,q){const s=sessions.get(token);if(!s)throw Error('Session expired');s.last=clock();if(q.op==='disconnect'){close(token);return {ok:true}}
 if(q.op==='poll'){if(!Array.isArray(q.subs)||q.subs.length>64)throw Error('Subscription limit');const changes=[],seen=new Map();for(const sub of q.subs){if(!Number.isSafeInteger(sub.id))throw Error('Invalid subscription');const v=read(path(sub.path),sub.limit),prev=s.seen.get(sub.id),fast=sub.delta===true&&fastWorldPath(sub.path),json=fast?null:JSON.stringify(v),same=prev?.path===sub.path&&(fast?prev.value===v:prev.json===json),hash=same?prev.hash:String(++serial);seen.set(sub.id,{path:sub.path,json,hash,value:fast?v:null});if(hash!==sub.hash){const change=fast&&prev?.path===sub.path&&prev.hash===sub.hash?makeWorldChange(prev.value,v,sub.hash,hash):{hash,value:fast?v:copy(v)};changes.push({id:sub.id,...change})}}s.seen=seen;return {changes,now:clock()}}
 const p=path(q.path);if(q.op==='get')return {value:copy(read(p,q.limit))};if(q.op==='onDisconnect'){if(!allowed(s,p,null))throw Error('Cleanup denied');if(!s.cleanup.some(old=>old.join('/')===p.join('/'))){if(s.cleanup.length>=32)throw Error('Cleanup limit');s.cleanup.push(p)};return {ok:true}}
 if(!['set','update','cas'].includes(q.op))throw Error('Unknown operation');if(q.op==='cas'&&!eq(get(tree,p),q.expected))return {committed:false,value:copy(get(tree,p))};
 const v=q.value;if(q.op==='update'&&(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).length>1024))throw Error('Invalid update');const writes=q.op==='update'?Object.entries(v).map(([k,x])=>[p.concat(path(k)),x]):[[p,v]];
 if(writes.some(([p,x])=>!allowed(s,p,x)))throw Error('P2P write denied');let nxt=tree,nextSize=size;for(const [p,x] of writes){const old=get(nxt,p),value=resolve(x,clock());nextSize+=JSON.stringify(value).length-(old===null?0:JSON.stringify(old).length)+p.join('/').length+16;nxt=cow(nxt,p,value)}if(nextSize>32*1024*1024){nextSize=JSON.stringify(nxt).length;if(nextSize>32*1024*1024)throw Error('P2P state limit')}tree=nxt;size=nextSize;return {committed:true,value:q.op==='cas'?copy(get(tree,p)):null}}
 return {open,close,rpc,sweep(){for(const [token,s] of sessions)if(clock()-s.last>35000)close(token);for(const [r,m] of Object.entries(tree.lobbies||{}))if(m.phase==='closed')for(const k of ['lobbies','matches','requests','ready','inputs','messages'])put(tree,[k,r],null);for(const rows of [tree.lobbyChat,tree.results,...Object.values(tree.messages||{})])if(rows)for(const k of Object.keys(rows).sort().slice(0,-100))delete rows[k];size=JSON.stringify(tree).length}}
}
