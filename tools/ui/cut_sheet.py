"""Cut a 3x2 sheet of generated icons (plain white background) into transparent images.
blender -b -P tools/ui/cut_sheet.py -- sheet.png out_dir size name1 ... name6   (one name = one icon on the whole image)
Background = near-white pixels connected to the cell border (flood fill), so white
highlights inside an icon stay. Edge pixels get soft alpha. Output: <name>.webp, square."""
import bpy, sys, os, numpy as np
a = sys.argv[sys.argv.index("--")+1:]
src, out, size, names = a[0], a[1], int(a[2]), a[3:]
COLS, ROWS = (3, 2) if len(names) > 1 else (1, 1)
os.makedirs(out, exist_ok=True)
im = bpy.data.images.load(src); W, H = im.size
px = np.array(im.pixels[:], dtype=np.float32).reshape(H, W, 4)[::-1]  # top row first
def dil(m):
    d = m.copy(); d[1:] |= m[:-1]; d[:-1] |= m[1:]; d[:, 1:] |= m[:, :-1]; d[:, :-1] |= m[:, 1:]; return d
for k, n in enumerate(names):
    c, r = k % COLS, k // COLS
    x0, x1, y0, y1 = c*W//COLS, (c+1)*W//COLS, r*H//ROWS, (r+1)*H//ROWS
    cell = px[y0:y1, x0:x1, :3]
    mn, mx = cell.min(2), cell.max(2)
    white = (mn > .925) & (mx - mn < .05)
    bg = np.zeros_like(white); bg[0, :] = bg[-1, :] = True; bg[:, 0] = bg[:, -1] = True; bg &= white
    while True:
        nb = dil(bg) & white
        if nb.sum() == bg.sum(): break
        bg = nb
    fg = ~bg
    # soft edge: pixels near the boundary get alpha from how far they are from white
    edge = dil(bg) & fg | dil(fg) & bg
    alpha = fg.astype(np.float32)
    soft = np.clip((.97 - mn) / .12, 0, 1)
    alpha[edge] = soft[edge]
    ys, xs = np.where(alpha > .05)
    by0, by1, bx0, bx1 = ys.min(), ys.max()+1, xs.min(), xs.max()+1
    side = int(max(by1-by0, bx1-bx0) * 1.06)
    sq = np.zeros((side, side, 4), np.float32)
    oy, ox = (side-(by1-by0))//2, (side-(bx1-bx0))//2
    sq[oy:oy+by1-by0, ox:ox+bx1-bx0, :3] = cell[by0:by1, bx0:bx1]
    sq[oy:oy+by1-by0, ox:ox+bx1-bx0, 3] = alpha[by0:by1, bx0:bx1]
    img = bpy.data.images.new(n, side, side, alpha=True)
    img.pixels = sq[::-1].ravel()
    img.scale(size, size)
    img.filepath_raw = os.path.join(out, n + ".webp"); img.file_format = "WEBP"
    bpy.context.scene.render.image_settings.quality = 90
    img.save()
    print("ok", n, side)
