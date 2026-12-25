# M3E — Reheating furnace

Apply once after M3D. The handoff patch intentionally leaves PROJECT_STATUS.md to the integrator so it preserves local M3D verification notes.

HSM-FUR-01 now has an open service side, five burner connections, three flues and a raised discharge door. The existing slab extends through the furnace. The door stays raised for continuous production. Chamber brightness uses synthetic zone temperature and valve opening. Geometry and heat response are illustrative. No new dependencies or changes to simulation data.

Production build passed with the existing large chunk advisory. Unit tests passed 26/26. Checked Chromium software WebGL at 1280×720 and emulated 390×844, including a closer discharge view. Checked reduced motion, normal animation, pause and offline residual heat.

On Windows, run the browser suites including the new furnace assertions in qa:twin. Check the homepage handoff and RTX timings, then record results in PROJECT_STATUS.md. Physical phone testing remains open.

## Verified on RTX 5080 (2026-12-25, headless Edge, 1920x1080, frame limit off)
| View | Before: mean ms, calls, triangles | After |
|---|---|---|
| Line overview | 0.82, 225, 520,238 | 0.80, 207, 528,650 |
| Furnace | 0.54, 135, 286,464 | 0.51, 86, 74,960 |
| Rougher / descaler | 0.69 / 0.56 | 0.64 / 0.57 |
| Finishing mill | 0.68 | 0.66 |
| F4 stand / bearing | 0.81 / 0.90 | 0.75 / 0.82 |

Run-to-run variation is about 0.1 ms. Tests: build, unit 26/26, landing smoke 51/51, line 74/74, simulation UI 117/117, inspection 27/27, homepage 25/25. Checked by eye: furnace, discharge door, chamber, rear, line stopped, phone, homepage final frame.

Fixed:
- The F-01 sign was a box, so the lettering repeated on its edges; it is now a flat plate.
- The landing smoke test rejected the model's in-memory blob: addresses as external requests. It had failed since M3A.3, where it was not run.

Still open: edger rolls overlap a table roller and side beam slightly (from M3C). Not run: ordinary laptop, physical phones.
