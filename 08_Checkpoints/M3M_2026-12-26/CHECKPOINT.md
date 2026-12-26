# M3M — Mill envelope, furnace extraction, landscape and operating floor

Applied from M3M_Realism.patch on df10a96. Local only (owner: do not push, do not rewrite history).

## Verified (2026-12-26, headless Edge, RTX 5080)
- Build, unit 42/42, landing smoke 51/51, line 74/74, simulation UI 123/123, inspection 27/27, homepage 24/24. No console errors.
- All eight PROVENANCE.md hashes match. works.glb has no external links or embedded images.
- scripts/m3m.py run with Blender 5.3 reproduces the three meshes: identical vertices and triangles, baked colours within 0.006.
- Geometry: no degenerate, loose, inward-facing or non-finite elements and no open edges. Some edges are shared by more than two faces where pipe segments butt together (not visible).
- Four chapters and line views compared with df10a96; phone, reduced motion, free campus, Present, F4, offline.
- Sparks are now clearly visible; they disappear when offline. Effects freeze under reduced motion and, after settling, when paused.
- The M3L offline strip-glow correction and earlier fixes are unchanged.
- Memory per visit: campus and line 0.13 MB (levelled off), homepage and line 0.05 MB; listeners flat.
- Line view 281 draw calls and 710,022 triangles (279 and 701,422). Production output 15.8 MB (14.5 MB).

## Not established: frame times
Another program on the machine (a Python job under D:\SIXDX_AI, started 17:11) held the GPU at 97 to 99% during the "after" run, so its timings are invalid and are kept only under an INVALID name.

## Observed
- The line suite sometimes stops because a page navigation in headless Edge never completes: 4 of 10 runs with M3M and 1 of 5 on df10a96, with the server answering and no requests open. Not introduced by M3M; cause not found. Each affected run passed when repeated.
- The new flue elbows pass into the existing furnace duct where they join.
- Ordinary laptop and physical phone not tested.

Later note: frame times were measured with the GPU idle and are within run-to-run variation of M3L; see ../M3M.1_2026-12-26/CHECKPOINT.md.
