"""Pieces for coats and other long clothes, on top of common/cloth.py.
  outline(table)         how far a coat stands from the axis of the trunk, told in millimetres (front, side, behind) for some heights -> out(th, y) for Top(mix = 0)
  hang(q, waist)         the bones: above the waist as every top, below it the two skirt bones, so that the coat swings with the thighs and lies on the lap on a chair (ffSkirt in js/people/look.js)
  closing(top, bones)    the lining that closes it from below
  on(bones, place)       bones for something small that is sewn on: all of it goes with the cloth at that place
  arc(q)                 metres round the trunk from the middle of the front (> 0 = right hand), so that a painted pocket on the side of a wide coat is not drawn out
  box(...)               metres outside of a rectangle with round corners
  tartan(a, b)           a woven lining: bands of three widths in soft mixtures of its colours, for painted(sheet)
  beside(q)              the shade of a hanging arm on the side of a wide coat; armside(q) = the shaded inner side of the sleeve
  toggle(...)            a horn toggle with two cords; under_toggles(q, …) = their shade
  round_button(...)      a large button with four holes
  strap(...)             a strap round the sleeve
  Cloth(top)             the outside of the trunk as one dense sheet: lay(P, h) puts any place onto it, h metres above it, also over the shoulder where top.place() knows no way
  slope(top)             the front runs in one line from the chest to the neck, for a collar that lies flat
  fall_collar(...)       a small collar that stands round the neck and falls over
  BackHood(...)          a hood on the back whose ends go under such a collar
  gloss(...)             a painted shine
  far_band(...)          a line round the trunk (arm_band: round the sleeves) that is only there from afar
  star(...)              our own soft star, sewn on (as in common/hoods.py)
  plaque(...)            a flat rounded box on the breast
  neck_ring(...)         a thick soft ring that lies round the neck
What lies on the lap (below y .79) is painted on the cloth and never a piece of its own: on a chair ffSkirt lays all of it on one surface, and two sheets there would flicker.
The hem of save(): y = CREASE, rx, rz a little less than the coat there, low = four centimetres above its real edge (only for the shape from afar)."""
import types

from common import below
from common.cloth import *

mm = 1e-3
WAIST = 0.738
"""hem.y of a long top: on a chair ffSkirt folds the cloth .012 above it. The waist of the pleated skirt has a row at .760 that stands out as far as a coat, and one at .718 that does not:
the fold must lie at the lower one, else the skirt comes through the coat in the crease of the lap"""
CREASE = 0.710


def outline(table, which="slim", full=5.0, folds=None):
    """table: rows (height, front, side, behind), millimetres from the axis (x 0, z .010); full: so much rounder than an ellipse between front and side; folds(th, y) -> millimetres"""
    t = np.array(table, float)
    t = t[np.argsort(t[:, 0])]

    def out(th, y):
        th, y = np.broadcast_arrays(np.asarray(th, float), np.asarray(y, float))
        f, s, b = [np.interp(y, t[:, 0], t[:, k]) for k in (1, 2, 3)]
        c = np.cos(np.radians(th))
        want = np.where(c > 0, s + (f - s) * c**2, s + (b - s) * c**2) + full * np.sin(np.radians(2 * th)) ** 2 * np.where(c > 0, 1, 0.8)
        if folds:
            want = want + folds(th, y)
        return (want * mm - measured(which, th, y)) * (1 - st(0.93, 0.985, y))

    return out


def hang(q, waist=WAIST, arms=None, full=(0.590, 0.735)):
    """full: between these heights the cloth passes from the hips to the skirt bones"""
    b = trunk(q, 0.45, coat=0.0, arms=arms)
    s = np.maximum(1 - st(*full, q.y), 0.04 * (q.y < waist + 0.075))
    r = st(-0.055, 0.055, q.x)
    h = b["hips"]
    return {**b, "hips": h * (1 - s), "skirtR": h * s * r, "skirtL": h * s * (1 - r)}


def closing(top, bones, col=0, y=0.700, shade=0.80):
    """its normals look down: that is how ffSkirt knows a lining"""
    G = top.G[:, 0]
    at = np.linspace(0, 1, len(G))

    def f(u, v):
        p = np.stack([np.interp(u, at, G[:, k]) for k in range(3)], -1)
        q = np.stack([p[..., 0] * 0.55, np.full(np.shape(u), y), p[..., 2] * 0.50 + 0.004], -1)
        return p + (q - p) * np.asarray(v, float)[..., None]

    s = Sheet(f, (28, 1), None, col, lambda q: shade - 0.22 * q.v, bones=bones, name="lining", fine=0.30)
    s.far = None
    return facing(s, np.array([0, -1.0, 0]), 0.27)


def far_band(top, y0, y1, bones, i, j, col=2, off=0.003, shade=1.0, name="far band"):
    """a line round the trunk that is seen from afar: only there in the far form, between its rows j (two places), with its columns i"""
    P = Patch(top.G, loop=True).on(np.asarray(i, float), np.asarray(j, float))
    P = P + unit((P - [0, 0, 0.01]) * [1, 0, 1]) * off
    at = np.linspace(0, 1, len(i))

    def f(u, v):
        a, b = (np.stack([np.interp(u, at, P[:, k, m]) for m in range(3)], -1) for k in (0, 1))
        y = y0 + (y1 - y0) * np.asarray(v, float)
        return a + (b - a) * ((y - a[..., 1]) / (b[..., 1] - a[..., 1]))[..., None]

    return facing(Sheet(f, None, (len(i) - 1, 1), col, shade, bones=bones, name=name, fine=0.02), np.array([0, 0, -1.0]), 0.5)


class At:
    """a place as the rules of the bones ask for it"""

    def __init__(s, P):
        s.P = np.asarray(P, float)
        s.x, s.y, s.z = s.P[..., 0], s.P[..., 1], s.P[..., 2]


def on(bones, place):
    w = {b: float(np.asarray(a).ravel()[0]) for b, a in bones(At(np.asarray(place, float).reshape(1, 3))).items()}
    return lambda q: {b: np.full(q.x.shape, a) for b, a in w.items()}


def facing(sheet, m, u=0.45, v=0.5):
    """turns a sheet so that it looks to m"""
    if sheet.normal(np.array([u]), np.array([v]), raw=True)[0] @ m < 0:
        sheet.out = -sheet.out
    return sheet


def arc(q, front=0.160):
    x, z = q.P[..., 0], q.P[..., 2] - 0.01
    return np.arctan2(x, -z) * (front + np.hypot(x, z)) / 2


def box(x, y, cx, cy, wide, high, r=0.010, tilt=0.0):
    c, s = math.cos(math.radians(tilt)), math.sin(math.radians(tilt))
    a, b = (x - cx) * c + (y - cy) * s, -(x - cx) * s + (y - cy) * c
    dx, dy = np.abs(a) - wide / 2 + r, np.abs(b) - high / 2 + r
    return np.hypot(np.maximum(dx, 0), np.maximum(dy, 0)) + np.minimum(np.maximum(dx, dy), 0) - r, a, b


def painted(sheet):
    """from now on its rule of colour gives amounts of the three colours"""
    sheet.paint = types.MethodType(below.Cloth.paint, sheet)
    return sheet


def tartan(a, b, step=0.040, own=2, ground=0, light=1):
    """a, b: metres along and across the cloth. -> amounts of the three colours, shade. A broad band, a middle one and one fine light line each way; the ground is a mixture with the cloth of the coat, so that it stays quiet beside a face"""

    def ways(k):
        t = np.mod(k, step) / step
        band = lambda at, w: st(w / 2 + 0.016, w / 2 - 0.016, np.abs(t - at))
        return band(0.28, 0.36), band(0.62, 0.10), band(0.84, 0.052)

    (wa, ma, la), (wb, mb, lb) = ways(a), ways(b)
    much = np.zeros((*np.broadcast_shapes(np.shape(a), np.shape(b)), 3))
    dark = 0.5 * (wa + wb) + 0.30 * (ma + mb)
    line = np.clip(0.42 * (la + lb), 0, 0.62)
    much[..., own] = (0.74 - 0.20 * np.clip(dark, 0, 1)) * (1 - line)
    much[..., ground] = (0.26 + 0.20 * np.clip(dark, 0, 1)) * (1 - line)
    much[..., light] = line
    # the app draws the edges of the picture sharper (power 2.6)
    much = much ** (1 / 2.6)
    return much / much.sum(-1, keepdims=True), -0.13 * np.clip(dark, 0, 1.3) * (1 - line)


def beside(q, deep=0.125):
    """dark where the arm lies on the coat, soft towards the front and the back: so a sleeve has an edge of its own although both are one colour"""
    th = np.degrees(np.arctan2(np.abs(q.x), -(q.z - 0.01)))
    return -deep * st(44, 74, th) * st(146, 112, th) * st(0.945, 0.900, q.y) * st(0.655, 0.735, q.y)


def armside(q, deep=0.13):
    """the side of the sleeve that looks to the coat"""
    return -deep * st(98, 128, np.abs(q.a)) * st(0.05, 0.12, along(q.P))


# ---- sewn on in front ----
def flat_frame(top, x, y):
    p, m = top.place(np.array([x]), np.array([y]))
    p, m = p[0], unit(m[0] * [1, 0.6, 1])
    up = unit(np.array([0, 1.0, 0]) - m * m[1])
    return p, m, up, unit(np.cross(up, m)) * (1 if np.cross(up, m)[0] > 0 else -1)


def toggle(top, y, bones, half=0.050, long=0.040, thick=0.0060, cord=1, horn=3, patch=1, tilt=0.0, x=0.0):
    """a double cord that runs across from patch to patch, on it the horn toggle, wrapped with cord in its middle"""
    p0, m, up, right = flat_frame(top, x, y)
    b = on(bones, p0)

    def lie(a, h, off):
        p, n = top.place(x + a, y + h)
        return p + n * np.asarray(off, float)[..., None]

    # two cords side by side
    def cords(u, v):
        a, v = (2 * np.asarray(u, float) - 1) * half, np.asarray(v, float)
        return lie(a, (2 * v - 1) * 0.0074, np.interp(v, [0, 0.24, 0.5, 0.76, 1], [0.0002, 0.0036, 0.0016, 0.0036, 0.0002]))

    def cshade(q):
        k = 1.03 - 0.34 * bell(q.v - 0.5, 0.055) - 0.26 * st(0.86, 0.99, np.abs(2 * q.v - 1))
        k = k - 0.13 * bell(np.mod(q.r + (q.v - 0.5) * 0.006, 0.0052) - 0.0026, 0.0009)
        return k - 0.34 * np.exp(-np.maximum(np.abs(q.r) - long / 2 + 0.004, 0) / 0.0035) * (np.abs(q.r) < long / 2 + 0.012)

    # the patches at both ends
    def end(side):
        def f(u, v):
            a, h = 2 * np.asarray(u, float) - 1, 2 * np.asarray(v, float) - 1
            r, e = 1 - 0.16 * (np.abs(a) * np.abs(h)) ** 2, np.maximum(np.abs(a), np.abs(h))
            return lie(side * half + a * 0.0115 * r, h * 0.0125 * r, np.interp(e, [0, 0.8, 1], [0.0046, 0.0042, 0.0004]))

        def shade(q):
            e = np.maximum(np.abs(2 * q.u - 1) * 0.0115, np.abs(2 * q.v - 1) * 0.0125 - 0.001)
            return 0.99 - 0.30 * st(0.0100, 0.0114, e) - 0.17 * bell(e - 0.0074, 0.0009)

        return Sheet(f, (3, 3), None, patch, shade, bones=b, name="patch", steps=[0, 0.16, 0.84, 1], fine=1.4)

    # the toggle: round, thinner at both ends
    t = math.radians(tilt)
    d, w = right * math.cos(t) + up * math.sin(t), up * math.cos(t) - right * math.sin(t)
    AT, R = np.array([0, 0.09, 0.30, 0.5, 0.70, 0.91, 1.0]), np.array([0.30, 0.68, 0.96, 1.04, 0.96, 0.68, 0.30])

    def body(u, v):
        a, v = np.asarray(u, float) * TAU, np.asarray(v, float)
        r = np.interp(v, AT, R) * thick
        return p0 + m * (0.0026 + thick * 0.55) + ((v - 0.5) * long)[..., None] * d + (np.cos(a) * r)[..., None] * w + (np.sin(a) * r * 0.64)[..., None] * m

    def simple(u, v):
        a = np.asarray(u, float) * math.pi
        return p0 + m * 0.0105 + ((np.asarray(v, float) - 0.5) * long * 1.02)[..., None] * d + (np.cos(a) * thick * 1.25)[..., None] * w + (np.sin(a) * thick * 0.7)[..., None] * m

    def hshade(q):
        lit = ((q.P - p0) @ up) / thick
        k = 0.98 + 0.20 * bell(lit - 0.42, 0.20) - 0.24 * st(-0.1, -0.9, lit) - 0.10 * st(0.12, 0.0, q.v) - 0.10 * st(0.88, 1.0, q.v)
        return k - 0.34 * bell(np.abs(q.v - 0.5) - 0.085, 0.012)

    near = [Sheet(cords, (8, 4), None, cord, cshade, bones=b, name="cords", steps=[0, 0.24, 0.5, 0.76, 1], fine=1.5), end(-1), end(1)]
    # from afar: one light bar and the toggle
    bar = Sheet(lambda u, v: lie((2 * np.asarray(u, float) - 1) * (half + 0.011), (2 * np.asarray(v, float) - 1) * 0.0100, 0.0050 + 0 * np.asarray(u, float)), None, (2, 1), cord, 0.98, bones=b, name="far cords", fine=0.1)
    horn_ = Sheet(body, (7, 6), (3, 1), lambda q: np.where(np.abs(q.v - 0.5) < 0.082, cord, horn), hshade, bones=b, name="toggle", steps=list(AT), farf=simple, fine=1.7)
    return [facing(s, m, 0.3 if s is not horn_ else 0.25, 0.45) for s in (*near, bar, horn_)]


def under_toggles(q, places, half=0.050, x=0.0, long=0.040):
    """the shade that they throw on the cloth"""
    k = np.zeros(q.x.shape)
    for y in places:
        a, b = np.abs(q.x - x), q.y - y
        e = np.maximum(np.maximum(a - half - 0.011, np.abs(b) - np.where(a > half - 0.012, 0.0125, 0.0075)), 0)
        k = np.maximum(k, np.where(q.z < 0, 0.26 * np.exp(-e / 0.0032) * np.where(b < 0, 1.0, 0.6), 0))
    return -k


def round_button(top, x, y, bones, r=0.0150, thick=0.0046, col=1, n=14, holes=4, name="button", far=6, lift=0.0):
    """a large flat button with a raised rim and holes"""
    p, m, up, side = flat_frame(top, x, y)
    AT = [0, 0.16, 0.30, 0.42, 1.0]
    RR, ZZ = [1.0, 1.0, 0.86, 0.72, 0], [-0.5, 0.80, 1.0, 0.72, 0.66]

    def f(u, v):
        a, v = np.asarray(u, float) * TAU, np.asarray(v, float)
        k = np.interp(v, AT, RR)[..., None] * r
        return p + (np.cos(a)[..., None] * side + np.sin(a)[..., None] * up) * k + m * (np.interp(v, AT, ZZ) * thick + lift)[..., None]

    def shade(q):
        a, b = ((q.P - p) @ side) / r, ((q.P - p) @ up) / r
        d = np.hypot(a, b)
        k = 1.0 - 0.28 * st(0.90, 1.0, d) + 0.05 * bell(d - 0.84, 0.05) - 0.17 * bell(d - 0.70, 0.045) + 0.04 * np.clip(b + a * -0.5, -1, 1)
        for i in range(holes):
            t = TAU * (i + 0.5) / holes
            k = k - 0.55 * st(0.155, 0.095, np.hypot(a - 0.27 * math.cos(t), b - 0.27 * math.sin(t)))
        return k

    s = Sheet(f, (n, 4), (far, 1), col, shade, name=name, steps=AT, farf=lambda u, v: f(np.asarray(u, float) + 0.5 / far, 0.30 + 0.70 * np.asarray(v, float)) + m * 0.0030, fine=1.5, bones=on(bones, p))
    return facing(s, m, 0.1, 0.8)


# ---- round the arm ----
def strap(top, t0, t1, a0, a1, off=0.0030, col=0, n=9, name="strap", shade=None):
    """a strap that lies on the sleeve between the places t0 and t1 (metres from the shoulder), from the angle a0 to a1 (-90 = behind, 0 = outer side, 90 = in front)"""
    S = Patch(top.S, loop=True)
    A, J = np.linspace(a0, a1, n), np.array([t0, t0, t1, t1])
    H = np.array([-0.0008, off, off, -0.0008])
    at = np.interp(J, top.ts, np.arange(1, len(top.ts) + 1))
    P = S.on(10 + A / 18, at)
    c = S.on(np.arange(20), at).mean(0)
    d = unit(FORE if (t0 + t1) / 2 > LONG else UPPER)
    N = P - c[None]
    N = unit(N - (N @ d)[..., None] * d)
    G = P + N * H[None, :, None]
    for k in (0, -1):
        G[k] = P[k] + N[k] * -0.0004

    def paint(q):
        e = np.minimum(np.minimum(q.s - 0.0030, q.high - q.s - 0.0030), np.minimum(q.u, 1 - q.u) * q.wide - 0.002)
        k = 1.03 - 0.30 * st(0.0012, -0.0012, e) - 0.13 * bell(e - 0.0030, 0.0008)
        return k + (shade(q) if shade else 0)

    s = Patch(G, col=col, shade=paint, bones=sleeve, pair=True, far=False, weld=False, fine=1.3, name=name)
    m = N[n // 2, 1]
    s.out = 1 if np.cross(G[n // 2 + 1, 1] - G[n // 2, 1], G[n // 2, 2] - G[n // 2, 1]) @ m > 0 else -1
    s.middle, s.look = P, N
    return s


def arm_button(top, t, a, bones=sleeve, r=0.0070, thick=0.0040, col=3, n=8, off=0.002, name="small button"):
    """a small button on the sleeve, on both arms"""
    S = Patch(top.S, loop=True)
    j = float(np.interp(t, top.ts, np.arange(1, len(top.ts) + 1)))
    p, c = S.on([10 + a / 18], [j])[0, 0], S.on(np.arange(20), [j])[:, 0].mean(0)
    d = unit(FORE if t > LONG else UPPER)
    m = p - c
    m = unit(m - d * (m @ d))
    e = np.cross(m, d)

    def f(u, v):
        b, v = np.asarray(u, float) * TAU, np.asarray(v, float)
        k = np.interp(v, [0, 0.4, 1], [1, 0.92, 0])[..., None] * r
        return p + m * (off + np.interp(v, [0, 0.4, 1], [-0.3, 0.9, 1.0]) * thick)[..., None] + (np.cos(b)[..., None] * e + np.sin(b)[..., None] * d) * k

    s = Sheet(f, (n, 2), None, col, lambda q: 1.02 - 0.26 * st(0.45, 0.2, q.v), bones=lambda q: on(bones, p)(q), steps=[0, 0.4, 1], name=name, fine=1.2)
    s.far, s.pair = None, True
    return facing(s, m, 0.1, 0.8)


# ---- a collar that falls over, a hood under it ----
class Cloth:
    def __init__(s, top, fine=8):
        n, m = top.G.shape[:2]
        s.P = Patch(top.G, loop=True).on(np.linspace(0, n - 1, (n - 1) * fine + 1), np.linspace(0, m - 1, (m - 1) * fine + 1))
        a = np.concatenate([s.P[-2:-1], s.P, s.P[1:2]])
        s.N = unit(np.cross(a[2:] - a[:-2], np.gradient(s.P, axis=1)))
        if (s.N * (s.P - [0, 0, 0.01]) * [1, 0, 1]).sum() < 0:
            s.N = -s.N
        s.a, s.n = s.P.reshape(-1, 3), s.N.reshape(-1, 3)

    def lay(s, P, h=0.0):
        P = np.asarray(P, float)
        q, h = P.reshape(-1, 3), np.broadcast_to(np.asarray(h, float), P.shape[:-1]).ravel()
        k = np.array([np.argmin(((s.a - p) ** 2).sum(1)) for p in q])
        d, n = q - s.a[k], s.n[k]
        p = s.a[k] + d - (d * n).sum(1)[:, None] * n + n * h[:, None]
        return p.reshape(P.shape)


def slope(top, y0=1.030, k=0.7):
    G = top.G
    for i in range(10, 19):
        w = k * max(0, math.cos(math.radians(90 * abs(i - 14) / 5))) ** 0.7  # the edge of the armhole (9, 19) stays
        a = int(np.argmin(np.abs(G[i, :, 1] - y0)))
        p, m = G[i, a:].copy(), G.shape[1] - 1
        t = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
        t = (t / t[-1])[:, None]
        # out of the chest in its own direction, then straight up to the neck
        d = unit(G[i, a] - G[i, a - 1]) * np.linalg.norm(p[-1] - p[0])
        c = (2 * t**3 - 3 * t**2 + 1) * p[0] + (t**3 - 2 * t**2 + t) * d + (3 * t**2 - 2 * t**3) * p[-1] + (t**3 - t**2) * (p[-1] - p[0]) * 0.9
        G[i, a:m] = (p + (c - p) * w)[:-1]


def fall_collar(cloth, table, h=(0.0062, 0.0052, 0.0040), hood=None, col=0, shade=None, middle=0.0284, near=20, far=8, fine=1.3, name="collar"):
    """table, from the front over the right shoulder to the back: (angle, metres from the middle of the neck, height) of its upper edge, (angle, metres) of its outer edge. h: how high three rows lie above the cloth; hood: a BackHood that lies under it. near: number of columns, or their places in the table (0 = front … ) of one half.
    shade(q): q.edge = metres from the outer edge, q.front = metres from the short edges in front"""
    t = np.array(table, float)
    a, r, y, b, w = t.T
    a, b = np.radians(a), np.radians(b)
    top_ = np.stack([np.sin(a) * r, y, middle - np.cos(a) * r], 1)
    # the outer edge lies on the cloth; its height is found from above
    side = np.stack([np.sin(b) * w, y - 0.02, middle - np.cos(b) * w], 1)
    side = cloth.lay(side, 0)
    away = unit((top_ - [0, 0, middle]) * [1, 0, 1])
    more = np.zeros((len(t), 1))
    v = np.array([0.36, 0.70, 1.0])
    line = top_[:, None] + (side - top_)[:, None] * v[None, :, None] + np.array([0, 0.012, 0]) * np.sin(np.pi * v)[None, :, None]
    lie = cloth.lay(line, np.asarray(h)[None] + more)
    # the first row falls from the edge in a round line
    lie[:, 0] = lie[:, 0] * 0.55 + (top_ + away * 0.0075 + [0, -0.0050, 0]) * 0.45
    G = np.stack([top_ - away * 0.0060 + [0, -0.022, 0], top_ - away * 0.0030 + [0, -0.0010, 0], top_ + [0, 0.0010, 0], top_ + away * 0.0030 + [0, -0.0004, 0], lie[:, 0], lie[:, 1], lie[:, 2], cloth.lay(side + unit(top_ - side) * 0.004, 0.0006 + more[:, 0] * 0.6)], 1)
    if hood is not None:
        for j, e in ((4, 0.0060), (5, 0.0050), (6, 0.0040), (7, 0.0008)):
            a_ = np.degrees(np.arctan2(np.abs(G[:, j, 0]), middle - G[:, j, 2]))
            up = np.maximum(G[:, j, 1], hood.height(G[:, j], middle) + e)
            G[:, j, 1] += (up - G[:, j, 1]) * st(hood.at[0] + 2, hood.at[0] + 40, a_)
    G = np.concatenate([(G * [-1, 1, 1]), G[::-1][1:]], 0) if abs(top_[-1, 0]) < 1e-6 else np.concatenate([(G * [-1, 1, 1]), G[::-1]], 0)
    n = len(G)

    def ask(q):
        q.edge = near_line(np.where(q.P[..., :1] < 0, q.P * [-1, 1, 1], q.P), G[n // 2 :, 6], 60)
        q.front = near_line(np.where(q.P[..., :1] < 0, q.P * [-1, 1, 1], q.P), G[-1, 3:7], 12)
        return q

    def paint(q):
        q = ask(q)
        out = q.j > 2.6
        k = 1.02 - st(1.6, 0.4, q.j) * 0.30 - 0.05 * bell(q.j - 2.6, 0.5)
        k = k - np.where(out, 0.26 * bell(np.minimum(q.edge, q.front), 0.0013) + 0.12 * bell(np.minimum(q.edge, q.front) - 0.0052, 0.0008), 0) - 0.30 * st(6.05, 6.6, q.j)
        return k + (shade(q) if shade else 0) + brush(q, 0.014, seed=11)

    near = np.linspace(0, n - 1, near + 1) if np.isscalar(near) else np.concatenate([np.asarray(near, float), n - 1 - np.asarray(near, float)[::-1][1:]])
    s = Patch(G, col=col, shade=paint, bones=lambda q: {"chest": np.ones(q.x.shape)}, near=(near, np.arange(8)), far=(np.linspace(0, n - 1, far + 1), [1, 3, 6]), weld=False, fine=fine, name=name)
    m = n // 2
    s.out = 1 if np.cross(G[m + 1, 5] - G[m - 1, 5], G[m, 6] - G[m, 4]) @ np.array([0, 0.5, 1.0]) > 0 else -1
    s.line = G[n // 2 :, 6]
    return s


def under_collar(q, collar, deep=0.22, wide=0.006):
    return -deep * np.exp(-near_line(np.where(q.P[..., :1] < 0, q.P * [-1, 1, 1], q.P), collar.line, 60) / wide)


class BackHood(Hood):
    def __init__(s, at, far, up, middle=0.0284):
        """like Hood, but open in front: at begins with the angle where its ends lie on the shoulder, under the collar"""
        at, far, up = np.asarray(at, float), np.asarray(far, float), np.asarray(up, float)
        m = len(at)
        k = np.concatenate([np.arange(m), np.arange(m - 1)[::-1]])
        a = np.radians(np.concatenate([at, 360 - at[:-1][::-1]]))[:, None]
        r, y = far[k], up[k]
        s.G, s.last = np.stack([-r * np.sin(a), y, middle - r * np.cos(a)], -1), 2.0 * m - 2
        s.low = s.G[:, 5]
        s.at, s.far_, s.up = at, far, up

    def height(s, P, middle=0.0284):
        """how high the lining lies at the places P (-1 where there is none)"""
        a, r = np.degrees(np.arctan2(np.abs(P[..., 0]), middle - P[..., 2])), np.hypot(P[..., 0], middle - P[..., 2])
        y = np.empty(a.shape)
        for i in np.ndindex(a.shape):
            f, u = ([np.interp(a[i], s.at, t[:, j]) for j in range(3)] for t in (s.far_, s.up))
            y[i] = np.interp(r[i], f, u)
        return np.where(a < s.at[0], -1, y)

    def sheet(s, col=0, near=18, far=6, name="hood"):
        n = s.last
        p = Patch(s.G, col=col, shade=s.shade, bones=lambda q: {"chest": np.ones(q.x.shape)}, near=(np.linspace(0, n, near + 1), [0, 1, 2, 2.6, 3.3, 4, 4.7, 5.4, 6.2, 7]), far=(np.linspace(0, n, far + 1), [1, 2, 4, 6]), weld=False, name=name)
        s.edge = p.V[2] * p.high
        return p


def gloss(X, Y, points, w=0.006, much=0.14, ends=(0.25, 0.75)):
    """a painted shine along a line: a light band with a clear edge, thin at both ends"""
    d, t = way(X, Y, points)
    k = np.sqrt(np.clip(st(0, ends[0], t) * st(1, ends[1], t), 0, 1))
    return np.where((t <= 0) | (t >= 1), 0, much * st(1.15, 0.75, np.abs(d) / np.maximum(w * k, 1e-5)) * st(0, 0.25, k))


# ---- sewn on, soft and round ----
def arm_band(top, t0, t1, off=0.0035, col=1, step=2, name="far band"):
    """a band round the sleeves, only there from afar"""
    S = Patch(top.S, loop=True).on(np.arange(0, 21, step), np.interp([t0, t1], top.ts, np.arange(1, len(top.ts) + 1)))
    m = S[:-1].mean(0)
    P = S + unit(S - m[None]) * off
    at = np.linspace(0, 1, len(P))

    def f(u, v):
        a, b = (np.stack([np.interp(u, at, P[:, k, x]) for x in range(3)], -1) for k in (0, 1))
        return a + (b - a) * np.asarray(v, float)[..., None]

    s = Sheet(f, None, (len(P) - 1, 1), col, 1.0, bones=sleeve, name=name, fine=0.02)
    s.pair = True
    return facing(s, unit(f(np.array(0.5), np.array(0.5)) - m.mean(0)), 0.5, 0.5)


def star_edge(ro, ri, up=90, cut=0.24, tip=0.45, soft=True):
    """the outline of a star with round points"""
    a = np.radians(up + np.arange(10) * 36)
    p = np.where(np.arange(10) % 2, ri, ro)[:, None] * np.stack([np.cos(a), np.sin(a)], 1)
    out = []
    for i in range(0, 10, 2):
        l, r = p[i] + (p[i - 1] - p[i]) * cut, p[i] + (p[(i + 1) % 10] - p[i]) * cut
        out += [l, (l + r) / 2 * (1 - tip) + p[i] * tip, r, p[(i + 1) % 10]] if soft else [l, r, p[(i + 1) % 10]]
    return np.array(out)


def box_edge(w, h, r, k=3):
    """the outline of a rounded box"""
    out = []
    for x, y, a in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        t = np.radians(a + np.linspace(0, 90, k))
        out += list(np.stack([x * (w / 2 - r) + r * np.cos(t), y * (h / 2 - r) + r * np.sin(t)], 1))
    return np.array(out)


def cushion(top, x, y, edge_, thick, bones, col=1, behind=False, shade=None, big=True, far=None, name="cushion"):
    """a flat cushion with this outline on the breast (behind: on the back). shade(q, a, b): a, b = metres from its middle to the side and up"""
    n = len(edge_)
    o = np.vstack([edge_, edge_[:1]])
    lay = lambda a, b, z: (lambda p, m: p + m * np.asarray(z)[..., None])(*top.place(x + np.asarray(a), y + np.asarray(b), behind))
    v = [0, 0.3, 0.45, 1] if big else [0, 0.45, 1]

    def flat(u, w):
        t = np.mod(np.asarray(u, float), 1.0) * n
        i = np.minimum(t.astype(int), n - 1)
        p = o[i] * (1 - (t - i))[..., None] + o[i + 1] * (t - i)[..., None]
        r = np.interp(np.asarray(w, float), [0, 0.3, 0.45, 1], [1, 1, 0.88 if big else 0.95, 0])
        return p * r[..., None]

    def f(u, w):
        p = flat(u, w)
        return lay(p[..., 0], p[..., 1], np.interp(np.asarray(w, float), [0, 0.3, 0.45, 1], [-0.7, 0.35, 0.9, 1.0]) * thick)

    bend = lambda m, q: (lambda k: m * (1 - k) + top.place(q.x, q.y, behind)[1] * k)(st(0.30, 0.60, q.v)[..., None])

    def paint(q):
        p = flat(q.u, q.v)
        k = 0.82 + 0.20 * st(0.12, 0.45, q.v)
        return k + (shade(q, p[..., 0], p[..., 1]) if shade else 0)

    c = (lambda q: col(q, *np.moveaxis(flat(q.u, q.v), -1, 0))) if callable(col) else col
    place = top.place(x, y, behind)[0]
    s = Sheet(f, (n, len(v) - 1), far, c, paint, out=1 if behind else -1, name=name, steps=v, bones=on(bones, place), bend=bend, fine=1.15, farf=lambda u, w: f(np.asarray(u, float) + 1 / n, 0.3 + 0.7 * np.asarray(w, float)) + np.array([0, 0, 0.003 if behind else -0.003]))
    return facing(s, np.array([0, 0, 1.0 if behind else -1.0]), 0.1, 0.8)


def star(top, x, y, size, bones, tilt=0.0, thick=0.0036, col=1, behind=False, fat=0.56, far=None):
    big = size > 0.02
    round_ = lambda q, a, b: (-0.13 * bell(np.interp(q.v, [0.45, 1], [0.88, 0]) - 0.80, 0.022) if big else 0) - 0.05 * np.cos(q.u * 5 * TAU + np.pi) * st(0.45, 0.6, q.v) * st(1.0, 0.8, q.v)
    return cushion(top, x, y, star_edge(size, size * fat, 90 + tilt, soft=big), thick, bones, col, behind, round_, big, far, "star")


def neck_ring(cloth, R, w, h, up=0.45, rise=0.35, col=2, near=20, far=8, middle=0.0284, shade=None, name="ring"):
    """a thick soft ring that lies round the neck on the cloth. R: metres from the middle of the neck in front, at the side and behind (its height is that of the cloth there); w, h: half as wide and half as high as the tube; up: how much it stands instead of leaning with the cloth"""
    a = np.radians(np.linspace(0, 360, 33))[:, None]
    half = 180 - np.abs(np.degrees(a[:, 0]) - 180)
    base = np.concatenate([np.cos(k * a) for k in range(5)], 1)
    r = base[:, :3] @ np.linalg.solve(np.array([[1, 1, 1], [1, 0, -1], [1, -1, 1.0]]), np.array(R, float))
    c = cloth.a[cloth.a[:, 1] > 1.0]
    th, cr = np.degrees(np.arctan2(np.abs(c[:, 0]), middle - c[:, 2])), np.hypot(c[:, 0], c[:, 2] - middle)
    y = np.zeros(33)
    for i in range(33):
        k = np.abs(th - half[i]) < 5
        o = np.argsort(-c[k, 1])
        y[i] = np.interp(r[i], np.maximum.accumulate(cr[k][o]) + np.arange(k.sum()) * 1e-9, c[k, 1][o])
    # one calm line round the neck
    y = base @ np.linalg.lstsq(base, y, rcond=None)[0]
    core = np.stack([-r * np.sin(a[:, 0]), y, middle - r * np.cos(a[:, 0])], 1)
    n = cloth.lay(core, 1.0) - cloth.lay(core)
    flat = np.hypot(n[:, 0], n[:, 2])
    n = np.stack([-np.sin(a[:, 0]) * flat, np.maximum(n[:, 1], 0), -np.cos(a[:, 0]) * flat], 1)
    n = unit(unit(n) * (1 - up) + np.array([0, up, 0]))
    out = np.concatenate([-np.sin(a), 0 * a, -np.cos(a)], 1)
    out = unit(out - (out * n).sum(1)[:, None] * n)
    b = np.radians([205, 170, 130, 90, 50, 10, -30])
    G = (core + n * h * rise)[:, None] + out[:, None] * (np.cos(b) * w)[None, :, None] + n[:, None] * (np.sin(b) * h)[None, :, None]
    paint = lambda q: 1.0 - 0.30 * st(1.0, 0.0, q.j) - 0.34 * st(5.1, 6.0, q.j) + 0.10 * bell(q.j - 3.5, 0.5) - 0.24 * bell(q.j - 4.60, 0.10) + (shade(q) if shade else 0)
    s = Patch(G, col=col, shade=paint, bones=lambda q: {"chest": np.ones(q.x.shape)}, loop=True, near=(np.linspace(0, 32, near + 1), np.arange(7)), far=(np.linspace(0, 32, far + 1), [1, 3, 6]), weld=False, fine=0.9, name=name)
    deg = lambda q: np.degrees(np.arctan2(np.abs(q.x), middle - q.z))
    s.inside = lambda q: (q.y > np.interp(deg(q), half[:17], core[:17, 1]) - 0.006) & (np.hypot(q.x, q.z - middle) < np.interp(deg(q), half[:17], r[:17]) + 0.002)
    s.under = lambda q: 0.28 * np.exp(-near_line(q.P, G[:, 6], 100) / 0.0060)
    return s


def plaque(top, x, y, w, h, r, thick, bones, col=3, shade=None, bevel=0.0035, fine=1.7, name="plaque"):
    """a flat rounded box on the breast. col and shade may be rules of (q, a, b): a, b = metres from its middle to the side and up"""
    X, Y = (np.array([-k / 2, -k / 2, -k / 2 + bevel, 0, k / 2 - bevel, k / 2, k / 2]) for k in (w, h))
    a, b = np.meshgrid(X, Y, indexing="ij")
    lay = np.minimum(np.minimum.outer(np.arange(7), np.arange(7)), np.minimum.outer(np.arange(7)[::-1], np.arange(7)[::-1]))
    in_ = np.array([0, 0, bevel, bevel])[lay]
    W, H, k = w / 2 - in_, h / 2 - in_, r - in_ * 0.8
    dx, dy = np.abs(a) - (W - k), np.abs(b) - (H - k)
    l = np.hypot(np.maximum(dx, 0), np.maximum(dy, 0))
    f = np.where((dx > 0) & (dy > 0), np.minimum(1, k / np.maximum(l, 1e-9)), 1)
    a = np.where(dx > 0, np.sign(a) * (W - k + dx * f), a)
    b = np.where(dy > 0, np.sign(b) * (H - k + dy * f), b)
    P, N = top.place(x + a, y + b)
    G = P + N * (np.array([-0.6, 0.55, 1.0, 1.0])[lay] * thick)[..., None]
    p, m, up, side = flat_frame(top, x, y)
    ab = lambda q: ((q.P - p) @ side, (q.P - p) @ up)

    def paint(q):
        u, v = ab(q)
        d = np.maximum(np.maximum(np.abs(u) - w / 2, np.abs(v) - h / 2), np.hypot(np.maximum(np.abs(u) - w / 2 + r, 0), np.maximum(np.abs(v) - h / 2 + r, 0)) - r)
        return 1.06 - 0.26 * st(-bevel * 0.9, 0.0, d) + 0.05 * v / h + (shade(q, u, v) if shade else 0)

    c = (lambda q: col(q, *ab(q))) if callable(col) else col
    s = Patch(G, col=c, shade=paint, bones=on(bones, p), near=(np.arange(7), np.arange(7)), far=False, weld=False, fine=fine, name=name)
    n = np.cross(G[4, 3] - G[2, 3], G[3, 4] - G[3, 2])
    s.out = 1 if n @ m > 0 else -1
    return s


def far_plate(top, x, y, w, h, bones, col=3, off=0.010, shade=1.0, name="far plate"):
    """a flat box that is only there from afar"""
    p, m, up, side = flat_frame(top, x, y)
    f = lambda u, v: p + m * off + side * ((np.asarray(u, float) - 0.5) * w)[..., None] + up * ((np.asarray(v, float) - 0.5) * h)[..., None]
    return facing(Sheet(f, None, (1, 1), col, shade, bones=on(bones, p), name=name, fine=0.05), m, 0.5, 0.5)
