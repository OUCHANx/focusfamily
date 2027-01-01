"""オーバーオール: wide trousers with a bib that lies on whatever top is worn, two straps with round buttons that cross on the back, a pocket on the bib, a patch on one knee.
What is higher than BIB is made for the middle trunk of common/straps.py; the app lays it on the top that is worn, gathers that towards the waist (tuck, bibOn in js/people/straps.js, the numbers of gather stand there too) and draws nothing of it below CUT.
python pants_overall.py <parts folder>"""
from common.below import *
from common import straps as S

BIB, CUT = 0.775, 0.800


def gather(y):
    k = st(0.9, 0.785, y)
    return 1 - 0.16 * k, 1 - 0.27 * k


def tucked(P):
    a, b = gather(P[..., 1])
    return np.stack([P[..., 0] * a, P[..., 1], P[..., 2] * b], -1)


def lay(t, y, d):
    """a place d above the cloth of the middle top; t = angle from behind, y = height"""
    t, y, d = np.broadcast_arrays(*[np.asarray(k, float) for k in (t, y, d)])
    s = (y - 0.95) / 0.05 + 7
    for _ in range(9):
        r = S.body(t, np.minimum(s, 11)) + d
        s = np.where(y > 0.95, 7 + np.arcsin(np.clip((y - 0.95) / r, 0, 1)) / S.STEP, s)
    return tucked(S.lay(t, s, d))


def bones(q):
    """below as trousers, at the waist and above it as the top"""
    w = st(0.700, 0.750, q.y)
    a, b = leg_bones(q), S.trunk(q)
    return {k: a.get(k, 0) * (1 - w) + b.get(k, 0) * w for k in {*a, *b}}


# ---- the trousers up to the waist, behind up to a yoke ----
def out(a, y):
    side = 1 - 0.85 * bell(a, 0.13) - 0.85 * bell(a - 1, 0.13) * (y < 0.61)
    return (3.5 + 3.5 * st(0.30, 0.12, y)) * mm * side


L = Leg([0.062, 0.084, 0.135, 0.212, 0.290, 0.346, 0.385, 0.430, 0.500, 0.572], out=out, hem=0.24, wave=1.5, hips=(0.630, 0.668, 0.722, BIB, 0.790, 0.80, 0.801))
TOP = np.array([0.8190, 0.8190, 0.8185, 0.8180, 0.817, 0.8165, 0.816, 0.816, 0.817, 0.820, 0.826, 0.835, 0.846, 0.855, 0.859])


def waist():
    G, k = L.G, L.crotch + 1
    P = G[:, k + 2]
    a, b = gather(BIB)
    t = np.abs(np.arctan2(P[:, 0] / a, P[:, 2] / b))
    t[0], t[-1] = math.pi, 0
    # half way between the hips and the waist
    w = st(0.655, BIB, 0.722)
    G[:, k + 2] = P * (1 - w) + lay(t, 0.722, 0.002) * w
    b = 0.0025 * st(1.2, 0.8, t)  # behind a little more: on a chair the back bends
    G[:, k + 3] = lay(t, BIB, 0.0072 + b)
    G[:, k + 4] = lay(t, BIB + (TOP - BIB) * 0.45, 0.0082 + b)
    G[:, k + 5] = lay(t, TOP, 0.0086 + b)
    G[:, k + 6] = lay(t, TOP - 0.004, -0.0030)
    G[[0, -1], k:, 0] = 0


waist()
top = lambda q: np.interp(q.a, L.a, TOP)


def opening(q):
    return mouth(q, [0.19, 0.23, 0.29, 0.36, 0.43, 0.50], [0.752, 0.712, 0.684, 0.668, 0.660, 0.657])


def back_pocket(q):
    """behind: a pocket with round corners below"""
    d, x, y = frame(q.x, q.y, 0.072, 0.664, 0.076, 0.084, -2)
    r = 0.022
    dx, dy = np.abs(x) - (0.038 - r), -y - (0.042 - r)
    return np.where((dx > 0) & (dy > 0), np.hypot(np.maximum(dx, 0), np.maximum(dy, 0)) - r, d), x, y


SIDE = [(0.0085, 0.742), (0.0085, 0.775)]  # two small buttons at the side


def buttons(q):
    side = (q.a - 0.5) * 0.44
    return np.min([np.hypot(side + x, q.y - y) for x, y in SIDE], axis=0)


def color(q):
    side = (q.a - 0.5) * 0.44
    e, behind = top(q) - q.y, q.a > 0.5
    k = stitch(side - 0.0045, q.y) * (q.y > 0.075) * (q.y < 0.70)
    k = np.maximum(k, stitch(e - 0.0062, q.a * 0.44) * (q.a > 0.33))
    k = np.maximum(k, stitch(opening(q) - 0.0050, (q.a - 0.3) * 0.44) * ~behind * (q.a > 0.19) * (q.y < 0.752))
    d, x, y = back_pocket(q)
    k = np.maximum(k, np.where(behind, stitch(d + 0.0050, np.where(np.abs(x) > 0.030, q.y, q.x)), 0))
    hem_ = q.y + 0.24 * q.z * st(0.20, 0.06, q.y) - 0.062
    k = np.maximum(k, stitch(hem_ - 0.0175, q.a * 0.44))
    k = np.maximum(k, st(0.0062, 0.0054, buttons(q)))
    return amounts(1.0, (1, k))


def shade(q):
    side = (q.a - 0.5) * 0.44
    e, behind = top(q) - q.y, q.a > 0.5
    k = 1.0 + 0.05 * st(0.675, 0.70, q.y) + leg_folds(q, ("crotch", "knee", "hem"), 1.35)
    k = k + seam(side, 0.26, 0.0013, 0.05, 0.006) * (q.y > 0.075) * (q.y < 0.79)
    # the front pocket
    d = opening(q)
    k = k + np.where(~behind & (q.a > 0.19) & (q.y < 0.752), -0.30 * bell(d, 0.0014) - np.where(d > 0, 0.12 * np.exp(-np.maximum(d, 0) / 0.006), 0), 0)
    d, x, y = back_pocket(q)
    k = k + np.where(behind, -0.26 * bell(d, 0.0013) - np.where(d > 0, 0.13 * np.exp(-np.maximum(d, 0) / 0.0045) * np.where(y > 0.034, 0.3, 1), 0) + np.where(d < 0, 0.04, 0), 0)
    k = k + np.where(q.y > 0.604, seam(q.x - 0.0004, 0.24, 0.0012, 0.05, 0.006), 0)
    # the seam of the waist, small folds that hang from it
    w = np.where(behind, 0.796, 0.788)
    k = k - 0.24 * bell(q.y - w, 0.0014) - 0.08 * np.exp(-np.maximum(w - q.y, 0) / 0.007) * (q.y < w)
    rng = np.random.RandomState(4)
    for a0 in np.linspace(0.05, 0.96, 11) + rng.uniform(-0.02, 0.02, 11):
        l = rng.uniform(0.020, 0.052)
        k = k - 0.12 * st(0.0042, 0.0, np.abs(q.a - a0) * 0.44) * st(w - l, w - 0.004, q.y) * (q.y < w)
    # buttons at the side, the hem
    d = buttons(q)
    k = k - 0.30 * bell(d - 0.0064, 0.0011) * st(0.0056, 0.0066, d) - 0.26 * st(0.0014, 0.0007, d)
    hem_ = q.y + 0.24 * q.z * st(0.20, 0.06, q.y) - 0.062
    return k - 0.16 * bell(hem_ - 0.0205, 0.0013) - 0.10 * st(0.0, 1.0, q.j - L.G.shape[1] + 2)


# ---- the bib ----
FAR = 0.0080  # from afar bib and straps stand off so much more: there the tops have few corners


class Bib(Cloth):
    def net(s, far=False):
        u, v, p, n, i = super().net(far)
        return u, v, p + n * (FAR if far else 0), n, i


B0, B1 = 0.7980, 0.9640


def half(y):
    """half its width at a height: straight above, wider towards the waist"""
    return 0.0690 + 0.011 * st(0.955, 0.86, y) + 0.032 * st(0.880, 0.800, y) ** 1.5


def bib():
    u = np.array([-1.0, -1, -0.52, 0, 0.52, 1, 1.0])
    y = np.array([B0, 0.826, 0.868, 0.918, B1, B1 - 0.004])
    d = np.broadcast_to([0.0104, 0.0108, 0.0100, 0.0092, 0.0090, 0], (7, 6)) + 0.0
    d[[0, -1]] = -0.003
    d[:, -1] = -0.003
    X = u[:, None] * half(y)[None]
    X[[0, -1]] *= 0.985
    t = np.full(X.shape, math.pi)
    Y = np.broadcast_to(y, X.shape) + 0.0
    for _ in range(12):
        P = lay(t, Y, d)
        r = np.hypot(P[..., 0], P[..., 2])
        t = math.pi - np.arcsin(np.clip(X / r, -0.98, 0.98))
    P = lay(t, Y, d)
    more = {"X": X, "W": np.broadcast_to(half(y), X.shape).copy()}

    def pocket(q):
        d, x, y = frame(q.X, q.y, 0, 0.880, 0.078, 0.070)
        # the corners below are cut
        return np.maximum(d, (np.abs(x) - 0.039 - (y + 0.035) + 0.014) * 0.7071), x, y

    def col(q):
        e = np.minimum(q.W - np.abs(q.X), B1 - q.y)
        s = np.where(q.W - np.abs(q.X) < B1 - q.y, q.y, q.X)
        k = stitch(e - 0.0062, s)
        d, x, y = pocket(q)
        k = np.maximum(k, stitch(d + 0.0050, np.where(np.abs(x) > 0.031, q.y, q.X)))
        k = np.maximum(k, stitch(y - 0.0205, q.X) * (d < -0.005))
        return amounts(1.0, (1, k))

    def paint(q):
        d, x, y = pocket(q)
        k = 1.03 - 0.28 * bell(d, 0.0013) - np.where(d > 0, 0.13 * np.exp(-np.maximum(d, 0) / 0.005) * np.where(y > 0.030, 0.35, 1), 0) + np.where(d < 0, 0.04, 0)
        # it is open above: a dark line; the place for a pencil
        k = k - 0.30 * st(0.0018, 0.0, np.abs(y - 0.0350)) * (np.abs(x) < 0.037)
        k = k - 0.20 * bell(x - 0.0135, 0.0011) * (y < 0.034) * (d < 0)
        k = k - 0.16 * st(0.4, 0.0, np.minimum(q.i, 6 - q.i)) - 0.16 * st(4.5, 5.0, q.j)
        for x0, y0, x1, y1 in ((-0.080, 0.820, -0.046, 0.838), (0.084, 0.826, 0.050, 0.848), (0.062, 0.812, 0.030, 0.822), (-0.056, 0.808, -0.020, 0.815)):
            k = k + fold(q.X, q.y, [(x0, y0), ((x0 + x1) / 2, (y0 + y1) / 2 + 0.003), (x1, y1)], 0.0048, 0.11, light=0.5, ends=(0.2, 0.7))
        return k - 0.10 * st(0.812, 0.800, q.y) + brush(q, 0.014, seed=3)

    c = Bib(P, col=col, shade=paint, bones=bones, weld=False, far=([1, 3, 5], [0, 2.2, 4]), fine=1.55, more=more, name="bib")
    n = np.cross(P[4, 2] - P[2, 2], P[3, 3] - P[3, 1])
    c.out = 1 if n[2] < 0 else -1
    return c


# ---- the straps ----
# over the shoulder the same way as the straps of the bags, so that every top carries them
WAY = [(0.0530, 0.926, -0.120), (0.0650, 0.985, -0.112), (0.0850, 1.050, -0.085), (0.0980, 1.110, -0.045), (0.0980, 1.145, 0.000), (0.0940, 1.145, 0.045), (0.0800, 1.090, 0.085), (0.0480, 1.010, 0.112), (0.0140, 0.945, 0.120), (-0.0180, 0.890, 0.118), (-0.0480, 0.838, 0.110)]


def strap(side):
    c = S.strap([(x * side, y, z) for x, y, z in WAY], 0.0265, 0.0042, near=(3, 14), far=np.linspace(0, 1, 10), col=lambda q: 0, stitch=0.0, name="strap")
    f = c.f

    def g(u, v, more=0.0):
        P = f(u, v)
        y, front = P[..., 1], P[..., 2] < 0
        # over the bib and over lapels in front, over the seam on the shoulder; behind one goes over the other, and both end under the yoke
        up = np.where(front, 0.0088 * st(0.985, 0.962, y) + 0.0050 * bell(y - 1.035, 0.030), (0.0040 * bell(y - 0.915, 0.022) if side < 0 else 0) - 0.0030 * st(0.865, 0.850, y)) + np.where(front, 0.0045 * st(1.060, 1.095, y), 0.0082 * st(1.030, 1.075, y))
        k = 1 + (up + more) / S.where(P)[2]
        return tucked(np.stack([P[..., 0] * k, np.where(y > 0.95, 0.95 + (y - 0.95) * k, y), P[..., 2] * k], -1))

    c.f, c.farf = g, lambda u, v: g(u, v, FAR)
    return c


def spot(x, y, d):
    """a place on the front, d above the cloth, and three directions there: to its right hand, up, away from the body"""

    def at(x, y):
        t = math.pi
        for _ in range(12):
            P = lay(t, y, d)
            t = math.pi - math.asin(x / math.hypot(P[0], P[2]))
        return lay(t, y, d)

    p, e = at(x, y), 0.004
    a, b = unit(at(x + e, y) - at(x - e, y)), unit(at(x, y + e) - at(x, y - e))
    n = np.cross(a, b)
    return p, (a, b, n if n[2] < 0 else -n)


def button():
    p, axes = spot(0.0545, 0.9400, 0.0120)

    def paint(q):
        k = 1.06 - 0.26 * st(0.45, 0.10, q.up) - 0.18 * bell(q.up - 0.72, 0.10) * st(0.0, 0.01, 1)
        return k - 0.34 * st(1.30, 1.42, q.up) + 0.06 * np.sin(q.th) * st(0.5, 0.9, q.up)

    c = lump(p, (0.0132, 0.0132, 0.0052), axes, n=9, m=2, col=1, shade=paint, bones=bones, fine=1.6, name="button")
    return c


# ---- the patch on the right knee ----
def patch():
    a, y, w, h = 0.262, 0.408, 0.078, 0.036
    # its corners stand on the lines of the leg under it, so that both bend alike on a chair
    A = np.array([a - w, a - w, 3 / 14, 4 / 14, a + w, a + w])
    H = np.array([y - h, y - h, 0.385, 0.430, y + h, y + h])
    u, v = (A - a) / w, (H - y) / h
    d = np.full((6, 6), 0.0036)
    d[[0, -1]] = d[:, [0, -1]] = -0.0010
    G = np.zeros((6, 6, 3))
    for i in range(6):
        for j in range(6):
            p, n = L.spot(A[i], H[j])
            G[i, j] = p + n * d[i, j]
    X, Y = np.broadcast_to(u[:, None] * w * 0.44, d.shape).copy(), np.broadcast_to(v * h, d.shape).copy()
    W, H = w * 0.44, h

    def col(q):
        # stitches over the edge, as sewn by hand, in brown thread
        e = np.minimum(W - np.abs(q.X), H - np.abs(q.Y))
        s = np.where(W - np.abs(q.X) < H - np.abs(q.Y), q.Y, q.X)
        t = np.abs(np.mod(s / 0.0105 + 0.5, 1) - 0.5) * 0.0105
        # a small check, so that it shows on trousers of its own colour too
        c = 0.22 + 0.39 * st(-0.35, 0.35, np.cos(q.X / W * 4 * np.pi)) + 0.39 * st(-0.35, 0.35, -np.cos(q.Y / H * 4 * np.pi))
        c, o = np.clip(c, 0, 1) ** (1 / 2.6), np.clip(1 - c, 0, 1) ** (1 / 2.6)
        return amounts(0, (1, c / (c + o)), (2, st(0.0016, 0.0009, t) * st(0.0088, 0.0076, e) * st(0.0012, 0.0024, e)))

    def paint(q):
        e = np.minimum(W - np.abs(q.X), H - np.abs(q.Y))
        k = 1.02 - 0.18 * st(0.0022, 0.0004, e) + brush(q, 0.014, seed=6)
        for x0, y0, x1, y1 in ((-0.030, 0.008, 0.006, 0.000), (0.030, -0.010, -0.004, -0.014)):
            k = k + fold(q.X, q.Y, [(x0, y0), ((x0 + x1) / 2, (y0 + y1) / 2 - 0.003), (x1, y1)], 0.0045, 0.10, light=0.5, ends=(0.2, 0.7))
        return k

    c = Cloth(G, col=col, shade=paint, bones=leg_bones, weld=False, far=([1, 4], [1, 4]), fine=1.3, more={"X": X, "Y": Y}, name="patch")
    n = np.cross(G[3, 2] - G[1, 2], G[2, 3] - G[2, 1])
    c.out = 1 if n[2] < 0 else -1
    return c


def make(folder):
    legs = L.piece(color, shade, bones=bones, far=([0, 2.5, 4.7, 7, 9.3, 11.5, 14], [0, 2, 5.6, 9, 11, 13.4, 16.2]))
    a, b = strap(1), strap(-1)
    finish(folder, "pants_overall", [legs, bib(), a, b, button(), patch()], ["bottom", "bottomAcc", "#7a5230"], rest="#fdfcfa", bib=CUT)


if __name__ == "__main__":
    run({"pants_overall": make})
