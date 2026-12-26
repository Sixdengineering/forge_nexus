# M3K.1 — Correction: textures, service-bay shading, resource release

Applied from M3K_1_Correction.patch on bf21748. Local only: not pushed, history not rewritten (owner's instruction). The "Fictional plant" label is unchanged.

## Verified
- The four surface textures are reproduced by scripts/daylight-surfaces.mjs (mean difference 1.8 to 2.2 of 255 against the shipped WebPs, the lossy encoding; correlation 0.95 to 1.00). ImageMagick was not installed; only the pixel code was run. All seven hashes in PROVENANCE.md match.
- scripts/rebake-bays.mjs reproduces contact.bin byte for byte. It imports three-mesh-bvh, which package.json does not declare (present through drei, 0.8.3).
- Baked shading attaches to 64 of 64 spans (59 before).
- The DC-01 nameplate is clear of the drive rods. Windows read as cool daylight.
- Campus, line and homepage after four round trips look the same as on the first visit.
- Build, unit 39/39, landing smoke 51/51, line 74/74, simulation UI 123/123, inspection 27/27, homepage 24/24. No console errors.

## Memory (JS heap after forced GC; 16 campus-line and 12 homepage-line visits)
| Growth per visit | Before M3K (40d92a7) | M3K (bf21748) | M3K.1 |
|---|---|---|---|
| Campus and line | 1.26 MB | 1.57 MB | 1.23 MB |
| Homepage and line | 1.85 MB | 2.33 MB | 1.67 MB |

M3K.1 removes the growth M3K added. The rest is older: it is still linear, and event listeners still rise by 32 (campus) and 42 (homepage) per visit in all three builds. Those listeners are not on window, document, body or the root element. Texture and geometry counts stay flat. The "4 MB" reported for M3K came from a coarser measurement and should not be compared with this table.

## Frame cost on RTX 5080 (headless Edge, 1920x1080, frame limit off)
| View | M3K mean ms | M3K.1 |
|---|---|---|
| Line overview | 1.02 | 1.21, repeat 1.05 |
| Furnace / descaler | 0.64 / 0.70 | 0.68 / 0.73 |
| Rougher / finishing | 0.87 / 0.91 | 0.88 / 0.93 |
| Cooling / downcoiler | 0.68 / 0.63 | 0.73 / 0.69 |
| Homepage opening / middle / end | 1.84 / 1.42 / 1.31 | 1.66 / 1.30 / 1.17 |

No clear change beyond run-to-run variation. The cost M3K added over M3J remains. Production output 14.8 to 14.5 MB.

## Still open
- **Before any push:** the superseded textures, and the old aerial and approach renders made with them, are still inside local commit 70b0e33. Pushing as is would publish them. The unpushed commits need rewriting first, with the owner's approval.
- The memory growth that predates M3K.
- Lube units still hide part of the stands' lower chocks.
- heat.webp and site.webp are unused but still in the repository.
- Ordinary laptop and physical phone not tested.

Resolved in M3K.2: the superseded textures and flight images were left out of the published history by consolidating the unpublished commits.
