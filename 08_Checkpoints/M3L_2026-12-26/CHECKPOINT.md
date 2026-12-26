# M3L — Realism: daylight, industrial detail and process effects

Applied from M3L_Realism.patch on local commit 9ca09c2 (M3K). Local only: M3K is still awaiting push approval.

Darker, warmer daylight over the campus with more trees, road markings, parked tractor units, roof and tank detail and static ground shadows. In the mill: light shafts, descaler steam, oxide sparks at the rougher and first finishing stands, and skylight and strip glow in the machinery shading. No new dependencies; district tests added.

## Verified on RTX 5080 (2026-12-26, headless Edge)
- Build, unit 41/41, landing smoke 51/51, line 74/74, simulation UI 123/123, inspection 27/27, homepage 24/24. No console errors.
- aerial.webp and approach.webp match the live scene; all seven PROVENANCE.md hashes match; their colour profile is the standard sRGB one.
- Effects freeze when paused (at most a few pixels differ by 3 levels after settling) and under reduced motion.
- Visual: flight, phone, reduced motion, free campus, line close-ups against M3K, F4, offline, Present, effects up close.
- Memory per visit: campus and line 0.15 MB (levelled off by the end), homepage and line 0.05 MB; listeners flat.

| Mean frame ms, 1920x1080, frame limit off | M3K | M3L |
|---|---|---|
| Line overview | 1.09 | 1.01 |
| Close-ups | 0.67 to 0.96 | 0.67 to 0.93 |
| Homepage opening / middle / end | 1.69 / 1.33 / 1.23 | 1.65 / 1.29 / 1.18 |

No change beyond run-to-run variation. Campus triangles 348,000 to 481,000; line view about 701,000, 279 draw calls (277). Output 14.5 MB.

## Fixed
The new warm glow baked into the machinery along the strip stayed at full strength on a line hold. It now dims with the strip (daylight/Bake.tsx). The furnace lamp keeps its residual heat, as before.

## Still open
- The oxide sparks are very faint: one-pixel lines against a bright strip.
- Ordinary laptop and physical phone not tested; the campus now draws about 38% more triangles.

Pushed together with M3K on 2026-12-26 with the owner's approval.
