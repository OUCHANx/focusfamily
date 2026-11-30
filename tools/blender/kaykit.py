# Bundle chosen KayKit (CC0, Kay Lousberg) models into assets/kaykit.glb, one named object per model, textures embedded.
# Run: Blender -b -P tools/blender/kaykit.py -- <packs folder> assets/kaykit.glb
# Packs: github.com/KayKit-Game-Assets/KayKit-Furniture-Bits-1.0, -Restaurant-Bits-1.0, -City-Builder-Bits-1.0 (all CC0).
import bpy, sys, os, mathutils
argv = sys.argv[sys.argv.index("--")+1:]; ROOT, OUT = argv[0], argv[1]
PICK = {
 "kaykit_furniture_bits": ["armchair_pillows","couch_pillows","bed_single_A","shelf_B_large_decorated","shelf_A_big","cabinet_medium_decorated","lamp_standing","lamp_table",
   "rug_oval_A","rug_rectangle_stripes_A","table_low","table_medium","cactus_medium_A","cactus_small_A","pictureframe_standing_A","pictureframe_large_A","book_set","pillow_A"],
 "kaykit_restaurant_bits": ["table_round_A_small_decorated","crate_carrots","jar_A_medium","menu","pot_A","shelf_papertowel_decorated"],
 "kaykit_city_builder_bits": ["bench","bush","streetlight","trash_A","firehydrant","watertower","box_A"],
}
bpy.ops.wm.read_factory_settings(use_empty=True)
done = {}
for pack, names in PICK.items():
    folder = next(os.path.join(dp) for dp, dn, fn in os.walk(ROOT) if dp.endswith(os.path.join(pack, "Assets", "gltf")))
    for n in names:
        before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(folder, n + ".gltf")); new = [o for o in bpy.data.objects if o not in before]
        meshes = [o for o in new if o.type == "MESH"]
        bpy.ops.object.select_all(action="DESELECT")
        for o in meshes: o.select_set(True)
        bpy.context.view_layer.objects.active = meshes[0]
        bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM"); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        if len(meshes) > 1: bpy.ops.object.join()
        ob = bpy.context.view_layer.objects.active; key = (pack.split("_")[1] + "_" + n) if n in ("chair_A",) else n; ob.name = key; ob.data.name = key
        for o in new:
            if o.name in bpy.data.objects and o.type != "MESH": bpy.data.objects.remove(o)
        bb = [ob.matrix_world @ mathutils.Vector(c) for c in ob.bound_box]
        done[key] = tuple(round(max(p[i] for p in bb) - min(p[i] for p in bb), 2) for i in range(3))
bpy.ops.object.select_all(action="SELECT")
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", use_selection=True, export_image_format="AUTO")
print("EXPORTED", OUT); [print("SIZE", k, v) for k, v in done.items()]
