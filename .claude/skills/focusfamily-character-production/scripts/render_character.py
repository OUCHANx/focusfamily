"""Render a Focusfamily character GLB in Blender, assembled in the standing pose used by js/chibi.js.
  Blender -b -P render_character.py -- <chibi.glb> <outdir> [--hair 0..3, -1 = no hair] [--hairglb gen.glb] [--light day|night|both] [--size 900]
Writes <outdir>/{front,q45,side,back,top}-{day,night}.png (transparent film, so the alpha is the silhouette for
compare_character.py) and <outdir>/sheet-<light>.png (four views side by side).
The face is NOT in these renders (it is drawn by the app's shader); use tools/charlab.mjs for the final look with faces."""
import bpy, sys, math, os
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "..", "tools", "blender")); from common import nodes, plain
from mathutils import Vector
a = sys.argv[sys.argv.index("--") + 1:]
GLB, OUT = plain(a[0]), a[1]; opt = dict(zip(a[2::2], a[3::2])); HAIR = int(opt.get("--hair", 0)); SIZE = int(opt.get("--size", 900))
LIGHTS = ["day", "night"] if opt.get("--light", "both") == "both" else [opt["--light"]]
os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=GLB)
P = {o.name: o for o in bpy.data.objects if o.type == "MESH"}
if opt.get("--hairglb"):   # try a generated hair (head-local GLB from the Higgsfield pipeline) in place of hair<N>
    bpy.ops.import_scene.gltf(filepath=opt["--hairglb"]); g = [o for o in bpy.context.selected_objects if o.type == "MESH"][0]
    g.data.transform(g.matrix_world); g.matrix_world.identity(); P["hair%d" % HAIR].hide_render = True; P["hair%d" % HAIR] = g
    for x in bpy.context.selected_objects: x.hide_render = True
ex = P["head"]; LEG = float(ex.get("ff_leg", .4)); LT = LEG + .06; T = LT - .40
def mat(name, col, rough=.78):
    m = bpy.data.materials.new(name); nodes(m); b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*col, 1); b.inputs["Roughness"].default_value = rough
    if "Specular IOR Level" in b.inputs: b.inputs["Specular IOR Level"].default_value = .25
    # multiply by the baked AO vertex colours
    va = m.node_tree.nodes.new("ShaderNodeVertexColor"); mix = m.node_tree.nodes.new("ShaderNodeMix"); mix.data_type = "RGBA"; mix.blend_type = "MULTIPLY"
    mix.inputs["Factor"].default_value = 1; mix.inputs[6].default_value = (*col, 1)
    m.node_tree.links.new(va.outputs["Color"], mix.inputs[7]); m.node_tree.links.new(mix.outputs[2], b.inputs["Base Color"]); return m
def srgb(h): h = h.lstrip("#"); return tuple((int(h[i:i+2], 16)/255)**2.2 for i in (0, 2, 4))
SOLE = None
SKIN, HAIRC, CLOTH, PANTS, SHOE = (mat(n, srgb(c), r) for n, c, r in (("skin", "#F5C99F", .7), ("hair", "#8B583C", .8), ("cloth", "#82945E", .95), ("pants", "#E8D3B4", .85), ("shoe", "#79523D", .75)))
SOLE = mat("sole", srgb("#F1E4CC"), .9)
root = bpy.data.objects.new("char", None); bpy.context.collection.objects.link(root)
def place(name, m, loc, rot=(0, 0, 0), scl=(1, 1, 1)):
    src = P[name]; o = bpy.data.objects.new(name + "_i", src.data); bpy.context.collection.objects.link(o)
    o.data.materials.clear(); o.data.materials.append(m); o.location = loc; o.rotation_euler = rot; o.scale = scl; o.parent = root; return o
# glTF import converts back to Blender Z-up with the face toward +Y; parts sit relative to their own origins
place("body", CLOTH, (0, 0, T)); place("hips", PANTS, (0, 0, T))
place("head", SKIN, (0, .035, 1.23 + T))
if HAIR >= 0: place("hair%d" % HAIR, HAIRC, (0, .035, 1.23 + T))   # --hair -1: bald base for generated hair
for s in (-1, 1):
    th = s*.52; ax, az = s*.19, .87 + T
    place("arm", CLOTH, (ax, 0, az), rot=(0, -th, 0))
    place("hand", SKIN, (ax + math.sin(th)*.365, 0, az - math.cos(th)*.365), scl=((-1 if s < 0 else 1), 1, 1))
    place("leg", PANTS, (s*.085, 0, LT)); place("shoe", SHOE, (s*.085, .02, 0))
    if "sole" in P: place("sole", SOLE, (s*.085, .02, 0))
for n, o in P.items(): o.hide_render = True; o.hide_set(True)
sc = bpy.context.scene; ENG = [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items]
if sys.platform.startswith("linux") and not os.path.exists("/dev/dri"):   # no graphics card: EEVEE would abort, Cycles on the CPU works
    sc.render.engine = "CYCLES"; sc.cycles.device = "CPU"; sc.cycles.samples = 32; sc.cycles.use_denoising = False
else: sc.render.engine = "BLENDER_EEVEE_NEXT" if "BLENDER_EEVEE_NEXT" in ENG else "BLENDER_EEVEE"
sc.render.film_transparent = True; sc.render.resolution_x = sc.render.resolution_y = SIZE; sc.view_settings.view_transform = "Standard"
bpy.context.view_layer.update()
import mathutils
bb = [o.matrix_world @ Vector(c) for o in root.children for c in o.bound_box]; zmax = max(v.z for v in bb)
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); bpy.context.collection.objects.link(cam); sc.camera = cam
cam.data.type = "ORTHO"; cam.data.ortho_scale = zmax*1.15
world = bpy.data.worlds.new("w"); sc.world = world; nodes(world); bg = world.node_tree.nodes["Background"]
def light(kind):
    for o in [o for o in bpy.data.objects if o.type == "LIGHT"]: bpy.data.objects.remove(o)
    def L(t, e, loc, col):
        l = bpy.data.objects.new(t, bpy.data.lights.new(t, "SUN" if t == "sun" else "AREA")); l.data.energy = e; l.data.color = col
        bpy.context.collection.objects.link(l); l.location = loc; l.rotation_euler = (Vector((0, 0, zmax/2)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        if t != "sun": l.data.size = 3
    if kind == "day":
        bg.inputs[0].default_value = (.75, .85, .95, 1); bg.inputs[1].default_value = .9
        L("sun", 3.5, (2, -4, 6), (1, .96, .9)); L("fill", 60, (-3, -3, 2), (.9, .95, 1))
    else:
        bg.inputs[0].default_value = (.12, .1, .22, 1); bg.inputs[1].default_value = .7
        L("key", 120, (2.5, -3, 3), (1, .78, .55)); L("rim", 90, (-2, 3, 3), (.6, .6, 1))
VIEWS = {"front": 0, "q45": 45, "side": 90, "back": 180}
for kind in LIGHTS:
    light(kind); files = []
    for v, az in list(VIEWS.items()) + [("top", None)]:
        if az is None:
            cam.location = (0, 1.2, zmax + 4); cam.rotation_euler = (math.radians(-15), 0, math.radians(180))
        else:
            r = math.radians(az); cam.location = (math.sin(r)*10, math.cos(r)*10, zmax/2); cam.rotation_euler = (math.radians(90), 0, math.pi - r)
        sc.render.filepath = os.path.join(OUT, f"{v}-{kind}.png"); bpy.ops.render.render(write_still=True); files.append(sc.render.filepath)
    # contact sheet of the four turnaround views
    imgs = [bpy.data.images.load(f) for f in files[:4]]; W = SIZE
    sheet = bpy.data.images.new("sheet", W*4, W, alpha=True); import numpy as np
    buf = np.zeros((W, W*4, 4), np.float32)
    for i, im in enumerate(imgs): buf[:, i*W:(i+1)*W] = np.array(im.pixels[:], np.float32).reshape(W, W, 4)
    sheet.pixels[:] = buf.ravel(); sheet.filepath_raw = os.path.join(OUT, f"sheet-{kind}.png"); sheet.file_format = "PNG"; sheet.save()
print("RENDERED", OUT)
