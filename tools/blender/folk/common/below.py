"""Trousers, skirts and shoes by numbers, on top of common/cloth.py (net, painting, save). The plain trousers, the pleated skirt, the bare leg and both finished shoes were measured once: the numbers in LEG, HIPS, BARE and Skirt are what is left of them, so no finished part is needed to build a new one.
  Cloth(G, ...)      a Patch whose rule of colour may also give amounts of the three colours (…, 3): a paler piece of the same cloth, whatever colour a student chose
  amounts, finish    true mixtures of the colours; save a part (use finish for every part made with this file: it also fills the empty places of the picture, else light dots show at the seams)
  Leg(...)           the net of the right trouser leg with its half of the hips, from the hem up; a = 0 inner side, .25 front, .5 outer seam, .75 behind, above the crotch 0 = middle in front, 1 = middle behind. Half of the picture is enough: the left one is its mirror (pair)
  leg_bones          how hips, thigh and shin hold it; thigh_bones for what ends above the knee
  leg_light, FOLDS   the painted light and the folds at crotch, knee and hem; mouth: a slanting pocket
  stitch(d, s)       a sewn line in the second colour, turnup(...) a turned hem that shows the inner side
  Skirt(...)         the round form that every skirt must have (ffSkirt in js/people/look.js lays it over the lap)
  bare_leg(...)      a leg in its sock
  Shoe(...)          a shoe as a pile of rings: each row has a place in front, a place behind and a width; foot_bones; lump(...) an ear, a tail, a button
Space, words and painting as in cloth.py: metres, floor y = 0, the figure looks to -z, +x is its RIGHT hand."""
from common.cloth import *

mm = 1e-3
N = 14  # columns round a leg
# the right leg of the plain trousers: height, inner side, outer side, front, behind (mm)
LEG = np.array([(60, 25, 149, -56, 97), (105, 25, 150, -56, 97), (150, 23, 151, -48, 97), (190, 23, 150, -44, 96), (230, 23, 148, -43, 94), (270, 23, 148, -45, 92), (310, 23, 147, -48, 90), (350, 23, 144.5, -52, 86), (390, 22.5, 141.5, -56, 81), (420, 21, 140, -60, 76), (450, 18.5, 139.5, -64, 73), (490, 14, 139, -68, 73), (530, 9, 138.5, -71.5, 74), (570, 4, 138, -74, 75), (603, 0, 137, -75.5, 75.5)], float)
# the hips: height, half the width, front, behind
HIPS = np.array([(600, 137, -75.5, 75.5), (630, 135.5, -76.5, 78), (660, 133, -78, 82), (690, 131.5, -78, 82), (720, 128.5, -77.5, 80.5), (750, 124.5, -77, 79), (780, 119, -76.5, 78), (840, 107, -76, 78), (860, 104, -76, 78)], float)
CROTCH = 0.601
FAR_A = np.array([0, 2.5, 4.7, 7, 9.3, 11.5, 14]) / 14  # the columns that are left far away


class Cloth(Patch):
    """a piece of cloth; col(q) gives a number of a colour (0 … 3) or amounts of the first three (…, 3)"""

    def paint(s, w, h, pad):
        g = lambda n: np.clip(((np.arange((n + 2 * pad) * FINE) + 0.5) / FINE - 0.5 - pad) / (n - 1), 0, 1)
        q = s.ask(np.interp(g(w), s.U, np.arange(len(s.U))), np.interp(g(h), s.V, np.arange(len(s.V))), flat=True)
        c = np.asarray(s.col(q) if callable(s.col) else s.col)
        m = np.broadcast_to(c, (*q.u.shape, 3)).astype(np.float32) if c.ndim == 3 else np.stack([(np.broadcast_to(c, q.u.shape) == k).astype(np.float32) for k in range(3)], -1)
        d = np.broadcast_to(np.asarray(s.shade(q) if callable(s.shade) else s.shade, float), q.u.shape)
        small = lambda a: cv2.resize(a.astype(np.float32).swapaxes(0, 1), (w + 2 * pad, h + 2 * pad), interpolation=cv2.INTER_AREA)
        return np.dstack([small(np.clip(m, 0, 1)), small(d)])


def amounts(first, *others):
    """colours for Cloth: first = how much of the first colour one sees (the remainder is the rest colour of the index line, so .6 is a paler cloth); others: (number of a colour, 0 … 1 how much of it lies on top).
    The app draws the edges of the picture sharper (power 2.6 in js/people/look.js): the mixture is written so that .6 comes out as .6"""
    t = np.clip(np.asarray(first, float), 0, 1) ** (1 / 2.6)
    r = np.clip(1 - np.asarray(first, float), 0, 1) ** (1 / 2.6)
    first = np.broadcast_to(t / (t + r), np.broadcast_shapes(t.shape, *[np.shape(a) for _, a in others]))
    m = np.zeros((*first.shape, 3))
    m[..., 0] = first
    for k, a in others:
        a = np.clip(np.broadcast_to(a, first.shape), 0, 1)[..., None]
        m = m * (1 - a)
        if k < 3:
            m[..., k] += a[..., 0]
    return m


def finish(folder, name, sheets, col, rest="#fdfaf4", size=512, **more):
    """save() of common/cloth.py, and the empty places of both pictures take the colour of the nearest piece: from a few steps away the picture is read coarsely, and the rest colour stood as white dots along every seam"""
    save(folder, name, sheets, col, rest, size, **more)
    px, at, _ = layout(sheets, size)
    empty = np.ones((size, size), np.uint8)
    g = GAP // 2
    for (w, h), (x, y) in zip(px, at):
        empty[max(0, y - g) : y + h + g, max(0, x - g) : x + w + g] = 0
    _, no = cv2.distanceTransformWithLabels(empty, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    y, x = np.nonzero(empty == 0)
    where = np.zeros((no.max() + 1, 2), int)
    where[no[y, x]] = np.stack([y, x], 1)
    for kind in ("mask", "shade"):
        f = f"{folder}/{name}.{kind}.png"
        a = cv2.imread(f, cv2.IMREAD_UNCHANGED)
        cv2.imwrite(f, a[where[no][..., 0], where[no][..., 1]])


# ---- skirts ----
class Skirt:
    """a skirt as js/people/look.js expects it (ffSkirt): on a chair it is laid over the lap by its round form, an oval that grows downwards; a fold may stand .010 outside of it and .013 inside. n columns, column 0 = the middle behind, n / 2 = in front, more = the right hand"""

    LOW = 0.452  # the lower edge of every skirt

    def __init__(s, ys, wave, n=44, low=None):
        """ys: heights of the rows from the hem up; wave(t, y): metres outside of the round form, t = degrees (0 = front, + = right hand); low(t): how much higher the hem ends there"""
        s.n = n
        s.t = np.linspace(-180, 180, n + 1)
        t, y = np.meshgrid(np.radians(s.t), np.asarray(ys, float), indexing="ij")
        u = 0.715 - y
        a = 0.1725 + u * np.where(u < 0, 1.0, 0.229)
        w, z0, z1 = [np.interp(y / mm, HIPS[:, 0], HIPS[:, k]) * mm for k in (1, 2, 3)]
        # above the hips it goes in to the waist, a little outside of the trousers
        k = st(0.725, 0.775, y)
        rx, rz, cz = a * (1 - k) + (w + 0.006) * k, 0.815 * a * (1 - k) + ((z1 - z0) / 2 + 0.006) * k, (0.0103 + 0.064 * np.maximum(u, 0)) * (1 - k) + (z0 + z1) / 2 * k
        x, z = rx * np.sin(t), -rz * np.cos(t)
        l = np.hypot(x, z)
        d = wave(np.degrees(t), y) * (1 - k)
        s.G = np.stack([x * (1 + d / l), y + (low(np.degrees(t)) if low else 0) * st(0.56, ys[0], y), z * (1 + d / l) + cz], -1)
        s.T = np.degrees(t)

    def piece(s, col=0, shade=1.0, far=None, name="skirt", **k):
        return Cloth(s.G, col=col, shade=shade, bones=skirt_bones, loop=True, far=far, more={"t": s.T}, name=name, **k)

    def lining(s, col=0, far=None):
        """the ring inside of the hem: on a chair it closes the skirt from below. Its first two rows look outwards and down, so that js/people/look.js leaves them at the hem; only the others go to the middle of the seat"""
        P = s.G[:, 0]
        m = P[:-1].mean(0)
        d = unit((P - m) * [1, 0, 1])
        G = np.stack([P - d * 0.0004 + [0, 0.003, 0], P - d * 0.0008, P - d * 0.004 + [0, 0.004, 0], P - d * 0.013 + [0, 0.020, 0]], 1)
        p = Cloth(G, col=col, shade=0.62, bones=skirt_bones, loop=True, near=(np.arange(s.n + 1), [0, 1, 2, 3]), far=far, weld=False, fine=0.3, more={"t": s.T[:, :4]}, name="lining")
        p.out = -Patch(s.G).out
        return p


def skirt_bones(q):
    """as the pleated skirt: the hips to y .72, each half with its thigh, four centimetres in the middle with both"""
    hips = np.interp(q.y, [0.652, 0.684, 0.718, 0.76], [0.07, 0.62, 0.95, 1.0]) * st(0.60, 0.652, q.y)
    r = st(-0.058, 0.058, q.x)
    return {"hips": hips, "skirtR": (1 - hips) * r, "skirtL": (1 - hips) * (1 - r)}


# ---- the bare leg ----
# the right leg with a sock: height, inner side, outer side, front, behind (mm)
BARE = np.array([(62, 58, 114, -22, 40), (78, 57, 118, -25, 50), (92, 58, 119, -26, 53), (120, 61, 117.5, -20, 50.5), (160, 60.5, 119.5, -15.5, 54.5), (200, 57.5, 128, -16.5, 64), (240, 52, 137, -21, 73), (280, 45.5, 145, -26, 80.5), (320, 40, 147, -32, 84), (345, 37.4, 144.5, -35, 82), (380, 34, 140.5, -39, 74.7), (400, 32.5, 136.8, -43, 69), (420, 30.5, 132.5, -48.5, 63.4), (450, 26, 128, -56, 56), (480, 23.5, 131, -62, 56), (520, 20.4, 135, -70, 58), (560, 18, 136.5, -71.6, 59.4), (600, 18, 133.5, -68.4, 59), (640, 20, 127.5, -62.3, 56)], float)


def bare_leg(ys, grow, n=12, far=None, **k):
    """the right leg from the shoe up: ys = rows, grow = so many metres thicker there (a sock)"""
    a = np.arange(n + 1) / n
    c, si = np.cos(a * TAU), np.sin(a * TAU)
    r = []
    for y, g in zip(ys, grow):
        x0, x1, z0, z1 = [np.interp(y / mm, BARE[:, 0], BARE[:, i]) * mm for i in range(1, 5)]
        r.append(np.stack([(x0 + x1) / 2 - np.sign(c) * np.abs(c) ** 0.96 * ((x1 - x0) / 2 + g), np.full(n + 1, y), (z0 + z1) / 2 - np.sign(si) * np.abs(si) ** 0.96 * ((z1 - z0) / 2 + g)], -1))
    G = np.stack(r, 1)

    def bones(q):
        thigh = st(0.330, 0.462, q.y)
        foot = st(0.118, 0.070, q.y)
        return {"legR": thigh, "shinR": (1 - thigh) * (1 - foot), "footR": foot}

    return Cloth(G, bones=bones, loop=True, pair=True, far=far, more={"a": np.broadcast_to(a[:, None], G.shape[:2]).copy()}, **k)


# ---- trousers ----
def leg_ring(y, a, out=0.0):
    """the leg at a height; out: so much wider all round"""
    x0, x1, z0, z1 = [np.interp(y / mm, LEG[:, 0], LEG[:, k]) * mm for k in range(1, 5)]
    x0, x1, z0, z1 = x0 - out, x1 + out, z0 - out, z1 + out
    c, s = np.cos(a * TAU), np.sin(a * TAU)
    p = 0.90  # a little fuller than an oval
    x = (x0 + x1) / 2 - np.sign(c) * np.abs(c) ** p * (x1 - x0) / 2
    m = (z0 + z1) / 2
    return np.stack([x, np.broadcast_to(y, x.shape).astype(float), m - np.where(s > 0, m - z0, z1 - m) * np.sign(s) * np.abs(s) ** p], -1)


def hip_ring(y, a, out=0.0):
    """the right half of the hips"""
    w, z0, z1 = [np.interp(y / mm, HIPS[:, 0], HIPS[:, k]) * mm for k in (1, 2, 3)]
    t = np.asarray(a) * math.pi
    c, s = np.cos(t), np.sin(t)
    z = np.where(c > 0, z0 - out, -(z1 + out)) * np.abs(c) ** 0.80 * np.where(c > 0, 1, -1)
    return np.stack([(w + out) * s**0.84, np.broadcast_to(y, z.shape).astype(float), z], -1)


class Leg:
    def __init__(s, ys, out=None, hem=0.0, hips=(0.630, 0.665, 0.720, 0.835), wave=1.0, a=None, cut=None):
        """ys: heights of the rows from the hem to below the crotch (the row at the crotch comes by itself); out(a, y): so much wider than the plain trousers; hem: how much the lowest rows lean (0.28 = higher in front, lower behind, as over a shoe), gone 14 cm above the first row; wave: how much the cloth really bends at knee and hem; a: places of the columns if not even; cut(a): so much higher ends the cloth there (a slit)"""
        s.a = np.arange(N + 1) / N if a is None else np.asarray(a, float)
        s.n = len(s.a) - 1
        s.low = ys[0]
        s.cut = cut or (lambda a: 0 * np.asarray(a, float))
        out = out or (lambda a, y: 0 * a)
        grow = lambda P, a, y: P + unit((P - P[:-1].mean(0)) * [1, 0, 1]) * np.broadcast_to(out(a, y), a.shape)[:, None]
        rows_ = []
        for y in (*ys, 0.6035):
            P = grow(leg_ring(y, s.a), s.a, y)
            lean = hem * st(ys[0] + 0.14, ys[0], y)
            P[:, 1] += s.cut(s.a) * st(ys[0] + 0.075, ys[0], y) - lean * P[:, 2]
            rows_.append(P)
        # the crotch: one round line from the front to the back
        rows_[-1][[0, -1]] = [0, CROTCH, 0.001]
        s.crotch = len(rows_) - 1
        for y in hips:
            P = hip_ring(y, s.a)
            m = np.array([0.05, y, 0.0])
            P = P + unit((P - m) * [1, 0, 1]) * np.broadcast_to(out(s.a, y), s.a.shape)[:, None]
            if y < 0.645:
                P[0], P[-1] = [0, y - 0.002, -0.064], [0, y - 0.001, 0.062]
                P[1, 2], P[-2, 2] = P[1, 2] * 0.98, P[-2, 2] * 0.98
            rows_.append(P)
        G = np.stack(rows_, 1)
        # soft cloth: it sinks a little in front of and behind the knee and stands out above the hem
        k = s.crotch
        A, y = s.a[:, None], G[:, :k, 1]
        w = np.sin(A * TAU * 3 + 0.6) * bell(y - ys[0] - 0.055, 0.040) + 0.8 * np.sin(A * TAU * 2 + 2.0) * bell(y - 0.400, 0.05)
        m = G[:-1, :k].mean(0)[None]
        G[:, :k] += unit((G[:, :k] - m) * [1, 0, 1]) * (2.2 * mm * wave * w)[..., None]
        G[-1, :k] = G[0, :k]
        G[[0, -1], k:, 0] = 0
        s.G = G

    def piece(s, col=0, shade=1.0, bones=None, far=None, hand=0.018, light=1.0, name="leg", **k):
        """the leg as a Cloth, mirrored for the other side; its rules find q.a (see the top of the file)"""
        return Cloth(s.G, col=col, shade=lambda q: (shade(q) if callable(shade) else shade) + leg_light(q, light) + brush(q, hand, seed=5), bones=bones or leg_bones, pair=True, far=far, more={"a": np.broadcast_to(s.a[:, None], s.G.shape[:2]).copy()}, name=name, **k)

    def spot(s, a, y):
        """a place on the cloth and its normal"""
        p = Patch(s.G)
        i = float(np.interp(a, s.a, np.arange(s.n + 1)))
        ys = p.on([i], np.linspace(0, s.G.shape[1] - 1, 400))[0, :, 1]
        j = float(np.interp(y, ys, np.linspace(0, s.G.shape[1] - 1, 400)))
        c = p.on([i - 0.2, i, i + 0.2], [max(j - 0.2, 0), j, j + 0.2])
        n = unit(np.cross(c[2, 1] - c[0, 1], c[1, 2] - c[1, 0]))
        m = p.on(np.arange(s.n), [j]).mean((0, 1))
        return c[1, 1], n * np.sign(n @ ((c[1, 1] - m) * [1, 0, 1]))


def leg_bones(q):
    """bones of the right trouser leg with its half of the hips, as the plain trousers have them"""
    x, y, z = np.abs(q.x), q.y, q.z
    shin = 1 - st(0.330, 0.466, y)
    side = np.degrees(np.arctan2(x + 0.02, -z))  # 0 in front … 180 behind
    hips = st(np.interp(side, [40, 90, 140], [0.652, 0.622, 0.578]), 0.716, y)
    other = 0.5 * st(0.024, 0.0, x) * st(0.545, 0.600, y) * (1 - hips)  # the middle line goes with both legs
    return {"hips": hips, "legR": (1 - hips) * (1 - shin) - other, "legL": other, "shinR": shin * (1 - hips)}


def thigh_bones(q):
    """the same for what ends above the knee: it goes with the thigh alone"""
    b = leg_bones(q)
    b["legR"] = b["legR"] + b.pop("shinR")
    return b


def leg_light(q, much=1.0):
    """the light that is painted on every trouser leg: a little brighter in front, darker at the inner side"""
    a = q.a
    t = st(0.60, 0.66, q.y)  # above the crotch there is no inner side
    k = 0.05 * bell(a - 0.25, 0.09) - (0.10 * bell(a, 0.10) + 0.10 * bell(a - 1, 0.10)) * (1 - t) - 0.035 * bell(a - 0.55, 0.07)
    return much * (k - 0.05 * st(0.675, 0.70, q.y))


def across(q, wide=0.44):
    """metres from the middle of the front (or of the back) round the leg, + = to the outer side; and which half: True = front"""
    front = q.a < 0.5
    return np.where(front, q.a - 0.25, 0.75 - q.a) * wide, front


# folds of a trouser leg: (behind?, places (metres from the middle to the outer side, height), width, depth)
FOLDS = {
    "crotch": [(0, [(-0.070, 0.596), (-0.030, 0.572), (0.020, 0.566)], 0.008, 0.05), (1, [(-0.080, 0.600), (-0.030, 0.566), (0.020, 0.558)], 0.009, 0.06)],
    "knee": [(0, [(-0.085, 0.420), (-0.050, 0.399), (0.004, 0.402)], 0.0058, 0.13), (0, [(-0.080, 0.392), (-0.046, 0.374), (-0.004, 0.374)], 0.0050, 0.09), (0, [(0.092, 0.382), (0.056, 0.362), (0.016, 0.368)], 0.0056, 0.11), (1, [(-0.085, 0.428), (-0.030, 0.404), (0.040, 0.414)], 0.0068, 0.15), (1, [(0.080, 0.388), (0.020, 0.368), (-0.045, 0.376)], 0.0060, 0.12)],
    "hem": [(0, [(-0.080, 0.214), (-0.036, 0.188), (0.026, 0.190)], 0.0066, 0.13), (0, [(0.088, 0.186), (0.046, 0.160), (-0.010, 0.160)], 0.0060, 0.12), (1, [(-0.075, 0.186), (-0.010, 0.158), (0.052, 0.170)], 0.0068, 0.13), (1, [(0.088, 0.228), (0.040, 0.204), (-0.020, 0.210)], 0.0060, 0.10)],
}


def leg_folds(q, which, much=1.0):
    x, front = across(q)
    k = 0
    for back, points, w, d in [f for n in which for f in (FOLDS[n] if isinstance(n, str) else [n])]:
        k = k + np.where(front != bool(back), fold(x, q.y, points, w, d * much, light=0.55, ends=(0.2, 0.7)), 0)
    return k


def mouth(q, a, y):
    """the slanting mouth of a front pocket: the curve through heights y at the angles a (0 = middle in front, .5 = outer seam); metres above it"""
    k = np.interp(q.a, a, y)
    slope = np.interp(q.a, np.convolve(a, [0.5, 0.5], "valid"), np.diff(y) / np.diff(a) / 0.44)
    return (q.y - k) / np.sqrt(1 + slope * slope)


def stitch(d, s, wide=0.0013, step=0.0088, gap=0.22):
    """how much thread lies here: a sewn line at distance d, s = metres along it"""
    t = np.mod(s / step, 1)
    return st(wide * 1.35, wide * 0.65, np.abs(d)) * (1 - 0.75 * st(1 - gap, 1 - gap * 0.55, t) * st(1.0, 1 - gap * 0.45, t))


def turnup(leg, high, deep=0.026, thick=0.0045, tight=0.80, waist=0.0, name="turnup", col=0, shade=1.0, far=True, fine=1.0, bones=None):
    """the turned-up hem round the first rows of a Leg: a band of this height that stands off; it shows the inner side of the cloth"""
    P = leg.G[:, 0].copy()
    P[-1] = P[0]
    m = P[:-1].mean(0)
    d = unit((P - m) * [1, 0, 1])
    up = lambda h, o: P + d * o + np.array([0, h, 0])
    inside = m + (P - m) * tight
    G = np.stack([inside + [0, deep, 0], up(0.0010, -0.0030), up(0.0, thick * 0.55), up(0.0035, thick), up(high * 0.55, thick * 1.05 - waist), up(high - 0.003, thick * 0.92), up(high, thick * 0.45), up(high - 0.004, -0.0025)], 1)

    def paint(q):
        k = shade(q) if callable(shade) else shade
        k = k - 0.42 * st(1.0, 0.45, q.j) - 0.10 * bell(q.j - 1.5, 0.4) + 0.03 * bell(q.j - 3.0, 0.4) - 0.16 * st(6.2, 6.9, q.j)
        return k + leg_light(q) + brush(q, 0.014, seed=9)

    f = (np.interp(FAR_A, leg.a, np.arange(leg.n + 1)), [0.6, 2, 5.2]) if far else False
    return Cloth(G, col=col, shade=paint, bones=bones or leg_bones, loop=True, pair=True, far=f, weld=False, fine=fine, more={"a": np.broadcast_to(leg.a[:, None], G.shape[:2]).copy(), "h": np.broadcast_to(np.array([-deep, -0.002, 0, 0.0035, high * 0.55, high - 0.003, high, high + 0.004]), G.shape[:2]).copy()}, name=name)


# ---- shoes ----
class Shoe:
    """the right shoe as a pile of rings, each a little smaller and higher than the one below. One row = (z of the toe, z of the heel, height at the toe, at the sides, at the heel, half width, how square 1 … 0.7, how much narrower at the heel), lengths in mm.
    a = place along the ring: 0 = middle behind, .25 = inner side, .5 = tip of the toe, .75 = outer side"""

    AXIS = ((-0.170, 0.0935), (0.085, 0.0835))  # the foot turns a little outwards: z, x of its middle line

    def __init__(s, rows, n=16, a=None, bump=0.0, bumps=(), square=0.86):
        """bump: every second corner of the rows bumps stands so much further out (fleece)"""
        s.n = n
        s.a = np.arange(n + 1) / n if a is None else np.asarray(a, float)
        s.n = len(s.a) - 1
        rows = np.array([tuple(r) + (square, 0.16)[len(r) - 6 :] for r in rows], float)
        G = []
        for k, (zt, zh, yt, ys, yh, w, sq, narrow) in enumerate(rows):
            c, d = np.cos(s.a * TAU), np.sin(s.a * TAU)
            t = (1 - np.sign(c) * np.abs(c) ** sq) / 2  # 0 behind … 1 toe
            z = (zh + (zt - zh) * t) * mm
            across = np.sign(d) * np.abs(d) ** sq * w * (1 - narrow * st(0.58, 0.05, t)) * mm
            x = np.interp(z, *np.array(s.AXIS).T) - across
            y = (yh * (1 - t) * (1 - 2 * t) + ys * 4 * t * (1 - t) + yt * t * (2 * t - 1)) * mm
            P = np.stack([x, y, z], -1)
            if k in bumps:
                m = P[:-1].mean(0)
                P += unit((P - m) * [1, 0, 1]) * (bump * (np.arange(s.n + 1) % 2 * 2 - 1))[:, None]
                P[-1] = P[0]
            G.append(P)
        s.G = np.stack(G, 1)

    def piece(s, j0=0, j1=None, col=0, shade=1.0, bones=None, far=None, near=None, name="shoe", hand=0.012, **k):
        """the rows j0 … j1 as one piece, mirrored for the other foot; its rules find q.a, q.k = row"""
        G = s.G[:, j0 : None if j1 is None else j1 + 1]
        more = {"a": np.broadcast_to(s.a[:, None], G.shape[:2]).copy(), "k": np.broadcast_to(np.arange(j0, j0 + G.shape[1], dtype=float), G.shape[:2]).copy()}
        return Cloth(G, col=col, shade=lambda q: (shade(q) if callable(shade) else shade) + (brush(q, hand, seed=9) if hand else 0), bones=bones or foot_bones, loop=True, pair=True, far=far, near=near, more=more, name=name, out=-1, **k)

    def spot(s, a, k):
        """a place on the shoe (a round it, k = row) and its normal"""
        p = Patch(s.G, loop=True)
        i = float(np.interp(a, s.a, np.arange(s.n + 1)))
        c = p.on(np.mod([i - 0.2, i, i + 0.2], s.n), [max(k - 0.15, 0), k, min(k + 0.15, s.G.shape[1] - 1)])
        n = unit(np.cross(c[2, 1] - c[0, 1], c[1, 2] - c[1, 0]))
        m = np.array([np.interp(c[1, 1][2], *np.array(s.AXIS).T), 0.02, 0.0])
        return c[1, 1], n * np.sign(n @ ((c[1, 1] - m) * [1, 0.6, 0.3]) or 1)


def foot_bones(q):
    """the foot; from the ankle on the shin"""
    k = st(0.080, 0.128, q.y)
    return {"footR": 1 - k, "shinR": k}


def lump(at, radii, axes=np.eye(3), n=8, m=4, far=False, start=0.0, **k):
    """a small round thing (an ear, a nose, a tail): radii along the three axes (rows of axes); the third points out of what it sits on, start = how far below its middle it begins. Its rules find q.th (round it, sin > 0 = the side of the second axis) and q.up (0 … 1.57 = its tip)"""
    A = unit(np.asarray(axes, float))
    u, v = np.meshgrid(np.arange(n + 1) / n * TAU, np.linspace(-start, 1, m + 1) * TAU / 4, indexing="ij")
    P = np.stack([np.cos(u) * np.cos(v) * radii[0], np.sin(u) * np.cos(v) * radii[1], np.sin(v) * radii[2]], -1) @ A + at
    k.setdefault("bones", foot_bones)
    return Cloth(P, loop=True, pair=True, far=far, weld=False, more={"th": u, "up": v}, **k)
