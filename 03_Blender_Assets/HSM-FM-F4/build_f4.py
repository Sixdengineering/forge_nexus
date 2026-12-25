"""Build the HSM-FM-F4 four-high finishing stand, then render previews.

Original, representative geometry made entirely by this script. Not an engineering model.

Run (from anywhere):
  blender --background --factory-startup --python build_f4.py
  blender --background --factory-startup --python build_f4.py -- --no-render

All dimensions below are written in WEBSITE coordinates (metres): x along the line, y up,
z across the line with +z the front. They match app/src/mill (Equipment.tsx, rollMarks.ts).
Blender is z-up, so web (x, y, z) is Blender (x, -z, y); a glTF export maps it back.
"""

import json
import math
import sys
from datetime import date
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector

HERE = Path(__file__).resolve().parent
RENDER = "--no-render" not in sys.argv
ASSET_ID = "HSM-FM-F4"
VERSION = "M3A.1"

PASS_LINE = 1.25
# roll: name, axis height, barrel radius (bottom to top), as rollMarks.ts
ROLLS = [
    ("Backup_Lower", PASS_LINE - 0.82, 0.46),
    ("Work_Lower", PASS_LINE - 0.19, 0.19),
    ("Work_Upper", PASS_LINE + 0.29, 0.25),
    ("Backup_Upper", PASS_LINE + 1.02, 0.46),
]
# bearing chock per roll: half width, half height, corner chamfer, end cover radius
CHOCKS = {
    "Backup_Lower": (0.39, 0.335, 0.11, 0.27),
    "Work_Lower": (0.27, 0.148, 0.05, 0.112),
    "Work_Upper": (0.31, 0.215, 0.07, 0.15),
    "Backup_Upper": (0.39, 0.395, 0.12, 0.30),
}
SIDES = (("OS", 1), ("DS", -1))  # operator side is the front (+z), drive side the back


def B(x, y, z):
    """Website point to Blender point."""
    return Vector((x, -z, y))


# ---------------------------------------------------------------- scene and materials
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = "METRIC"

asset_collection = bpy.data.collections.new("F4_Asset")
preview_collection = bpy.data.collections.new("Preview_Only")
scene.collection.children.link(asset_collection)
scene.collection.children.link(preview_collection)


def material(name, color, metallic=0.0, roughness=0.5, emission=None, strength=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    node = m.node_tree.nodes["Principled BSDF"]
    node.inputs["Base Color"].default_value = (*color, 1)
    node.inputs["Metallic"].default_value = metallic
    node.inputs["Roughness"].default_value = roughness
    if emission:
        node.inputs["Emission Color"].default_value = (*emission, 1)
        node.inputs["Emission Strength"].default_value = strength
    m.diffuse_color = (*color, 1)
    return m


OLIVE = material("M_Paint_Olive", (0.140, 0.192, 0.058), 0.3, 0.42)
OLIVE_DARK = material("M_Paint_Olive_Dark", (0.085, 0.122, 0.040), 0.25, 0.52)
YELLOW = material("M_Paint_Yellow", (0.75, 0.42, 0.015), 0.1, 0.45)
ROLL = material("M_Steel_Roll", (0.36, 0.34, 0.32), 1.0, 0.28)
CHOCK = material("M_Steel_Chock", (0.27, 0.255, 0.23), 0.95, 0.36)
MACHINED = material("M_Steel_Machined", (0.42, 0.40, 0.36), 1.0, 0.28)
BOLT = material("M_Steel_Bolt", (0.45, 0.43, 0.39), 1.0, 0.30)
CHROME = material("M_Chrome_Rod", (0.72, 0.73, 0.75), 1.0, 0.12)
DARK = material("M_Steel_Dark", (0.040, 0.042, 0.046), 0.7, 0.5)
RUBBER = material("M_Hose_Rubber", (0.008, 0.008, 0.009), 0.0, 0.55)
BRAID = material("M_Cable_Braid", (0.14, 0.14, 0.14), 0.9, 0.48)
LABEL = material("M_Label_White", (0.72, 0.72, 0.68), 0.0, 0.5)


# ---------------------------------------------------------------- geometry helpers
_meshes = {}


def finish_mesh(bm, name, mat, smooth_angle=35):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(mat)
    for polygon in mesh.polygons:
        polygon.use_smooth = True
    mesh.set_sharp_from_angle(angle=math.radians(smooth_angle))
    return mesh


def bevel_all(bm, offset, segments=1):
    if offset > 0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=offset, segments=segments, profile=0.5, affect="EDGES", clamp_overlap=True)


def cached(key, make):
    """Identical parts share one mesh, so they stay instanced in Blender and in a later export."""
    if key not in _meshes:
        _meshes[key] = make()
    return _meshes[key]


def box_mesh(sx, sy, sz, mat, bevel=0.012, segments=1):
    def make():
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1)
        bmesh.ops.scale(bm, vec=(sx, sz, sy), verts=bm.verts)
        bevel_all(bm, min(bevel, min(sx, sy, sz) * 0.45), segments)
        return finish_mesh(bm, f"ME_Box_{sx:.3f}x{sy:.3f}x{sz:.3f}_{mat.name[2:]}", mat)

    return cached(("box", round(sx, 4), round(sy, 4), round(sz, 4), mat.name, bevel, segments), make)


AXES = {"x": Matrix.Rotation(math.pi / 2, 4, "Y"), "y": Matrix.Identity(4), "z": Matrix.Rotation(math.pi / 2, 4, "X")}


def add_cylinder(bm, radius, length, segments, axis="y", centre=(0, 0, 0), bevel=0.0, radius2=None, bevel_segments=1):
    """Append a capped cylinder to bm. `axis` and `centre` are website axes and point."""
    part = bmesh.new()
    bmesh.ops.create_cone(part, cap_ends=True, segments=segments, radius1=radius, radius2=radius if radius2 is None else radius2, depth=length)
    if bevel > 0:
        rims = [e for e in part.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > 0.6]
        bmesh.ops.bevel(part, geom=rims, offset=bevel, segments=bevel_segments, profile=0.5, affect="EDGES", clamp_overlap=True)
    bmesh.ops.transform(part, matrix=Matrix.Translation(B(*centre)) @ AXES[axis], verts=part.verts)
    temp = bpy.data.meshes.new("temp")
    part.to_mesh(temp)
    part.free()
    bm.from_mesh(temp)
    bpy.data.meshes.remove(temp)


def cyl_mesh(radius, length, mat, axis="y", segments=32, bevel=0.008, bevel_segments=1):
    def make():
        bm = bmesh.new()
        add_cylinder(bm, radius, length, segments, axis, bevel=min(bevel, radius * 0.4, length * 0.4), bevel_segments=bevel_segments)
        return finish_mesh(bm, f"ME_Cyl_{radius:.3f}x{length:.3f}_{axis}_{mat.name[2:]}", mat)

    return cached(("cyl", round(radius, 4), round(length, 4), mat.name, axis, segments, bevel), make)


def prism_mesh(name, outline, depth, mat, plane="xy", bevel=0.014, segments=1):
    """Extrude a website-plane outline: 'xy' along z, or 'zy' (points are (z, y)) along x."""

    def point(u, v, w):
        return B(u, v, w) if plane == "xy" else B(w, v, u)

    bm = bmesh.new()
    front = [bm.verts.new(point(u, v, depth / 2)) for u, v in outline]
    back = [bm.verts.new(point(u, v, -depth / 2)) for u, v in outline]
    bm.faces.new(front)
    bm.faces.new(list(reversed(back)))
    for i in range(len(outline)):
        j = (i + 1) % len(outline)
        bm.faces.new((front[i], back[i], back[j], front[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bevel_all(bm, bevel, segments)
    return finish_mesh(bm, name, mat)


def torus_mesh(name, radius, tube, mat, segments=48, sides=8):
    """Ring facing website +z."""

    def make():
        bm = bmesh.new()
        rings = []
        for i in range(segments):
            a = 2 * math.pi * i / segments
            rings.append([])
            for k in range(sides):
                t = 2 * math.pi * k / sides
                r = radius + tube * math.cos(t)
                rings[i].append(bm.verts.new(B(r * math.cos(a), r * math.sin(a), tube * math.sin(t))))
        for i in range(segments):
            for k in range(sides):
                a, b = rings[i], rings[(i + 1) % segments]
                bm.faces.new((a[k], b[k], b[(k + 1) % sides], a[(k + 1) % sides]))
        return finish_mesh(bm, name, mat, 60)

    return cached(("torus", round(radius, 4), round(tube, 4), mat.name), make)


def obj(name, mesh, at=(0, 0, 0), parent=None, rot=None, collection=None):
    o = bpy.data.objects.new(name, mesh)
    (collection or asset_collection).objects.link(o)
    o.location = B(*at)
    if rot:
        o.rotation_euler = rot
    if parent:  # groups sit at the stand origin, so the location stays the website position
        o.parent = parent
    return o


def empty(name, parent=None, at=(0, 0, 0)):
    o = bpy.data.objects.new(name, None)
    o.empty_display_size = 0.25
    asset_collection.objects.link(o)
    o.location = B(*at)
    if parent:
        o.parent = parent
    return o


# groups sit at the stand origin, so a child's location is its website position
root = empty(ASSET_ID)
root["asset_id"] = ASSET_ID
root["strip_centreline"] = "website y 1.25, z 0, running +x (Blender z 1.25, y 0)"
groups = {n: empty(f"F4_{n}", root) for n in ("Housing", "Foundation", "Rolls", "Chocks", "Hydraulics", "Hoses", "Instrumentation", "Platform", "Drive")}


def box(name, group, at, size, mat, bevel=0.012, segments=1):
    return obj(name, box_mesh(*size, mat, bevel, segments), at, groups[group])


def cyl(name, group, at, radius, length, mat, axis="y", segments=32, bevel=0.008):
    return obj(name, cyl_mesh(radius, length, mat, axis, segments, bevel), at, groups[group])


def hex_nut(radius, height, mat=None):
    return cyl_mesh(radius, height, mat or BOLT, "y", 6, height * 0.18)


def bolt(name, group, at, size, axis="z", washer=True):
    """Hex head on a washer; `at` is on the surface it clamps, `axis` points out of it (signed)."""
    sign = -1 if axis.startswith("-") else 1
    a = axis[-1]
    step = {"x": (1, 0, 0), "y": (0, 1, 0), "z": (0, 0, 1)}[a]

    def along(d):
        return tuple(at[i] + step[i] * d * sign for i in range(3))

    if washer:
        cyl(f"{name}_Washer", group, along(size * 0.14), size * 1.45, size * 0.28, BOLT, a, 20, size * 0.06)
    obj(f"{name}_Head", cyl_mesh(size, size * 0.9, BOLT, a, 6, size * 0.14), along(size * 0.72), groups[group])


# ---------------------------------------------------------------- housing
for side, s in SIDES:
    z = s * 1.28
    for hand, h in (("L", -1), ("R", 1)):
        box(f"F4_Frame_{side}_Column_{hand}", "Housing", (h * 0.57, 1.675, z), (0.34, 3.17, 0.34), OLIVE, 0.035, 2)
        box(f"F4_Frame_{side}_Flange_{hand}", "Housing", (h * 0.768, 1.9, z), (0.06, 2.3, 0.42), OLIVE, 0.016)
        box(f"F4_Frame_{side}_Liner_{hand}", "Housing", (h * 0.408, 1.68, z), (0.022, 3.0, 0.24), DARK, 0.004)
        box(f"F4_Frame_{side}_Rib_{hand}", "Housing", (h * 0.695, 1.66, z + s * 0.185), (0.055, 1.45, 0.035), OLIVE_DARK, 0.01)
        for k, (ly, w) in enumerate(((1.0, 0.44), (2.44, 0.46), (3.2, 0.48))):
            box(f"F4_Frame_{side}_Ledge_{hand}{k + 1}", "Housing", (h * (0.40 + w / 2), ly, z + s * 0.02), (w, 0.085, 0.42), OLIVE, 0.014)
            for j, lx in enumerate((0.47, 0.80)):
                bolt(f"F4_LedgeBolt_{side}_{hand}{k + 1}{j + 1}", "Housing", (h * lx, ly, z + s * 0.23), 0.022, "z" if s > 0 else "-z")
    crown = [(-0.74, 3.26), (0.74, 3.26), (0.74, 3.42), (0.53, 3.76), (-0.53, 3.76), (-0.74, 3.42)]
    obj(f"F4_Frame_{side}_Crown", prism_mesh(f"ME_Crown_{side}", [(u, v - 3.51) for u, v in crown], 0.36, OLIVE, bevel=0.028, segments=2), (0, 3.51, z), groups["Housing"])
    box(f"F4_Frame_{side}_CrownCap", "Housing", (0, 3.79, z), (1.08, 0.06, 0.40), OLIVE_DARK, 0.014)
    box(f"F4_Frame_{side}_CrownBand", "Housing", (0, 3.285, z + s * 0.195), (1.42, 0.05, 0.03), YELLOW, 0.006)
    for k, bx in enumerate((-0.6, -0.2, 0.2, 0.6)):
        bolt(f"F4_CrownBolt_{side}_{k + 1}", "Housing", (bx, 3.37, z + s * 0.18), 0.03, "z" if s > 0 else "-z")

box("F4_Beam_Top", "Housing", (0, 3.56, 0), (0.75, 0.32, 2.24), OLIVE_DARK, 0.03, 2)
for k, (tx, ty) in enumerate(((-0.63, 0.3), (0.63, 0.3), (-0.63, 3.02), (0.63, 3.02))):
    cyl(f"F4_TieRod_{k + 1}", "Housing", (tx, ty, 0), 0.055, 2.22, DARK, "z", 20)

# ---------------------------------------------------------------- foundation
for side, s in SIDES:
    for hand, h in (("L", -1), ("R", 1)):
        box(f"F4_Base_{side}_Plate_{hand}", "Foundation", (h * 0.675, 0.09, s * 1.35), (0.55, 0.18, 0.80), DARK, 0.022, 2)
        front = [(0.0, 0.0), (0.27, 0.0), (0.27, 0.07), (0.05, 0.66), (0.0, 0.66)]
        obj(f"F4_Gusset_{side}_Front_{hand}", prism_mesh(f"ME_GussetF_{side}{hand}", [(s * u, v) for u, v in front], 0.085, OLIVE, "zy", 0.012), (h * 0.60, 0.18, s * 1.45), groups["Foundation"])
        lateral = [(0.0, 0.0), (0.21, 0.0), (0.21, 0.07), (0.04, 0.74), (0.0, 0.74)]
        obj(f"F4_Gusset_{side}_Side_{hand}", prism_mesh(f"ME_GussetS_{side}{hand}", [(h * u, v) for u, v in lateral], 0.09, OLIVE, "xy", 0.012), (h * 0.74, 0.18, s * 1.28), groups["Foundation"])
        for k, (ax, az) in enumerate(((0.47, 1.68), (0.84, 1.68), (0.86, 1.06), (0.47, 1.06))):
            bolt(f"F4_Anchor_{side}_{hand}{k + 1}", "Foundation", (h * ax, 0.18, s * az), 0.042, "y")
            cyl(f"F4_Anchor_{side}_{hand}{k + 1}_Stud", "Foundation", (h * ax, 0.265, s * az), 0.018, 0.06, BOLT, "y", 12, 0.003)
    box(f"F4_Base_{side}_Floor", "Foundation", (0, 0.03, s * 1.35), (0.80, 0.06, 0.80), DARK, 0.008)
for hand, h in (("L", -1), ("R", 1)):
    box(f"F4_Base_Sill_{hand}", "Foundation", (h * 0.82, 0.07, 0), (0.22, 0.14, 1.92), DARK, 0.018)

# ---------------------------------------------------------------- rolls (rotating, pivot on the axis)
roll_objects = {}
for name, y, radius in ROLLS:
    bm = bmesh.new()
    segments = 64 if radius > 0.3 else 40
    add_cylinder(bm, radius, 2.04, segments, "z", bevel=0.022, bevel_segments=2)
    for end in (-1, 1):
        add_cylinder(bm, radius * 0.70, 0.06, segments, "z", (0, 0, end * 1.045), 0.01)
        add_cylinder(bm, radius * 0.42, 0.40, 32, "z", (0, 0, end * 1.22), 0.008)
    roll = obj(f"F4_Roll_{name}", finish_mesh(bm, f"ME_Roll_{name}", ROLL), (0, y, 0), groups["Rolls"])
    roll["rotates_about"] = "local Y (website Z), through the object origin"
    roll["barrel_radius"] = radius
    roll_objects[name] = roll

# ---------------------------------------------------------------- bearing chocks and end covers
for name, y, _ in ROLLS:
    half_w, half_h, chamfer, cover = CHOCKS[name]
    w, h, c = half_w, half_h, chamfer
    octagon = [(-w + c, -h), (w - c, -h), (w, -h + c), (w, h - c), (w - c, h), (-w + c, h), (-w, h - c), (-w, -h + c)]
    body = prism_mesh(f"ME_Chock_{name}", octagon, 0.29, CHOCK, bevel=0.02, segments=2)
    step = 0.045
    inner = [(u * (w - step) / w, v * (h - step) / h) for u, v in octagon]
    face = prism_mesh(f"ME_ChockFace_{name}", inner, 0.035, CHOCK, bevel=0.009)
    for side, s in SIDES:
        axis = "z" if s > 0 else "-z"
        tag = f"{side}_{name}"
        obj(f"F4_Chock_{tag}", body, (0, y, s * 1.355), groups["Chocks"])
        obj(f"F4_Chock_{tag}_Face", face, (0, y, s * 1.505), groups["Chocks"])
        cyl(f"F4_Cover_{tag}_Flange", "Chocks", (0, y, s * 1.543), cover, 0.045, MACHINED, "z", 64, 0.008)
        cyl(f"F4_Cover_{tag}_Disc", "Chocks", (0, y, s * 1.578), cover * 0.90, 0.04, MACHINED, "z", 64, 0.012)
        obj(f"F4_Cover_{tag}_Groove", torus_mesh(f"ME_Groove_{name}", cover * 0.56, 0.0035, CHOCK), (0, y, s * 1.598), groups["Chocks"])
        size = max(0.014, cover * 0.095)
        for k in range(6):
            a = math.radians(60 * k)
            bolt(f"F4_CoverBolt_{tag}_{k + 1:02d}", "Chocks", (cover * 0.73 * math.cos(a), y + cover * 0.73 * math.sin(a), s * 1.598), size, axis)
        if h > 0.3:
            for k, (cx, cy) in enumerate(((-1, -1), (1, -1), (1, 1), (-1, 1))):
                bolt(f"F4_ChockBolt_{tag}_{k + 1}", "Chocks", (cx * (w - 0.075), y + cy * (h - 0.075), s * 1.523), 0.024, axis)
        for hand, k in (("L", -1), ("R", 1)):
            box(f"F4_Keeper_{tag}_{hand}", "Chocks", (k * 0.385, y, s * 1.50), (0.035, h * 0.9, 0.05), DARK, 0.006)

# ---------------------------------------------------------------- hydraulics
for tag, z in (("OS", 0.65), ("DS", -0.65)):
    g = "Hydraulics"
    cyl(f"F4_ScrewDown_{tag}_Flange", g, (0, 3.755, z), 0.25, 0.07, DARK, "y", 40)
    cyl(f"F4_ScrewDown_{tag}_Barrel", g, (0, 3.99, z), 0.19, 0.41, MACHINED, "y", 40, 0.012)
    cyl(f"F4_ScrewDown_{tag}_Band", g, (0, 4.04, z), 0.205, 0.055, DARK, "y", 40)
    cyl(f"F4_ScrewDown_{tag}_Head", g, (0, 4.235, z), 0.215, 0.08, DARK, "y", 40, 0.015)
    cyl(f"F4_ScrewDown_{tag}_Gauge", g, (0, 4.33, z), 0.06, 0.11, CHROME, "y", 24)
    for k in range(8):
        a = math.radians(45 * k + 22.5)
        bolt(f"F4_ScrewDownBolt_{tag}_{k + 1}", g, (0.162 * math.cos(a), 4.275, z + 0.162 * math.sin(a)), 0.02, "y")
for side, s in SIDES:
    g = "Hydraulics"
    cyl(f"F4_PushRod_{side}", g, (0, 3.0, s * 1.28), 0.075, 0.52, CHROME, "y", 32)
    cyl(f"F4_PushRod_{side}_Gland", g, (0, 3.22, s * 1.28), 0.12, 0.085, DARK, "y", 32)
    cyl(f"F4_PushRod_{side}_Pad", g, (0, 2.70, s * 1.28), 0.13, 0.065, DARK, "y", 32)
    for hand, h in (("L", -1), ("R", 1)):
        x, z = h * 0.57, s * 1.58
        box(f"F4_BalanceCyl_{side}_{hand}_Bracket", g, (x, 2.52, s * 1.55), (0.24, 0.09, 0.22), OLIVE, 0.016)
        cyl(f"F4_BalanceCyl_{side}_{hand}_Seat", g, (x, 2.59, z), 0.078, 0.055, DARK, "y", 24)
        cyl(f"F4_BalanceCyl_{side}_{hand}_Rod", g, (x, 2.79, z), 0.044, 0.38, CHROME, "y", 28, 0.004)
        cyl(f"F4_BalanceCyl_{side}_{hand}_Gland", g, (x, 2.985, z), 0.095, 0.06, DARK, "y", 28)
        cyl(f"F4_BalanceCyl_{side}_{hand}_Barrel", g, (x, 3.14, z), 0.078, 0.27, MACHINED, "y", 28)
        cyl(f"F4_BalanceCyl_{side}_{hand}_Cap", g, (x, 3.30, z), 0.095, 0.055, DARK, "y", 28)
        box(f"F4_BalanceCyl_{side}_{hand}_Saddle", g, (x, 3.14, s * 1.48), (0.14, 0.12, 0.07), DARK, 0.008)
        obj(f"F4_BalanceCyl_{side}_{hand}_Port", hex_nut(0.035, 0.06), (x, 3.355, z), groups[g])


# ---------------------------------------------------------------- hoses, clamps, fittings
def tube(name, group, points, radius, mat):
    """A smooth hose through website points."""
    curve = bpy.data.curves.new(name, "CURVE")
    curve.dimensions = "3D"
    curve.resolution_u = 7
    curve.bevel_depth = radius
    curve.bevel_resolution = 3
    curve.use_fill_caps = True
    spline = curve.splines.new("BEZIER")
    spline.bezier_points.add(len(points) - 1)
    for p, co in zip(spline.bezier_points, points):
        p.co = B(*co)
        p.handle_left_type = p.handle_right_type = "AUTO"
    temp = bpy.data.objects.new(f"{name}_curve", curve)
    scene.collection.objects.link(temp)
    mesh = bpy.data.meshes.new_from_object(temp.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(temp)
    bpy.data.curves.remove(curve)
    mesh.name = f"ME_{name}"
    mesh.materials.clear()
    mesh.materials.append(mat)
    for polygon in mesh.polygons:
        polygon.use_smooth = True
    mesh.set_sharp_from_angle(angle=math.radians(50))
    return obj(name, mesh, (0, 0, 0), groups[group])


def fitting(name, group, at, radius=0.036):
    obj(f"{name}_Nut", hex_nut(radius, 0.06), at, groups[group])
    cyl(f"{name}_Collar", group, (at[0], at[1] + 0.05, at[2]), radius * 0.78, 0.045, MACHINED, "y", 20, 0.004)


DECK_Y = 3.885  # maintenance deck height
# four hoses up the outer face of the front left column
for i, (x, z) in enumerate(((-0.845, 1.42), (-0.895, 1.42), (-0.845, 1.33), (-0.895, 1.33))):
    start = [(x, 0.22, z), (x, 0.7, z), (x, 1.35, z), (x - 0.02, 1.62, z + 0.035), (x, 1.9, z), (x, 2.45, z), (x, 2.9, z)]
    if i < 2:  # to the two ports of the left balance cylinder
        end = [(x + 0.01, 3.33, z + 0.05), (-0.74 + i * 0.03, 3.5, 1.57), (-0.60 + i * 0.02, 3.46, 1.59), (-0.57 + i * 0.02, 3.37, 1.58)]
    else:  # up over the platform to the screw-down cylinder
        k = i - 2
        end = [(x, 3.5, z - 0.02), (-0.86 + k * 0.04, 4.02, 1.16 - k * 0.08), (-0.62 + k * 0.03, 4.22, 0.82 - k * 0.07), (-0.36, 4.19, 0.68 - k * 0.07), (-0.19, 4.17, 0.66 - k * 0.07)]
    tube(f"F4_Hose_OS_{i + 1}", "Hoses", start + end, 0.021, RUBBER)
    fitting(f"F4_Fitting_OS_{i + 1}", "Hoses", (x, 0.205, z))
# two more on the right
for i, z in enumerate((1.42, 1.33)):
    x = 0.85
    tube(f"F4_Hose_OS_R{i + 1}", "Hoses", [(x, 0.22, z), (x, 0.9, z), (x, 1.7, z), (x + 0.025, 2.1, z), (x, 2.55, z), (x, 3.05, z), (x - 0.02, 3.42, z + 0.07), (0.74, 3.52, 1.57), (0.61 - i * 0.02, 3.46, 1.59), (0.57 - i * 0.02, 3.37, 1.58)], 0.021, RUBBER)
    fitting(f"F4_Fitting_OS_R{i + 1}", "Hoses", (x, 0.205, z))

for k, z in enumerate((1.235, 1.155)):
    cyl(f"F4_Deck_Grommet_{k + 1}", "Hoses", (-0.862 + k * 0.01, DECK_Y, z), 0.036, 0.062, DARK, "y", 16, 0.004)

for k, y in enumerate((0.55, 1.18, 2.12, 2.72)):
    box(f"F4_Clamp_L{k + 1}", "Hoses", (-0.868, y, 1.372), (0.125, 0.06, 0.175), MACHINED, 0.008)
    box(f"F4_Clamp_L{k + 1}_Stay", "Hoses", (-0.79, y, 1.33), (0.05, 0.04, 0.06), DARK, 0.006)
    for j, z in enumerate((1.33, 1.42)):
        bolt(f"F4_ClampBolt_L{k + 1}{j + 1}", "Hoses", (-0.931, y, z), 0.014, "-x", washer=False)
for k, y in enumerate((0.75, 1.55, 2.75)):
    box(f"F4_Clamp_R{k + 1}", "Hoses", (0.85, y, 1.375), (0.08, 0.055, 0.17), MACHINED, 0.008)
    box(f"F4_Clamp_R{k + 1}_Stay", "Hoses", (0.795, y, 1.33), (0.04, 0.04, 0.06), DARK, 0.006)

# ---------------------------------------------------------------- bearing sensor and cable (upper backup, front)
g = "Instrumentation"
cyl("F4_Sensor_Probe", g, (-0.425, 2.17, 1.47), 0.028, 0.085, MACHINED, "x", 20)
obj("F4_Sensor_Probe_Nut", cyl_mesh(0.04, 0.035, BOLT, "x", 6, 0.005), (-0.455, 2.17, 1.47), groups[g])
cyl("F4_Sensor_Elbow", g, (-0.505, 2.17, 1.47), 0.026, 0.07, BOLT, "x", 20)
cyl("F4_Sensor_Elbow_Up", g, (-0.53, 2.205, 1.47), 0.026, 0.08, BOLT, "y", 20)
obj("F4_Sensor_Cable_Gland", hex_nut(0.034, 0.04), (-0.53, 2.255, 1.47), groups[g])
tube("F4_Sensor_Cable", g, [(-0.53, 2.27, 1.47), (-0.55, 2.36, 1.50), (-0.63, 2.39, 1.53), (-0.72, 2.36, 1.53), (-0.79, 2.46, 1.50), (-0.805, 2.80, 1.46), (-0.805, 3.30, 1.45), (-0.80, 3.78, 1.42)], 0.012, BRAID)

# ---------------------------------------------------------------- maintenance platform and guardrails
g = "Platform"
DECK = DECK_Y
for side, s in SIDES:
    box(f"F4_Deck_{side}", g, (0, DECK, s * 1.335), (1.86, 0.045, 0.53), DARK, 0.008)
    box(f"F4_ToeBoard_{side}", g, (0, 3.945, s * 1.59), (1.86, 0.085, 0.022), YELLOW, 0.005)
for hand, h in (("L", -1), ("R", 1)):
    box(f"F4_Deck_{hand}", g, (h * 0.715, DECK, 0), (0.43, 0.045, 2.14), DARK, 0.008)
    box(f"F4_ToeBoard_{hand}", g, (h * 0.93, 3.945, 0), (0.022, 0.085, 3.18), YELLOW, 0.005)
    for side, s in SIDES:
        bracket = [(0.0, 0.0), (0.0, -0.34), (0.035, -0.34), (0.17, -0.035), (0.17, 0.0)]
        obj(f"F4_DeckBracket_{side}_{hand}", prism_mesh(f"ME_Bracket_{side}{hand}", [(h * u, v) for u, v in bracket], 0.07, OLIVE_DARK, "xy", 0.008), (h * 0.74, 3.862, s * 1.28), groups[g])
        box(f"F4_DeckStool_{side}_{hand}", g, (h * 0.46, 3.84, s * 1.28), (0.09, 0.05, 0.3), OLIVE_DARK, 0.008)

post = box_mesh(0.04, 0.555, 0.04, YELLOW, 0.008)
spots = [(x, z) for x in (-0.91, -0.455, 0.0, 0.455, 0.91) for z in (-1.57, 1.57)]
spots += [(x, z) for x in (-0.91, 0.91) for z in (-0.785, 0.0, 0.785)]
for k, (x, z) in enumerate(spots):
    obj(f"F4_RailPost_{k + 1:02d}", post, (x, 4.185, z), groups[g])
for level, y in (("Top", 4.46), ("Mid", 4.19)):
    for side, s in SIDES:
        box(f"F4_Rail_{level}_{side}", g, (0, y, s * 1.57), (1.86, 0.036, 0.036), YELLOW, 0.014, 2)
    for hand, h in (("L", -1), ("R", 1)):
        box(f"F4_Rail_{level}_{hand}", g, (h * 0.91, y, 0), (0.036, 0.036, 3.14), YELLOW, 0.014, 2)
# access ladder on the drive side
for hand, x in (("L", -0.82), ("R", -0.54)):
    box(f"F4_Ladder_Stile_{hand}", g, (x, 2.22, -1.66), (0.035, 4.42, 0.035), YELLOW, 0.008)
rung = cyl_mesh(0.014, 0.28, YELLOW, "x", 10, 0.002)
for k in range(13):
    obj(f"F4_Ladder_Rung_{k + 1:02d}", rung, (-0.68, 0.3 + k * 0.29, -1.66), groups[g])

# ---------------------------------------------------------------- drive side: spindles, pinion stand, motor
for name in ("Work_Lower", "Work_Upper"):
    y = dict((n, v) for n, v, _ in ROLLS)[name]
    bm = bmesh.new()
    add_cylinder(bm, 0.085, 1.12, 32, "z", (0, 0, -2.02), 0.008)
    for z in (-1.56, -2.50):
        add_cylinder(bm, 0.15, 0.15, 32, "z", (0, 0, z), 0.014)
        add_cylinder(bm, 0.035, 0.34, 16, "x", (0, 0, z), 0.004)
    add_cylinder(bm, 0.022, 0.5, 8, "z", (0, 0.092, -2.02))
    spindle = obj(f"F4_Spindle_{name}", finish_mesh(bm, f"ME_Spindle_{name}", MACHINED), (0, 0, 0), None)
    spindle.parent = roll_objects[name]  # shares the roll's axis and turns with it
    spindle["rotates_about"] = "local Y (website Z); child of its work roll"

g = "Drive"
box("F4_Pinion_Housing", g, (0, 0.98, -2.87), (0.95, 1.52, 0.60), OLIVE_DARK, 0.06, 2)
box("F4_Pinion_Base", g, (0, 0.11, -2.87), (1.14, 0.22, 0.74), DARK, 0.022)
box("F4_Pinion_Split", g, (0, 1.30, -2.87), (0.99, 0.05, 0.64), DARK, 0.01)
for k, y in enumerate((PASS_LINE - 0.19, PASS_LINE + 0.29)):
    cyl(f"F4_Pinion_Seal_{k + 1}", g, (0, y, -2.555), 0.19, 0.05, DARK, "z", 40)
for k, (x, y) in enumerate(((-0.38, 0.4), (0.38, 0.4), (-0.38, 1.6), (0.38, 1.6), (-0.38, 1.3), (0.38, 1.3))):
    bolt(f"F4_Pinion_Bolt_{k + 1}", g, (x, y, -2.57), 0.033, "-z")
cyl("F4_Motor_Body", g, (0, 1.05, -3.46), 0.46, 0.56, DARK, "z", 48, 0.03)
fin = cyl_mesh(0.50, 0.028, DARK, "z", 48, 0.006)
for k in range(6):
    obj(f"F4_Motor_Fin_{k + 1}", fin, (0, 1.05, -3.27 - k * 0.075), groups[g])
cyl("F4_Motor_EndCap", g, (0, 1.05, -3.77), 0.22, 0.07, MACHINED, "z", 40, 0.02)
box("F4_Motor_Base", g, (0, 0.30, -3.46), (0.72, 0.60, 0.50), DARK, 0.025)

# ---------------------------------------------------------------- stand number
text = bpy.data.curves.new("F4_Label_Text", "FONT")
text.body = "F4"
text.size = 0.19
text.align_x = text.align_y = "CENTER"
text.extrude = 0.004
text.resolution_u = 3
holder = bpy.data.objects.new("label_temp", text)
scene.collection.objects.link(holder)
label_mesh = bpy.data.meshes.new_from_object(holder.evaluated_get(bpy.context.evaluated_depsgraph_get()))
bpy.data.objects.remove(holder)
bpy.data.curves.remove(text)
label_mesh.name = "ME_Label_F4"
label_mesh.materials.clear()
label_mesh.materials.append(LABEL)
label = obj("F4_Label", label_mesh, (-0.42, 3.53, 1.468), groups["Housing"])
label.rotation_euler = (math.pi / 2, 0, 0)

# ---------------------------------------------------------------- statistics and manifest
bpy.context.view_layer.update()
depsgraph = bpy.context.evaluated_depsgraph_get()
mesh_objects = [o for o in asset_collection.objects if o.type == "MESH"]
unique = {o.data.name: o.data for o in mesh_objects}
for mesh in unique.values():
    mesh.calc_loop_triangles()
triangles = sum(len(o.data.loop_triangles) for o in mesh_objects)
low = Vector((1e9,) * 3)
high = Vector((-1e9,) * 3)
for o in mesh_objects:
    for corner in o.bound_box:
        p = o.matrix_world @ Vector(corner)
        low = Vector(map(min, low, p))
        high = Vector(map(max, high, p))


def web(low, high):
    return {"x": [round(low.x, 3), round(high.x, 3)], "y": [round(low.z, 3), round(high.z, 3)], "z": [round(-high.y, 3), round(-low.y, 3)]}


manifest = {
    "assetId": ASSET_ID,
    "displayName": "Finishing stand F4",
    "zoneId": "HSM-FM-01",
    "version": VERSION,
    "date": date.today().isoformat(),
    "filePath": "03_Blender_Assets/HSM-FM-F4/HSM-FM-F4.blend",
    "source": "build_f4.py, original procedural geometry; visual references supplied by the owner",
    "units": "metres (website scene units); conceptual, not plant dimensions",
    "axes": "website (x along line, y up, z front) = Blender (x, -z, y)",
    "boundsWebsite": web(low, high),
    "stripCentreline": {"y": PASS_LINE, "z": 0, "direction": "+x"},
    "triangles": triangles,
    "trianglesUniqueMeshes": sum(len(m.loop_triangles) for m in unique.values()),
    "meshObjects": len(mesh_objects),
    "uniqueMeshes": len(unique),
    "materials": sorted({s.material.name for o in mesh_objects for s in o.material_slots}),
    "textureSizes": [],
    "movingNodeIds": [o.name for o in asset_collection.objects if "rotates_about" in o],
    "inspectionNodeIds": ["F4_Chock_OS_Backup_Upper", "F4_Cover_OS_Backup_Upper_Disc", "F4_Sensor_Probe"],
    "cameraTargets": {"bearingFace": [0, PASS_LINE + 1.02, 1.6]},
    "rollRadii": {n: r for n, _, r in ROLLS},
}
(HERE / "manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
print("STATS", json.dumps({k: manifest[k] for k in ("triangles", "trianglesUniqueMeshes", "meshObjects", "uniqueMeshes", "boundsWebsite")}))


# ---------------------------------------------------------------- preview set (not part of the asset)
def preview_object(name, data):
    o = bpy.data.objects.new(name, data)
    preview_collection.objects.link(o)
    return o


hot = material("M_Preview_Strip", (0.5, 0.05, 0.0), 0.0, 0.5, emission=(1.0, 0.085, 0.0), strength=1.15)
strip = preview_object("Preview_Strip", box_mesh(9.0, 0.07, 1.5, hot, 0.008))
strip.location = B(0, PASS_LINE, 0)
ground = material("M_Preview_Floor", (0.018, 0.019, 0.022), 0.35, 0.38)
floor = preview_object("Preview_Floor", box_mesh(40, 0.1, 40, ground, 0.0))
floor.location = B(0, -0.06, 0)
backdrop = material("M_Preview_Wall", (0.010, 0.014, 0.022), 0.1, 0.85)
wall = preview_object("Preview_Wall", box_mesh(40, 20, 0.2, backdrop, 0.0))
wall.location = B(0, 9, -7)

world = bpy.data.worlds.new("Preview_World")
scene.world = world
world.use_nodes = True
background = world.node_tree.nodes["Background"]
background.inputs["Color"].default_value = (0.09, 0.11, 0.15, 1)
background.inputs["Strength"].default_value = 0.85


def look(o, position, target):
    o.location = B(*position)
    o.rotation_euler = (B(*target) - B(*position)).to_track_quat("-Z", "Y").to_euler()


def area(name, position, target, color, power, size):
    light = bpy.data.lights.new(name, "AREA")
    light.color, light.energy, light.size = color, power, size
    look(preview_object(name, light), position, target)


area("Preview_Key", (-4.5, 5.5, 5.5), (0, 2, 0), (1.0, 0.82, 0.62), 420, 2.6)
area("Preview_Fill", (5.0, 2.8, 4.0), (0, 2, 0), (0.55, 0.70, 1.0), 170, 3.5)
area("Preview_Rim", (3.0, 5.5, -4.0), (0, 2.5, 0), (0.65, 0.78, 1.0), 380, 2.0)
area("Preview_Back", (-5.0, 3.0, -3.0), (0, 1.5, 0), (1.0, 0.55, 0.25), 200, 2.0)
area("Preview_Front", (0.6, 2.4, 6.5), (0, 2.0, 1.5), (1.0, 0.90, 0.80), 130, 1.6)
area("Preview_Top", (0.0, 7.0, 2.0), (0, 2, 0.5), (1.0, 0.93, 0.85), 180, 3.0)


def camera(name, position, target, lens=None, ortho=None):
    data = bpy.data.cameras.new(name)
    if ortho:
        data.type, data.ortho_scale = "ORTHO", ortho
    else:
        data.lens = lens
    o = preview_object(name, data)
    look(o, position, target)
    return o


def orbit(target, azimuth, elevation, distance):
    a, e = math.radians(azimuth), math.radians(elevation)
    return (target[0] + distance * math.sin(a) * math.cos(e), target[1] + distance * math.sin(e), target[2] + distance * math.cos(a) * math.cos(e))


views = {
    "front": (camera("Cam_Front", (0, 2.28, 16), (0, 2.28, 0), ortho=4.85), (1000, 1400)),
    "three-quarter": (camera("Cam_ThreeQuarter", orbit((0, 2.12, 0.55), -37, 9, 11.0), (0, 2.12, 0.55), lens=62), (1400, 1400)),
    "bearing": (camera("Cam_Bearing", orbit((-0.10, 2.14, 1.55), -19, 4, 4.45), (-0.10, 2.14, 1.55), lens=68), (1600, 1100)),
}
scene.camera = views["three-quarter"][0]

scene.render.engine = "CYCLES"
scene.cycles.samples = 96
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

bpy.ops.wm.save_as_mainfile(filepath=str(HERE / "HSM-FM-F4.blend"), compress=True)

if RENDER:
    for name, (cam, (width, height)) in views.items():
        scene.camera = cam
        scene.render.resolution_x, scene.render.resolution_y = width, height
        scene.render.filepath = str(HERE / "previews" / f"{name}.png")
        bpy.ops.render.render(write_still=True)
        print("RENDERED", name)
