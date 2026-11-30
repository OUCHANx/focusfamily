# Focusfamily chibi parts, built from soft metaballs in Blender and exported as one GLB.
# Run headless:  /Applications/Blender.app/Contents/MacOS/Blender -b -P tools/blender/chars.py -- <out.glb> [preview.png]
# Coordinates: Blender Z-up, the face looks toward +Y (glTF export turns this into three.js Y-up, face toward -Z).
# Hair is built around the head centre; the head itself stays in code (ellipsoid radii .324 x .302 x .292).
import bpy, sys, math
argv = sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []
OUT = argv[0] if argv else "/tmp/chars.glb"
PNG = argv[1] if len(argv) > 1 else None

bpy.ops.wm.read_factory_settings(use_empty=True)
HEAD = (.324, .302, .292)  # x, y(depth), z(height)

def meta(name, elems, res=.02):
    mb = bpy.data.metaballs.new(name); mb.resolution = res; mb.render_resolution = res; mb.threshold = .6
    for e in elems:
        typ, co, r, size, neg = e[0], e[1], e[2], e[3] if len(e) > 3 else None, e[4] if len(e) > 4 else False
        el = mb.elements.new(type=typ); el.co = co; el.radius = r; el.use_negative = neg; el.stiffness = 2.0
        if size: el.size_x, el.size_y, el.size_z = size
    ob = bpy.data.objects.new(name+"_mb", mb); bpy.context.collection.objects.link(ob)
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    bpy.data.objects.remove(ob)
    out = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(out)
    for p in me.polygons: p.use_smooth = True
    return out

def decimate(ob, ratio):
    m = ob.modifiers.new("dec", "DECIMATE"); m.ratio = ratio
    bpy.context.view_layer.objects.active = ob; ob.select_set(True)
    bpy.ops.object.modifier_apply(modifier=m.name); ob.select_set(False)

# shapes are given by their finished half-sizes: with stiffness 2 and threshold .6 a metaball's surface sits at .575 x its radius
K = .575
def E(c, semi, neg=False):
    m = max(semi); return ("ELLIPSOID", c, m/K, tuple(v/m for v in semi), neg)
CAP = [E((0, -.02, .045), (.352, .336, .318))]
BANGS = [E((x, .27 - abs(x)*.12, .105 - abs(x)*.38 + (.012 if i % 2 else 0)), (.062, .06, .088)) for i, x in enumerate((-.21, -.105, 0, .105, .21))]
FACE = [E((0, .35, -.12), (.40, .21, .25), True)]
CHIN = [E((0, .06, -.44), (.46, .42, .2), True)]
SIDE = lambda z: [E((s*.318, .0, z), (.065, .12, .13)) for s in (-1, 1)]
STYLES = {
  "hair0": CAP + BANGS + SIDE(-.03) + FACE + CHIN,                                                     # short
  "hair1": CAP + BANGS + [E((s*.295, -.03, -.13), (.1, .17, .2)) for s in (-1, 1)]
           + [E((0, -.17, -.1), (.3, .16, .22))] + FACE,                                               # bob
  "hair2": CAP + BANGS + SIDE(-.08) + [E((0, -.19, -.3), (.3, .14, .42))]
           + [E((s*.255, -.07, -.32), (.08, .09, .3)) for s in (-1, 1)] + FACE,                        # long
  "hair3": CAP + BANGS + SIDE(-.03) + [E((0, -.12, .36), (.12, .12, .12))] + FACE + CHIN,             # bun
}
parts = {}
for k, els in STYLES.items():
    parts[k] = meta(k, els); decimate(parts[k], min(1, 2200 / len(parts[k].data.polygons)))

# body: a soft torso that widens a little at the hips (seated; arms stay separate in code)
parts["body"] = meta("body", [E((0, 0, .72), (.165, .14, .2)), E((0, 0, .555), (.18, .155, .09)), E((0, 0, .915), (.075, .07, .06))], res=.015)
decimate(parts["body"], min(1, 900 / len(parts["body"].data.polygons)))

for ob in bpy.data.objects: ob.select_set(ob.name in parts)
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", use_selection=True, export_materials="NONE", export_normals=True, export_apply=True)
print("EXPORTED", OUT, {k: len(v.data.polygons) for k, v in parts.items()})

if PNG:  # preview sheet: the four hair styles on a skin-coloured head, front-three-quarter view
    def mat(c):
        m = bpy.data.materials.new("m"); m.diffuse_color = c; return m
    skin, hair, cloth = mat((.95, .8, .68, 1)), mat((.35, .22, .15, 1)), mat((.25, .35, .6, 1))
    for i, k in enumerate(["hair0", "hair1", "hair2", "hair3"]):
        dx = (i - 1.5) * .95
        bpy.ops.mesh.primitive_uv_sphere_add(radius=1, location=(dx, 0, 1.23), segments=48, ring_count=24)
        h = bpy.context.object; h.scale = HEAD; h.data.materials.append(skin); bpy.ops.object.shade_smooth()
        for name, m2, z in ((k, hair, 1.23), ("body", cloth, 0)):
            c = parts[name].copy(); c.data = parts[name].data.copy(); c.location = (dx, 0, z); c.data.materials.append(m2)
            bpy.context.collection.objects.link(c)
    for ob in parts.values(): ob.hide_render = True
    cam = bpy.data.cameras.new("c"); co = bpy.data.objects.new("c", cam); bpy.context.collection.objects.link(co)
    co.location = (-1.4, 5.0, 1.75); co.rotation_euler = (math.radians(84), 0, math.radians(195)); cam.lens = 40
    bpy.context.scene.camera = co
    sc = bpy.context.scene; sc.render.engine = "BLENDER_WORKBENCH"; sc.display.shading.light = "STUDIO"; sc.display.shading.color_type = "MATERIAL"
    sc.render.resolution_x, sc.render.resolution_y = 1200, 520; sc.render.filepath = PNG
    bpy.ops.render.render(write_still=True)
