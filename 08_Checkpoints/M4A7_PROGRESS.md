# M4A.7 progress (context recovery record)
Local only. Do not push. Restore point: tag `checkpoint/pre-m4a7` (640dd8f).

## Baseline (640dd8f, RTX 5080, 1080p, dev server)
Chapter 1: 292 draws, 1.4 ms. Doorway: 970 draws, 3.5 ms. Chapter 4: 914 draws, 3.3 ms, of which 143 draws were the hidden campus. Line view: 779 draws, 2.6 ms. Build 15.89 MB. Exterior geometry missing in 29 of 37 dev loads.

## Architecture
- One canvas (`src/world/WorldCanvas.tsx`), kept for the life of the page and moved between pages by `plant/PlantHost.tsx`. Pages describe what they want through `plant/stage.ts`.
- `world/site.ts` site plan in metres round the 600 x 72 m hall; `world/journey.ts` route and captions (pure); `world/Rig.tsx` every camera; `world/Light.tsx` sun, shadows, haze, adaptation; `world/sight.ts` portal culling through the entrance and distance detail; `world/Render.tsx` shadow refresh, warm-up, post.
- Entrance: bay 28 of the front wall, x 106.5 to 118.5, 11.4 m high, sliding leaves (`world/skin.ts`). Both wall faces come from `plant/facade.ts`.
- Old `campus/` and `daylight/` folders deleted (the defective exterior path and the masked doorway went with them).

## Stages
1 plan and route: done. 2 skin and entrance: done. 3 districts, no vehicles: done, needs polish. 4 sky, light, grading: first pass. 5 surfaces and machinery detail: started. 6 workers: not started. 7 tracking and cranes: cranes done (`plant/lifting.ts`, `plant/cranes.ts`), slabs and strip next. 8 LOD and presets, 9 tests and suites, 10 evidence: not started.

## Next action
Production tracking in `plant/tracking.ts` and `plant/process.ts`, then workers, then tests (`tests/timeline`, `tests/district`, `scripts/journey.mjs` still describe the old scene).
