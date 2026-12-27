# M4A.5 — Industrial scale, factory expansion and realism

2026-12-27. Line view (#/line) only. Built on M4A (881a4a4, tagged locally `checkpoint/pre-m4a5`). Local only.
Dimensions are fictional, for demonstration. They are not engineering data.

## Why it looked like a miniature
- Machines were about a third of their size next to details sized for people (0.95-unit railings round 4.2-unit stands).
- Stands stood 2 units apart and the whole line was about 45 units long.
- One elevated, long-lens view held all six machines at once, with no depth haze.
- Nothing of known size (people, vehicles, stairs) stood beside the machines.

## Dimensions (1 unit = 1 metre in the new plant)
| | Before (units) | After (m) |
|---|---|---|
| Production line | about 45 | 600 |
| Hall length x width | 106 x 30 | 600 x 72 |
| Hall height | 18 | 26 eave, 31.5 ridge |
| Finishing stand pitch | 2 | 9 |
| Finishing stand height | 4.2 | 13.4 (walkway 11.6) |
| Pass line | 1.25 | 2.6 |

| Section (x, m) | Length | Machine footprint and height |
|---|---|---|
| Slab receiving and storage | 60 | slab stacks |
| Reheating furnace | 55 | 44 long, 16 wide, 11 high, stack through the roof |
| Descaling | 20 | 11 long, 6.6 high |
| Roughing and transfer tables | 100 | 14 m stand, 16 high, edger |
| Intermediate transfer | 60 | roller table |
| Finishing mill | 60 | F1 to F5 over 36 m plus drives |
| Laminar cooling | 120 | 24 headers over 108 m |
| Downcoiling | 50 | two coilers |
| Coil storage and dispatch | 75 | about 150 coils |

The allocation matches the suggested one. The pass line is higher than usual because the model's lower rolls sit partly below the floor.
All positions come from one file, `app/src/plant/layout.ts`; `tests/layout.test.mjs` checks order, spacing, unbroken material and walking limits.
Scale check: `window.__mill.scale()` (development only) shows a 1 m grid, a 1.75 m pole and equipment boxes; see scale-reference.png in the checkpoint folder.

## What was built
- Hall: laced columns every 15 m, window walls and clerestory, trusses, skylights, ridge ventilator, high-bay lamps, roller doors, galleries and stairs, pipe runs, cable trays, electrical rooms, control cabins, five overhead cranes.
- Finishing mill: the existing Blender F4 model at 2.8x (2.1x across), its small walkway clipped off, repeated for F1 to F5, inside new crowns, roll-force cylinders, bolted base plates, hoses, manifolds, cooling headers, walkways, stairs, guarding, gearboxes and motors. F4 keeps its bearing inspection.
- Furnace, descaler, roughing mill and edger, cooling table and downcoilers rebuilt at size, with the existing simulation-driven behaviour.
- People (1.75 m), forklifts, spare rolls, cabinets, pallets, containers, bearing rings, bollards, slab and coil stores.
- Materials: generated PBR surfaces (tone, roughness, grain relief, chips, grime near the floor), concrete floor with joints, tyre marks, drains, lanes and damp patches.
- Light and air: sun with soft shadows that follow the view, daylight and warm local light, distance haze, steam, window shafts, sparks, cooling water.
- Cameras: industrial overview, factory floor with walking (WASD, drag to look, on-screen pad, collision), crane view, full-line cut-away, machine focus, bearing close-up. Presentation views kept.
- Graphics presets: Performance, Balanced (default), Ultra.

No external assets or downloads. The plant is generated in code; the only model is the project's own F4 GLB.

## The homepage
Chapters 01 to 03 and the campus view differ by at most 0.001 % of pixels. Chapter 04 still shows the compact mill inside the campus building, and entering the line view now cross-fades from it to the full-size plant.

## Performance (RTX 5080, headless Edge, 1920x1080, frame limit off, dev server, median of three 4 s samples)
| View | Before ms (p95) | After ms (p95) | After fps | Draw calls before / after | Triangles before / after |
|---|---|---|---|---|---|
| Overview | 1.01 (1.6) | 2.39 (3.5) | 418 | 287 / 729 | 784k / 1.26M |
| Downcoiler | 0.71 (1.0) | 1.13 (1.7) | 884 | 180 / 221 | 303k / 695k |
| Cooling table | 0.71 (1.0) | 1.56 (2.1) | 642 | 170 / 398 | 669k / 1.22M |
| Furnace | 0.74 (1.1) | 1.39 (2.2) | 717 | 149 / 326 | 282k / 573k |
| Rougher | 1.16 (2.1) | 1.49 (2.2) | 670 | 249 / 362 | 778k / 964k |
| Descaler | 0.73 (1.0) | 1.18 (1.6) | 850 | 191 / 260 | 418k / 498k |
| Finishing mill | 1.11 (1.8) | 1.86 (2.1) | 537 | 236 / 469 | 1.22M / 1.76M |
| F4 selected | 1.22 (1.8) | 1.61 (1.9) | 623 | 45 / 83 | 190k / 208k |

New views: floor 1.99 ms, crane 2.23 ms, full line 2.62 ms (797 calls, 1.39M triangles).
CPU (script) time per frame is within 0.1 ms of the frame time, so the plant is limited by draw calls, not the graphics card. GPU time was not measured separately.
Overview under Performance / Ultra: 2.59 / 2.36 ms: the presets change pixels, shadows and effects, which this PC does not notice.

| | Before | After |
|---|---|---|
| Line view ready (dev server) | 3.1 s | 2.7 s |
| JS heap, line view | 27.2 MB | 25.5 MB |
| Texture memory allocated (estimate) | 139 MiB | 105 MiB |
| Production build | 15.86 MB | 15.93 MB |
| Entry script | 271 kB | 274 kB |

## Memory across repeated visits
- Listeners, textures (42) and geometries (495) are flat.
- Campus and line: the heap climbs about 0.3 MB a visit for 16 visits, then drops back and holds near 25 MB to visit 36 (development build). The production build was measured for 16 visits only: 15.4 to 20.1 MB.
- A leak found during this work (each visit kept its old renderer) is fixed.
- 30 mode switches: geometry, textures, listeners and DOM unchanged.

## Tests
Build passed. Unit 49, smoke 51, line 75, simulation UI 123, inspection 27, homepage 24, interface 123.
Expectations changed because the plant changed:
- line: at least four labels in the overview (was six in one frame); all six checked in the full-line view, where the 3D clicks are now made.
- line: touch and click positions moved onto the new layout.
- twin: 280 roll marks on the longer table (was 44).
- inspection: the bearing close-up aims 5.4 m up (was 2.3).
- interface: four camera views plus three presentation views; the hidden-label check looks from a new spot.

## Differences from the three references
- Flatter and cleaner than the pictures: no screen-space ambient occlusion, baked bounce light or photographic textures.
- Windows are plain bright glazing; nothing is visible outside.
- People and forklifts are simple figures that hold up at a distance, not close up.
- Reference 1 has a mezzanine walkway in the foreground and denser structure; ours has more open floor.
- Reference 3 shows stands further apart in a wider hall with more auxiliary plant.
- Stand numbering follows our model (F1 upstream to F5), not the reference's order.

## Remaining weaknesses
- Five stands share one model, so they look alike.
- Roughing mill, descaler and coilers are much plainer than the finishing stands.
- Steam and water are billboards and flat sheets and can look it up close. No heat distortion or dust.
- No distance level of detail; distant parts are only culled when out of view. No mesh grating.
- Walking blocks are simple boxes; stairs and platforms cannot be climbed.
- Ordinary laptops, phones, other browsers and real fullscreen were not tested. On modest hardware, 700 or more draw calls is the likely limit.
- The line suite's intermittent freeze (M3M.1) did not occur in this work; its cause is still unknown.
