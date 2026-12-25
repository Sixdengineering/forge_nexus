# M3H — Edger clearance and coil seam

Apply once after 73776f5. The patch excludes PROJECT_STATUS.md to preserve the integrator's local notes.

Four feed rollers and their marks now share revised centre positions. The side beams stop outside the edger and have separate legs on both sides. The slab path, vertical rolls and overall roller count are preserved. Minimum longitudinal clearances in illustrative scene units are 0.16 from the table rollers to the vertical rolls, 0.09 to the bearing blocks, 0.10 from the beams to the blocks and 0.08 from the legs to the footing.

The outer surface of the fixed-diameter coil wrap blends into the drum over its final 45 degrees. This is a visual approximation. Strip thickness in that blend is illustrative. No growth or ejection cycle is modelled.

Build passed with the existing chunk advisory. Unit tests passed 36/36. Inspected both edger sides and the coil close-up in Chromium software WebGL and the downcoiler at 390×844. Checked reduced motion, normal rotation, pause and offline stop. Retained 44 marks with the detailed bank loaded.

Pending Windows suites, homepage transition and GPU measurements. Keep physical-device and laptop checks open.

## Verified on RTX 5080 (2026-12-25, headless Edge, 1920x1080, frame limit off)
| View | Before: mean ms, calls, triangles | After |
|---|---|---|
| Line overview | 0.70, 222, 552,200 | 0.79, 224, 552,272 |
| Rougher | 0.72, 140, 513,410 | 0.61, 142, 513,482 |
| Downcoiler | 0.50, 104, 83,918 | 0.47, 104, 83,966 |
| Cooling / furnace / descaler | 0.50 / 0.49 / 0.57 | 0.50 / 0.46 / 0.51 |
| Finishing mill | 0.75 | 0.62 |

Frame times moved both ways by about 0.1 ms: run-to-run variation. Tests: build, unit 36/36, landing smoke 51/51, line 74/74, simulation UI 123/123, inspection 27/27, homepage 25/25. All 13 edger, roll, coiler and table angles change when running, hold on pause, resume, and stay at zero under reduced motion. No console errors or phone overflow. Checked by eye: both edger sides, top, upstream view, coil seam side and close, default coiler view, emulated phone, homepage final frame.

No code changes were needed. The edger overlap recorded since M3C is closed. The strip's colour still ends where its tail meets the drum, with no raised face. Not run: ordinary laptop, physical phones.
