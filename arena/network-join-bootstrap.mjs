// Private-room join must wait for an authoritative map snapshot containing this player.
export const hasInitialWorld=(world,uid)=>!!(world?.mapId&&world?.players?.[uid]&&Number.isFinite(world.tick));
export async function waitInitialWorld({uid,current,read,accept,active=()=>true,clock=()=>performance.now(),sleep=ms=>new Promise(r=>setTimeout(r,ms)),timeout=20000,onStage=()=>{}}){
 const deadline=clock()+timeout;let issue='';onStage('Host menerima join · menunggu world dan spawn…');
 // Let the normal delta subscription deliver its baseline first.
 while(active()&&clock()<deadline){
  if(hasInitialWorld(current(),uid))return current();
  await sleep(Math.min(350,Math.max(0,deadline-clock())));
  if(!active()||clock()>=deadline)break;
  if(hasInitialWorld(current(),uid))return current();
  try{const v=await read();if(!active())break;if(v)accept(v);if(hasInitialWorld(current(),uid))return current();issue='Snapshot host belum berisi spawn pemain.'}catch(e){issue=e?.message||String(e)}
 }
 if(!active())throw Error('Join dibatalkan.');
 throw Error('Host sudah menerima join, tetapi snapshot/spawn belum diterima. '+(issue||'Pastikan tab host aktif dan coba lagi.'));
}
export function withDeadline(promise,ms,message){let timer;return Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(message)),ms)})]).finally(()=>clearTimeout(timer))}
