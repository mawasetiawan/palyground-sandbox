// Add providers here; gameplay and editor use one shared network contract.
import {lanAvailable,createIndependentLanTransport} from './network-independent-lan.mjs?v=0.5.4';
import {firebaseConfig} from './firebase-config.mjs?v=0.1.5';
const probeFirebase=async()=>{if(!navigator.onLine)return false;try{const r=await fetch(firebaseConfig.databaseURL+'/roundbox/experimental/v1/__connection_probe__.json',{cache:'no-store',signal:AbortSignal.timeout(4500)});return r.ok||r.status===401||r.status===403}catch{return false}};
export const providers={
 solo:{label:'Solo Offline',probe:async()=>true},
 p2p:{label:'P2P Browser',network:'browser-p2p',probe:async()=>{try{return await (await import('./network-peer.mjs?v=0.5.4')).peerAvailable()}catch{return false}},factory:async options=>(await import('./network-peer.mjs?v=0.5.4')).createPeerTransport(options)},
 lan:{label:'LAN Server Lokal',network:'independent-lan',probe:lanAvailable,factory:createIndependentLanTransport},
 firebase:{label:'Firebase Online',network:'firebase',probe:probeFirebase,factory:async()=> (await import('./network-firebase.mjs?v=0.3.80')).createFirebaseTransport()}
};
export async function detectProviders(onResult=()=>{}){return Object.fromEntries(await Promise.all(Object.entries(providers).map(async([id,p])=>{let available=false;try{available=!!await p.probe()}catch{}onResult(id,available);return [id,available]})))}
export const providerId=name=>Object.keys(providers).find(id=>providers[id].network===name&&name)||null;
export function transportFor(id,options){const p=providers[id];if(!p?.factory)throw Error('Select a multiplayer connection');return ()=>p.factory(options)}
