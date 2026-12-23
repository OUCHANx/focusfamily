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
