import assert from 'node:assert/strict';
import {normalizeTraffic,normalizeRouteSpawn,distributedSpawnPoints} from '../route-traffic-policy.mjs';
import {navigationPushAngle} from '../navigation-push.mjs';
const t=normalizeTraffic({pedestrianSpawn:{enabled:true,count:99,role:'enemy',spacing:0,respawn:false},spawn:{source:'def:test',sourceScale:[2,1,3]}});
assert.equal(t.pedestrianSpawn.count,30);assert.equal(t.pedestrianSpawn.spacing,.8);assert.equal(t.pedestrianSpawn.role,'enemy');assert.equal(t.pedestrianSpawn.respawn,false);assert.deepEqual(t.spawn.sourceScale,[2,1,3]);assert.equal(normalizeRouteSpawn({sourceScale:[0,1,1]}).sourceScale,undefined);assert.equal(normalizeTraffic({}).pedestrianSpawn,undefined);
const lanes=[{id:'a',points:[[0,0,0],[10,0,0]]},{id:'b',points:[[10,0,3],[0,0,3]]}];const sp=distributedSpawnPoints(lanes,false,{count:4,spacing:2,distribution:'spread'},1);assert.equal(sp.length,4);assert.equal(new Set(sp.map(p=>p.lane)).size,2);
const c={arena:22,playerRadius:.38,playerHeight:1.65},p={x:0,z:0,angle:0},q={x:0,z:.6,hp:100};assert.equal(navigationPushAngle({players:{p,q}},p,q,c,'forward'),0);assert.equal(Math.abs(navigationPushAngle({players:{p,q}},p,q,c,'side')),Math.PI/2);const near={...q,x:10.5};assert.equal(navigationPushAngle({players:{p,near}},p,near,c,'side'),-Math.PI/2);
