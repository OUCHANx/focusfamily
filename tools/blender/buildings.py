# Focusfamily landmark buildings, modelled from scratch (chunky, low, big roof/door, readable at a glance).
# Run: Blender -b -P tools/blender/buildings.py -- assets/buildings.glb [preview.png]
# Blender Z-up; the front faces -Y (= three.js +Z). Origin at ground centre. Units = town metres.
import bpy, sys, math, bmesh
argv = sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []
OUT = argv[0] if argv else "/tmp/b.glb"; PNG = argv[1] if len(argv) > 1 else None
bpy.ops.wm.read_factory_settings(use_empty=True)
MATS = {}
def mat(name, hexc, rough=.8, emit=0.0):
    if name in MATS: return MATS[name]
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]
    c = tuple(int(hexc[i:i+2], 16)/255 for i in (1, 3, 5)); lin = tuple(((v+.055)/1.055)**2.4 if v > .04045 else v/12.92 for v in c)
    b.inputs["Base Color"].default_value = (*lin, 1); b.inputs["Roughness"].default_value = rough
    if emit: b.inputs["Emission Color"].default_value = (*lin, 1); b.inputs["Emission Strength"].default_value = emit
    MATS[name] = m; return m
def put(o, m):
    o.data.materials.clear(); o.data.materials.append(m); return o
def bev(o, w, seg=3):
    if w <= 0: return o
    md = o.modifiers.new("b", "BEVEL"); md.width = w; md.segments = seg; md.limit_method = "NONE"
    bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier="b"); bpy.ops.object.shade_smooth(); return o
def cube(w, d, h, x=0, y=0, z=0, m=None, b=.08, seg=3):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z + h/2)); o = bpy.context.object; o.scale = (w, d, h)
    bpy.ops.object.transform_apply(scale=True); bev(o, min(b, min(w, d, h)*.45), seg); return put(o, m) if m else o
def cyl(r1, r2, h, x=0, y=0, z=0, m=None, v=24, b=.05, rot=None):
    bpy.ops.mesh.primitive_cone_add(vertices=v, radius1=r1, radius2=r2, depth=h, location=(x, y, z + h/2)); o = bpy.context.object
    if rot: o.rotation_euler = rot; bpy.ops.object.transform_apply(rotation=True)
    bev(o, min(b, h*.4), 2); bpy.ops.object.shade_smooth(); return put(o, m) if m else o
def ball(r, x, y, z, sx=1, sy=1, sz=1, m=None, seg=20):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=(x, y, z), segments=seg, ring_count=seg//2); o = bpy.context.object
    o.scale = (sx, sy, sz); bpy.ops.object.transform_apply(scale=True); bpy.ops.object.shade_smooth(); return put(o, m) if m else o
def half_ball(r, x, y, z, sz=1, m=None):
    o = ball(r, x, y, z, 1, 1, sz, m)
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.bisect_plane(bm, geom=bm.verts[:]+bm.edges[:]+bm.faces[:], plane_co=(x, y, z), plane_no=(0, 0, -1), clear_outer=True)
    bmesh.ops.contextual_create(bm, geom=[e for e in bm.edges if e.is_boundary]); bm.to_mesh(o.data); bm.free(); return o
def arch(w, h, d, x, y, z, m):  # door/window: box + half disc on top, front face toward -Y
    r = w/2; a = cube(w, d, h - r, x, y, z, m, b=.04)
    t = cyl(r, r, d, x, y + d/2, z + h - r, m, v=24, b=.03, rot=(math.radians(90), 0, 0)); return [a, t]
def tri(w, h, d, x, y, z, m):
    bm = bmesh.new(); vs = [bm.verts.new(c) for c in [(-w/2, -d/2, 0), (w/2, -d/2, 0), (0, -d/2, h), (-w/2, d/2, 0), (w/2, d/2, 0), (0, d/2, h)]]
    for f in [(0, 1, 2), (5, 4, 3), (0, 3, 4, 1), (1, 4, 5, 2), (2, 5, 3, 0)]: bm.faces.new([vs[i] for i in f])
    me = bpy.data.meshes.new("t"); bm.normal_update(); bm.to_mesh(me); o = bpy.data.objects.new("t", me); bpy.context.collection.objects.link(o)
    o.location = (x, y, z); bpy.context.view_layer.objects.active = o; bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.ops.object.transform_apply(location=True)
    return put(bev(o, .14, 3), m)
def group(name, objs):
    e = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(e)
    for o in objs: o.parent = e
    return e

cream, stone, teal, wood, glow, gold, dark, brick, roofR, white, pink, green, navy = (mat("cream", "#f2e6cf"), mat("stone", "#cfc3ac"), mat("teal", "#4f8a7a", .45),
  mat("wood", "#7a4a2e", .7), mat("glow", "#ffcf86", .5, 1.1), mat("gold", "#e0b050", .4), mat("dark", "#3a2f3a"), mat("brick", "#b65a44", .9), mat("roofR", "#c8553d", .7),
  mat("white", "#f4efe6"), mat("pink", "#f4b3c8"), mat("green", "#4f8a4f", .8), mat("navy", "#3d4a6a", .6))
B = {}

# ---- Central Library: squat hall, chunky portico, big dome, giant book sign ----
p = []
p.append(cube(14.5, 9.5, .7, m=stone, b=.25))                                   # plinth
for k in range(3): p.append(cube(5.5 - k*.0, 1.2, .25, 0, -5.0 - k*.0 + .2 - k*.55, .7 - (k+1)*.23, stone, b=.1))  # front steps
p.append(cube(12.5, 7.5, 4.2, 0, .3, .7, cream, b=.45))                         # hall
p.append(cube(13.2, 8.2, .55, 0, .3, 4.85, stone, b=.22))                       # cornice
for x in (-3.9, -1.3, 1.3, 3.9):                                                # four chunky columns
    p.append(cyl(.62, .62, .35, x, -4.3, .7, stone, b=.1)); p.append(cyl(.48, .42, 3.4, x, -4.3, 1.05, white, b=.08)); p.append(cyl(.66, .66, .35, x, -4.3, 4.45, stone, b=.1))
p.append(cube(10.4, 1.8, .55, 0, -4.15, 4.8, cream, b=.2))                       # portico beam
p.append(tri(10.8, 2.0, 1.8, 0, -4.15, 5.35, cream))                             # pediment
p.append(cube(9.8, 1.3, .15, 0, -4.1, 5.35, stone, b=.06))
p += arch(2.6, 3.4, .35, 0, -3.55, .7, wood)                                     # big arched door
p.append(ball(.13, .55, -3.75, 2.0, m=gold)); p.append(ball(.13, -.55, -3.75, 2.0, m=gold))
for x in (-5.0, 5.0): p += arch(1.6, 2.6, .2, x, -3.55, 1.6, glow)               # tall arched windows
for x in (-5.0, 5.0): p.append(cube(2.0, .5, .2, x, -3.7, 1.45, stone, b=.08))
p.append(cyl(3.3, 3.3, 1.2, 0, .8, 5.3, cream, v=40, b=.2))                      # drum
for k in range(10):
    a = k/10*math.tau; p.append(cube(.5, .2, .8, math.sin(a)*3.3, .8 - math.cos(a)*3.3, 5.5, glow, b=.06))
p.append(half_ball(3.5, 0, .8, 6.45, sz=.85, m=teal))                            # dome
p.append(cyl(.5, .5, .9, 0, .8, 9.25, glow, v=16)); p.append(cyl(.75, .1, .7, 0, .8, 10.1, teal, v=16)); p.append(ball(.18, 0, .8, 10.9, m=gold))
# giant book sign above the door: three stacked books
for i, (c, w) in enumerate([("#c8553d", 2.4), ("#3d4a6a", 2.2), ("#e0b050", 2.0)]):
    bk = cube(w, .9, .38, 0, -5.15, 5.6 + i*.4, mat("bk"+c, c, .6), b=.1); bk.rotation_euler.z = (-.12, .1, -.05)[i]; p.append(bk)
    p.append(cube(w*.94, .82, .3, 0, -5.19, 5.64 + i*.4, white, b=.06))
B["library"] = group("library", p)

# ---- School: two-storey block, centre clock tower with soft spire, big round clock ----
p = []
p.append(cube(18, 6.5, 6.8, m=white, b=.35))
p.append(cube(18.6, 7.1, .45, 0, 0, 6.8, stone, b=.18))
for fl in range(2):
    for k in range(10):
        x = -7.6 + k*1.69
        if abs(x) < 1.6: continue
        p.append(cube(1.15, .2, 1.5, x, -3.28, 1.2 + fl*2.9, glow, b=.05)); p.append(cube(1.4, .3, .18, x, -3.36, 1.05 + fl*2.9, stone, b=.06))
p.append(cube(4, 4, 10.5, 0, -.3, 0, white, b=.3))
p.append(cube(4.5, 4.5, .45, 0, -.3, 10.5, stone, b=.18))
bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=3.3, radius2=0, depth=3.2, location=(0, -.3, 12.55), rotation=(0, 0, math.radians(45)))
sp = bpy.context.object; bev(sp, .25, 3); put(sp, navy); p.append(sp); p.append(ball(.25, 0, -.3, 14.25, m=gold))
p.append(cyl(1.35, 1.35, .25, 0, -2.35, 8.0, white, v=40, rot=(math.radians(90), 0, 0))); p.append(cyl(1.5, 1.5, .18, 0, -2.25, 8.0, gold, v=40, rot=(math.radians(90), 0, 0)))
p.append(cube(.14, .1, .9, 0, -2.5, 8.0, dark, b=.03)); hand = cube(.12, .1, .7, 0, -2.5, 8.0, dark, b=.03); hand.rotation_euler.y = math.radians(-50); p.append(hand)
p += arch(2.2, 3.0, .3, 0, -3.3, 0, wood)
p.append(cube(3.4, 1.4, .25, 0, -3.8, 3.05, stone, b=.1))                          # canopy
B["school"] = group("school", p)

# ---- Cafe Bloom: cute flower café with a scalloped pink awning and a big flower sign ----
p = []
p.append(cube(8, 6, 4.2, m=white, b=.35))
p.append(cube(8.6, 6.6, .4, 0, 0, 4.2, mat("mint", "#bfe0cf", .6), b=.16))
for x in (-2.6, 0, 2.6): p += arch(1.8, 2.6, .25, x, -2.95, .5, glow)
for k in range(9):
    x = -3.6 + k*.9; p.append(ball(.48, x, -3.35, 3.35, 1, .55, .55, m=pink if k % 2 == 0 else white))
p.append(cube(8.2, .9, .2, 0, -3.25, 3.35, pink, b=.08))
for k in range(6):  # flower sign on the roof
    a = k/6*math.tau; p.append(ball(.45, math.cos(a)*.7, -2.9, 5.6 + math.sin(a)*.7, 1, .4, 1, m=pink))
p.append(ball(.42, 0, -3.05, 5.6, 1, .5, 1, m=mat("yel", "#e0b050", .5)))
p.append(cube(.15, .15, 1.0, 0, -2.6, 4.6, green, b=.05))
for x in (-3.4, 3.4): p.append(cyl(.45, .35, .7, x, -3.6, 0, brick, v=16)); p.append(ball(.55, x, -3.6, 1.0, m=green))
B["bloom"] = group("bloom", p)

for o in bpy.data.objects: o.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", use_selection=True, export_apply=True)
print("EXPORTED", OUT, {k: len(v.children) for k, v in B.items()})
if PNG:
    for i, (k, g) in enumerate(B.items()): g.location.x = (i - 1) * 21
    cam = bpy.data.cameras.new("c"); co = bpy.data.objects.new("c", cam); bpy.context.collection.objects.link(co)
    co.location = (8, -46, 24); co.rotation_euler = (math.radians(64), 0, math.radians(10)); cam.lens = 38; bpy.context.scene.camera = co
    sun = bpy.data.lights.new("s", "SUN"); sun.energy = 3; so = bpy.data.objects.new("s", sun); so.rotation_euler = (math.radians(50), math.radians(-20), math.radians(-30)); bpy.context.collection.objects.link(so)
    sc = bpy.context.scene; sc.render.engine = "BLENDER_EEVEE_NEXT" if "BLENDER_EEVEE_NEXT" in [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items] else "BLENDER_EEVEE"
    sc.world = bpy.data.worlds.new("w"); sc.world.use_nodes = True; sc.world.node_tree.nodes["Background"].inputs[0].default_value = (.12, .14, .25, 1)
    sc.render.resolution_x, sc.render.resolution_y = 1600, 700; sc.render.filepath = PNG; bpy.ops.render.render(write_still=True)
