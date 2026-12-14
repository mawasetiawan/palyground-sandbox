import assert from 'node:assert/strict';
import {createTerrainCollider,moveMeshCapsule} from '../mesh-collision.mjs';
import {gradedTerrain,storedGISSettings} from '../gis-surface-policy.mjs';
import {heightAt} from '../world-gis.mjs';
const raw={size:320,n:17,heights:Array.from({length:289},(_,i)=>100+(i%17)*5+Math.floor(i/17)*10),buildings:[]},roads=[{id:'gisroad_1_0',points:[[-60,0,0],[60,0,0]],road:{enabled:true,width:6}}];
for(const n of [257,513,1025]){const g=gradedTerrain(raw,roads,{terrainResolution:n}),c=createTerrainCollider(g),y=heightAt(g,0,0);assert.equal(c.cachedCells,0);assert.equal(c.count,2*(n-1)**2);assert.ok(moveMeshCapsule(c,{x:0,y:y+1,z:0},{x:0,y:-1.2,z:0},.35,1.65,false).grounded);assert.equal(storedGISSettings({terrainResolution:n}).terrainResolution,n)}
