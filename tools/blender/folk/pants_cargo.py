"""カーゴパンツ: roomy trousers with a big pocket at each thigh (flap, two buttons, a pleat), the hems gathered with a cord.
python pants_cargo.py <parts folder>"""
from common.below import *


def out(a, y):
    """roomier than the plain trousers from the thigh down, most at the sides and behind; over the gathered hem it puffs out"""
    side = 1 - 0.55 * bell(a - 0.25, 0.10)
    return (7.5 * st(0.585, 0.46, y) * side + 8.0 * bell(y - 0.120, 0.034) - 14.0 * st(0.092, 0.066, y)) * mm


LEG_ = Leg([0.057, 0.070, 0.084, 0.106, 0.140, 0.195, 0.262, 0.325, 0.372, 0.415, 0.462, 0.510, 0.555, 0.585], out=out, hem=0.20, wave=1.2)
# the pocket at the outer thigh: a little to the back
PA, PW = 0.520, 0.113  # its middle and half its width, as parts of the way round the leg
P0, P1 = 0.424, 0.538  # from .. to
F0, F1 = 0.505, 0.549  # the flap
EXTRA = [
    (0, [(-0.078, 0.150), (-0.040, 0.128), (0.012, 0.132)], 0.0060, 0.12),
    (1, [(0.080, 0.158), (0.030, 0.134), (-0.030, 0.140)], 0.0064, 0.12),
]


def box(q, cx, cy, wide, high):
    """distance to the edge of a pocket flap behind (minus = inside)"""
    d, x, y = frame(q.x, q.y, cx, cy, wide, high, -3)
    return d, x, y


def shade(q):
    side = (q.a - 0.5) * 0.44
    k = 1.0 + leg_folds(q, ("crotch", "knee", *EXTRA), 1.35)
    k = k + seam(side, 0.24, 0.0013, 0.05, 0.006) * (q.y > 0.095)
    front = q.a < 0.5
    # the front pocket; a seam across the leg over the knee and one below it
    d = mouth(q, [0.19, 0.24, 0.30, 0.37, 0.44, 0.50], [0.732, 0.690, 0.660, 0.644, 0.636, 0.634])
    k = k + np.where(front & (q.a > 0.19) & (q.y < 0.74), -0.30 * bell(d, 0.0013) + 0.05 * bell(d + 0.0035, 0.002) - np.where(d > 0, 0.12 * np.exp(-np.maximum(d, 0) / 0.006), 0), 0)
    for y0, bow in ((0.446, -0.010), (0.318, 0.008)):
        e = q.y - y0 - bow * (1 - ((q.a - 0.25) / 0.25) ** 2)
        k = k + np.where(front, -0.20 * bell(e, 0.0011) + 0.05 * bell(e - 0.0024, 0.0013), 0)
    # behind: flaps of two pockets
    d, x, y = box(q, 0.073, 0.652, 0.066, 0.030)
    k = k + np.where(~front, -0.26 * bell(d, 0.0013) - np.where((d > 0) & (y < 0), 0.15 * np.exp(-np.maximum(d, 0) / 0.0045), 0) + np.where(d < 0, 0.04, 0) - 0.12 * bell(d + 0.0045, 0.0009), 0)
    k = k + np.where(q.y > 0.604, seam(q.x - 0.0004, 0.24, 0.0012, 0.05, 0.006), 0)
    # the gathered hem: a band, above it short folds of different length
    rng = np.random.RandomState(8)
    for a0 in np.linspace(0.02, 0.98, 15) + rng.uniform(-0.016, 0.016, 15):
        l, s = rng.uniform(0.020, 0.050), rng.uniform(-0.25, 0.25)
        d = np.abs((q.a - a0 + 0.5) % 1 - 0.5) * 0.40 + 0 * s
        k = k - 0.17 * st(0.0040, 0.0, d) * st(0.084 + l, 0.090, q.y) * st(0.078, 0.084, q.y)
    band = q.y + 0.20 * q.z * st(0.20, 0.06, q.y) - 0.077
    k = k - 0.24 * bell(band - 0.0055, 0.0015) + 0.04 * st(0.004, -0.002, band) * (1 + 0.8 * np.sin(q.a * TAU * 34))
    return k


def button_at(q, places, r=0.0052):
    d = np.min([np.hypot(q.X - x, q.Y - y) for x, y in places], axis=0)
    return d


def spots(aa, yy, up):
    """places on the leg at the angles aa and heights yy, up metres above the cloth"""
    P = np.zeros((*aa.shape, 3))
    for i in np.ndindex(aa.shape):
        p, n = LEG_.spot(aa[i], yy[i])
        P[i] = p + n * up[i]
    return P


def pocket():
    # the bag: two walls and a soft face
    u = np.array([-1, -0.97, -0.55, 0, 0.55, 0.97, 1])
    v = np.array([0, 0.03, 0.30, 0.68, 1.0])
    h = np.outer([-0.002, 0.0085, 0.0125, 0.0135, 0.0125, 0.0085, -0.002], [0, 1, 1.15, 1.05, 0.75])
    h[:, 0] = -0.002
    # the corners below are round
    a = PA + PW * 0.95 * u[:, None] * np.array([0.90, 0.93, 1, 1, 1])
    y = P0 + (P1 - P0) * np.broadcast_to(v, h.shape) + np.outer(np.abs(u) ** 5, [0.007, 0.006, 0, 0, 0])
    G = spots(np.broadcast_to(a, h.shape), y, h)
    X = np.broadcast_to(u[:, None] * PW * 0.95 * 0.44, h.shape).copy()

    def paint(q):
        x, y = q.X, q.Y
        k = 1.0 - 0.13 * bell(y - 0.004, 0.003) - 0.10 * st(0.90, 1.0, np.abs(x) / (PW * 0.418))
        # a pleat down the middle, a sewn line round the edge
        k = k - 0.24 * bell(x - 0.0085, 0.0013) - 0.24 * bell(x + 0.0085, 0.0013) - 0.06 * (np.abs(x) < 0.0085)
        e = np.minimum(PW * 0.418 - np.abs(x), y)
        k = k - 0.13 * bell(e - 0.0052, 0.0009)
        return k - 0.24 * st(F0 - P0 - 0.010, F0 - P0 + 0.002, y)

    return Cloth(G, col=0, shade=paint, bones=leg_bones, pair=True, weld=False, far=([0, 1, 5, 6], [0, 1, 4]), fine=1.1, more={"X": X, "Y": y - P0}, name="pocket")


def flap():
    u = np.array([-1, -0.97, -0.5, 0, 0.5, 0.97, 1])
    v = np.array([0, 0.06, 0.6, 1.0])
    h = np.outer([0.2, 1, 1, 1, 1, 1, 0.2], [0.0110, 0.0185, 0.0165, 0.0012])
    y = F0 + (F1 - F0) * np.broadcast_to(v, h.shape) - np.outer(1 - np.abs(u) ** 2, [0.0065, 0.0060, 0.001, 0])
    a = np.broadcast_to(PA + PW * 1.05 * u[:, None], h.shape)
    G = spots(a, y, h)
    X = np.broadcast_to(u[:, None] * PW * 1.05 * 0.44, h.shape).copy()
    Y = np.broadcast_to((F1 - F0) * v, h.shape).copy()
    at = [(-0.029, 0.0140), (0.029, 0.0140)]

    def col(q):
        return amounts(1.0, (1, st(0.0068, 0.0060, button_at(q, at))))

    def paint(q):
        d = button_at(q, at)
        k = 1.05 - 0.10 * bell(q.Y - 0.0015, 0.0018) - 0.13 * bell(np.minimum(q.Y, PW * 0.462 - np.abs(q.X)) - 0.0052, 0.0009)
        k = k - 0.30 * bell(d - 0.0068, 0.0011) * st(0.0061, 0.0070, d) - 0.22 * st(0.0014, 0.0007, np.abs(np.hypot(np.abs(d), 0) - 0.0016))
        return k - 0.12 * st(F1 - F0 - 0.004, F1 - F0, q.Y)

    return Cloth(G, col=col, shade=paint, bones=leg_bones, pair=True, weld=False, far=([0, 1, 5, 6], [0, 1, 3]), fine=1.25, more={"X": X, "Y": Y}, name="flap")


def cords():
    """two ends of the cord at the outer side of the hem"""
    out_ = []
    for s, l in ((-1, 0.034), (1, 0.029)):
        p, n = LEG_.spot(0.5, 0.080)
        v = np.array([0, 0.5, 1])
        side = unit(np.cross([0, 1, 0], n))
        G = np.zeros((3, 3, 3))
        for i, w in enumerate((-1, 0, 1)):
            G[i] = p + n * (0.0045 + 0.004 * v + (0.0022 if w == 0 else 0))[:, None] + side * (s * (0.004 + 0.010 * v**1.3) + w * (0.0032 + 0.0010 * (v > 0.9)))[:, None] + np.array([0, -1, 0]) * (l * v)[:, None]
        c = Cloth(G, col=1, shade=lambda q: 1.0 - 0.22 * bell(q.v - 0.74, 0.04) - 0.14 * st(0.12, 0.0, q.v), bones=leg_bones, pair=True, weld=False, far=False, fine=0.7, name="cord")
        c.out = 1 if np.cross(G[2, 1] - G[0, 1], G[1, 2] - G[1, 0]) @ n > 0 else -1
        out_.append(c)
    return out_


def make(folder):
    leg = LEG_.piece(0, shade, far=([0, 2.5, 4.7, 7, 9.3, 11.5, 14], [0, 3.2, 7.6, 11, 14, 16, 18]))
    finish(folder, "pants_cargo", [leg, pocket(), flap(), *cords()], ["bottom", "bottomAcc", None], rest="#fdfaf4")


if __name__ == "__main__":
    run({"pants_cargo": make})
