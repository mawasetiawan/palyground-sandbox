// Ground gait names are stable published slots. Never choose a clip by filename,
// legacy map setting, or arbitrary first clip.
export const GROUND_GAITS=['idle','walk','run','sprint'];
export const groundGait=k=>GROUND_GAITS.includes(k);
export const publishedGait=(clips,k)=>groundGait(k)&&clips['RB_slot_'+k]?'RB_slot_'+k:null;
export function normalizedGaitMotion(p,scale=1,walkSpeed=2.6){if(!Number.isFinite(p.motionVX)||!Number.isFinite(p.motionVZ))return p;const speed=Math.hypot(p.motionVX,p.motionVZ),factor=Math.max(.01,Number(scale)||1);if(speed<=Math.max(.12,walkSpeed*.08)*Math.min(1,factor))return {...p,motionVX:0,motionVZ:0};return {...p,motionVX:p.motionVX/factor,motionVZ:p.motionVZ/factor}}
