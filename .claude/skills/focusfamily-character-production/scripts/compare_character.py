"""Measure a character silhouette (front view, RGBA with transparent background, or any image + --bg tolerance)
and optionally compare it with another one (reference or target). Free libs only: Pillow, NumPy, OpenCV.

  python compare_character.py measure IMG [IMG ...]          -> JSON proportions per image
  python compare_character.py compare MODEL TARGET [--out diff.png]  -> IoU after normalising height & centre,
                                                                      band widths, symmetry, proportion errors
Proportions are fractions of total height H:
  head_h (top -> neck), head_w (widest row above neck incl. hair), heads_tall = H/head_h,
  torso_w (widest row between neck and crotch, arms excluded by taking the centre run), legs (crotch -> sole),
  hand_d (largest blob diameter outside the body column, approx), symmetry (IoU of mask vs its mirror).
"""
import sys, json, argparse
import numpy as np
from PIL import Image

def mask_of(path, tol=40):
    im = Image.open(path).convert("RGBA"); a = np.asarray(im)
    if a[..., 3].min() < 250:
        m = a[..., 3] > 16
    else:  # no transparency: differ from the mean corner colour
        rgb = a[..., :3].astype(int); c = np.concatenate([rgb[:4, :4].reshape(-1, 3), rgb[:4, -4:].reshape(-1, 3), rgb[-4:, :4].reshape(-1, 3), rgb[-4:, -4:].reshape(-1, 3)]).mean(0)
        m = np.abs(rgb - c).max(-1) > tol
    try:
        import cv2
        n, lab, st, _ = cv2.connectedComponentsWithStats(m.astype(np.uint8), 8)
        if n > 1:
            keep = 1 + np.argmax(st[1:, cv2.CC_STAT_AREA]); big = st[1:, cv2.CC_STAT_AREA].max()
            m = np.isin(lab, [i for i in range(1, n) if st[i, cv2.CC_STAT_AREA] > .02 * big])
    except ImportError:
        pass
    return m

def crop(m):
    ys, xs = np.where(m); return m[ys.min():ys.max() + 1, xs.min():xs.max() + 1]

def run_at(m, y, x):
    if not m[y, x]: return 0
    l = x; r = x
    while l > 0 and m[y, l - 1]: l -= 1
    while r < m.shape[1] - 1 and m[y, r + 1]: r += 1
    return r - l + 1

def measure(m):
    m = crop(m); H, W = m.shape
    cols = np.where(m.any(0))[0]
    # body axis: centre of the feet (bottom 6% of rows)
    fy = np.where(m[int(H * .94):].any(0))[0]; cx = int((fy.min() + fy.max()) / 2)
    w = m.sum(1)
    # neck: narrowest whole row between 30% and 56% of the height (chin / collar, above the arms)
    lo, hi = int(H * .3), int(H * .56); neck = lo + int(np.argmin(w[lo:hi]))
    head_w = w[:neck].max()
    # crotch: first row (from below the hips) where the axis column is empty, scanning up from the feet
    # (shoes may touch each other, so only look down to 92% of the height)
    crotch = next((y for y in range(neck + 5, int(H * .92)) if not m[y, cx]), H - 1)
    runs = np.array([run_at(m, y, cx) for y in range(H)])
    mid = neck + (crotch - neck) // 2; torso_w = int(np.median(runs[max(neck + 1, mid - 3):mid + 4])) if crotch > neck + 4 else 0
    sym = (m & m[:, ::-1]).sum() / max(1, (m | m[:, ::-1]).sum())
    return dict(H=H, heads_tall=round(H / neck, 3), head_h=round(neck / H, 3), head_w=round(head_w / H, 3),
                head_w_over_h=round(head_w / neck, 3), torso_w=round(torso_w / H, 3), head_over_torso=round(head_w / max(1, torso_w), 3),
                torso_h=round((crotch - neck) / H, 3), legs=round((H - crotch) / H, 3), symmetry=round(float(sym), 3))

def norm(m, size=256):
    m = crop(m); H, W = m.shape; s = size / H
    im = Image.fromarray((m * 255).astype(np.uint8)).resize((max(1, int(W * s)), size), Image.BILINEAR)
    a = np.asarray(im) > 127; out = np.zeros((size, size * 2), bool); x0 = size - a.shape[1] // 2
    out[:, max(0, x0):x0 + a.shape[1]] = a[:, :min(a.shape[1], size * 2 - x0)]; return out

def compare(a, b, out=None):
    A, B = norm(a), norm(b); iou = (A & B).sum() / max(1, (A | B).sum())
    bands = [round(float(A[int((i + .5) * 25.6)].sum() - B[int((i + .5) * 25.6)].sum()) / 256, 3) for i in range(10)]
    ma, mb = measure(a), measure(b)
    err = {k: round(ma[k] - mb[k], 3) for k in ("heads_tall", "head_w_over_h", "head_over_torso", "legs", "torso_h", "head_w")}
    if out:
        img = np.full(A.shape + (3,), 245, np.uint8); img[A & B] = (90, 90, 100); img[A & ~B] = (60, 120, 240); img[~A & B] = (240, 120, 120)
        Image.fromarray(img).resize((1024, 512), Image.NEAREST).save(out)
    return dict(iou=round(float(iou), 3), band_width_diff=bands, model=ma, target=mb, error=err)

if __name__ == "__main__":
    p = argparse.ArgumentParser(); p.add_argument("cmd"); p.add_argument("imgs", nargs="+"); p.add_argument("--out"); p.add_argument("--tol", type=int, default=40)
    a = p.parse_args()
    if a.cmd == "measure":
        print(json.dumps({f.split("/")[-1]: measure(mask_of(f, a.tol)) for f in a.imgs}, indent=1))
    else:
        print(json.dumps(compare(mask_of(a.imgs[0], a.tol), mask_of(a.imgs[1], a.tol), a.out), indent=1))
