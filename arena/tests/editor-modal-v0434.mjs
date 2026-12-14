import assert from 'node:assert/strict';
import {transformConstraint,constrainVector,constrainedScale,removeGISFromDraft} from '../editor-modal-transform.mjs';
assert.deepEqual(constrainVector([1,2,3],transformConstraint('KeyY',true,'translate')),[1,0,3]);
assert.deepEqual(constrainedScale(2,transformConstraint('KeyX',false,'scale')),[2,1,1]);
const d={gisRef:{hash:'test'},gisSettings:{roads:false},actors:[{id:'keep'}]};const r=removeGISFromDraft(d);assert.ok(!r.gisRef&&d.gisRef);assert.deepEqual(r.actors,d.actors);assert.deepEqual(r.gisSettings,d.gisSettings);
