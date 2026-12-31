"""Hats for a feast: crown, nightcap, wizard's hat.   python tools/blender/folk/feast.py <parts folder> [hat_crown …]
Rim(front, back) says how high the edge of a hat sits, lines of (w, t) are its profile (common/hat.py); horn() bends a tip along places in space."""
import os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common.hat import *


def ang(q):
    return (q.u - 0.5) * TAU


def hat_crown(folder):
    """A small crown that sits on top of the hair: a round band, five soft points with a ball on each, three stones of one colour. Inside lies a flat lining of velvet, 1 cm below the valleys between the points; under it the hair is pressed flat (size + 2 in the numbers for ffHat)."""
    rim = Rim(1.489, 1.478, side=0.008, size=0.975)
    N = 5  # points
    HOLLOW, POINT = 0.041, 0.037  # metres: how high the wall is between the points, how much higher at a point
    LINING = 0.0305  # how high the lining lies in the middle; the skull ends at 0.027

    def high(a):
        return HOLLOW + POINT * np.abs(np.cos(a * N / 2)) ** 1.5

    wide = lambda t: 1.040 + 0.16 * np.maximum(t, 0) / 0.075

    def wall(u, v):
        # up outside, over the edge, down inside to the lining
        a, v = (np.asarray(u, float) - 0.5) * TAU, np.asarray(v, float)
        h = high(a)
        t = np.where(v < 0.62, 0.012 + (h - 0.012) * v / 0.62, np.where(v < 0.72, h, h + (0.012 - h) * (v - 0.72) / 0.28))
        return rim.at(a, wide(t) - np.interp(v, [0, 0.62, 0.72, 1], [0, 0, 0.030, 0.034]), t)

    def wall_shade(q):
        a = ang(q)
        h, t = high(a), (q.P - rim.q) @ rim.n
        k = 0.97 + 0.07 * st(0.02, 0.06, t) - 0.15 * np.exp(-np.maximum(t - 0.018, 0) / 0.008)
        k = k - 0.10 * bell(h - t - 0.0085, 0.0013) + 0.06 * st(0.007, 0.004, h - t)
        return np.where(q.v < 0.62, k, np.where(q.v < 0.72, 1.10, 0.90 - 0.10 * st(0.75, 1.0, q.v)))

    ball = lambda p, r: lambda u, v: p + np.stack([np.sin(v * math.pi) * np.sin(u * TAU), -np.cos(v * math.pi), -np.sin(v * math.pi) * np.cos(u * TAU)], -1) * r
    stone = lambda rx, ry: np.stack([np.cos(np.arange(10) / 10 * TAU) * rx, np.sin(np.arange(10) / 10 * TAU) * ry], 1)
    hoop = rim.pot(profile([(1.000, -0.004), (1.068, -0.001), (1.090, 0.009), (1.068, 0.0185), (1.020, 0.019)], 0.108))

    def stone_shade(q):
        # a stone: dark setting, a light corner above left, a light arc below right
        a, r = q.u * TAU, 1 - (q.v - 0.45) / 0.55
        k = 0.92 + 0.22 * bell(np.hypot(r * np.cos(a) + 0.38, r * np.sin(a) - 0.42), 0.20) + 0.10 * bell(r - 0.72, 0.10) * st(0.2, 0.9, np.cos(a + 0.8))
        return np.where(q.v < 0.40, 0.72, k)

    lining = rim.pot(profile([(1.050, 0.013), (0.900, 0.020), (0.700, 0.0265), (0.380, LINING), (0.0, LINING - 0.001)], 0.108))

    def lining_shade(q):
        # five wide soft folds from the button to the wall, a soft shade beside the wall
        fold = np.abs(np.mod(ang(q) * N / TAU + 0.5, 1) - 0.5) * TAU / N
        return 1.02 - 0.10 * bell(fold, 0.17) * st(1.0, 0.80, q.v) * st(0.05, 0.45, q.v) - 0.20 * np.exp(-q.s / 0.014)

    round_ = np.stack([np.cos(np.arange(8) / 8 * TAU), np.sin(np.arange(8) / 8 * TAU)], 1) * 0.0085
    sheets = [
        Sheet(hoop, (20, 3), (12, 1), half=True, shade=lambda q: 0.98 + 0.07 * bell(q.v - 0.56, 0.12) - 0.14 * st(0.22, 0.02, q.v) - 0.14 * st(0.82, 0.96, q.v), steps=[0, 0.30, 0.66, 1], name="band"),
        Sheet(wall, (25, 3), (10, 1), half=True, shade=wall_shade, steps=[0, 0.62, 0.72, 1], cut=(0, 0.62), name="wall"),
        Sheet(lining, (10, 2), (6, 1), half=True, col=1, shade=lining_shade, steps=[0, 0.5, 1], name="lining"),
        Sheet(button(round_, 0.0040, on(lining, 0.5, 0.999, up=(0, 0, 1), out=-1), soft=0.7), (8, 1), None, shade=lambda q: 0.86 + 0.18 * st(0.2, 0.8, q.v), steps=[0.25, 1], name="button"),
        Sheet(button(stone(0.0135, 0.0100), 0.0065, on(hoop, 0.5, 0.52, sink=0.0006), soft=0.5), (10, 2), None, col=2, shade=stone_shade, steps=[0, 0.42, 1], fine=1.5, name="stone"),
    ]
    for k in range(N):
        a = np.array((k - 2) / N * TAU)
        h = high(a)
        sheets.append(Sheet(ball(rim.at(a, wide(h) - 0.012, h + 0.0035), 0.0090), (7, 4), None, shade=lambda q: 0.86 + 0.20 * st(0.2, 0.8, q.v), name="ball"))
    for u0 in (0.5 - 1 / N, 0.5 + 1 / N):
        sheets.append(Sheet(button(stone(0.0085, 0.0070), 0.0050, on(hoop, u0, 0.52), soft=0.5), (10, 1), None, col=2, shade=lambda q: 0.80 + 0.24 * st(0.2, 0.7, q.v), steps=[0.25, 1], name="small stone"))
    for s in sheets:  # on the bone "arch": the app sets the whole crown higher and wider on fuller hair (piecesOf in js/chibi.js)
        s.bones = lambda q: {"arch": np.ones_like(q.y)}
    save(folder, "hat_crown", sheets, ["own", "acc", "acc2"], hat=rim.numbers[:3] + [round(rim.numbers[3] + 2, 4)])


def hat_nightcap(folder):
    """A nightcap: a narrow ribbed band, a soft cap that falls over to the left and hangs beside the ear down towards the shoulder, a star at its end, small stars on the cloth (flat pieces of their own, so that none is stretched)."""
    rim = Rim(1.434, 1.390, size=0.945, low=0.010)
    b, n = rim.q, rim.n
    # the last places: the end that hangs
    WAY = [(*(b + n * 0.018), 1.075, 0), (*(b + n * 0.055), 1.062, 4), (-0.006, 1.503, 0.028, 0.930, 14), (-0.026, 1.538, 0.032, 0.740, 32), (-0.068, 1.562, 0.036, 0.550, 58), (-0.122, 1.562, 0.040, 0.420, 92), (-0.174, 1.532, 0.043, 0.330, 126), (-0.210, 1.478, 0.045, 0.262, 152), (-0.230, 1.412, 0.044, 0.222, 166), (-0.234, 1.345, 0.037, 0.182, 180), (-0.224, 1.284, 0.028, 0.105, 192)]
    top = horn(rim, WAY, (-1, 0, 0.08))
    arch = lambda a, v, w, t: (w, t - 0.007 * np.sin(a) ** 2)  # the edge goes a little lower over the ears

    def shade(q):
        a, s = ang(q), q.s
        left = np.mod(a + math.pi / 2 + math.pi, TAU) - math.pi  # 0 = the side it falls to
        k = 0.98 + 0.05 * st(0.03, 0.10, s) - 0.20 * np.exp(-np.maximum(s - 0.010, 0) / 0.010)
        # where it folds over: a deep place below, folds that run out of it over the front and the back
        k = k - 0.22 * bell(left, 0.55) * bell(s - 0.125, 0.030)
        for c, w, l in ((0.70, 0.075, 1.0), (1.15, 0.06, 0.7), (-0.75, 0.075, 1.0), (-1.25, 0.06, 0.6)):
            k = k - 0.12 * l * bell(left - c - (s - 0.115) * np.sign(c) * 6.0, w) * st(0.035, 0.08, s) * st(0.200, 0.150, s)
        # the hanging end: two soft folds along it
        for c in (0.9, -1.7):
            k = k - 0.10 * bell(np.mod(left - c + math.pi, TAU) - math.pi, 0.22) * st(0.20, 0.27, s)
        return k - 0.12 * st(0.95, 1.0, q.v)

    RIBS = 40
    band = rim.pot(profile([(0.985, 0.010), (1.050, -0.003), (1.095, 0.003), (1.105, 0.014), (1.102, 0.028), (1.088, 0.0315), (1.040, 0.0315)]), arch)

    def band_shade(q):
        rib = 1 - np.abs(np.cos(ang(q) * RIBS / 2)) ** 0.5  # 1 in the valley between two ribs
        return 1.0 - 0.13 * rib * st(0.012, 0.020, q.s) - 0.16 * st(0.020, 0.006, q.s) - 0.12 * st(0.050, 0.060, q.s)

    def piece(u0, v0, r, turn_):
        """a star of cloth that follows the surface"""
        e = 1e-3
        one = lambda u, v: top(np.array(u), np.array(v))
        du, dv = 2 * e / np.linalg.norm(one(u0 + e, v0) - one(u0 - e, v0)), 2 * e / np.linalg.norm(one(u0, v0 + e) - one(u0, v0 - e))
        s = Sheet(top, (1, 1))

        def lay(x, y, z):
            u, v = u0 + np.asarray(x) * du, v0 + np.asarray(y) * dv
            return top(u, v) + s.normal(u, v) * (np.asarray(z) + 0.0010)[..., None]

        line = soft_star(r, r * 0.52, turn_, tip=0.24)[[1, 3, 5, 7, 9, 11, 13, 15, 17, 19]]
        o = np.vstack([line, line[:1]])

        def f(u, v):
            k = np.mod(np.asarray(u, float), 1) * 10
            i = np.minimum(k.astype(int), 9)
            k = (k - i)[..., None]
            p = (o[i] * (1 - k) + o[i + 1] * k) * (1 - np.asarray(v, float))[..., None]
            return lay(p[..., 0], p[..., 1], 0 * np.asarray(v, float))

        return Sheet(f, (10, 1), None, col=1, shade=1.0, out=-1, bend=lambda n_, q: np.broadcast_to(s.normal(np.array([u0]), np.array([v0]))[0], n_.shape), fine=0.5, name="little star")

    places = [(0.590, 0.165, 0.0165, -14), (0.545, 0.330, 0.0165, 25), (0.500, 0.105, 0.0130, 8), (0.345, 0.150, 0.0150, 20), (0.700, 0.260, 0.0190, 0), (0.830, 0.160, 0.0165, 12), (0.905, 0.270, 0.0180, -8), (0.080, 0.170, 0.0165, 16), (0.420, 0.400, 0.0140, 10)]
    hang = np.array([-0.2205, 1.2545, 0.0250])
    pend = soft_star(0.0290, 0.0152, turn_=6, tip=0.34)
    face = unit([-0.55, 0.05, -0.83])
    x = np.cross([0, 1.0, 0], face)
    lay = lambda a, b_, z: hang + np.asarray(a)[..., None] * -x + np.asarray(b_)[..., None] * np.array([0, 1.0, 0]) + np.asarray(z)[..., None] * face
    puffy = lambda up: Sheet(lambda u, v: button(pend, 1, lambda a, b_, z: lay(a, b_, 0 * z))(u, 0.3 + 0.7 * np.asarray(v, float)) + face * (up * 0.0085 * np.asarray(v, float) ** 0.6)[..., None], (20, 2), (10, 1) if up > 0 else None, col=1, shade=lambda q: 0.90 + 0.14 * st(0.0, 0.5, q.v), steps=[0, 0.35, 1], out=-1 if up > 0 else 1, name="hanging star")
    sheets = [
        Sheet(top, (24, 10), (10, 4), shade=shade, steps=[0, 0.10, 0.20, 0.29, 0.38, 0.47, 0.56, 0.66, 0.78, 0.90, 1], name="cap"),
        Sheet(band, (26, 4), (10, 1), out=-1, half=True, col=2, shade=band_shade, steps=[0, 0.22, 0.44, 0.78, 1], farf=rim.pot(profile([(1.105, -0.001), (1.100, 0.033)])), name="band"),
        puffy(1),
        puffy(-1),
        *[piece(*q) for q in places],
    ]
    save(folder, "hat_nightcap", sheets, ["own", "acc", "acc2"], hat=rim.numbers)


def hat_witch(folder):
    """A wizard's hat of felt: a wide brim with a soft wave, a tall crown with two creases and a tip that bends back, a ribbon with a moon on it, three little sparkles on the felt."""
    rim = Rim(1.455, 1.402, size=0.95, low=0.014)
    b, n = rim.q, rim.n
    cone = horn(rim, [(*(b + n * 0.002), 1.040, 0), (*(b + n * 0.046), 0.900, 0), (*(b + n * 0.090), 0.700, 2), (0.002, 1.556, 0.037, 0.505, 8), (0.002, 1.594, 0.048, 0.350, 24), (-0.006, 1.625, 0.070, 0.230, 48), (-0.018, 1.643, 0.100, 0.140, 75), (-0.026, 1.6455, 0.122, 0.085, 90), (-0.029, 1.6455, 0.1300, 0.0, 95)], (-0.25, 0, 1))

    def crown(u, v):
        # two shallow creases: the felt gives way a little
        p = cone(u, v)
        a = (np.asarray(u, float) - 0.5) * TAU
        d = 0.0030 * bell(v - 0.47 - 0.03 * np.cos(a - 0.6), 0.040) + 0.0030 * bell(v - 0.68 - 0.03 * np.cos(a + 1.4), 0.036)
        m = cone(np.mod(np.asarray(u, float) + 0.5, 1), v)
        return p + unit(m - p + 1e-9) * np.where(v < 0.95, d, 0)[..., None]

    def shade(q):
        a, s = ang(q), q.s
        k = 1.0 + 0.03 * st(0.10, 0.2, s) - 0.12 * np.exp(-np.maximum(s - 0.042, 0) / 0.006) * (s > 0.042)
        for c, w, p in ((0.47, 0.03, -0.6), (0.68, 0.03, 1.4)):
            d = q.v - c - w * np.cos(a + p)
            k = k - 0.17 * bell(d, 0.016) + 0.05 * bell(d - 0.045, 0.022)
        ribbon = 1.0 - 0.14 * bell(s, 0.006) - 0.07 * bell(s - 0.0375, 0.0014) - 0.07 * bell(s - 0.0055, 0.0014)
        return np.where(s < 0.042, ribbon, k)

    def brim(u, v):
        a = (np.asarray(u, float) - 0.5) * TAU
        way = np.interp(v, [0, 0.5, 0.54, 1], [0, 1, 1, 0])
        inn = np.interp(v, [0, 0.62, 1], [0, 0, 1])  # below it runs on to the hair and closes the crown: nobody looks in
        lift = np.interp(v, [0, 0.46, 0.49, 0.52, 0.55, 1], [1, 1, 0.8, 0, -0.8, -1]) * 0.0036
        w = 1.02 - 0.10 * inn + way * (0.60 + 0.035 * np.cos(3 * a + 0.4))
        return rim.at(a, w, -0.022 * way + (0.012 * np.cos(2 * a) + 0.010 * np.sin(3 * a + 0.8)) * way**2 + lift + 0.001 - 0.001 * inn)

    B = Sheet(brim, (1, 1)).high

    def brim_shade(q):
        a = ang(q)
        s = np.where(q.v < 0.52, q.s, B - q.s)
        k = 1.0 - 0.22 * np.exp(-s / 0.012) - 0.07 * bell(q.v - 0.455, 0.008) + 0.03 * np.sin(3 * a + 0.8) * st(0.02, 0.08, s)
        return np.where(q.v < 0.52, k, 0.90 - 0.12 * np.exp(-s / 0.03))

    # the moon alone: a bent strip, broad in the middle, its open side to the right above
    lay = on(crown, 0.442, 0.112)

    def moon(u, v):
        a = np.radians(72 + 256 * np.asarray(u, float))
        u = np.clip(u, 0, 1)
        half_ = 0.0088 * np.sin(u * math.pi) ** 0.72
        r = 0.0200 + half_ * (1 - 2 * np.asarray(v, float)) - 0.0052 * np.sin(u * math.pi)
        return lay(r * np.cos(a), r * np.sin(a) + 0.002, 0.0012 + 0.0062 * np.sin(np.clip(v, 0.0, 1.0) * math.pi) * np.sin(np.clip(u, 0, 1) * math.pi) ** 0.5)

    # sparkles with four points, painted: (u, v, size)
    spark = []
    for u0, v0, r in ((0.585, 0.300, 0.0160), (0.455, 0.480, 0.0125), (0.320, 0.330, 0.0140), (0.900, 0.300, 0.0160), (0.130, 0.420, 0.0125)):
        l = on(crown, u0, v0)
        p = l(0.0, 0.0, 0.0)
        spark.append((p, l(1.0, 0.0, 0.0) - p, l(0.0, 1.0, 0.0) - p, r))

    def colour(q):
        k = np.zeros(q.u.shape, bool)
        for p, x, y, r in spark:
            d = q.P - p
            k |= (np.sqrt(np.abs(d @ x) / (0.80 * r)) + np.sqrt(np.abs(d @ y) / r) < 1.06) & (np.linalg.norm(d, axis=-1) < 1.3 * r)
        return np.where(q.s < 0.042, 2, np.where(k, 1, 0))

    sheets = [
        Sheet(crown, (26, 11), (10, 4), col=colour, shade=lambda q: np.where((colour(q) == 1) & (q.s > 0.042), 1.0, shade(q)), steps=[0, 0.135, 0.29, 0.42, 0.47, 0.54, 0.63, 0.69, 0.77, 0.89, 0.965, 1], name="crown"),
        Sheet(rim.pot(lambda v: np.stack([1.065 - 0.10 * np.asarray(v), 0.042 * np.asarray(v)], -1)), None, (10, 1), half=True, col=2, fine=0.2, name="ribbon from afar"),
        Sheet(brim, (32, 4), (12, 1), shade=brim_shade, fine=0.8, steps=[0, 0.25, 0.47, 0.54, 1], cut=(0, 0.5), name="brim"),
        Sheet(moon, (12, 2), (4, 1), col=1, shade=lambda q: 0.98 + 0.08 * bell(q.v - 0.35, 0.2) - 0.14 * st(0.80, 1.0, q.v) - 0.08 * st(0.12, 0, q.v), fine=1.4, name="moon"),
    ]
    save(folder, "hat_witch", sheets, ["own", "acc", "acc2"], hat=[*rim.numbers, 0.045])


MAKE = {"hat_crown": hat_crown, "hat_nightcap": hat_nightcap, "hat_witch": hat_witch}
if __name__ == "__main__":
    run(MAKE)
