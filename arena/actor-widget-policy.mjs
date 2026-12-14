// Independent name, health and chat visibility for computer-controlled actors.
export const NPC_HEALTHBAR_MS=3000;
export function isComputerActor(p){return !!p?.aiSource||p?.actorType==='npc'||p?.actorType==='enemy'}
export function actorWidgetState(previous,p,epoch,now){
 const seq=Number(p.damageSeq)||0,hp=Number(p.hp)||0,reset=!previous||previous.epoch!==epoch||seq<previous.seq||previous.hp<=0&&hp>0;
 const damaged=!reset&&(seq>previous.seq||hp<previous.hp);
 return {epoch,seq,hp,until:hp<=0||reset?0:damaged?now+NPC_HEALTHBAR_MS:previous.until}
}
export function actorWidgetVisibility(p,state,now,chat){
 const ai=isComputerActor(p),alive=p.hp>0;
 return {name:alive&&!ai,health:alive&&(!ai||state?.until>now),chat:alive&&!!chat}
}
