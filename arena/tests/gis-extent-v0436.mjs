import assert from 'node:assert/strict';
import {bounds} from '../world-gis.mjs';
import {normalizeDataset,normalizeGISRef,chunkPlan} from '../world-gis-dataset.mjs';
assert.ok(bounds(0,0,10000).every(Number.isFinite));assert.throws(()=>bounds(0,0,10001));
const d=normalizeDataset({schema:'roundbox.gis/2',gis:{version:1,size:10000,n:257,base:0,lat:0,lon:0,heights:Array(257**2).fill(0),buildings:[]},roads:[]});assert.equal(normalizeGISRef({version:1,source:'local',hash:'a'.repeat(64),size:10000}).size,10000);assert.equal(chunkPlan(d,{}, {},true).length,1024);
