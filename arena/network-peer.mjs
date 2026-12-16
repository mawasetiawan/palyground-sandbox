import {createIndependentLanTransport} from './network-independent-lan.mjs';
import {createPeerState} from './network-peer-state.mjs';
const LIB='https://cdn.jsdelivr.net/npm/peerjs@1.5.5/+esm';
const config={iceServers:[{urls:'stun:stun.l.google.com:19302'}],iceTransportPolicy:'all'};
const wait=(emitter,event,ms=10000)=>new Promise((resolve,reject)=>{const done=(err,value)=>{clearTimeout(timer);emitter.off(event,ok);emitter.off('error',fail);err?reject(err):resolve(value)},ok=v=>done(null,v),fail=e=>done(e),timer=setTimeout(()=>done(Error('P2P connection timeout')),ms);emitter.on(event,ok);emitter.on('error',fail)});
const load=async()=>{const m=await import(LIB);return m.Peer||m.default};
const roomId=code=>'roundbox-sandbox-'+code.toLowerCase();
export function newPeerCode(){return Array.from(crypto.getRandomValues(new Uint8Array(12)),x=>x.toString(16).padStart(2,'0')).join('')}
export async function peerAvailable(){if(!globalThis.isSecureContext||typeof RTCPeerConnection!=='function'||!navigator.onLine)return false;let p;try{const Peer=await Promise.race([load(),new Promise((_,r)=>setTimeout(()=>r(Error('timeout')),5000))]);p=new Peer({config,debug:0});await wait(p,'open',5000);return true}catch{return false}finally{p?.destroy()}}
export async function createPeerTransport({role,code}){
 if(!/^[a-f0-9]{24}$/i.test(code||''))throw Error('Invalid P2P room code');
 const Peer=await load(),hosting=role==='host',peer=hosting?new Peer(roomId(code),{config,debug:0}):new Peer({config,debug:0});
 let channel,state,localAuth,sweep,serial=0,closed=false;const pending=new Map(),connections=new Set();
 const shutdown=()=>{if(closed)return;closed=true;clearInterval(sweep);for(const p of pending.values()){clearTimeout(p.timer);p.reject(Error('P2P disconnected'))}pending.clear();for(const c of connections)c.close();if(localAuth)state?.close(localAuth.token);peer.destroy()};
 peer.on('error',()=>{});
 try{await wait(peer,'open');if(hosting){state=createPeerState();localAuth=state.open(true);sweep=setInterval(()=>state.sweep(),2000);peer.on('connection',c=>{if(closed||c.label!=='roundbox-rpc-v1'||connections.size>=11){c.close();return}connections.add(c);let auth=null;c.on('error',()=>c.close());c.on('close',()=>{connections.delete(c);if(auth)state.close(auth.token)});c.on('data',packet=>{if(!packet||!Number.isSafeInteger(packet.id))return;try{if(JSON.stringify(packet).length>8*1024*1024)throw Error('P2P request limit');let value;if(packet.kind==='login'){if(auth)throw Error('Already connected');auth=state.open();value={uid:auth.uid,token:'peer',now:auth.now}}else if(packet.kind==='rpc'&&auth){value=state.rpc(auth.token,packet.body)}else throw Error('P2P login required');c.send({id:packet.id,value})}catch(e){if(c.open)c.send({id:packet.id,error:String(e.message||e)})}})})}
 else{channel=peer.connect(roomId(code),{label:'roundbox-rpc-v1',reliable:true,serialization:'binary'});channel.on('data',packet=>{const p=pending.get(packet?.id);if(!p)return;pending.delete(packet.id);clearTimeout(p.timer);packet.error?p.reject(Error(packet.error)):p.resolve(packet.value)});channel.on('close',shutdown);channel.on('error',shutdown);await wait(channel,'open',15000)}
 const rpc=(kind,body)=>{if(closed)throw Error('P2P disconnected');if(hosting)return kind==='login'?{uid:localAuth.uid,token:'peer',now:localAuth.now}:state.rpc(localAuth.token,body);if(!channel?.open||pending.size>=64)throw Error('P2P unavailable');return new Promise((resolve,reject)=>{const id=++serial,timer=setTimeout(()=>{pending.delete(id);reject(Error('P2P request timeout'))},8000);pending.set(id,{resolve,reject,timer});try{channel.send({id,kind,body})}catch(e){clearTimeout(timer);pending.delete(id);reject(e)}})};
 const fetcher=async(url,opt)=>{try{if(url.includes('/gis/'))throw Error('Publish GIS to GitHub before P2P multiplayer');const value=await rpc(url.endsWith('/login')?'login':'rpc',JSON.parse(opt.body));return {ok:true,json:async()=>value}}catch(e){return {ok:false,status:503,json:async()=>({error:e.message})}}};
 const t=await createIndependentLanTransport({code,fetcher,pollMs:40});const disconnect=t.disconnect;return {...t,name:'browser-p2p',disconnect(){disconnect();shutdown()},shareGIS:async()=>{throw Error('Publish GIS to GitHub before P2P multiplayer')}};
 }catch(e){shutdown();throw e}
}
