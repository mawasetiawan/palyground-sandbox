# GIS Procedural Building — runtime library v0.4.93

## Source and structure
This folder is the single home of the procedural building system. The approved standalone v0.4 preview is preserved verbatim as `preview-v0.4.html` (FNV-1a text checksum 57dedcc2). Do not regenerate the GIS dataset to install or update this library.
- `library.mjs`: category tree, architecture profiles, atlas/palette, extensible window and prop registries.
- `extensions.mjs`: import trusted additional library packs here before generation.
- `generator.mjs`: deterministic four-layer geometry and lazy room metadata.
- `world.mjs`: footprint adapter, spatial index, terrain preparation, building plans, entrance queries and navigation hints.
- `physics.mjs`: lazy structural collision, foundations and entrance ramps.
- `renderer.mjs`: player-distance streaming, two atlas materials, geometry disposal.

## Design contract
Input: existing GIS footprint polygons (world X/Z, meters), optional GIS road data and existing area configuration. Stable building ID = pb:<source GIS id>, lot ID = lot_<source GIS id>_L_0. Clean duplicate/collinear points, normalize winding, triangulate; reject invalid polygons. Preserve non-building area types and authored GLB model overrides, including random model choice. Skip footprints near authored spawn, AI, scene and building anchors. Existing GIS source is never modified. No new GIS request or capture is required. Historical footprint datasets do not contain reliable use, height or floor count; current automatic selection is a deterministic area/seed heuristic (1–5 floors), not surveyed architecture. Changing the profile registry/seed can change assignments; keep existing profile IDs stable.

Hierarchy: building > commercial > retail, warehouse, office; building > residential > house. Categories inherit a base use (shop, office, home); extensions may register more descendants and profiles. The approved catalog has 16 profiles, five palettes per profile, 17 window types, 26 sidewalk, 49 ground and 33 rooftop prop types, context-dependent upper-floor details. Not all props appear on each building. No vegetation is introduced. Four geometry layers: sidewalk, ground, upper, rooftop. Original v0.4 atlas embedded as a data URI, used by both Solid and Glass material families. Geometry records use seven floats per vertex: x,y,z,u,v,shade,material (0 solid/1 glass); UV v starts at top in generator, converted at renderer boundary.

## Extend the library
Register trusted code in a separate pack and import it from extensions.mjs. Use unique stable IDs. Category parent must exist. Base use must be shop, office or home. Profile attributes are validated; use existing palette keys and windows or register a new window before the profile.
```js
import {registerCategory, registerProfile, getProfile, registerModule} from './library.mjs';
registerCategory({id:'hotel', parent:'commercial', label:'Hotel', use:'office'});
registerProfile('hotel', {...getProfile('office'), category:'hotel', label:'Hotel'});
registerModule({
 id:'hotel-service-box', category:'hotel', layer:'rooftop',
 width:.6, depth:.6, draw:B=>B(0,0,.6,.6,0,.5,'B3')
});
```
The draw callback is layer-specific: sidewalk receives B(edge-relative interval and heights), edge and slot; ground B(x,z,width,depth,lo,hi,color,topColor) relative to reserved placement; upper B(u0,u1,o0,o1,lo,hi,color,topColor) relative to facade slot/floor; rooftop receives B,C,Q helpers. Consult generator.mjs for exact helper argument conventions. `registerWindow(id,draw)` receives {a,b,lo,hi,lod,frame,pane,profile}; generator fills wall outside opening. Extension placement respects category inheritance and available slots; it does not automatically guarantee semantic appropriateness, watertightness or collision. Test new packs before merging. No arbitrary remote script execution.

## Runtime integration
GIS surface policy calls prepareBuildingTerrain(raw,layout,roads), using road-graded DEM and authored foundation rules where applicable. Fine DEM fills eligible footprint grid points to a level base and avoids road-adjacent cells; coarse DEM cannot safely flatten small lots, so a flat structural plinth/skirt bridges elevation. Floors and collider elevations are independent of visual LOD. Steep or narrow entrances may be flagged inaccessible. This is conservative fill, not full excavation/retaining-wall simulation.

Inline GIS: area-visuals manages buildings. Streamed GIS: world-gis-stream owns the building manager independently of terrain chunk detail. Editor view uses camera distance, gameplay uses active player distance. Three.js renderer merges each building into Solid and Glass meshes; shared materials, per-mesh geometry disposed when dropped. Initial world loading is not reopened for building detail streaming.

Default distances: 0–45 m full, 45–110 m simplified, 110–240 m mass, beyond culled. Hysteresis 8 m; scan interval 220 ms; bounded one-build scheduling (24/50/95 ms), max 12 full and 32 simplified buildings, 224 wanted buildings, temporary downgrade when dense. Huge or complex footprints get mass-only geometry; visual LOD can be lower than requested due to safety caps. These are budgets, not a measured frame-rate guarantee.

Settings: GIS Properties > Procedural Buildings: enabled, architecture (auto or registered profile), near/mid/far, seed. Optional persisted `gisSettings.proceduralBuildings`; absent values use defaults without requiring a rewrite of old maps. Apply via normal scenario update/save. Toggle off to restore prior lot visuals. Existing explicit GLB, road, terrain, class and actor properties remain authoritative.

## AI / interaction contract
```js
import {worldTerrain} from './gis-surface-policy.mjs'; // from arena/
import {buildingAttributes, nearestBuildingEntrance, buildingNavigationWaypoint}
 from './procedural-building/world.mjs';
const g=worldTerrain(world);
const door=nearestBuildingEntrance(g, actor,{range:25,minClearWidth:.81});
const meta=door&&buildingAttributes(g,door.buildingId,{includeRooms:true});
const waypoint=buildingNavigationWaypoint(g,actor,target,{radius:.38});
```
Stable entrance ID, kind, width/clearWidth, position, outside, inside, normal, state, accessible, interaction tag. Rooms include ground-floor center/bounds with lazy derivation, not a multi-floor navigation graph. Main entrance is open when generated; service entrance closed. AI seeks get entry/exit hints, including Ally/Enemy free navigation; collision/probes and existing road rules still decide movement. No new autonomous building occupation behavior. Structural collision uses lazy per-building cache (192), independent of meshes. Ground floor, roof and perimeter are physical; open entry/ramp tested. Windows and closed service doors block traversal. Furniture, staircase connections, upper-room traversal, actual door animation/locks/interaction mechanics are not yet implemented. Treat inaccessible or huge mass-only buildings as non-interactive.

## Verification and known limits
180 isolated checks on final candidate: 144 geometry combinations (16 profiles × 3 polygons × 3 LODs), finite positions, valid UV/material, monotonic triangle counts (max 21,218 in fixtures), raw DEM immutability, slope/foundation fixtures, custom GLB and spawn protection, opt-out/cache behavior, room and doorway metadata, actual game capsule crossing (within 0.077 m of interior waypoint), AI entry/exit hint and radius rejection, extension registry, syntax of touched modules, import aliases. These are code-level fixtures, not browser end-to-end or live multiplayer tests. No real map GPU/FPS benchmark, exhaustive geometry overlap audit, building access on arbitrary slopes, or full navmesh verification yet. Test actual map before relying on NPC building interactions.

## Experimental procedural district (candidate 0.4.94)
`district.mjs` creates deterministic secondary road rows and rectangular infill footprints in a derived runtime dataset; the GIS source and hash are never rewritten. Opt in under GIS Properties > Procedural District. Requires a streamed `gisRef`, roads, areas and procedural buildings enabled. Legacy inline GIS unchanged. Branches have stable generated IDs, parent links and bounded road/lot budgets. Native road grading, junction detection, chunk renderer, traffic attributes, route rows, minimap and collision use the derived dataset. Existing GIS buildings and authored actors are conservatively reserved (AABBs; long authored curves can reserve a large area). Generated lots have continuous 2.84 m curb rings and flat platform/skirt collision; outside approach ramp is conditional, inaccessible doors are flagged. Existing GIS sidewalk clipping remains conservative; this does not repair every old missing side. Native route followers can use generated lanes but automatic inter-route turn planning is not implemented. Source paths retained; no generated dataset publication. Rectangular footprints only in this candidate; no cross-link/loop search. Isolated generator tests on synthetic terrain passed; browser, real-map, GPU/FPS and multiplayer tests pending. Do not merge without review.

## Candidate 0.4.96 — sidewalk surface and terrain platform
All sides share one flat platform, without elevation-based edge suppression. The common GIS preparation path uses native smoothed route ribbons, rounded junctions and authored curves as blockers; runtime heightfield fill includes sidewalk footprint, with a fine local terrain shoulder where space permits. Complete offset ring preferred; whole-ring width reduction when necessary; if impossible, convex polygon subtraction preserves safe residual sidewalk surfaces instead of dropping entire sides. Shared local triangles supply visual foundation and collision; long doorway ramp removed, short threshold retained. Dense existing GIS footprints can overlap roads/neighbors, so some rings cannot be complete. Coarse DEM cannot always flatten the exact polygon in vehicle height sampling; retaining skirts and local collision remain. Original source data not changed. See candidate checkpoint for measured tests and limitations.
