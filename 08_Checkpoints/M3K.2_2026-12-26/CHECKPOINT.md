# M3K.2 — Maintenance: development reloads, lube units, legacy stills

Applied from M3K_2_Maintenance.patch. The owner asked for M3K, M3K.1 and M3K.2 to be published as one commit on 40d92a7, so that the superseded images never reach GitHub. Commit hashes quoted in the M3K and M3K.1 records refer to the earlier local commits, which were not published.

## Changes
- The dev server no longer uses React Fast Refresh by default; `npm run dev -- --mode refresh` turns it back on. Production builds are unchanged.
- The five stand lube units moved from the operator side to the drive side.
- Removed the unused heat and site stills and the code for them. They remain in the already published history.
- three-mesh-bvh 0.8.3 (already locked through drei) is now a declared development dependency.

## Verified on RTX 5080 (2026-12-26, headless Edge)
- Build, unit 39/39, landing smoke 51/51, line 74/74, simulation UI 123/123, inspection 27/27, homepage 24/24. No console errors.
- No other geometry enters the five lube unit volumes (every triangle in the line view tested).
- Visual: operator side clear to the lower chocks, drive side, line views, flight, phone, reduced motion, Present, free campus view.

| Memory growth per visit (forced GC) | M3K.1, dev | M3K.2, dev | M3K.2, production |
|---|---|---|---|
| Campus and line, 16 visits | 1.23 MB | 0.23 MB (last half 0.11) | 0.21 MB (last half 0.10) |
| Homepage and line, 12 visits | 1.67 MB | 0.05 MB | 0.05 MB |
| Event listeners | rising | flat | flat |

The older leak was retention by Fast Refresh in development. The small remaining growth is still slowing at the last visit.

| Mean frame ms, 1920x1080, frame limit off | M3K.1 | M3K.2 |
|---|---|---|
| Line overview | 1.05 to 1.21 | 1.10 |
| Close-ups | 0.68 to 0.93 | 0.70 to 0.98 |
| Homepage opening / middle / end | 1.66 / 1.30 / 1.17 | 1.89 / 1.53 / 1.42, repeat 1.76 / 1.42 / 1.29 |

Within run-to-run variation. Draw calls and triangles unchanged.

## Still open
- Frame cost added by M3K over M3J.
- Ordinary laptop and physical phone not tested.
- No project licence file.
