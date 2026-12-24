# The Central Library of the town as it first was: a squat cream hall with four chunky columns, a pediment with three books, tall lit windows and a teal ribbed dome.
# (From 5 to 24 December 2026 a model made with image-to-3D stood in its place; the person asked for the first look back.)
# Run: tools/build-assets.sh library   (or Blender -b -P tools/blender/library.py -- out.glb [preview.png])
# Blender Z-up; the front faces -Y (= three.js +Z). Origin at ground centre. Units = town metres.
import bpy, sys, os, math, bmesh
from mathutils import Matrix
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from common import material, nodes, picture, shade, SHADED
argv = sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []
OUT = argv[0] if argv else "/tmp/library.glb"; PNG = argv[1] if len(argv) > 1 else None
bpy.ops.wm.read_factory_settings(use_empty=True)
MATS = {}
def mat(name, hexc, rough=.8, emit=0.0):
    if name in MATS: return MATS[name]
    c = tuple(int(hexc[i:i+2], 16)/255 for i in (1, 3, 5)); lin = tuple(((v+.055)/1.055)**2.4 if v > .04045 else v/12.92 for v in c)
    MATS[name] = m = material(name, lin, rough, emit); return m
def put(o, m):
    o.data.materials.clear(); o.data.materials.append(m); return o
def bev(o, w, seg=3, rim=False):   # rim: only the sharp edges (the two rims of a cylinder), not the many edges along its round side
    if w <= 0: return o
    md = o.modifiers.new("b", "BEVEL"); md.width = w; md.segments = seg; md.limit_method = "ANGLE" if rim else "NONE"
    bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier="b"); bpy.ops.object.shade_smooth(); return o
def cube(w, d, h, x=0, y=0, z=0, m=None, b=.08, seg=3):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z + h/2)); o = bpy.context.object; o.scale = (w, d, h)
    bpy.ops.object.transform_apply(scale=True); bev(o, min(b, min(w, d, h)*.45), 1 if min(w, d, h) < .7 else seg); return put(o, m) if m else o   # small pieces: one bevel step
def cyl(r1, r2, h, x=0, y=0, z=0, m=None, v=24, b=.05, rot=None):
    bpy.ops.mesh.primitive_cone_add(vertices=v, radius1=r1, radius2=r2, depth=h, location=(x, y, z + h/2)); o = bpy.context.object
    if rot: o.rotation_euler = rot; bpy.ops.object.transform_apply(rotation=True)
    bev(o, min(b, h*.4), 2, rim=v > 13); bpy.ops.object.shade_smooth(); return put(o, m) if m else o
def ball(r, x, y, z, sx=1, sy=1, sz=1, m=None, seg=20):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=(x, y, z), segments=seg, ring_count=seg//2); o = bpy.context.object
    o.scale = (sx, sy, sz); bpy.ops.object.transform_apply(scale=True); bpy.ops.object.shade_smooth(); return put(o, m) if m else o
def half_ball(r, x, y, z, sz=1, m=None):
    o = ball(r, x, y, z, 1, 1, sz, m)
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.bisect_plane(bm, geom=bm.verts[:]+bm.edges[:]+bm.faces[:], plane_co=(x, y, z), plane_no=(0, 0, -1), clear_outer=True)
    bmesh.ops.contextual_create(bm, geom=[e for e in bm.edges if e.is_boundary]); bm.to_mesh(o.data); bm.free(); return o
def arch(w, h, d, x, y, z, m):  # door/window: box + half disc on top, front face toward -Y
    r = w/2; a = cube(w, d, h - r, x, y, z, m, b=.04)
    t = cyl(r, r, d, x, y, z + h - r - d/2, m, v=24, b=.03, rot=(math.radians(90), 0, 0)); return [a, t]   # turned round its middle: the front of the disc lies in the front of the box, not in the wall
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
def lantern(x, y, z, metal, pane):
    return [cube(.1, .42, .1, x, y + .1, z + .62, metal, b=.03), cyl(.2, .06, .18, x, y - .1, z + .5, metal, v=8, b=.03), cube(.26, .26, .4, x, y - .1, z + .1, pane, b=.06), cube(.32, .32, .08, x, y - .1, z + .04, metal, b=.03)]
def planter(w, x, y, z, box, leaf, petals):
    out = [cube(w, .42, .3, x, y, z, box, b=.07)]; n = max(3, round(w/.3))
    for k in range(n):
        px = x - w/2 + w*(k + .5)/n; out.append(ball(.18, px, y, z + .34, 1, .9, .8, m=leaf, seg=10)); out.append(ball(.1, px + .05, y - .12, z + .44, m=petals[k % len(petals)], seg=8))
    return out

cream, stone, teal, tealD, wood, woodD, glow, gold, dark, white, pink, green = (mat("cream", "#f2e6cf"), mat("stone", "#cfc3ac"), mat("teal", "#4f8a7a", .45), mat("tealD", "#3d7062", .5),
  mat("wood", "#7a4a2e", .7), mat("woodD", "#573320", .75), mat("glow", "#ffcf86", .5, 1.1), mat("gold", "#e0b050", .4), mat("dark", "#3a2f3a"), mat("white", "#f4efe6"), mat("pink", "#f4b3c8"), mat("green", "#4f8a4f", .8))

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
p += door(2.6, 3.4, 0, -3.55, .7, wood, woodD, gold)          # big arched door
for x in (-5.0, 5.0): p += window(1.6, 2.6, x, -3.55, 1.7, stone, glow, bars=(1, 2))  # tall arched windows
for sx in (-1, 1):                                                              # side windows, quoins, plinth band, lanterns, planters
    for yy in (-1.6, 1.0, 3.0):
        for o in window(1.2, 2.3, 0, 0, 1.8, stone, glow, bars=(1, 2)):
            o.matrix_world = Matrix.Translation((sx*6.25, yy + .3, 0)) @ Matrix.Rotation(sx*math.radians(90), 4, "Z") @ o.matrix_world; p.append(o)
    for k in range(5): p.append(cube(.5 if k % 2 else .7, .22, .62, sx*(6.1 if k % 2 else 6.0), -3.5, .95 + k*.78, stone, b=.08))
    p += lantern(sx*2.2, -3.75, 2.6, dark, glow); p += planter(1.9, sx*5.0, -4.2, .72, woodD, green, [pink, white, gold])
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
        c = cube(.2, .1, R*.2, 0, 0, -R*.1, tealD, b=.03)
        c.rotation_euler = (math.radians(0) - el, 0, an + math.pi/2); c.location = (math.cos(an)*R*math.cos(el), .8 + math.sin(an)*R*math.cos(el), 6.45 + R*.85*math.sin(el)); p.append(c)
p.append(cyl(.5, .5, .9, 0, .8, 9.25, glow, v=16)); p.append(cyl(.75, .1, .7, 0, .8, 10.1, teal, v=16)); p.append(ball(.18, 0, .8, 10.9, m=gold))
# giant book sign above the door: three stacked books
for i, (c, w) in enumerate([("#c8553d", 2.4), ("#3d4a6a", 2.2), ("#e0b050", 2.0)]):
    bk = cube(w, .9, .38, 0, -5.15, 5.6 + i*.4, mat("bk"+c, c, .6), b=.1); bk.rotation_euler.z = (-.12, .1, -.05)[i]; p.append(bk)
    p.append(cube(w*.94, .82, .3, 0, -5.19, 5.64 + i*.4, white, b=.06))

# few draw calls: every matt colour in one shape with coloured corners; apart from it the lit panes ("glow": index.html switches them on in the evening) and the dome with its slight shine
root = bpy.data.objects.new("library", None); bpy.context.collection.objects.link(root)
bpy.context.view_layer.update()
matt = material("matt", (1, 1, 1), .8); n = nodes(matt); vc = n.nodes.new("ShaderNodeVertexColor"); vc.layer_name = "Shade"; n.links.new(vc.outputs[0], n.nodes["Principled BSDF"].inputs["Base Color"])
by = {}
shade([o for o in p if o.data.materials[0] is not glow], reach=1.6, ground=0, darkest=.68)   # soft shade in the corners, multiplied into the colours below
for o in p:
    m = o.data.materials[0]; own = m in (glow, teal)
    if not own:
        c = nodes(m).nodes["Principled BSDF"].inputs["Base Color"].default_value; N = len(o.data.vertices); a = o.data.color_attributes.get("Shade"); g = [1.0]*(N*4)
        if a: a.data.foreach_get("color", g)
        else: a = o.data.color_attributes.new("Shade", "FLOAT_COLOR", "POINT"); o.data.color_attributes.active_color = a
        a.data.foreach_set("color", [c[k % 4]*g[k] if k % 4 < 3 else 1 for k in range(N*4)]); put(o, matt)   # the same list as the shade: the exporter writes only the one that was made first
    by.setdefault(m.name if own else "matt", []).append(o)
for k, os_ in by.items():
    bpy.ops.object.select_all(action="DESELECT")
    for o in os_: o.select_set(True)
    bpy.context.view_layer.objects.active = os_[0]; bpy.ops.object.join(); o = bpy.context.object; o.name = "library_" + k; o.parent = root
for o in bpy.data.objects: o.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", use_selection=True, export_apply=True, **SHADED)
print("EXPORTED", OUT, {o.name: sum(len(f.vertices) - 2 for f in o.data.polygons) for o in root.children})
if PNG:
    cam = bpy.data.cameras.new("c"); co = bpy.data.objects.new("c", cam); bpy.context.collection.objects.link(co)
    co.location = (15, -25, 15); co.rotation_euler = (math.radians(66), 0, math.radians(31)); cam.lens = 38; bpy.context.scene.camera = co
    picture(PNG, 1400, 1000, sky=(.6, .68, .85), strength=.8)
