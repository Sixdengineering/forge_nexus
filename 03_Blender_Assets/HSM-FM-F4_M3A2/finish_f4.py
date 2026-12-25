"""M3A.2 finishing: clearance checks, weathered materials, UVs, baked PBR textures, previews.

Called by build_f4.py with its globals. Outputs, next to this file:
  HSM-FM-F4_M3A2_source.blend  every part separate, procedural materials (edit this)
  HSM-FM-F4_M3A2.blend         static parts merged, baked textures (browser-ready geometry)
  textures/                    base colour, ORM (occlusion, roughness, metallic) and normal maps
"""

import json
import math
from datetime import date

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

# texture sets and their size in pixels
SETS = {"Paint_Front": 2048, "Paint_Rear": 1024, "Bearings": 2048, "Rolls": 2048, "Metal": 2048, "Details": 1024}
# parts the website may single out keep their own object (and ID) after merging
KEEP = ("F4_Chock_OS_Backup_Upper", "F4_Cover_OS_Backup_Upper_Disc", "F4_Sensor_Probe", "F4_Label")


def asset():
    return bpy.data.collections["F4_Asset"]


def meshes():
    return [o for o in asset().objects if o.type == "MESH"]


def is_rotating(o):
    return o.name.startswith(("F4_Roll_", "F4_Spindle_"))


def world_points(o):
    return [o.matrix_world @ v.co for v in o.data.vertices]


# ---------------------------------------------------------------- geometry checks
def checks(ns):
    bpy.context.view_layer.update()
    rolls = {name: bpy.data.objects[f"F4_Roll_{name}"] for name, _, _ in ns["ROLLS"]}
    # barrel extent: vertices on the barrel only (collars and journals are smaller)
    top = {n: max(p.z for p in world_points(o)) for n, o in rolls.items()}
    bottom = {n: min(p.z for p in world_points(o)) for n, o in rolls.items()}
    result = {
        "stripGapMm": round((bottom["Work_Upper"] - top["Work_Lower"]) * 1000, 2),
        "stripCentreY": round((bottom["Work_Upper"] + top["Work_Lower"]) / 2, 4),
        "lowerBackupContactGapMm": round((bottom["Work_Lower"] - top["Backup_Lower"]) * 1000, 2),
        "upperBackupContactGapMm": round((bottom["Backup_Upper"] - top["Work_Upper"]) * 1000, 2),
        "lowerBackupAboveFloorMm": round(bottom["Backup_Lower"] * 1000, 1),
        "lowerBackupAbovePitPlateMm": round((bottom["Backup_Lower"] - max(p.z for p in world_points(bpy.data.objects["F4_Base_OS_Floor"]))) * 1000, 1),
    }
    # no roll may cut into the frame or the foundation
    depsgraph = bpy.context.evaluated_depsgraph_get()

    def tree(o):
        mesh = o.data
        return BVHTree.FromPolygons([o.matrix_world @ v.co for v in mesh.vertices], [list(p.vertices) for p in mesh.polygons])

    fixed = [o for o in meshes() if o.parent and o.parent.name in ("F4_Foundation", "F4_Housing")]
    hits = []
    for roll in rolls.values():
        a = tree(roll)
        hits += [f"{roll.name} x {o.name}" for o in fixed if a.overlap(tree(o))]
    result["rollIntersections"] = hits
    print("CHECKS", json.dumps(result))
    assert abs(result["stripGapMm"] - 70) < 0.5 and not hits, result
    return result


# ---------------------------------------------------------------- procedural materials
class Graph:
    def __init__(self, material):
        material.use_nodes = True
        self.tree = material.node_tree
        self.bsdf = self.tree.nodes["Principled BSDF"]
        self.output = next(n for n in self.tree.nodes if n.type == "OUTPUT_MATERIAL")
        geometry = self.node("ShaderNodeNewGeometry")
        self.position = geometry.outputs["Position"]
        self.normal = geometry.outputs["True Normal"]

    def node(self, kind, **settings):
        n = self.tree.nodes.new(kind)
        for key, value in settings.items():
            setattr(n, key, value)
        return n

    def put(self, socket, value):
        if isinstance(value, bpy.types.NodeSocket):
            self.tree.links.new(value, socket)
        else:
            socket.default_value = value

    def math(self, op, a, b=0.0, clamp=False):
        n = self.node("ShaderNodeMath", operation=op, use_clamp=clamp)
        self.put(n.inputs[0], a)
        self.put(n.inputs[1], b)
        return n.outputs[0]

    def vector(self, op, a, b=None, scale=None):
        n = self.node("ShaderNodeVectorMath", operation=op)
        self.put(n.inputs[0], a)
        if b is not None:
            self.put(n.inputs[1], b)
        if scale is not None:
            self.put(n.inputs["Scale"], scale)
        return n.outputs["Value"] if op in ("DOT_PRODUCT", "LENGTH") else n.outputs["Vector"]

    def ramp(self, value, low, high, out_low=0.0, out_high=1.0):
        n = self.node("ShaderNodeMapRange", interpolation_type="SMOOTHSTEP")
        for i, v in enumerate((value, low, high, out_low, out_high)):
            self.put(n.inputs[i], v)
        return n.outputs[0]

    def noise(self, scale, stretch=(1, 1, 1), detail=3.0, vector=None):
        n = self.node("ShaderNodeTexNoise")
        self.put(n.inputs["Vector"], self.vector("MULTIPLY", vector or self.position, stretch))
        self.put(n.inputs["Scale"], scale)
        self.put(n.inputs["Detail"], detail)
        return n.outputs[0]

    def mix(self, factor, a, b):
        n = self.node("ShaderNodeMix", data_type="RGBA")
        sockets = {s.identifier: s for s in n.inputs}
        self.put(sockets["Factor_Float"], factor)
        self.put(sockets["A_Color"], a)
        self.put(sockets["B_Color"], b)
        return next(s for s in n.outputs if s.identifier == "Result_Color")

    def blend(self, factor, a, b):
        """Scalar mix."""
        return self.math("ADD", a, self.math("MULTIPLY", self.math("SUBTRACT", b, a), factor))


def weathered(material, base, metallic, roughness, *, tint=0.14, rough_var=0.07, chips=False, grime=0.0,
              streaks=0.0, grease=0.0, cast=0.0, brushed=False, rings=False, dust=0.0, braid=False):
    g = Graph(material)
    colour = (*base, 1.0)
    big, mid, fine = g.noise(2.2), g.noise(11.0), g.noise(55.0)
    colour = g.vector("SCALE", colour[:3], scale=g.math("ADD", 1.0, g.math("MULTIPLY", g.math("SUBTRACT", big, 0.5), tint * 2)))
    rough = g.math("ADD", roughness, g.math("MULTIPLY", g.math("SUBTRACT", mid, 0.5), rough_var * 3))
    metal = metallic
    height = g.math("MULTIPLY", g.math("ADD", g.noise(70.0), g.math("MULTIPLY", g.noise(22.0), 1.6)), cast) if cast else 0.0

    occlusion = g.node("ShaderNodeAmbientOcclusion", samples=8)
    occlusion.inputs["Distance"].default_value = 0.14
    cavity = g.math("SUBTRACT", 1.0, occlusion.outputs["AO"])

    if brushed:  # rolls turn about Blender Y: machining lines run round them
        lines = g.noise(1.0, (3.0, 170.0, 3.0), 2.0)
        rough = g.math("ADD", rough, g.math("MULTIPLY", g.math("SUBTRACT", lines, 0.5), 0.34))
        colour = g.vector("SCALE", colour, scale=g.math("ADD", 1.0, g.math("MULTIPLY", g.math("SUBTRACT", lines, 0.5), 0.55)))
        along = g.math("ABSOLUTE", g.vector("DOT_PRODUCT", g.position, (0.0, 1.0, 0.0)))
        band = g.ramp(along, 0.70, 0.80, 1.0, 0.0)  # polished where the strip runs
        rough = g.math("SUBTRACT", rough, g.math("MULTIPLY", band, 0.05))
        smear = g.ramp(g.noise(3.0, (1.0, 0.35, 1.0)), 0.52, 0.70)
        colour = g.mix(g.math("MULTIPLY", smear, 0.35), colour, (0.10, 0.065, 0.04, 1.0))

    if rings:  # concentric facing marks around each cover's own axis
        hub = g.node("ShaderNodeAttribute", attribute_name="hub").outputs["Vector"]
        on = g.node("ShaderNodeAttribute", attribute_name="hub_on").outputs["Fac"]
        offset = g.vector("MULTIPLY", g.vector("SUBTRACT", g.position, hub), (1.0, 0.0, 1.0))
        radius = g.vector("LENGTH", offset)
        turned = g.node("ShaderNodeTexNoise")
        turned.noise_dimensions = "1D"
        g.put(turned.inputs["W"], g.math("MULTIPLY", radius, 190.0))
        turned.inputs["Scale"].default_value = 1.0
        wave = g.math("MULTIPLY", g.math("SUBTRACT", turned.outputs[0], 0.5), on)
        rough = g.math("ADD", rough, g.math("MULTIPLY", wave, 0.45))
        colour = g.vector("SCALE", colour, scale=g.math("ADD", 1.0, g.math("MULTIPLY", wave, 0.8)))

    if streaks:  # run-off on upright faces
        upright = g.math("SUBTRACT", 1.0, g.math("ABSOLUTE", g.vector("DOT_PRODUCT", g.normal, (0.0, 0.0, 1.0))))
        run = g.ramp(g.noise(1.0, (26.0, 26.0, 1.6), 3.0), 0.54, 0.74)
        amount = g.math("MULTIPLY", g.math("MULTIPLY", run, upright), streaks)
        colour = g.mix(g.math("MULTIPLY", amount, 0.55), colour, (0.035, 0.028, 0.014, 1.0))
        rough = g.math("ADD", rough, g.math("MULTIPLY", amount, 0.12))

    if chips:
        bevel = g.node("ShaderNodeBevel", samples=8)
        bevel.inputs["Radius"].default_value = 0.013
        edge = g.ramp(g.math("SUBTRACT", 1.0, g.vector("DOT_PRODUCT", bevel.outputs["Normal"], g.normal)), 0.004, 0.04)
        broken = g.ramp(g.noise(26.0, detail=6.0), 0.50, 0.60)
        flecks = g.math("MULTIPLY", g.ramp(g.noise(17.0, detail=7.0), 0.75, 0.78), 0.55)
        chip = g.math("MAXIMUM", g.math("MULTIPLY", edge, broken), flecks, clamp=True)
        primer = g.ramp(chip, 0.10, 0.30)
        bare = g.ramp(chip, 0.50, 0.70)
        colour = g.mix(primer, colour, (0.075, 0.034, 0.014, 1.0))
        colour = g.mix(bare, colour, (0.23, 0.215, 0.19, 1.0))
        rough = g.blend(primer, rough, 0.62)
        rough = g.blend(bare, rough, 0.38)
        metal = g.blend(bare, metal, 0.9)
        height = g.math("SUBTRACT", height, g.math("MULTIPLY", primer, 1.2))

    if grime:  # dirt collects in corners and near the floor
        height_z = g.vector("DOT_PRODUCT", g.position, (0.0, 0.0, 1.0))
        floor = g.math("MULTIPLY", g.ramp(height_z, 0.05, 0.75, 1.0, 0.0), g.ramp(g.noise(6.0, detail=5.0), 0.40, 0.66))
        corners = g.math("MULTIPLY", g.ramp(cavity, 0.08, 0.55), g.ramp(mid, 0.30, 0.66, 0.35, 1.0))
        dirt = g.math("MULTIPLY", g.math("MAXIMUM", corners, floor), grime, clamp=True)
        colour = g.mix(dirt, colour, (0.022, 0.016, 0.009, 1.0))
        rough = g.blend(dirt, rough, 0.78)
        metal = g.blend(dirt, metal, 0.1)

    if grease:  # dark, glossy patches and drips
        drip = g.ramp(g.noise(1.0, (15.0, 15.0, 4.5), 4.0), 0.53, 0.64)
        near = g.math("ADD", g.ramp(cavity, 0.04, 0.45), 0.35, clamp=True)
        oil = g.math("MULTIPLY", g.math("MULTIPLY", drip, near), grease, clamp=True)
        colour = g.mix(oil, colour, (0.012, 0.008, 0.003, 1.0))
        rough = g.blend(oil, rough, 0.14)
        metal = g.blend(oil, metal, 0.2)

    if dust:
        up = g.ramp(g.vector("DOT_PRODUCT", g.normal, (0.0, 0.0, 1.0)), 0.1, 0.9)
        film = g.math("MULTIPLY", g.math("ADD", up, g.ramp(g.noise(8.0), 0.45, 0.65), clamp=True), dust * 0.6)
        colour = g.mix(film, colour, (0.075, 0.062, 0.048, 1.0))
        rough = g.blend(film, rough, 0.8)

    if braid:
        weave = g.node("ShaderNodeTexVoronoi")
        g.put(weave.inputs["Vector"], g.position)
        weave.inputs["Scale"].default_value = 210.0
        height = g.math("MULTIPLY", weave.outputs["Distance"], 2.0)
        rough = g.math("ADD", rough, g.math("MULTIPLY", weave.outputs["Distance"], 0.25))

    rough = g.math("MINIMUM", g.math("MAXIMUM", rough, 0.07), 0.92)
    g.put(g.bsdf.inputs["Base Color"], colour)
    g.put(g.bsdf.inputs["Roughness"], rough)
    g.put(g.bsdf.inputs["Metallic"], metal)
    if isinstance(height, bpy.types.NodeSocket):
        bump = g.node("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.55
        bump.inputs["Distance"].default_value = 0.006
        g.put(bump.inputs["Height"], height)
        g.put(g.bsdf.inputs["Normal"], bump.outputs["Normal"])

    # what each bake reads
    pack = g.node("ShaderNodeCombineColor")
    g.put(pack.inputs[0], occlusion.outputs["AO"])
    g.put(pack.inputs[1], rough)
    g.put(pack.inputs[2], metal)
    emit = g.node("ShaderNodeEmission", name="BakeEmit")
    target = g.node("ShaderNodeTexImage", name="BakeTarget")
    BAKE[material.name] = {"graph": g, "color": colour, "orm": pack.outputs[0], "emit": emit, "target": target}


BAKE = {}
RECIPES = {
    "M_Paint_Olive": dict(base=(0.112, 0.158, 0.048), metallic=0.12, roughness=0.47, chips=True, grime=0.85, streaks=0.8, grease=0.3, cast=0.55),
    "M_Paint_Olive_Dark": dict(base=(0.072, 0.104, 0.033), metallic=0.12, roughness=0.50, chips=True, grime=0.85, streaks=0.8, grease=0.3, cast=0.55),
    "M_Paint_Yellow": dict(base=(0.66, 0.37, 0.012), metallic=0.08, roughness=0.45, chips=True, grime=0.7, streaks=0.45, cast=0.2),
    "M_Steel_Roll": dict(base=(0.36, 0.34, 0.31), metallic=1.0, roughness=0.27, tint=0.1, grime=0.15, brushed=True),
    "M_Steel_Chock": dict(base=(0.17, 0.16, 0.142), metallic=0.9, roughness=0.42, rough_var=0.12, grime=0.7, grease=0.75, cast=0.4),
    "M_Steel_Machined": dict(base=(0.29, 0.275, 0.248), metallic=1.0, roughness=0.33, rough_var=0.08, grime=0.45, grease=0.55, rings=True),
    "M_Steel_Bolt": dict(base=(0.42, 0.40, 0.36), metallic=1.0, roughness=0.34, rough_var=0.1, grime=0.55, grease=0.25),
    "M_Chrome_Rod": dict(base=(0.72, 0.73, 0.75), metallic=1.0, roughness=0.13, rough_var=0.04, tint=0.04, grime=0.12),
    "M_Steel_Dark": dict(base=(0.050, 0.051, 0.055), metallic=0.7, roughness=0.52, grime=0.6, grease=0.55, cast=0.25),
    "M_Hose_Rubber": dict(base=(0.011, 0.011, 0.012), metallic=0.0, roughness=0.56, rough_var=0.1, dust=0.45),
    "M_Cable_Braid": dict(base=(0.17, 0.17, 0.17), metallic=0.9, roughness=0.42, braid=True),
    "M_Label_White": dict(base=(0.66, 0.66, 0.60), metallic=0.0, roughness=0.55, grime=0.6),
}


# ---------------------------------------------------------------- sets, merging, UVs
def set_of(o):
    group = o.parent.name if o.parent else ""
    paint = o.material_slots[0].material.name.startswith("M_Paint_Olive")
    if is_rotating(o):
        return "Rolls"
    if group == "F4_Chocks" or o.name.startswith("F4_Sensor_Probe"):
        return "Bearings"
    if group in ("F4_Platform", "F4_Hoses", "F4_Instrumentation") or o.name == "F4_Label":
        return "Details"
    if paint:
        centre = sum((o.matrix_world @ Vector(c) for c in o.bound_box), Vector()) / 8
        return "Paint_Front" if -centre.y > 0.3 else "Paint_Rear"
    return "Metal"


def activate(objects):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]


def mark_hubs():
    """Record each turned cover's axis on its vertices, so facing marks survive merging."""
    for o in meshes():
        o.data = o.data.copy()  # shared meshes become separate before unwrapping and merging
        hub = o.data.attributes.new("hub", "FLOAT_VECTOR", "POINT")
        on = o.data.attributes.new("hub_on", "FLOAT", "POINT")
        turned = o.name.startswith("F4_Cover_")
        centre = o.matrix_world.translation
        for i in range(len(o.data.vertices)):
            hub.data[i].vector = centre
            on.data[i].value = 1.0 if turned else 0.0


def merge(sets, root):
    out = {}
    for name, objects in sets.items():
        alone = [o for o in objects if is_rotating(o) or o.name in KEEP or o.name.startswith(KEEP)]
        rest = [o for o in objects if o not in alone]
        if rest:
            host = bpy.data.objects.new(f"F4_Static_{name}", bpy.data.meshes.new(f"ME_Static_{name}"))
            asset().objects.link(host)
            host.parent = root
            activate([host, *rest])
            bpy.ops.object.join()
            activate([host])
            bpy.ops.object.material_slot_remove_unused()
            alone.insert(0, host)
        out[name] = alone
    return out


def unwrap(sets):
    for name, objects in sets.items():
        for o in objects:
            if not o.data.uv_layers:
                o.data.uv_layers.new(name="UVMap")
        activate(objects)
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.0015)
        bpy.ops.uv.select_all(action="SELECT")
        bpy.ops.uv.pack_islands(margin=0.0015, rotate=True)
        bpy.ops.object.mode_set(mode="OBJECT")
        print("UNWRAPPED", name)


# ---------------------------------------------------------------- baking
def bake(sets, folder):
    scene = bpy.context.scene
    scene.cycles.samples = 24
    scene.render.bake.margin = 6
    images = {}
    for name, objects in sets.items():
        size = SETS[name]
        used = sorted({s.material.name for o in objects for s in o.material_slots if s.material})
        images[name] = {}
        for kind in ("color", "orm", "normal"):
            image = bpy.data.images.new(f"F4_{name}_{kind}", size, size, alpha=False)
            if kind != "color":
                image.colorspace_settings.name = "Non-Color"
            image.generated_color = (0.5, 0.5, 1.0, 1.0) if kind == "normal" else (0.0, 0.0, 0.0, 1.0)
            for material in used:
                entry = BAKE[material]
                g, target, emit = entry["graph"], entry["target"], entry["emit"]
                target.image = image
                g.tree.nodes.active = target
                if kind == "normal":
                    g.put(g.output.inputs["Surface"], g.bsdf.outputs["BSDF"])
                else:
                    g.put(emit.inputs["Color"], entry[kind])
                    g.put(g.output.inputs["Surface"], emit.outputs["Emission"])
            activate(objects)
            bpy.ops.object.bake(type="NORMAL" if kind == "normal" else "EMIT", use_clear=False, margin=6)
            image.filepath_raw = str(folder / f"F4_{name}_{kind}.jpg")
            image.file_format = "JPEG"
            image.save(quality=95 if kind == "normal" else 90)
            images[name][kind] = image
            print("BAKED", name, kind)
    return images


def baked_materials(sets, images):
    for name, objects in sets.items():
        m = bpy.data.materials.new(f"M_F4_{name}")
        m.use_nodes = True
        tree = m.node_tree
        bsdf = tree.nodes["Principled BSDF"]
        maps = {}
        for kind, image in images[name].items():
            node = tree.nodes.new("ShaderNodeTexImage")
            node.image = image
            maps[kind] = node
        split = tree.nodes.new("ShaderNodeSeparateColor")
        normal = tree.nodes.new("ShaderNodeNormalMap")
        tree.links.new(maps["color"].outputs["Color"], bsdf.inputs["Base Color"])
        tree.links.new(maps["orm"].outputs["Color"], split.inputs[0])
        tree.links.new(split.outputs[1], bsdf.inputs["Roughness"])
        tree.links.new(split.outputs[2], bsdf.inputs["Metallic"])
        tree.links.new(maps["normal"].outputs["Color"], normal.inputs["Color"])
        tree.links.new(normal.outputs["Normal"], bsdf.inputs["Normal"])
        for o in objects:
            o.data.materials.clear()
            o.data.materials.append(m)
            for polygon in o.data.polygons:
                polygon.material_index = 0
            for attribute in ("hub", "hub_on"):
                if attribute in o.data.attributes:
                    o.data.attributes.remove(o.data.attributes[attribute])


# ---------------------------------------------------------------- previews (not part of the asset)
def previews(ns):
    B, box_mesh, material = ns["B"], ns["box_mesh"], ns["material"]
    scene = bpy.context.scene
    collection = bpy.data.collections["Preview_Only"]

    def place(name, data):
        o = bpy.data.objects.new(name, data)
        collection.objects.link(o)
        return o

    def look(o, position, target):
        o.location = B(*position)
        o.rotation_euler = (B(*target) - B(*position)).to_track_quat("-Z", "Y").to_euler()

    hot = material("M_Preview_Strip", (0.3, 0.05, 0.0), 0.0, 0.6, emission=(1.0, 0.17, 0.0), strength=0.85)
    place("Preview_Strip", box_mesh(9.0, ns["STRIP_THICKNESS"], 1.5, hot, 0.008)).location = B(0, ns["PASS_LINE"], 0)
    ground = material("M_Preview_Floor", (0.018, 0.019, 0.022), 0.35, 0.38)
    place("Preview_Floor", box_mesh(40, 0.1, 40, ground, 0.0)).location = B(0, -0.06, 0)
    backdrop = material("M_Preview_Wall", (0.012, 0.017, 0.027), 0.1, 0.85)
    place("Preview_Wall", box_mesh(40, 20, 0.2, backdrop, 0.0)).location = B(0, 9, -7)

    world = bpy.data.worlds.new("Preview_World")
    scene.world = world
    world.use_nodes = True
    background = world.node_tree.nodes["Background"]
    background.inputs["Color"].default_value = (0.11, 0.12, 0.15, 1)
    background.inputs["Strength"].default_value = 1.0

    for name, position, target, colour, power, size in (
        ("Preview_Key", (-4.5, 5.5, 5.5), (0, 2, 0), (1.0, 0.82, 0.62), 430, 2.2),
        ("Preview_Fill", (5.0, 2.8, 4.0), (0, 2, 0), (0.55, 0.70, 1.0), 180, 3.0),
        ("Preview_Rim", (3.0, 5.5, -4.0), (0, 2.5, 0), (0.65, 0.78, 1.0), 400, 2.0),
        ("Preview_Back", (-5.0, 3.0, -3.0), (0, 1.5, 0), (1.0, 0.55, 0.25), 220, 2.0),
        ("Preview_Front", (1.6, 2.6, 5.5), (0, 1.9, 1.5), (1.0, 0.90, 0.80), 120, 1.0),
        ("Preview_Top", (0.0, 7.0, 2.0), (0, 2, 0.5), (1.0, 0.93, 0.85), 180, 3.0),
    ):
        light = bpy.data.lights.new(name, "AREA")
        light.color, light.energy, light.size = colour, power, size
        look(place(name, light), position, target)

    def camera(name, target, azimuth, elevation, distance, lens):
        a, e = math.radians(azimuth), math.radians(elevation)
        position = (target[0] + distance * math.sin(a) * math.cos(e), target[1] + distance * math.sin(e), target[2] + distance * math.cos(a) * math.cos(e))
        data = bpy.data.cameras.new(name)
        data.lens = lens
        o = place(name, data)
        look(o, position, target)
        return o

    bearing = ns["TOP_BEARING"]
    return {
        "three-quarter": (camera("Cam_ThreeQuarter", (0, 2.12, 0.55), -37, 9, 11.0, 62), (1400, 1400)),
        "bearing": (camera("Cam_Bearing", (-0.10, bearing - 0.14, 1.55), -21, 5, 4.2, 68), (1600, 1100)),
    }


# ---------------------------------------------------------------- everything
def run(ns):
    here, root = ns["HERE"], ns["root"]
    scene = bpy.context.scene
    results = checks(ns)

    scene.render.engine = "CYCLES"
    scene.cycles.use_denoising = True
    try:
        preferences = bpy.context.preferences.addons["cycles"].preferences
        preferences.compute_device_type = "OPTIX"
        preferences.get_devices()
        for device in preferences.devices:
            device.use = device.type == "OPTIX"
        scene.cycles.device = "GPU"
    except Exception as error:  # CPU rendering still works
        print("GPU unavailable:", error)

    for name, recipe in RECIPES.items():
        weathered(bpy.data.materials[name], **recipe)
    for name, entry in BAKE.items():
        entry["graph"].put(entry["graph"].output.inputs["Surface"], entry["graph"].bsdf.outputs["BSDF"])
    bpy.ops.wm.save_as_mainfile(filepath=str(here / "HSM-FM-F4_M3A2_source.blend"), compress=True)

    bpy.context.view_layer.update()
    mark_hubs()
    sets = {name: [] for name in SETS}
    for o in meshes():
        sets[set_of(o)].append(o)
    sets = merge(sets, root)
    unwrap(sets)
    folder = here / "textures"
    folder.mkdir(exist_ok=True)
    images = bake(sets, folder)
    baked_materials(sets, images)

    bpy.context.view_layer.update()
    final = meshes()
    for o in final:
        o.data.calc_loop_triangles()
    low, high = Vector((1e9,) * 3), Vector((-1e9,) * 3)
    for o in final:
        for corner in o.bound_box:
            p = o.matrix_world @ Vector(corner)
            low, high = Vector(map(min, low, p)), Vector(map(max, high, p))
    manifest = {
        "assetId": ns["ASSET_ID"],
        "displayName": "Finishing stand F4",
        "zoneId": "HSM-FM-01",
        "version": ns["VERSION"],
        "date": date.today().isoformat(),
        "filePath": "03_Blender_Assets/HSM-FM-F4_M3A2/HSM-FM-F4_M3A2.blend",
        "editableSource": "03_Blender_Assets/HSM-FM-F4_M3A2/HSM-FM-F4_M3A2_source.blend",
        "source": "build_f4.py and finish_f4.py, original procedural geometry and textures",
        "units": "metres (website scene units); conceptual, not plant dimensions",
        "axes": "website (x along line, y up, z front) = Blender (x, -z, y)",
        "boundsWebsite": {"x": [round(low.x, 3), round(high.x, 3)], "y": [round(low.z, 3), round(high.z, 3)], "z": [round(-high.y, 3), round(-low.y, 3)]},
        "stripCentreline": {"y": ns["PASS_LINE"], "z": 0, "direction": "+x", "thickness": ns["STRIP_THICKNESS"]},
        "rollAxisHeights": {n: round(y, 4) for n, y, _ in ns["ROLLS"]},
        "rollRadii": {n: r for n, _, r in ns["ROLLS"]},
        "checks": results,
        "triangles": sum(len(o.data.loop_triangles) for o in final),
        "meshObjects": len(final),
        "materials": sorted({s.material.name for o in final for s in o.material_slots}),
        "textureSizes": {name: SETS[name] for name in SETS},
        "textureMaps": "F4_<set>_color.jpg (sRGB), _orm.jpg (occlusion, roughness, metallic), _normal.jpg (tangent, +Y)",
        "textureBytes": sum(f.stat().st_size for f in folder.glob("*.jpg")),
        "movingNodeIds": [o.name for o in asset().objects if "rotates_about" in o],
        "inspectionNodeIds": ["F4_Chock_OS_Backup_Upper", "F4_Cover_OS_Backup_Upper_Disc", "F4_Sensor_Probe"],
        "cameraTargets": {"bearingFace": [0, round(ns["TOP_BEARING"], 4), 1.6]},
    }
    (here / "manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    print("STATS", json.dumps({k: manifest[k] for k in ("triangles", "meshObjects", "materials", "textureBytes", "boundsWebsite")}))

    views = previews(ns)
    scene.camera = views["three-quarter"][0]
    target = str(here / "HSM-FM-F4_M3A2.blend")
    bpy.ops.wm.save_as_mainfile(filepath=target, compress=True)
    for name in images:
        for image in images[name].values():
            image.filepath = "//textures/" + image.filepath_raw.replace("\\", "/").rsplit("/", 1)[-1]
    bpy.ops.wm.save_as_mainfile(filepath=target, compress=True)

    if ns["RENDER"]:
        scene.cycles.samples = 96
        for name, (cam, (width, height)) in views.items():
            scene.camera = cam
            scene.render.resolution_x, scene.render.resolution_y = width, height
            scene.render.filepath = str(here / "previews" / f"{name}.png")
            bpy.ops.render.render(write_still=True)
            print("RENDERED", name)
