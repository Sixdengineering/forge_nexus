# M3G — Downcoiler

Apply once after 9e93016. The integration patch excludes PROJECT_STATUS.md to preserve local verification history.

HSM-COIL-01 has an entry pinch pair, a mandrel with a layered coil, three wrapper rolls and a drive. The continuous strip crosses the top of the coil and follows a quarter turn. This is a fixed-diameter demonstration with the simulated mandrel rpm slowed tenfold for visibility. No coil growth, ejection cycle or production control is simulated.

Build and 33 unit tests passed with the existing Vite chunk advisory. Targeted Chromium software WebGL checks covered normal rotation on all six shafts, pause, reduced motion and offline stop. No RTX performance claims.

After integration check all Windows suites including landing smoke, the final homepage frame, draw calls and GPU timing. Physical phone and ordinary laptop testing remain pending. The earlier edger overlap is outside this patch.

## Verified on RTX 5080 (2026-12-25, headless Edge, 1920x1080, frame limit off)
| View | Before: mean ms, calls, triangles | After |
|---|---|---|
| Line overview | 0.76, 198, 542,302 | 0.79, 222, 552,200 |
| Downcoiler | 0.47, 85, 74,314 | 0.48, 104, 83,918 |
| Cooling table | 0.50, 92, 434,010 | 0.53, 113, 443,788 |
| Furnace / rougher / descaler | 0.47 / 0.65 / 0.55 | 0.48 / 0.66 / 0.55 |
| Finishing mill | 0.67 | 0.68 |

Run-to-run variation is about 0.1 ms. The six separate shafts add about 24 draw calls to the overview. Tests: build, unit 33/33, landing smoke 51/51, line 74/74, simulation UI 123/123, inspection 27/27, homepage 25/25. Extra checks: resume after pause, all six shafts at zero under reduced motion from a fresh load, no phone overflow, no console errors. Checked by eye: selected view, pinch frame, drive side, top, emulated phone, homepage final frame.

Fixed: the heat halo ended in a hard edge just past the pinch frame, showing as a translucent rectangle over the frame and a line across the strip. It now fades out over its last 1.5 m (mill/Effects.tsx).

Still open: the strip end stops bluntly after the quarter turn (by design: no coil growth or ejection); edger rolls overlap slightly (from M3C). Not run: ordinary laptop, physical phones.
