// Rest-pose parent linear basis (column-major, including parent scale).
const finite=v=>Array.isArray(v)&&v.every(Number.isFinite),I=[1,0,0,0,1,0,0,0,1];
const mul=(m,v)=>[m[0]*v[0]+m[3]*v[1]+m[6]*v[2],m[1]*v[0]+m[4]*v[1]+m[7]*v[2],m[2]*v[0]+m[5]*v[1]+m[8]*v[2]];
function inverse(m){const [a,d,g,b,e,h,c,f,i]=m,A=e*i-f*h,B=c*h-b*i,C=b*f-c*e,D=f*g-d*i,E=a*i-c*g,F=c*d-a*f,G=d*h-e*g,H=b*g-a*h,J=a*e-b*d,det=a*A+b*D+c*G;if(!Number.isFinite(det)||Math.abs(det)<1e-12)return null;return [A,D,G,B,E,H,C,F,J].map(x=>x/det)}
const basis=b=>finite(b.parentBasis)&&b.parentBasis.length===9?b.parentBasis:I;
const length=b=>Math.hypot(...mul(basis(b),b.position));
export function boneLengthRatio(s,t,fallback=1){const a=length(s),b=length(t);return a>1e-7&&b>1e-7?b/a:fallback}
export function rigLengthRatio(source,target){const ratios=[];for(const [name,s] of source){const t=target.get(name);if(t&&s.parent===t.parent){const r=boneLengthRatio(s,t,0);if(r>0&&Number.isFinite(r))ratios.push(r)}}ratios.sort((a,b)=>a-b);return ratios.length?ratios[Math.floor(ratios.length/2)]:1}
export function convertBoneTranslation(values,s,t,fallback=1){if(!finite(values)||values.length!==3)return null;const inv=inverse(basis(t));if(!inv)return null;const ratio=boneLengthRatio(s,t,fallback),delta=mul(basis(s),values.map((x,i)=>x-s.position[i]));return mul(inv,delta.map(x=>x*ratio)).map((x,i)=>x+t.position[i])}
export function convertBoneScale(values,s,t){if(!finite(values)||values.length!==3||!finite(s.scale)||!finite(t.scale))return null;return values.map((v,i)=>Math.abs(s.scale[i])>1e-8?t.scale[i]*v/s.scale[i]:t.scale[i])}
