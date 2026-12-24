# Soft shade for finished models that have no script of ours (tools/models/: kaykit, library): reads the plain file, bakes every shape alone on a floor, writes it with vertex colours.
# Run: tools/build-assets.sh kaykit library   (or tools/blender/run.sh tools/blender/shade.py in.glb out.glb reach [darkest])
import bpy, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from common import shade, SHADED
a = sys.argv[sys.argv.index("--")+1:]; SRC, OUT, REACH = a[0], a[1], float(a[2]); DARK = float(a[3]) if len(a) > 3 else .6
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC, merge_vertices=False)
bpy.context.view_layer.update()
if os.path.basename(SRC) == "kaykit.glb":   # the pictures of the packs, tinted towards our palette (every picture once)
    from kaykit import tint
    for i in [i for i in bpy.data.images if i.size[0]]: tint(i)
ms = [o for o in bpy.data.objects if o.type == "MESH"]
for o in ms:
    low = min((o.matrix_world @ v.co).z for v in o.data.vertices)
    shade([o], reach=REACH, ground=low, only=[o], darkest=DARK)
bpy.ops.object.select_all(action="DESELECT")
for o in ms: o.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", use_selection=True, export_image_format="AUTO", **SHADED)
print("EXPORTED", OUT, len(ms))
