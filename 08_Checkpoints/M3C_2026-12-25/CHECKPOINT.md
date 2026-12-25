# M3C — Roughing mill
Base 7c77ca5. The new procedural R-01 uses merged static geometry, reused materials, cast paint wear and a motor with a twin-output gearbox. The drive spindles follow the work rolls. Four main rolls and two edger rolls share the existing motion clock. The camera and selection bounds fit the new assembly. No new downloads, dependencies, telemetry changes or Blender files.

A continuous slab-to-strip mesh uses an illustrative taper. The 70 mm gap matches the demonstrator's visible strip thickness. This is fictional geometry, not a process calculation.

TypeScript and production build passed, with the Vite chunk-size advisory. 22 unit tests passed, including backup roll contact, strip clearance and table exclusion. Targeted Chromium software WebGL checks covered rougher selection, desktop and emulated phone layout, rotation, reduced motion, pause, resume, offline stop, homepage reveal to Take control, and F4 bearing warning and return. One small-viewport overview sample showed 218 draw calls and 510,848 triangles. This is not a GPU timing benchmark.

Pending full Windows browser regression, physical phone and GPU timings. Revert the M3C commit to roll back.

## Verified on RTX 5080 (2026-12-25, headless Edge, 1920x1080, frame limit off)
| View | Before: mean ms, calls, triangles | After |
|---|---|---|
| Line overview | 0.84, 221, 495,918 | 0.81, 218, 510,848 |
| Rougher | 0.76, 190, 492,092 | 0.65, 146, 503,598 |
| Finishing mill | 0.66 | 0.67 |
| F4 stand / bearing | 0.74 / 0.79 | 0.74 / 0.81 |

Run-to-run variation is about 0.1 ms. Tests: build, unit 22/22, simulation UI 111/111, inspection 27/27, line 74/74, homepage 25/25. Rougher checked by eye (selected, edger side, drive side, phone, homepage end). No code changes were needed after applying.
Known: by the dimensions, the lower part of each edger roll overlaps a table roller and side beam slightly; not noticeable in the captures. Not run: ordinary laptop, physical phones.
