# M4A.6 — One continuous mill, industrial lighting and animated workers (2026-12-27)

Local only: not pushed. Restore point before this work: tag `checkpoint/pre-m4a6` (40ed56d, M4A.5).

## Shared scene
- One canvas (`plant/PlantHost.tsx`) holds the plant. It is moved, not rebuilt, between Chapter 04 of the journey and the line view; `plant/stage.ts` says who is driving it.
- The campus building is never cut open any more. The journey flies to a door on its front wall; the doorway opens onto the plant, whose camera rises to the line view's opening overview.
- The old compact mill is no longer drawn anywhere. Its files remain in `src/mill` only where the new plant still uses them.

## Workers
- Original skinned figures generated in `plant/workers.ts` (17 bones, about 1.75 m, coveralls, vest with reflective bands, gloves, boots, helmet). No external assets; Blender was not used.
- Movement is procedural: `plant/gait.ts` (stride, planted feet, two-bone leg solve, turn before walking, eased starts and stops) over routes in `plant/rounds.ts`.
- Actions: looking round, working the F4 control panel, reading a tablet, pointing.
- Clock: `plant/clock.ts`; holds on pause, restarts on replay or reset, carries across the hand-over, stills under reduced motion.

## Rendering by preset
| | Performance | Balanced | Ultra |
|---|---|---|---|
| Pixel ratio | 1 | up to 1.5 | up to 2 |
| Sun shadow map | 1024 | 2048 | 4096 |
| Bloom, grade, heat shimmer | off (ACES only) | on | on |
| Particles / window shafts | 0.4x / off | 1x / on | 1.6x / on |

All presets: contact shading computed from the floor plan, bounce light from the hot strip, skylight pools, reflections from a generated environment.
Not shipped: screen-space or planar reflections, ray-marched vapour, depth-faded particles, depth of field, anamorphic highlights, screen-space ambient occlusion.

## Hand-over (frozen clock, 1920x1080, interface hidden)
Last Chapter 04 frame against first interactive frame: 0.000 % of pixels differ; F4, crane and a floor mark drift 0.00 px; same camera, lens, canvas, simulation tick and worker clock. Panels then ease the framing across without moving the camera.

## Frame cost (RTX 5080, 1920x1080, frame limit off, old and new alternating in one browser, medians)
| Balanced view | M4A.5 ms (p95) | M4A.6 ms (p95) | Change |
|---|---|---|---|
| Overview | 2.32 (2.6) | 2.56 (2.9) | +10 % |
| Cooling table selected | 1.53 (1.8) | 1.69 (2.0) | +11 % |
| Finishing mill selected | 1.94 (2.2) | 2.11 (2.4) | +9 % |
| F4 selected | 1.69 (2.0) | 1.60 (1.9) | -6 % |
Factory floor (median of three separate runs): 2.95 to 2.46 ms. Overview draw calls 729 to 783, triangles 1.26 to 1.31 million.
These are wall-clock frame times. Script time is within 0.15 ms of them, so CPU and GPU could not be separated; GPU time was not measured. This PC has other GPU load and separate runs swung by up to 40 %, hence the alternating method.
The remaining overview cost is the post pass (about 0.2 ms). The focus dimming was moved into it to keep F4 within budget.

## Load and memory
| | M4A.5 | M4A.6 |
|---|---|---|
| Entry script / campus / plant chunks | 274 / 169 / 88 kB | 276 / 103 / 170 kB |
| Production build | 15.93 MB | 15.89 MB |
| Texture and target memory (estimate) | 105 MiB | 154 MiB |
Production build: home interactive 0.15 s, direct line view ready 1.3 s, Chapter 04 plant visible 2.8 s after jumping straight there.
Heap after repeated visits levels off (development 25 MB over 30 campus visits and 20 home visits; production 18.7 MB and 19.1 MB); listeners, textures and geometries constant.

## Tests
Build passed. Unit 54, smoke 51, line 75, simulation UI 123, inspection 27, homepage 41, interface 129.
Changed on purpose: the homepage suite now checks continuity (one canvas, same pixels, routes, Back, reverse scroll, reduced motion); the journey timing test says the hall is never cut open; the line suite expects the kept plant to stop drawing rather than disappear; the inspection suite waits for the stand bank before reading it (a start-up race it hit once).

## Limitations and unmet points
- The campus building does not have the proportions of the 600 x 72 m hall; the framed doorway covers the change. The opening is a screen rectangle growing from the 3D door.
- No new image textures, normal maps or welds: surface detail is still generated noise, so it is less rich than a textured asset.
- Rougher, descaler and coilers gained equipment but remain plainer than the finishing stands.
- Workers have simple faces and mitten hands; feet drift a few centimetres while starting, stopping and turning. Forklifts stand still.
- Laptops, real phones, other browsers and real fullscreen untested.

## Where to look
- Hand-over: http://127.0.0.1:5173/ then scroll to the end and press Take control.
- Workers: http://127.0.0.1:5173/#/line, camera button, Factory floor.
- Campus: http://127.0.0.1:5173/#/campus, Enter Mill.

## Evidence (local, not committed)
`before-chapter4.png`, `screenshots/`, `handover-motion.webm`, `perf-before*.json`, `perf-after*.json`, `memory-*.json`.
