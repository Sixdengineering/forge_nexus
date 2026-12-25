# FORGE NEXUS - M2C: cinematic factory reveal (2026-12-24)

Fictional plant, simulated data. M2D not started. No new dependencies, assets or Blender work.

Reference: no image arrived with the request; used the cut-away building (top right) of the concept mockup.

## The shot
Campus -> approach -> roof lifts with cyan guides -> near wall and west end sink -> the existing line -> surroundings dissolve into the line view's light -> Take control.
- One canvas and one camera; the line model is the same code the line view uses.
- No two pictures are ever overlaid: the photograph fades to dark before the campus appears.
- Take control passes the last frame to the line view, which starts from that framing and eases to its own.
- Scrolling back reverses exactly. Scroll never touches the simulation.
- Reduced motion: three stills (exterior, campus, opened hall) with cuts; no hand-over animation.

## Tests (final)
| Run | Result |
|---|---|
| Journey QA, incl. camera continuity, overlap and hand-over | 71/71 |
| Landing smoke | 51/51 |
| 3D line | 74/74 |
| Twin behaviour | 107/107 |
| Logic, incl. shot-list tests | 21/21 |
| Typecheck, production build, npm audit | passed, 0 vulnerabilities |

Hand-over: largest frame-to-frame change 9.8 of 255 in the sampled 3D area.

## Performance (RTX 5080, headless Edge, dev server, 1920x1080, frame limit off, one sample each)
| Point | M2B | M2C |
|---|---|---|
| Campus chapter | 0.57 ms, 173 draws | 0.92 ms, 186 draws |
| Roof and wall opening (heaviest) | n/a | 1.25 ms, 369 draws, 88,046 triangles |
| Dissolve | n/a | 0.96 ms, 308 draws |
| Final line | 0.69 ms | 0.71 ms, 249 draws |
| Free line view | 0.51 ms | 0.46 ms |

Ordinary hardware, integrated graphics and phones were not measured.

The 3D code (about 268 kB gzip) is now fetched 0.4 s after the landing page appears, instead of on first scroll.

## Skills invoked
forge-cinematic-experience, forge-web-3d-performance, forge-testing-release (Skill tool).

## Limitations
- The line sits in the hall at its own scale; the hall is far longer than the platform, so floor is bare around it.
- The roof leaves the frame and is then removed; walls sink into the ground. Stylised, not engineered.
- The reveal ends with the hall dissolved, not standing around the line.
- At Take control the toolbars fade in and the view eases to the smaller frame over about a second; the top edge of the picture is covered by the toolbars.
- The photograph to campus change is a dip through dark, not a camera move.
- Free campus "Enter Mill" still changes view with a fade, not the reveal.
- Touch emulated; Edge only.