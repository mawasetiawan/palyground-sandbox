import assert from 'node:assert/strict';
import {detectJunctions,junctionPatches} from '../road-junctions.mjs';
import {buildRoadNetwork} from '../road-network.mjs';
const low={id:'gisroad_1_0',points:[[-20,0,0],[20,0,0]],road:{enabled:true,width:2,layerPriority:0,color:'#8b7655'}},high={id:'gisroad_2_0',points:[[0,0,-20],[0,0,20]],road:{enabled:true,width:8,layerPriority:3,color:'#30343b'}};
for(const rows of [[low,high],[high,low]]){const nodes=detectJunctions(rows,{terrain:true});const patches=junctionPatches(nodes[0],1.5,{lowerLayerOwns:true});assert.ok(patches.length);assert.ok(patches.every(p=>p.road===low.id));const seam=buildRoadNetwork([high],{terrain:true,nodes,defaultRadius:1.5});assert.ok(seam.some(r=>r.id===low.id+'_cjunction'&&r.road.color==='#8b7655'&&r.vertices.length));}
const flipped=[{...low,road:{...low.road,layerPriority:3}},{...high,road:{...high.road,layerPriority:0}}];assert.ok(junctionPatches(detectJunctions(flipped,{terrain:true})[0],1.5,{lowerLayerOwns:true}).every(p=>p.road===high.id));
