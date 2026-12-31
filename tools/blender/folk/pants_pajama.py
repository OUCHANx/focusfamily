"""星のパジャマ（下）: wide, soft trousers with a turned cuff, piping and the same print of stars as the shirt. Heights, lean and bones as the plain trousers, a little wider.
python pants_pajama.py <parts folder>"""
from common.sewn import *

mm = 1e-3
CUFF = 0.034
# one leg (the right one) at these heights: inner side, outer side, front, back (millimetres)
LEG = np.array([
    (0.060, 13, 160, -58, 106), (0.090, 13, 160, -58, 106), (0.120, 13, 159, -57, 106), (0.160, 13, 158, -53, 105), (0.200, 13, 156, -50, 103), (0.250, 13, 154, -49, 99),
    (0.300, 13, 152, -51, 97), (0.350, 14, 149, -55, 93), (0.400, 14, 146, -61, 86), (0.450, 12, 144, -66, 78), (0.500, 8, 143, -71, 77), (0.550, 4.5, 142, -75, 77), (0.585, 1, 141.5, -76, 77), (0.603, 0, 141, -76.5, 77),
])
# hips: half the width, front, back
HIPS = np.array([(0.600, 141, -76.5, 77), (0.640, 139.5, -77.5, 79), (0.668, 138, -79, 81), (0.700, 135, -79, 81), (0.745, 128, -78, 77), (0.790, 121, -77, 72), (0.840, 103, -76, 60)])
N = 14


def ring_(y, a):
    """the leg at a height; a = 0 at the inner side, 0.25 in front, 0.5 outside, 0.75 behind"""
    x0, x1, z0, z1 = [np.interp(y, LEG[:, 0], LEG[:, k]) * mm for k in range(1, 5)]
    c, s = np.cos(a * TAU), np.sin(a * TAU)
    p = 0.92  # a little fuller than an oval
    x = (x0 + x1) / 2 - np.sign(c) * np.abs(c) ** p * (x1 - x0) / 2
    zm = (z0 + z1) / 2
    z = zm - np.where(s > 0, zm - z0, z1 - zm) * np.sign(s) * np.abs(s) ** p
    return np.stack([x, np.broadcast_to(y, x.shape), z], -1)


def half_(y, a):
    """the right half of the hips: a = 0 the middle in front, 0.5 the side, 1 the middle behind"""
    w, z0, z1 = [np.interp(y, HIPS[:, 0], HIPS[:, k]) * mm for k in (1, 2, 3)]
    t = np.asarray(a) * math.pi
    c, s = np.cos(t), np.sin(t)
    z = np.where(c > 0, z0, -z1) * np.abs(c) ** 0.80 * np.where(c > 0, 1, -1)
    return np.stack([w * s**0.84, np.broadcast_to(y, z.shape), z], -1)


def net():
    a = np.arange(N + 1) / N
    hem = lambda P, k=1.0: P + np.stack([0 * P[:, 2], (0.085 - 0.28 * P[:, 2] - P[:, 1]) * k, 0 * P[:, 2]], -1)
    grow = lambda P, d: P + unit((P - P[:-1].mean(0)) * [1, 0, 1]) * d
    r = []
    low = ring_(0.085, a)
    inside = low[:-1].mean(0) + (low - low[:-1].mean(0)) * 0.80
    r.append(hem(inside) + [0, 0.026, 0])  # the dark inside
    r.append(grow(hem(low), 1.0 * mm) + [0, 0.0006, 0])
    r.append(grow(hem(low), 3.0 * mm) + [0, 0.0024, 0])
    r.append(grow(hem(low), 3.4 * mm) + [0, CUFF * 0.55, 0])
    r.append(grow(hem(low), 2.6 * mm) + [0, CUFF, 0])
    r.append(grow(hem(low), -1.6 * mm) + [0, CUFF - 0.002, 0])
    for y, k in ((0.140, 0.62), (0.175, 0.38), (0.218, 0.16), (0.265, 0), (0.312, 0), (0.350, 0), (0.381, 0), (0.411, 0), (0.442, 0), (0.482, 0), (0.540, 0), (0.582, 0), (0.603, 0)):
        p = ring_(y, a)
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
    # soft: the cloth sinks a little in front of the knee and stands out above the cuff
    i, y = np.arange(N + 1)[:, None] / N, G[..., 1]
    wave = 2.4 * mm * (np.sin(i * TAU * 3 + 0.6) * bell(y - 0.170, 0.045) + 0.8 * np.sin(i * TAU * 2 + 2.0) * bell(y - 0.400, 0.05))
    m = G[:-1, :19].mean(0)[None]
    G[:, :19] += unit((G[:, :19] - m) * [1, 0, 1]) * (wave[:, :19] * (np.arange(19) > 5))[..., None]
    G[[0, -1], 19:, 0] = 0
    return G


def bones(q):
    x, y, z = np.abs(q.x), q.y, q.z
    shin = 1 - st(0.330, 0.466, y)
    side = np.degrees(np.arctan2(x + 0.02, -z))  # 0 in front … 180 behind
    hips = st(np.interp(side, [40, 90, 140], [0.652, 0.622, 0.578]), 0.716, y)
    other = 0.5 * st(0.024, 0.0, x) * st(0.545, 0.600, y) * (1 - hips)  # the middle line goes with both legs
    leg = (1 - hips) * (1 - shin) - other
    r = q.right
    return {"hips": hips, "legR": leg if r else other, "legL": other if r else leg, "shinR" if r else "shinL": shin * (1 - hips)}


def make(folder):
    G = net()
    piece, sheets = {}, []
    far = ([0, 2.5, 4.7, 7, 9.3, 11.5, 14], [2, 3.6, 4.2, 5.4, 9, 13, 18, 19.6, 22])
    for right in (True, False):
        g = G if right else G[::-1] * [-1, 1, 1]
        P = Patch(g)
        free = P.on(*far).reshape(-1, 3)
        # the print: five in every height, on both legs in other places
        spots, rnd = [], np.random.default_rng(4 if right else 9)
        ys = np.arange(0.150, 0.70, 0.054)
        for r, y in enumerate(ys):
            for k in range(5):
                i = ((k + 0.5 * (r % 2) + rnd.uniform(-0.12, 0.12) + 0.3) / 5 * N) % N
                j = float(np.interp(y, g[int(round(i)), 6:, 1], np.arange(6, g.shape[1])))
                p = P.on([i], [j])[0, 0]
                d = P.on([i - 0.2, i + 0.2], [j])[:, 0], P.on([i], [j - 0.2, j + 0.2])[0]
                n = unit(np.cross(d[0][1] - d[0][0], d[1][1] - d[1][0]))
                n = n * np.sign(n @ ((p - g[:-1, int(j)].mean(0)) * [1, 0, 1]))
                spots.append((k + r // 2 + r % 2 + (0 if right else 1), (p, n)))
        clear = lambda p: abs(p[0]) > (0.036 if p[1] > 0.55 else 0.020)
        print_ = Print(scatter(spots, [(0.0140, 1), (0.0082, 3)], seed=6 if right else 7, clear=clear, away=free))

        def color(q, print_=print_):
            c = np.where(q.j > 5.3, print_(q), 0)
            # piping along the upper edge of the cuff
            return np.where((q.j > 3.80) & (q.j < 4.65), 3, c)

        def shade(q, right=right):
            a = q.i / N if right else 1 - q.i / N  # 0 inner side, 0.25 front, 0.5 outer side
            x = (a - 0.25) * 0.44 * np.where(a < 0.62, 1, 0) + np.where(a >= 0.62, (a - 0.75) * 0.44, 0)  # metres from the middle of the front (or of the back)
            front = a < 0.5
            k = 1.0 + 0.05 * bell(a - 0.25, 0.09) - 0.10 * bell(a, 0.10) - 0.10 * bell(a - 1, 0.10) - 0.035 * bell(a - 0.55, 0.07)
            s = 1 if right else -1
            for back, pts, w, d in (
                (0, [(-0.070, 0.420), (-0.020, 0.396), (0.050, 0.404)], 0.009, 0.10),
                (0, [(0.075, 0.372), (0.030, 0.356), (-0.020, 0.360)], 0.008, 0.08),
                (0, [(-0.060, 0.205), (-0.010, 0.186), (0.050, 0.196)], 0.009, 0.10),
                (0, [(0.070, 0.158), (0.020, 0.146), (-0.040, 0.152)], 0.008, 0.08),
                (0, [(-0.085, 0.630), (-0.045, 0.590), (0.000, 0.572)], 0.009, 0.09),
                (1, [(-0.075, 0.425), (-0.020, 0.404), (0.050, 0.416)], 0.009, 0.11),
                (1, [(0.070, 0.384), (0.015, 0.366), (-0.050, 0.374)], 0.008, 0.09),
                (1, [(-0.060, 0.190), (0.000, 0.168), (0.060, 0.180)], 0.009, 0.10),
                (1, [(0.080, 0.600), (0.030, 0.566), (-0.020, 0.560)], 0.009, 0.08),
            ):
                k = k + np.where(front != bool(back), fold(x, q.y, pts, w, d, light=0.55, ends=(0.2, 0.7)), 0)
            # the seams at both sides, the shade of the cuff, the dark inside
            k = k + seam((a - 0.5) * 0.44, 0.13, 0.0011, 0.04, 0.005) * (q.j > 5) * st(0.70, 0.66, q.y)
            k = k + np.where((q.y > 0.604) & (np.abs(q.x) < 0.02), seam(np.abs(q.x) - 0.0004, 0.10, 0.0011, 0.04, 0.005), 0)
            k = k - 0.28 * np.exp(-np.maximum(q.j - 5.0, 0) / 0.16) * (q.j > 4.6) - 0.20 * bell(q.j - 4.75, 0.12)
            k = k - 0.09 * bell(q.j - 1.6, 0.3) - 0.42 * st(1.1, 0.4, q.j)
            return k + brush(q, 0.018, seed=5 if right else 6)

        def held_(q, right=right):
            q.right = right
            return bones(q)

        s = Patch(g, col=color, shade=shade, bones=held_, far=far if right else ([14 - x for x in far[0][::-1]], far[1]), weld=True, name="right" if right else "left")
        sheets.append(s)
    save(folder, "pants_pajama", sheets, ["bottom", "bottomAcc", None], rest="#fffdf8")


if __name__ == "__main__":
    run({"pants_pajama": make})
