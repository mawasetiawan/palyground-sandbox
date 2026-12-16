// Presentation only. A LAN route is reported only after the transport's confirmed ACK.
export function roomNetworkStatus({meta,uid,host=false,local=false,online=false,stats={}}={}){
 const members=meta?.members||{},ids=Object.keys(members).filter(id=>id!==uid),confirmed=new Set(stats.directPeerIds||[]),routes={};
 if(local)return {label:'LOCAL',kind:'local',routes};
 if(!online)return {label:'OFFLINE',kind:'offline',routes};
 if(stats.provider==='browser-p2p'){for(const id of host?ids:[uid])if(members[id])routes[id]='P2P';return {label:'Browser P2P',kind:'lan',routes,detail:host?ids.length+' P2P peer(s) · Firebase 0':'P2P host · Firebase 0'}}
 if(stats.provider==='independent-lan'){for(const id of host?ids:[uid])if(members[id])routes[id]='LAN';return {label:'LAN Multiplayer',kind:'lan',routes,detail:host?ids.length+' LAN peer(s) · Firebase 0':'LAN server · Firebase 0'}}
 if(host){for(const id of ids)routes[id]=confirmed.has(id)?(stats.directKinds?.[id]||'LAN'):'Firebase';const count=ids.filter(id=>confirmed.has(id)).length,p2p=ids.some(id=>routes[id]==='P2P'),label=p2p?'P2P':'LAN';return {label:!ids.length?'Host · Solo':count===0?'Firebase limited':count===ids.length?label+' Direct':label+' + Firebase',kind:!ids.length?'local':count===0?'firebase':count===ids.length?'lan':'hybrid',routes,detail:count+' direct · '+(ids.length-count)+' Firebase'}}
 const direct=['LAN direct','P2P direct'].includes(stats.route),kind=stats.route==='P2P direct'?'P2P':'LAN';if(uid&&members[uid])routes[uid]=direct?kind:'Firebase';return {label:direct?kind+' Direct':'Firebase limited',kind:direct?'lan':'firebase',routes,detail:'Connection to host'}
}
export function routeNotices(previous,next,meta,host){
 if(!previous)return [{type:next.kind==='offline'?'warning':'info',title:'Room connection: '+next.label,detail:next.detail||''}];
 const out=[];if(previous.kind!==next.kind)out.push({type:next.kind==='offline'?'warning':next.kind==='lan'?'success':'info',title:'Room connection: '+next.label,detail:next.detail||''});
 if(host&&previous.kind!=='offline'&&next.kind!=='offline')for(const [id,route] of Object.entries(next.routes))if(previous.routes[id]!==route&&meta?.members?.[id])out.push({type:route==='LAN'||route==='P2P'?'success':'info',title:meta.members[id].name+' · '+route,detail:previous.routes[id]?'Connection switched':'Player connection'});
 return out
}
