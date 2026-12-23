"""Room card pictures: crop each generated diorama (4:3) to the card's 16:10 and save places/<id>.webp at 960x600
and places/s/<id>.webp at 480x300 (for lists).
Usage: blender -b -P tools/ui/room_cards.py -- <folder with <id>.png> places"""
import bpy, sys, os, numpy as np
a = sys.argv[sys.argv.index("--") + 1:]; src, dst = a[0], a[1]
for f in sorted(os.listdir(src)):
    if not f.endswith(".png"): continue
    im = bpy.data.images.load(os.path.join(src, f)); w, h = im.size
    px = np.array(im.pixels[:], dtype=np.float32).reshape(h, w, 4)
    ch = int(w * 10 / 16); y0 = (h - ch) // 2
    crop = px[y0:y0 + ch].copy()
    out = bpy.data.images.new("c", w, ch); out.pixels = crop.ravel(); out.scale(960, 600)
    out.filepath_raw = os.path.join(dst, f[:-4] + ".webp"); out.file_format = "WEBP"
    bpy.context.scene.render.image_settings.quality = 80
    out.save(quality=80) if bpy.app.version >= (4, 0, 0) else out.save()
    print("saved", out.filepath_raw)
    out.scale(480, 300); os.makedirs(os.path.join(dst, "s"), exist_ok=True); out.filepath_raw = os.path.join(dst, "s", f[:-4] + ".webp")
    out.save(quality=74) if bpy.app.version >= (4, 0, 0) else out.save()
