// World-space actor coordinates. Y is independent of horizontal arena size.
export const ACTOR_Y_MAX=20000;
export function actorPositionLimits(type,arena=22){
 const scene=type==='scene',edge=scene?10000:arena/2;
 return {min:[-edge,scene?-10000:0,-edge],max:[edge,ACTOR_Y_MAX,edge]}
}
export function normalizeActorPosition(value,type,arena){
 const {min,max}=actorPositionLimits(type,arena);
 return min.map((lo,i)=>typeof value?.[i]==='number'&&Number.isFinite(value[i])?Math.max(lo,Math.min(max[i],value[i])):0)
}
export function checkedSnapY(y,type,name='Actor'){
 const {min,max}=actorPositionLimits(type);
 if(!Number.isFinite(y)||y<min[1]||y>max[1])throw Error(name+': terrain snap outside '+min[1]+'–'+max[1]+' m actor Y range');
 return y
}
