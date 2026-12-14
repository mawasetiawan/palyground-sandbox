import assert from 'node:assert/strict';
import {outlinerRange} from '../outliner-range-policy.mjs';
import {isBankEntity} from '../object-template-rack.mjs';
const order=['a','b','d','e'];assert.deepEqual(outlinerRange(order,'a','e'),order);assert.deepEqual(outlinerRange(order,'e','b'),['b','d','e']);assert.deepEqual(outlinerRange(order,'missing','d'),['d']);assert.deepEqual(outlinerRange(order,'a','c'),[]);
assert.equal(isBankEntity({entryKind:'entity',actor:{id:'template'}}),true);assert.equal(isBankEntity({entryKind:'entity',actor:{id:'npc_a'}}),false);assert.equal(isBankEntity({origin:'class',actor:{id:'any'}}),true);assert.equal(isBankEntity({origin:'world',entryKind:'entity',actor:{id:'template'}}),false);console.log('Outliner range and class rack origin fixtures passed');
