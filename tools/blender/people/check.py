# Numbers of the parts:  nice -n 5 ../bpyenv/bin/python check.py [name ...]        without names: all of out/
# triangles   against the limit of the kind of part
# open        edges with only one triangle: normal for hair (the inner side is left out where nobody sees it) and for what is hidden under other cloth; a jump after a change means a hole
# scalp       hair: how deep the deepest point lies in the head (mm, must stay above -6) and how far the hair stands off above the ears (three quarters of all points are nearer)
# eyes        hair: share of the two eyes that is covered seen from the front (must stay under 8 %)
# hats        every hair under every hat: share of pressed points that come through the hat (must stay under 1 %)
import glob, os, sys

ROOT = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(ROOT, "common"))
from base import *

LIMIT = {"head": 3600, "hair": 6000}
want = sys.argv[1:]
names = [n for n in sorted(os.path.basename(f)[:-4] for f in glob.glob(OUT + "/*.glb")) if not want or n in want]
bad = 0


def say(ok, *t):
    global bad
    bad += not ok
    print("  " if ok else "! ", *t)


def edges(m):
    """Open edges, points at the same place counted as one."""
    _, inv = np.unique(np.round(m["p"], 5), axis=0, return_inverse=True)
    T = inv.ravel()[m["t"]]
    T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]
    E = np.sort(np.vstack([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1)
    return int((np.unique(E, axis=0, return_counts=True)[1] == 1).sum())


def hits(T, O, D, far=3.0):
    return np.array([T.ray_cast(o.tolist(), d.tolist(), far)[3] or 0 for o, d in zip(O, D)])


def pressed(p, no, hat, tail):
    """What look.js does with hair under a hat (ffPress)."""
    p = p + np.array(tail) * (no >= 0.5)[:, None]
    c, r = np.array(HATC), np.array(HATR)
    d = p - c
    n = nrm(np.array([hat[0], 1.0, hat[1]]))
    far = np.linalg.norm(d / r, axis=1) / hat[3]
    k = smooth(-0.075, 0.0, d @ n - hat[2])
    return c + d * (1 + k * (np.minimum(1, 1 / np.maximum(far, 1e-3)) - 1))[:, None], d @ n - hat[2]


head, total = tree(part("head")), 0
for name in names:
    m = part(name)
    n, kind = len(m["t"]), name.split("_")[0].rstrip("0123456789")
    lim = LIMIT.get(kind, 1400)
    total += n
    line = f"{name:15s} {n:5d} of {lim} triangles   open {edges(m):4d}"
    e = max(float(np.linalg.norm(m["p"][m["t"][:, a]] - m["p"][m["t"][:, b]], axis=1).max()) for a, b in ((0, 1), (1, 2), (2, 0)))
    if e > 0.45:  # a point that flew away
        line += f"   longest edge {e:.2f}"
    ok = n <= lim and np.isfinite(m["p"]).all() and e <= 0.45
    if kind == "hair":
        d = SK.f(m["p"].astype(F))
        # the eyes: rays from the front
        g = np.array([(q * 0.133 + x, -0.083 + y, -0.9) for q in (-1, 1) for x in np.linspace(-0.05, 0.05, 11) for y in np.linspace(-0.06, 0.05, 12)])
        cover = float((hits(tree(m), g, np.tile([0, 0, 1.0], (len(g), 1)), 0.75) > 0).mean())
        up = (m["p"][:, 1] > 0.2) & (m["c"][:, 3] < 0.5)
        line += f"   scalp {d.min() * 1000:5.1f} mm, crown off {np.percentile(d[up], 75) * 1000:3.0f} mm   eyes {cover * 100:4.1f} %   top {m['p'][:, 1].max():.3f}"
        ok = ok and d.min() > -0.006 and cover < 0.08
        for k in ("ff_clip", "ff_fringe"):
            ok = ok and k in m["extras"]
    say(ok, line)
print(f"   {total} triangles in {len(names)} parts")

HATS = [n for n in names if "ff_hat" in part(n)["extras"]] or [os.path.basename(f)[:-4] for f in glob.glob(OUT + "/hat_*.glb") if not want]
hairs = [n for n in names if n.startswith("hair")] if any(n.startswith("hair") for n in names) else [os.path.basename(f)[:-4] for f in sorted(glob.glob(OUT + "/hair*.glb"))]
if want and not HATS and any(n.startswith("hair") for n in want):
    HATS = [n for n in (os.path.basename(f)[:-4] for f in glob.glob(OUT + "/hat_*.glb")) if "ff_hat" in part(n)["extras"]]
if HATS:
    print("   hats: points of the hair that come through")
for h in sorted(HATS):
    H = part(h)
    T = tree(H)
    c = np.array(HATC)
    row = []
    for x in hairs:
        m = part(x)
        p, over = pressed(m["p"], m["c"][:, 3], H["extras"]["ff_hat"], m["extras"].get("ff_tail", (0, 0, 0)))
        p = p[over > 0.020]
        d = p - c
        far = np.linalg.norm(d, axis=1)
        out = hits(T, np.tile(c, (len(p), 1)), nrm(d), 1.2)
        row.append((x, float(((out > 0) & (far > out + 0.002)).mean()) if len(p) else 0.0))
    say(max(v for _, v in row) < 0.01, f"{h:15s}", "  ".join(f"{x} {v * 100:.1f}%" for x, v in row))
print("all fine" if not bad else f"{bad} lines need a look (!)")
sys.exit(bool(bad))
