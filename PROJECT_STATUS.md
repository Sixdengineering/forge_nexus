# Status — FORGE NEXUS
FORGE NEXUS is a fictional browser-based HSM demonstrator with synthetic data, Blender assets and a GitHub repository. Localhost only.
Approved direction: fictional HSM browser showcase; localhost first; no Higgsfield; separate project and sessions; existing Steel Factory protected.
Current gate: M4A.7 built (2026-12-27), committed locally, NOT pushed. M3M to M4A.6 also local only. No further milestone started.
Next action: owner reviews M4A.7; push only on approval.
Pending: push approval for M3M to M4A.7; rerun of three corrected or failed suites; Performance and Ultra timings; integrated-graphics laptop and real phone; project licensing.

## Approved V1 scope revision (2026-12-24, project owner)
Simplified V1 with three primary screens: (1) cinematic landing page, (2) interactive HSM production line, (3) equipment monitoring with simulated telemetry. AI copilot, exploded assemblies and internal mechanisms are deferred. Details appended to PROJECT_BRIEF.md.
M1A (website foundation) approved and completed. M1B not approved.

## M0 results (2026-12-24)
Workspace: D:\FORGE_NEXUS. Not a Git repository; Git not initialized.
Installed during M0 (user-authorized, system-wide): Node.js LTS 26.15.1 with npm/npx 11.21.3, C:\Program Files\nodejs, via winget OpenJS.NodeJS.LTS. MSI hash matched nodejs.org SHASUMS256; node.exe signature valid (OpenJS Foundation).
Already present: Git 2.55.0.windows.3 (LFS 3.7.1; global user name/email not set), Blender 5.3.1 (C:\Program Files\Blender Foundation\Blender 5.3\blender.exe, not on PATH), Chrome 159.0.8154.110, Edge 159.0.4402.78.
Skills: all eight on disk, listed by Claude Code, identical to their ZIP and extracted copies. forge-product-architecture invoked successfully for a read-only review; the other seven not invoked.
Compatibility (registry engine/peer metadata only, nothing installed or built): Node 26.15.1 satisfies vite 8.4.6, @vitejs/plugin-react 6.4.0, vitest 5.1.2, eslint 10.17.0, create-vite 9.4.2.

## Notes for M1
- Fully quit and reopen Claude Desktop (and any open terminals) so they pick up the new PATH.
- Use npm.cmd / npx.cmd; PowerShell execution policy left unchanged.
- Pin TypeScript ~6.0.3 if using typescript-eslint 8.77.0 (requires <6.1.0; latest TypeScript is 7.1.2).
- @react-three/fiber 9.8.2 requires React <19.4 (19.3.1 fits).
- 06_Web_Application holds a README.md: scaffold into a subfolder.
- Unverified: GLB export from Blender, create-vite flags and lint template, contents of the concept mockup, any build or browser run.
- M0 checkpoint was written at the start of M1A: 08_Checkpoints\M0_2026-12-24.

## M1A results (2026-12-24)
App: 06_Web_Application\app (React 19.3.1, Vite 8.4.6, TypeScript 6.0.3). Hand-written scaffold. Three.js/R3F not installed (no 3D in M1A). Landing page plus static HSM route placeholder (#/line) with Back.
Checks: typecheck and production build passed (JS 223.60 kB, 70.29 kB gzip); npm audit 0 vulnerabilities; headless Edge 159 smoke test 34/34 at 1920x1080, 1280x720, 390x844, 320x568 (emulated), keyboard, browser history, reduced motion, no console or network problems.
Evidence: 08_Checkpoints\M1A_2026-12-24 (screenshots, smoke.log, source copy).
Not tested: physical phone/tablet, Chrome/Firefox/Safari, screen reader, frame rate. No lint or unit tests configured.
Run: from the app folder, npm.cmd run dev (127.0.0.1:5173 only); smoke test: npm.cmd run smoke.

## M1A.1 results (2026-12-24)
Owner accepted the M1A technical foundation and requested landing refinement.
Hero image: 02_Visual_References\HSM_Hero_Background.png.png (double extension; left as supplied, unmodified, SHA-256 3BD230AA...DDAD), 1672x941, 2,255,389 bytes. Web copy: app\src\assets\hsm-hero.webp, 1672x941, 231,384 bytes (quality 0.86, encoded with headless Edge). Owner-approved; fictional plant; origin and licence not yet recorded. Labelled on page "Concept image - fictional plant".
Changes: full-viewport image, left scrim (bottom scrim on phones), 25 s CSS zoom to 1.06 (off under reduced motion), larger branding, cyan button, eyebrow and old SVG illustration removed (kept in the M1A checkpoint). HSM view unchanged (its four screenshots are byte-identical to M1A).
Checks: typecheck and build passed; smoke test 51/51 in headless Edge 159. No new dependencies; Three.js not installed.
Limitations: image is upscaled on 1920x1080 and above, noticeably on high-density phones; phone portrait shows about a quarter of the image width. Frame rate, physical devices and other browsers not tested.
Evidence: 08_Checkpoints\M1A.1_2026-12-24.

## M1B results (2026-12-24)
Owner approved M1A.1 and authorized M1B with independent visual QA. Permanent milestone workflow added to CLAUDE.md.
Design reference: no image arrived with the M1B message; used the top-right screen of 02_Visual_References\FORGE_NEXUS_Concept_Mockup.png (six sections on a 3D line).
Built: procedural 3D line with six selectable sections (HSM-FUR-01, HSM-DSC-01, HSM-RGH-01, HSM-FM-01, HSM-COL-01, HSM-COIL-01), orbit/zoom/touch, camera focus, info panel, reset, Back/Home, anchored labels, reduced motion, WebGL fallback. Registry: app\src\mill\assets.ts. Geometry: app\src\mill\Equipment.tsx (replace an entry in `models` to use a Blender GLB).
Dependencies added: three 0.180.0, @react-three/fiber 9.8.2, @react-three/drei 10.7.9, @types/three 0.180.0. three is held at 0.180.0: newer versions raised a THREE.Clock deprecation warning (0.188) or a Direct3D shader precision warning (0.182).
Checks: typecheck and build passed; npm audit 0; M1B browser QA 74/74 (npm.cmd run qa:mill); existing smoke test 51/51. Three visual correction cycles used.
Performance (RTX 5080, headless Edge 159, D3D11, dev server, 1920x1080): 248 draw calls, 26,536 triangles, frame interval median 10 ms / p95 10.1 ms (probably display-capped), first 3D frames about 0.6 s, JS heap 25.6 to 29.1 MB over 12 visits. Production 3D chunk 954.93 kB (258.96 kB gzip), loaded only on the line view.
Not tested: ordinary or integrated GPU, software rendering, physical phone, Chrome/Firefox/Safari, screen reader. No lint or unit tests.
Limitations: simpler geometry than the mockup; descaler sprays mostly hidden by its hood; on phones the info panel is below the fold.
Evidence: 08_Checkpoints\M1B_2026-12-24 (before, cycle1 to cycle3, final).

## M1B review package (2026-12-24)
Owner reviewed the M1B technical report and requested a review package: 08_Checkpoints\M1B_Review_Package.zip. No application changes. Review package is now a standard milestone deliverable (CLAUDE.md). M1C and M2 NOT started.

## M1C results (2026-12-24)
Architect approved M1B. Decisions: keep landing page and procedural machinery; Blender geometry deferred; keep the concept's overall composition; improve the mobile panel.
Built: stand identities HSM-FM-F1 to F5 with selection and camera focus; seeded deterministic simulator (app\src\sim) with one clock and 60 s history; scenarios normal, F4 bearing warning, F3 offline; pause, resume, replay, reset; roll marks and strip follow the simulation; health markers separate from cyan selection; improved panel with F4 chart; collapsible phone panel. No new dependencies.
Interpretations to confirm: F3 is the offline equipment; the finishing mill section stays Normal during the F4 warning; Reset returns to normal, Replay restarts the current scenario.
Checks: logic tests 12/12 (npm.cmd test), M1C QA 94/94 (qa:twin), M1B QA 74/74, smoke 51/51, typecheck and build passed, npm audit 0. Three visual correction cycles used.
Performance against M1B (RTX 5080, same script): 248 to 249 draw calls; uncapped mean frame 0.439 to 0.454 ms; capped 10 ms unchanged. Not measured on ordinary hardware.
Evidence: 08_Checkpoints\M1C_2026-12-24 and 08_Checkpoints\M1C_Review_Package.zip. M1B checkpoint preserved.

## M1C.1 results (2026-12-24) Architect: M1C conditionally approved; four corrections only. Done: finishing mill and line health derived from children (F4 stays the only alert); health (Normal/Warning/Critical/Unavailable) separated from operating state (Running/Standby/Stopped/Offline); strip temperatures null with "No strip measurement" when stopped; work rolls counter-rotate and backups oppose them (app\src\mill\rollMarks.ts). This supersedes the M1C interpretation that the finishing mill stays Normal during an F4 warning. Checks: logic 18/18, M1C QA 107/107, M1B QA 74/74, smoke 51/51, typecheck and build passed, console clean, npm audit 0. No new dependencies. Performance: back-to-back with M1C shows no clear regression (RTX 5080 only); 249 draw calls unchanged. Evidence: 08_Checkpoints\M1C.1_2026-12-24 and 08_Checkpoints\M1C.1_Review_Package.zip. Earlier checkpoints preserved.

## M1D results (2026-12-24) Preparation only; no application, dependency or global-setting change. Added: skills emil-design-eng, impeccable, design-taste-frontend (reviewed text-only copies, user-invoked, no hooks or scripts) and forge-cinematic-experience; DESIGN.md; coordination section in CLAUDE.md; 00_Setup\THIRD_PARTY_SKILLS.md. Project skills: 12. Note: DESIGN.md journey proposes a plant map and bearing inspection, which go beyond the approved three-screen V1 and its deferral of internal mechanisms; both need approval. Read-only landing critique: 08_Checkpoints\M1D_2026-12-24\DESIGN_CRITIQUE_landing.md. Unverified: third-party invocation after the user-only flag (needs a new session). This milestone has no UI change, so no new screenshots; the review package carries documents and verification evidence.

## M2A results (2026-12-24) M1D approved. Built the scroll introduction (app\src\Landing.tsx, mill\JourneyCamera.tsx), Begin journey / Explore freely, phone header and badge changes. No new dependencies. Checks: journey 58/58, smoke 51/51, M1B 74/74, twin 107/107, logic 18/18, build passed. Recording: 08_Checkpoints\M2A_2026-12-24\final\journey.webm. Open: cross-fade rather than continuous camera from image to 3D; soft image when zoomed; touch emulated only; scroll frame rate unmeasured.

## M2B results (2026-12-24) M2A approved. Built the procedural 3D campus (app\src\campus), scroll approach, free campus view (#/campus) with minimap, and Enter Mill into the existing line. No new dependencies. Checks: journey 68/68, smoke 51/51, M1B 74/74, twin 107/107, logic 18/18, build passed, npm audit 0. Three correction cycles (framing and light; hills and phone layout). Open: stylised not photorealistic; cross-fades between chapters; line chapter frame cost up about 0.2 ms; ordinary hardware unmeasured.

## M2C results (2026-12-24) M2B approved. Built the one-canvas reveal (app\src\campus\CampusCanvas.tsx, timeline.ts), opening hall, and hand-over into the line view (app\src\handover.ts). No new dependencies. Checks: journey 71/71, smoke 51/51, M1B 74/74, twin 107/107, logic 21/21, build passed, npm audit 0. Skills invoked: forge-cinematic-experience, forge-web-3d-performance, forge-testing-release. Open: heaviest reveal frame 1.25 ms / 369 draws on RTX 5080 only; 3D code now preloaded 0.4 s after landing; ordinary hardware unmeasured.

## M2D results (2026-12-25)
M2C approved. Added the cut-away hall (walls, windows, columns, trusses, crane, walkways, railings), warmer lighting with shadows, worn materials, strip glow and steam; lower cameras; chapter text kept off machinery; campus building resized to enclose the interior. No new dependencies, Blender or external services. Checks: unit 21/21, smoke 51/51, line 74/74, simulation 107/107, journey 75/75, build passed. Line view 0.66 ms and 288 draw calls (M2C 0.47 ms, 249) on RTX 5080. Open: flatter than the concept art, no water curtains, static crane, phones emulated only. Details: 08_Checkpoints\M2D_2026-12-25\README_REVIEW.md.

## M2E results (2026-12-25)
M2D approved. Added floating F4 warning, camera approach along the finishing mill, amber bearing hotspot and background dimming, bolted bearing blocks and turned caps on all stands, bearing close-up with temperature and 60 s trend, station-line process navigation and Back to line. No homepage code, Blender or new dependencies; the journey shares the improved stand geometry. Checks: build passed, unit 21/21, inspection 19/19, simulation UI 107/107, line view 74/74. Journey and smoke suites not run (fast workflow). Open: no phone reference supplied; no depth-of-field blur; materials flatter than the concept art; real phones untested. Checkpoint: 08_Checkpoints\M2E_2026-12-25. Skills: forge-cinematic-experience, forge-industrial-3d-assets, forge-industrial-frontend.

## M2F results (2026-12-25)
M2E approved. Homepage is now four scroll chapters (Follow the steel, site, campus, mill reveal) with counter, Explore freely header, mouse parallax, sparks and steam; campus restyled as a lit site plate on a plan grid with a cyan mill outline. Footage slots in app\src\media (heat is a temporary graded still of our own 3D line; site is the existing concept image). Minimap removed from the journey only. Checks: build passed, unit 21/21, homepage 24/24, landing smoke 51/51, line view 74/74, simulation UI 107/107. Open: heat still is below the reference's realism; campus is simpler than the reference; no video tested; real phones untested. Checkpoint: 08_Checkpoints\M2F_2026-12-25. Skills: forge-cinematic-experience (forge-industrial-frontend guidance followed from M2E).

## M2F.1 results (2026-12-25)
Owner-supplied heat.webp and site.webp installed in app\src\media. Framing, gradients, sparks and HSM 01 marker retuned. Site now dissolves (with a soft blur) into the 3D campus seen from a matched viewpoint, then pulls back; the old no-overlap rule is replaced by a short overlap. Video slots unchanged; spark overlay is off when a heat video exists. Checks: build, unit 21/21, homepage 25/25, smoke 51/51. Open: the 3D model is visibly simpler than the photo; motion not recorded or judged; video untested; real phones untested. Checkpoint: 08_Checkpoints\M2F.1_2026-12-25. Skill: forge-cinematic-experience.

## M3A.1 results (2026-12-25)
Original four-high stand F4 built by script in Blender 5.3 (03_Blender_Assets\HSM-FM-F4): housing, foundations, four rolls with axis pivots, chocks with six-bolt covers, hydraulics, hoses, sensor cable, platform, drive. Website dimensions, orientation and strip centreline (y 1.25). 92,616 triangles (39,156 unique), 567 mesh objects, 134 shared meshes, 12 materials; reopened and pivots checked. No website change, GLB export, UVs or textures. Open: merge static parts before web use; move the F4 rotation marks and widen the hotspot ring at integration; narrower than the reference because of the website footprint. Checkpoint: 08_Checkpoints\M3A.1_2026-12-25.

## GitHub version control (2026-12-25)
Project placed under git and published to https://github.com/Sixdengineering/forge_nexus (public, branch main). Excluded: dependencies, builds, logs, ZIPs, skill staging copies and checkpoint source/captures (kept locally). Images, previews and .blend use Git LFS. Workflow rules are in CLAUDE.md. Open: no project licence file; origin/licence of visual references and homepage stills still unrecorded.

## M3A.2 results (2026-12-25)
F4 roll stack corrected: work rolls radius 0.19, backups 0.40, exact 70 mm gap on the 1.25 strip centreline, backups touching, 35 mm above floor level, no roll intersects frame or foundation. Upper bearing axis moved from 2.27 to 2.065. Weathered materials, UVs and 18 baked PBR maps (4 sets at 2K, 2 at 1K, 10 MB of JPEG, about 300 MB GPU memory uncompressed). Static parts merged: 17 mesh objects, 6 materials, 94,304 triangles; pivots and inspection IDs kept. No website change or GLB export. Saved in 03_Blender_Assets\HSM-FM-F4_M3A2.

## M3A.3 results (2026-12-25)
Only finishing stand F4 now uses the Blender model, loaded on demand (line view at once; homepage after the opening chapters) with the procedural stand as fallback. Textures resized to 92 MiB estimated GPU memory; bearing colour and normal stay 2K. Four rolls and two spindles turn; covers are static; index marks, table rollers and doubled platform rails removed only at F4. Camera, hotspot, ring, callout and beacon follow the manifest bearing height 2.065. Line view: 289 draw calls (294 before), 142,584 triangles (54,052), 0.77 ms frame (0.79), about 0.1 s later to ready, plus 7.6 MB transfer. Checks: unit 21/21, inspection 26/26, line 74/74, simulation 107/107, homepage 25/25. Open: F4 rotation is hard to see; measured on RTX 5080 only; real phones untested.

## M3A.4 — 2026-12-25
Refined F4 inspection lighting, framing, bearing ring and interactive temperature label. Build, 21 unit tests and targeted Chromium checks passed. See 08_Checkpoints/M3A.4_2026-12-25/CHECKPOINT.md for scope and limitations. No deployment.
Verified after applying the patch on RTX 5080, headless Edge: build, unit 21/21, inspection 27/27, simulation UI 107/107, line 74/74, console clean. Homepage suite, physical phones and GPU timings not run.

## M3B — 2026-12-25
F1–F5 share the Blender asset, with distinct badges, rotating paint marks, batched neighbours and independent F4 inspection. See 08_Checkpoints/M3B_2026-12-25/CHECKPOINT.md.
Verified on RTX 5080: build, unit 21/21, simulation UI 109/109, inspection 27/27, line 74/74, homepage 25/25. Line view 0.72 ms per frame (unchanged), 221 draw calls (289 before), 495,918 triangles (142,584); F4 bearing view 0.85 ms (0.58). Fixed: fog hid the number plates on the homepage.

## M3C — 2026-12-25
Replaced the placeholder rougher with an original procedural four-high stand and vertical edger. The strip now narrows at the work rolls. See 08_Checkpoints/M3C_2026-12-25/CHECKPOINT.md.
Verified on RTX 5080: build, unit 22/22, simulation UI 111/111, inspection 27/27, line 74/74, homepage 25/25. Line view 0.81 ms per frame (0.84 before), 218 draw calls, 510,848 triangles. Minor: edger rolls overlap the table slightly by the dimensions.

## M3D — 2026-12-25
The cutaway descaler shows two spray rows driven by synthetic water flow and pressure. The pinch rolls and mist follow the simulation. See 08_Checkpoints/M3D_2026-12-25/CHECKPOINT.md.
Verified on RTX 5080: build, unit 24/24, simulation UI 114/114, inspection 27/27, line 74/74, homepage 25/25. Line view 0.85 ms per frame (0.79 before, within run-to-run variation), 225 draw calls, 520,238 triangles.

## M3E — 2026-12-25
Opened the reheating furnace: open service side, five burners, three flues, raised discharge door, slab running through, chamber glow from synthetic temperature and valve opening. See 08_Checkpoints/M3E_2026-12-25/CHECKPOINT.md.
Verified on RTX 5080: build, unit 26/26, smoke 51/51, line 74/74, simulation UI 117/117, inspection 27/27, homepage 25/25. Line view 0.80 ms per frame (0.82 before), 207 draw calls, 528,650 triangles. Fixed: repeated F-01 lettering; smoke test rejecting the model's blob: addresses (failing since M3A.3, not run then).

## M3F — 2026-12-25
Rebuilt the run-out cooling table: six numbered banks of nine streams, rear manifold, drain channel; water and steam follow synthetic flow and valve opening; strip colour cools along the banks. See 08_Checkpoints/M3F_2026-12-25/CHECKPOINT.md.
Verified on RTX 5080: build, unit 30/30, smoke 51/51, line 74/74, simulation UI 120/120, inspection 27/27, homepage 25/25. Line view 0.79 ms per frame, 198 draw calls, 542,302 triangles (before: 0.69 ms, within run-to-run variation; 207; 528,650). Fixed: the heat halo hid most of the strip's cooling colour.

## M3G — 2026-12-25
Rebuilt the downcoiler: entry pinch rolls, mandrel with a layered coil, three wrapper rolls and drive; the strip wraps a quarter turn. All six shafts follow the simulated mandrel speed, slowed tenfold. Fixed: hard-edged heat halo at the pinch frame. See 08_Checkpoints/M3G_2026-12-25/CHECKPOINT.md.
Verified on RTX 5080: build, unit 33/33, smoke 51/51, line 74/74, simulation UI 123/123, inspection 27/27, homepage 25/25. Line view 0.79 ms per frame (0.76 before), 222 draw calls (198), 552,200 triangles (542,302).

## M3H — 2026-12-25
Moved four feed rollers and split the side beams so the table clears the vertical edger; the outer strip surface now blends into the coil over its last 45 degrees. No code changes beyond the patch. See 08_Checkpoints/M3H_2026-12-25/CHECKPOINT.md.
Verified on RTX 5080: build, unit 36/36, smoke 51/51, line 74/74, simulation UI 123/123, inspection 27/27, homepage 25/25. Line view 0.79 ms per frame (0.70 before, within run-to-run variation), 224 draw calls (222), 552,272 triangles (552,200).

## M3I — 2026-12-25
Cooler hall lighting, stronger steel highlights, textured paint and floor, oxide streaks on the strip and a darkened closing arc at the coil. Fixed two patch regressions: sage-tinted windows and ribbed flat steel. See 08_Checkpoints/M3I_2026-12-25/CHECKPOINT.md.
Verified on RTX 5080: build, unit 38/38, smoke 51/51, line 74/74, simulation UI 123/123, inspection 27/27, homepage 25/25. Line view 0.82 ms per frame (0.78 before, within run-to-run variation), 224 draw calls and 552,272 triangles (unchanged).

## M3J — 2026-12-25
The campus sits in a continuous industrial district, the hall is filled with service bays around the line, and the reveal ends looking down the aisles. New desktop Present mode with Mill floor, Full line and Coiling cameras. Fixed three patch defects: near-black campus on portrait screens, a clamped Mill floor camera and a stretched hall floor texture. See 08_Checkpoints/M3J_2026-12-25/CHECKPOINT.md.
Verified on RTX 5080: build, unit 39/39, smoke 51/51, line 74/74, simulation UI 123/123, inspection 27/27, homepage 25/25. Line view 0.83 ms per frame (0.79 before), 237 draw calls (224), 636,426 triangles (552,272); homepage campus 1.03 ms (0.91).

## M3K — 2026-12-26
The homepage opens on a live daylight flight over the campus instead of a photograph, and the mill gains baked lighting, surface textures and detail models. Restored the fictional-plant label the patch removed. Open: five service-bay meshes miss their baked shading, memory grows about 4 MB per campus and line visit, and frame cost is up. See 08_Checkpoints/M3K_2026-12-26/CHECKPOINT.md.
Verified on RTX 5080: build, unit 39/39, smoke 51/51, line 74/74, simulation UI 123/123, inspection 27/27, homepage 24/24. Line view 1.06 ms per frame (0.75 before), 276 draw calls (237), 700,690 triangles (636,426).

## M3K.1 — 2026-12-26
Replaced the four undocumented textures with script-generated ones (see app/src/daylight/PROVENANCE.md), re-baked the service bays (64 of 64 spans), released renderer resources on exit and moved the DC-01 nameplate forward. Memory growth is back to the pre-M3K level; an older leak remains. See 08_Checkpoints/M3K.1_2026-12-26/CHECKPOINT.md.
Verified on RTX 5080: build, unit 39/39, smoke 51/51, line 74/74, simulation UI 123/123, inspection 27/27, homepage 24/24.
Not pushed: the old textures remain in local history and need removing from the unpushed commits first.

## M3K.2 — 2026-12-26
Stopped the development-only memory growth by leaving Fast Refresh off by default, moved the stand lube units to the drive side and removed the unused homepage stills. The superseded M3K textures and flight images are not in the published history. See 08_Checkpoints/M3K.2_2026-12-26/CHECKPOINT.md.
Verified on RTX 5080: build, unit 39/39, smoke 51/51, line 74/74, simulation UI 123/123, inspection 27/27, homepage 24/24.

## M3L — 2026-12-26
Richer daylight and site detail on the campus, and light shafts, steam and sparks in the mill. Fixed the new strip glow staying lit on a line hold. See 08_Checkpoints/M3L_2026-12-26/CHECKPOINT.md.
Verified on RTX 5080: build, unit 41/41, smoke 51/51, line 74/74, simulation UI 123/123, inspection 27/27, homepage 24/24. Line view 1.01 ms per frame (1.09 before), 279 draw calls, 701,422 triangles.

## M3M — 2026-12-26
Detailed mill envelope and furnace extraction from Blender, new window, roof and tree textures, warmer daylight and a lit operating floor. All suites pass; frame times not established (GPU busy with another program). See 08_Checkpoints/M3M_2026-12-26/CHECKPOINT.md.

## M3M.1 — 2026-12-26
Receiving and dispatch end bays. All suites pass; frame times and memory are level with M3M. The line suite still freezes intermittently (7 of 18 runs, also seen before M3M); cause not found. See 08_Checkpoints/M3M.1_2026-12-26/CHECKPOINT.md.

## M4A — 2026-12-26
New full-screen interface for the line view (#/line): Explore, Monitor and Inspect modes, floating toolbar, inspector, process bar and simulation dock. All suites pass, including the new npm run qa:ui (107). Frames cost up to about 0.3 ms more; memory level with M3M.1. See 08_Checkpoints/M4A_2026-12-26/CHECKPOINT.md.

## M4A.5 — 2026-12-27
The line view is now a 600 x 72 m metre-scale plant (app/src/plant) with cranes, full-size finishing stands, people for scale, walking on the factory floor and graphics presets. Homepage unchanged. All suites pass. Overview frame cost 1.0 to 2.4 ms on the RTX 5080. See M4A5_FACTORY_SCALE_REPORT.md.

## M4A.6 — 2026-12-27
Chapter 04 and the line view now share one plant and one canvas: the journey enters through a door on the campus building and control is taken with no change of picture (0.00 px drift). New lighting, contact shading, bloom and grade; denser plant and zone signs; rigged steelworkers that walk and work. The compact interior was removed. All suites pass. Balanced frame cost about +10 % in the overview. See 08_Checkpoints/M4A6_2026-12-27/CHECKPOINT.md.

## M4A.7 — 2026-12-27
The homepage and the line view are one true-scale world: the steelworks stands round the 600 x 72 m hall and the camera enters through a real door. No vehicles; tracked slabs, strip and coils; working cranes; Blender-made workers. Exterior was complete in all 57 fresh loads. Balanced overview 2.81 to 1.63 ms per frame, 780 to 309 draw calls (RTX 5080).
Unit 67/67, simulation UI 123/123, line 75/75, inspection 27/27. Failed: smoke 47/51, interface 128/129, journey 55/56; causes and what was not rerun are in 08_Checkpoints/M4A7_2026-12-27/CHECKPOINT.md.

## M4A.8 — 2026-12-27
The mill floor can be walked in first person with mouse look, collision, stairs and inspection. The hall follows the owner's photographs: green walkways, high-bay lamps, dark roof, roll sets and wound coils. Outside: higher opening, clouds, birds, a freight train, a few trucks, river valley and fuller trees. Coils were drawn inside out and are now solid.
Unit 81/81, walk 32/32, journey, interface, simulation UI 123/123, line 75/75, inspection 27/27 and smoke 51/51 passed. Median frame cost 0.1 to 0.4 ms above M4A.7. Local only, not pushed. See 08_Checkpoints/M4A8_2026-12-27/CHECKPOINT.md.

## M4A.9 — 2026-12-27
Free camera (hold right mouse, WASD flies along the view), sound green walkways, saddle cradles, deeper sky, stationary opening with vapour on the way down, rebuilt trucks and train with turning wheels, leaf wind, less uniform hot steel. Unit 84/84, build, journey route and control, interface panels and views, walk look and inspect passed; pointer lock checked in a visible Edge window. Not rerun: smoke, line, inspection, simulation UI, frame timings. Local only. Restore point checkpoint/pre-m4a9.

## M4A.9.1 — 2026-12-27
Enclosed finishing control pulpit with two operators replaces the exposed F4 desk; line fence with gates, heat shields, descaler and cooling screens, warning boards and two guarded observation points; floor workers and walking routes moved to the walking side. Fictional arrangements, no compliance claim. Unit 85/85, build, walk, views, people, free camera and F4 selection/inspection passed. Not rerun: journey, smoke, line, simulation UI, frame timings. Local only. Restore point checkpoint/pre-m4a9.1.
