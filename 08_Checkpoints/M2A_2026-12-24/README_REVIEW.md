# FORGE NEXUS - M2A: cinematic scroll foundation (2026-12-24)

Fictional plant, simulated data. M2B not started. No new dependencies.

## Built
- Scroll introduction in three chapters: exterior, mill (hotspot), production line (existing 3D scene), then Take control.
- Begin journey / Explore freely; Skip, Back, three progress markers, scroll cue.
- Native page scroll only; the 3D canvas takes no input there. Scrolling never touches the simulation.
- Automatic hero zoom removed; the approach is now driven by scroll.
- Phone header is one row (brand and badge); "Simulated Data" is a dot and label on both views.
- The simulation clock now also runs on the introduction.

## Tests (final)
| Run | Result |
|---|---|
| Journey QA (4 sizes, reverse, keyboard, touch, reduced motion, console) | 58/58 |
| Landing smoke | 51/51 |
| 3D line (M1B) | 74/74 |
| Twin behaviour (M1C.1) | 107/107 |
| Logic tests | 18/18 |
| Typecheck and production build | passed |

Tests changed because requirements changed: smoke uses Explore freely instead of Enter Mill, expects the scroll cue as the only idle motion, and measures the hero against the width without the scrollbar.

## Motion recording
journey.webm: 13.5 s at 1280x720, captured from headless Edge's screencast and encoded by the browser itself. Forward, hold, reverse.

## Fixed during the milestone (three correction cycles)
Journey bar ran off phone screens; Back from the line lost the reading position; empty view on a fast first scroll; badge clipped at 320 px; and the 3D scene was not drawn until scrolling stopped.

## Limitations
- The image-to-3D change is a cross-fade between two different pictures, not one continuous camera move; half-way both are visible.
- The hotspot sits on an illustrative roof; the image is not the 3D model.
- Zoom to 145% makes the 1672x941 image visibly soft, more so on high-density phones.
- Take control is a view change: the free view is framed for a smaller area, so the picture shifts.
- Reduced motion uses three stills with cuts, keeping the same scroll length, rather than stacked sections.
- Returning to the journey keeps your place only through Take control then Back.
- Touch was emulated; no physical phone. Edge only. Frame rate during scrolling was not measured.
- 320 px: the line heading wraps over the 3D view.