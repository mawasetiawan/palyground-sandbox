// Visual-only per-slot runtime curve settings. No GLB edits, no new keyframes.
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export const CURVE_MODES=['off','spline','adaptive','approximate'];
export const CURVE_MASKS=['all','lower','upper'];
export const CURVE_RANGES={curveStrength:[0,1],curveRadius:[.025,.5],curveThreshold:[30,150],curveTension:[0,1],curveSeam:[0,.15]};
export function sanitizeCurve(v={}){const r={};if(CURVE_MODES.includes(v.curveMode))r.curveMode=v.curveMode;if(CURVE_MASKS.includes(v.curveMask))r.curveMask=v.curveMask;for(const [k,[a,b]] of Object.entries(CURVE_RANGES))if(typeof v[k]==='number'&&Number.isFinite(v[k]))r[k]=clamp(v[k],a,b);return r}
export function curveRule(config,slot,loop=true){return {curveMode:'off',curveStrength:1,curveRadius:slot==='run'?.25:.14,curveThreshold:60,curveTension:.35,curveSeam:slot==='run'?.06:0,curveMask:'all',...sanitizeCurve(config?.[slot]),loop}}
export function curveBoneAllowed(name,mask){const lower=/hips|pelvis|thigh|upleg|upperleg|lowerleg|calf|shin|leg|foot|toe|ankle/i.test(name);return mask==='all'||(mask==='lower'?lower:!lower)}
