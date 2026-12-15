// Animation publication is strictly separate from renderable model assets.
export function glbAnimationOnly(doc){if(!doc||doc.meshes?.length||doc.nodes?.some(n=>n.mesh!==undefined))throw Error('Animation slot requires skeleton-only GLB, without mesh. Use Replace Asset for a model.');
 if(doc.animations?.length!==1)throw Error('Animation GLB must contain exactly one clip.');
 const joints=new Set((doc.skins||[]).flatMap(s=>s.joints||[]));if(!joints.size||[...joints].some(i=>!doc.nodes?.[i]?.name))throw Error('Animation GLB must contain a named skeleton.');
 const channels=doc.animations[0].channels||[];if(!channels.length||channels.some(c=>!joints.has(c.target?.node)||!['translation','rotation','scale'].includes(c.target?.path)))throw Error('Animation channels must target skeleton bones only.');
 return true}
export function assertAnimationScene(source){let mesh=false,bones=0;source?.scene?.traverse(n=>{mesh||=!!n.isMesh;if(n.isBone)bones++});if(mesh||!bones||source?.animations?.length!==1||!source.animations[0].tracks?.length)throw Error('Expected a mesh-free skeleton with exactly one animation clip.');return source}
export function glbJSON(bytes){const v=new DataView(bytes);if(bytes.byteLength<20||v.getUint32(0,true)!==0x46546c67||v.getUint32(4,true)!==2||v.getUint32(8,true)!==bytes.byteLength||v.getUint32(16,true)!==0x4e4f534a||20+v.getUint32(12,true)>bytes.byteLength)throw Error('Invalid GLB v2');return JSON.parse(new TextDecoder().decode(bytes.slice(20,20+v.getUint32(12,true))))}
