# M3M.1 — Receiving and dispatch end bays

Applied from M3M.1_EndBays.patch on M3M (93d39f6). Local only: not pushed (owner's instruction).

## Verified (2026-12-26, headless Edge 159, RTX 5080)
- Build, unit 42/42, landing smoke 51/51, simulation UI 123/123, inspection 27/27, homepage 24/24, line 74/74 (see the freeze below). No console errors.
- All six sections select by label and by clicking the machine. Both hall ends and the orbit limits viewed.

## Frame cost (mean ms, 1920x1080, frame limit off, two runs each, GPU idle)
| View | M3L (df10a96) | M3M | M3M.1 |
|---|---|---|---|
| Line overview | 0.85 / 0.84 | 0.96 / 0.85 | 1.40 / 0.89 |
| Close-ups (range) | 0.50 to 0.79 | 0.51 to 0.88 | 0.53 to 0.85 |
| Homepage opening | 1.54 / 1.52 | 1.41 / 1.64 | 1.61 / 1.63 |
| Homepage middle | 1.10 / 1.10 | 1.19 / 1.18 | 1.23 / 1.17 |
| Homepage end | 0.96 / 1.09 | 0.99 / 0.98 | 1.07 / 1.02 |

The three builds are within run-to-run variation; M3M.1's 1.40 did not repeat.
Line view: 287 draw calls and 783,792 triangles (M3M 281 and 710,022; M3L 279 and 701,422).

## Memory (JS heap after forced GC; 16 campus-line and 12 homepage-line visits)
| Growth per visit | Dev server | Production build |
|---|---|---|
| Campus and line | 0.15 MB (last half -0.09) | 0.15 MB (last half -0.06) |
| Homepage and line | 0.05 MB | 0.04 MB |

Listeners, textures (71) and geometries (216) flat. No leak seen.

## Unresolved: the line suite sometimes freezes
- Where: after "second Back returns to landing", the next page load never completes: `Page.navigate` to `#/line` gets no answer (checked for 40 s, and the suite stays stuck until its time limit).
- At that moment: the browser and the blank page answer, the web server answers 200, no request is open, every renderer and the GPU process are idle, and Edge logs nothing relevant. The navigation never starts.
- How often, on this build: 7 of 18 runs. It also happens on builds before M3M (1 of 5 on df10a96), so it is not caused by M3M or M3M.1.
- Ruled out: the web server, GPU load (it also freezes with the GPU idle), and as sole cause Edge's "turn on sync?" dialog. That dialog opens in every test browser; with `--disable-sync` it does not appear and freezes were rarer (1 of 8 against 6 of 10), but one run still froze.
- Not reproduced by a short script (leave the homepage 500 ms after arriving, then open the line): 0 of 40.
- Cause not found. A rerun passes. No test or application change was made.

## Other open points
- The hall contents cross-fade and look see-through around 82 to 96% of the homepage scroll.
- End bays fade out when the camera is over that end.
- Ordinary laptop and physical phone not tested.
