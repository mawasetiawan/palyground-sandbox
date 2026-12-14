import assert from 'node:assert/strict';
import {normalizeGIS,terrainTriangles} from '../world-gis.mjs';
import {captureDataset,chunkPlan,normalizeGISRef,GIS_MAX_BYTES} from '../world-gis-dataset.mjs';
const eq=assert.equal,ok=assert.ok;
const g={version:1,lat:-7.98,lon:112.63,size:1000,n:65,base:400,heights:Array(4225).fill(10),buildings:Array.from({length:600},(_,i)=>{const x=-480+(i%30)*30,z=-480+Math.floor(i/30)*45;return {id:'gis'+(i+1),points:[[x,z],[x+8,z],[x+8,z+8],[x,z+8]]}})};
const roads=Array.from({length:150},(_,i)=>({id:'gisroad_'+(i+1)+'_0',name:'Road',points:[[-500,1,-490+i*6],[500,1,-490+i*6]],road:{width:4}}));
const d=captureDataset({gis:g,roads}),chunks=chunkPlan(d);
eq(d.gis.buildings.length,600);eq(d.roads.length,150);eq(chunks.length,16);eq(chunks.reduce((n,c)=>n+c.buildings.length,0),600);eq(chunks.reduce((n,c)=>n+c.roads.length,0),600);eq(terrainTriangles(d.gis).length,8192);ok(JSON.stringify(d).length<GIS_MAX_BYTES);eq(normalizeGISRef({version:1,source:'github',hash:'a'.repeat(64),size:1000}).size,1000);
let oldRejected=false;try{normalizeGIS({...g,n:17,heights:Array(289).fill(10)},1000)}catch(e){oldRejected=e.message.includes('256')}eq(oldRejected,true);
