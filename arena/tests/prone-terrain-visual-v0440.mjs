import {proneTerrainSurface,proneTerrainTarget,proneVisualGain} from '../prone-terrain-visual.mjs';
let checks=0;const check=(v,m)=>{if(!v)throw Error(m);checks++},near=(a,b)=>Math.abs(a-b)<1e-8;
for(const [gx,gz] of [[0,0],[.3,0],[0,.5],[-.5,.3],[.8,-.6]]){const n=5,size=8,heights=Array.from({length:n*n},(_,i)=>Math.round(10*(20+gx*((i%n)*2-4)+gz*(Math.floor(i/n)*2-4)))),g={n,size,heights};for(const r of [.12,.24,.48])for(const yaw of [0,Math.PI/2,Math.PI,-Math.PI/2,Math.PI/4]){
 const x=.3,z=.7,y=20+gx*x+gz*z,N=Math.hypot(gx,1,gz),p={x,z,y:y+r*(N-1),hp:100,prone:true,grounded:true},t=proneTerrainTarget(g,p,r,p,yaw);check(!!t,'valid ground');check(near(t.offset,-r*(N-1)),'offset');const [lx,ly,lz]=t.normal,c=Math.cos(yaw),s=Math.sin(yaw);check(near(c*lx+s*lz,-gx/N)&&near(ly,1/N)&&near(-s*lx+c*lz,-gz/N),'yaw-local normal');
 for(const disabled of [{prone:false},{grounded:false},{flying:true},{hp:0},{possession:{itemId:'car'}},{y:p.y+1}])check(proneTerrainTarget(g,{...p,...disabled},r,p,yaw)===null,'disabled or platform');
}}
const g={n:2,size:2,heights:[0,4,8,16]};const a=proneTerrainSurface(g,-.5,-.5),b=proneTerrainSurface(g,.5,.5);check(near(a.y,.3)&&near(b.y,1.1),'triangle diagonal height');check(proneTerrainSurface(g,2,0)===null,'outside grid');
const steep={n:2,size:2,heights:[0,100,0,100]},p={x:0,z:0,y:5,hp:100,prone:true,grounded:true};check(proneTerrainTarget(steep,p,.24,p,0)===null,'wall slope rejected');
let amount=1;for(let i=0;i<60;i++)amount*=1-proneVisualGain(1/60);check(amount<.00001,'smooth exit settles');check(proneVisualGain(0)===0,'zero frame time');
console.log(checks+' prone visual assertions passed');
