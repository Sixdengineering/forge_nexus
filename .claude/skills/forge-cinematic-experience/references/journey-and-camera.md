# Journey, scroll, map, camera, realism and performance

## Shot list template
`chapter | from pose | to pose | target | fov | drive (time/scroll) | length | text | interaction | reduced-motion still`

## Scroll-driven progression
- Page scroll stays native. A tall section holds a sticky canvas; progress = clamped scroll offset within the section.
- Damp progress for smoothness (about 120-180 ms settle). Damping must not overshoot or lag after scrolling stops.
- Interpolate position and look-at target on separate curves (centripetal Catmull-Rom). Ease in and out of each key pose; never stop dead between chapters.
- Text reveals are tied to the same progress, so reversing hides them again. Text stays readable for at least one third of its chapter's range.
- Keyboard: Page Up/Down and arrow keys step between key poses. Buttons: Back, Next, Skip journey, Return to start.
- Touch: vertical swipe scrolls the page; orbit only after the visitor chooses "Take control".

## Plant map (proposal)
- Original fictional campus: furnace hall, mill building, coil yard, utilities, stacks, roads. No real site layout, no map service.
- Aerial three-quarter view, limited pan and zoom, no free tumble.
- Buildings are selectable by pointer, keyboard list and breadcrumb (Site > Hot strip mill > Finishing mill > F4).
- One highlighted material route; contextual markers only where there is something to say.
- Minimap: the same geometry as a flat SVG, showing position and view direction.
- Entering a facility: camera approaches, roof fades or lifts, interior is revealed. Preload the interior before the move starts.

## Camera direction
| Shot | Use | Guidance |
|---|---|---|
| Establishing | chapter start | wide, low motion, subject on a third |
| Dolly | approach | move along view axis; keep target fixed |
| Orbit | show form | at most about 60 degrees, one direction, level horizon |
| Close-up | stand, bearing | narrower fov (24-30), neighbours kept as context |
| Reveal/cutaway | roof, casing | authored fade or clip; never fly through solid walls |
| Strip follow | chapter 04 | track slightly ahead of the material, constant height |
| Warning focus | chapter 05 | cut or fly in under 1.6 s, then hold still |

- No roll. Up vector stays vertical. Keep fov changes under 10 degrees within one move.
- Check occlusion at key poses and midpoints; raise or swing the path rather than clipping geometry.
- Guided to free: hand over from the current pose with the same target, then clamp limits gently. Free to guided: fly to the nearest key pose first.
- Honour the current orbit limits, which keep the camera on the open side of the building.

## Industrial realism
- PBR metal/roughness. Painted steel: muted olive with edge wear and grime in recesses. Rolls: ground steel with directional roughness. Cast parts: rougher and darker.
- Light: cool ambient from the roof, a key from the open side, warm local light from hot steel. Bloom only on emissive steel and lamps, thresholded.
- Depth: light fog and darker background equipment. Steam at descaling and cooling, spray under headers, both tied to line running state.
- Scale cues: handrails, stairs, platforms, pipe racks, cable trays at consistent human scale.
- Motion must be physically coherent: strip direction, roll rotation, coil growth, stopped when the simulation says stopped.

## Performance budget (targets, not measurements)
| Item | Target |
|---|---|
| Frame rate | 60 fps capable desktop; 30 fps lower-quality mode |
| Draw calls | a few hundred |
| Initial usable download | about 20 MB or less |
| Frame loop when idle | render on demand where nothing moves |

- Lazy load per chapter; preload only the next one; show a composed poster while loading.
- Reuse geometry and materials, instance repeats, add LOD when a real model needs it, compress textures (KTX2) and meshes (meshopt) only with matching loaders.
- Adaptive quality: cap pixel ratio, drop bloom, steam and shadow resolution in that order.
- WebGL failure or weak device: composed stills with the same text and controls.
- Record hardware, browser and view with every number. RTX 5080 results do not stand for visitors.
