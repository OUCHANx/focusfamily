# Bundle chosen KayKit (CC0, Kay Lousberg) models into assets/kaykit.glb, one named object per model, textures embedded.
# Run: Blender -b -P tools/blender/kaykit.py -- <packs folder> assets/kaykit.glb
# Packs: github.com/KayKit-Game-Assets/KayKit-Furniture-Bits-1.0, -Restaurant-Bits-1.0, -City-Builder-Bits-1.0 (all CC0).
# The colours of the packs are louder than ours: tint() pulls their pictures towards the palette of the app (PAL in js/app/scene3d.js). It runs when the plain file gets its
# soft shade (tools/build-assets.sh kaykit -> shade.py), so tools/models/kaykit.glb keeps the colours of the packs.
import bpy, sys, os, re, mathutils

PULL = (.72, .3)   # how far hue and strength of a colour move towards the palette, and how far its lightness does
def tint(img):
    """Every point moves towards the palette colours near it (weighted, in OKLab, so that the soft gradients of the packs stay smooth)."""
    import numpy as np
    page = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "index.html"), encoding="utf-8").read()
    pal = np.array([[int(h[i:i+2], 16)/255 for i in (0, 2, 4)] for h in re.findall(r'"#([0-9a-f]{6})"', re.search(r"const PAL = \[(.*?)\]", page, re.S)[1])])
    M1 = np.array([[.4122214708, .5363325363, .0514459929], [.2119034982, .6806995451, .1073969566], [.0883024619, .2817188376, .6299787005]])
    M2 = np.array([[.2104542553, .7936177850, -.0040720468], [1.9779984951, -2.4285922050, .4505937099], [.0259040371, .7827717662, -.8086757660]])
    lab = lambda c: np.cbrt(np.where(c <= .04045, c/12.92, ((c + .055)/1.055)**2.4) @ M1.T) @ M2.T
    def rgb(x):
        c = np.clip((x @ np.linalg.inv(M2).T)**3 @ np.linalg.inv(M1).T, 0, 1)
        return np.where(c <= .0031308, c*12.92, 1.055*c**(1/2.4) - .055)
    w, h = img.size; px = np.empty(w*h*4, np.float32); img.pixels.foreach_get(px); px = px.reshape(-1, 4)
    col, back = np.unique((px[:, :3]*255 + .5).astype(np.uint8), axis=0, return_inverse=True)
    a, p = lab(col/255), lab(pal)
    d = ((a[:, None, 1:] - p[None, :, 1:])**2).sum(2) + .35*(a[:, None, 0] - p[None, :, 0])**2
    q = np.exp(-(d - d.min(1, keepdims=True))/.0022); t = (q @ p)/q.sum(1, keepdims=True)
    k = np.array([PULL[1], PULL[0], PULL[0]]); px[:, :3] = np.round(rgb(a + (t - a)*k)*255)[back.reshape(-1)]/255
    img.pixels.foreach_set(px.ravel()); img.update(); img.pack(); print("TINTED", img.name, len(col), "colours")

PICK = {
 "kaykit_furniture_bits": ["armchair_pillows","couch_pillows","bed_single_A","shelf_B_large_decorated","shelf_A_big","cabinet_medium_decorated","lamp_standing","lamp_table",
   "rug_oval_A","rug_rectangle_stripes_A","table_low","table_medium","cactus_medium_A","cactus_small_A","pictureframe_standing_A","pictureframe_large_A","book_set","pillow_A"],
 "kaykit_restaurant_bits": ["table_round_A_small_decorated","crate_carrots","jar_A_medium","menu","pot_A","shelf_papertowel_decorated"],
 "kaykit_city_builder_bits": ["bench","bush","streetlight","trash_A","firehydrant","watertower","box_A"],
}

def build(ROOT, OUT):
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

if __name__ == "__main__": build(*sys.argv[sys.argv.index("--")+1:][:2])
