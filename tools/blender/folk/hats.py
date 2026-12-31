"""Hats of every day: cap, beret, knitted hat, straw hat, bucket hat.   python tools/blender/folk/hats.py <parts folder> [hat_cap …]
Each function makes one hat. Rim(front, back) says how high its edge sits; the lines of (w, t) are its profile: w = 1 is the egg of the head at the edge, t = metres above the edge."""
import os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common.hat import *


def ang(q):
    """angle round the head of a point of a round sheet, 0 = front"""
    return (q.u - 0.5) * TAU


def hat_cap(folder):
    """Six panels that puff a little between their seams, a button, a peak that bends down at the sides, a small star beside the middle seam, and behind an opening with its strap (hair looks through)."""
    rim = Rim(1.437, 1.380, size=0.975, low=0.012)
    line = profile([(1.035, 0), (1.050, 0.028), (1.012, 0.064), (0.880, 0.100), (0.640, 0.128), (0.330, 0.143), (0, 0.146)])
    puff = lambda a: np.abs(np.sin(3 * a)) ** 0.8

    def change(a, v, w, t):
        # the panels between the seams; the two in front stand up a little
        front = np.exp(-((a / 0.75) ** 2)) * bell(t - 0.075, 0.045)
        return w * (1 + 0.016 * puff(a) * st(0, 0.03, t) * st(1, 0.7, v)) + 0.035 * front, t + 0.006 * front

    top = rim.pot(line, change)
    H = Sheet(top, (1, 1)).high

    def back(q):
        """the opening: how far inside its arch (> 0 = in it), metres"""
        x, y = np.minimum(q.u, 1 - q.u) * TAU * 0.175, q.s - 0.014
        return np.minimum(1 - np.hypot(x / 0.046, y / 0.038), y / 0.038) * 0.038

    def shade(q):
        a, s = ang(q), q.s
        d = np.abs(np.mod(a + math.pi / 6, math.pi / 3) - math.pi / 6) * (line(q.v)[..., 0] * 0.175)
        k = 0.960 + 0.065 * st(0.0, 0.07, s) - 0.03 * st(0.13, H, s)
        k = k - 0.05 * bell(d, 0.011) - 0.20 * bell(d, 0.0015) - 0.045 * bell(d - 0.0048, 0.0010)
        # the hem, the shade beside the peak, two soft folds on each side
        k = k - 0.11 * bell(s - 0.0115, 0.0011) + 0.02 * bell(s - 0.006, 0.004)
        k = k - 0.14 * np.exp(-s / 0.008) * st(1.05, 0.75, np.abs(a))
        for b, l in ((1.25, 0.05), (1.75, 0.035)):
            k = k - 0.075 * bell(np.abs(a) - b - 1.2 * s, 0.055) * np.exp(-s / l) * st(0.012, 0.022, s)
        o = back(q)
        strands = 0.84 + 0.07 * np.sin(np.minimum(q.u, 1 - q.u) * 330 + 60 * s) + 0.04 * np.sin(np.minimum(q.u, 1 - q.u) * 700) + 0.05 * st(0.01, 0.04, s)
        return np.where(o > 0, strands - 0.24 * np.exp(-o / 0.004), k - 0.18 * bell(o, 0.0016) - 0.06 * bell(o + 0.0048, 0.0010))

    A = math.radians(66)
    L0 = 0.078

    def peak(u, v):
        a = (np.asarray(u, float) * 2 - 1) * A
        c = np.maximum(np.cos(a / A * math.pi / 2), 0)
        b = rim.at(a, np.full_like(a, 1.018), np.full_like(a, 0.004))
        # along v: over the top to the front edge, round it, back below
        way = np.interp(v, [0, 0.44, 0.5, 0.56, 1], [0, 0.965, 1, 0.965, 0])
        lift = np.interp(v, [0, 0.44, 0.47, 0.5, 0.53, 0.56, 1], [1, 1, 0.75, 0, -0.75, -1, -1]) * 0.0026
        l = L0 * c**0.78 * way
        d = unit(np.stack([np.sin(a) * 0.50, np.zeros_like(a), -np.ones_like(a)], -1))
        p = b + d * l[..., None]
        p[..., 1] += lift - 0.10 * l - 1.4 * l * l - 1.75 * p[..., 0] ** 2 * np.minimum(1, way * 1.2) * c**0.5
        return p

    def peak_shade(q):
        a = (q.u * 2 - 1) * A
        c = np.maximum(np.cos(a / A * math.pi / 2), 0) ** 0.78
        l = np.interp(q.v, [0, 0.44, 0.5, 0.56, 1], [0, 0.965, 1, 0.965, 0]) * L0 * c
        k = 1.0 + 0.03 * st(0.02, 0.06, l) - 0.24 * np.exp(-l / 0.007)
        for e in (0.007, 0.018, 0.029, 0.040):
            k = k - 0.085 * bell(L0 * c - l - e, 0.0010) * (q.v < 0.5)
        return np.where(q.v < 0.52, k, 0.80 - 0.10 * np.exp(-l / 0.03))  # below: a darker tone of the cap itself

    round_ = np.stack([np.cos(np.arange(10) / 10 * TAU), np.sin(np.arange(10) / 10 * TAU)], 1)
    sheets = [
        Sheet(top, (34, 8), (12, 3), out=-1, half=True, col=lambda q: np.where(back(q) > 0, 2, 0), shade=shade, steps=[0, 0.14, 0.29, 0.42, 0.54, 0.66, 0.78, 0.90, 1], name="crown"),
        # the inner band: from below nobody looks into nothing
        Sheet(rim.pot(profile([(1.035, 0), (1.012, -0.001), (0.980, 0.012)])), (24, 1), None, half=True, shade=0.86, fine=0.5, name="band"),
        Sheet(lambda u, v: top(np.mod((u - 0.5) * 0.085 * (1 - 0.45 * v), 1), 0.065 + 0.165 * v) + np.array([0, 0, 0.004]), None, (2, 1), out=-1, col=2, shade=0.78, fine=0.2, name="opening from afar"),
        Sheet(peak, (14, 7), (6, 2), shade=peak_shade, out=1, steps=[0, 0.22, 0.44, 0.475, 0.525, 0.56, 0.75, 1], name="peak"),
        Sheet(button(round_ * 0.0105, 0.0075, on(top, 0.5, 0.999, up=(0, 0, 1), out=-1), soft=0.7), (10, 3), None, col=1, shade=lambda q: 0.88 + 0.14 * st(0, 0.8, q.v), steps=[0, 0.3, 0.62, 1], name="button"),
        Sheet(button(star_line(0.0190, 0.0100), 0.0030, on(top, 0.412, 0.24, out=-1)), (15, 3), None, col=1, shade=lambda q: 0.80 + 0.22 * st(0.1, 0.45, q.v), steps=[0, 0.3, 0.45, 1], name="star"),
    ]
    save(folder, "hat_cap", sheets, ["own", "acc", "hair"], rest="acc2", hat=rim.numbers)


def hat_beret(folder):
    """A narrow band and one soft cushion of felt that hangs to the left ear and a little behind, gathered above the band; a round pin, a little stalk."""
    rim = Rim(1.456, 1.404, side=0.030, size=0.955, low=0.010)
    line = profile([(1.010, 0.010), (1.100, 0.013), (1.215, 0.030), (1.250, 0.055), (1.165, 0.083), (0.920, 0.104), (0.560, 0.116), (0, 0.119)], 0.17)
    LEFT = math.radians(-112)  # where it hangs down
    GATHERS = [(-2.75, 1.0), (-2.2, 0.7), (-1.72, 1.0), (-1.2, 0.8), (-0.82, 0.6), (0.42, 0.9), (0.95, 0.7), (1.45, 1.0), (2.05, 0.8), (2.62, 1.0)]

    def gather(a, s):
        k = 0
        for b, h in GATHERS:
            d = np.mod(a - b - 1.6 * s + math.pi, TAU) - math.pi
            k = k + h * bell(d, 0.052 + 0.9 * s) * np.exp(-s / (0.030 + 0.024 * h))
        return k

    def change(a, v, w, t):
        k = st(0.010, 0.070, t)
        side = np.cos(a - LEFT)
        w = w * (1 + 0.115 * side * k) - 0.026 * gather(a, v * 0.24) * st(0, 0.1, v)
        return w, t - 0.034 * np.maximum(side, -0.4) * k * np.minimum(w, 1)

    cushion = rim.pot(line, change)

    def shade(q):
        a, s = ang(q), q.s
        k = 0.95 + 0.07 * st(0.03, 0.10, s) - 0.20 * np.exp(-s / 0.010) - 0.30 * gather(a, s)
        # two long soft folds over the top
        for b, c, l in ((0.62, 5.2, 0.9), (-1.9, -4.0, 0.7)):
            d = a - b - c * (s - 0.06)
            k = k - l * (0.15 * bell(d, 0.05) - 0.05 * bell(d - 0.12, 0.08)) * st(0.03, 0.07, s) * st(0.20, 0.12, s)
        return k

    o = np.arange(14) / 14 * TAU
    disc = np.stack([np.cos(o), np.sin(o)], 1) * 0.0125
    tip = lambda u, v: rim.at((u - 0.5) * TAU, np.interp(v, [0, 0.7, 0.9, 1], [0.050, 0.034, 0.028, 0]), np.interp(v, [0, 0.7, 0.9, 1], [0.114, 0.128, 0.130, 0.1305]))
    sheets = [
        Sheet(cushion, (34, 9), (12, 3), out=-1, shade=shade, steps=[0, 0.09, 0.19, 0.28, 0.36, 0.45, 0.55, 0.68, 0.84, 1], name="cushion"),
        Sheet(rim.pot(profile([(0.985, 0.012), (1.010, -0.001), (1.036, 0.002), (1.036, 0.016)])), (28, 3), (12, 1), out=-1, half=True, shade=lambda q: 0.90 + 0.10 * st(0.008, 0.014, q.s) - 0.16 * st(0.024, 0.032, q.s) - 0.05 * bell(q.s - 0.0185, 0.0011), farf=rim.pot(profile([(1.03, 0), (1.036, 0.016)])), name="band"),
        Sheet(tip, (7, 3), None, out=-1, shade=lambda q: 0.88 + 0.12 * q.v, steps=[0, 0.7, 0.9, 1], name="stalk"),
        Sheet(button(disc, 0.0042, on(cushion, 0.605, 0.21, out=-1)), (14, 3), None, col=1, shade=lambda q: 0.82 + 0.22 * st(0.05, 0.4, q.v) - 0.14 * bell(q.v - 0.62, 0.05), steps=[0, 0.3, 0.45, 1], name="pin"),
    ]
    save(folder, "hat_beret", sheets, ["own", "acc", None], hat=rim.numbers)


def hat_knit(folder):
    """A knitted hat: thick turned-up edge with wide ribs, two stripes, ribs that run together above, a woollen ball that leans a little."""
    rim = Rim(1.428, 1.383, size=0.970, low=0.012)
    RIBS, EDGE = 26, 30
    line = profile([(1.030, 0.036), (1.045, 0.060), (1.005, 0.092), (0.870, 0.124), (0.620, 0.150), (0.300, 0.164), (0, 0.167)])
    cuff = profile([(0.985, 0.014), (1.030, -0.002), (1.075, 0.006), (1.092, 0.026), (1.078, 0.047), (1.030, 0.052)])
    top = rim.pot(line)
    ribs = lambda a, n, hard: 1 - np.abs(np.cos(a * n / 2)) ** hard  # 1 in the valley between two ribs

    def stripes(q):
        s = q.s
        return np.where((s > 0.030) & (s < 0.047), 1, np.where((s > 0.0525) & (s < 0.0585), 2, 0))

    def shade(q):
        a, s = ang(q), q.s
        thin = st(0.19, 0.10, s)
        return 0.985 + 0.045 * st(0.05, 0.12, s) - 0.25 * np.exp(-np.maximum(s - 0.012, 0) / 0.008) - 0.17 * ribs(a, RIBS, 0.35) * (0.35 + 0.65 * thin) - 0.05 * bell(s - 0.030, 0.0013) - 0.05 * bell(s - 0.047, 0.0013)

    def cuff_shade(q):
        return 1.0 + 0.04 * bell(q.s - 0.045, 0.012) - 0.22 * ribs(ang(q), EDGE, 0.35) * st(0.008, 0.022, q.s) - 0.22 * st(0.022, 0.006, q.s) - 0.10 * st(0.066, 0.078, q.s)

    mid = rim.q + rim.n * 0.191 + np.array([-0.006, 0, 0.004])
    sheets = [
        Sheet(top, (32, 6), (10, 2), out=-1, half=True, col=stripes, shade=shade, steps=[0, 0.16, 0.33, 0.50, 0.67, 0.84, 1], name="crown"),
        Sheet(rim.pot(lambda v: line(0) + (line(0.5) - line(0)) * (0.30 + 0.22 * np.asarray(v, float))[..., None] + np.array([0.016, 0])), None, (10, 1), out=-1, half=True, col=1, fine=0.2, name="stripe from afar"),
        Sheet(rim.pot(cuff), (32, 5), (10, 2), out=-1, half=True, shade=cuff_shade, farf=rim.pot(profile([(1.03, 0), (1.09, 0.026), (1.03, 0.050)])), name="edge"),
        woolball(mid, 0.041, 1, far=(5, 3)),
    ]
    save(folder, "hat_knit", sheets, ["own", "acc", "acc2"], hat=rim.numbers)


def hat_straw(folder):
    """A straw hat for summer: a round crown, a wide brim that waves softly, a ribbon in navy with a small bow at the left. The straw is plaited in rings."""
    rim = Rim(1.440, 1.399, size=0.955, low=0.012)
    crown = profile([(1.030, 0.001), (1.040, 0.030), (1.030, 0.072), (0.940, 0.104), (0.700, 0.119), (0.360, 0.124), (0, 0.125)])
    top = rim.pot(crown)

    def wave(a):
        return 0.012 * np.cos(2 * a) + 0.004 * np.sin(3 * a + 1)

    def brim(u, v):
        # from the crown outwards over the top, round the edge and back below
        a = (np.asarray(u, float) - 0.5) * TAU
        way = np.interp(v, [0, 0.5, 0.56, 1], [0, 1, 1, 0])
        inn = np.interp(v, [0, 0.62, 1], [0, 0, 1])  # below it runs on to the hair and closes the crown: nobody looks in
        lift = np.interp(v, [0, 0.47, 0.5, 0.53, 0.56, 1], [1, 1, 0.8, 0, -0.8, -1]) * 0.0024
        w = 1.02 - 0.10 * inn + way * (0.50 + 0.03 * np.cos(2 * a))
        return rim.at(a, w, -0.030 * way**1.4 + wave(a) * way**2 + lift + 0.001 + 0.003 * inn)

    B = Sheet(brim, (1, 1)).high

    def plait(s, a, n):
        """rings of straw 7 mm wide, each of short stalks that lean"""
        k = np.mod(s / 0.0072, 1)
        i = np.floor(s / 0.0072)
        return -0.075 * bell(np.minimum(k, 1 - k), 0.09) - 0.035 * bell(np.mod(a * n / TAU + k * 0.8 + i * 0.37, 1) - 0.5, 0.13)

    def shade(q):
        s = q.s
        k = 1.0 + plait(s, ang(q), 54) - 0.03 * st(0.16, 0.22, s)
        ribbon = 1.0 - 0.05 * bell(s - 0.036, 0.0015) - 0.10 * bell(s - 0.010, 0.004) + 0.03 * bell(s - 0.026, 0.006)
        return np.where(s < 0.0405, ribbon, k - 0.12 * np.exp(-(s - 0.0405) / 0.004))

    def brim_shade(q):
        s = np.where(q.v < 0.5, q.s, B - q.s)
        k = 1.0 + plait(s, ang(q), 72) - 0.24 * np.exp(-s / 0.010)
        return np.where(q.v < 0.51, k + 0.03 * st(0.04, 0.075, s), 0.90 + 0.6 * plait(s, ang(q), 72) - 0.10 * np.exp(-s / 0.03))

    a0 = math.radians(-58)
    here, nxt = rim.at(np.array(a0), 1.045, 0.0295), rim.at(np.array(a0 + 0.01), 1.045, 0.0295)
    x = unit(nxt - here)
    sheets = [
        Sheet(top, (26, 7), (12, 3), half=True, col=lambda q: np.where(q.s < 0.040, 1, 0), shade=shade, steps=[0, 0.18, 0.34, 0.45, 0.54, 0.65, 0.82, 1], name="crown"),
        Sheet(rim.pot(lambda v: crown(0.02 + 0.17 * v) + np.array([0.012, 0])), None, (12, 1), half=True, col=1, fine=0.2, name="ribbon from afar"),
        Sheet(brim, (31, 7), (13, 1), half=False, shade=brim_shade, fine=0.72, steps=[0, 0.24, 0.47, 0.53, 0.59, 1], cut=(0, 0.5), name="brim"),
        *bow(here, -x, rim.n, np.cross(rim.n, x), 0.036, 2, "bow", knot=2, far=False),
    ]
    save(folder, "hat_straw", sheets, ["own", "acc", "acc2"], hat=[*rim.numbers, 0.035])


def hat_bucket(folder):
    """A bucket hat: panels sewn together, a flat round top, a brim that falls down softly with rows of stitching, a small leaf in the second colour."""
    rim = Rim(1.462, 1.405, size=0.95, low=0.026)
    line = profile([(1.045, 0), (1.025, 0.035), (0.965, 0.072), (0.915, 0.086), (0.840, 0.093), (0.480, 0.098), (0, 0.099)])
    top = rim.pot(line)
    EDGE = 0.0905  # metres along the profile: where side and top are sewn together

    def brim(u, v):
        a = (np.asarray(u, float) - 0.5) * TAU
        way = np.interp(v, [0, 0.58, 0.62, 1], [0, 1, 1, 0])
        lift = np.interp(v, [0, 0.55, 0.58, 0.60, 0.62, 1], [1, 1, 0.8, 0, -0.8, -1]) * 0.0022
        side = np.sin(a) ** 2
        return rim.at(a, 1.040 + way * (0.255 + 0.02 * np.cos(4 * a + 0.5)) + lift * 3, 0.003 - (0.043 + 0.014 * side + 0.004 * np.cos(4 * a + 0.5)) * way**1.12 + lift * 0.5)

    B = Sheet(brim, (1, 1)).high

    def seams(q, n=4, shift=math.pi / 4):
        return np.abs(np.mod(ang(q) + shift + math.pi / n, TAU / n) - math.pi / n)

    def shade(q):
        s = q.s
        w = np.linalg.norm(q.P - rim.q - rim.n * ((q.P - rim.q) @ rim.n)[..., None], axis=-1)
        d = seams(q) * w
        k = 0.97 + 0.05 * st(0.0, 0.08, s) - 0.20 * np.exp(-s / 0.007)
        side = -0.17 * bell(d, 0.0015) - 0.05 * bell(d - 0.0045, 0.001) - 0.05 * bell(d, 0.010)
        k = k + side * (s < EDGE) - 0.18 * bell(s - EDGE, 0.0016) - 0.05 * bell(s - EDGE - 0.0045, 0.001) + 0.03 * bell(s - EDGE + 0.006, 0.004)
        a = ang(q)
        for b, c, l in ((1.05, 2.0, 0.09), (1.9, -1.5, 0.08), (2.6, 1.4, 0.07)):
            k = k - l * bell(np.abs(a) - b - c * (s - 0.03), 0.05) * st(0.0, 0.02, s) * st(0.085, 0.05, s)
        return k

    def brim_shade(q):
        s = np.where(q.v < 0.6, q.s, (B - q.s) * 1.3)
        k = 1.0 - 0.16 * np.exp(-s / 0.006)
        for e in np.arange(0.009, 0.052, 0.0085):
            k = k - 0.065 * bell(s - e, 0.0010)
        a = seams(q) * 0.2
        return np.where(q.v < 0.6, k - 0.12 * bell(a, 0.0016) - 0.05 * bell(q.v - 0.55, 0.02), 0.90 - 0.10 * np.exp(-s / 0.02))

    lay = on(top, 0.592, 0.225, out=-1)
    g = np.linspace(0, 1, 7)
    half_ = np.stack([0.0135 * np.sin(g * math.pi) ** 0.8, -0.0235 + 0.047 * g], 1)
    leaf = np.vstack([half_, (half_ * [-1, 1])[1:-1][::-1]]) @ np.array([[math.cos(0.5), math.sin(0.5)], [-math.sin(0.5), math.cos(0.5)]])

    def leaf_shade(q):
        d = q.P - lay(0.0, 0.0, 0.0)
        ex, ey = lay(1.0, 0.0, 0.0) - lay(0.0, 0.0, 0.0), lay(0.0, 1.0, 0.0) - lay(0.0, 0.0, 0.0)
        x, y = d @ ex, d @ ey
        a, b = x * math.cos(0.5) + y * math.sin(0.5), -x * math.sin(0.5) + y * math.cos(0.5)
        k = 1.0 - 0.20 * bell(a, 0.0012)
        for c in (-0.012, -0.002, 0.008):
            k = k - 0.10 * bell(b - c - 0.7 * np.abs(a), 0.0010)
        return np.where(q.v < 0.35, 0.80, k)

    sheets = [
        Sheet(top, (28, 7), (12, 3), half=True, shade=shade, steps=[0, 0.20, 0.38, 0.47, 0.53, 0.60, 0.80, 1], name="crown"),
        Sheet(brim, (32, 6), (14, 1), shade=brim_shade, fine=0.8, steps=[0, 0.28, 0.55, 0.585, 0.625, 0.82, 1], cut=(0, 0.58), name="brim"),
        Sheet(button(leaf, 0.0026, lay), (12, 2), None, col=1, shade=leaf_shade, steps=[0, 0.4, 1], fine=1.6, name="leaf"),
    ]
    save(folder, "hat_bucket", sheets, ["own", "acc", "acc2"], hat=rim.numbers)


MAKE = {"hat_cap": hat_cap, "hat_beret": hat_beret, "hat_knit": hat_knit, "hat_straw": hat_straw, "hat_bucket": hat_bucket}
if __name__ == "__main__":
    run(MAKE)
