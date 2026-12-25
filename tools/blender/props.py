# Focusfamily chairs, books and the furniture kit (tops, legs, counters, cushions) made in Blender with soft bevels, exported as one GLB (three.js keeps them instanced).
# Run: tools/build-assets.sh props   (or Blender -b -P tools/blender/props.py -- out.glb [preview.png])
# Same footprint and anchors as the old code-built parts, so placement code does not change.
# Blender Z-up, front of the seat toward +Y (= three.js -Z after glTF export).
import bpy, sys, os, math, bmesh
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from common import picture, material, nodes, shade, SHADED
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
    bpy.ops.object.transform_apply(location=True); bpy.ops.object.shade_smooth(); return o   # origin at the floor for all four legs
def join(name, objs):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); o = bpy.context.object; o.name = name; o.data.name = name
    bpy.ops.object.shade_auto_smooth(angle=math.radians(40)) if hasattr(bpy.ops.object, "shade_auto_smooth") else None
    return o

P = {}
# chair seat .5 x .48 x .09 centred; chair back .5 x .62 x .08 centred; legs: four tapered legs (further down), origin at floor
P["chairSeat"] = join("chairSeat", [cube(.5, .48, .09, bev=.035)])
P["chairBack"] = join("chairBack", [cube(.5, .08, .5, z=.06, bev=.035), cube(.46, .07, .1, z=-.27, bev=.03)])
# ---- books: cream pages and a cover. Every piece has its own colour; "tint" pieces take the colour the app gives to the desk (its alpha is 0, see bookMat in js/app/scene3d.js)
def lin(h): return [((v+.055)/1.055)**2.4 if v > .04045 else v/12.92 for v in (int(h[i:i+2], 16)/255 for i in (1, 3, 5))]
PAGE, LINE, BAND = lin("#f4e8cc"), lin("#b9a88c"), lin("#e8c27a")
def paint(o, c=None):   # c: own colour; None: the colour of the desk; "mid", "top": index.html chooses one of four by the place of the desk (bookMat)
    ca = o.data.color_attributes.new("Zone", "FLOAT_COLOR", "POINT"); v = [1, 1, 1, {"mid": .25, "top": .5}[c]] if isinstance(c, str) else [*(c or (1, 1, 1)), 1 if c else 0]
    ca.data.foreach_set("color", v*len(o.data.vertices)); return o
def solid(name, rings, close=True):
    """skin between rings of equal length (lists of points), ends closed"""
    bm = bmesh.new(); R = [[bm.verts.new(p) for p in r] for r in rings]; n = len(R[0])
    for a, b in zip(R, R[1:]):
        for i in range(n): bm.faces.new((a[i], a[(i+1) % n], b[(i+1) % n], b[i]))
    if close: bm.faces.new(R[0][::-1]); bm.faces.new(R[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); return o
def book(w, d, h, z, rz, x=0, y=0, cover=None):
    """closed book lying on its side: spine along x at the front (toward the reader), pages set back on the three other sides, two bands on the spine"""
    t = h*.17; r = h/2; g = []
    # cover in one piece, seen from the end: lower board, round spine, upper board (the opening shows the pages)
    out = [(d/2, 0), (-d/2 + r*.7, 0)] + [(-d/2 + r*.7 - math.sin(a)*r*.7, r - math.cos(a)*r) for a in (math.pi*k/5 for k in range(1, 5))] + [(-d/2 + r*.7, h), (d/2, h)]
    ins = [(d/2, h - t), (-d/2 + r*.7, h - t), (-d/2 + r*.7, t), (d/2, t)]
    prof = out + ins
    g.append(paint(solid("cover", [[(sx*w/2, py, pz) for py, pz in prof] for sx in (-1, 1)]), cover))
    iw, y0, y1 = w/2 - .009, -d/2 + r*.6, d/2 - .009
    g.append(paint(solid("pages", [[(-iw, y0, pz), (-iw, y1, pz), (iw, y1, pz), (iw, y0, pz)] for pz in (t*.9, h - t*.9)], close=False), PAGE))
    for bx in (-w*.3, w*.3):   # bands on the spine
        q = [(-d/2 + r*.7 - math.sin(a)*(r*.7 + .0012), r - math.cos(a)*(r + .0012)) for a in (math.pi*k/5 for k in range(0, 6))]
        g.append(paint(solid("band", [[(bx + sx*.007, py, pz) for py, pz in q] for sx in (-1, 1)], close=False), BAND))
    for o in g:
        o.rotation_euler.z = rz; o.location = (x, y, z)
        bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.transform_apply(location=True, rotation=True)
    return g
def open_book():
    """lies open: the cover shows as a rim, both halves rise from the fold and fall to the edge, with a few written lines"""
    W, D, B = .205, .3, -.015; g = [paint(cube(W*2 + .012, D + .012, .008, z=B + .004, bev=.003, seg=1))]
    top = lambda u: B + .011 + .021*math.sin(math.pi*min(1, u*1.02)**.62)**.8*(1 - .35*u) + .003   # height of the paper from the fold (0) to the edge (1)
    us = [0, .06, .16, .32, .55, .8, 1]
    for s in (-1, 1):
        x = [s*(.002 + u*(W - .006)) for u in us]
        g.append(paint(solid("half", [[(a, y, top(u)) for a, u in zip(x, us)] + [(x[-1], y, B + .007), (x[0], y, B + .007)] for y in (-D/2, D/2)]), PAGE))
        for k in range(5):
            y = D/2 - .05 - k*.045; e = .55 if k == 4 else .86
            pts = [.2, .4, .6, e] if e > .6 else [.2, .4, e]
            bm = bmesh.new(); a = [bm.verts.new((s*(.002 + u*(W - .006)), y + .004, top(u) + .0012)) for u in pts]; b = [bm.verts.new((s*(.002 + u*(W - .006)), y - .004, top(u) + .0012)) for u in pts]
            for i in range(len(pts) - 1): bm.faces.new((a[i], b[i], b[i+1], a[i+1]) if s > 0 else (a[i], a[i+1], b[i+1], b[i]))
            me = bpy.data.meshes.new("line"); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new("line", me); bpy.context.collection.objects.link(o); g.append(paint(o, LINE))
    return g
P["books"] = join("books", open_book())
P["stack"] = join("stack", book(.23, .17, .052, 0, 0) + book(.205, .155, .044, .052, .22, cover="mid") + book(.185, .14, .036, .096, -.16, cover="top"))

# ---- furniture kit: every shape is made once and pulled to its size in the page (`kitFit` in js/app/roomkit.js): each corner moves by half of what the piece is longer than
# here, so edges, legs and rounded corners keep their thickness at every size. No corner may lie in the middle of a piece that is pulled. x: along the desk, y: depth
def outline(w, d, r, n=3):   # rounded rectangle, counter-clockwise
    return [(sx*(w/2 - r) + math.cos(a)*r, sy*(d/2 - r) + math.sin(a)*r) for k, (sx, sy) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))) for a in (math.pi/2*(k + i/n) for i in range(n + 1))]
def stand(name, w, d, r, rings, n=3, at=(0, 0)):   # rounded block: rings of (how far inside the edge, height)
    return solid(name, [[(at[0] + x, at[1] + y, z) for x, y in outline(w - 2*i, d - 2*i, max(.004, r - i), n)] for i, z in rings])
def kit(name, objs):   # large flat faces stay flat, their round edges catch the light
    o = join(name, objs); bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.shade_smooth()
    m = o.modifiers.new("n", "WEIGHTED_NORMAL"); m.mode = "FACE_AREA"; m.weight = 100; bpy.ops.object.modifier_apply(modifier="n"); return o
# table top 1 x .6 x .07: corners of 5 cm, round upper edge
P["top"] = kit("top", [stand("t", 1, .6, .05, [(.018, -.035), (.003, -.029), (0, -.014), (0, .006), (.006, .022), (.02, .033), (.032, .035)])])
# four legs of 8 to 10 cm and the frame under the top; height .72
def leg(x, y): return stand("l", .1, .1, .03, [(.018, 0), (.011, .012), (0, .7), (0, .72)], 2, (x, y))
P["legs"] = kit("legs", [leg(sx*.41, sy*.21) for sx in (-1, 1) for sy in (-1, 1)] + [cube(.78, .03, .075, 0, sy*.225, .6825, .008, 1) for sy in (-1, 1)] + [cube(.03, .38, .075, sx*.425, 0, .6825, .008, 1) for sx in (-1, 1)])
# end of a long table: foot, thick board, cleat; .16 wide, .6 deep, .72 high
P["trestle"] = kit("trestle", [stand("f", .2, .6, .035, [(.012, 0), (0, .014), (0, .055), (.02, .075)], 2), stand("b", .11, .4, .03, [(0, .06), (0, .67)], 2), stand("c", .16, .54, .03, [(.03, .63), (0, .67), (0, .72)], 2)])
# foot of a round or a stone table; .74 high
def lathe(name, prof, n, at=(0, 0)): return solid(name, [[(at[0] + math.cos(math.pi*2*k/n)*r, at[1] + math.sin(math.pi*2*k/n)*r, z) for k in range(n)] for r, z in prof])
P["chairLegs"] = kit("chairLegs", [lathe("l", [(.023, 0), (.03, .008), (.036, .44)], 8, (x, y)) for x in (-.2, .2) for y in (-.19, .19)])
P["foot"] = kit("foot", [lathe("p", [(.25, 0), (.27, .012), (.265, .035), (.12, .07), (.055, .12), (.045, .4), (.055, .62), (.14, .7), (.16, .725), (.16, .74)], 16)])
# counter 1 x .6 x 1, standing back at the floor; frame 1 x .8 for its sides (lies in the xz plane, front toward -y)
P["counter"] = kit("counter", [stand("c", 1, .6, .05, [(.05, 0), (.05, .09), (.004, .1), (0, .115), (0, .985), (.012, 1)])])
def frame(w, h, t, dp):   # raised border with a soft edge: rings from the outside in
    ring = lambda i, y: [(x, y, z) for x, z in outline(w - 2*i, h - 2*i, max(.006, .04 - i), 2)]
    return solid("frame", [ring(0, 0), ring(.004, -dp*.7), ring(.014, -dp), ring(t - .012, -dp), ring(t, -dp*.6), ring(t + .002, 0)], close=False)
P["frame"] = kit("frame", [frame(1, .8, .075, .022)])
# cushion 1 x .6 x .2: seats and backs of benches
P["cushion"] = kit("cushion", [cube(1, .6, .2, bev=.075, seg=3)])

# ---- soft shade: the chair as it stands in the room, the books on the desk
def at(o, y, z): o.location = (0, y, z)
chair = [P["chairSeat"], P["chairBack"], P["chairLegs"]]
at(chair[0], -.12, .46); at(chair[1], -.38, .8); at(chair[2], -.12, 0); bpy.context.view_layer.update()
shade(chair, reach=.5, ground=0, only=chair)
for o in chair: o.location = (0, 0, 0)
shade([P["books"]], reach=.06, ground=-.015, only=[P["books"]], darkest=.7); shade([P["stack"]], reach=.09, ground=0, only=[P["stack"]])
# the kit stands as it will stand: legs under a top, on the floor
for k in ("legs", "trestle", "foot"):
    lid = P["top"]; at(lid, 0, .755 if k != "foot" else .775); bpy.context.view_layer.update(); shade([P[k]], reach=.45, ground=0, only=[P[k], lid]); lid.location = (0, 0, 0)
shade([P["counter"]], reach=.5, ground=0, only=[P["counter"]])
for o in (P["books"], P["stack"]):   # shade times own colour
    c = o.data.color_attributes; n = len(o.data.vertices); a = [0.0]*(n*4); z = a[:]
    c["Shade"].data.foreach_get("color", a); c["Zone"].data.foreach_get("color", z)
    c["Shade"].data.foreach_set("color", [z[i] if i % 4 == 3 else a[i]*z[i] for i in range(n*4)]); c.remove(c["Zone"]); c.active_color = c["Shade"]; c.render_color_index = c.find("Shade")
for o in P.values(): o.data.materials.clear()

for o in bpy.data.objects: o.select_set(o.name in P)
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", use_selection=True, export_materials="NONE", export_apply=True, export_texcoords=False, **SHADED)
print("EXPORTED", OUT, {k: len(v.data.polygons) for k, v in P.items()})
if PNG:   # with the baked colours; the desk colour is a red here
    for i, (k, o) in enumerate(P.items()):
        o.location = ((i - 2) * .6 if i < 5 else (i - 8)*1.25, 0 if i < 5 else -1.1, 0); m = material(k, (1, 1, 1), .85); t = nodes(m); v = t.nodes.new("ShaderNodeVertexColor"); v.layer_name = "Shade"; x = t.nodes.new("ShaderNodeMix"); x.data_type = "RGBA"; x.blend_type = "MULTIPLY"
        x.inputs[7].default_value = (*lin("#7a2a2a"), 1) if k in ("books", "stack") else (*lin("#a8744a"), 1); inv = t.nodes.new("ShaderNodeMath"); inv.operation = "SUBTRACT"; inv.inputs[0].default_value = 1
        t.links.new(v.outputs["Alpha"], inv.inputs[1]); t.links.new(v.outputs["Color"], x.inputs[6]); t.links.new(x.outputs[2], t.nodes["Principled BSDF"].inputs["Base Color"])
        if k in ("books", "stack"): t.links.new(inv.outputs[0], x.inputs[0])
        else: x.inputs[0].default_value = 1
        o.data.materials.append(m); o.scale = (1.6,)*3 if k in ("books", "stack") else (1,)*3
    cam = bpy.data.cameras.new("c"); co = bpy.data.objects.new("c", cam); bpy.context.collection.objects.link(co)
    co.location = (0, -6.6, 4); co.rotation_euler = (math.radians(60), 0, 0); cam.lens = 38; bpy.context.scene.camera = co
    picture(PNG, 1600, 700, samples=32)
