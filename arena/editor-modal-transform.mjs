// World axes X/Y/Z; Y is vertical.
export function transformConstraint(code,shift,mode){const axis=['KeyX','KeyY','KeyZ'].indexOf(code);return axis<0?null:{axis,plane:!!shift&&mode!=='rotate'}}
export function constrainVector(v,c){return c?v.map((n,i)=>c.plane?i===c.axis?0:n:i===c.axis?n:0):[...v]}
export function constrainedScale(f,c){return c?[0,1,2].map(i=>c.plane?i===c.axis?1:f:i===c.axis?f:1):[f,f,f]}
export function removeGISFromDraft(doc){const next={...doc};delete next.gis;delete next.gisRef;return next}
