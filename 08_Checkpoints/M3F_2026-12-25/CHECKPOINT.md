# M3F — Run-out cooling table

Apply once after c6d9595. The patch leaves PROJECT_STATUS.md to the integrator to preserve local results.

HSM-COL-01 has six numbered banks, nine outlets per bank, a rear manifold and a drain channel. Water and steam use synthetic cooling flow and aggregate valve opening. The strip tint is an illustrative spatial gradient independent of temperature telemetry. The roller heights and index marks follow the reduced strip in the run-out section. No new dependencies or changes to the simulator.

Build passed with the existing Vite chunk advisory. Unit tests passed 30/30. Checked selected, close and emulated phone views in software Chromium. After a pause correction, successive frames held the same water phase and opacity. Reduced motion held the phase at zero. Offline cleared water and impact opacity.

Pending Windows browser suites including smoke and the new qa:twin assertions, homepage handoff, GPU comparison, laptop and physical phone. The separate M3C edger overlap remains open.

## Verified on RTX 5080 (2026-12-25, headless Edge, 1920x1080, frame limit off)
| View | Before: mean ms, calls, triangles | After |
|---|---|---|
| Line overview | 0.69, 207, 528,650 | 0.79, 198, 542,302 |
| Cooling table | 0.44, 107, 438,438 | 0.53, 92, 434,010 |
| F4 stand / bearing | 0.75 / 0.82 | 0.74 / 0.83 |

Most views read about 0.1 ms higher, including ones this milestone did not change; the same baseline commit measured 0.80 ms in the overview a session earlier, so treat it as run-to-run variation. Tests: build, unit 30/30, landing smoke 51/51, line 74/74, simulation UI 120/120, inspection 27/27, homepage 25/25. Checked by eye: all six banks, streams, strip colour, line stopped, phone, homepage final frame.

Fixed: the heat halo over the strip glowed at full strength across the cooled end, hiding most of the strip's colour change. It now fades along the six banks (mill/Effects.tsx). Sampled green channel between banks went from 223-113 to 222-70.

Still open: edger rolls overlap a table roller and side beam slightly (from M3C). Not run: ordinary laptop, physical phones.
