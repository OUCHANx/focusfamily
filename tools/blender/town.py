# Focusfamily town kit: soft toy-like roof, framed window, rounded door, chimney. Unit-sized; the app scales them per house.
# Run: /Applications/Blender.app/Contents/MacOS/Blender -b -P tools/blender/town.py -- assets/town.glb [preview.png]
# Blender Z-up; the front of a building faces +Y (three.js -Z... after export Y-up, front faces +Z because glTF maps +Y(blender) to -Z).
import bpy, sys, math, bmesh
argv = sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []
OUT = argv[0] if argv else "/tmp/town.glb"; PNG = argv[1] if len(argv) > 1 else None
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
for o in bpy.data.objects: o.select_set(o.name in P)
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", use_selection=True, export_materials="NONE", export_apply=True)
print("EXPORTED", OUT, {k: len(v.data.polygons) for k, v in P.items()})
if PNG:
    for i, (k, o) in enumerate(P.items()): o.location.x += (i - 1.5) * 1.8
    cam = bpy.data.cameras.new("c"); co = bpy.data.objects.new("c", cam); bpy.context.collection.objects.link(co)
    co.location = (1.5, 7, 2.5); co.rotation_euler = (math.radians(78), 0, math.radians(168)); cam.lens = 40; bpy.context.scene.camera = co
    sc = bpy.context.scene; sc.render.engine = "BLENDER_WORKBENCH"; sc.display.shading.light = "STUDIO"
    sc.render.resolution_x, sc.render.resolution_y = 1400, 520; sc.render.filepath = PNG; bpy.ops.render.render(write_still=True)
