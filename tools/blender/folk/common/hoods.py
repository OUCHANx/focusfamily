"""Pieces for hoods and jackets, on top of the kit in common/cloth.py: a hood with a lining and with ears, small balls at the ends of cords, printed signs (paw, star).
Left and right: +x is the RIGHT hand of the figure, so it stands on the left of a picture from the front."""
from common.cloth import *

CHEST = lambda q: {"chest": np.ones(q.x.shape)}


# ---- printed signs: metres outside of the outline (< 0 inside), so that an edge of any width can be painted round them ----
def turned_to(x, y, cx, cy, size, tilt):
    c, s = math.cos(math.radians(tilt)), math.sin(math.radians(tilt))
    return ((x - cx) * c + (y - cy) * s) / size, (-(x - cx) * s + (y - cy) * c) / size


def oval(a, b, cx, cy, rx, ry, tilt=0.0):
    u, v = turned_to(a, b, cx, cy, 1, tilt)
    k = np.hypot(u / rx, v / ry)
    # the true way to the outline: the plain length over the steepness
    return k * (k - 1) / np.maximum(np.hypot(u / rx**2, v / ry**2), 1e-6)


def melt(d, e, k):
    """two shapes that run into each other"""
    h = np.clip(0.5 + 0.5 * (e - d) / k, 0, 1)
    return e * (1 - h) + d * h - k * h * (1 - h)


def paw(x, y, cx, cy, size, tilt=0.0):
    """the print of a soft paw: one pad with three round lobes, four toes; size = its width"""
    a, b = turned_to(x, y, cx, cy, size, tilt)
    pad = melt(oval(a, b, 0, -0.125, 0.185, 0.150), melt(oval(a, b, -0.150, -0.265, 0.140, 0.115, 25), oval(a, b, 0.150, -0.265, 0.140, 0.115, -25), 0.10), 0.14)
    for s in (-1, 1):
        pad = np.minimum(pad, np.minimum(oval(a, b, s * 0.150, 0.270, 0.098, 0.140, -s * 6), oval(a, b, s * 0.385, 0.070, 0.088, 0.128, -s * 24)))
    return pad * size


# ---- things that sit on a hood ----
def ear(at, up, look, half=0.041, high=0.080, deep=0.024, foot=0.20, low=0.41, inner=1, line=2, col=0, name="ear"):
    """a soft ear of cloth on the hood that lies on the back, and its twin on the other side; hollow in front, round behind. at = the middle of its foot (deep in the hood), up = where the tip goes, look = where the hollow looks to, half = half its width, foot = the part of it that is hidden, low = where the hollow begins, inner = the colour of the hollow, line = the colour of the thin line round it (it keeps the ear visible when cloth and hollow have nearly the same colour)"""
    at, up = np.asarray(at, float), unit(up)
    front = unit(np.asarray(look, float) - up * (np.asarray(look, float) @ up))
    side = np.cross(up, front)

    def f(u, v):
        a, v = np.asarray(u, float) * TAU, np.asarray(v, float)
        w, d = half * np.clip(1 - v**2.1, 0, 1) ** 0.66, deep * np.clip(1 - v**4, 0, 1) ** 0.8
        c, s = np.cos(a), np.sin(a)
        # the front is a shallow dish with a soft rim (a deep one breaks the outline of its colour), the back round
        d = d * np.where(c > 0, 0.62 * c * (1 - 0.88 * np.maximum(1 - (s / 0.86) ** 2, 0)), 1.15 * c)
        # the foot stands forward, so that the round hood does not swell into the hollow; the tip leans back a little
        return at + up * (high * v)[..., None] + side * (w * s)[..., None] + front * (d + 0.18 * high * np.maximum(0.62 - v, 0) ** 1.5 * np.where(c > 0, c, 0) - 0.10 * high * v**2)[..., None]

    def hollow(q):
        """metres inside of the outline of the hollow: a triangle with round corners that ends above the hood, so that the hood never cuts into its colour"""
        s = np.sin(q.u * TAU) * np.clip(1 - q.v**2.1, 0, 1) ** 0.66
        a = np.minimum(half * (0.82 * (1 - np.clip(q.v / 0.91, 0, 1) ** 2.1) ** 0.70 - np.abs(s)), high * (0.91 - q.v))
        b = high * (q.v - low + 0.07 * (1 - s**2))
        soft = 0.0035
        return np.where(np.cos(q.u * TAU) > 0, -soft * np.logaddexp(-a / soft, -b / soft), -0.01)

    def shade(q):
        d = hollow(q)
        k = 0.98 + 0.06 * q.v - 0.20 * st(foot + 0.16, foot, q.v) - 0.12 * bell(d + 0.0040, 0.0012)
        inside = 1.01 - 0.16 * st(0.55, foot, q.v) - 0.17 * np.exp(-np.maximum(d, 0) / 0.0035)
        return np.where(d > 0, inside, k)

    # from afar: one coloured face in front, two of cloth behind
    foot_ = lambda x, d: at + side * (half * x)[..., None] + front * (deep * d)[..., None] + up * 0.1 * high
    tip = at + up * high
    k = lambda v: np.asarray(v, float)[..., None]
    face = Sheet(lambda u, v: foot_(2 * np.asarray(u, float) - 1, 0.35 + 0 * u) * (1 - k(v)) + tip * k(v), None, (1, 1), inner, 0.97, name="far " + name, bones=CHEST, fine=0.1)
    back = Sheet(lambda u, v: foot_(1 - 2 * np.asarray(u, float), 0.30 - 1.5 * np.sin(np.asarray(u, float) * math.pi)) * (1 - k(v)) + tip * k(v), None, (2, 1), col, 0.97, name="far " + name, bones=CHEST, fine=0.1)
    face.out = 1 if (face.normal(np.array([0.5]), np.array([0.3]), raw=True)[0] @ front) * face.out > 0 else -1
    back.out = 1 if (back.normal(np.array([0.3]), np.array([0.3]), raw=True)[0] @ front) * back.out < 0 else -1
    s = Sheet(f, (10, 5), None, lambda q: np.where(hollow(q) > 0, inner, np.where(hollow(q) > -0.0032, line, col)), shade, name=name, steps=[0, 0.34, 0.62, 0.84, 0.95, 1], bones=CHEST, fine=1.15)
    for e in (s, face, back):
        e.pair = True
    return [s, face, back]


def pompon(at, size, col=2, far=False, name="pompon"):
    """a small ball of wool at the end of a cord, and its twin: round, with short bent strokes"""
    at = np.asarray(at, float)
    rnd = np.random.default_rng(5)
    marks = [(rnd.uniform(0, 1), rnd.uniform(0.14, 0.90), rnd.uniform(-0.6, 0.6)) for _ in range(26)]

    def f(u, v):
        # a corner of the net stands at each side, so that the outline is round from the front
        a, b = (np.asarray(u, float) + 1 / 12) * TAU, (np.asarray(v, float) - 0.5) * math.pi
        r = size * (1 + 0.012 * np.sin(2 * a + 3 * b))
        return at + np.stack([np.cos(b) * np.sin(a), np.sin(b), -np.cos(b) * np.cos(a)], -1) * r[..., None]

    def shade(q):
        k = 0.86 + 0.18 * st(0.10, 0.72, q.v)
        for u, v, lean in marks:
            x, y = (np.mod(q.u - u + 0.5, 1) - 0.5) * TAU * size * np.sin(math.pi * q.v), (q.v - v) * math.pi * size
            k = k - 0.11 * bell(x - lean * y - 40 * y * y, 0.0010) * st(0.0055, 0.0015, np.abs(y))
        return k

    def bend(n, q):
        # the light of a soft ball: half that of the round form, half that of the breast it hangs on
        return 0.5 * unit(np.stack([q.x, q.y, q.z], -1) - at) + 0.5 * np.array([0, 0.35, -0.94])

    s = Sheet(f, (6, 5), (4, 2) if far else None, col, shade, out=0, name=name, bones=CHEST, bend=bend, fine=1.25)
    s.pair = True
    return s


def spot(top, x, y, wide, high, col=1, off=0.005, name="spot"):
    """a sign as it is seen from far away: four corners more would be lost there, so it is a flat diamond with cut ends (only in the far shape)"""
    a = np.radians([30, 90, 150, 210, 270, 330, 390])

    def f(u, v):
        t = np.asarray(u, float) * 6
        c = np.stack([np.interp(t, np.arange(7), np.cos(a)), np.interp(t, np.arange(7), np.sin(a))], -1) * np.asarray(1 - np.asarray(v, float))[..., None]
        p, n = top.place(x + c[..., 0] * wide * 0.56, y + c[..., 1] * high * 0.5)
        return p + n * off

    return Sheet(f, None, (6, 1), col, 1.0, out=-1, name=name, bones=lambda q: trunk(q, top.ys.min()), fine=0.12)


def strip(top, x, ys, wide, col=1, off=0.004, name="strip"):
    """a thin line on the front as it is seen from far away (only in the far shape): through these places x, y. The cloth under it must not have a corner on the painted line, or its colour runs out over a hand's breadth: far=(… 14.25 …) for the middle"""
    x, ys = np.broadcast_to(np.asarray(x, float), np.shape(ys)), np.asarray(ys, float)

    def f(u, v):
        k = np.asarray(v, float) * (len(ys) - 1)
        p, n = top.place(np.interp(k, np.arange(len(ys)), x) + (np.asarray(u, float) - 0.5) * wide, np.interp(k, np.arange(len(ys)), ys))
        return p + n * off

    return Sheet(f, None, (1, len(ys) - 1), col, 1.0, out=-1, name=name, bones=lambda q: trunk(q, top.ys.min()), fine=0.12)


# the columns of the far shape of a trunk with a line down its middle
FAR_I = [0, 2.5, 5, 7, 9, 11.5, 14.25, 16.5, 19, 21, 23, 25.5, 28]


def lined(cloth=0, lining=2, rim=2.32, trim=None):
    """the colours of a hood that lies on the back: its lining and the edge of the opening (rim: place on the hood where the cloth of the outside begins, 2 = the edge itself)"""
    return lambda q: np.where(q.j < rim, np.where((q.j > 1.86) & (trim is not None), trim if trim is not None else lining, lining), cloth)


# ---- jackets: a border between two cloths that runs over trunk and sleeves, zips ----
def height(front, back, z0=-0.02, z1=0.05):
    """a border that is told by its height above the floor in the rest pose, so it runs on from the trunk over the armhole to the sleeve without a step. front, back: places (metres from the middle, height). -> rule P -> metres above the border"""
    F, B = [curve(k)(np.linspace(0, 1, 160)) for k in (front, back)]

    def above(P):
        x, y, z = np.abs(P[..., 0]), P[..., 1], P[..., 2]
        k = st(z0, z1, z)
        at = lambda c, x: np.interp(x, c[:, 0], c[:, 1])
        mid = lambda x: at(F, x) * (1 - k) + at(B, x) * k
        e = 0.004
        return (y - mid(x)) / np.hypot(1, (mid(x + e) - mid(np.maximum(x - e, 0))) / (e + np.minimum(x, e)))

    return above


def zipper(d, y, half=0.0042, teeth=0.0056):
    """the shade of a closed zip; d = metres from its middle, y = metres along it: two tapes with a seam beside them, the teeth between"""
    a = np.abs(d)
    k = seam(a - half - 0.0004, 0.24, 0.0011, 0.05, 0.005) * (a > half - 0.002)
    k = k - 0.34 * bell(d, 0.0008) * (a < half)
    return k - 0.16 * bell(np.mod(y + np.where(d > 0, teeth / 2, 0), teeth) - teeth / 2, teeth * 0.20) * (a < 0.0024)


def pull(top, x, y, long=0.022, wide=0.0095, col=2, hem=None):
    """the tab of a zip, round below"""
    s = plate(top, lambda u: (x + (np.asarray(u, float) - 0.5) * wide, y + 0 * np.asarray(u, float)), lambda u: long - wide * 0.42 * np.abs(2 * np.asarray(u, float) - 1) ** 2.2, wide, long, thick=0.0050, col=col, near=(4, 3), name="pull", hem=hem, fine=1.3)
    s.far = None
    return s


# ---- a jacket that stands open ----
class Front:
    def __init__(s, top, wide, lift=0.0025):
        """cuts the trunk open in front: columns 13 and 15 become the two edges (13 at the left hand), the columns from there to the armhole move closer together, between the edges there is no cloth. wide(y) = half of the opening at this height. s.edge = the edge at the right hand from the hem to the neck, s.away = from the edge along the cloth, s.out = off the cloth"""
        p, i, J = Patch(top.G, loop=True), np.linspace(14, 18.6, 460), np.arange(top.rows)
        S, G = p.on(i, J), top.G.copy()
        for j in J:
            d = S[:, j, 0] - wide(S[:, j, 1])
            k = max(1, int(np.argmax(d >= 0)))
            at = np.interp(0, [d[k - 1], d[k]], [i[k - 1], i[k]])
            q = p.on(at + np.arange(4) * (19 - at) / 4, [j])[:, 0]
            G[15:19, j], G[10:14, j] = q, q[::-1] * [-1, 1, 1]
        s.away = unit(G[16] - G[15])
        s.out = unit(np.cross(s.away, np.gradient(G[15], axis=0)))
        s.out *= np.where(s.out[:, 2:] > 0, -1, 1)
        G[15] += s.out * lift
        G[13] = G[15] * [-1, 1, 1]
        top.G, top.front, s.edge, s.top = G, None, G[15].copy(), top
        top.hole = top.hole + [(13, 15, -1, 99)]
        n = top.n
        top.off = near_line(G * np.where(G[..., :1] < 0, [-1, 1, 1], [1, 1, 1]), top.edge, 200)
        for i in (19, 5):
            top.off[[i, i + 4], n : n + 7] = 0
            top.off[i : i + 5, [n, n + 6]] = 0

    def tape(s, below=None, above=None, col=2, cloth=0, wide=0.0046, rows=(0, 1), hem=0.69, first=1, name="tape"):
        """the edge with a half of the zip, the same on both sides: a light line that lies round the edge, teeth behind it, the turned cloth inside. below, above: more places of the edge (of the band, of the collar) as (place, away, out). rows: which of all these places get a row of corners: all where the cloth bends, or it comes through"""
        E, A, N = [np.asarray(k)[first:] for k in (s.edge, s.away, s.out)]
        for more, front in ((below, True), (above, False)):
            if more is not None:
                E, A, N = [np.concatenate([m, k] if front else [k, m]) for k, m in zip((E, A, N), [np.asarray(m, float) for m in more])]
        c = np.concatenate([E, 0.1 * A, 0.1 * N, np.where(np.arange(len(E)) < len(E) - (0 if above is None else len(above[0])), 0.0, 1.0)[:, None]], 1)
        c = np.stack([np.interp(rows, np.arange(len(c)), k) for k in c.T], 1)
        rows = len(c)
        e, a, n, k = c[:, :3], unit(c[:, 3:6]), unit(c[:, 6:9]), c[:, 9:]
        # across the edge and off the cloth; on the collar it lies round both of its layers
        across = np.array([wide + 0.0010, wide, 0.0008, -0.0022, -0.0010, 0.0100]) * (1 - k) + np.array([wide + 0.0010, wide, 0.0006, -0.0024, -0.0018, 0.0050]) * k
        off = np.array([0.0004, 0.0022, 0.0030, 0.0004, -0.0030, -0.0120]) * (1 - k) + np.array([0.0004, 0.0022, 0.0030, 0.0002, -0.0066, -0.0078]) * k
        G = e[:, None] + a[:, None] * across[..., None] + n[:, None] * off[..., None]
        if above is not None:
            # closed at the top of the collar
            G = np.concatenate([G, np.broadcast_to(G[-1:, [2, 4]].mean(1, keepdims=True) + a[-1] * 0.0022 + [0, 0.0024, 0], G[-1:].shape)])
            rows += 1

        def bones(q):
            # with the cloth of the trunk, on the band below it like the band
            a, b, up = sewn(s.top, hem)(q), trunk(q, hem), q.y > s.edge[1, 1] + 0.001
            return {k: np.where(up, a.get(k, 0), b.get(k, 0)) for k in {**a, **b}}

        def shade(q):
            k = 1.04 - 0.30 * st(1.10, 0.75, q.j) - 0.10 * st(2.6, 3.0, q.j)
            along_ = q.u * q.wide
            return np.where(q.j > 3.05, 0.80 - 0.30 * st(4.0, 4.9, q.j) - 0.26 * bell(np.mod(along_, 0.0056) - 0.0028, 0.0011) * (q.j < 3.9), k)

        s_ = Patch(G, col=lambda q: np.where((q.j > 0.95) & (q.j < 3.9), col, cloth), shade=shade, bones=bones, far=(np.linspace(0, rows - 1, 4), [1, 3]), pair=True, weld=False, fine=1.2, name=name)
        m = rows // 2
        s_.out = 1 if (np.cross(G[m + 1, 1] - G[m, 1], G[m, 2] - G[m, 1]) @ n[m]) > 0 else -1
        return s_


def between(top, wide, rows=slice(None), n=7):
    """the middle of the front of a trunk (a shirt under an open jacket) as a net of n columns, wide(y) to each side"""
    G = top.G[8:21, rows]
    out = np.zeros((n, G.shape[1], 3))
    for j in range(G.shape[1]):
        k = np.argsort(G[:, j, 0])
        w = min(wide(G[6, j, 1]), G[9, j, 0])
        x = np.linspace(-w, w, n)
        out[:, j] = np.stack([x, np.interp(x, G[k, j, 0], G[k, j, 1]), np.interp(x, G[k, j, 0], G[k, j, 2])], 1)
    return out


def open_collar(begin, low, high, rim=0, col=0, ribs_=0.0, inside=0.030, near=20, far=7, middle=0.0284, name="collar"):
    """a small collar that stands open: from begin degrees beside the front round the back to the other side. low, high: (front end, side, behind) as (metres from the middle of the neck, height). ribs_: how deep the painted ribs of a knitted collar are. -> the collar and its front end at the right hand (place, away, out) for the tape"""
    n = 33
    a = np.linspace(begin, 360 - begin, n)
    w = (np.minimum(a, 360 - a) - begin) / (180 - begin)
    m = (90 - begin) / (180 - begin)
    get = lambda three, k: three[0][k] * (w - m) * (w - 1) / m + three[1][k] * w * (w - 1) / (m * (m - 1)) + three[2][k] * w * (w - m) / (1 - m)
    r0, y0, r1, y1 = get(low, 0), get(low, 1), get(high, 0), get(high, 1)
    end = np.minimum(np.arange(n), n - 1 - np.arange(n)) / (n - 1) * np.radians(360 - 2 * begin) * 0.06
    y1 = y1 - 0.007 * (1 - st(0, 0.016, end)) ** 1.5
    R = np.stack([r0 - 0.003, r0, r0 * 0.5 + r1 * 0.5 + 0.0012, r1, r1 - 0.0024, r1 - 0.0050, r0 * 0.5 + r1 * 0.5 - 0.0042, r0 - 0.0060], 1)
    Y = np.stack([y0 - 0.008, y0, y0 * 0.5 + y1 * 0.5, y1, y1 + 0.0022, y1, y0 * 0.5 + y1 * 0.5, y0 - (inside - 0.030)], 1)
    x = np.radians(a)[:, None]
    G = np.stack([R * np.sin(-x), Y, middle - R * np.cos(x)], -1)

    def shade(q):
        k = 1.0 - 0.24 * np.exp(-np.maximum(q.y - np.interp(q.i, np.arange(n), y0), 0) / 0.0045) * (q.j < 3) + 0.05 * bell(q.j - 3.4, 0.5)
        k = k - st(4.6, 5.6, q.j) * 0.16 - 0.16 * st(5.6, 7.0, q.j)
        return k + ribs(q.r, 0.0086) * ribs_ * np.where(q.j < 4, st(0.9, 1.6, q.j), 0.8)

    p = Patch(G, col=col, shade=shade, bones=CHEST, near=(np.linspace(0, n - 1, near + 1), np.arange(8)), far=(np.linspace(0, n - 1, far + 1), [0, 3, 6.5]), weld=False, fine=1.2, name=name, out=1)
    e = G[-1, [1, 2, 3]] * [1, 1, 1]
    away = unit(G[-3, [1, 2, 3]] - e)
    out = unit((e - [0, 0, middle]) * [1, 0, 1])
    return p, (e, away, out)


# ---- a soft star, sewn on ----
def sewn(top, hem):
    """bones for something small that is sewn on the trunk: exactly those of the cloth under it. (trunk(q, …) alone gives each point its own share of the arm, the cloth between two corners goes in a straight line: near the arm the thing would sink in)"""
    def bones(q):
        g = type("net", (), {})()
        g.P = top.G
        g.x, g.y, g.z = top.G[..., 0], top.G[..., 1], top.G[..., 2]
        top.place(0.0, 0.9)
        w, D = trunk(g, hem, arms=top.low), top.front.reshape(-1, 3)
        P = np.asarray(q.P).reshape(-1, 3)
        k = np.array([np.argmin(((D - p) ** 2).sum(1)) for p in P])
        i, j = top.gi[k // len(top.gj)], top.gj[k % len(top.gj)]
        a, b = np.minimum(i.astype(int), top.G.shape[0] - 2), np.minimum(j.astype(int), top.rows - 2)
        f, h = i - a, j - b
        out = {}
        for name, m in w.items():
            m = np.broadcast_to(m, g.x.shape)
            out[name] = ((m[a, b] * (1 - f) + m[a + 1, b] * f) * (1 - h) + (m[a, b + 1] * (1 - f) + m[a + 1, b + 1] * f) * h).reshape(q.x.shape)
        return out

    return bones


def star_edge(ro, ri, up=90, cut=0.24, tip=0.45, soft=True):
    """the outline of a star with round points: four corners a point (three without soft)"""
    a = np.radians(up + np.arange(10) * 36)
    p = np.where(np.arange(10) % 2, ri, ro)[:, None] * np.stack([np.cos(a), np.sin(a)], 1)
    out = []
    for i in range(0, 10, 2):
        l, r = p[i] + (p[i - 1] - p[i]) * cut, p[i] + (p[i + 1] - p[i]) * cut
        out += [l, (l + r) / 2 * (1 - tip) + p[i] * tip, r, p[i + 1]] if soft else [l, r, p[i + 1]]
    return np.array(out)


def star(top, x, y, size, tilt=0.0, thick=0.0038, col=1, behind=False, fat=0.56, soft=True, far=True, hem=0.69, ring=False, name="star"):
    """a cushion in the form of a star on the breast (behind: on the back) at x, y; tilt in degrees; from afar ten flat corners. ring: one more ring of corners inside, for a place where the cloth bends much (the back)"""
    line_ = star_edge(size, size * fat, 90 + tilt, soft=soft)
    n = len(line_)
    lay = lambda a, b, z: (lambda p, m: p + m * np.asarray(z)[..., None])(*top.place(x + np.asarray(a), y + np.asarray(b), behind))
    bones = sewn(top, hem)
    # its face takes the light like the cloth, only its edge is round
    bend = lambda m, q: (lambda k: m * (1 - k) + top.place(q.x, q.y, behind)[1] * k)(st(0.30, 0.60, q.v)[..., None])
    big = size > 0.02
    v = ([0, 0.3, 0.45, 0.72, 1] if ring else [0, 0.3, 0.45, 1]) if big else [0, 0.45, 1]

    def f(u, w):
        t = np.mod(np.asarray(u, float), 1.0) * n
        i = np.minimum(t.astype(int), n - 1)
        o = np.vstack([line_, line_[:1]])
        p = o[i] * (1 - (t - i))[..., None] + o[i + 1] * (t - i)[..., None]
        w = np.asarray(w, float)
        r = np.interp(w, [0, 0.3, 0.45, 1], [1, 1, 0.86 if big else 0.97, 0])
        return lay(p[..., 0] * r, p[..., 1] * r, np.interp(w, [0, 0.3, 0.45, 1], [-0.7, 0.85 if ring else 0.35, 1.05 if ring else 0.9, 1.0]) * thick)

    def shade(q):
        # round like a cushion: darker at the sewn edge, a little light on the upper half of each point
        k = 0.82 + 0.20 * st(0.12, 0.55, q.v)
        if big:
            r = np.interp(q.v, [0.45, 1], [0.86, 0])
            k = k - 0.13 * bell(r - 0.80, 0.022) - 0.05 * np.cos(q.u * 5 * TAU + np.pi) * st(0.45, 0.6, q.v) * st(1.0, 0.8, q.v)
        return k

    s = [Sheet(f, (n, len(v) - 1), None, col, shade, out=1 if behind else -1, name=name, steps=v, bones=bones, bend=bend, fine=1.1)]
    if far:
        a = np.radians(90 + tilt + np.arange(11) * 36)
        o = np.where(np.arange(11) % 2, size * 0.60, size * 1.04)[:, None] * np.stack([np.cos(a), np.sin(a)], 1)
        s.append(Sheet(lambda u, w: lay(*[np.interp(np.asarray(u, float) * 10, np.arange(11), k) * (1 - np.asarray(w, float)) for k in o.T], np.full(np.broadcast(u, w).shape, 0.005)), None, (10, 1), col, 1.0, out=1 if behind else -1, name=name + " far", bones=bones, fine=0.12))
    return s


def round_star(x, y, size, tilt=0.0, fat=0.56):
    """metres from the outline of the star outwards, for the shade under it"""
    o = star_edge(size, size * fat, 90 + tilt)
    o = np.vstack([o, o[:1]])
    d, inside_ = np.full(np.shape(x), 9.0), np.zeros(np.shape(x), bool)
    for a, b in zip(o[:-1], o[1:]):
        e = b - a
        t = np.clip(((x - a[0]) * e[0] + (y - a[1]) * e[1]) / (e @ e), 0, 1)
        d = np.minimum(d, np.hypot(x - a[0] - t * e[0], y - a[1] - t * e[1]))
        inside_ ^= ((a[1] > y) != (b[1] > y)) & (x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1] + 1e-12) + a[0])
    return np.where(inside_, -d, d)


# ---- a sleeve of two cloths ----
def dropped(top, drop, first=5, cap=2):
    """cuts a sleeve along a seam that runs round it below the shoulder: two pieces that share the corners on this seam, so the colours change exactly there, near and far, however the arm stands. drop(a) = place of the seam among the rows of the sleeve (0 = the armhole itself; a = degrees round the arm, 0 outside). first: from this row on (more than drop ever says) the rows lie as before; cap: rows above the seam. -> two makers (shade, **k) -> Patch and the line of the seam"""
    p, a = Patch(top.S, loop=True), top.a[:, 0]
    d, m = np.broadcast_to(drop(a), a.shape), top.S.shape[1] - 1
    line = lambda k, js: np.stack([np.interp(j, np.arange(m + 1), k) for j in js])

    def cut(js):
        # js[i] = the places of the rows in column i
        G = np.stack([p.on([i], js[i])[0] for i in range(21)])
        G[-1] = G[0]
        return G, {"a": np.broadcast_to(a[:, None], js.shape).copy(), "off": np.stack([np.interp(js[i], np.arange(m + 1), top.far_off[i]) for i in range(21)])}

    up = np.stack([np.linspace(0, x, cap + 1) for x in d])
    low = np.stack([np.concatenate([[x], x + (first - x) * np.arange(1, first) / first, np.arange(first, m + 1)]) for x in d])
    A, B = cut(up), cut(low)
    B[0][:, 0] = A[0][:, -1]
    make = lambda g: lambda shade=1.0, **k: Patch(g[0], bones=sleeve, loop=True, pair=True, more=g[1], shade=top.painted(shade, 5), **k)
    return make(A), make(B), A[0][:, -1]
