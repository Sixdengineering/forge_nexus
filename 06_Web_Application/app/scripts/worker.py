# Builds src/assets/worker.glb: one original steelworker in protective clothing, modelled from
# distance fields and rigged to the skeleton that src/plant/workers.ts moves. Two levels of
# detail. Nothing is imported: every shape is written out below.
#   blender -b --factory-startup -P scripts/worker.py -- <out.glb> [preview.png]
# Coordinates are the application's: metres, y up, the figure faces +z, arms at the sides.
import bpy, sys, math
import numpy as np
import openvdb
from mathutils import Vector
from mathutils.bvhtree import BVHTree

OUT, *REST = sys.argv[sys.argv.index('--') + 1:]
rng = np.random.default_rng(4711)

BONES = [
    ('hips', None, (0, .975, 0)), ('spine', 'hips', (0, 1.1, 0)), ('chest', 'spine', (0, 1.3, 0)), ('neck', 'chest', (0, 1.485, -.012)), ('head', 'neck', (0, 1.56, 0)),
    ('lArm', 'chest', (.2, 1.42, 0)), ('lFore', 'lArm', (.235, 1.13, 0)), ('lHand', 'lFore', (.255, .87, .01)),
    ('rArm', 'chest', (-.2, 1.42, 0)), ('rFore', 'rArm', (-.235, 1.13, 0)), ('rHand', 'rFore', (-.255, .87, .01)),
    ('lThigh', 'hips', (.1, .975, 0)), ('lShin', 'lThigh', (.1, .515, 0)), ('lFoot', 'lShin', (.1, .075, 0)), ('lToe', 'lFoot', (.1, .02, .1)),
    ('rThigh', 'hips', (-.1, .975, 0)), ('rShin', 'rThigh', (-.1, .515, 0)), ('rFoot', 'rShin', (-.1, .075, 0)), ('rToe', 'rFoot', (-.1, .02, .1)),
]
B = {name: i for i, (name, _, _) in enumerate(BONES)}
# painted by number at run time, so one mesh serves every outfit
CLOTH, VEST, REFLECT, SKIN, GLOVE, BOOT, HELMET, HAIR, BLACK, LENS, EAR, BADGE = range(12)

# ---- distance fields; p is (n, 3) ----
def smin(a, b, k):
    h = np.clip(.5 + .5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)
def smax(a, b, k): return -smin(-a, -b, k)
def cone(p, a, b, ra, rb):
    a, b = np.array(a, float), np.array(b, float)
    ba = b - a
    t = np.clip(((p - a) @ ba) / (ba @ ba), 0, 1)
    return np.linalg.norm(p - a - t[:, None] * ba, axis=1) - (ra + (rb - ra) * t)
def ell(p, c, r, turn=None):
    q = p - np.array(c, float)
    if turn is not None:
        ax, ang = turn
        c0, s0 = math.cos(ang), math.sin(ang)
        i, j = [(1, 2), (2, 0), (0, 1)][ax]
        q = q.copy()
        q[:, i], q[:, j] = c0 * q[:, i] + s0 * q[:, j], -s0 * q[:, i] + c0 * q[:, j]
    r = np.array(r, float)
    k0 = np.linalg.norm(q / r, axis=1)
    k1 = np.linalg.norm(q / (r * r), axis=1)
    return k0 * (k0 - 1) / np.maximum(k1, 1e-6)
def box(p, c, h, r=.01):
    q = np.abs(p - np.array(c, float)) - np.array(h, float) + r
    return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(axis=1), 0) - r

GRID = rng.random((32, 32, 32))
def noise(p, f, seed=0):
    q = p * f + seed * 7.31
    i = np.floor(q).astype(int)
    t = q - i
    t = t * t * (3 - 2 * t)
    out = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                w = (t[:, 0] if dx else 1 - t[:, 0]) * (t[:, 1] if dy else 1 - t[:, 1]) * (t[:, 2] if dz else 1 - t[:, 2])
                out = out + w * GRID[(i[:, 0] + dx) % 32, (i[:, 1] + dy) % 32, (i[:, 2] + dz) % 32]
    return out * 2 - 1
def bump(v, c, w): return np.exp(-((v - c) / w) ** 2)
def crease(p, way, f, warp, seed):
    """Long rounded folds across a direction, bent by noise: sharp in the valley, soft on top."""
    way = np.array(way, float)
    s = np.sin(p @ way * f + noise(p, 9, seed) * warp + noise(p, 21, seed + 3) * warp * .4)
    return 1 - np.abs(s) ** .7

# ---- the parts ----
def trunk(p):
    x, y, z = p.T
    d = ell(p, (0, .955, -.008), (.172, .135, .128))
    d = smin(d, ell(p, (0, 1.1, .004), (.152, .13, .116)), .06)
    d = smin(d, ell(p, (0, 1.27, .002), (.176, .17, .13)), .06)
    d = smin(d, ell(p, (0, 1.33, -.045), (.15, .12, .085)), .05)
    d = smin(d, cone(p, (-.165, 1.41, -.012), (.165, 1.41, -.012), .062, .062), .06)
    d = smin(d, cone(p, (0, 1.43, -.016), (0, 1.5, -.01), .082, .068), .04)
    for s in (-1, 1):
        d = smin(d, ell(p, (s * .072, .925, -.068), (.088, .095, .075)), .04)
    return d
def leg(p, s):
    d = cone(p, (s * .092, .92, -.002), (s * .1, .53, .008), .097, .075)
    d = smin(d, cone(p, (s * .1, .53, .006), (s * .101, .17, -.012), .072, .068), .03)
    d = smin(d, ell(p, (s * .1, .36, -.03), (.06, .12, .06)), .03)
    return smin(d, ell(p, (s * .1, .165, -.004), (.077, .05, .083)), .03)
def overalls(p):
    x, y, z = p.T
    d = trunk(p) - .004
    for s in (-1, 1): d = smin(d, leg(p, s), .035)
    side = np.sign(x)
    # knees: bagged in front, gathered behind; hems stacked on the boots; folds from the crotch
    knee = bump(y, .515, .1)
    f = .0085 * knee * crease(p, (0, 1, .35), 62, 2.2, 1) * (.5 + .5 * (z < .02))
    f += .0095 * bump(y, .2, .085) * crease(p, (.1, 1, .2), 74, 2.4, 2)
    f += .006 * bump(y, .35, .1) * crease(p, (.5, 1, 0), 40, 2.6, 3)
    f += .009 * bump(y, .87, .075) * bump(np.abs(x), .06, .09) * crease(p * np.stack([side, np.ones_like(x), np.ones_like(x)], 1), (1.1, .8, .2), 58, 1.8, 4)
    f += .006 * bump(y, .72, .12) * crease(p, (.6, .8, .3), 34, 2.6, 5)
    f += .007 * bump(y, 1.03, .07) * crease(p, (.15, 1, 0), 60, 2.2, 6)
    f += .003 * noise(p, 14, 8)
    # side seams and the crease down the front of each leg
    seam = bump(np.abs(np.abs(x) - .1), 0, .004) * bump(y, .5, .32) * .0022
    d = d - f + .006 + seam
    # thigh pocket
    for s in (-1, 1):
        pocket = box(p, (s * .186, .72, .006), (.022, .075, .062), .012)
        d = smin(d, np.maximum(pocket, d - .012), .006)
    d = smax(d, .118 - y, .008)
    return smax(d, y - 1.5, .01)
def vest(p):
    x, y, z = p.T
    base = trunk(p)
    f = .0055 * crease(p, (.35, 1, 0), 42, 2.8, 11) * bump(y, 1.13, .12) + .004 * crease(p, (1, .3, 0), 36, 2.4, 12) * bump(y, 1.33, .1) + .003 * noise(p, 12, 13)
    shell = base - .021 - f
    d = np.maximum(shell, -(base - .009))
    d = smax(d, 1.0 + .004 * noise(p, 16, 14) - y, .006)
    # armholes, open neck, and the front opening with its zip
    for s in (-1, 1): d = smax(d, -cone(p, (s * .17, 1.36, -.01), (s * .4, 1.36, -.01), .093, .12), .008)
    d = smax(d, -ell(p, (0, 1.52, .03), (.082, .1, .12)), .008)
    v = np.where(z > 0, np.abs(x) - .004 - np.clip(y - 1.32, 0, 1) * .34, 1.)
    return smax(d, -v, .003)
def bands(p):
    x, y, z = p.T
    base = trunk(p)
    f = .0055 * crease(p, (.35, 1, 0), 42, 2.8, 11) * bump(y, 1.13, .12) + .004 * crease(p, (1, .3, 0), 36, 2.4, 12) * bump(y, 1.33, .1) + .003 * noise(p, 12, 13)
    d = np.maximum(base - .0245 - f, -(base - .015 - f))
    hoop = np.minimum(np.abs(y - 1.075), np.abs(y - 1.185)) - .024
    brace = np.maximum(np.abs(np.abs(x) - .098) - .022, 1.2 - y)
    d = np.maximum(d, np.minimum(hoop, brace))
    for s in (-1, 1): d = np.maximum(d, -cone(p, (s * .17, 1.36, -.01), (s * .4, 1.36, -.01), .096, .123))
    return np.maximum(d, np.where(z > 0, .007 - np.abs(x), -1.))
def sleeve(p, s):
    x, y, z = p.T
    d = cone(p, (s * .186, 1.415, -.008), (s * .234, 1.135, -.004), .072, .056)
    d = smin(d, cone(p, (s * .234, 1.135, -.004), (s * .255, .905, .01), .054, .043), .03)
    f = .0085 * bump(y, 1.13, .065) * crease(p, (0, 1, .4), 70, 2.2, 21) + .007 * bump(y, .95, .055) * crease(p, (.1, 1, 0), 84, 2.2, 22)
    f += .006 * bump(y, 1.31, .08) * crease(p, (.7 * s, 1, .2), 46, 2.4, 23) + .0025 * noise(p, 16, 24)
    d = d - f + .004
    return smax(d, .888 - y, .006)
def cuffband(p, s):
    d = cone(p, (s * .243, 1.035, .002), (s * .249, .985, .006), .055, .053)
    return np.maximum(d, np.abs(p[:, 1] - 1.01) - .022)
def shinband(p, s):
    d = leg(p, s) - .0075 - .004 * crease(p, (.5, 1, 0), 40, 2.6, 3)
    return np.maximum(d, np.abs(p[:, 1] - .3) - .024)
def glove(p, s):
    q = p * np.array([s, 1, 1])
    d = cone(q, (.2555, .915, .009), (.257, .865, .012), .043, .036)                       # gauntlet
    d = smin(d, ell(q, (.259, .828, .014), (.0215, .047, .042)), .014)                      # palm
    tips = [(.034, .762, .0105), (.012, .752, .0112), (-.010, .757, .0108), (-.030, .772, .0098)]
    for z, y, r in tips:
        k = (.262, .795, .014 + z)
        m = (.258, (.795 + y) / 2 - .004, .018 + z * 1.02)
        d = smin(d, cone(q, k, m, r * 1.06, r), .006)
        d = np.minimum(d, cone(q, m, (.243, y - .004, .022 + z), r, r * .86))
    thumb = np.minimum(cone(q, (.252, .842, .046), (.243, .806, .068), .0135, .012), cone(q, (.243, .806, .068), (.236, .778, .07), .012, .0105))
    d = smin(d, thumb, .012)
    return d - .0015 * noise(q, 60, 31) - .0022 * bump(q[:, 1], .885, .012)
def boot(p, s):
    x, y, z = p.T
    q = p - np.array([s * .1, 0, 0])
    q = q * np.array([s, 1, 1])
    d = ell(q, (-.002, .058, .118), (.05, .05, .062))                                      # toe cap
    d = smin(d, ell(q, (0, .062, .04), (.047, .055, .1)), .03)
    d = smin(d, ell(q, (0, .058, -.045), (.042, .055, .05)), .03)
    d = smin(d, cone(q, (0, .08, -.022), (0, .2, -.026), .052, .06), .035)
    d += .0025 * bump(q[:, 2], .082, .004) * (y < .12)                                      # cap seam
    for i in range(5): d -= .004 * bump(np.hypot(y - (.1 + i * .017), q[:, 2] - (.066 - i * .017)), 0, .0055) * bump(q[:, 0], 0, .03)
    d = smax(d, .02 - y, .004)
    return smax(d, y - .215, .006)
def sole(p, s):
    q = (p - np.array([s * .1, 0, 0])) * np.array([s, 1, 1])
    x, y, z = q.T
    outline = smin(smin(ell(q * [1, 0, 1], (0, 0, .105), (.057, 1, .08)), ell(q * [1, 0, 1], (0, 0, .02), (.049, 1, .1)), .03), ell(q * [1, 0, 1], (0, 0, -.05), (.048, 1, .055)), .03)
    heel = np.where((z > -.018) & (z < .012) & (y < .012), .01, 0)
    tread = .0035 * (np.sin(z * 260) > .2) * (y < .006)
    return np.maximum(np.maximum(outline + tread, y - .03), -y + .001) + heel
def face(p):
    x, y, z = p.T
    ax = np.abs(x)
    q = np.stack([ax, y, z], 1)
    d = ell(p, (0, 1.655, -.012), (.077, .098, .097))                                       # skull
    d = smin(d, ell(p, (0, 1.6, .03), (.06, .07, .058)), .035)                              # face
    d = smin(d, ell(p, (0, 1.545, .052), (.029, .02, .026)), .03)                           # chin
    d = smin(d, cone(q, (.052, 1.585, -.005), (.018, 1.545, .05), .017, .015), .022)        # jaw
    d = smin(d, ell(q, (.041, 1.612, .056), (.022, .016, .02)), .022)                       # cheekbones
    d = smin(d, cone(q, (0, 1.655, .083), (.043, 1.654, .062), .0095, .0105), .013)         # brow
    d = smax(d, -ell(q, (.031, 1.633, .098), (.0175, .0125, .016)), .012)                   # eye sockets
    d = smin(d, ell(q, (.031, 1.633, .075), (.0125, .0105, .0115)), .003)                   # eyes
    d = smin(d, cone(p, (0, 1.645, .084), (0, 1.607, .107), .0068, .0105), .009)            # nose
    d = smin(d, ell(q, (.0115, 1.6, .096), (.0075, .0065, .0095)), .005)
    d = smin(d, ell(p, (0, 1.578, .085), (.0225, .0052, .0062)), .007)                       # lips
    d = smin(d, ell(p, (0, 1.568, .082), (.018, .0066, .0095)), .005)
    d = np.maximum(d, -ell(p, (0, 1.5732, .096), (.021, .0013, .012)))
    d = smin(d, ell(q, (.08, 1.62, -.012), (.011, .031, .019), (0, .25)), .006)             # ears
    d = smin(d, cone(p, (0, 1.58, -.022), (0, 1.47, -.018), .054, .06), .03)                # neck
    d = smin(d, cone(q, (.03, 1.56, -.004), (.012, 1.488, .028), .012, .01), .016)
    d = smin(d, ell(p, (0, 1.53, .034), (.013, .014, .012)), .012)
    return smax(d, 1.462 - y, .004)
def hair(p):
    x, y, z = p.T
    d = ell(p, (0, 1.66, -.018), (.0845, .1, .1))
    d = smax(d, 1.575 + np.clip(z + .06, 0, 1) * .9 - y, .008)
    d = smax(d, z - .05, .01)
    ax = np.abs(x)
    d = smax(d, -ell(np.stack([ax, y, z], 1), (.084, 1.618, -.008), (.02, .035, .026)), .006)
    return d - .0022 * crease(p, (.3, 1, .2), 230, 2.5, 41)
def helmet(p):
    x, y, z = p.T
    d = ell(p, (0, 1.682, -.008), (.112, .108, .134))
    ridge = .0055 * (bump(x, 0, .008) + bump(np.abs(x), .03, .007)) * np.clip((y - 1.72) * 18, 0, 1)
    d = d - ridge
    inner = ell(p, (0, 1.682, -.008), (.106, .101, .128))
    d = smax(d, -inner, .003)
    d = smax(d, 1.682 - y, .004)
    flat = np.hypot(x / .119, (z + .006) / .142)
    brim = np.maximum((flat - 1) * .125, np.abs(y - 1.684 + np.clip(z, 0, 1) * .05) - .0032)
    peak = np.maximum(np.maximum(np.hypot(x / .098, (z - .07) / .106) - 1, 0) * .1 + np.where(z > .06, 0, .1), np.abs(y - 1.679 + np.clip(z - .09, 0, 1) * .34) - .003)
    rim = np.minimum(brim, peak)
    rim = np.maximum(rim, -inner)
    return smin(d, rim, .006)
def harness(p):
    x, y, z = p.T
    ax = np.abs(x)
    q = np.stack([ax, y, z], 1)
    d = cone(q, (.0905, 1.69, .03), (.071, 1.578, .012), .0038, .0038)
    d = np.minimum(d, cone(q, (.071, 1.578, .012), (.0, 1.535, .06), .0038, .0038))
    return np.minimum(d, cone(q, (.0945, 1.69, -.03), (.078, 1.585, .008), .0034, .0034))
def muffs(p):
    q = np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1)
    d = ell(q, (.097, 1.622, -.008), (.0215, .042, .033))
    d = smax(d, -ell(q, (.126, 1.622, -.008), (.0085, .03, .022)), .004)
    return np.minimum(d, cone(q, (.104, 1.655, -.008), (.113, 1.7, -.008), .0065, .0055))
def glasses(p):
    q = np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1)
    shell = np.abs(ell(p, (0, 1.632, -.004), (.083, .06, .112))) - .0016
    lens = np.maximum(shell, box(q, (.034, 1.632, .1), (.03, .017, .06), .012))
    return lens
def frames(p):
    q = np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1)
    d = cone(q, (.063, 1.645, .076), (.083, 1.64, -.01), .0026, .0024)
    shell = np.abs(ell(p, (0, 1.632, -.004), (.084, .061, .113))) - .0026
    top = np.maximum(shell, box(q, (.032, 1.649, .1), (.034, .0024, .06), .001))
    return np.minimum(d, top)
def belt(p):
    y = p[:, 1]
    d = trunk(p)
    b = np.maximum(d - .0175, np.abs(y - 1.0) - .018)
    b = np.minimum(b, box(p, (0, 1.0, .137), (.024, .021, .008), .004))
    b = np.minimum(b, box(p, (-.172, .985, .03), (.02, .055, .03), .008))                   # radio
    b = np.minimum(b, cone(p, (-.172, 1.03, .045), (-.172, 1.13, .045), .0055, .004))
    return np.minimum(b, box(p, (.168, .965, -.03), (.024, .055, .042), .012))               # pouch
def card(p):
    return np.minimum(box(p, (.088, 1.27, .152), (.027, .037, .0035), .003), box(p, (.088, 1.312, .15), (.006, .008, .004), .002))

# ---- surfaces, normals and weights ----
def surface(field, lo, hi, h):
    lo, hi = np.array(lo, float), np.array(hi, float)
    n = np.ceil((hi - lo) / h).astype(int) + 1
    axes = [lo[i] + np.arange(n[i]) * h for i in range(3)]
    g = np.stack(np.meshgrid(*axes, indexing='ij'), -1).reshape(-1, 3)
    values = np.concatenate([field(g[i:i + 400000]) for i in range(0, len(g), 400000)])
    values = np.clip(values, -3 * h, 3 * h).reshape(n)
    grid = openvdb.FloatGrid(3 * h)
    grid.copyFromArray(values.astype(np.float32))
    points, quads = grid.convertToQuads(0.0)
    return points * h + lo, quads
def mesh_of(points, faces):
    # application axes to Blender's: x, -z, y
    v = np.stack([points[:, 0], -points[:, 2], points[:, 1]], 1)
    m = bpy.data.meshes.new('part')
    m.from_pydata(v.tolist(), [], faces.tolist())
    m.update()
    return m
def reduced(points, faces, count):
    m = mesh_of(points, faces)
    ob = bpy.data.objects.new('part', m)
    bpy.context.scene.collection.objects.link(ob)
    tri = ob.modifiers.new('t', 'TRIANGULATE')
    total = len(m.polygons) * 2
    if count < total:
        dec = ob.modifiers.new('d', 'DECIMATE')
        dec.ratio = count / total
    ob.modifiers.move(0, 0)
    out = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    out.calc_loop_triangles()
    v = np.array([x.co for x in out.vertices])
    t = np.array([x.vertices for x in out.loop_triangles], int)
    bpy.data.objects.remove(ob)
    v = np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1)
    return v, t
def normals(field, v, e):
    n = np.stack([field(v + np.eye(3)[i] * e) - field(v - np.eye(3)[i] * e) for i in range(3)], 1)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)

def step(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)
def rigid(bone):
    def f(v):
        w = np.zeros((len(v), len(BONES)))
        w[:, B[bone]] = 1
        return w
    return f
def trunk_weights(v):
    x, y, z = v.T
    w = np.zeros((len(v), len(BONES)))
    s1, s2, s3 = step(1.0, 1.14, y), step(1.17, 1.34, y), step(1.47, 1.52, y)
    w[:, B['hips']] = 1 - s1
    w[:, B['spine']] = s1 * (1 - s2)
    w[:, B['chest']] = s1 * s2 * (1 - s3 * .5)
    w[:, B['neck']] = s1 * s2 * s3 * .5
    return w
def overall_weights(v):
    x, y, z = v.T
    w = trunk_weights(v)
    # the seat stretches from the hips to the legs; each leg takes its own side
    low = 1 - step(.80, .985, y + .10 * np.clip(-z, 0, .1) * 10 * .35)
    left = step(-.018, .018, x)
    knee, ankle = 1 - step(.455, .575, y), 1 - step(.085, .14, y)
    for side, share in (('l', left), ('r', 1 - left)):
        k = low * share
        w[:, B[side + 'Thigh']] = k * (1 - knee)
        w[:, B[side + 'Shin']] = k * knee * (1 - ankle * .5)
        w[:, B[side + 'Foot']] = k * knee * ankle * .5
    for name in ('hips', 'spine', 'chest', 'neck'): w[:, B[name]] *= 1 - low
    return w
def arm_weights(side):
    s = 1 if side == 'l' else -1
    def f(v):
        x, y, z = v.T
        w = np.zeros((len(v), len(BONES)))
        top = step(1.36, 1.47, y) * (1 - step(.17, .235, x * s)) * .7
        fore, hand = 1 - step(1.085, 1.175, y), 1 - step(.875, .915, y)
        w[:, B['chest']] = top
        w[:, B[side + 'Arm']] = (1 - top) * (1 - fore)
        w[:, B[side + 'Fore']] = (1 - top) * fore * (1 - hand * .6)
        w[:, B[side + 'Hand']] = (1 - top) * fore * hand * .6
        return w
    return f
def boot_weights(side):
    def f(v):
        x, y, z = v.T
        w = np.zeros((len(v), len(BONES)))
        toe = step(.075, .115, z) * (y < .13)
        shin = step(.11, .2, y) * .75
        w[:, B[side + 'Shin']] = shin * (1 - toe)
        w[:, B[side + 'Toe']] = toe
        w[:, B[side + 'Foot']] = (1 - shin) * (1 - toe)
        return w
    return f
def head_weights(v):
    y = v[:, 1]
    w = np.zeros((len(v), len(BONES)))
    n = 1 - step(1.5, 1.575, y)
    c = 1 - step(1.462, 1.5, y)
    w[:, B['head']] = 1 - n
    w[:, B['neck']] = n * (1 - c)
    w[:, B['chest']] = n * c
    return w

# name, paint, field, box, cell, triangles near and far, weights
PARTS = [('overalls', CLOTH, overalls, (-.27, .1, -.2), (.27, 1.53, .2), .006, 5200, 900, overall_weights),
         ('vest', VEST, vest, (-.24, .97, -.2), (.24, 1.52, .22), .0045, 2100, 420, trunk_weights),
         ('bands', REFLECT, bands, (-.24, 1.0, -.2), (.24, 1.52, .22), .004, 1300, 260, trunk_weights),
         ('belt', BLACK, belt, (-.24, .88, -.18), (.24, 1.15, .2), .0045, 700, 0, trunk_weights),
         ('card', BADGE, card, (.05, 1.22, .13), (.13, 1.33, .17), .002, 90, 0, rigid('chest')),
         ('face', SKIN, face, (-.11, 1.45, -.13), (.11, 1.77, .13), .0032, 3000, 220, head_weights),
         ('hair', HAIR, hair, (-.1, 1.55, -.14), (.1, 1.78, .07), .004, 700, 90, rigid('head')),
         ('helmet', HELMET, helmet, (-.14, 1.63, -.17), (.14, 1.81, .2), .0032, 1700, 260, rigid('head')),
         ('harness', BLACK, harness, (-.11, 1.52, -.05), (.11, 1.71, .08), .0026, 420, 0, rigid('head')),
         ('muffs', EAR, muffs, (-.135, 1.56, -.06), (.135, 1.72, .05), .0036, 600, 90, rigid('head')),
         ('glasses', LENS, glasses, (-.09, 1.6, .02), (.09, 1.665, .13), .0022, 420, 60, rigid('head')),
         ('frames', BLACK, frames, (-.1, 1.61, -.03), (.1, 1.665, .13), .002, 320, 0, rigid('head'))]
for side, s in (('l', 1), ('r', -1)):
    span = lambda a, b: ((a, b) if s > 0 else (-b, -a))
    ax, lx, bx = span(.1, .33), span(.19, .31), span(.02, .18)
    PARTS += [(side + 'sleeve', CLOTH, lambda p, s=s: sleeve(p, s), (ax[0], .86, -.1), (ax[1], 1.51, .1), .005, 1500, 260, arm_weights(side)),
              (side + 'cuff', REFLECT, lambda p, s=s: cuffband(p, s), (ax[0], .96, -.08), (ax[1], 1.06, .09), .005, 180, 40, arm_weights(side)),
              (side + 'glove', GLOVE, lambda p, s=s: glove(p, s), (lx[0], .72, -.06), (lx[1], .97, .11), .0032, 1300, 130, rigid(side + 'Hand')),
              (side + 'shinband', REFLECT, lambda p, s=s: shinband(p, s), (bx[0] - .02, .26, -.13), (bx[1] + .04, .35, .12), .005, 220, 40, overall_weights),
              (side + 'boot', BOOT, lambda p, s=s: boot(p, s), (bx[0], 0, -.13), (bx[1], .24, .2), .0036, 900, 150, boot_weights(side)),
              (side + 'sole', BLACK, lambda p, s=s: sole(p, s), (bx[0], -.01, -.13), (bx[1], .05, .21), .0036, 420, 50, boot_weights(side))]

bpy.ops.wm.read_factory_settings(use_empty=True)
raw = []
for name, paint, field, lo, hi, h, near, far, weigh in PARTS:
    points, quads = surface(field, lo, hi, h)
    raw.append((name, paint, field, h, near, far, weigh, points, quads))
    print('PART', name, len(quads))

# contact shade: how much of the sky above each point the figure hides from itself
allv = np.concatenate([r[7] for r in raw])
offset = np.cumsum([0] + [len(r[7]) for r in raw])
allq = np.concatenate([r[8] + o for r, o in zip(raw, offset)])
tree = BVHTree.FromPolygons([tuple(p) for p in allv], [tuple(int(i) for i in q) for q in allq])
golden = np.array([[math.sqrt(1 - ((i + .5) / 40) ** 2) * math.cos(i * 2.399963), (i + .5) / 40, math.sqrt(1 - ((i + .5) / 40) ** 2) * math.sin(i * 2.399963)] for i in range(40)])
def shade(v, n):
    out = np.ones(len(v))
    for i, (p, m) in enumerate(zip(v, n)):
        t = np.cross(m, (0, 0, 1) if abs(m[2]) < .9 else (1, 0, 0)); t /= np.linalg.norm(t)
        b = np.cross(m, t)
        dirs = golden[:, 0:1] * t + golden[:, 1:2] * m + golden[:, 2:3] * b
        start = Vector(p + m * .004)
        hits = 0
        for d in dirs:
            loc, _, _, dist = tree.ray_cast(start, Vector(d), .35)
            if loc is not None: hits += 1 - dist / .35 * .6
        out[i] = 1 - hits / len(dirs)
    return out

rig = bpy.data.armatures.new('rig')
arm = bpy.data.objects.new('Worker', rig)
bpy.context.scene.collection.objects.link(arm)
bpy.context.view_layer.objects.active = arm
bpy.ops.object.mode_set(mode='EDIT')
for name, parent, (x, y, z) in BONES:
    b = rig.edit_bones.new(name)
    b.head = (x, -z, y)
    b.tail = (x, -z, y + .06)
    b.roll = 0
    if parent: b.parent = rig.edit_bones[parent]
bpy.ops.object.mode_set(mode='OBJECT')
mat = bpy.data.materials.new('worker')

for level, name in ((4, 'Worker_Near'), (5, 'Worker_Far')):
    V, N, T, P, W, A = [], [], [], [], [], []
    base = 0
    for part, paint, field, h, *counts, weigh, points, quads in raw:
        count = counts[level - 4]
        if not count: continue
        v, t = reduced(points, quads, count)
        n = normals(field, v, h * .8)
        # wind every triangle to face out along the field
        c = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
        flip = (c * n[t].mean(axis=1)).sum(axis=1) < 0
        t[flip] = t[flip][:, ::-1]
        w = weigh(v)
        w /= w.sum(axis=1, keepdims=True)
        V.append(v); N.append(n); T.append(t + base); P.append(np.full(len(v), paint)); W.append(w); A.append(shade(v, n))
        base += len(v)
    V, N, T, P, W, A = [np.concatenate(k) for k in (V, N, T, P, W, A)]
    m = mesh_of(V, T)
    m.name = name
    m.materials.append(mat)
    for poly in m.polygons: poly.use_smooth = True
    m.normals_split_custom_set_from_vertices(np.stack([N[:, 0], -N[:, 2], N[:, 1]], 1).tolist())
    paint = m.attributes.new('_PAINT', 'FLOAT', 'POINT')
    paint.data.foreach_set('value', P.astype(np.float32))
    ao = m.attributes.new('_SHADE', 'FLOAT', 'POINT')
    ao.data.foreach_set('value', A.astype(np.float32))
    ob = bpy.data.objects.new(name, m)
    bpy.context.scene.collection.objects.link(ob)
    for i, (bone, _, _) in enumerate(BONES):
        g = ob.vertex_groups.new(name=bone)
        for k in np.nonzero(W[:, i] > .004)[0]: g.add([int(k)], float(W[k, i]), 'REPLACE')
    ob.parent = arm
    mod = ob.modifiers.new('rig', 'ARMATURE')
    mod.object = arm
    print('LEVEL', name, len(V), 'vertices', len(T), 'triangles')

bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_yup=True, export_attributes=True, export_skins=True, export_animations=False, export_materials='PLACEHOLDER', export_normals=True, export_texcoords=False, export_def_bones=False, export_rest_position_armature=True)
print('WROTE', OUT)
