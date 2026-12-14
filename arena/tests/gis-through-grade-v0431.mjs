import assert from 'node:assert/strict';
import {detectJunctions,junctionThrough,junctionPatches} from '../road-junctions.mjs';
import {buildRoadNetwork} from '../road-network.mjs';
import {gradedTerrain,storedGISSettings} from '../gis-surface-policy.mjs';
import {heightAt,terrainTriangles} from '../world-gis.mjs';
const main={id:'gisroad_1_0',points:[[-20,0,0],[20,0,0]],road:{enabled:true,width:6,layerPriority:0}},branch={id:'gisroad_2_0',points:[[0,0,20],[0,0,0]],road:{enabled:true,width:5,layerPriority:3}};
const node=detectJunctions([main,branch],{terrain:true})[0];assert.ok(junctionThrough(node).has(main.id));assert.ok(junctionPatches(node,1.5,{lowerLayerOwns:true,throughRoads:junctionThrough(node)}).every(p=>p.road===branch.id));const raw={size:80,n:17,heights:Array.from({length:289},(_,i)=>100+(i%17)*5+Math.floor(i/17)*10),buildings:[]};const g=gradedTerrain(raw,[main],{terrainResolution:129});assert.equal(raw.n,17);assert.equal(g.n,129);assert.ok(Math.abs(heightAt(g,0,-2)-heightAt(g,0,2))<1e-6);assert.equal(terrainTriangles(g).length,32768);assert.equal(Object.hasOwn(storedGISSettings({roads:false}),'gradeRoads'),false);
