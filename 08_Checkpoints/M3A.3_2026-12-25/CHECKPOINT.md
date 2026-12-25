# M3A.3 checkpoint (2026-12-25)
Textured Blender F4 integrated in the website (app/src/mill/f4.ts, app/src/assets/hsm-fm-f4.glb). Screenshots are kept locally in screenshots/.
Roll back: revert this milestone's commit. Re-export: blender --background --factory-startup --python 03_Blender_Assets/HSM-FM-F4_M3A2/export_glb.py

| Line view, 1920x1080, RTX 5080, headless Edge | Before | After |
|---|---|---|
| Draw calls | 294 | 289 |
| Triangles | 54,052 | 142,584 |
| Frame, limit off (mean / p95) | 0.79 / 1.2 ms | 0.77 / 1.2 ms |
| Line view ready (dev server) | 1.89 s | 2.02 s |
| F4 model in place | - | 2.35 s |
| Transferred (dev server) | 22.9 MB | 30.5 MB |
| Textures in renderer | 20 | 40 |

F4 texture memory: 92 MiB estimated (RGBA8 with mipmaps). GLB: 7.3 MB.
Tests: build, unit 21/21, inspection 26/26, line 74/74, simulation UI 107/107, homepage 25/25.