import assert from 'node:assert/strict';
import {normalizeEntryDoors,claimVehicleSeat,vehicleEntryStatus} from '../vehicle-door-policy.mjs';
import {vehicleEntryFeedback,vehicleEntryBubble} from '../vehicle-entry-feedback.mjs';
import {encodeWorld,decodeWorld} from '../network-binary.mjs';
const d={preset:'vehicle',approach:[-1.6,0,.8],seat:[-.65,.65,.7],vehicle:{wheelbase:2.8}};
d.entryDoors=normalizeEntryDoors(d);for(const [id,v] of Object.entries(d.entryDoors)){v.enabled=true;v.role=id==='FR'?'driver':'passenger';v.seat=[id.endsWith('L')?.65:-.65,.65,id.startsWith('F')?.7:-.7]}
const o={kind:'constraint',state:'ground',useBy:''};
assert.equal(vehicleEntryStatus(o,d).code,'ready');assert(claimVehicleSeat(o,d,'FR','driver'));assert.equal(vehicleEntryStatus(o,d).free,3);
for(const [id,uid] of [['FL','p1'],['RL','p2'],['RR','p3']])assert(claimVehicleSeat(o,d,id,uid));
assert.equal(vehicleEntryStatus(o,d).code,'full');
const p={hp:100};assert(vehicleEntryFeedback(p,'full',1000));assert.equal(vehicleEntryBubble(p,1001),'Waah udah penuh ya');assert(!vehicleEntryFeedback(p,'full',1500));assert.equal(vehicleEntryBubble(p,4000),'');assert(vehicleEntryFeedback(p,'passenger',5000));assert.equal(vehicleEntryBubble(p,5001),'Boleh numpang?');assert(vehicleEntryFeedback(p,'blocked',5100));assert.equal(vehicleEntryBubble(p,5101),'Aku nggak bisa lewat pintu ini');assert.deepEqual(decodeWorld(encodeWorld({players:{p},items:{}})).players.p.vehicleEntryBubble,p.vehicleEntryBubble);
const occupied={...o,seatClaims:{FR:'driver'}};const same={...d,entryDoors:Object.fromEntries(Object.entries(d.entryDoors).map(([k,v])=>[k,{...v,seat:d.entryDoors.FR.seat}]))};assert.equal(vehicleEntryStatus(occupied,same).code,'overlap');assert.equal(vehicleEntryStatus({...occupied,driveSpeed:2},d).code,'moving');assert.equal(vehicleEntryStatus({...occupied,seatClaims:{}},d).code,'reserved');
