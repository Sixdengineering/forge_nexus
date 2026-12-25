# M3I — Mill lighting and material detail

Apply once after 1c079a9. PROJECT_STATUS.md stays with the integrator to preserve previous verification notes.

Cooler hall lighting and stronger steel highlights separate the machinery from the warm strip. The shared materials reuse existing paint and brush textures. The floor has square slab joints and smaller wet patches. The moving strip adds seeded oxide streaks and darker edges. Its last arc darkens toward the drum using M3H's seam profile. Reflected strip light dims on a line hold. No added lights, new dependencies or machinery geometry changes. The coil remains a fixed-size visual model.

Build passed with the existing chunk advisory. Unit tests passed 38/38. Compared paused 1280×720 Chromium software WebGL overviews with the detailed finishing bank loaded, checked the selected coil and emulated 390×844 rougher, and confirmed the offline scenario stopped the line. Both overview samples showed 225 draw calls, 552,284 triangles and 61 textures. Counts alone do not establish GPU frame time.

Check the Windows browser suites, line and homepage lighting match, coil seam, offline spill, F4 focus, cooling gradient and RTX timings before acceptance. Physical phone and laptop testing remain open.

## Verified on RTX 5080 (2026-12-25, headless Edge, 1920x1080, frame limit off)
| View | Before: mean ms, calls, triangles | After |
|---|---|---|
| Line overview | 0.78, 224, 552,272 | 0.82, 224, 552,272 |
| Furnace | 0.47, 86, 75,676 | 0.52, 87, 75,700 |
| Rougher | 0.63, 142, 513,482 | 0.69, 142, 513,482 |
| Finishing mill | 0.68, 134, 520,332 | 0.71, 134, 520,332 |
| Cooling table | 0.52, 113, 443,836 | 0.57, 113, 443,836 |
| Downcoiler | 0.47, 104, 83,966 | 0.53, 104, 83,966 |

Every view read 0.03 to 0.06 ms higher. That is inside the usual run-to-run variation of about 0.1 ms, so it is not established as a cost, though the added texture sampling could account for it. Tests after the fixes: build, unit 38/38, landing smoke 51/51, line 74/74, simulation UI 123/123, inspection 27/27, homepage 25/25.

Matching views (paused, fixed tick, reduced motion) compared by eye: line, low floor angle, furnace, rougher, finishing mill, cooling table, downcoiler, coil seam, F4 stand and bearing, line offline, homepage final frame, emulated phone. No console errors or phone overflow. The four sheets in screenshots/ show before on the left, after on the right.

Fixed two regressions in the patch:
- The brighter window tint turned the warm glazing texture pale sage. The emissive colour is now #5081ff, giving blue-grey panes (mill/HallShell.tsx).
- The brushed roughness map read as ribbing on small flat parts (pinch-frame guides, bearing blocks). Those materials and the coil now use a soft grain; the rollers keep the original (mill/surfaces.ts, mill/materials.ts).

Not run: ordinary laptop, physical phones.
