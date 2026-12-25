---
name: forge-web-3d-performance
description: Profile and optimize React Three Fiber/Three.js browser rendering, asset payload, memory and responsiveness; use for performance audits, GLB loading, instancing, LOD and browser fallback.
---

# Web 3D performance
## Workflow
1. Measure baseline with named fixed views, browser version, hardware/GPU, 1280x720 and 1920x1080 where available. Record median and p95 frame time, FPS, draw calls, triangles, loaded bytes, memory indicators, load time and console errors where supported. Use warm/cold samples and equal settings; note unavailable counters instead of inventing values.
2. Target 60 FPS on suitably capable desktops and 30 FPS on supported lower-quality laptops as planning goals only. Initial usable payload target <=20 MB and visible draw calls a few hundred where practical. Do not assert benchmarks until measured. RTX 5080 results cannot stand in for ordinary hardware.
3. Use chunking, progressive loading, lazy detail, instancing repeated static elements, shared assets/materials, texture size control, compressed geometry/texture if loader supports, baked detail, LOD with hysteresis and controlled pixel ratio. Prefer demand rendering when idle; animated views need appropriate frame loop. Avoid rerendering React components every frame. Dispose unused resources without invalidating shared caches.
4. Keep important equipment and interactive hit targets visible; don't cull alarms/signs selected assets or essential structure. Validate geometry/color/visibility before and after. Preserve original assets and benchmark settings; roll back harmful changes.
5. Separate 3D rendering from 1Hz telemetry and UI; lazy chart loading. Test WebGL unavailable/context lost/fetch failure, resize and reduced-motion; show alternate posters and user-facing error.
6. Limit changes to top measured bottleneck; no endless optimization, no headset or Unreal. Time-box experiments with clear stop criteria. Store raw measurements locally; report compact comparison and uncertainties.
## Acceptance
Run same scenario before/after; test controls and asset selection; verify loading/fallback, lack of errors, visual comparison and memory stability over repeat navigation. Do not disable essential controls to inflate FPS.
## Example
"Site view is slow" -> fixed-view baseline, inspect render counts, A/B instancing and texture changes individually; measured result with rollback and visual captures.
