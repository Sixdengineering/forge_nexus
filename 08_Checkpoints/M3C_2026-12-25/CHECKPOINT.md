# M3C — Roughing mill
Base 7c77ca5. The new procedural R-01 uses merged static geometry, reused materials, cast paint wear and a motor with a twin-output gearbox. The drive spindles follow the work rolls. Four main rolls and two edger rolls share the existing motion clock. The camera and selection bounds fit the new assembly. No new downloads, dependencies, telemetry changes or Blender files.

A continuous slab-to-strip mesh uses an illustrative taper. The 70 mm gap matches the demonstrator's visible strip thickness. This is fictional geometry, not a process calculation.

TypeScript and production build passed, with the Vite chunk-size advisory. 22 unit tests passed, including backup roll contact, strip clearance and table exclusion. Targeted Chromium software WebGL checks covered rougher selection, desktop and emulated phone layout, rotation, reduced motion, pause, resume, offline stop, homepage reveal to Take control, and F4 bearing warning and return. One small-viewport overview sample showed 218 draw calls and 510,848 triangles. This is not a GPU timing benchmark.

Pending full Windows browser regression, physical phone and GPU timings. Revert the M3C commit to roll back.
