// Presentation only. A LAN route is reported only after the transport's confirmed ACK.
export function roomNetworkStatus({meta,uid,host=false,local=false,online=false,stats={}}={}){
 const members=meta?.members||{},ids=Object.keys(members).filter(id=>id!==uid),confirmed=new Set(stats.directPeerIds||[]),routes={};
 if(local)return {label:'LOCAL',kind:'local',routes};
 if(!online)return {label:'OFFLINE',kind:'offline',routes};
 if(host){for(const id of ids)routes[id]=confirmed.has(id)?'LAN':'Firebase';const count=ids.filter(id=>confirmed.has(id)).length;
 return {label:count===0?'Firebase':count===ids.length?'LAN Direct':'LAN + Firebase',kind:count===0?'firebase':count===ids.length?'lan':'hybrid',routes,detail:count+' LAN · '+(ids.length-count)+' Firebase'}}
 const direct=stats.route==='LAN direct';if(uid&&members[uid])routes[uid]=direct?'LAN':'Firebase';return {label:direct?'LAN Direct':'Firebase',kind:direct?'lan':'firebase',routes,detail:'Connection to host'}
}
export function routeNotices(previous,next,meta,host){
 if(!previous)return [{type:next.kind==='offline'?'warning':'info',title:'Room connection: '+next.label,detail:next.detail||''}];
 const out=[];if(previous.kind!==next.kind)out.push({type:next.kind==='offline'?'warning':next.kind==='lan'?'success':'info',title:'Room connection: '+next.label,detail:next.detail||''});
 if(host&&previous.kind!=='offline'&&next.kind!=='offline')for(const [id,route] of Object.entries(next.routes))if(previous.routes[id]!==route&&meta?.members?.[id])out.push({type:route==='LAN'?'success':'info',title:meta.members[id].name+' · '+route,detail:previous.routes[id]?'Connection switched':'Player connection'});
 return out
}
