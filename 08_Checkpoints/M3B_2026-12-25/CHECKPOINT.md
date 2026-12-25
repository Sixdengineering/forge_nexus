# M3B — Finishing mill
Based on 076ad91. One existing GLB supplies five representative stands. F1–F3 and F5 share instanced batches. F4 retains its inspection layer. Individual number plates, rotating barrel marks and a brighter reflected light panel distinguish the machinery. The roller table stops at the outer frames when loaded. No change to simulation data, dependencies or Blender files.

TypeScript, production build and 21 unit tests passed. Targeted Chromium software WebGL checks covered all five selections, F4 warning and bearing return, direction of 20 rolls and 10 spindles, pause, resume and F3 offline stop. Blocking the model request restored the procedural fallback with 85 marks. The overview sampled 222 draw calls and 495,930 triangles at 1440×810. Instancing saves draw calls while still drawing all five sets of triangles.

Pending local GPU timing, full regression, homepage and physical phones. To roll back, revert the M3B commit.

## Verified on RTX 5080 (2026-12-25, headless Edge, 1920x1080, frame limit off)
| View | Before: mean / p95 ms, calls, triangles | After |
|---|---|---|
| Line overview | 0.72 / 0.9, 289, 142,584 | 0.72 / 0.9, 221, 495,918 |
| Finishing mill | 0.57 / 0.7, 216, 135,836 | 0.58 / 0.7, 148, 489,170 |
| F4 stand | 0.59 / 0.7 | 0.72 / 0.8 |
| F4 bearing | 0.58 / 0.7 | 0.85 / 1.1 |

In the two F4 views the renderer counters show only the second (F4) pass, so their calls and triangles are not listed.
Tests: build, unit 21/21, simulation UI 109/109, inspection 27/27, line 74/74, homepage 25/25. All five stands and the F4 close-up checked by eye.
Fixed after applying: number plates and paint material did not disable fog, so plates were blank on the homepage's final frame.
Not run: ordinary laptop, physical phones.
