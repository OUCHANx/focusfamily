"""制服スラックス: uniform trousers: straight, a pressed crease in front and behind, a waistband with loops, slanting pockets at the side, one welt pocket behind, a plain hem over the shoe.
python pants_slacks.py <parts folder>"""
from common.below import *

A = [0, 0.09, 0.17, 0.25, 0.33, 0.42, 0.5, 0.58, 0.67, 0.75, 0.83, 0.91, 1]


def crease(a):
    return bell(np.asarray(a) - 0.25, 0.035) + bell(np.asarray(a) - 0.75, 0.035)


def out(a, y):
    """the cloth stands up to an edge at the crease, from the hem to the upper thigh"""
    k = st(0.59, 0.50, y)
    return (3.6 * crease(a) * k - 1.5 * (1 - crease(a)) * k - 2.0 * st(0.40, 0.25, y) * st(0.06, 0.12, y)) * mm


LEG_ = Leg([0.086, 0.110, 0.170, 0.235, 0.300, 0.345, 0.378, 0.410, 0.445, 0.490, 0.540, 0.580], out=out, hem=0.30, hips=(0.630, 0.665, 0.705, 0.762, 0.800, 0.835), wave=0.55, a=A)
FOLDS_ = [
    (0, [(-0.080, 0.402), (-0.050, 0.388), (-0.022, 0.390)], 0.0050, 0.09),
    (1, [(-0.085, 0.416), (-0.050, 0.400), (-0.018, 0.404)], 0.0060, 0.11),
    (1, [(0.080, 0.386), (0.050, 0.374), (0.018, 0.379)], 0.0054, 0.09),
    (0, [(0.088, 0.142), (0.055, 0.124), (0.020, 0.127)], 0.0056, 0.09),
]


def shade(q):
    side = (q.a - 0.5) * 0.44
    x, front = across(q)
    behind = ~front
    y = q.y
    k = 1.0 + leg_folds(q, ("crotch", *FOLDS_), 1.1) * st(0.0, 0.05, np.minimum(q.a, 1 - q.a))
    k = k + seam(side, 0.22, 0.0012, 0.05, 0.006)
    # the crease: a thin light edge, on its outer side the cloth turns away
    long = st(0.592, 0.540, y)
    k = k + long * (0.16 * bell(x, 0.0016) - 0.24 * bell(x - 0.0034, 0.0018) - 0.055 * np.where(x > 0.003, np.exp(-np.maximum(x - 0.003, 0) / 0.020), 0) + 0.035 * np.where(x < 0, np.exp(np.minimum(x, 0) / 0.016), 0))
    # the slanting pocket: from the waistband down to the seam at the side
    o = mouth(q, [0.30, 0.35, 0.40, 0.45, 0.50], [0.775, 0.725, 0.682, 0.647, 0.620])
    here = front & (q.a > 0.31) & (y < 0.770)
    k = k + np.where(here, -0.34 * bell(o, 0.0014) + 0.06 * bell(o + 0.0030, 0.0016) - np.where(o > 0, 0.12 * np.exp(-np.maximum(o, 0) / 0.006), 0) - 0.11 * bell(o + 0.0062, 0.0009), 0)
    # behind: one welt with a button; a dart above it
    w = np.maximum(np.abs(q.x - 0.070) - 0.032, np.abs(y - 0.655) - 0.0048)
    k = k + np.where(behind, -0.32 * bell(w, 0.0012) + 0.05 * (w < -0.001) - 0.30 * bell(y - 0.655, 0.0009) * (w < 0) - 0.12 * np.where((w > 0) & (y < 0.655), np.exp(-np.maximum(w, 0) / 0.004), 0), 0)
    b = np.hypot(q.x - 0.070, y - 0.6405)
    k = k + np.where(behind, -0.30 * bell(b - 0.0046, 0.0011) + 0.10 * st(0.0044, 0.0034, b), 0)
    k = k + np.where(y > 0.604, seam(q.x - 0.0004, 0.24, 0.0012, 0.05, 0.006), 0)
    # the waistband, its loops
    k = k - 0.28 * bell(y - 0.775, 0.0013) + 0.04 * (y > 0.777)
    for a0 in (0.24, 0.56, 0.86):
        e = np.abs(q.a - a0) * 0.42 - 0.0045
        k = k + (y > 0.770) * (-0.24 * bell(e, 0.0011) + 0.04 * (e < 0))
    # the sewn line of the hem is hardly seen
    return k - 0.07 * bell(y + 0.27 * q.z - 0.115, 0.0011)


def hem():
    """the inner side of the hem, dark: one never looks up into an empty tube"""
    P = LEG_.G[:, 0]
    m = P[:-1].mean(0)
    G = np.stack([m + (P - m) * 0.78 + [0, 0.030, 0], P + unit((m - P) * [1, 0, 1]) * 0.004 + [0, 0.002, 0], P], 1)
    c = Cloth(G, col=0, shade=lambda q: 0.55 + 0.2 * st(1.0, 2.0, q.j), bones=leg_bones, loop=True, pair=True, far=False, weld=False, fine=0.4, name="hem")
    c.out = Patch(LEG_.G).out  # the cloth runs on round the edge, its good side is seen from inside
    return c


def make(folder):
    far = ([0, 1.5, 3, 5, 7, 9, 12], [0, 4, 7, 12, 13, 14.6, 18])
    finish(folder, "pants_slacks", [LEG_.piece(0, shade, far=far), hem()], ["bottom", None, None], rest="#ffffff")


if __name__ == "__main__":
    run({"pants_slacks": make})
