# Fit a building made with Higgsfield image-to-3D (from our own picture) into the town.
# Run: Blender -b -P tools/blender/hf_building.py -- raw.glb out.glb name width
# Scales it to `width` metres across, puts the origin at the ground centre, keeps the front facing -Y
# (three.js +Z, same as buildings.glb), shrinks the texture to 1024 px JPEG and names the node `name`.
import bpy, sys
from mathutils import Vector
a = sys.argv[sys.argv.index("--")+1:]; RAW, OUT, NAME, WIDTH = a[0], a[1], a[2], float(a[3])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=RAW)
ms = [o for o in bpy.data.objects if o.type == "MESH"]
bpy.ops.object.select_all(action="DESELECT")
for o in ms: o.select_set(True)
bpy.context.view_layer.objects.active = ms[0]
if len(ms) > 1: bpy.ops.object.join()
o = bpy.context.object; o.parent = None
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
pts = [Vector(c) for c in o.bound_box]; mn = [min(p[i] for p in pts) for i in range(3)]; mx = [max(p[i] for p in pts) for i in range(3)]
s = WIDTH / (mx[0] - mn[0])
for v in o.data.vertices: v.co = Vector(((v.co.x - (mn[0]+mx[0])/2)*s, (v.co.y - (mn[1]+mx[1])/2)*s, (v.co.z - mn[2])*s))
for e in [x for x in bpy.data.objects if x.type != "MESH"]: bpy.data.objects.remove(e)
o.name = NAME; o.data.name = NAME
for img in bpy.data.images:
    if img.size[0] > 1024: img.scale(1024, 1024)
d = o.dimensions; print("FIT", NAME, round(d.x, 2), round(d.y, 2), round(d.z, 2), len(o.data.vertices))
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_image_format="JPEG", export_jpeg_quality=85)
