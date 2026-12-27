# M4A.7 — One true-scale world (2026-12-27)

Local only: not pushed. Restore point: tag `checkpoint/pre-m4a7` (640dd8f, M4A.6).

## What changed
- One canvas, camera system, sun and clock for the whole page (`src/world`). The steelworks stands in metres round the 600 x 72 m hall. The old campus scenes, masked doorway and screen rectangle are gone.
- A real entrance: bay 28 of the front wall, x 106.5 to 118.5, with sliding leaves. The camera passes through it.
- No vehicles, including in the two fallback stills (`scripts/posters.mjs` remakes them).
- Tracked slabs, strip and coils (`plant/tracking.ts`), cranes with separate bridge, trolley and hoist (`plant/lifting.ts`), and original Blender-made workers on planned footsteps.

## Critical defects
- Missing exterior geometry (29 of 37 development loads at 640dd8f): drawing path removed. 42 uncached development loads and 15 production loads, 0 incomplete.
- Exterior hidden behind Chapter 04: 0 exterior parts drawn. Draw calls 768 to 306, frame 4.80 to 2.18 ms. GPU 1.50 ms; the timer gave no usable reading for the old build there.

## Frame cost
RTX 5080, 1920x1080, Balanced, production builds alternating in one browser, better of two runs (frame / GPU ms):

| View | 640dd8f | M4A.7 | Draw calls |
|---|---|---|---|
| Overview | 2.81 / 2.08 | 1.63 / 1.26 | 780 to 309 |
| Cooling | 1.91 / 1.43 | 1.50 / 1.18 | 424 to 317 |
| Finishing | 2.26 / 1.89 | 1.60 / 1.30 | 496 to 200 |
| F4 | 1.77 / 1.51 | 1.53 / 1.10 | 360 to 147 |

Dearest moment: the doorway, 2.90 ms, 523 draws. Other programs share this graphics card and runs varied. Loads and frame times were measured at 5d223df; only foliage colours, the stills and a label background changed after that.
Production build 10.5 MB (was 15.6). Cold production load: site 1.2 s, mill 5.2 s, longest frame while loading 0.49 s. Texture memory about 166 MiB (was 154).

## Tests
| Suite | Result |
|---|---|
| Build, unit | passed, 67/67 |
| Simulation UI, line, inspection | 123/123, 75/75, 27/27 |
| Journey: control, entry, small screens | 10/10, 13/13, 12/12 |
| Journey: route | 20/21. After scrolling back the camera was exact, but the light was 0.2 % short of daylight when sampled |
| Smoke | 47/51. The four checks expected the fallback still at 1600x900; it is now 1920x1080 |
| Interface | 128/129. The downcoiler outline check compared single frames, and some frames also redraw moving shadows |

`scripts/smoke.mjs` and `scripts/ui.mjs` were corrected for the last two rows but not rerun. The route check is unchanged.

## Rendering coverage
| State | Techniques |
|---|---|
| Improved | instancing and merged geometry, distance detail, culling through the doorway, generated surface variation, one sun and sky, contact shade and bounce light, exposure adaptation, floor reflections, window shafts, adaptive resolution (Performance) |
| Active | single tone mapping with ungraded interface, bloom, spray, steam, sparks, heat shimmer, ray-marched vapour (Ultra) |
| Approximated | weld seams (rougher only) |
| Rejected, not measured | planar reflections, anamorphic streaks, motion blur, depth of field in guided views |
| Outstanding | depth-faded particles; slight shimmer on thin distant rails |

## Not done or not tested
- Performance and Ultra were not timed after the draw-call reduction. Before it, both were slower than M4A.6 in the overview (3.83 and 4.06 ms against 3.14 and 3.25).
- No integrated-graphics laptop: 30 FPS there is a design target, not a result. No real phone, other browser or screen reader.
- Workers' fingers are not separately jointed. Coilers, descaler and rougher remain simpler than the finishing stands.

Recordings (local, not in Git): `journey.webm`, `production.webm`, `cold-load.webm`.
