import assert from 'node:assert/strict';
import {boundaryFor,projectBoundary,insideBoundary,shapeInsideBoundary,boundaryOutline,boundaryTrace,cameraBoundaryView,boundaryViolation} from '../world-boundary.mjs';
import {SCREEN_ANCHORS,anchorPoint,anchorOffset,screenAnchor} from '../screen-anchor.mjs';
import {normalizeLoadingLayout} from '../loading-layout-policy.mjs';
import {pose,validate} from '../hud-layout.mjs';
const cfg={arena:1000,maxZoom:28},layout={gisRef:{size:1000}},b=boundaryFor(layout,cfg);
assert.equal(b.padding.left,196);assert.equal(boundaryFor({},cfg).enabled,false);
const manual=boundaryFor({...layout,boundary:{enabled:true,auto:false,padding:{left:100,right:20,top:30,bottom:40},roundness:50}},cfg);
assert.equal(manual.cx,40);assert.equal(manual.r,220);assert(!insideBoundary(manual,480,460));const q=projectBoundary(manual,490,490,1);assert(insideBoundary(manual,q.x,q.z,1));assert(boundaryOutline(manual).every(([x,z])=>insideBoundary(manual,x,z)));assert(!shapeInsideBoundary(manual,{x:479,z:0},{min:[-2,0,-2],max:[2,2,2]},1));assert(boundaryTrace(manual,{x:490,z:0},null,1).normal[0]<0);assert(boundaryViolation(manual,{x:490,z:0},null,1)>boundaryViolation(manual,{x:485,z:0},null,1));
const camera=cameraBoundaryView(1000,{x:540,y:30,z:0},{x:470,y:0,z:0},100,2.4);assert(camera.x<=499&&camera.far<2);const normal=cameraBoundaryView(1000,{x:50,y:30,z:0},{x:0,y:0,z:0},50,1.7);assert.equal(normal.far,100);
for(const k of SCREEN_ANCHORS){const [u,v]=anchorPoint(k),p=anchorOffset(k,0,0,800,600,{left:20,top:30,width:100,height:50});assert.equal(20+p.x+100*u,800*u);assert.equal(30+p.y+50*v,600*v)}
assert.equal(screenAnchor('invalid'),undefined);assert.equal(pose({anchor:'middle-right',x:-4}).anchor,'middle-right');assert.equal(pose({x:11}).x,11);assert.equal(pose({x:11}).anchor,undefined);assert.equal(normalizeLoadingLayout({mobile:{title:{anchor:'bottom-right',x:-5}}}).mobile.title.x,-5);assert.equal(normalizeLoadingLayout({mobile:{title:{anchor:'bad',x:-5}}}).mobile.title.x,0);
assert.equal(validate({schema:'roundbox.ui-layout/1',kind:'hud',layers:[{id:'chat',desktop:{anchor:'bottom-center',x:0,y:-3}}]},'hud').layers[0].desktop.anchor,'bottom-center');
console.log('Boundary and anchors tests passed');
