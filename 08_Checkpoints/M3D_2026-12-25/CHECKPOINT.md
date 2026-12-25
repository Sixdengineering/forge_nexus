# M3D — Descaler cutaway
Depends on M3C. D-01 retains the HSM-DSC-01 registry ID. Replaced the intersecting nozzles and rollers with two headers, twelve fan jets, a cutaway hood, a drain trough and driven pinch rolls. Both machines reuse the same geometry batching and badge helpers. The pressure and flow mapping is illustrative. No changes to simulation readings, dependencies or external assets.

TypeScript, production build and 24 unit tests passed. Vite still advises splitting large chunks. Checked both curtains in Chromium software WebGL at 1280×720 and emulated 390×844 with reduced motion. The overview sample showed 226 draw calls and 520,250 triangles. No hardware timing claims.

Pending Windows browser regression, GPU timings and real phone testing. Revert the descaler commit alone to retain M3C.

## Verified on RTX 5080 (2026-12-25, headless Edge, 1920x1080, frame limit off)
| View | Before: mean ms, calls, triangles | After |
|---|---|---|
| Line overview | 0.79, 218, 510,848 | 0.85, 225, 520,238 |
| Descaler | 0.62, 143, 493,378 | 0.56, 120, 87,020 |
| Rougher | 0.64 | 0.67 |
| Finishing mill | 0.57 | 0.67 |
| F4 stand / bearing | 0.71 / 0.78 | 0.75 / 0.81 |

Run-to-run variation is about 0.1 ms. Tests: build, unit 24/24, simulation UI 114/114, inspection 27/27, line 74/74, homepage 25/25. Descaler checked by eye (selected, close, line stopped, phone, homepage end). Applied as the second commit of M3D.patch; its M3C commit was already on main (same patch ID). Only PROJECT_STATUS.md conflicted. No code changes were needed.
Not run: ordinary laptop, physical phones.
