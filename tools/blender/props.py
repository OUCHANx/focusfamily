# Focusfamily desk props made in Blender with soft bevels, exported as one GLB (three.js keeps them instanced).
# Run: /Applications/Blender.app/Contents/MacOS/Blender -b -P tools/blender/props.py -- assets/props.glb [preview.png]
# Same footprint and anchors as the old code-built parts, so placement code does not change.
# Blender Z-up, front of the seat toward +Y (= three.js -Z after glTF export).
import bpy, sys, math, bmesh
argv = sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []
OUT = argv[0] if argv else "/tmp/props.glb"; PNG = argv[1] if len(argv) > 1 else None
bpy.ops.wm.read_factory_settings(use_empty=True)

def cube(w, d, h, x=0, y=0, z=0, bev=.02, seg=3, rz=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z)); o = bpy.context.object
    o.scale = (w, d, h); o.rotation_euler.z = rz; bpy.ops.object.transform_apply(scale=True, rotation=True)
    m = o.modifiers.new("b", "BEVEL"); m.width = min(bev, min(w, d, h)*.45); m.segments = seg; m.limit_method = "NONE"
    bpy.ops.object.modifier_apply(modifier="b"); bpy.ops.object.shade_smooth(); return o
def cyl(r1, r2, h, x=0, y=0, z=0, v=16):
    bpy.ops.mesh.primitive_cone_add(vertices=v, radius1=r1, radius2=r2, depth=h, location=(x, y, z)); o = bpy.context.object
    m = o.modifiers.new("b", "BEVEL"); m.width = min(r1, r2, h)*.3 if min(r1, r2) > 0 else .01; m.segments = 2; bpy.ops.object.modifier_apply(modifier="b")
    bpy.ops.object.shade_smooth(); return o
def join(name, objs):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); o = bpy.context.object; o.name = name; o.data.name = name
    bpy.ops.object.shade_auto_smooth(angle=math.radians(40)) if hasattr(bpy.ops.object, "shade_auto_smooth") else None
    return o

P = {}
# chair seat .5 x .48 x .09 centred; chair back .5 x .62 x .08 centred; legs: four tapered legs, origin at floor
P["chairSeat"] = cube(.5, .48, .09, bev=.035)
P["chairBack"] = join("chairBack", [cube(.5, .08, .5, z=.06, bev=.035), cube(.46, .07, .1, z=-.27, bev=.03)])
P["chairLegs"] = join("chairLegs", [cyl(.026, .02, .44, x=x, y=y, z=.22, v=10) for x in (-.21, .21) for y in (-.2, .2)])
# desk lamp: rounded base, curved stem, conical shade frame; the glowing bulb stays separate (shades)
# (the app stopped showing desk lamps on 2026-12-22; stems and shades stay in props.glb, unused, until the next rebuild)
base = cyl(.08, .07, .025, z=.0125, v=24)
stem = cyl(.012, .012, .2, z=.12, v=8)
hood = cyl(.115, .05, .085, z=.245, v=24)
knob = cyl(.018, .012, .02, z=.3, v=10)
P["stems"] = join("stems", [base, stem, hood, knob])
bpy.ops.mesh.primitive_uv_sphere_add(radius=.07, location=(0, 0, 0), segments=20, ring_count=12); bulb = bpy.context.object
bulb.scale = (1, 1, 1.15); bpy.ops.object.transform_apply(scale=True); bpy.ops.object.shade_smooth(); bulb.name = "shades"; P["shades"] = bulb
# open notebook (two soft pages) and a stack of three soft books
P["books"] = join("books", [cube(.2, .3, .03, x=-.105, bev=.012, rz=.04), cube(.2, .3, .03, x=.105, bev=.012, rz=-.04)])
P["stack"] = join("stack", [cube(.22, .16, .05, z=.025, bev=.015), cube(.2, .15, .045, z=.072, bev=.015, rz=.25), cube(.18, .14, .04, z=.114, bev=.014, rz=-.15)])

for o in bpy.data.objects: o.select_set(o.name in P)
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", use_selection=True, export_materials="NONE", export_apply=True)
print("EXPORTED", OUT, {k: len(v.data.polygons) for k, v in P.items()})
if PNG:
    for i, (k, o) in enumerate(P.items()): o.location.x += (i - 3) * .6
    cam = bpy.data.cameras.new("c"); co = bpy.data.objects.new("c", cam); bpy.context.collection.objects.link(co)
    co.location = (0, -4.2, 1.6); co.rotation_euler = (math.radians(72), 0, 0); cam.lens = 45; bpy.context.scene.camera = co
    sc = bpy.context.scene; sc.render.engine = "BLENDER_WORKBENCH"; sc.display.shading.light = "STUDIO"
    sc.render.resolution_x, sc.render.resolution_y = 1400, 420; sc.render.filepath = PNG; bpy.ops.render.render(write_still=True)
