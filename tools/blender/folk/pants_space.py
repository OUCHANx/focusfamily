"""うちゅうふく（下）: soft, padded trousers that belong to top_space: an orange band round the thigh, three padded rolls at the knee, a blue ring at the ankle. Heights, lean and bones as pants_pajama.
python pants_space.py <parts folder>"""
from common.long import *

CUFF = 0.036
# one leg (the right one) at these heights: inner side, outer side, front, back (millimetres)
LEG = np.array([
    (0.060, 12, 162, -59, 108), (0.090, 12, 162, -59, 108), (0.120, 12, 162, -59, 108), (0.160, 11, 161, -56, 108), (0.200, 11, 160, -54, 107), (0.250, 11, 159, -53, 104),
    (0.300, 11, 157, -55, 101), (0.350, 12, 153, -58, 96), (0.400, 12, 150, -63, 89), (0.450, 10, 149, -68, 82), (0.500, 6, 147, -73, 80), (0.550, 3.5, 145, -76.5, 79), (0.585, 1, 142.5, -77, 78), (0.603, 0, 141, -76.5, 77),
])
# hips: half the width, front, back
HIPS = np.array([(0.600, 141, -76.5, 77), (0.640, 139.5, -77.5, 79), (0.668, 138, -79, 81), (0.700, 135, -79, 81), (0.745, 128, -78, 77), (0.790, 121, -77, 72), (0.840, 103, -76, 60)])
N = 14
BAND = (0.512, 0.543)
ROLLS, DEEP = (0.364, 0.390, 0.416), (0.351, 0.377, 0.403, 0.429)


def ring_(y, a):
    """the leg at a height; a = 0 at the inner side, 0.25 in front, 0.5 outside, 0.75 behind"""
    x0, x1, z0, z1 = [np.interp(y, LEG[:, 0], LEG[:, k]) * mm for k in range(1, 5)]
    c, s = np.cos(a * TAU), np.sin(a * TAU)
    p = 0.92
    zm = (z0 + z1) / 2
    x = (x0 + x1) / 2 - np.sign(c) * np.abs(c) ** p * (x1 - x0) / 2
    return np.stack([x, np.broadcast_to(y, x.shape), zm - np.where(s > 0, zm - z0, z1 - zm) * np.sign(s) * np.abs(s) ** p], -1)


def half_(y, a):
    """the right half of the hips: a = 0 the middle in front, 0.5 the side, 1 the middle behind"""
    w, z0, z1 = [np.interp(y, HIPS[:, 0], HIPS[:, k]) * mm for k in (1, 2, 3)]
    c, s = np.cos(np.asarray(a) * math.pi), np.sin(np.asarray(a) * math.pi)
    z = np.where(c > 0, z0, -z1) * np.abs(c) ** 0.80 * np.where(c > 0, 1, -1)
    return np.stack([w * s**0.84, np.broadcast_to(y, z.shape), z], -1)


def net():
    a = np.arange(N + 1) / N
    hem = lambda P: P + np.stack([0 * P[:, 2], 0.085 - 0.28 * P[:, 2] - P[:, 1], 0 * P[:, 2]], -1)
    grow = lambda P, d: P + unit((P - P[:-1].mean(0)) * [1, 0, 1]) * d
    low = ring_(0.085, a)
    inside = low[:-1].mean(0) + (low - low[:-1].mean(0)) * 0.80
    r = [hem(inside) + [0, 0.026, 0]] + [grow(hem(low), d * mm) + [0, h, 0] for d, h in ((0.4, 0.0002), (5.2, 0.0085), (5.2, CUFF - 0.0085), (-0.6, CUFF))]
    for y, k, d in ((0.155, 0.55, 1), (0.215, 0.17, 1.5), (0.285, 0, 1), (0.351, 0, -2.4), (0.364, 0, 3.4), (0.377, 0, -2.4), (0.390, 0, 3.8), (0.403, 0, -2.4), (0.416, 0, 3.4), (0.429, 0, -2.4), (0.472, 0, 1.5), (0.528, 0, 1.0), (0.584, 0, 0), (0.603, 0, 0)):
        p = grow(ring_(y, a), d * mm)
        r.append(p + np.stack([0 * p[:, 2], -0.28 * p[:, 2] * k, 0 * p[:, 2]], -1))
    # the crotch: one round line from the front to the back
    r[-1][[0, -1]] = [0, 0.601, 0.001]
    for y in (0.627, 0.662, 0.720, 0.835):
        p = half_(y, a)
        if y < 0.64:
            p[0], p[-1] = [0, y - 0.001, -0.063], [0, y, 0.060]
            p[1, 2], p[-2, 2] = p[1, 2] * 0.98, p[-2, 2] * 0.98
        r.append(p)
    G = np.stack(r, 1)
    G[[0, -1], 19:, 0] = 0
    return G


def bones(q):
    x, y, z = np.abs(q.x), q.y, q.z
    shin = 1 - st(0.330, 0.466, y)
    side = np.degrees(np.arctan2(x + 0.02, -z))
    hips = st(np.interp(side, [40, 90, 140], [0.652, 0.622, 0.578]), 0.716, y)
    other = 0.5 * st(0.024, 0.0, x) * st(0.545, 0.600, y) * (1 - hips)
    return {"hips": hips, "legR": (1 - hips) * (1 - shin) - other, "legL": other, "shinR": shin * (1 - hips)}


def make(folder):
    G = net()

    def shade(q):
        a = q.i / N  # 0 inner side, 0.25 front, 0.5 outer side, 0.75 behind
        k = 1.0 + 0.05 * bell(a - 0.25, 0.09) - 0.10 * bell(a, 0.10) - 0.10 * bell(a - 1, 0.10) - 0.03 * bell(a - 0.55, 0.07)
        for e in ROLLS:
            k = k + 0.055 * bell(q.y - e, 0.0052)
        for e in DEEP:
            k = k - 0.25 * bell(q.y - e, 0.0023) - 0.06 * bell(q.y - e, 0.0058)
        # the band
        out = (q.y < BAND[0]) | (q.y > BAND[1])
        k = k - sum(0.26 * bell(q.y - e, 0.0012) + 0.07 * np.exp(-np.abs(q.y - e) / 0.006) * out for e in BAND) + 0.04 * bell(q.y - sum(BAND) / 2, 0.007)
        # soft folds between them, the seam at the outer side
        x = np.where(a < 0.62, a - 0.25, a - 0.75) * 0.44
        for back, pts, w, d in ((0, [(-0.070, 0.478), (-0.020, 0.462), (0.045, 0.470)], 0.009, 0.09), (0, [(0.070, 0.300), (0.015, 0.286), (-0.045, 0.294)], 0.009, 0.08), (0, [(-0.060, 0.176), (0.000, 0.160), (0.055, 0.170)], 0.009, 0.10), (0, [(-0.085, 0.630), (-0.045, 0.592), (0.000, 0.576)], 0.009, 0.09), (1, [(-0.070, 0.482), (-0.010, 0.460), (0.055, 0.474)], 0.009, 0.10), (1, [(0.065, 0.310), (0.010, 0.290), (-0.055, 0.300)], 0.009, 0.09), (1, [(-0.060, 0.180), (0.000, 0.158), (0.060, 0.170)], 0.009, 0.10), (1, [(0.080, 0.610), (0.030, 0.578), (-0.020, 0.572)], 0.009, 0.08)):
            k = k + np.where((a < 0.5) != bool(back), fold(x, q.y, pts, w, d, light=0.55, ends=(0.2, 0.7)), 0)
        k = k + seam((a - 0.5) * 0.44, 0.17, 0.0012, 0.05, 0.006) * (q.j > 4.3) * (out)
        k = k + np.where((q.y > 0.604) & (np.abs(q.x) < 0.02), seam(np.abs(q.x) - 0.0004, 0.10, 0.0011, 0.04, 0.005), 0)
        # the ring at the ankle
        k = k - 0.30 * bell(q.j - 4.0, 0.16) - 0.12 * st(1.9, 1.0, q.j) + 0.05 * bell(q.j - 2.6, 0.4) - 0.36 * st(1.1, 0.4, q.j)
        return k + brush(q, 0.014, seed=5)

    far_i = [0, 2.5, 4.7, 7, 9.3, 11.5, 14]
    leg = Patch(G, col=lambda q: np.where(q.j < 4.0, 2, np.where((q.y > BAND[0]) & (q.y < BAND[1]), 1, 0)), shade=shade, bones=bones, pair=True, far=(far_i, [1, 4, 9.5, 14, 18, 20, 22]), weld=True, name="leg")

    def strip(j0, j1, y0, y1, col, off):
        """from afar the two bands are pieces of their own"""
        P = leg.on(np.asarray(far_i, float), np.asarray([j0, j1], float))
        P = P + unit((P - P[:-1].mean(0)[None]) * [1, 0, 1]) * off
        at = np.linspace(0, 1, len(far_i))

        def f(u, v):
            a, b = (np.stack([np.interp(u, at, P[:, k, m]) for m in range(3)], -1) for k in (0, 1))
            lo, hi = (a, b) if y0 is None else (a + (b - a) * ((y - a[..., 1]) / (b[..., 1] - a[..., 1]))[..., None] for y in (y0, y1))
            return lo + (hi - lo) * np.asarray(v, float)[..., None]

        s = Sheet(f, None, (len(far_i) - 1, 1), col, 1.0, bones=bones, name="far band", fine=0.02)
        s.pair = True
        return facing(s, np.array([1.0, 0, 0]), 0.5)

    save(folder, "pants_space", [leg, strip(14, 18, 0.508, 0.547, 1, 0.003), strip(1, 4, None, None, 2, 0.004)], ["bottom", "bottomAcc", "bottomAcc2"], rest="#8d96b0")


if __name__ == "__main__":
    run({"pants_space": make})
