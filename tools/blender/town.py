# Focusfamily town kit: soft toy-like roof, framed window, rounded door, chimney. Unit-sized; the app scales them per house.
# Run: tools/build-assets.sh kit town   (or Blender -b -P tools/blender/town.py -- kit.glb town.glb [preview.png])
# kit.glb: roof, window and spire, used by My Home and the views from the rooms; town.glb: the rest, only for the older village (fallback of plaza.glb).
# Blender Z-up; the front of a building faces +Y (three.js -Z... after export Y-up, front faces +Z because glTF maps +Y(blender) to -Z).
import bpy, sys, os, math, bmesh
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from common import picture
argv = sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []
OUT = argv[:2] if len(argv) > 1 else ["/tmp/kit.glb", "/tmp/town.glb"]; PNG = argv[2] if len(argv) > 2 else None
bpy.ops.wm.read_factory_settings(use_empty=True)
def bev(o, w, seg=3):
    m = o.modifiers.new("b", "BEVEL"); m.width = w; m.segments = seg; m.limit_method = "NONE"
    bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier="b"); bpy.ops.object.shade_smooth(); return o
def cube(w, d, h, x=0, y=0, z=0, b=.02, seg=3):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z)); o = bpy.context.object; o.scale = (w, d, h)
    bpy.ops.object.transform_apply(scale=True); return bev(o, min(b, min(w, d, h)*.45), seg)
def join(name, objs):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); o = bpy.context.object; o.name = name; o.data.name = name; return o
P = {}
# roof: unit footprint 1 (x) by 1 (depth y), height 1, eaves at z=0. A thick puffy gable slab on each side and a round ridge.
def slab(sign):
    bm = bmesh.new(); t = .09
    v = [bm.verts.new(c) for c in [(0, -.5, 1), (sign*.5, -.5, 0), (sign*.5, .5, 0), (0, .5, 1),
                                   (0, -.5, 1-t*1.6), (sign*(.5-t*.7), -.5, -t), (sign*(.5-t*.7), .5, -t), (0, .5, 1-t*1.6)]]
    for f in [(0,1,2,3),(7,6,5,4),(0,3,7,4),(1,5,6,2),(0,4,5,1),(3,2,6,7)]: bm.faces.new([v[i] for i in f])
    me = bpy.data.meshes.new("s"); bm.normal_update(); bm.to_mesh(me); o = bpy.data.objects.new("s", me); bpy.context.collection.objects.link(o)
    return bev(o, .035, 3)
ridge = bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=.07, depth=1.04, location=(0, 0, .97), rotation=(math.radians(90), 0, 0)); ridge = bev(bpy.context.object, .03, 2)
P["roof"] = join("roof", [slab(1), slab(-1), ridge])
# window: unit 1 x 1 opening (glass stays a glowing plane in code); frame, cross bars, sill, two shutters
fr = [cube(1.16, .08, .1, z=.55), cube(1.16, .08, .1, z=-.55), cube(.1, .08, 1.2, x=-.55), cube(.1, .08, 1.2, x=.55),
      cube(.05, .05, 1.0, y=.02), cube(1.0, .05, .05, y=.02), cube(1.3, .22, .08, y=.08, z=-.62, b=.03),
      cube(.34, .05, 1.1, x=-.78, y=-.01, b=.02), cube(.34, .05, 1.1, x=.78, y=-.01, b=.02)]
P["window"] = join("window", fr)
# door: rounded-top slab with frame, knob and a small step; unit width 1, height 2 (origin at bottom centre)
bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=.5, depth=.08, location=(0, 0, 1.5), rotation=(math.radians(90), 0, 0)); top = bpy.context.object
body = cube(1, .08, 1.5, z=.75, b=.01); door = join("d", [body, top]); bev(door, .02, 2)
knob = bpy.ops.mesh.primitive_uv_sphere_add(radius=.06, location=(.3, .08, .95)); knob = bpy.context.object; bpy.ops.object.shade_smooth()
step = cube(1.3, .45, .12, y=.2, z=.06, b=.04)
P["door"] = join("door", [door, knob, step])
# chimney: unit 1 wide, 1 tall, with a cap
P["chimney"] = join("chimney", [cube(.8, .8, 1, z=.5, b=.08), cube(1, 1, .18, z=1.02, b=.06)])
# --- big buildings ---
def lathe(name, prof, seg=24):
    bm = bmesh.new(); rings = [[bm.verts.new((r*math.cos(t), r*math.sin(t), z)) for t in [i/seg*2*math.pi for i in range(seg)]] for (r, z) in prof]
    for a2, b2 in zip(rings, rings[1:]):
        for i in range(seg): bm.faces.new((a2[i], a2[(i+1) % seg], b2[(i+1) % seg], b2[i]))
    bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1]); me = bpy.data.meshes.new(name); bm.normal_update(); bm.to_mesh(me)
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    for f in me.polygons: f.use_smooth = True
    return o
# column: unit height 1 centred on 0 (base and capital stay the same size when scaled? no - kept proportional, so used at ~5 units tall)
P["column"] = join("column", [lathe("c", [(.0,-.5),(.46,-.5),(.46,-.47),(.4,-.45),(.38,-.43),(.36,-.41),(.33,.4),(.38,.42),(.42,.445),(.46,.46),(.46,.5),(.0,.5)])])
# pediment: puffy triangle with a soft cornice, unit width/height/depth, base at 0, centred in x and depth
bm = bmesh.new(); t = .1
pts = [(-.5,0),(.5,0),(0,1)]
vs = [bm.verts.new((x, -.5, z)) for x, z in pts] + [bm.verts.new((x, .5, z)) for x, z in pts]
for f in [(0,1,2),(5,4,3),(0,3,4,1),(1,4,5,2),(2,5,3,0)]: bm.faces.new([vs[i] for i in f])
me = bpy.data.meshes.new("ped"); bm.normal_update(); bm.to_mesh(me); ped = bpy.data.objects.new("ped", me); bpy.context.collection.objects.link(ped); bev(ped, .03, 3)
P["pediment"] = join("pediment", [ped, cube(1.06, 1.1, .08, z=.02, b=.03)])
# simple window frame for big buildings: frame + sill, unit opening
P["frame"] = join("frame", [cube(1.14, .07, .09, z=.54), cube(1.14, .07, .09, z=-.54), cube(.09, .07, 1.17, x=-.54), cube(.09, .07, 1.17, x=.54), cube(1.26, .16, .07, y=.05, z=-.6, b=.025)])
# spire: square soft pyramid, base 1 x 1 at z=0, height 1, with a ball on top
bm = bmesh.new(); vs = [bm.verts.new(c) for c in [(-.5,-.5,0),(.5,-.5,0),(.5,.5,0),(-.5,.5,0),(0,0,1)]]
for f in [(3,2,1,0),(0,1,4),(1,2,4),(2,3,4),(3,0,4)]: bm.faces.new([vs[i] for i in f])
me = bpy.data.meshes.new("sp"); bm.normal_update(); bm.to_mesh(me); sp = bpy.data.objects.new("sp", me); bpy.context.collection.objects.link(sp); bev(sp, .06, 3)
bpy.ops.mesh.primitive_uv_sphere_add(radius=.06, location=(0, 0, 1.0)); ball = bpy.context.object; bpy.ops.object.shade_smooth()
P["spire"] = join("spire", [sp, ball])
KIT = ("roof", "window", "spire")
for out, names in zip(OUT, (KIT, [k for k in P if k not in KIT])):
    for o in bpy.data.objects: o.select_set(o.name in names)
    bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", use_selection=True, export_materials="NONE", export_apply=True)
    print("EXPORTED", out, {k: len(P[k].data.polygons) for k in names})
if PNG:
    for i, (k, o) in enumerate(P.items()): o.location.x += (i - 1.5) * 1.8
    cam = bpy.data.cameras.new("c"); co = bpy.data.objects.new("c", cam); bpy.context.collection.objects.link(co)
    co.location = (1.5, 7, 2.5); co.rotation_euler = (math.radians(78), 0, math.radians(168)); cam.lens = 40; bpy.context.scene.camera = co
    picture(PNG, 1400, 520)
