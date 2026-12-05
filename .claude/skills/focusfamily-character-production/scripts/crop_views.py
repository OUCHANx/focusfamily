"""Split a 3-view design sheet (front, side, back on white) into square crops: blender -b -P crop_views.py -- <sheet.png> <out_dir>"""
import bpy, sys, os
import numpy as np
src, outdir = sys.argv[sys.argv.index("--")+1:][:2]
im = bpy.data.images.load(src); W, H = im.size
a = np.array(im.pixels[:], dtype=np.float32).reshape(H, W, 4)
ink = ~(a[..., :3].min(axis=2) > .93).all(axis=0)
runs = []; x = 0
while x < W:
    if ink[x]:
        s = x
        while x < W and ink[x]: x += 1
        runs.append([s, x])
    x += 1
# merge runs separated by small gaps (< 25 px)
m = [runs[0]]
for r in runs[1:]:
    if r[0] - m[-1][1] < 25: m[-1][1] = r[1]
    else: m.append(r)
m = sorted(m, key=lambda r: r[1]-r[0], reverse=True)[:3]; m.sort()
print("runs", m)
for (s, e), name in zip(m, ("front", "left", "back")):
    c = a[:, s:e]; w = e - s; S = max(H, w) + 80; sq = np.ones((S, S, 4), np.float32)
    ox, oy = (S-w)//2, (S-H)//2; sq[oy:oy+H, ox:ox+w] = c
    img = bpy.data.images.new(name, S, S); img.pixels = sq.ravel().tolist(); img.filepath_raw = os.path.join(outdir, f"{name}.png"); img.file_format = "PNG"; img.save()
