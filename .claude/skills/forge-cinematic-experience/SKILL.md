---
name: forge-cinematic-experience
description: Direct the design, implementation and review of FORGE NEXUS cinematic experiences - guided journey, scroll-driven camera, fictional plant map, 3D camera choreography, industrial realism and motion review in React, TypeScript, React Three Fiber and Blender GLB. Use for journey, camera, transition or motion milestones; not for ordinary bug fixes or simulation logic.
---

# FORGE NEXUS cinematic experience

An interactive industrial documentary with a working digital twin underneath. `DESIGN.md` holds the visual values; this skill says how the experience is directed, built and reviewed.

## Before anything

1. Read `CLAUDE.md`, `PROJECT_STATUS.md` and `DESIGN.md`. Work only inside the approved milestone.
2. Say which parts exist today and which are proposals. Today: landing page, interactive 3D line with six sections and stands F1-F5, seeded simulation, info panel. Everything else in the journey is **not built**.
3. The owner deferred exploded assemblies and internal mechanisms for V1. Chapter 06 (bearing inspection) needs fresh approval before any work.

## The journey

| # | Chapter | What the visitor learns | Leaves by |
|---|---|---|---|
| 01 | Exterior landing | This is a fictional mill you can enter | Begin journey, or Explore freely |
| 02 | Aerial plant map | Where the hot strip mill sits | Select the mill |
| 03 | Building reveal | The building contains the line | Scroll or Continue |
| 04 | Line flythrough | Slab becomes coil, in order | Scroll, or take control |
| 05 | F4 warning focus | Something needs attention, and where | Inspect |
| 06 | Stand and bearing inspection | What the warning refers to | Back to line |

**Explore freely** is available from every chapter and lands in today's free 3D view. A guided path is never the only way to reach information.

## Operating rules

- **One story beat per chapter.** One subject, one sentence of text, one primary action.
- **Camera is presentation only.** It never changes simulation time, scenario, health or readings. Entering chapter 05 may *offer* the F4 scenario; it must say so and let the visitor decline or reset.
- **Scroll maps to progress, not to time.** Progress 0-1 drives camera position and target along authored curves. Scrolling back reverses exactly.
- **Never trap the visitor.** Native scrolling, visible Skip and Back, keyboard stepping, no hijacked wheel speed.
- **Reduced motion** replaces flights and scrubbing with cuts or short fades between composed stills. Content and controls stay identical.
- **Keep the twin honest.** F1-F5 identities, the three scenarios, health separate from operating state, pause/resume/replay/reset, existing charts and correct roll rotation are fixed behaviour. "Simulated data" stays visible wherever a value or status shows.
- **Geometry is swappable.** Cameras, labels and selection refer to equipment IDs and named anchors, never to mesh internals, so GLB models can replace procedural parts.

## How to work

1. Block the shot list first: for each chapter, camera position, target, field of view, duration or scroll range, on-screen text, exit. See `references/journey-and-camera.md`.
2. Prototype with the existing procedural geometry. Judge composition and continuity before adding materials or effects.
3. Add realism in this order: proportion, lighting, materials, contact shadows, atmosphere, then steam, spray or bloom. Stop when the next item costs more than it shows.
4. Set a budget before building (see reference) and measure on more than the RTX 5080.
5. Review with `references/review-checklist.md`, on real browser captures, desktop and phone. Motion work needs recorded video; stills cannot show pacing. If recording is unavailable, say the motion is unverified.

## Do not

Science-fiction holograms, particle filler, decorative gauges, fake live data, external map or tile services, copied third-party branding, paid generation, or new dependencies without approval.

## Example

Request: "Fly the camera down the line as I scroll."
Plan: chapter 04 only. Six key poses, one per section, looked up from equipment IDs; spline for position and a separate spline for target; 100vh of native scroll per section with a sticky canvas; Skip and "Take control" buttons; arrow keys step pose to pose; reduced motion shows the six poses as cuts. Verify: scroll down and back gives identical frames at the same offset; the simulation clock and readings are unaffected; a phone can leave the section at any point.
