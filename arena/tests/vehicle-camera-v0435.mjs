import assert from 'node:assert/strict';
import {vehicleZoomOffset} from '../vehicle-camera-policy.mjs';
const c={vehicleZoomEnabled:true,vehicleZoomExtra:4,vehicleZoomSpeedExtra:6,vehicleZoomReferenceSpeed:15,vehicleZoomResponse:4};
let z=0;for(let i=0;i<120;i++)z=vehicleZoomOffset(z,true,15,c,1/60);assert.ok(z>9.99&&z<=10);for(let i=0;i<120;i++)z=vehicleZoomOffset(z,false,0,c,1/60);assert.ok(z<.01);assert.equal(vehicleZoomOffset(0,true,15,{...c,vehicleZoomEnabled:false},.1),0);
