# Daylight surface sources

The M3K correction replaces all four undocumented surface images. Codex created the replacements for Forge Nexus on 26 December 2026 using the original deterministic patterns in `scripts/daylight-surfaces.mjs`. The generator reads no image, photograph, stock texture or network resource. It draws ribbed metal, glazing, slab concrete and steel plate from numeric functions and a seeded noise field. ImageMagick encodes the resulting pixels as WebP.

From the web app directory, run `node scripts/daylight-surfaces.mjs` with ImageMagick 6 available as `convert`. The application uses the checked-in output and requires no image tools at runtime. Encoder versions can change the file hashes.

The M3M `aerial.webp` and `approach.webp` are 1600 × 900 WebGL canvas captures of the updated project at the first two chapter stops in reduced-motion mode. Both use the new surfaces. They have no overlaid HTML.

The M3M file `works.glb` contains three original meshes generated for Forge Nexus with Blender 4.3.2. Run `blender -b -t 2 -P scripts/m3m.py` from the app directory to rebuild. The script constructs the ducts, gallery, doors and roof hardware from numerical dimensions and computes ambient visibility at mesh corners with ten local visibility rays. The result uses vertex colours and requires no external textures. The binary export may differ across Blender versions. The window, roof and tree maps are drawn locally by `src/campus/finishes.ts` from seeded patterns. No photographs or third-party scenery assets were used for these changes.

The first 181272 bytes of `contact.bin` retain the machinery bake supplied with M3K. The remaining bytes come from the current service-bay geometry, with 24 cosine-weighted rays per unique position and normal. Run `node scripts/rebake-bays.mjs` with Node 24 and the locked app dependencies to regenerate the bay data and update its offsets in `Bake.tsx`. The script uses the project geometry builder and the installed three-mesh-bvh package.

This record covers these replacements only. It does not establish the origin of the superseded files, or change the licensing of other project assets.

## SHA-256 of shipped files

```
8703c68fc55ff2eee2a7438f7f334ce4544213343717d2f4ce970242106e5c46  src/daylight/atlas-0.webp
46c3f73207b8806b6074cb2a922abe70da2777e12eecf7abb10819b809801c5e  src/daylight/atlas-1.webp
e282ee997794e1844603f88a8aad2180afda371c472e22cae9f2484dc6b27645  src/daylight/atlas-2.webp
2c357884021f04b80b64e05bba1b942e8439246a811df408dbae84db9c8c2382  src/daylight/atlas-3.webp
52e72627d57d934e6f14c3789fdccb2b84fed87a87b07871a707f44d67327404  src/daylight/aerial.webp
36034f557010e75f23e43a433c71bb7800b045a4c77a4f13620e038346482c7e  src/daylight/approach.webp
a6cf04f90bd0799487a470cab76aa6b3ebc011bd8e9bec22c8b07eb7b7c8aca9  src/daylight/contact.bin
837a85b1281d1966c823fc30ac4368f8d8890a6d41b6f2c2123c5ce41a24f8d5  src/daylight/works.glb
```
