"""ブレザーとネクタイ: the tie in the neck of the blazer. A firm knot between the points of the shirt collar, a broad end with two pairs of slanting stripes that lies on the shirt and goes under the jacket where its front closes.
python neck_tie.py <parts folder>"""
import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "common"))
from part import *

mm = 1e-3
# the shirt in the opening of the blazer, measured down the middle: height, metres to the front
SHIRT = np.array([[1.137, 1.125, 1.1125, 1.100, 1.0875, 1.075, 1.0625, 1.050, 1.0375, 1.025, 1.0125, 1.000, 0.9875, 0.975, 0.9625], [-47, -55.1, -62.7, -71.3, -80.0, -89.0, -96.0, -102.8, -107.9, -113.0, -117.5, -122.0, -126.1, -128.9, -130.7]])
SHIRT[1] *= mm
TOP, KNOT, END = 1.1275, 1.0900, 0.9665
bones = lambda q: {"chest": np.ones(np.shape(q.u))}


def on_shirt(x, y, h):
    """a place on the shirt, h metres in front of it (across the slope of the breast)"""
    z = np.interp(y, SHIRT[0][::-1], SHIRT[1][::-1])
    k = (np.interp(y + 0.012, SHIRT[0][::-1], SHIRT[1][::-1]) - np.interp(y - 0.012, SHIRT[0][::-1], SHIRT[1][::-1])) / 0.024
    n = np.stack([0 * k, k, -np.ones(np.shape(k))], -1) / np.sqrt(1 + k**2)[..., None]
    return np.stack([x, y, z - 3.6 * x**2], -1) + n * np.asarray(h)[..., None]


def knot(u, v):
    a, v = 2 * np.asarray(u, float) - 1, np.clip(np.asarray(v, float), 0, 1)
    half = np.interp(v, [0, 0.10, 0.32, 0.62, 0.86, 1], [8.0, 12.6, 16.8, 15.0, 12.2, 10.4]) * mm  # it comes out from under the points of the collar
    y = TOP + (KNOT - TOP) * v + 1.2 * mm * (1 - a * a) * (v < 0.02) - 1.5 * mm * a * a * np.sin(v * math.pi)
    round_ = np.clip(1 - np.abs(a) ** 2.6, 0, 1) ** 0.5 * np.interp(v, [0, 0.10, 0.45, 0.86, 1], [0.40, 0.84, 1.0, 0.94, 0.42])
    return on_shirt(a * half, y, (0.4 + 9.6 * round_) * mm)


def blade(u, v):
    a, v = 2 * np.asarray(u, float) - 1, np.asarray(v, float)
    y = KNOT + 4 * mm + (END - KNOT - 4 * mm) * v
    # its end follows the opening of the jacket, which closes at 0.968
    half = np.interp(y, [0.9665, 0.972, 0.980, 0.988, 0.996, 1.004, 1.018, 1.050, 1.080, 1.094], [1.0, 4.6, 8.2, 12.6, 16.8, 18.6, 17.4, 13.4, 9.8, 8.6]) * mm
    h = np.interp(y, [0.9665, 0.972, 0.980, 0.992, 1.012, 1.060, 1.095], [-0.6, 0.8, 1.3, 2.2, 3.2, 3.8, 4.2]) * mm
    hollow = 1.4 * mm * bell(a, 0.30) * st(0.42, 0.05, v)  # the dimple under the knot
    return on_shirt(a * half, y, h * (1 - 0.58 * np.abs(a) ** 3) - hollow)


# the points of the form for afar (a third and two thirds down) fall between the two stripes of a pair and stay plain
SLANT, FIRST, SECOND = math.radians(38), 1.0515, 1.0090


def stripes(q):
    """two pairs that rise towards the left shoulder; along the cloth, not along the height"""
    d = (q.way + q.x * math.tan(SLANT) * 1.0) * math.cos(SLANT)
    return np.any([np.abs(d - at) < 2.3 * mm for at in PAIRS], axis=0)


def asked(rule):
    def f(q):
        q.way = np.interp(q.y, WAY[0], WAY[1])
        return rule(q)

    return f


y_ = np.linspace(0.96, 1.137, 60)
z_ = np.interp(y_, SHIRT[0][::-1], SHIRT[1][::-1])
WAY = (y_, np.concatenate([[0], np.cumsum(np.hypot(np.diff(y_), np.diff(z_)))]))
to = lambda y: float(np.interp(y, *WAY)) * math.cos(SLANT)
PAIRS = [to(FIRST) + 4.3 * mm, to(FIRST) - 4.3 * mm, to(SECOND) + 4.3 * mm, to(SECOND) - 4.3 * mm]


def cloth(q):
    a = 2 * q.u - 1
    k = 1.0 + 0.045 * (1 - a * a) - 0.34 * np.exp(-q.v / 0.045) - 0.24 * bell(1 - np.abs(a), 0.07)
    # the dimple and two soft folds that run out of the knot
    k = k - 0.22 * bell(a - 0.02, 0.16) * st(0.40, 0.04, q.v) - 0.10 * bell(np.abs(a) - 0.52, 0.14) * st(0.26, 0.04, q.v)
    # the shade of the jacket below
    return k - 0.16 * st(1.012, 0.985, q.y)


def tied(q):
    a = 2 * q.u - 1
    k = 1.045 - 0.30 * bell(1 - np.abs(a), 0.12) - 0.20 * st(0.80, 1.0, q.v) - 0.16 * st(0.10, 0.0, q.v)
    # the cloth is laid over it slanting: one fold from the upper right to the lower left
    d = a * 0.62 + (q.v - 0.46) * 1.2
    return k - 0.13 * bell(d - 0.62, 0.10) + 0.05 * bell(d - 0.36, 0.16)


def make(folder):
    sheets = [
        Sheet(blade, (6, 10), (2, 3), col=asked(lambda q: np.where(stripes(q), 1, 0)), shade=cloth, out=0, bones=bones, name="blade", steps=[0, 0.05, 0.13, 0.25, 0.39, 0.54, 0.68, 0.79, 0.86, 0.93, 1.0], farf=lambda u, v: blade(u, 0.86 * np.asarray(v, float)) + [0, 0.0025, -0.0045], fine=1.0),
        Sheet(knot, (8, 5), (2, 2), col=0, shade=tied, out=0, bones=bones, name="knot", steps=[0, 0.10, 0.32, 0.62, 0.86, 1.0], farf=lambda u, v: knot(u, v) + [0, 0.002, -0.004], fine=1.0),
    ]
    for s in sheets:
        if s.normal(np.array([0.5]), np.array([0.5]), raw=True)[0][2] > 0:
            s.out = -s.out
    save(folder, "neck_tie", sheets, ["own", "acc", None], rest="#ffffff", size=256)


if __name__ == "__main__":
    run({"neck_tie": make})
