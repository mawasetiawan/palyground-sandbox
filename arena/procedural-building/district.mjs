// Compatibility adapter: brush is the only automatic GIS district source.
// Captured building polygons are retained in the source asset but not used at runtime.
import {brushDataset} from '../procedural-district/brush-policy.mjs';
export function districtActorSignature(layout){return JSON.stringify((layout?.actors||[]).map(a=>[a.id,a.type,a.position,a.rotation,a.scale,a.points,a.closed,a.road,a.generateArea,a.entity,a.visual,a.defId]))}
export function districtDataset(dataset,settings,layout){return brushDataset(dataset,settings,layout)}
