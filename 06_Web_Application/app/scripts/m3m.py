"""Blender 4.3: blender -b -t 2 -P scripts/m3m.py (run in app). Original geometry, no external assets."""
import bpy, math, random, os
from mathutils import Vector as V
from mathutils.bvhtree import BVHTree
from math import sin,cos,pi
bpy.ops.wm.read_factory_settings(use_empty=True)
rng=random.Random(613)
verts=[]; faces=[]; colors=[]
iron=(.072,.103,.13)
alloy=(.55,.59,.62)
tin=(.29,.33,.37)
paint=(.93,.40,.035)
oxide=(.46,.114,.043)
def poly(points,indices,col):
    offset=len(verts)
    verts.extend(points)
    fade=rng.uniform(.78,1.02)
    for f in indices:
        faces.append(tuple(offset+i for i in f))
        colors.append(tuple(x*fade for x in col))
def frame(d):
    n=d.normalized()
    u=n.cross(V((0,1,0)) if abs(n.y)<.9 else V((0,0,1))).normalized()
    return u,n.cross(u)
def tube(a,b,r,c,n=12):
    a,b=V(a),V(b)
    u,v=frame(b-a)
    ring=[r*(u*cos(i*2*pi/n)+v*sin(i*2*pi/n)) for i in range(n)]
    poly([p+q for p in (a,b) for q in ring],[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]+[tuple(reversed(range(n))),tuple(range(n,2*n))],c)
def box(x,y,z,w,h,d,c):
    poly([V((x+i*w*.5,y+j*h*.5,z+k*d*.5)) for k in [-1,1] for j in [-1,1] for i in [-1,1]],
         [(0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(0,4,6,2),(1,3,7,5)],c)
def emit(name):
    # Ambient visibility over a cosine-weighted hemisphere at each corner.
    tree=BVHTree.FromPolygons(verts,faces)
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata([(p.x,-p.z,p.y) for p in verts],[],faces)
    mesh.update()
    tint=mesh.color_attributes.new(name='Color',type='BYTE_COLOR',domain='CORNER')
    for f,c in zip(mesh.polygons,colors):
        normal=f.normal
        n=V((normal.x,normal.z,-normal.y))
        u,v=frame(n)
        dirs=[]
        for k in range(10):
            t=(k+.5)/10
            dirs.append(n*math.sqrt(1-t)+(u*cos(k*2.4)+v*sin(k*2.4))*math.sqrt(t))
        for j in f.loop_indices:
            p=verts[mesh.loops[j].vertex_index]+n*.009
            light=1
            for d in dirs:
                dist=tree.ray_cast(p,d,1.5)[3]
                if dist!=None: light-=.082*(1-dist/1.5)
            tint.data[j].color=(*[s*light for s in c],1)
    obj=bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(obj)
    verts.clear();faces.clear();colors.clear()
# Segmented stainless elbows from burner takeoffs to a common flue.
for x in [-21.1,-19,-16.9]:
    tube((x,4.48,-.69),(x,5.42,-.69),.397,tin,20)
    for y in [4.57,5.24]:
        tube((x,y,-.69),(x,y+.065,-.69),.438,alloy,20)
    for j in range(8):
        def ring(k):
            t=k*pi/16
            return [V((x+.397*cos(a*pi/10),5.42+sin(t)*(.88+.397*sin(a*pi/10)),-1.57+cos(t)*(.88+.397*sin(a*pi/10)))) for a in range(20)]
        poly(ring(j)+ring(j+1),[(i,20+i,20+(i+1)%20,(i+1)%20) for i in range(20)],alloy if j%2 else tin)
    tube((x,6.3,-4.16),(x,6.3,-1.57),.397,tin,20)
    for z in [-1.76,-2.9,-3.54]:
        tube((x,6.3,z),(x,6.3,z+.075),.45,iron,20)
    for i in range(8):
        a=i*pi/4
        tube((x+.41*cos(a),4.54,-.69+.41*sin(a)),(x+.41*cos(a),4.68,-.69+.41*sin(a)),.026,iron,6)
tube((-22,6.3,-4.16),(-16,6.3,-4.16),.61,tin,24)
for x in [-22,-20.1,-18,-16]:
    tube((x-.045,6.3,-4.16),(x+.045,6.3,-4.16),.655,alloy,24)
tube((-20,6.3,-4.16),(-20,6.3,-6.55),.42,tin,16)
# Maintenance deck at the rear columns with recessed cable trays.
box(0,7.17,-8.79,80,.16,1.42,iron)
for y in [7.28,7.77,8.26]:
    box(0,y,-8.12,80,.055,.055,paint)
for y in [6.7,6.98]:
    tube((-40,y,-8.55),(40,y,-8.55),.112,tin,10)
for i in range(-25,26):
    x=i*1.6
    box(x,7.77,-8.12,.05,1,.05,paint)
    if i%5==0:
        box(x,7,-8.6,.18,.24,1.78,iron)
        tube((x,5.8,-7.78),(x,7,-9.35),.095,iron,6)
# Service valve manifolds on the three risers for the stands and coiler.
for x in [-9.5,-3.35,2.3,17.8,22.65]:
    for side in [-1,1]:
        a=x+side*.54
        tube((a,5,-6.54),(a,9.7,-6.54),.082,alloy)
        for y in [5,9.7]:
            tube((a,y,-6.54),(x,y,-6.54),.082,tin)
        for y in [5.46,8.12,8.54]:
            tube((a,y,-6.54),(a,y+.08,-6.54),.137,iron)
        tube((a,8.25,-6.54),(a,8.45,-6.54),.143,oxide)
        tube((a,8.35,-6.54),(a,8.35,-6.18),.043,alloy)
        tube((a,8.35,-6.21),(a,8.35,-6.16),.168,paint)
emit('Flues')
# Sawtooth roof. Flashings, safety paths and continuous translucent light strips.
for j in range(4):
    z=-7.85+4.5*j
    box(0,13.31,z-2.18,59,.12,.2,alloy)
    for i in range(-5,6):
        x=i*5.35
        for k in range(4):
            p=z-1.16+.62*k
            box(x,12.46-(p-z)*1.9/4.5,p,3.46,.104,.65,(.46,.62,.72))
            box(x,12.54-(p-z)*1.9/4.5,p-.29,3.58,.095,.067,iron)
    for x in [-28.95,28.95]:
        box(x,13.42,z,.52,.13,4.5,tin)
        for dz in [-2,-.5,1]:
            box(x,12.87,z+dz,.12,1.1,.13,iron)
            box(x,13.81,z+dz,.06,.86,.06,paint)
        box(x,14.24,z,.065,.055,4.5,paint)
emit('Eaves')
# Roll-up shutter blades, lintels, crash bollards, rain leaders and awning.
for x in [-20,-2,17]:
    for i in range(16):
        box(x,.17+i*.191,8.42,4.45,.17,.04,tin if i>2 else iron)
    for s in [-1,1]:
        box(x+s*2.31,1.62,8.42,.14,3.24,.25,oxide)
        tube((x+s*2.52,0,9.06),(x+s*2.52,1.28,9.06),.103,paint)
        for y in [.42,.84]:tube((x+s*2.52,y,9.06),(x+s*2.52,y+.18,9.06),.11,iron)
    box(x,3.42,8.91,5.46,.08,.66,alloy)
for i in [0,2,5,7,8,12,14,16,19,21]:
    x=-29+i*58/21
    tube((x,.1,8.34),(x,10.99,8.34),.119,tin)
    for y in [1,4.45,7.33,10.68]:
        tube((x,y,8.34),(x,y+.075,8.34),.15,alloy)
for y in [7.36,10.63]:
    box(0,y,8.32,59,.13,.58,iron)
    box(0,y+.09,8.58,59,.07,.09,tin)
emit('Doors')
bpy.ops.export_scene.gltf(filepath=os.path.abspath('src/daylight/works.glb'),export_materials='NONE',export_vertex_color='ACTIVE',export_yup=True)
