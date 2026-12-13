import assert from 'node:assert/strict';
import {findApproachPath,approachPathLength} from '../approach-navigation.mjs';
const a={x:3,y:0,z:0},b={x:-3,y:0,z:0};
const clear=(a,b)=>{const n=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.05));for(let i=1;i<=n;i++){const x=a.x+(b.x-a.x)*i/n,z=a.z+(b.z-a.z)*i/n;if(Math.abs(x)<1.5&&Math.abs(z)<2.2)return false}return true};
const route=findApproachPath(a,b,clear);
assert.ok(route.length>1);assert.ok(route.some(q=>Math.abs(q.z)>=2.2));assert.ok(route.every((q,i)=>clear(i?route[i-1]:a,q)));assert.deepEqual(route.at(-1),b);assert.ok(approachPathLength(a,route)>6);
assert.equal(findApproachPath(a,b,()=>true).length,1);assert.equal(findApproachPath(a,b,()=>false),null);assert.equal(findApproachPath(a,b,(a,b)=>b.x>0),null);
console.log('Approach A* routes around chassis and never crosses a blocked segment');
