# Shared by the build scripts in this folder: node materials without the old switch, and preview pictures that also work without a screen or GPU.
import bpy, os

def nodes(x):
    """Node tree of a material or world (before Blender 5 nodes had to be switched on; from Blender 6 the switch is gone)."""
    if not getattr(x, "use_nodes", True): x.use_nodes = True
    return x.node_tree

def material(name, lin, rough, emit=0.0, metal=0.0):
    m = bpy.data.materials.new(name); b = nodes(m).nodes["Principled BSDF"].inputs
    b["Base Color"].default_value = (*lin, 1); b["Roughness"].default_value = rough; b["Metallic"].default_value = metal
    if emit: b["Emission Color"].default_value = (*lin, 1); b["Emission Strength"].default_value = emit
    return m

def picture(png, w, h, samples=24, sky=(.6, .66, .8), strength=.7):
    """Renders the current camera with Cycles on the CPU (EEVEE and Workbench need a graphics driver and abort without one)."""
    import math
    sc = bpy.context.scene
    if not sc.world:
        sc.world = bpy.data.worlds.new("w"); bg = nodes(sc.world).nodes["Background"].inputs
        bg[0].default_value = (*sky, 1); bg[1].default_value = strength
    if not any(o.type == "LIGHT" for o in sc.objects):
        s = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN")); s.data.energy = 3; s.rotation_euler = (math.radians(50), math.radians(-20), math.radians(-30)); sc.collection.objects.link(s)
    sc.render.engine = "CYCLES"; sc.cycles.device = "CPU"; sc.cycles.samples = samples; sc.cycles.use_denoising = False
    sc.render.resolution_x, sc.render.resolution_y = w, h; sc.render.filepath = png
    bpy.ops.render.render(write_still=True); print("PICTURE", png)


def plain(path):
    """The files in assets/ are packed and Blender can neither open nor write them: the plain twin is in tools/build/."""
    d, name = os.path.split(os.path.abspath(path))
    if os.path.basename(d) != "assets": return path
    twin = os.path.join(os.path.dirname(d), "tools", "build", name); os.makedirs(os.path.dirname(twin), exist_ok=True)
    print("assets/" + name + " is a packed file: using tools/build/" + name + " (then: PACK_ONLY=1 sh tools/build-assets.sh " + name[:-4] + ")")
    return twin


# ---------------- soft shade ----------------
# How much of the sky every corner of a shape sees, baked with Cycles into the vertex colours ("Shade", grey). The materials of the app multiply it,
# so things keep darker corners without any work per frame. DARKEST: what is left of a colour in the darkest corner.
DARKEST = .6
def shade(targets, reach=1.0, ground=None, samples=48, darkest=DARKEST, only=None):
    """targets: the shapes that get the shade. reach: metres; what is further away throws none. ground: height of a helper floor that only throws shade.
    only: shapes that may throw shade besides the targets (None: everything in the scene)."""
    sc = bpy.context.scene
    if not sc.world: sc.world = bpy.data.worlds.new("w")
    sc.world.light_settings.distance = reach
    sc.render.engine = "CYCLES"; sc.cycles.device = "CPU"; sc.cycles.samples = samples; sc.cycles.use_denoising = False
    sc.render.threads_mode = "FIXED"; sc.render.threads = max(1, min((os.cpu_count() or 2) - 1, int(os.environ.get("FF_THREADS", 2))))
    helper = None
    if ground is not None:
        bpy.ops.mesh.primitive_plane_add(size=400, location=(0, 0, ground)); helper = bpy.context.object
    seen = {o: o.hide_render for o in sc.objects}
    if only is not None:
        for o in sc.objects: o.hide_render = not (o in only or o in targets or o is helper)
    for o in targets:
        me = o.data
        if "Shade" in me.color_attributes: me.color_attributes.remove(me.color_attributes["Shade"])
        ca = me.color_attributes.new("Shade", "FLOAT_COLOR", "POINT"); me.color_attributes.active_color = ca
        me.color_attributes.render_color_index = me.color_attributes.find("Shade")
        if not me.materials: me.materials.append(bpy.data.materials.get("shade_helper") or material("shade_helper", (1, 1, 1), 1))
    bpy.ops.object.select_all(action="DESELECT")
    for o in targets: o.select_set(True)
    bpy.context.view_layer.objects.active = targets[0]
    bpy.ops.object.bake(type="AO", target="VERTEX_COLORS")
    low = 1.0; total = n = 0; plain_ones = 0
    for o in targets:
        me = o.data; ca = me.color_attributes["Shade"]; N = len(me.vertices); v = [0.0]*(N*4); ca.data.foreach_get("color", v)
        a = v[0::4]
        # corners inside another piece see nothing at all; their black would run far into the large faces beside them: such a corner takes the shade of its neighbours
        near = [[] for _ in range(N)]
        for e in me.edges: near[e.vertices[0]].append(e.vertices[1]); near[e.vertices[1]].append(e.vertices[0])
        for _ in range(2):
            b = a[:]
            for i in range(N):
                if a[i] < .04:
                    q = [a[j] for j in near[i] if a[j] >= .04]
                    if q: b[i] = sum(q)/len(q)*.8
            a = b
        if sum(a)/N > .93: me.color_attributes.remove(ca); plain_ones += 1; continue   # hardly any shade: not worth its bytes
        for i in range(N):
            k = darkest + (1 - darkest)*min(1, a[i]*1.06)**.8
            k = round(k*25)/25   # few steps: packs far smaller and the steps are not visible
            v[i*4:i*4 + 4] = (k, k, k, 1); low = min(low, k); total += k; n += 1
        ca.data.foreach_set("color", v); me.update()
    for o, h in seen.items(): o.hide_render = h
    if helper: bpy.data.objects.remove(helper, do_unlink=True)
    print("SHADE", len(targets), "shapes,", plain_ones, "of them without,", n, "corners, darkest", round(low, 2), "mean", round(total/max(1, n), 2), flush=True)
SHADED = dict(export_vertex_color="ACTIVE", export_all_vertex_colors=False)   # for bpy.ops.export_scene.gltf
