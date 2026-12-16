// Dedicated editor-only preview worker. Pure JS dependencies do not use the window import map.
import {generateBrush} from './brush-policy.mjs?v=0.4.99-r1';
let source=null;
self.onmessage=({data})=>{try{if(data.source)source=data.source;if(!source)throw Error('GIS source unavailable');const {roads,lots,packing}=generateBrush(source,data.settings,data.layout,{preview:true});self.postMessage({result:{roads,lots,packing}})}catch(e){self.postMessage({error:String(e.message||e)})}};
