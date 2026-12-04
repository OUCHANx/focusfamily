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
    bpy.ops.object.transform_apply(scale=True); bev(o, min(b, min(w, d, h)*.45), 1 if min(w, d, h) < .32 else seg); return put(o, m) if m else o   # small pieces: one bevel step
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
def window(w, h, x, y, z, frame, pane, arched=True, d=.22, bars=(1, 2)):
    """Lit pane with a thick raised frame, crossbars and a sill; front toward -Y, (x, z) = bottom centre, y = wall face."""
    t = .14; out = []
    if arched:
        out += arch(w + t*2, h + t, d, x, y, z - .02, frame); out += arch(w, h, d, x, y - .09, z + .06, pane); top = h - .12
    else:
        out.append(cube(w + t*2, d, h + t*2, x, y, z - t, frame, b=.07)); out.append(cube(w, d, h, x, y - .09, z, pane, b=.05)); top = h
    for k in range(bars[0]): out.append(cube(.09, .1, top, x + w*((k + 1)/(bars[0] + 1) - .5), y - .19, z + .04, frame, b=.03))
    for k in range(bars[1]): out.append(cube(w, .1, .09, x, y - .19, z + h*(k + 1)/(bars[1] + 1) - .04, frame, b=.03))
    out.append(cube(w + t*4, .44, .16, x, y - .14, z - .2, frame, b=.06)); return out
def door(w, h, x, y, z, m, frame, knob):
    """Arched door: thick frame, vertical planks, iron-like bands and a round knob."""
    out = arch(w + .36, h + .18, .3, x, y, z, frame) + arch(w, h, .3, x, y - .1, z, m)
    n = max(3, round(w/.42))
    for k in range(1, n): out.append(cube(.045, .06, h - w*.3, x - w/2 + w*k/n, y - .26, z + .06, frame, b=.02))
    for zz in (.5, h*.55): out.append(cube(w*.9, .06, .12, x, y - .28, z + zz, frame, b=.03))
    out.append(ball(.1, x + w*.32, y - .33, z + h*.42, m=knob)); return out
def tiles(w, d, h, x, y, z, m, m2, rows=5, over=.5):
    """Two pitched sides of overlapping tile rows with scalloped ends and a ridge roll (ridge along X, same size as gable)."""
    out = []; W, D = w + over*2, d/2 + over; L = math.hypot(D, h); ang = math.atan2(h, D)
    for s in (-1, 1):
        for r in range(rows):
            u = (r + .5)/rows; cy = s*D*(1 - u); cz = h*u + .2 + .02*r
            n = max(6, round(W/.95))
            for k in range(n):
                t = cube(W/n*.96, L/rows*1.28, .17, 0, 0, -.085, m2 if (k*7 + r*3) % 5 == 0 else m, b=.07, seg=2)
                t.rotation_euler = (-s*ang*.97 if s > 0 else ang*.97, 0, 0); t.location = (x - W/2 + W*(k + .5)/n, y + cy, z + cz); out.append(t)
    out.append(cyl(.24, .24, W + .1, x, y, z + h + .28 - (W + .1)/2, m2, v=14, b=.08, rot=(0, math.radians(90), 0)))
    return out
def lantern(x, y, z, metal, pane):
    return [cube(.1, .42, .1, x, y + .1, z + .62, metal, b=.03), cyl(.2, .06, .18, x, y - .1, z + .5, metal, v=8, b=.03), cube(.26, .26, .4, x, y - .1, z + .1, pane, b=.06), cube(.32, .32, .08, x, y - .1, z + .04, metal, b=.03)]
def planter(w, x, y, z, box, leaf, petals):
    out = [cube(w, .42, .3, x, y, z, box, b=.07)]; n = max(3, round(w/.3))
    for k in range(n):
        px = x - w/2 + w*(k + .5)/n; out.append(ball(.18, px, y, z + .34, 1, .9, .8, m=leaf, seg=10)); out.append(ball(.1, px + .05, y - .12, z + .44, m=petals[k % len(petals)], seg=8))
    return out
def chimney(x, y, z, h, body, cap):
    return [cube(.9, .9, h, x, y, z, body, b=.08), cube(1.15, 1.15, .24, x, y, z + h, cap, b=.07), cyl(.24, .2, .4, x, y, z + h + .22, cap, v=12, b=.05)]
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
p += door(2.6, 3.4, 0, -3.55, .7, wood, mat("woodD", "#573320", .75), gold)          # big arched door
for x in (-5.0, 5.0): p += window(1.6, 2.6, x, -3.55, 1.7, stone, glow, bars=(1, 2))  # tall arched windows
for sx in (-1, 1):                                                              # side windows, quoins, plinth band, lanterns, planters
    for yy in (-1.6, 1.0, 3.0):
        for o in window(1.2, 2.3, 0, 0, 1.8, stone, glow, bars=(1, 2)):
            o.matrix_world = __import__("mathutils").Matrix.Translation((sx*6.25, yy + .3, 0)) @ __import__("mathutils").Matrix.Rotation(sx*math.radians(90), 4, "Z") @ o.matrix_world; p.append(o)
    for k in range(5): p.append(cube(.5 if k % 2 else .7, .22, .62, sx*(6.1 if k % 2 else 6.0), -3.5, .95 + k*.78, stone, b=.08))
    p += lantern(sx*2.2, -3.75, 2.6, dark, glow); p += planter(1.9, sx*5.0, -4.2, .72, mat("woodD", "#573320", .75), green, [pink, white, gold])
p.append(cube(12.9, 7.9, .35, 0, .3, .7, stone, b=.12))                          # plinth band
for k in range(15): p.append(cube(.42, .4, .3, -6.0 + k*.857, -3.75, 4.62, stone, b=.07))   # dentils under the cornice
for x in (-3.9, -1.3, 1.3, 3.9):                                                # fluting
    for a in range(7):
        an = math.pi + a/6*math.pi; p.append(cyl(.05, .045, 3.2, x + math.cos(an)*.46, -4.3 + math.sin(an)*.46, 1.15, cream, v=6, b=.02))
p.append(cyl(3.3, 3.3, 1.2, 0, .8, 5.3, cream, v=40, b=.2))                      # drum
for k in range(10):
    a = k/10*math.tau; p.append(cube(.5, .2, .8, math.sin(a)*3.3, .8 - math.cos(a)*3.3, 5.5, glow, b=.06))
p.append(half_ball(3.5, 0, .8, 6.45, sz=.85, m=teal))                            # dome with ribs and a base ring
p.append(cyl(3.72, 3.6, .34, 0, .8, 6.3, stone, v=40, b=.12))
for k in range(12):   # slim ribs that lie on the dome
    an = k/12*math.tau
    for j in range(8):
        el = math.radians(4 + j*10.5); R = 3.5
        c = cube(.2, .1, R*.2, 0, 0, -R*.1, mat("tealD", "#3d7062", .5), b=.03)
        c.rotation_euler = (math.radians(0) - el, 0, an + math.pi/2); c.location = (math.cos(an)*R*math.cos(el), .8 + math.sin(an)*R*math.cos(el), 6.45 + R*.85*math.sin(el)); p.append(c)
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
for x in (-2.6, 2.6): p += window(1.7, 2.3, x, -2.95, .75, white, glow, bars=(1, 2)); p += planter(1.9, x, -3.45, .22, mat("bloomBox", "#d58aa4", .7), green, [pink, white, mat("yel", "#e0b050", .5)])
p += door(1.5, 2.6, 0, -2.95, .05, mat("bloomDoor", "#e79ab5", .7), white, gold)
p.append(cube(8.3, 6.3, .5, m=mat("bloomBase", "#e6cfd4", .8), b=.14)); p.append(cube(8.9, 6.9, .16, 0, 0, 4.16, white, b=.06))
p += lantern(-1.35, -3.2, 2.1, dark, glow); p += lantern(1.35, -3.2, 2.1, dark, glow)
for k in range(2): p.append(cube(2.2 - k*.3, .5, .14, 0, -3.4 - .25 + k*.25, k*.14, stone, b=.06))
for sx in (-1, 1):
    for o in window(1.5, 1.7, 0, 0, 1.4, white, glow, arched=False):
        o.matrix_world = __import__("mathutils").Matrix.Translation((sx*4.0, 0, 0)) @ __import__("mathutils").Matrix.Rotation(sx*math.radians(90), 4, "Z") @ o.matrix_world; p.append(o)
    for k in range(6): p.append(ball(.3, sx*4.1, -2.4 + k*.2*(k % 3), .6 + k*.62, .5, 1, 1, m=green, seg=8)); p.append(ball(.12, sx*4.28, -2.3 + k*.2*(k % 3), .7 + k*.62, m=pink, seg=8))   # climbing roses
for k in range(9):
    x = -3.6 + k*.9; p.append(ball(.48, x, -3.35, 3.35, 1, .55, .55, m=pink if k % 2 == 0 else white))
p.append(cube(8.2, .9, .2, 0, -3.25, 3.35, pink, b=.08))
for k in range(6):  # flower sign on the roof
    a = k/6*math.tau; p.append(ball(.45, math.cos(a)*.7, -2.9, 5.6 + math.sin(a)*.7, 1, .4, 1, m=pink))
p.append(ball(.42, 0, -3.05, 5.6, 1, .5, 1, m=mat("yel", "#e0b050", .5)))
p.append(cube(.15, .15, 1.0, 0, -2.6, 4.6, green, b=.05))
for x in (-3.4, 3.4): p.append(cyl(.45, .35, .7, x, -3.6, 0, brick, v=16)); p.append(ball(.55, x, -3.6, 1.0, m=green))
B["bloom"] = group("bloom", p)


roofD, brown, glass, tan, black, red = (mat("roofD", "#4a3028", .7), mat("brown", "#a8784a", .8), mat("glass", "#bfe8d0", .2), mat("tan", "#d0a070", .85), mat("black", "#2a2530", .6), mat("red", "#c8553d", .7))
def gable(w, d, h, x, y, z, m, over=.5):  # puffy gable roof, ridge along X
    bm = bmesh.new(); W, D = w/2 + over, d/2 + over
    vs = [bm.verts.new(c) for c in [(-W, -D, 0), (W, -D, 0), (W, 0, h), (-W, 0, h), (-W, D, 0), (W, D, 0)]]
    for f in [(0, 1, 2, 3), (3, 2, 5, 4), (0, 3, 4), (1, 5, 2), (0, 4, 5, 1)]: bm.faces.new([vs[i] for i in f])
    me = bpy.data.meshes.new("g"); bm.normal_update(); bm.to_mesh(me); o = bpy.data.objects.new("g", me); bpy.context.collection.objects.link(o)
    o.location = (x, y, z); bpy.context.view_layer.objects.active = o; bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.ops.object.transform_apply(location=True)
    s2 = o.modifiers.new("s", "SOLIDIFY"); s2.thickness = .3; bpy.ops.object.modifier_apply(modifier="s"); return put(bev(o, .12, 3), m)

# ---- Cafe Yoake: brick café, striped awning, coffee-cup sign ----
p = [cube(8, 6, 3.8, m=mat("brickW", "#c98a5a", .85), b=.3), gable(8, 6, 2.0, 0, 0, 3.8, roofD)]
p += tiles(8, 6, 2.0, 0, 0, 3.8, mat("tileA", "#6a4232", .75), mat("tileB", "#7d5240", .75))
p += chimney(2.4, 1.3, 4.3, 2.0, mat("brickD", "#9a5f40", .9), stone)
for x in (-2.6, 2.6): p += window(1.6, 1.9, x, -2.95, .8, mat("woodD", "#573320", .75), glow, bars=(1, 2)); p += planter(1.8, x, -3.4, .3, mat("woodD", "#573320", .75), green, [red, white])
p += door(1.4, 2.5, 0, -2.95, .05, wood, mat("woodD", "#573320", .75), gold)
p.append(cube(8.3, 6.3, .55, m=stone, b=.14)); p += lantern(-1.25, -3.2, 1.9, black, glow); p += lantern(1.25, -3.2, 1.9, black, glow)
for r in range(5):                                                              # a few raised bricks so the wall is not flat
    for k in range(6): p.append(cube(.5, .1, .2, -3.5 + k*1.36 + (r % 2)*.5, -3.0, .8 + r*.62, mat("brickD", "#9a5f40", .9), b=.04)) if abs(-3.5 + k*1.36 + (r % 2)*.5) > 3.55 or r == 4 else None
for sx in (-1, 1):
    for o in window(1.4, 1.6, 0, 0, 1.3, mat("woodD", "#573320", .75), glow, arched=False):
        o.matrix_world = __import__("mathutils").Matrix.Translation((sx*4.0, 0, 0)) @ __import__("mathutils").Matrix.Rotation(sx*math.radians(90), 4, "Z") @ o.matrix_world; p.append(o)
for k in range(8): p.append(cube(1.0, 1.4, .18, -3.5 + k, -3.6, 2.95, red if k % 2 == 0 else white, b=.06))
p.append(cyl(.75, .6, 1.0, 2.9, -3.2, 5.0, white, v=20, rot=(math.radians(90), 0, 0))); p.append(cyl(.55, .55, .12, 2.9, -3.75, 5.0, mat("coffee", "#5a3523", .5), v=20, rot=(math.radians(90), 0, 0)))
bpy.ops.mesh.primitive_torus_add(major_radius=.35, minor_radius=.1, location=(3.75, -3.2, 5.0), rotation=(math.radians(90), 0, 0)); h = bpy.context.object; put(h, white); bpy.ops.object.shade_smooth(); p.append(h)
B["cafe"] = group("cafe", p)

# ---- Japanese study room: low wooden hall, deep tiled roof, sliding paper doors, noren ----
p = [cube(9, 7, .5, m=stone, b=.15), cube(8.2, 6.2, 3.0, 0, 0, .5, mat("plaster", "#efe4cc", .9), b=.2)]
for k in range(5): p.append(cube(1.4, .15, 2.2, -2.9 + k*1.45, -3.12, .7, mat("shoji", "#fff3dc", .6, .8), b=.03)); p.append(cube(.12, .25, 2.4, -3.62 + k*1.45, -3.15, .6, wood, b=.03))
p.append(cube(.12, .25, 2.4, 3.62, -3.15, .6, wood, b=.03))
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 4.4)); r = bpy.context.object; r.scale = (10.6, 8.6, 2.2); bpy.ops.object.transform_apply(scale=True)
bm = bmesh.new(); bm.from_mesh(r.data)
for v in bm.verts:
    if v.co.z > 4.4: v.co.x *= .62; v.co.y *= .35
bm.to_mesh(r.data); bm.free(); p.append(put(bev(r, .22, 3), mat("tile", "#3a3f4a", .6)))
for k in range(3): p.append(cube(.9, .08, 1.1, -1 + k*1.0, -3.4, 1.9, mat("noren", "#3d4a6a", .7), b=.03))
for x in (-4.6, 4.6): p.append(cyl(.28, .28, .6, x, -3.6, 2.2, glow, v=12)); p.append(cyl(.32, .2, .15, x, -3.6, 2.8, black, v=12))
B["wa"] = group("wa", p)

# ---- Observatory: round stone base, big white dome with a slit, little telescope ----
p = [cyl(4.0, 4.0, 3.2, 0, 0, 0, mat("obsStone", "#cfc3ac", .85), v=40, b=.3), cyl(4.3, 4.3, .4, 0, 0, 3.2, stone, v=40, b=.15)]
p.append(half_ball(3.7, 0, 0, 3.6, sz=.95, m=mat("dome", "#e6e9f2", .35)))
p.append(cube(1.0, 4.0, 3.2, 0, -1.6, 4.6, mat("slit", "#1d3654", .5), b=.2))
p.append(cyl(.35, .45, 2.0, 0, -2.2, 6.0, gold, v=16, rot=(math.radians(-55), 0, 0)))
p += arch(1.6, 2.4, .3, 0, -3.95, 0, wood)
for k in range(6):
    a2 = k/6*math.tau + .5
    if abs(math.sin(a2)) > .9: continue
    p.append(cube(.7, .2, 1.0, math.cos(a2)*4.0, math.sin(a2)*4.0, 1.4, glow, b=.06))
B["obs"] = group("obs", p)

# ---- Greenhouse: soft glass house with white frames and plants inside ----
p = [cube(9, 6, .4, m=stone, b=.12), cube(8.4, 5.4, 2.6, 0, 0, .4, glass, b=.3), gable(8.4, 5.4, 2.0, 0, 0, 3.0, glass, over=.15)]
for k in range(7): p.append(cube(.12, 5.6, 2.7, -3.6 + k*1.2, 0, .4, white, b=.04))
p.append(cube(8.6, .14, .14, 0, -2.75, 3.0, white, b=.04)); p.append(cube(8.6, .14, .14, 0, 2.75, 3.0, white, b=.04))
for k in range(9): p.append(ball(.6 + (k % 3)*.15, -3.4 + k*.85, (k % 2 - .5)*1.6, 1.1, m=green))
p += arch(1.4, 2.4, .2, 0, -2.8, .4, white)
B["green"] = group("green", p)

# ---- Rooftop terrace: a small apartment block with a lit rooftop deck, parasols and string lights ----
p = [cube(6, 6, 7.5, m=mat("apt", "#d8cbb0", .85), b=.3), cube(6.5, 6.5, .4, 0, 0, 7.5, stone, b=.15)]
for fl in range(2):
    for x in (-1.5, 1.5): p.append(cube(1.2, .2, 1.4, x, -3.05, 1.6 + fl*2.8, glow, b=.05)); p.append(cube(1.5, .5, .15, x, -3.25, 1.4 + fl*2.8, stone, b=.05))
p += arch(1.4, 2.2, .3, 0, -3.05, 0, wood)
for x in (-1.6, 1.6):
    p.append(cyl(.06, .06, 1.6, x, -.5, 7.9, white, v=8)); p.append(cyl(1.1, .05, .5, x, -.5, 9.4, red if x < 0 else mat("yel", "#e0b050", .5), v=10))
    p.append(cyl(.5, .5, .08, x, -.5, 8.6, white, v=16))
for k in range(4): p.append(cube(6.2, .1, .1, 0, -3 + k*2, 8.9, black, b=.02))
for k in range(12): p.append(ball(.08, -2.8 + k*.5, -3, 8.85, m=glow))
B["roof"] = group("roof", p)

# ---- Late-night study hall: compact modern block, big lit windows, round clock ----
p = [cube(6, 5, 7.2, m=mat("nightW", "#e6e9f2", .7), b=.3), cube(6.4, 5.4, .4, 0, 0, 7.2, mat("navyT", "#3d4a6a", .6), b=.15)]
for fl in range(2): p.append(cube(4.8, .2, 1.7, 0, -2.55, 1.0 + fl*2.6 + (0 if fl == 0 else .4), mat("blueglow", "#9fb8e0", .4, 1.2), b=.06))
p.append(cube(5.4, .6, .2, 0, -2.75, 3.25, stone, b=.06))
p.append(cyl(.7, .7, .2, 2.0, -2.6, 6.3, white, v=32, rot=(math.radians(90), 0, 0))); p.append(cube(.08, .1, .5, 2.0, -2.72, 6.3, black, b=.02))
p.append(ball(.25, -2.2, -2.7, 6.4, m=mat("moon", "#ffe2a8", .4, 1.5)))
B["night"] = group("night", p)

# ---- Station: brick station house with a big arched window and a clock gable ----
p = [cube(12.5, 5.5, 4.8, m=mat("stBrick", "#b65a44", .9), b=.3), gable(12.5, 5.5, 2.2, 0, 0, 4.8, mat("stRoof", "#3d4a6a", .6))]
p += arch(4.0, 3.8, .3, 0, -2.75, .3, glow)
for x in (-4.2, 4.2): p += arch(1.4, 2.0, .25, x, -2.75, 1.2, glow)
p.append(cyl(.8, .8, .2, 0, -3.0, 5.4, white, v=32, rot=(math.radians(90), 0, 0))); p.append(cyl(.9, .9, .1, 0, -2.95, 5.4, gold, v=32, rot=(math.radians(90), 0, 0)))
p.append(cube(6, 1.6, .25, 0, -3.4, 4.2, stone, b=.1))
B["station"] = group("station", p)

# ---- Lighthouse: chunky striped tower with a glowing lamp room and red cap ----
p = [cyl(2.6, 2.6, .8, m=stone, v=32, b=.2)]
for k in range(5): p.append(cyl(2.0 - k*.22, 1.78 - k*.22, 3.0, 0, 0, .8 + k*3.0, white if k % 2 == 0 else red, v=32, b=.08))
p.append(cyl(1.7, 1.7, .35, 0, 0, 15.8, black, v=32)); p.append(cyl(1.05, 1.05, 2.0, 0, 0, 16.15, mat("lamp", "#ffe2a8", .3, 3.0), v=24))
p.append(cyl(1.5, .2, 1.6, 0, 0, 18.15, red, v=24)); p.append(ball(.25, 0, 0, 19.9, m=gold))
p += arch(1.2, 2.0, .3, 0, -2.0, .8, wood)
B["light"] = group("light", p)
# one mesh per material in each building: far fewer draw calls than one mesh per block
bpy.context.view_layer.update()
for e in B.values():   # (rotated pieces keep their place: join works in world space)
    by = {}
    for o in list(e.children): by.setdefault(o.data.materials[0].name if o.data.materials else "", []).append(o)
    for k, os_ in by.items():
        bpy.ops.object.select_all(action="DESELECT")
        for o in os_: o.select_set(True)
        bpy.context.view_layer.objects.active = os_[0]
        if len(os_) > 1: bpy.ops.object.join()
        bpy.context.object.name = e.name + "_" + k
for o in bpy.data.objects: o.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", use_selection=True, export_apply=True)
print("EXPORTED", OUT, {k: len(v.children) for k, v in B.items()})
if PNG:
    for i, (k, g) in enumerate(B.items()): g.location.x = (i % 6 - 2.5) * 17; g.location.y = (i // 6) * 22
    cam = bpy.data.cameras.new("c"); co = bpy.data.objects.new("c", cam); bpy.context.collection.objects.link(co)
    co.location = (0, -60, 40); co.rotation_euler = (math.radians(58), 0, 0); cam.lens = 30; bpy.context.scene.camera = co
    sun = bpy.data.lights.new("s", "SUN"); sun.energy = 3; so = bpy.data.objects.new("s", sun); so.rotation_euler = (math.radians(50), math.radians(-20), math.radians(-30)); bpy.context.collection.objects.link(so)
    sc = bpy.context.scene; sc.render.engine = "BLENDER_EEVEE_NEXT" if "BLENDER_EEVEE_NEXT" in [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items] else "BLENDER_EEVEE"
    sc.world = bpy.data.worlds.new("w"); sc.world.use_nodes = True; sc.world.node_tree.nodes["Background"].inputs[0].default_value = (.12, .14, .25, 1)
    sc.render.resolution_x, sc.render.resolution_y = 1800, 1000; sc.render.filepath = PNG; bpy.ops.render.render(write_still=True)
