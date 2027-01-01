"""ブーツ: laced boots to above the ankle, round toe, thick dark sole with a light edge, a soft fleece roll at the top.
python shoe_boots.py <parts folder>"""
from common.below import *

SOLE = [
    (-128, 48, 1, 1, 1, 6),
    (-150, 70, 1, 1, 1, 47),
    (-159, 79, 9, 8, 8, 53),
    (-159, 79, 27, 25, 26, 53.5),
    (-152, 73, 29, 27, 28, 49),
]
UPPER = [
    (-151, 73, 29, 27, 28, 49),
    (-156, 75, 46, 42, 50, 52),
    (-151, 75, 65, 58, 76, 51.5),
    (-133, 74, 82, 74, 98, 48.5),
    (-101, 71, 93, 95, 118, 45.5),
    (-64, 69, 106, 116, 134, 43, 1.0),
    (-46, 69, 138, 142, 150, 42, 1.0),
    (-44, 70, 166, 166, 168, 43, 1.0),
]
ROLL = [
    (-46, 72, 157, 157, 159, 45, 1.0),
    (-55, 81, 166, 165, 167, 53.5, 1.0),
    (-57, 83, 178, 177, 179, 55.5, 1.0),
    (-51, 77, 191, 190, 192, 49.5, 1.0),
    (-41, 67, 193, 192, 194, 40, 1.0),
    (-37, 63, 170, 170, 172, 36, 1.0),
]
# more corners at the tip of the toe
HALF = [0, 0.085, 0.175, 0.26, 0.335, 0.397, 0.452, 0.5]
ROUND = HALF + [1 - x for x in HALF[-2::-1]]
BOOT = Shoe(UPPER, a=ROUND)
CAP = 2.95  # row of the seam behind the toe cap
LACE = 0.0036


def lace_lines(q):
    """the crossing laces: metres to the nearest one, and 1 where they are"""
    x = (q.a - 0.5) * 2
    d = np.full(q.a.shape, 9.0)
    for k0, k1, w0, w1 in ((3.40, 4.05, 0.100, 0.120), (4.05, 4.65, 0.120, 0.125), (4.65, 5.25, 0.125, 0.12), (5.25, 5.85, 0.12, 0.12)):
        for s in (-1, 1):
            t = np.clip((q.k - k0) / (k1 - k0), 0, 1)
            line = s * (-w0 + (w0 + w1) * t)
            on = (q.k > k0 - 0.02) & (q.k < k1 + 0.02)
            # across the shoe a is about .29 m round, along it a row about .034 m
            slope = (w0 + w1) * 0.145 / ((k1 - k0) * 0.036)
            d = np.where(on, np.minimum(d, np.abs(x - line) * 0.145 / np.sqrt(1 + slope * slope)), d)
    return d


def facing(q):
    """how far outside of the opening for the tongue (metres, minus = on the tongue)"""
    w = np.interp(q.k, [CAP + 0.05, CAP + 0.35, 4.0, 7.0], [0.0, 0.080, 0.105, 0.105])
    return (np.abs(q.a - 0.5) - w / 2) * 0.29 * np.where(q.k < CAP + 0.05, 9, 1)


def color(q):
    d = lace_lines(q)
    return amounts(1.0, (1, st(LACE * 0.5 + 0.0006, LACE * 0.5 - 0.0002, d)))


def shade(q):
    k = np.ones(q.a.shape)
    d, f = lace_lines(q), facing(q)
    on = d < LACE * 0.5 + 0.0002
    # the tongue lies deeper, the edge of the leather beside it
    k = k - 0.20 * st(0.0004, -0.0006, f) * (q.k > CAP + 0.05) - 0.24 * bell(f, 0.0010) * (q.k > CAP) + 0.07 * bell(f - 0.0022, 0.0012) * (q.k > CAP + 0.2)
    k = k - np.where(on, 0, 0.26 * np.exp(-np.maximum(d - LACE * 0.5, 0) / 0.0016))
    k = np.where(on, 1.04 - 0.16 * st(LACE * 0.18, LACE * 0.5, d), k)
    # the toe cap: a seam over the foot that runs down to the sole at both sides; the counter behind, the seam in the middle behind
    x = np.abs(q.a - 0.5)
    line = CAP - 30 * np.maximum(x - 0.06, 0) ** 1.5
    c = (q.k - line) * 0.022 / np.sqrt(1 + (45 * np.sqrt(np.maximum(x - 0.06, 0)) * 0.022 / 0.30) ** 2)
    k = k + np.where((x < 0.32) & (q.k > 0.05), -0.26 * bell(c, 0.0011) + 0.06 * bell(c + 0.0024, 0.0014) - 0.05 * bell(c - 0.004, 0.003), 0)
    b = np.minimum(q.a, 1 - q.a)
    e = (q.k - 3.0 + 70 * np.maximum(b - 0.02, 0) ** 1.6) * 0.030
    k = k + np.where(b < 0.21, -0.22 * bell(e, 0.0011) + 0.06 * bell(e + 0.0024, 0.0014), 0)
    k = k + np.where(q.k > 3.0, -0.18 * bell(b * 0.26, 0.0011), 0)
    # a soft light over the toe and the instep, creases where the foot bends
    k = k + 0.07 * bell(np.abs(q.a - 0.5) - 0.03, 0.07) * bell(q.k - 2.2, 0.55) - 0.07 * st(1.0, 0.0, q.k)
    for s in (-1, 1):
        x = (q.a - 0.5) * s
        for k0, m in ((4.35, 0.10), (4.85, 0.08), (5.6, 0.07)):
            k = k - m * bell((q.k - k0 + 2.2 * (x - 0.13)) * 0.030, 0.0030) * st(0.075, 0.10, x) * st(0.24, 0.16, x)
    return k - 0.14 * st(6.3, 7.0, q.k)


def sole_color(q):
    # dark sole, a light edge above it
    return np.where((q.k > 2.62) & (q.k < 3.98), 1, 3)


def sole_shade(q):
    k = np.where(q.k > 2.62, 1.0 - 0.16 * st(3.35, 3.95, q.k), 1.0)
    k = k - 0.20 * bell((q.k - 2.62) * 0.017, 0.0010)
    # the tread
    p = np.abs(((q.u * 24) % 1) - 0.5)
    k = k - 0.30 * st(0.20, 0.13, p) * (q.k < 2.42) * (q.k > 1.0) + 0.10 * bell((q.k - 2.46) * 0.017, 0.0009)
    return np.where(q.k < 1.0, 0.7, k)


def fleece(q):
    """little curls"""
    rng = np.random.RandomState(3)
    k = np.ones(q.a.shape)
    x, y = q.a * 0.33, q.s
    for j in range(5):
        for i in range(23):
            cx, cy = ((i + 0.5 * (j % 2) + rng.rand() * 0.35) / 23) * 0.33, 0.004 + j * 0.0088 + rng.rand() * 0.003
            dx = (x - cx + 0.165) % 0.33 - 0.165
            r = np.hypot(dx, y - cy) / 0.0066
            arc = bell(r - 0.8, 0.17) * st(0.2, -0.5, (y - cy) / 0.0066 + 0.5 * np.sin(i * 2.1) * dx / 0.0066)
            k = k - 0.11 * arc + 0.03 * bell(r, 0.5)
    return np.where(q.k > 4.05, 0.60 - 0.12 * st(4.2, 5.0, q.k), k - 0.12 * st(0.75, 0.0, q.k))


def bow():
    """two loops and two ends just below the fleece; in a loop one sees the boot"""
    at, n = BOOT.spot(0.5, 6.12)
    n = unit(n + np.array([0, 0.25, 0]))
    up = unit(np.array([0, 1.0, 0]) - n * n[1])
    side = unit(np.cross(up, n))
    out = []

    def strip(P, name, **k):
        p = Cloth(P, bones=foot_bones, pair=True, far=False, weld=False, name=name, **k)
        p.out = 1 if (np.cross(P[-1, 1] - P[0, 1], P[0, 2] - P[0, 0]) @ n) > 0 else -1
        out.append(p)

    hole = lambda q: st(1.0, 0.8, np.hypot(q.U_ / 0.52, (q.V_ - 0.60) / 0.25))
    for s in (-1, 1):
        u, v = np.meshgrid(np.linspace(-1, 1, 3), [0, 0.22, 0.55, 0.85, 1], indexing="ij")
        w = 0.0108 * np.interp(v, [0, 0.22, 0.55, 0.85, 1], [0.16, 0.62, 1.0, 0.80, 0.30])
        l = 0.037 * v
        P = at + n * (0.0026 + 0.0060 * np.sin(np.pi * v * 0.8) + 0.0012 * (1 - u * u))[..., None] + side * (s * l * 0.93)[..., None] + up * (u * w - 0.20 * l - 0.10 * l * v)[..., None]
        strip(P, "loop", col=lambda q: amounts(hole(q), (1, 1 - hole(q))), shade=lambda q: 1.03 - 0.30 * hole(q) - 0.16 * bell(np.hypot(q.U_ / 0.52, (q.V_ - 0.60) / 0.25) - 1, 0.10) - 0.20 * st(0.16, 0.0, q.V_), fine=0.9, more={"U_": u, "V_": v})
        u, v = np.meshgrid(np.linspace(-1, 1, 2), np.linspace(0, 1, 3), indexing="ij")
        l = 0.034 * v
        P = at + n * (0.0030 + 0.0020 * v)[..., None] + side * (s * (0.001 + l * 0.50) + u * 0.0022)[..., None] + up * (-l * 0.86 + s * u * 0.0010)[..., None]
        strip(P, "end", col=1, shade=lambda q: 0.98 - 0.25 * st(0.80, 0.84, q.V_), fine=0.6, more={"V_": v})
    return out


def make(folder):
    far = [0, 2.6, 5.5, 7, 8.5, 11.4, 14]
    sole = Shoe(SOLE, a=ROUND).piece(col=sole_color, shade=sole_shade, far=(far, [1, 4]), name="sole", weld=False)
    upper = BOOT.piece(col=color, shade=shade, far=(far, [0, 2.4, 5, 7]), name="upper", weld=False)
    roll = Shoe(ROLL, a=ROUND, bump=0.0013, bumps=(1, 2, 3)).piece(col=1, shade=fleece, far=([0, 4, 7, 10, 14], [0.5, 3.2]), name="roll", weld=False)
    # into: the height of the edge, over: js/chibi.js leaves out what stands higher than this much over the hem of long trousers
    finish(folder, "shoe_boots", [sole, upper, roll, *bow()], ["shoe", "shoeAcc", None], rest="#453833", size=256, into=0.190, over=0.05)


if __name__ == "__main__":
    run({"shoe_boots": make})
