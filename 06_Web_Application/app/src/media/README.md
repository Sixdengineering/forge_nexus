# Homepage footage slots

| Slot | Chapter | Current file |
|---|---|---|
| `heat` | 01 Follow the steel | `heat.webp`: owner's still of hot strip entering a stand (supplied 2026-12-25) |
| `site` | 02 Inside the hot strip mill | `site.webp`: owner's dusk aerial of the fictional mill (supplied 2026-12-25) |

Origin and licence of both stills are not yet recorded.

Add `heat.mp4` or `heat.webm` (and the same for `site`) to use video, keeping the still as the
poster and for reduced motion. Use 16:9, at least 1672 x 941, no baked-in text or interface, no
real plant or branding.

Two things are tuned to the current stills:
- The sparks and steam overlay (`HeatFx.tsx`) follows this strip. It is switched off when a
  `heat` video is present.
- The dissolve into the 3D campus, and the HSM 01 marker, match this aerial viewpoint
  (`../campus/sitePicture.ts`). A new still or video should keep the viewpoint, or be re-matched.
