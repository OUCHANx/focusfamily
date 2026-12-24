# How high does every hat sit on every hair style? Reads tools/build/chibi.glb, lets each hat of the closet sink on each hair until it just covers it,
# writes the table HAT_SIT into js/chibi.js and draws a contact sheet (rows: hats and glasses, columns: hair styles).
# Run: sh tools/blender/run.sh tools/blender/hatfit.py tools/build/chibi.glb js/chibi.js [sheet.png] [yaw in degrees]
# In the file: x to the side, y forward (face), z up, origin = centre of the head.
import bpy, sys, os, re, math, json
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from common import material, nodes
a = sys.argv[sys.argv.index("--")+1:]; SRC, JS = a[0], a[1]; PNG = a[2] if len(a) > 2 else None; YAW = float(a[3]) if len(a) > 3 else 30
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=SRC)
js = open(JS).read()
HATS, GLASSES, HAIRS = ["beret", "knit", "straw", "crown"], ["round", "star"], [f"hair{i}" for i in range(13)]
def raw(name):
    o = bpy.data.objects[name]; me = o.data; me.calc_loop_triangles()
    v = np.array([(o.matrix_world @ p.co)[:] for p in me.vertices])
    return v, [t.vertices[:] for t in me.loop_triangles]
hair = {h: raw(h) for h in HAIRS}; hat = {h: raw("wear_" + h) for h in HATS}
# A corner of the hair pokes through when the shell of the hat lies between it and the middle of the head. A bun or a tail at the back (hair3, hair11) may stick out.
# Of all places without poking hair the lowest one is taken, and of those the one that is moved back least.
MID = Vector((0, -.05, .1)); UPS, BACKS = [i*.005 for i in range(0, 37)], [0, .015, .03, .045, .06, -.02, -.04]
def pokes(top, hv, up, back, allow, deep=.005):
    n = 0
    for p in hv:
        q = Vector((p[0], p[1] + back, p[2] - up)); d = MID - q; hit = top.ray_cast(q, d.normalized(), d.length)[3]
        if hit is not None and hit > deep:
            n += 1
            if n > allow: return False
    return True
table, rng, dense = {}, np.random.default_rng(1), {}
for s in HAIRS:   # corners and four points inside every triangle
    v, f = hair[s]; p = np.concatenate([v] + [(v[np.array(f)]*rng.dirichlet((1, 1, 1), len(f))[:, :, None]).sum(1) for _ in range(4)]); p = p[p[:, 2] > .13]
    dense[s] = p[p[:, 1] > -.16] if s in ("hair3", "hair11") else p
for h in HATS:
    v, f = hat[h]; row = []
    # only the side that is seen counts: hair may push into the underside of a beret or a brim
    f = [q for q in f if (Vector(v[q[1]]) - Vector(v[q[0]])).cross(Vector(v[q[2]]) - Vector(v[q[0]])).normalized().z > -.05]
    top = BVHTree.FromPolygons([tuple(p) for p in v], f)
    for s in HAIRS:
        hv = hair[s][0]; hv = hv[hv[:, 2] > .13]
        if s in ("hair3", "hair11"): hv = hv[hv[:, 1] > -.16]
        best = None
        for back in BACKS:
            for up in UPS:
                if best and up + abs(back)*.4 >= best[0]: break
                if pokes(top, hv, up, back, len(hv)*.004): best = (up + abs(back)*.4, up, back); break
        up, back = best[1:] if best else (.15, .03)
        if h in ("beret", "straw"):   # closed on top and seen from behind: here also the hair between the corners must stay inside
            while pokes(top, dense[s], up, back, 0, .003) is False and up < .2: up += .005
        row.append([round(up, 3), round(back, 3)])
    table[h] = row
    print("HAT", f"  {h}: {json.dumps(row)},", flush=True)
js = re.sub(r"(export const HAT_SIT = \{\n).*?(\n\};)", lambda m: m[1] + ",\n".join(f"  {h}: {json.dumps(r)}" for h, r in table.items()) + m[2], js, flags=re.S); open(JS, "w").write(js)
if PNG:
    sit = re.search(r"HAT_SIT = (\{.*?\});", js, re.S); SIT = json.loads(re.sub(r"(\w+):", r'"\1":', re.sub(r"/\*.*?\*/", "", sit.group(1)))) if sit else {}
    col = lambda h: tuple(((int(h[i:i+2], 16)/255)**2.2) for i in (1, 3, 5))
    C = dict(beret="#c8553d", knit="#4a7ac8", straw="#e8cf8a", crown="#f2c14e", round="#2a2a33", star="#ff8ad0"); skin = material("skin", col("#F2BD90"), .8); hm = material("hair", col("#a8743e"), .75)
    src = {n: bpy.data.objects[n].data for n in ["head", "body"] + HAIRS + ["wear_" + k for k in C]}
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    def place(me, m, loc, up=0, back=0):
        me = me.copy(); me.materials.clear(); me.materials.append(m); o = bpy.data.objects.new("x", me); bpy.context.collection.objects.link(o)
        for p in me.vertices: p.co = (p.co.x, p.co.y - back, p.co.z + up)
        o.location = loc; o.rotation_euler.z = math.radians(YAW) + math.pi; return o
    rows = HATS + GLASSES
    for j, k in enumerate(rows):
        wm = material(k, col(C[k]), .8)
        for i, h in enumerate(HAIRS):
            L = (i*1.25, 0, -j*1.35); place(src["head"], skin, L); place(src[h], hm, L)
            place(src["wear_" + k], wm, L, *(SIT.get(k) or [[0, 0]]*13)[i])
    sc = bpy.context.scene; cam = bpy.data.objects.new("c", bpy.data.cameras.new("c")); sc.collection.objects.link(cam); sc.camera = cam
    cam.data.type = "ORTHO"; cam.data.ortho_scale = 13*1.25; cam.location = (6*1.25, -30, -2.5*1.35 + 5.2); cam.rotation_euler = (math.radians(80), 0, 0)
    sc.world = bpy.data.worlds.new("w"); b = nodes(sc.world).nodes["Background"].inputs; b[0].default_value = (.55, .62, .75, 1); b[1].default_value = .9
    s = bpy.data.objects.new("s", bpy.data.lights.new("s", "SUN")); s.data.energy = 2.6; s.rotation_euler = (math.radians(50), math.radians(-25), 0); sc.collection.objects.link(s)
    sc.render.engine = "CYCLES"; sc.cycles.device = "CPU"; sc.cycles.samples = 16; sc.cycles.use_denoising = False; sc.render.threads_mode = "FIXED"; sc.render.threads = 2
    sc.render.resolution_x, sc.render.resolution_y = 2210, 1430; sc.render.filepath = PNG; bpy.ops.render.render(write_still=True); print("PICTURE", PNG)
