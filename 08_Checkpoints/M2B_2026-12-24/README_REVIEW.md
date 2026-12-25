# FORGE NEXUS - M2B: interactive factory campus (2026-12-24)

Fictional plant, simulated data. M2C (roof removal) not started. No new dependencies or external assets.

## Design reference
No image arrived with the M2B message. Used the top-left screen of the concept mockup (aerial dusk plant with HSM label) and the hero photograph.

## Built
- Journey: exterior photograph, then a 3D campus approached by scrolling, then the existing 3D line.
- Campus: mill hall with sawtooth roof and lit glazing, warehouses, two cooling towers, two chimneys, vapour, tanks, pipe racks, roads, railway with wagons, woodland, hills, sunset sky, shadows, haze.
- Cyan outline with an anchored Hot Strip Mill label; site-plan minimap with a view-direction marker.
- Free view (#/campus, "Look around"): limited orbit and zoom, Reset view, Enter Mill, Back.
- Explore freely, Back, Skip, reduced motion and WebGL fallback preserved.
- Modular: positions in campus/layout.ts; textures drawn in code (campus/textures.ts).

## Tests (final)
| Run | Result |
|---|---|
| Journey and campus QA | 68/68 |
| Landing smoke | 51/51 |
| 3D line | 74/74 |
| Twin behaviour | 107/107 |
| Logic | 18/18 |
| Typecheck, production build, npm audit | passed, 0 vulnerabilities |

## Performance (RTX 5080, headless Edge, dev server, 1920x1080, frame limit off; one sample each)
| View | M2A mean frame | M2B mean frame |
|---|---|---|
| Exterior | 0.07 ms | 0.10 ms |
| Middle chapter | 17.3 ms (zoomed photograph) | 0.64 ms (3D campus, 173 draw calls, 58,902 triangles) |
| Line chapter | 0.50 ms | 0.72 ms |

The middle chapters show different content, so that row is not like for like, and the cause of M2A's 17 ms was not investigated. The line chapter costs about 0.2 ms more. The free line view is unchanged (0.51 ms, 249 draw calls). Campus code adds 6 kB gzip; the shared three.js chunk loads when 3D is first needed. Ordinary hardware and phones were not measured.

## Limitations
- Procedural, stylised geometry: not photorealistic. Trees and hills are simple solids; no vehicles or people.
- Photograph to campus, and campus to line, are cross-fades between different pictures; both show midway.
- The campus layout does not match the photograph building for building.
- Orbit works in the separate "Look around" view, not while scrolling, to keep scrolling and touch free.
- Shadows are computed once; vapour is soft sprites.
- At 320 px the minimap is very small and has no caption.
- Touch emulated; Edge only.