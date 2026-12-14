import assert from 'node:assert/strict';
import {MAX_ITEM_DEFINITIONS,MAX_WORLD_LAYOUT_CHARS,checkedWorldLayoutText,serializeWorldLayout,normalizeWorldLayout,blankArenaLayout,itemDefaults} from '../world-config.mjs';
import {settings} from '../core.mjs';
import {MAX_VEHICLE_POOL,MAX_ROUTE_VEHICLES,vehicleSpawnPool} from '../route-traffic-policy.mjs';
const c=settings({arena:1000}),doc=blankArenaLayout(c),classes=['village','road','main','highway'];
doc.gisSettings={roadStyles:{}};
for(let k=0;k<classes.length;k++){const pool=[];for(let i=0;i<10;i++){const id='vehicle_'+k+'_'+i;doc.definitions.push({id,...itemDefaults('constraint',c),name:'Car '+k+' '+i,visual:'assets/library/model/prop.item/'+id+'.glb'});pool.push({source:'def:'+id,weight:100})}doc.gisSettings.roadStyles[classes[k]]={traffic:{spawn:{enabled:true,pool,count:10}}}}
const saved=serializeWorldLayout(doc,c);assert.ok(saved.length>24000);assert.ok(saved.length<=MAX_WORLD_LAYOUT_CHARS);assert.equal(settings({...c,worldLayout:saved}).worldLayout,saved);const back=normalizeWorldLayout(saved,c);assert.equal(back.definitions.length,44);for(const k of classes)assert.equal(back.gisSettings.roadStyles[k].traffic.spawn.pool.length,10);
assert.equal(MAX_ITEM_DEFINITIONS,96);assert.equal(MAX_VEHICLE_POOL,16);assert.equal(MAX_ROUTE_VEHICLES,10);
assert.equal(vehicleSpawnPool({pool:Array.from({length:20},(_,i)=>({source:'def:car_'+i,weight:10}))}).length,16);
assert.throws(()=>checkedWorldLayoutText('x'.repeat(MAX_WORLD_LAYOUT_CHARS+1)));assert.throws(()=>settings({worldLayout:'x'.repeat(MAX_WORLD_LAYOUT_CHARS+1)}));
assert.equal(normalizeWorldLayout({...doc,definitions:Array.from({length:97},(_,i)=>({id:'d'+i,...itemDefaults('light',c)}))},c),null);
console.log('World capacity tests passed:',saved.length,'characters');
