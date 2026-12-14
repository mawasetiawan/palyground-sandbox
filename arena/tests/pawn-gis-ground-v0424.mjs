import assert from 'node:assert/strict';
import {createMeshCollider,moveMeshCapsule,followPawnTerrain} from '../mesh-collision.mjs';
import {createTransitionMonitor,summarizeTransitions} from '../animation-transition-monitor.mjs';
import {startPawnGroundTrace,stopPawnGroundTrace,pawnGroundTrace,recordPawnGroundStep} from '../pawn-ground-trace.mjs';
for(const grade of [0,.1,.3,.5,1])for(const speed of [2.6,5.5]){
 const h=(x,z)=>10-z*grade,col=createMeshCollider([[[-20,h(-20,-20),-20],[-20,h(-20,20),20],[20,h(20,-20),-20]],[[20,h(20,-20),-20],[-20,h(-20,20),20],[20,h(20,20),20]]]);let p={x:0,y:10+.38*(Math.sqrt(1+grade*grade)-1),z:0,grounded:true};
 for(let i=0;i<40;i++){const delta={x:0,y:-.008,z:speed*.05};const raw=moveMeshCapsule(col,p,delta,.38,1.65,false);p=followPawnTerrain(col,p,raw,delta,.38,1.65,h);assert.ok(p.grounded,grade+' / '+speed+' / '+i)}
 assert.ok(Math.abs(p.z-speed*2)<1e-4);
}
const monitor=createTransitionMonitor();monitor.start();const data={t:0,rigKey:'r',epoch:1,teleportKey:0,frameMs:16,state:'run',clip:'run',root:[0,0,0],ground:{grounded:true},crossfade:{id:1,interrupted:false}};monitor.record(data,[],[]);monitor.record({...data,t:16,ground:{grounded:false},crossfade:{id:2,interrupted:true}},[],[]);monitor.record({...data,t:32,ground:{grounded:false},crossfade:{id:2,interrupted:true}},[],[]);const s=summarizeTransitions(monitor.report());assert.equal(s.groundChanges,1);assert.equal(s.fadeRestarts,1);console.log('Pawn GIS downhill contact and transition trace fixtures passed');
