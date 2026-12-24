# Focusfamily town "plaza" layout: a round stone square with a fountain in the middle, a ring road, the study buildings in a
# ring around it, and a railway that circles the whole town with a little train. Modelled from scratch.
# Run: tools/build-assets.sh plaza   (or Blender -b -P tools/blender/plaza.py -- plaza.glb plaza.json [preview.png])
# Writes the ground and props (joined into one mesh per material), the train parts ("train_loco", "train_car") as separate
# objects, and a JSON file with the building slots, the colliders and the track radius for index.html.
# Coordinates in this file are three.js town coordinates (x east, z south, y up); P() converts them to Blender (x, -z, y).
import bpy, sys, os, math, json, random, bmesh
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from common import material, picture, shade, SHADED
argv = sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []
OUT = argv[0] if argv else "/tmp/plaza.glb"; JS = argv[1] if len(argv) > 1 else "/tmp/plaza.json"; PNG = argv[2] if len(argv) > 2 else None
bpy.ops.wm.read_factory_settings(use_empty=True)
rnd = random.Random(7)
S, C = math.sin, math.cos
def P(x, z, y=0): return (x, -z, y)
def pol(a, r): return (S(a)*r, C(a)*r)          # angle from south (+z), turning toward east (+x)
def deg(d): return math.radians(d)

MATS = {}
def mat(name, hexc, rough=.85, emit=0.0, metal=0.0):
    if name in MATS: return MATS[name]
    c = tuple(int(hexc[i:i+2], 16)/255 for i in (1, 3, 5)); lin = tuple(((v+.055)/1.055)**2.4 if v > .04045 else v/12.92 for v in c)
    MATS[name] = m = material(name, lin, rough, emit, metal); return m
M = dict(
    grass=mat("grass", "#4f7a42", 1), grass2=mat("grass2", "#5a8748", 1), stone=mat("stone", "#cdbb9c"), stone2=mat("stone2", "#a8977c"),
    sand=mat("sand", "#b9a27c", 1), water=mat("water", "#4a86ad", .12, .25), soil=mat("soil", "#6b4a35", 1), hedge=mat("hedge", "#3f6e3c"),
    red=mat("fl_red", "#e0604a"), yellow=mat("fl_yellow", "#f2c94c"), pink=mat("fl_pink", "#f09ab8"), white=mat("fl_white", "#f4efe2"),
    trunk=mat("trunk", "#6b4a35"), leaf=mat("leaf", "#4f8a4a"), leaf2=mat("leaf2", "#62a052"), leaf3=mat("leaf3", "#3f7a45"), pine=mat("pine", "#2f5f3e"),
    wood=mat("wood", "#9a6a42"), wood2=mat("wood2", "#a8442e"), metal=mat("metal", "#2a2a33", .5, 0, .3), glow=mat("glow", "#ffd9a0", .5, 3.0),
    rail=mat("rail", "#9aa0a8", .4, 0, .6), sleeper=mat("sleeper", "#5a4232"), ballast=mat("ballast", "#7d7468", 1), rock=mat("rock", "#8d8a84"),
    hill=mat("hill", "#3c6a3e", 1), hill2=mat("hill2", "#4a7a48", 1),
)
TM = dict(body=mat("t_body", "#2c3f86", .5), body2=mat("t_red", "#b8452f", .5), trim=mat("t_trim", "#e8c46a", .4, 0, .3), dark=mat("t_dark", "#2a2430", .6),
          win=mat("t_win", "#ffcf86", .5, 2.2), wheel=mat("t_wheel", "#3a3640", .5, 0, .4), lamp=mat("t_lamp", "#fff4c8", .3, 4.0))
PARTS = {}  # material name -> list of objects to join
def put(o, m):   # finished pieces wait outside the scene until they are joined: every bpy.ops call gets slower with each object in it
    o.data.materials.clear(); o.data.materials.append(m); PARTS.setdefault(m.name, []).append(o); bpy.context.collection.objects.unlink(o); return o
def bev(o, w, seg=2):
    if w <= 0: return o
    md = o.modifiers.new("b", "BEVEL"); md.width = w; md.segments = seg; md.limit_method = "NONE"
    bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier="b"); return o
def smooth(o):
    for f in o.data.polygons: f.use_smooth = True
    return o
def box(w, d, h, x, z, y=0, m=None, ry=0, b=.05):
    bpy.ops.mesh.primitive_cube_add(size=1, location=P(x, z, y + h/2)); o = bpy.context.object; o.scale = (w, d, h); o.rotation_euler = (0, 0, ry)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True); bev(o, min(b, min(w, d, h)*.4), 1) if b > 0 else None; return put(o, m)
def cyl(r1, r2, h, x, z, y=0, m=None, v=20, b=0.0):
    bpy.ops.mesh.primitive_cone_add(vertices=v, radius1=r1, radius2=r2, depth=h, location=P(x, z, y + h/2)); o = bpy.context.object
    bev(o, min(b, h*.3), 1); return put(o if v < 10 else smooth(o), m)
def ball(r, x, z, y, m, sx=1, sy=1, sz=1, sub=2):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub, radius=r, location=P(x, z, y)); o = bpy.context.object; o.scale = (sx, sz, sy)
    bpy.ops.object.transform_apply(scale=True); return put(smooth(o), m)
def ring(r0, r1, y, m, a0=0.0, a1=2*math.pi, seg=96, h=0.0):
    """flat annulus (or sector) at height y, optional thickness h, angles measured like pol()"""
    bm = bmesh.new(); n = max(3, int(seg*(a1-a0)/(2*math.pi))); full = abs(a1 - a0 - 2*math.pi) < 1e-6
    cnt = n if full else n + 1
    vi = [bm.verts.new((S(a0+(a1-a0)*i/n)*r0, -C(a0+(a1-a0)*i/n)*r0, y + h)) for i in range(cnt)]
    vo = [bm.verts.new((S(a0+(a1-a0)*i/n)*r1, -C(a0+(a1-a0)*i/n)*r1, y + h)) for i in range(cnt)]
    for i in range(n):
        j = (i + 1) % cnt
        bm.faces.new((vi[i], vo[i], vo[j], vi[j]))
    me = bpy.data.meshes.new("ring"); bm.normal_update(); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new("ring", me); bpy.context.collection.objects.link(o)
    for f in me.polygons:   # make sure the top faces point up
        if f.normal.z < 0: f.flip()
    if h > 0:
        sol = o.modifiers.new("s", "SOLIDIFY"); sol.thickness = h; sol.offset = -1
        bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier="s")
    return put(o, m)
def disc(r, x, z, y, m, v=48, h=.0):
    bpy.ops.mesh.primitive_cylinder_add(vertices=v, radius=r, depth=max(h, .02), location=P(x, z, y + max(h, .02)/2)); o = bpy.context.object
    return put(o, m)
def strip(x0, z0, x1, z1, w, y, m, h=.04):
    """flat path from (x0,z0) to (x1,z1), width w"""
    L = math.hypot(x1-x0, z1-z0); a = math.atan2(x1-x0, z1-z0)
    return _strip(L, w, a, (x0+x1)/2, (z0+z1)/2, y, m, h)
def _strip(L, w, a, x, z, y, m, h):
    bpy.ops.mesh.primitive_cube_add(size=1, location=P(x, z, y + h/2)); o = bpy.context.object; o.scale = (w, L, h)
    o.rotation_euler = (0, 0, a); bpy.ops.object.transform_apply(location=False, rotation=True, scale=True); bev(o, .02, 1); return put(o, m)

COLS = []   # colliders for the walker: circles {x,z,r}
def col(x, z, r): COLS.append({"x": round(x, 2), "z": round(z, 2), "r": round(r, 2)})

# ---------------- layout numbers ----------------
R_PLAZA, R_ROAD0, R_ROAD1 = 11.0, 13.0, 17.0
R_BLD, R_TRACK, R_WALK = 32.0, 44.0, 41.0
# slot angle (deg from south toward east), building name in buildings.glb, map id, radius
SLOTS = [(30, "cafe", "cafe"), (60, "bloom", "bloom"), (90, "school", "class"), (120, "green", "green"), (150, "light", "light"),
         (180, "station", "train"), (210, "library", "grand"), (240, "wa", "wa"), (270, "roof", "roof"), (300, "night", "night"), (330, "obs", "obs")]
DEPTH = {"cafe": (4.3, 3.6), "bloom": (4.2, 3.5), "school": (4.6, 4.0), "green": (3.0, 3.0), "light": (2.6, 2.6), "station": (4.2, 3.2),
         "library": (6.5, 4.8), "wa": (4.2, 4.2), "roof": (3.5, 3.2), "night": (3.0, 2.7), "obs": (4.3, 4.3)}   # front, back depth
HALF = {"cafe": 4.6, "bloom": 4.4, "school": 9.3, "green": 4.5, "light": 2.6, "station": 6.8, "library": 7.2, "wa": 5.2, "roof": 3.2, "night": 3.2, "obs": 4.3}
RAD = {"station": 37.0, "light": 33.5}

# ---------------- ground ----------------
disc(150, 0, 0, -.06, M["grass"], v=96)
for k in range(40):   # soft lighter patches in the grass
    a = rnd.random()*2*math.pi; r = 20 + rnd.random()*70; x, z = pol(a, r)
    disc(2 + rnd.random()*4, x, z, -.045 + k*.0002, M["grass2"], v=14)
# the stone square, its border and the patterned rings
disc(R_PLAZA, 0, 0, 0, M["stone"], v=96, h=.06)
ring(R_PLAZA - .5, R_PLAZA, .061, M["stone2"])
ring(4.2, 4.6, .061, M["stone2"])
for k in range(16):
    a = deg(k*22.5); x0, z0 = pol(a, 4.6); x1, z1 = pol(a, R_PLAZA - .5); strip(x0, z0, x1, z1, .18, .061, M["stone2"], .01)
# ring road and the grass band between square and road
ring(R_ROAD0, R_ROAD1, 0, M["sand"], h=.05)
ring(R_ROAD0 - .25, R_ROAD0, 0, M["stone2"], h=.07); ring(R_ROAD1, R_ROAD1 + .25, 0, M["stone2"], h=.07)
for a in (0, 90, 180, 270):   # four short paths from the square to the road
    x0, z0 = pol(deg(a), R_PLAZA - .2); x1, z1 = pol(deg(a), R_ROAD0 + .2); strip(x0, z0, x1, z1, 3.4, 0, M["sand"], .05)

# ---------------- fountain ----------------
cyl(3.3, 3.4, .7, 0, 0, .06, M["stone"], v=40, b=.06)
disc(2.95, 0, 0, .62, M["water"], v=40, h=.06)
cyl(.55, .65, 1.5, 0, 0, .7, M["stone2"], v=20)
bpy.ops.mesh.primitive_uv_sphere_add(radius=1.35, location=P(0, 0, 2.15), segments=24, ring_count=12); bw = bpy.context.object; bw.scale = (1, 1, .4)
bpy.ops.object.transform_apply(scale=True); put(smooth(bw), M["stone"])
disc(1.2, 0, 0, 2.3, M["water"], v=28, h=.04)
cyl(.22, .3, .8, 0, 0, 2.3, M["stone2"], v=14)
bpy.ops.mesh.primitive_uv_sphere_add(radius=.6, location=P(0, 0, 3.15), segments=18, ring_count=9); bw = bpy.context.object; bw.scale = (1, 1, .45)
bpy.ops.object.transform_apply(scale=True); put(smooth(bw), M["stone"])
cyl(.16, .02, .9, 0, 0, 3.2, M["water"], v=12)        # the little spout
for k in range(8):                                      # water falling from the bowl
    x, z = pol(deg(k*45 + 22.5), 1.25); cyl(.07, .14, 1.55, x, z, .7, M["water"], v=8)
col(0, 0, 3.5)

# ---------------- benches, lamps, beds on the square ----------------
def bench(x, z, face):
    ry = face; g = []
    for dx in (-.75, .75):
        lx, lz = x + C(face)*dx, z - S(face)*dx
        g.append(box(.12, .4, .45, lx, lz, 0, M["metal"], ry=ry))
    g.append(box(1.8, .5, .1, x, z, .45, M["wood"], ry=ry))
    bx, bz = x + S(face)*.24, z + C(face)*.24   # backrest on the outer side, so people face the fountain
    g.append(box(1.8, .08, .45, bx, bz, .6, M["wood"], ry=ry))
def lamp(x, z):
    cyl(.26, .22, .3, x, z, 0, M["metal"], v=12); cyl(.08, .07, 3.1, x, z, .3, M["metal"], v=10)
    cyl(.12, .3, .2, x, z, 3.35, M["metal"], v=12); ball(.26, x, z, 3.25, M["glow"], sub=2); col(x, z, .35)
LAMPS = []
for k in range(8):
    a = deg(22.5 + k*45); x, z = pol(a, 9.3); bench(x, z, a); col(x, z, .7)
    x, z = pol(a + deg(9), 10.4); lamp(x, z); LAMPS.append((x, z))
def flowers(x, z, r, n):
    for _ in range(n):
        a = rnd.random()*2*math.pi; rr = math.sqrt(rnd.random())*r; ball(.13 + rnd.random()*.07, x + S(a)*rr, z + C(a)*rr, .32, rnd.choice([M["red"], M["yellow"], M["pink"], M["white"]]), sub=1)
for k in range(4):   # four curved beds around the fountain
    a = deg(45 + k*90); ring(5.2, 6.9, .06, M["soil"], a - deg(26), a + deg(26), seg=64, h=.22)
    ring(5.05, 5.2, .06, M["hedge"], a - deg(26), a + deg(26), seg=64, h=.35); ring(6.9, 7.05, .06, M["hedge"], a - deg(26), a + deg(26), seg=64, h=.35)
    for j in range(5):
        x, z = pol(a + deg(-20 + j*10), 6.05); flowers(x, z, .55, 5)
        if j % 2 == 0: ball(.42, x, z, .62, M["hedge"], sy=.8)
    x, z = pol(a, 6.05); col(x, z, 1.4); x, z = pol(a - deg(17), 6.05); col(x, z, 1.1); x, z = pol(a + deg(17), 6.05); col(x, z, 1.1)

# ---------------- trees ----------------
def tree(x, z, s=1.0, kind=None, solid=True, sub=2):
    kind = kind or rnd.choice(["round", "round", "pine"])
    if kind == "pine":
        cyl(.18*s, .22*s, 1.0*s, x, z, 0, M["trunk"], v=8 if sub > 1 else 5)   # far trees: simpler trunks
        for i, (r, h, y) in enumerate([(1.5, 1.8, .8), (1.15, 1.6, 1.9), (.8, 1.4, 2.9)]):
            cyl(r*s, .05, h*s, x, z, y*s, M["pine"], v=9 if sub > 1 else 7, b=.08 if sub > 1 else 0)
    else:
        cyl(.17*s, .24*s, 1.6*s, x, z, 0, M["trunk"], v=8 if sub > 1 else 5)
        lm = rnd.choice([M["leaf"], M["leaf2"], M["leaf3"]])
        for dx, dy, dz, r in [(0, 2.35, 0, 1.15), (.65, 2.0, .25, .8), (-.6, 2.05, -.2, .85), (.05, 2.9, -.1, .75), (-.15, 2.0, .7, .7)]:
            ball(r*s, x + dx*s, z + dz*s, dy*s, lm, sub=sub)
    if solid: col(x, z, .45*s + .1)

# between the ring road and the buildings: a tree or a flower bed in each wedge, lamps beside each path
for k in range(12):
    a = deg(15 + k*30)
    if k % 2 == 0: x, z = pol(a, 22.5); tree(x, z, 1.1, "round")
    elif k == 11: pass   # the pond goes here
    else:
        x, z = pol(a, 22.5); cyl(1.7, 1.8, .3, x, z, 0, M["stone2"], v=28); cyl(1.55, 1.55, .36, x, z, 0, M["soil"], v=28); flowers(x, z, 1.3, 16); col(x, z, 1.9)
    x, z = pol(deg(k*30) + deg(5.5), 18.2); lamp(x, z); LAMPS.append((x, z))   # one lamp beside each path
for k in range(12):   # more trees just in front of the gaps between buildings
    a = deg(15 + k*30); x, z = pol(a, 27.5)
    if k in (2, 3): continue  # beside the school, which is wide
    tree(x, z, .9)

# ---------------- paths from the road to each building, and the south gate ----------------
SLOT_OUT = []
for ang, name, mp in SLOTS:
    R = RAD.get(name, R_BLD); a = deg(ang); front = R - DEPTH[name][0]
    x0, z0 = pol(a, R_ROAD1); x1, z1 = pol(a, front + .4); strip(x0, z0, x1, z1, 3.2, 0, M["sand"], .05)
    x, z = pol(a, R)
    SLOT_OUT.append({"name": name, "map": mp, "x": round(x, 3), "z": round(z, 3), "ry": round(a + math.pi, 5), "half": HALF[name],
                     "front": DEPTH[name][0], "back": DEPTH[name][1]})
# the gate to My Home: a wooden arch on the south path, lanterns on the posts
x0, z0 = pol(0, R_ROAD1); strip(0, R_ROAD1, 0, 31, 3.4, 0, M["sand"], .05)
GZ = 26.0
for s in (-1, 1):
    box(.42, .42, 4.2, s*2.4, GZ, 0, M["wood2"]); ball(.28, s*2.4, GZ, 4.75, M["glow"], sub=2); col(s*2.4, GZ, .4)
box(6.4, .6, .35, 0, GZ, 4.15, M["metal"]); box(5.6, .4, .3, 0, GZ, 3.5, M["wood2"])

# ---------------- pond with stepping stones (south-west wedge) ----------------
PX, PZ = pol(deg(345), 22.0)
disc(2.7, PX, PZ, .0, M["water"], v=36, h=.05)
for k in range(12):
    a = k/12*2*math.pi; ball(.42 + rnd.random()*.2, PX + S(a)*2.85, PZ + C(a)*2.85, .1, M["rock"], sy=.55, sub=1)
col(PX, PZ, 3.0)

# ---------------- railway around the town ----------------
ring(R_TRACK - 1.6, R_TRACK + 1.6, 0, M["ballast"], seg=200, h=.12)
for k in range(220):
    a = k/220*2*math.pi; x, z = pol(a, R_TRACK); box(.32, 2.3, .1, x, z, .12, M["sleeper"], ry=-a + math.pi/2, b=0)
for dr in (-.72, .72):
    ring(R_TRACK + dr - .07, R_TRACK + dr + .07, .22, M["rail"], seg=240, h=.12)
# station platform between the station building and the track (north)
pa = deg(180); x, z = pol(pa, 41.3)
ring(40.2, 42.5, 0, M["stone2"], pa - deg(13), pa + deg(13), seg=120, h=.85)

# ---------------- stream outside the track (east to north-east) with rocks ----------------
ring(51.5, 54.5, 0, M["water"], deg(95), deg(170), seg=80, h=.03)
for k in range(30):
    a = deg(95 + k*2.5); r = 51.3 if k % 2 else 54.7; x, z = pol(a, r); ball(.5 + rnd.random()*.3, x, z, .05, M["rock"], sy=.5, sub=1)

# ---------------- forest and hills outside ----------------
placed = 0
while placed < 230:
    a = rnd.random()*2*math.pi; r = 49 + rnd.random()*40; x, z = pol(a, r)
    if 50.5 < r < 55.5 and deg(93) < a % (2*math.pi) < deg(172): continue
    tree(x, z, .9 + rnd.random()*.7, solid=False, sub=1); placed += 1
for k in range(14):
    a = k/14*2*math.pi + rnd.random()*.2; r = 105 + rnd.random()*25; x, z = pol(a, r)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=1, location=P(x, z, -2), segments=20, ring_count=10); o = bpy.context.object
    o.scale = (22 + rnd.random()*12, 18 + rnd.random()*10, 9 + rnd.random()*10); bpy.ops.object.transform_apply(scale=True); put(smooth(o), rnd.choice([M["hill"], M["hill2"]]))

# ---------------- join the scenery into one mesh per material ----------------
def join(name, objs):
    for o in objs: bpy.context.collection.objects.link(o)
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); o = bpy.context.object; o.name = name; o.data.name = name; return o
scenery = []
for mn, objs in list(PARTS.items()):
    scenery.append(join("plaza_" + mn, objs))
PARTS.clear()

# ---------------- the train: locomotive and one passenger car, each along +x (three.js), wheels on the rail ----------------
def tbox(w, d, h, x, y, z, m, b=.06):   # x along the train, z across (three.js), y up
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, -z, y + h/2)); o = bpy.context.object; o.scale = (w, d, h)
    bpy.ops.object.transform_apply(scale=True); bev(o, min(b, min(w, d, h)*.4), 2); o.data.materials.append(m); return o
def tcyl(r, L, x, y, z, m, axis="x", v=18):
    rot = (0, math.radians(90), 0) if axis == "x" else ((math.radians(90), 0, 0) if axis == "z" else (0, 0, 0))
    bpy.ops.mesh.primitive_cylinder_add(vertices=v, radius=r, depth=L, location=(x, -z, y), rotation=rot); o = bpy.context.object
    smooth(o); o.data.materials.append(m); return o
def wheels(xs):
    out = []
    for x in xs:
        for s in (-1, 1): out.append(tcyl(.42, .16, x, .5, s*.72, TM["wheel"], axis="z"))
    return out
loco = [tbox(5.2, 2.1, .35, 0, .55, 0, TM["dark"]), tcyl(.95, 3.0, .9, 1.75, 0, TM["body2"]), tbox(2.0, 2.2, 2.2, -1.5, .9, 0, TM["body2"]),
        tbox(2.3, 2.5, .25, -1.5, 3.1, 0, TM["dark"]), tcyl(.32, 1.0, 1.7, 3.0, 0, TM["dark"], axis="y"), tcyl(.45, .25, 1.7, 3.55, 0, TM["dark"], axis="y"),
        tcyl(.55, .12, 2.45, 1.75, 0, TM["trim"]), tcyl(.3, .08, 2.52, 1.75, 0, TM["lamp"]), tbox(.12, 2.3, .12, 2.35, .55, 0, TM["trim"]),
        tbox(.05, 1.4, .8, -1.5, 2.2, 1.12, TM["win"]), tbox(.05, 1.4, .8, -1.5, 2.2, -1.12, TM["win"])] + wheels([-1.6, .2, 1.6])
for k in range(3): loco.append(tcyl(.98, .12, -.2 + k*.9, 1.75, 0, TM["trim"]))
car = [tbox(6.6, 2.1, .35, 0, .55, 0, TM["dark"]), tbox(6.4, 2.3, 1.9, 0, .9, 0, TM["body"]), tbox(6.6, 2.4, .12, 0, 1.55, 0, TM["trim"])]
bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=1.3, depth=6.7, location=(0, 0, 2.55), rotation=(0, math.radians(90), 0)); rf = bpy.context.object
rf.scale = (1, 1, .38); bpy.ops.object.transform_apply(scale=True); smooth(rf); rf.data.materials.append(TM["dark"]); car.append(rf)
for s in (-1, 1):
    for k in range(4): car.append(tbox(1.05, .05, .7, -2.25 + k*1.5, 1.85, s*1.16, TM["win"], b=.02))
car += wheels([-2.3, 2.3])
def jt(name, objs):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); o = bpy.context.object; o.name = name; o.data.name = name; return o
jt("train_loco", loco); jt("train_car", car)

# ---------------- soft shade: what stands on the ground, then the train alone (it is built in the middle of the square) ----------------
train = [bpy.data.objects["train_loco"], bpy.data.objects["train_car"]]
shade([o for o in scenery if o.name[6:] in ("stone", "stone2", "hedge", "trunk", "leaf", "leaf2", "leaf3", "pine", "wood", "wood2", "metal", "rock")], reach=1.8, only=scenery)
for o in train: shade([o], reach=1.2, ground=0, only=[o])

# ---------------- export ----------------
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_apply=True, export_yup=True, export_texcoords=False, **SHADED)
with open(JS, "w") as f:
    json.dump({"track": R_TRACK, "walk": R_WALK, "plaza": R_PLAZA, "road": [R_ROAD0, R_ROAD1], "gate": [0, GZ],
               "slots": SLOT_OUT, "cols": COLS, "lamps": [[round(x, 2), round(z, 2)] for x, z in LAMPS], "pond": [round(PX, 2), round(PZ, 2)]}, f, separators=(",", ":"))
print("PLAZA", OUT, len(COLS), "colliders")
if PNG:
    # quick bird's-eye preview: place the building boxes as grey blocks so the layout can be judged
    for s in SLOT_OUT:
        bpy.ops.mesh.primitive_cube_add(size=1, location=P(s["x"], s["z"], 3)); o = bpy.context.object
        o.scale = (s["half"]*2, s["front"] + s["back"], 6); o.rotation_euler = (0, 0, -(s["ry"]))
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); bpy.context.collection.objects.link(cam)
    cam.location = (0, -95, 85); cam.rotation_euler = (math.radians(48), 0, 0); cam.data.lens = 30; bpy.context.scene.camera = cam
    sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN")); sun.data.energy = 3.5; sun.rotation_euler = (math.radians(40), 0, math.radians(30)); bpy.context.collection.objects.link(sun)
    picture(PNG, 1200, 900, sky=(.6, .7, .85), strength=.8)
