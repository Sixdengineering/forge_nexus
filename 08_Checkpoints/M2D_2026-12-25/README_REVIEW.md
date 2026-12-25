# M2D review: cinematic industrial environment

## Look first
- `final/journey.webm`: the whole journey, forwards, back and Take control.
- `final/desktop/`, `final/mobile/`: campus, roof lift, open hall, final line, line view, finishing mill.
- `final/states/`: F4 warning, F3 offline, two orbit extremes (alternate camera), furnace, fallback, reduced motion.
- `reference/`: the two supplied references.

## Built
- Cut-away hall that stays round the line in the journey and the line view: corrugated walls, two bands of windows, X-braced columns, part-depth roof trusses, overhead crane with cab and hook, rear walkway with stairs, yellow railings, stand-top guard rails.
- Warm lamps and key light with one static shadow map, wet floor, worn paint, brushed rolls, strip and furnace glow, steam at the descaler and cooling table (follows stop, pause and reduced motion).
- Lower, more frontal cameras. Campus building resized to enclose the interior (60 x 18 x 11.2); lifting roof shows trusses and cyan edges.
- Chapter text moved off the building and machinery.
- Repeated parts instanced, materials shared. No Blender, new dependencies, external assets or services. No F4 inspection redesign.

## Behaviour changes to check
- The 3D journey scene is now built 0.4 s after the first screen loads, not on first scroll. A visitor who never scrolls still pays that GPU and memory cost.
- Line-view orbit is narrower (azimuth -1.3 to 0.95, was -1.8 to 1.15).
- Stand click areas are slightly narrower so neighbouring stands do not steal clicks.

## Tests (headless Edge, Windows, RTX 5080)
| Suite | Result |
|---|---|
| typecheck, build | passed |
| unit | 21/21 |
| landing smoke | 51/51 |
| line view | 74/74 |
| simulation UI | 107/107 |
| journey | 75/75 |
| npm audit | 0 vulnerabilities |

New checks: no chapter text over any machine at 1920x1080, 1280x720, 390x844, 360x740; no single-frame spike across Take control. The hand-over check now samples below the closing button (which leaves the screen there); its limit of 14 is unchanged.

## Performance (mean frame cost, frame limit off, 1920x1080)
| View | M2C | M2D |
|---|---|---|
| line view | 0.47 ms, 249 calls, 27.6k tris | 0.66 ms, 288 calls, 32.6k tris |
| journey, exterior | 0.10 ms | 0.10 ms |
| journey, middle | 0.96 ms, 186 calls | 0.88 ms, 192 calls |
| journey, line | 0.75 ms, 249 calls | 0.76 ms, 288 calls |

Raw files: `perf-*.json`. Scene ready: about 1.1 s journey, 1.6 s line view (local dev server).

## Skills
Invoked for M2D: forge-cinematic-experience, forge-industrial-3d-assets. The forge-web-3d-performance and forge-testing-release guidance, loaded earlier in the project, was followed without invoking them again.

## Short of the references, or untested
- Geometry is procedural; materials and lighting are flatter than the concept art.
- No water curtains; the furnace mouth and stairs are simpler; the crane does not move.
- The overview still has a dark band below the floor, and empty sides at orbit extremes (walls face inwards only).
- Not tested: ordinary laptops, real phones (emulation only), other browsers.
