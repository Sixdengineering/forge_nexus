# M3B — Finishing mill
Based on 076ad91. One existing GLB supplies five representative stands. F1–F3 and F5 share instanced batches. F4 retains its inspection layer. Individual number plates, rotating barrel marks and a brighter reflected light panel distinguish the machinery. The roller table stops at the outer frames when loaded. No change to simulation data, dependencies or Blender files.

TypeScript, production build and 21 unit tests passed. Targeted Chromium software WebGL checks covered all five selections, F4 warning and bearing return, direction of 20 rolls and 10 spindles, pause, resume and F3 offline stop. Blocking the model request restored the procedural fallback with 85 marks. The overview sampled 222 draw calls and 495,930 triangles at 1440×810. Instancing saves draw calls while still drawing all five sets of triangles.

Pending local GPU timing, full regression, homepage and physical phones. To roll back, revert the M3B commit.
