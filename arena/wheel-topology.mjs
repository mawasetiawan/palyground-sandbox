export function looseParts(positions,indices,epsilon=1e-5){
 const count=positions.length/3,triangles=indices?indices.length/3:count/3;if(triangles>100000||triangles%1||count%1)throw Error('Wheel scan requires <=100,000 triangles per mesh');
 const parent=new Int32Array(count),rank=new Uint8Array(count),weld=new Map();for(let i=0;i<count;i++)parent[i]=i;
 const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i]}return i},join=(a,b)=>{a=root(a);b=root(b);if(a===b)return;if(rank[a]<rank[b])[a,b]=[b,a];parent[b]=a;if(rank[a]===rank[b])rank[a]++};
 for(let i=0;i<count;i++){const k=[0,1,2].map(j=>Math.round(positions[i*3+j]/epsilon)).join(',');if(weld.has(k))join(i,weld.get(k));else weld.set(k,i)}
 const idx=i=>indices?indices[i]:i;
 for(let t=0;t<triangles;t++){const i=t*3;join(idx(i),idx(i+1));join(idx(i),idx(i+2))}
 const map=new Map();for(let t=0;t<triangles;t++){const r=root(idx(t*3));if(!map.has(r))map.set(r,[]);map.get(r).push(t)}
 return [...map.values()].map(tris=>{let h=2166136261;for(const t of tris){h=Math.imul(h^t,16777619);for(let k=0;k<3;k++){const i=idx(t*3+k);for(let j=0;j<3;j++)h=Math.imul(h^Math.round(positions[i*3+j]/epsilon),16777619)}}return {triangles:tris,hash:(h>>>0).toString(16)}})
}
