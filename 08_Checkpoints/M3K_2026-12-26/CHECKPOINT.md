# M3K — Daylight flight and baked lighting

Applied from M3K_Daylight.patch on 40d92a7 (the patch carried no checkpoint of its own). The opening photograph is replaced by a live daylight flight over the campus: Steelworks, Approach, Campus, Mill reveal. Adds baked light volumes and floor maps, four surface textures, two Blender-exported detail models and per-vertex occlusion data.

## New assets (06_Web_Application/app/src/daylight)
No external links, embedded images or personal data found. The models are Blender 4.3 exports. aerial/approach are renders of this scene; bay, yard, sun and the two volumes are light data.
**Origin not recorded:** atlas-0 to atlas-3 (cladding, glazing, floor, plate) are photographic-looking images. The owner must confirm where they came from and that they may be published before this is pushed.

## Verified on RTX 5080 (2026-12-26, headless Edge, 1920x1080, frame limit off)
| View | Before: mean ms, calls, triangles | After |
|---|---|---|
| Line overview | 0.75, 237, 636,426 | 1.06, 276, 700,690 |
| Furnace | 0.45, 101, 160,168 | 0.67, 123, 206,468 |
| Descaler | 0.48, 129, 180,884 | 0.85, 153, 230,580 |
| Rougher | 0.60, 156, 597,952 | 1.19, 183, 651,256 |
| Finishing mill | 0.63, 142, 604,486 | 0.98, 166, 654,782 |
| Cooling table | 0.48, 126, 527,736 | 0.78, 145, 569,740 |
| Downcoiler | 0.44, 118, 168,122 | 0.67, 137, 210,126 |
| Homepage opening | 0.15 (still picture) | 1.81 |
| Homepage middle / end | 0.97 / 0.83 | 1.41 / 1.35 |

Present mode: 1.12, 1.27 and 0.84 ms against 1.14 for the dashboard. Production output grew from 9.5 MB to 14.8 MB.

Tests on the final code: build, unit 39/39, landing smoke 51/51, line 74/74, simulation UI 123/123, inspection 27/27, homepage 24/24 (the patch replaces the old picture checks). Checked by eye: the whole flight forwards and back, phone, free campus view, reduced motion including a throttled connection, line close-ups against the previous build, F4, offline, Present, orbit limits and the new parts up close. No console errors.

Fixed: the patch removed the homepage's fictional-plant caption with the old photograph; restored as "Fictional plant" (Landing.tsx).

## Still open
- Baked shading attaches to 59 of 64 meshes. Five "Mill service bays" meshes have more vertices than were baked, so theirs is skipped. It needs a re-bake with the author's tool, which is not in the repository.
- JavaScript memory grows about 4 MB per visit between campus and line (1.6 MB before M3K). Texture and geometry counts stay flat. Releasing the shared textures did not change it; cause not found.
- Frame cost is up about 40% on the line overview and up to double on close-ups. Not measured on a laptop or phone.
- The new downcoiler drive rod clips the edge of the DC-01 nameplate from the default angle.
- The new lube units stand in front of each finishing stand's lower chocks.
- The clerestory windows show a warm lit interior, although the flight outside is daylight.
- heat.webp and site.webp are no longer used by the homepage but remain in the repository.

Later note: the textures listed above as unrecorded were replaced in M3K.1 before anything was published.
