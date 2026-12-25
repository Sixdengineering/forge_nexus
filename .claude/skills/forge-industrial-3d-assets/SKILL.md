---
name: forge-industrial-3d-assets
description: Create, audit and optimize industrial models in Blender for browser GLB/glTF delivery; use for geometry, materials, machinery, cutaways, animations, export and asset manifests.
---

# Blender and web assets
## Workflow
1. Inventory or create only original/authorized representative assets in 03_Blender_Assets. Never open or export the finished Unreal project without separate explicit permission. Keep .blend sources, textures and reference provenance separate from public files. No actual plant claims unless source dimensions and approval are supplied.
2. Choose reference asset first: a representative four-high finishing stand. Establish meters, z-up in Blender, origin at sensible installation point, consistent world transforms, real readable component names, separate moving rollers and drives. Parent components to a stable asset root such as HSM-FS-01. Record asset ID, source, units, bounding box and export version.
3. Model machinery from documented references or mark conceptual. Preserve close-up silhouette; do not use AI-generated images as engineering geometry. Use PBR Base Color/Metallic/Roughness/Normal, baked details and sensible UVs. Reduce material count, texture resolution and repeated draw calls before making high-poly hero assets.
4. Build separately named inspection components with stable transforms. Cutaway is an authored view or controlled clipping, not a fake internal assembly. Keep animation pivots consistent and reversible; test reset. Use unique IDs for interactive assets, instances for repetitive supports/rollers where identity is unnecessary. Do not apply modifiers blindly or destroy original.
5. Export GLB to 05_Web_Assets; test scale, transforms, axis conversion, shadows, normals, textures, clipping and animation in browser. Use optional meshopt/Draco/KTX2 only with matching loader support; verify decoded output. Keep raw source and optimized variants; use scene chunks by zone, not a monolithic export.
## Asset manifest minimum
assetId, displayName, zoneId, filePath, version, license/source, units, bounds, triangleCount, materialCount, textureSizes, movingNodeIds, inspectionNodeIds, cameraTargets. Include validation date and approximations.
## Gates
- Single equipment proof: compare browser against Blender reference views; rotate, select component, reset and no missing materials.
- Report triangle/draw calls, transfer size and browser result. Target 2-10 MB per initial equipment block where practical; adapt after profiling, not blanket simplification.
## Example
"Make four-high stand" -> separate housing, two work and two backup rolls, representative drive and support pieces; capture front/side and record conceptual geometry limitations.
