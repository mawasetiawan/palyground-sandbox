import assert from 'node:assert/strict';
import {normalizeEntryDoors,availableVehicleDoors,claimVehicleSeat,releaseVehicleSeat,vehicleHasSeat,vehicleSeatCount,vehicleBoardingBusy,swapVehicleSeat} from '../vehicle-door-policy.mjs';
import {encodeWorld,decodeWorld} from '../network-binary.mjs';
const d={preset:'vehicle',approach:[-1.4,0,0],seat:[0,.65,0],facing:0,vehicle:{wheelbase:2.4}};
d.entryDoors=normalizeEntryDoors(d);for(const [id,door] of Object.entries(d.entryDoors)){door.enabled=true;door.role=id==='FR'?'driver':'passenger';door.seat=[id.endsWith('L')?.65:-.65,.65,id.startsWith('F')?.65:-.65]}
const o={kind:'constraint',state:'ground',useBy:''},w={players:{},items:{car:o}};
assert.equal(availableVehicleDoors(o,d)[0].id,'FR');
for(const [uid,door] of [['a','FR'],['b','FL'],['c','RL'],['d','RR']]){assert(claimVehicleSeat(o,d,door,uid));assert(vehicleHasSeat(o,uid,door));assert.equal(o.useBy,'a');w.players[uid]={possession:{itemId:'car',doorId:door,phase:'approach'}}}
assert.equal(vehicleSeatCount(o),4);assert.equal(availableVehicleDoors(o,d).length,0);assert(!claimVehicleSeat(o,d,'RR','e'));assert(vehicleBoardingBusy(w,o,'a'));for(const p of Object.values(w.players))p.possession.phase='active';assert(!vehicleBoardingBusy(w,o,'a'));
assert(releaseVehicleSeat(o,'b','FL'));assert.equal(o.useBy,'a');assert(claimVehicleSeat(o,d,'FL','e'));assert(!releaseVehicleSeat(o,'wrong','FL'));assert(!swapVehicleSeat(o,d,'a','FR','FL'));assert(releaseVehicleSeat(o,'a','FR'));o.useBy='';o.state='ground';assert.equal(availableVehicleDoors(o,d)[0].id,'FR');assert(claimVehicleSeat(o,d,'FR','f'));assert.equal(o.useBy,'f');assert.deepEqual(decodeWorld(encodeWorld(w)).items.car.seatClaims,o.seatClaims);o.driveSpeed=3;assert.equal(availableVehicleDoors(o,d).length,0);
