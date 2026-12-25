"""M3A.3: export the textured F4 to the website as GLB, with textures sized for GPU memory.

Run:  blender --background HSM-FM-F4_M3A2.blend --factory-startup --python export_glb.py
(the .blend is opened first, then this script; it never saves over the source)

Writes app/src/assets/hsm-fm-f4.glb and hsm-fm-f4.json (the manifest values the website uses).
"""

import json
import struct
import tempfile
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[1] / "06_Web_Application" / "app" / "src" / "assets"

# pixels per side for colour, ORM and normal maps: the bearing keeps the most detail
SIZES = {
    "Bearings": (2048, 1024, 2048),
    "Paint_Front": (1024, 1024, 1024),
    "Rolls": (1024, 1024, 512),
    "Metal": (1024, 512, 512),
    "Paint_Rear": (512, 512, 512),
    "Details": (512, 512, 512),
}
KINDS = ("color", "orm", "normal")

if not bpy.data.filepath:
    bpy.ops.wm.open_mainfile(filepath=str(HERE / "HSM-FM-F4_M3A2.blend"))

temp = Path(tempfile.mkdtemp(prefix="f4tex-"))
bpy.context.scene.render.image_settings.quality = 92
for name, sizes in SIZES.items():
    material = bpy.data.materials[f"M_F4_{name}"]
    tree = material.node_tree
    for kind, size in zip(KINDS, sizes):
        node = next(n for n in tree.nodes if n.type == "TEX_IMAGE" and n.image.name.startswith(f"F4_{name}_{kind}"))
        image = node.image
        if image.size[0] != size:
            image.scale(size, size)
        image.filepath_raw = str(temp / f"F4_{name}_{kind}.jpg")
        image.file_format = "JPEG"
        image.save(quality=93 if kind == "normal" else 90)
        fresh = bpy.data.images.load(image.filepath_raw)
        fresh.name = f"web_{name}_{kind}"
        if kind != "color":
            fresh.colorspace_settings.name = "Non-Color"
        node.image = fresh

    # glTF reads ambient occlusion from the ORM red channel through this named group
    group = bpy.data.node_groups.get("glTF Material Output")
    if not group:
        group = bpy.data.node_groups.new("glTF Material Output", "ShaderNodeTree")
        group.interface.new_socket("Occlusion", in_out="INPUT", socket_type="NodeSocketFloat")
    output = tree.nodes.new("ShaderNodeGroup")
    output.node_tree = group
    split = next(n for n in tree.nodes if n.type == "SEPARATE_COLOR")
    tree.links.new(split.outputs[0], output.inputs["Occlusion"])

asset = bpy.data.collections["F4_Asset"]
bpy.ops.object.select_all(action="DESELECT")
for o in asset.objects:
    o.hide_set(False)
    o.select_set(True)
OUT.mkdir(parents=True, exist_ok=True)
glb = OUT / "hsm-fm-f4.glb"
bpy.ops.export_scene.gltf(
    filepath=str(glb),
    export_format="GLB",
    use_selection=True,
    export_yup=True,
    export_image_format="AUTO",
    export_tangents=True,
    export_extras=True,
    export_animations=False,
    export_cameras=False,
    export_lights=False,
)

# read the file back: node names, and the GPU memory its textures will take (RGBA8 with mipmaps)
data = glb.read_bytes()
length = struct.unpack_from("<I", data, 12)[0]
gltf = json.loads(data[20 : 20 + length])
binary = 20 + length + 8


def jpeg_size(blob):
    i = 2
    while i < len(blob):
        marker, size = blob[i + 1], struct.unpack_from(">H", blob, i + 2)[0]
        if marker in (0xC0, 0xC1, 0xC2):
            h, w = struct.unpack_from(">HH", blob, i + 5)
            return w, h
        i += 2 + size
    raise ValueError("no JPEG frame")


total = 0
for image in gltf["images"]:
    view = gltf["bufferViews"][image["bufferView"]]
    w, h = jpeg_size(data[binary + view.get("byteOffset", 0) :][: view["byteLength"]])
    total += w * h * 4 * 4 / 3
manifest = json.loads((HERE / "manifest.json").read_text(encoding="utf-8"))
moving = manifest["movingNodeIds"]
names = {n.get("name") for n in gltf["nodes"]}
missing = [n for n in moving + manifest["inspectionNodeIds"] + [manifest["assetId"]] if n not in names]
website = {
    "assetId": manifest["assetId"],
    "version": manifest["version"],
    "bearingFace": manifest["cameraTargets"]["bearingFace"],
    "rollAxisHeights": manifest["rollAxisHeights"],
    "rollRadii": manifest["rollRadii"],
    "movingNodeIds": moving,
    "textureGpuMiB": round(total / 1048576, 1),
}
(OUT / "hsm-fm-f4.json").write_text(json.dumps(website, indent=2) + "\n", encoding="utf-8")
print("EXPORT", json.dumps({"glbKB": round(len(data) / 1024), "images": len(gltf["images"]), "textures": len(gltf["textures"]), "meshes": len(gltf["meshes"]), "materials": len(gltf["materials"]), "textureGpuMiB": website["textureGpuMiB"], "missingNodes": missing}))
assert not missing and total / 1048576 <= 100
