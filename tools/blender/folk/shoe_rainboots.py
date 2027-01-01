"""レインブーツ: smooth rubber boots to the calf, wide enough for trousers; thick light sole, light band at the top, the shine painted in clean shapes.
python shoe_rainboots.py <parts folder>"""
from common.below import *

HALF = [0, 0.085, 0.175, 0.26, 0.335, 0.397, 0.452, 0.5]
ROUND = HALF + [1 - x for x in HALF[-2::-1]]
TOP = 0.252
SOLE = [
    (-130, 50, 1, 1, 1, 6),
    (-157, 74, 1, 1, 1, 50),
    (-167, 84, 9, 8, 8, 57),
    (-167, 84, 29, 27, 28, 57),
    (-159, 77, 31, 29, 30, 52),
]
BOOT = [
    (-159, 77, 31, 29, 30, 52),
    (-163, 79, 50, 46, 54, 55),
    (-157, 79, 70, 64, 82, 54.5),
    (-136, 78, 89, 82, 106, 52),
    (-101, 77, 105, 108, 128, 50),
    (-66, 78, 130, 138, 150, 50, 1.0),
    (-49, 82, 172, 176, 182, 53.5, 1.0),
    (-45, 87, 228, 228, 228, 57.5, 0.90),
]
# the band is a soft roll: height, how far it stands out of the shaft
ROLL = ((224, -0.5), (229, 3.8), (238, 5.8), (247, 5.0), (251.5, 2.6), (247.5, 0.2), (205, -6.0))
BAND = [(-45 - o, 87 + o, y, y, y, 57.5 + o, 0.90) for y, o in ROLL]


def pill(q, a0, y0, a1, y1, r, round_=0.33):
    """a painted highlight: a line with round ends from (a0, y0) to (a1, y1), r = half its width"""
    p = np.stack([(q.a - a0) * round_, q.y - y0], -1)
    e = np.array([(a1 - a0) * round_, y1 - y0])
    t = np.clip((p @ e) / (e @ e), 0, 1)
    return st(r + 0.0004, r - 0.0004, np.linalg.norm(p - t[..., None] * e, axis=-1))


def crescent(q, r, turn, long, thick, z0=-0.114):
    """a highlight on the toe as one sees it from above: a piece of a ring round z0, turn and long in degrees (0 = the tip, + = the outer side), thin at both ends"""
    x = (q.x - np.interp(q.z, *np.array(Shoe.AXIS).T)) / 1.06
    z = q.z - z0
    t = np.degrees(np.arctan2(x, -z)) - turn
    w = thick * np.sqrt(np.clip(1 - (t / long) ** 2, 0, 1))
    return st(w + 0.0003, w - 0.0004, np.abs(np.hypot(x, z) - r)) * (np.abs(t) < long) * (q.k < 3.6) * (q.k > 0.8)


def shine(q):
    s = np.zeros(q.a.shape)
    # the shaft: a long one and a short one on the outer front, a slim pair behind
    for m in (pill(q, 0.615, 0.158, 0.607, 0.212, 0.0050), pill(q, 0.619, 0.137, 0.618, 0.143, 0.0045), pill(q, 0.895, 0.165, 0.885, 0.212, 0.0038), pill(q, 0.898, 0.146, 0.898, 0.150, 0.0034), pill(q, 0.345, 0.182, 0.350, 0.212, 0.0034)):
        s = np.maximum(s, m)
    # the toe: a long bow over its outer side and a short one after it
    return np.maximum(s, np.maximum(crescent(q, 0.0325, 38, 30, 0.0036), crescent(q, 0.0325, -2, 6, 0.0032)))


def color(q):
    return amounts(1.0 - 0.86 * shine(q))


def shade(q):
    k = np.ones(q.a.shape)
    # rubber: broad soft light over the toe and down the shaft, a darker edge round it
    k = k + 0.06 * bell(q.a - 0.60, 0.07) * st(0.09, 0.14, q.y) + 0.05 * bell(q.a - 0.5, 0.10) * bell(q.k - 2.4, 0.6) - 0.06 * bell(q.a - 0.27, 0.08) - 0.05 * bell(q.a - 0.77, 0.06)
    # the bend over the instep
    for s in (-1, 1):
        x = (q.a - 0.5) * s
        for k0, m in ((4.15, 0.11), (4.62, 0.10)):
            k = k - m * bell((q.k - k0 + 3.0 * (x - 0.12)) * 0.032, 0.0036) * st(0.02, 0.07, x) * st(0.27, 0.17, x)
    # a raised strip behind, a line round the foot
    b = np.minimum(q.a, 1 - q.a) * 0.33
    k = k - 0.20 * bell(b - 0.0075, 0.0011) + 0.05 * bell(b - 0.0050, 0.0016)
    k = k - 0.17 * bell((q.k - 0.80) * 0.019, 0.0011) + 0.05 * bell((q.k - 0.92) * 0.019, 0.0012)
    return k - 0.13 * st(0.35, 0.0, q.k) - 0.16 * st(0.212, 0.228, q.y)


def sole_shade(q):
    k = 1.0 - 0.20 * st(3.3, 3.95, q.k)
    p = np.abs(((q.u * 26) % 1) - 0.5)
    k = k - 0.20 * st(0.20, 0.13, p) * (q.k < 2.30) * (q.k > 1.0) - 0.16 * bell((q.k - 2.42) * 0.019, 0.0010) + 0.03 * bell((q.k - 2.8) * 0.019, 0.004)
    return np.where(q.k < 1.0, 0.72, k)


def band_shade(q):
    inside = q.k > 5.05
    k = 1.0 - 0.13 * bell(q.y - 0.2320, 0.0011) * (q.k < 3) - 0.13 * st(0.9, 0.1, q.k) + 0.03 * bell(q.k - 2.6, 0.6) - 0.10 * st(3.6, 4.8, q.k)
    b = np.minimum(q.a, 1 - q.a) * 0.38
    k = k - 0.16 * bell(b - 0.0080, 0.0011) * (q.k < 3.4)
    return np.where(inside, 0.62 - 0.16 * st(5.1, 5.6, q.k), k)


def make(folder):
    far = [0, 2.6, 5.5, 7, 8.5, 11.4, 14]
    sole = Shoe(SOLE, a=ROUND).piece(col=1, shade=sole_shade, far=(far, [1, 4]), name="sole", weld=False)
    boot = Shoe(BOOT, a=ROUND).piece(col=color, shade=shade, far=(far, [0, 2.0, 5, 7]), name="boot", weld=False, hand=0.0)
    band = Shoe(BAND, a=ROUND).piece(col=lambda q: np.where(q.k > 5.05, 0, 1), shade=band_shade, far=(far, [0.4, 3.0]), name="band", weld=False, hand=0.006)
    # into: js/chibi.js gathers legs and long trousers so that they go into the shaft below this height
    finish(folder, "shoe_rainboots", [sole, boot, band], ["shoe", "shoeAcc", None], rest="#ffffff", size=256, into=TOP)


if __name__ == "__main__":
    run({"shoe_rainboots": make})
