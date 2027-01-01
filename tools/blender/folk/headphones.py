"""Headphones on the ears.   python tools/blender/folk/headphones.py <parts folder> [hat_headphones]
Two cups (cushion, ring, housing) turned like pots, and a band from one to the other. The band is an ellipse round the middle of the head, half as wide as .178 m, .2 m high, on the bone "arch": the hair says how much wider and higher it goes (band() in tools/pack-folk.mjs), so it lies on every hair. PRESS = [z of the band, how much smaller than the band the hair is pressed, size of the hair egg at the ears, -1] (ffHat in js/people/look.js)."""
import os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common.hat import *

PRESS = [0.032, 0.040, 0.80, -1.0]
CUP = np.array([0.1290, 1.2870, 0.0225])  # where the cushion begins, before the right ear


def cup(u, v, line):
    """turned round an axis that goes out of the ear, a little oval, the lower edge a little nearer to the head"""
    a = np.asarray(u, float) * TAU
    r, x = np.moveaxis(line(v), -1, 0)
    y, z = np.cos(a) * r * 1.10, np.sin(a) * r * 0.98
    lean = math.radians(7)
    return CUP + np.stack([x * math.cos(lean) + y * math.sin(lean), y * math.cos(lean) - x * math.sin(lean), z], -1)


def hat_headphones(folder):
    line = curve([(0.030, -0.0110), (0.0415, -0.0090), (0.0440, 0.0005), (0.0485, 0.0075), (0.0470, 0.0155), (0.0445, 0.0185), (0.0455, 0.0230), (0.0445, 0.0320), (0.0380, 0.0400), (0.0240, 0.0440), (0, 0.0450)])
    H = Sheet(lambda u, v: cup(u, v, line), (1, 1)).high
    # the borders between cushion, ring and housing, metres along the line
    g = np.linspace(0, 1, 400)
    way = lambda x: float(np.interp(x, line(g)[:, 1], g * H))
    C, O = way(0.0178), way(0.0222)

    def col(q):
        r = np.hypot((q.y - CUP[1]) / 1.10, (q.z - CUP[2]) / 0.98)
        return np.where(q.s < C, 2, np.where(q.s < O, 1, np.where((q.s > H * 0.72) & (r > 0.0165) & (r < 0.0205), 1, 0)))

    def shade(q):
        s = q.s
        k = 0.94 + 0.08 * st(0.0, 0.8, (q.y - CUP[1]) / 0.05)
        # soft folds of the cushion, the grooves beside the ring, the flat face with a soft light above
        cushion = 0.96 - 0.05 * np.abs(np.sin(q.u * TAU * 9)) ** 6 * bell(s - C * 0.55, 0.010) - 0.20 * st(C * 0.35, 0.0, s) - 0.22 * bell(s - C, 0.0022)
        r = np.hypot((q.y - CUP[1]) / 1.10, (q.z - CUP[2]) / 0.98)
        k = k - 0.20 * bell(s - O, 0.0016) + 0.05 * bell(s - O - 0.011, 0.005) - 0.10 * bell(r - 0.0325, 0.0012) * (s > H * 0.6)
        k = k + 0.06 * bell(np.hypot(q.y - CUP[1] - 0.030, q.z - CUP[2] + 0.012), 0.010)
        return np.where(s < C, cushion, k)

    # the band: the ellipse above, then in to the housing of the cup
    C_ = np.array([0, 1.33, 0.02])
    half_ = [(0.178 * math.sin(a), 1.33 + 0.2 * math.cos(a), PRESS[0]) for a in np.linspace(0, math.radians(62), 14)] + [(0.1655, 1.384, 0.0300), (0.1630, 1.352, 0.0262), (0.1560, 1.322, 0.0230)]
    way_ = curve([(-x, y, z) for x, y, z in half_[:0:-1]] + half_)
    fit = lambda q: {"arch": st(1.345, 1.425, q.y), "head": 1 - st(1.345, 1.425, q.y)}

    def band(u, v, flat=False):
        u, v = np.asarray(u, float), np.asarray(v, float)
        c = way_(u)
        d = unit(way_(np.clip(u + 1e-3, 0, 1)) - way_(np.clip(u - 1e-3, 0, 1)))
        out = np.stack([-d[..., 1], d[..., 0], np.zeros_like(u)], -1)
        out = out * np.sign((out * (c - C_)).sum(-1, keepdims=True))
        top = st(0.10, 0.34, 1 - np.abs(2 * u - 1))
        w, h = 0.0085 + 0.0070 * top, 0.0042 + 0.0022 * top
        if flat:
            return c + out * h[..., None] + np.array([0, 0, 1.0]) * ((v * 2 - 1) * w)[..., None]
        t = v * TAU
        e = lambda x, p: np.sign(x) * np.abs(x) ** p
        return c + out * (e(np.cos(t), 0.75) * h)[..., None] + np.array([0, 0, 1.0]) * (e(np.sin(t), 0.55) * w)[..., None]

    inside = lambda q: np.abs(q.v - 0.5) < 0.24
    rim = lambda q: np.abs(np.minimum(q.v, 1 - q.v) - 0.165) < 0.020  # a light line along both edges: dark headphones on dark hair
    end = lambda q: 1 - np.abs(2 * q.u - 1)

    def band_shade(q):
        k = np.where(inside(q), 0.90, 0.99 + 0.05 * bell(np.minimum(q.v, 1 - q.v) - 0.06, 0.05))
        k = k - 0.12 * bell(np.abs(q.v - 0.5) - 0.24, 0.02)
        # two little steps where the arms are pulled out, darker at the cups
        return k - 0.16 * bell(end(q) - 0.115, 0.004) - 0.22 * st(0.045, 0.0, end(q))

    sheets = [Sheet(band, (20, 8), (10, 1), half=True, col=lambda q: np.where(end(q) < 0.10, 0, np.where(inside(q), 2, np.where(rim(q), 1, 0))), shade=band_shade, bones=fit, farf=lambda u, v: band(u, v, True), name="band")]
    for side in (1, -1):
        f = lambda u, v, side=side: cup(u, v, line) * [side, 1, 1]
        far = curve([(0.046, 0.002), (0.047, 0.026), (0, 0.044)])
        sheets.append(Sheet(f, (17, 9), (8, 2), col=col, shade=shade, bend=None, steps=[0, 0.13, 0.26, 0.36, 0.42, 0.50, 0.60, 0.71, 0.84, 1], farf=lambda u, v, side=side: cup(u, v, far) * [side, 1, 1], name="cup"))
    save(folder, "hat_headphones", sheets, ["own", "acc", "acc2"], hat=PRESS)


MAKE = {"hat_headphones": hat_headphones}
if __name__ == "__main__":
    run(MAKE)
