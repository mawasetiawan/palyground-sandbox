import assert from 'node:assert/strict';
import {roomNetworkStatus} from '../room-network-status.mjs';
import {lanAvailable,createIndependentLanTransport} from '../network-independent-lan.mjs';
const requests=[];let token='local-test';const fetcher=async(url,opts={})=>{requests.push([url,opts]);return {ok:true,json:async()=>url.endsWith('status')?{service:'sandbox-lan'}:url.endsWith('login')?{uid:'test',token,now:Date.now()}:{changes:[],now:Date.now(),value:1,committed:true}}};
assert.equal(await lanAvailable(fetcher),true);const net=await createIndependentLanTransport({code:'TEST',fetcher});assert.equal(net.name,'independent-lan');assert.equal((await net.login()).uid,'test');assert.equal((await net.get(net.R('settings'))).val(),1);assert.equal((await net.runTransaction(net.R('counter'),v=>v+1)).committed,true);net.disconnect();assert.equal(roomNetworkStatus({online:true,stats:{provider:'independent-lan'}}).label,'LAN Multiplayer');console.log('LAN provider smoke passed');
