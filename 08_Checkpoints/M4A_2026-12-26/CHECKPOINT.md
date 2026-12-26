# M4A — Premium industrial digital twin interface (line view, #/line)

Built on M3M.1 (ffaf5d6). Local only: not pushed. M4B not started.
Design reference: the owner's approved image, kept locally as reference.webp (not committed).
Screenshots (local, 1672x941): screenshots/1-explore-overview.png, 2-monitor-line.png, 3-monitor-f4-warning.png, 4-inspect-bearing.png.

## Built
- The 3D view fills the screen. The camera frames the plant into the part no panel covers.
- Top bar: back, brand (returns to the site), Explore / Monitor / Inspect, "Simulated Data", fullscreen.
- Left toolbar: factory overview, layers (labels, warning markers, outline), hide interface, three presentation views, reset camera.
- Cyan outline around the selection; amber bearing marker and leader line; labels hide behind machines and stay clear of panels.
- Floating inspector: identity, chips, warning, segmented gauge, 60 s trend with the fictional limit, readings, stand list, close and collapse.
- Inspect mode: F4 keeps the bearing close-up. Other machines get a closer view and their component list, with no internal inspection claimed. The previous camera view is restored.
- Process bar with six original isometric SVG drawings; arrow keys move along it.
- Simulation dock (bottom right): scenario, clock, pause; expands to replay and reset.
- Phones: inspector as a bottom sheet, 3x2 section grid.
- Fixed on the way: the mill floor contact shadow was rebuilt on every 3D re-render, leaking graphics resources and going blank. It predates M4A; mode switching made it visible. It is now baked once.

## Differences from the reference
- The plant is our real-time 3D model, not the reference's rendered picture (lighting, textures, beacon, hall).
- F4 sits larger and a little further right. The outline follows housing and cables, so it is more jagged; the shared walkway is left out.
- Inspector holds more than the reference: warning sentence, collapse button, "Simulated data", all five readings, stand list and notes (it scrolls).
- Additions the reference does not show: back button, simulation dock, "last 60 s (simulated)" wording.
- Icons and process drawings are our own. System fonts only.

## Tests (headless Edge 159, RTX 5080)
Build passed. Unit 42/42, smoke 51/51, simulation UI 123/123, inspection 27/27, homepage 24/24, line 74/74, new interface suite (scripts/ui.mjs, npm run qa:ui) 107/107.
Homepage chapters 01 to 03 and the campus view, before and after: at most 0.001 % of pixels differ.

Existing checks changed because the behaviour changed on purpose:
- twin.mjs: "temperature chart only for F4" is now "each stand shows its own temperature trend".
- twin.mjs: replay and reset are clicked after opening the simulation dock.
- journey.mjs: arrival looks for the new mode bar, not the old two-link header.
- mill.mjs: touch drag and pinch start on the open canvas (the old point now lies on the section buttons).
The interface suite replaces the browser's fullscreen call with a stand-in: headless Edge refuses real fullscreen.

## Frame cost (mean ms, 1920x1080, frame limit off; two alternating runs each; about 11-14 % other GPU load)
| View | M3M.1 | M4A | M4A draw calls (was) |
|---|---|---|---|
| Overview | 1.03 / 1.03 | 1.39 / 1.12 | 287 (287) |
| Downcoiler | 0.71 / 0.70 | 0.80 / 0.77 | 180 (147) |
| Cooling table | 0.76 / 0.75 | 0.82 / 0.81 | 170 (155) |
| Furnace | 0.72 / 0.72 | 0.81 / 0.78 | 149 (131) |
| Rougher | 0.94 / 0.93 | 1.19 / 1.18 | 249 (193) |
| Descaler | 0.75 / 0.76 | 0.84 / 0.85 | 191 (161) |
| Finishing mill | 0.95 / 0.95 | 1.27 / 1.23 | 236 (176) |

The cost is up to about 0.3 ms (about 30 %) per frame: a larger canvas, plus the outline redrawing the selection. Worst case is the finishing mill, 737,872 to 1,215,278 triangles.

## Memory (JS heap after forced GC)
| Growth per visit | M3M.1 dev / production | M4A dev / production |
|---|---|---|
| Campus and line (16 visits) | 0.15 / 0.15 MB | 0.15 / 0.15 MB (flat over the last half) |
| Homepage and line (12 visits) | 0.05 / 0.04 MB | 0.05 / 0.03 MB |
30 extra mode cycles: geometries (222), textures (70), listeners and DOM nodes unchanged; heap +0.7 MB.

## Limitations
- Ordinary laptop and physical phone not tested; real fullscreen not tested; other browsers and screen readers not tested.
- The F4 close-up softens its background only up to about 2048x1024 rendered pixels; larger and high-density screens get dimming alone.
- The line suite's intermittent freeze (see M3M.1) happened once in four line-suite runs during M4A. Cause still not found; a rerun passes.
- The three existing presentation views are unchanged.
