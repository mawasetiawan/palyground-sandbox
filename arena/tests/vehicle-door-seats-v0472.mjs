import assert from 'node:assert/strict';
import {normalizeEntryDoors,activeEntryDoors,rankEntryDoors,possessionSeat,vehicleAvailable} from '../vehicle-door-policy.mjs';
const old={preset:'vehicle',approach:[-1.4,0,0],seat:[.1,.65,.2],facing:15,radius:1,vehicle:{wheelbase:2.4}};
const migrated=normalizeEntryDoors(old);for(const door of Object.values(migrated)){assert.deepEqual(door.seat,old.seat);assert.equal(door.seatFacing,15);assert.notEqual(door.seat,old.seat)}
const d={...old,entryDoors:migrated};let n=0;
for(const [id,door] of Object.entries(d.entryDoors)){door.enabled=true;door.seat=[++n,.65,-n];door.seatFacing=n*10}
d.entryDoors=normalizeEntryDoors(d);
for(const id of ['FL','FR','RL','RR']){const door=d.entryDoors[id];assert.deepEqual(possessionSeat(d,id).seat,door.seat);assert.equal(possessionSeat(d,id).facing,door.seatFacing);assert.notEqual(door.seat,door.attach);assert.deepEqual(rankEntryDoors(d,{x:0,y:0,z:0},a=>({x:a[0],y:a[1],z:a[2]}),['FL','FR','RL','RR'].filter(k=>k!==id))[0].seat,door.seat)}
d.entryDoors.RR.enabled=false;assert(!activeEntryDoors(d).some(x=>x.id==='RR'));assert.deepEqual(possessionSeat(d,'RR').seat,d.entryDoors.RR.seat);
assert.deepEqual(possessionSeat(d,null).seat,old.seat);assert.equal(possessionSeat(d,null).facing,old.facing);assert.deepEqual(possessionSeat({...d,preset:'mounted'},'FR').seat,old.seat);assert.equal(vehicleAvailable({kind:'constraint',state:'possessed',useBy:'npc1'}),false);
