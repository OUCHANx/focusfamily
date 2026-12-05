"""Fit a generated full-body GLB to the Focusfamily base and cut out the hair.
blender -b -P extract_hair.py -- <chibi.glb> <gen.glb> <out_dir> [--rotz 180] [--tris 3000]"""
import bpy, bmesh, sys, math, os, random
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
a = sys.argv[sys.argv.index("--")+1:]; CHIBI, GEN, OUT = a[:3]; opt = dict(zip(a[3::2], a[4::2]))
ROTZ = float(opt.get("--rotz", 180)); TRIS = int(opt.get("--tris", 3000))
os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=CHIBI)
P = {o.name: o for o in bpy.data.objects if o.type == "MESH"}
LEG = float(P["head"].get("ff_leg", .4)); LT = LEG + .06; T = LT - .40
HEAD_LOC = Vector((0, .035, 1.23 + T))
def placed(name, loc, rot=(0,0,0), scl=(1,1,1)):
    me = P[name].data.copy(); M = Matrix.LocRotScale(Vector(loc), __import__("mathutils").Euler(rot), Vector(scl)); me.transform(M); return me
base = [placed("head", HEAD_LOC), placed("body", (0,0,T)), placed("hips", (0,0,T))]
for s in (-1, 1):
    th = s*.52; ax, az = s*.19, .87 + T
    base += [placed("arm", (ax,0,az), (0,-th,0)), placed("hand", (ax+math.sin(th)*.365, 0, az-math.cos(th)*.365), scl=((-1 if s<0 else 1),1,1)),
             placed("leg", (s*.085,0,LT)), placed("shoe", (s*.085,.02,0))]
def bvh_of(meshes):
    bm = bmesh.new()
    for me in meshes: bm.from_mesh(me)
    return BVHTree.FromBMesh(bm), bm
headbvh, headbm = bvh_of([base[0]])
basebvh, basebm = bvh_of(base)
hz = [v.co.z for v in headbm.verts]; HEAD_BOT, HEAD_TOP = min(hz), max(hz)
# reference points: base surface except the top/back of the skull (covered by hair in the generated model)
random.seed(1); refs = []
HC = Vector((0, HEAD_LOC.y, (HEAD_BOT+HEAD_TOP)/2))
for f in headbm.faces:
    c = f.calc_center_median(); d = (c - HC).normalized()
    if d.y > .35 and d.z < .25: refs.append(c)        # face below the fringe
    elif abs(d.x) > .8 and abs(d.z) < .3: refs.append(c)   # ears
refs = random.sample(refs, min(1500, len(refs)))
# generated model
bpy.ops.import_scene.gltf(filepath=GEN)
g = [o for o in bpy.context.selected_objects if o.type == "MESH"][0]
gm = g.data.copy(); gm.transform(g.matrix_world); gm.transform(Matrix.Rotation(math.radians(ROTZ), 4, "Z"))
zs = [v.co.z for v in gm.vertices]; zmin, zmax = min(zs), max(zs)
xs = [v.co.x for v in gm.vertices]; ys = [v.co.y for v in gm.vertices]
gm.transform(Matrix.Translation((-(min(xs)+max(xs))/2, -(min(ys)+max(ys))/2, -zmin)))
bbase = [v.co.z for me in base for v in me.vertices]; Hb = max(bbase) - min(bbase)
gbm = bmesh.new(); gbm.from_mesh(gm)
def cost(s, dy, dz):
    bm = gbm.copy(); bmesh.ops.transform(bm, matrix=Matrix.Translation((0, dy, dz)) @ Matrix.Scale(s, 4), verts=bm.verts)
    t = BVHTree.FromBMesh(bm); d = 0
    for p in refs:
        r = t.find_nearest(p); d += min(r[3], .2) if r[0] else .2
    bm.free(); return d/len(refs)
# first guess: head height of the generated model ~ the top 45% of its height
s0 = (HEAD_TOP-HEAD_BOT)*1.12/((zmax-zmin)*.45)
gbm0 = gbm.copy(); bmesh.ops.transform(gbm0, matrix=Matrix.Scale(s0,4), verts=gbm0.verts); top0 = max(v.co.z for v in gbm0.verts); gbm0.free()
DZ0 = HEAD_TOP + .03 - top0
best = (1e9, s0, 0, 0)
for s in [s0*(.8 + .025*i) for i in range(17)]:
    for dz in [DZ0 - .12 + .02*j for j in range(13)]:
        for dy in [-.06 + .02*k for k in range(7)]:
            c = cost(s, dy, dz)
            if c < best[0]: best = (c, s, dy, dz)
c, s, dy, dz = best
for it in range(3):   # refine
    for S in (s*.99, s*1.01):
        for DY in (dy-.01, dy, dy+.01):
            for DZ in (dz-.01, dz, dz+.01):
                cc = cost(S, DY, DZ)
                if cc < c: c, s, dy, dz = cc, S, DY, DZ
print("FIT cost %.4f scale %.4f dy %.3f dz %.3f" % (c, s, dy, dz))
bmesh.ops.transform(gbm, matrix=Matrix.Translation((0, dy, dz)) @ Matrix.Scale(s, 4), verts=gbm.verts)
# keep faces that are hair: above the neck, and clearly outside the bald head (or above the brow line)
NECK = HEAD_BOT + .08*(HEAD_TOP-HEAD_BOT); NECKR = float(opt.get('--neckr', .11))
# push hair that dips into the bald head out to just above its surface (a clean shell, no skin patches)
for v in gbm.verts:
    loc, nrm, idx, dist = headbvh.find_nearest(v.co)
    if (v.co - loc).dot(nrm) < .008: v.co = loc + nrm*.008
kill = []
for f in gbm.faces:
    cpt = f.calc_center_median()
    if cpt.z < NECK:                       # long hair may hang down: cut only the neck ring, islands decide the rest
        if cpt.z < HEAD_BOT - .5: kill.append(f); continue
        if cpt.z > NECK - .1 and math.hypot(cpt.x, cpt.y - HEAD_LOC.y) < NECKR: kill.append(f)
        continue
    loc, nrm, idx, dist = headbvh.find_nearest(cpt)
    d = (cpt - HC).normalized()
    if d.y > -.12 and d.z < .05 and dist < .06: kill.append(f); continue          # face window below the brow line
    if abs(d.x) > .8 and abs(d.z) < .25 and d.y > -.3 and dist < .03: kill.append(f)   # generated ears
bmesh.ops.delete(gbm, geom=kill, context="FACES")
# drop small islands (bits of ears/cheeks)
gbm.verts.ensure_lookup_table(); seen = set(); islands = []
for f in gbm.faces:
    if f.index in seen: continue
    st = [f]; isl = []; seen.add(f.index)
    while st:
        x = st.pop(); isl.append(x)
        for e in x.edges:
            for y in e.link_faces:
                if y.index not in seen: seen.add(y.index); st.append(y)
    islands.append(isl)
up = lambda i: sum(f.calc_area() for f in i if f.calc_center_median().z > NECK)
islands.sort(key=lambda i: -up(i))
keep = set(f.index for i in islands if up(i) > .03*up(islands[0]) for f in i)
bmesh.ops.delete(gbm, geom=[f for f in gbm.faces if f.index not in keep], context="FACES")
bmesh.ops.remove_doubles(gbm, verts=gbm.verts, dist=1e-4)   # generated meshes come with split vertices
# smooth the cut edge: drop jagged boundary teeth, then relax the boundary loop
for _ in range(2):
    teeth = [f for f in gbm.faces if sum(1 for e in f.edges if e.is_boundary) >= 2]
    if teeth: bmesh.ops.delete(gbm, geom=teeth, context="FACES")
for _ in range(8):
    nb = {}
    for v in gbm.verts:
        if v.is_boundary:
            ns = [e.other_vert(v) for e in v.link_edges if e.is_boundary]
            if len(ns) == 2: nb[v] = (ns[0].co + ns[1].co)/2
    for v, c in nb.items(): v.co = v.co*.5 + c*.5
bmesh.ops.delete(gbm, geom=[v for v in gbm.verts if not v.link_faces], context="VERTS")
me = bpy.data.meshes.new("hair_gen"); gbm.to_mesh(me)
o = bpy.data.objects.new("hair_gen", me); bpy.context.collection.objects.link(o)
bpy.context.view_layer.objects.active = o; o.select_set(True)
n0 = sum(len(p.vertices)-2 for p in me.polygons)
if n0 > TRIS:
    d = o.modifiers.new("d", "DECIMATE"); d.ratio = TRIS/n0; bpy.ops.object.modifier_apply(modifier="d")
# no inner wall: the app draws hair double-sided
for p in me.polygons: p.use_smooth = True
ca = me.color_attributes.new("Col", "BYTE_COLOR", "CORNER")
for d in ca.data: d.color = (1, 1, 1, 1)
n1 = sum(len(p.vertices)-2 for p in me.polygons)
# head-local (same space as hair0..N in chibi.glb)
me.transform(Matrix.Translation(-HEAD_LOC))
for x in list(bpy.data.objects):
    if x != o: bpy.data.objects.remove(x)
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, "hair_gen.glb"), use_selection=False, export_apply=True)
print("HAIR tris before %d after %d" % (n0, n1))
