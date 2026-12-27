# M4A.8 — Walking the mill, the hall after the owner's photographs, a living exterior (2026-12-27)

Local only: not pushed. Restore point: tag `checkpoint/pre-m4a8` (1b47fbe, M4A.7).

## What changed
- **First-person walk** (Factory floor view): click to take the mouse, WASD relative to the view, Shift hurries, E inspects the machine ahead, R starts again, Escape leaves. Inspection returns to the same spot and view. Drag, on-screen pad and Exit where the mouse cannot be taken. Panels are put away on foot; the simulated-data label stays.
- Collision comes from the drawn plant itself (0.25 m grid, `plant/solids.ts`), with stairs and landings in `plant/paths.ts`: a new crossing over the transfer table, the front gallery, the cooling walkway, two stand landings and the cabins' landings.
- **Interior**: green walkways with worn yellow edges and fitted floor plates (one floor shader), rows of warm and cool high-bay lamps, dark roof, less haze and sun, heat spill to cranes and roof, high window strips on both faces of the walls, chocked roll sets, wound and strapped coils, blue plates that use the interface's names, workers on the painted ways, no red carts.
- **Exterior**: higher opening with a 9 s settle, cloud layer, six flocks, freight train between tunnels, five trucks on closed road circuits, river valley, ridges, fields, woods and four tree habits. Weather, birds and traffic have their own clock (`world.air`); production keeps the simulation clock.
- Fixed on the way: conveyor and downcoiler coils were drawn inside out; the end walls had open corners; F1 to F5 all carried a stencilled F4.

## Tests
| Suite | Result |
|---|---|
| Build, unit | passed, 81/81 (14 new) |
| Walk (new, `npm run qa:walk`) | 32/32 |
| Journey route, control, entry, small | all passed (21, 10, 13, 12) |
| Interface | all parts passed on their last run |
| Simulation UI, line, inspection, smoke | 123/123, 75/75, 27/27, 51/51 |

The M4A.7 failures (smoke, journey light, interface outline) pass now.
Changed tests: the no-vehicles rule now covers everything except `world/traffic.ts` and `world/routes.ts` (owner's decision); eye height 1.75 to 1.7 m; the pad check starts from open floor. `scripts/ui.mjs` can run in parts.
Headless Edge refuses pointer lock, so the walk suite uses a stand-in for that call. The real one was checked by hand-driven script in a visible Edge window: take, look, release on E, take again, Escape.

## Frame cost
Production builds in one browser, 1920x1080, Balanced, RTX 5080, one run, median ms with a forced GPU finish (M4A.7 to M4A.8): opening 2.5 to 2.6, approach 2.4 to 2.8, campus 3.2 to 3.3, doorway 4.1 to 4.2, overview 3.7 to 3.9.

## Not done or not tested
- Performance and Ultra not timed; no laptop, real phone, other browser or screen reader.
- Trucks and train cast a soft patch, not real shadows, and wheels do not turn. No highway or power lines.
- Visitors stay inside the hall and cannot use the rear gallery or the furnace roof.
