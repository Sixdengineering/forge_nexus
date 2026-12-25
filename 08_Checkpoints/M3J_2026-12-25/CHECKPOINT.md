# M3J — Industrial district and mill reveal

This single patch replaces the earlier M3J versions and starts at M3I b945b7a.
Preserve existing verification records in PROJECT_STATUS.md.

The campus now sits in a continuous industrial district. Additional mill halls, transport corridors, racks, cranes and distant utilities are static scenery. The original central building still opens on scroll. A single scale converts the production floor, the machine anchors and the final camera from line coordinates into campus coordinates. The operating line sits between stock storage, crane bays and the transfer aisle. The end view looks along the hall before Take control moves in to the interactive line.

On the desktop overview, Present switches to the Mill floor, Full line and Coiling cameras. Exit view or Escape restores the dashboard. The extra colour pass only runs during presentation, up to nine million pixels.

Production build passed with the existing chunk-size warning. 39 unit tests passed including the new fit check. Before integration, verify the animated roof opening, reverse scroll, handover, all existing browser suites, phone layout and hardware performance. Check GPU timings separately for presentation because its final draw is a fullscreen quad.

## Verified on RTX 5080 (2026-12-25, headless Edge, 1920x1080, frame limit off)
| View | Before: mean ms, calls, triangles | After |
|---|---|---|
| Line overview | 0.79, 224, 552,272 | 0.83, 237, 636,426 |
| Furnace | 0.47, 86, 75,676 | 0.52, 101, 160,168 |
| Rougher | 0.64, 142, 513,482 | 0.71, 156, 597,952 |
| Descaler | 0.52, 114, 96,392 | 0.59, 129, 180,884 |
| Finishing mill | 0.67, 134, 520,332 | 0.73, 142, 604,486 |
| Cooling table | 0.52, 113, 443,836 | 0.56, 126, 527,736 |
| Downcoiler | 0.49, 104, 83,966 | 0.54, 118, 168,122 |

| Homepage point | Before: mean ms, triangles | After |
|---|---|---|
| Opening picture | 0.18, 8 | 0.19, 8 |
| Campus | 0.91, 27,480 | 1.03, 162,996 |
| Mill reveal | 0.84, 552,272 | 0.91, 636,426 |

Present mode, same machine: mill floor 0.84, full line 0.86, coiling 0.65 ms against 0.87 ms for the dashboard overview.

Tests after the fixes: build, unit 39/39, landing smoke 51/51, line 74/74, simulation UI 123/123, inspection 27/27, homepage 25/25. Checked by eye against the two supplied reference images (campus and mill reveal, 1280x720, which match closely), and: roof and wall opening, later reveal steps, line overview at both orbit limits, top and full zoom-out, all close-ups, F4, offline, Present cameras with Escape and Exit view, phone campus, reveal, overview and close-ups.

Fixed in the patch:
- Portrait screens stood far enough back that the heavier haze turned the campus almost black. The haze now follows the viewing distance; desktop is unchanged (campus/CampusScene.tsx).
- The Mill floor camera was clamped by the overview's tilt limit (height 4.19 instead of 3.45) (mill/Scene.tsx).
- The hall floor grew but kept its texture repeat, stretching wet patches and slab joints about 1.8 times (mill/HallShell.tsx).

Still open:
- While the hall is opening, before its lights come up, the wet patches still read as dark mottling on the floor.
- Around the middle of the reveal the new bays cross-fade and look see-through for a moment.
- Not run: ordinary laptop, physical phones.
