# M3E — Reheating furnace

Apply once after M3D. The handoff patch intentionally leaves PROJECT_STATUS.md to the integrator so it preserves local M3D verification notes.

HSM-FUR-01 now has an open service side, five burner connections, three flues and a raised discharge door. The existing slab extends through the furnace. The door stays raised for continuous production. Chamber brightness uses synthetic zone temperature and valve opening. Geometry and heat response are illustrative. No new dependencies or changes to simulation data.

Production build passed with the existing large chunk advisory. Unit tests passed 26/26. Checked Chromium software WebGL at 1280×720 and emulated 390×844, including a closer discharge view. Checked reduced motion, normal animation, pause and offline residual heat.

On Windows, run the browser suites including the new furnace assertions in qa:twin. Check the homepage handoff and RTX timings, then record results in PROJECT_STATUS.md. Physical phone testing remains open.
