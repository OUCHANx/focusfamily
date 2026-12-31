"""Short hair of the people four heads tall: words on top of common/locks.py.
   beside()  a way moved sideways over the shell, longer or shorter: the locks of one group run beside each other · rim() the way of a lock that is known by the edge beside the face
   bundle()  one large lock that ends in two or three tips of unequal length: a few locks that share their root and part on the way down. round=0.004: tips like fingertips (radius in metres)
   crown()   a place round the whorl, where all locks begin · fall() a way from there (or from a height) straight down to a tip
   dome()    the closed hair below everything: panels from the whorl to the edge · part() the same from a parting: one groove, both halves share its points and its shade
   behind()  the lock behind an ear: it covers the scalp that the app paints there, down from the ear's upper edge
   sweep()   a way for bundle() that lies on the head first and then leaves it: hair that stands up without a root to be seen
   tuft()    a lock that stands away from the head and is seen from all sides: round all the way, with a soft point
   Lopsided  a shell whose right half lies closer to the head
   mantle()  build(..., far=dict(mantle=dict(...))): the shape for far away with its corners at the tips and gaps of the near locks
   say()     words for the app in the index line of a finished part"""
import json, math, os

import numpy as np

import locks
from locks import Vector, comb, lock, soft, spline, unit


def places(sh, way, n=241):
    """a way of (a, y, out) -> its places on the shell in even steps, metres above the shell, length"""
    rows = np.array([[*sh.at(*p[:3]), p[2] if len(p) > 2 else 0.0] for p in way])
    P = spline(rows, 400)
    P[:, :3] = sh.put(P[:, :3], P[:, 3])
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P[:, :3], axis=0), axis=1))])
    t = np.linspace(0, s[-1], n)
    return np.stack([np.interp(t, s, P[:, k]) for k in range(4)], 1), s[-1]


def angles(sh, p):
    """places -> their degrees round the shell"""
    x, y, z = p.T
    x = np.where(x > 0, x * getattr(sh, "press", 1.0), x)
    k = np.sqrt(np.maximum(1e-4, 1 - np.clip((y - sh.c[1]) / sh.r[1], 0, 1) ** 2))
    rx, zf, zb = sh.wall(np.minimum(y, sh.c[1]))
    rz = np.where(z < sh.c[2], sh.c[2] - zf, zb - sh.c[2])
    return np.degrees(np.arctan2(x / (rx * k), (sh.c[2] - z) / (rz * k)))


def beside(sh, way, side, longer=0.0, out=0.0, n=8):
    """the same way, moved by `side` metres to the +a side (a number, or (root, end)), its tip `longer` metres further or, below 0, earlier; out: metres higher above the shell"""
    P, long = places(sh, way)
    step = long / (len(P) - 1)
    m = int(round(longer / step))
    if m < 0:
        P = P[:m]
    elif m:
        # further in the direction and with the bend of its end
        d = [P[-1] - P[-9], P[-9] - P[-17]]
        turn = (d[0] - d[1]) / 8 * 0.5
        more, v = [P[-1]], d[0] / 8
        for _ in range(m):
            v = v + turn / 8
            more.append(more[-1] + v)
        P = np.concatenate([P, np.array(more[1:])])
        P[:, :3] = sh.put(P[:, :3], P[:, 3])
    B = np.cross(unit(np.gradient(P[:, :3], axis=0)), unit(sh.grad(P[:, :3])))
    t = np.linspace(0, 1, len(P))
    a, b = side if isinstance(side, tuple) else (side * 0.35, side)
    k = np.clip(t / 0.7, 0, 1)
    Q = P[:, :3] + B * (a + (b - a) * k * k * (3 - 2 * k))[:, None]
    o = P[:, 3] + out
    i = np.round(np.linspace(0, 1, n) * (len(P) - 1)).astype(int)
    Q = sh.put(Q[i], np.zeros(n))  # (a, y) is counted on the shell itself, not `out` above it: near the top of the head that is another place
    return [(float(a), float(q[1]), float(w)) for a, q, w in zip(angles(sh, Q), Q, o[i])]


def bundle(sh, way, wide, ends=((0, 1, 0),), step=0.003, spread=0.35, **words):
    """a large lock with several tips. ends, from the lowest to the uppermost: (across, share, longer[, own words]): across -1..1 = where it lies in the width of the bundle, share = its width as a share of `wide`,
    longer = metres by which it ends after (+) or before (-) the end of `way`; each lies `step` metres above the one before it
    spread: how far apart they are at the root already (1 = as below) · words: as for lock(), round=radius of the tips, swept=1: it grows out of a parting"""
    L = []
    for k, (across, share, longer, *own) in enumerate(ends):
        o = {**words, **(own[0] if own else {})}
        w = wide * share
        o.setdefault("cols", 3 if w < 0.036 else 4 if w < 0.062 else 5 if w < 0.095 else 6)
        o.setdefault("strands", max(1, round(w / 0.024)))
        r, g = o.pop("round", 0), o.pop("swept", 0)
        side = across * wide * (1 - share) / 2
        l = lock(beside(sh, way, (side * spread, side), longer, k * step), w, **o)
        L.append({**l, "form": Round, "round": r} if r else {**l, "form": Swept} if g else l)
    return L


def crown(sh, at, a, r, out=0.0):
    """a place r metres from the whorl `at` (x, z) in the direction a (0 = to the face, 90 = her right, 180 = behind)"""
    a = math.radians(a)
    return sh.top(at[0] + math.sin(a) * r, at[1] - math.cos(a) * r, out)


def fall(sh, at, a, y, start=0.035, sway=0.0, out=(-0.008, 0.002, 0.006, 0.010), bow=0.0, early=0):
    """a way from the whorl `at` (start = metres from it) or from a height (start above 1) down to (a, y): sway = degrees by which it comes from the side at the root, bow = degrees by which its middle swings out; out at the root, a third, two thirds, the tip; early = metres from the whorl at which the lock has come out already (roots at different places, else they stand in a ring)"""
    first = crown(sh, at, a - sway, start, out[0]) if start < 1 else (a - sway, start, out[0])
    y0 = min(first[1], 1.485)
    q = lambda t, o: (a - sway * (1 - t) ** 1.5 + bow * math.sin(math.pi * t), y0 + (y - y0) * t, o)
    if early:
        return [first, crown(sh, at, a - sway, early, out[1] - 0.002), q(0.08, out[1]), q(0.36, (out[1] + out[2]) / 2), q(0.70, out[2]), (a, y, out[3])]
    return [first, *([q(0.12, (out[0] + out[1]) / 2)] if first[1] > y0 + 0.012 else []), q(0.36, out[1]), q(0.70, out[2]), (a, y, out[3])]


def dome(sh, at, ends, free=0.8, r=0.012, out=(-0.006, 0.0, -0.004, -0.002), sway=0.0, **words):
    """the closed calm hair below everything. ends: (a, y[, out]) of the edge at every way, all round; between two ways lies one panel that ends in a point (free = share of its length up to which it is closed, one number or one for each panel)"""
    ways = []
    for a, y, *low in ends:
        b, o = a - sway, low[0] if low else out[3]
        ways.append([crown(sh, at, b, r, out[0]), crown(sh, at, b, 0.045, out[1]), (a - sway * 0.6, 1.478, out[1]), (a - sway * 0.2, (1.478 + y) / 2, (out[1] + o) / 2 if low else out[2]), (a, y, o)])
    return comb(ways, closed=True, free=free, **words)


class Round(locks.Blade):
    """a lock whose tip is as round as a fingertip (radius `round`)"""

    def __init__(s, l, sh):
        super().__init__(l, sh)
        r = s.r = min(l["round"], s.long * 0.2)
        d = (1 - s.t) * s.long
        s.w = np.maximum(s.w, np.where(d < r, np.sqrt(np.maximum(0, r * r - (r - d) ** 2)), np.minimum(r, s.w.max())) * soft(0, 0.3, s.t))

    def rows(s, n):
        e = s.r / s.long
        return np.concatenate([np.interp(np.linspace(0, 1, n - 1), np.linspace(0, 1, n), super().rows(n - 1)) * (1 - 1.15 * e), [1 - 0.30 * e, 1.0]])


class Parted(locks.Panel):
    """a panel that begins in a parting: closer corners at the groove, calm paint on the crown, and at the groove itself the same shade on both sides"""

    def rows(s, n):
        return np.concatenate([[0, 0.045], np.linspace(0.125, s.ROWS[0], n - 5), s.ROWS[1:]])

    def touch(s, a, U, V):
        a = 1 - (1 - a) * (0.35 + 0.65 * soft(0.12, 0.45, V))
        k = soft(0.0, 0.055, V)
        return a * k + s.l.get("deep", 0.70) * (1 - k)


class Swept(locks.Blade):
    """a lock that grows out of a parting: its root has the shade of the groove, on the crown its paint is calm"""

    touch = Parted.touch


def rim(sh, way, wide):
    """the way of a lock that is known by its edge: way = the edge beside the face, wide = how far the lock reaches from it to the back (below 0: on her left)"""
    return beside(sh, way, (wide / 2, wide / 2), n=9)


def part(ways, deep=0.70, **words):
    """hair combed from a parting to both sides. ways: from the front edge on her right round behind to the front edge on her left; the first point of each lies in the groove"""
    return [{**l, "form": Parted, "deep": deep} for l in comb(ways, closed=False, **words)]


class Lopsided(locks.Shell):
    """a shell whose right half (+x) is pressed to the head: there it is `press` times narrower"""

    def __init__(s, wall, press=1.2, **words):
        super().__init__(wall, **words)
        s.press = press

    def f(s, p):
        q = p.copy()
        q[..., 0] = np.where(q[..., 0] > 0, q[..., 0] * s.press, q[..., 0])
        return super().f(q)

    def at(s, a, y, out=0.0):
        k = math.sqrt(max(0.0, 1 - ((y - s.c[1]) / s.r[1]) ** 2)) if y > s.c[1] else 1.0
        rx, zf, zb = s.wall(min(y, s.c[1]))
        w = math.radians(a)
        rz = s.c[2] - zf if math.cos(w) > 0 else zb - s.c[2]
        x = math.sin(w) * rx * k
        return s.put(np.array([[x / s.press if x > 0 else x, y, s.c[2] - math.cos(w) * rz * k]]), np.array([out]))[0]

    def top(s, x, z, out=0.0):
        return super().top(x * s.press if x > 0 else x, z, out)


def behind(sh, s, tip=1.195, wide=0.046, hook=0.006, deep=0.0, **words):
    """the lock behind the ear of side s (1 = her right): its front edge follows the ear. tip: height of its end · deep: metres deeper than usual"""
    skull = [(1.372, 0.128), (1.330, 0.121), (1.290, 0.113), (1.250, 0.094), (1.215, 0.070), (tip, 0.060)]
    way = []
    for (y, r), a in zip(skull, (100, 100, 101, 107, 112, 116)):
        q = np.array([[math.sin(math.radians(a)) * (r + 0.007 - deep) * s, y, sh.c[2] - math.cos(math.radians(a)) * (r + 0.007 - deep)]])
        way.append((a * s, y, float(sh.out(q)[0])))
    return lock(way, wide, **{**dict(root=0.95, at=0.36, tip=1.7, bulge=(0.003, 0.004, 0.004), rows=7, cols=3, strands=2, calm=0.55, dark=0.08, hook=hook * s), **words})


class Tuft(locks.Blade):
    """a lock with a closed cross-section: x = 0 is its back (outside), x = -1 and 1 meet below it, a half on each side are its rims"""

    def __init__(s, l, sh):
        super().__init__(l, sh)
        s.half, k = s.w, s.w / s.w.max()
        s.thick = l["thick"] / 2 * k**0.85
        s.w = s.half * 1.7  # its strip in the picture goes round it
        w = math.radians(l.get("spin", 0))  # turned round its own way
        s.B, s.N = s.B * math.cos(w) + s.N * math.sin(w), s.N * math.cos(w) - s.B * math.sin(w)

    def place(s, t, x):
        g = lambda v: np.stack([np.interp(t, s.t, v[:, k]) for k in range(3)], -1)[:, None]
        v = lambda a: np.interp(t, s.t, a)[:, None]
        c = np.cos(np.pi * x)
        up = np.where(c > 0, 1.2, 0.8) * np.sign(c) * np.abs(c) ** 1.2
        return g(s.P) + g(s.B) * (np.sin(np.pi * x)[None] * v(s.half))[..., None] + g(s.N) * (up[None] * v(s.thick))[..., None]


def tuft(sh, at, to, long, wide, thick=0.6, rise=(30, 65), sink=0.012, far=2, bend=1.0, spin=0, belly=0.02, **words):
    """at = its root: (x, z) on the crown, or (degrees, height) when the first number is above 1 or below -1 · to = (x, y, z): where the hair flows · long: metres · thick: share of `wide`, or metres below 0.1
    rise: degrees between the lock and the straight way out of the head, at the root and at the tip (0 = stands on end, 90 = lies flat) · bend: above 1 it bends late, near its tip · spin: degrees by which it is turned round its own way
    sink: how deep the root sits · belly: share of its length up to which it stays wide · far: rings of its simple shape for far away, False = none"""
    a, y = at if abs(at[0]) > 1 else sh.top(at[0], at[1])[:2]
    p = sh.at(a, y, -sink)
    g = unit(sh.grad(p[None])[0])
    f = np.array(to, float)
    f = unit(f - g * (f @ g))
    n, way = 7, [p]
    for i in range(n - 1):
        k = math.radians(rise[0] + (rise[1] - rise[0]) * ((i + 0.5) / (n - 1)) ** bend)
        way.append(way[-1] + (g * math.cos(k) + f * math.sin(k)) * long / (n - 1))
    o = {**dict(root=1.0, at=belly, tip=1.2, rows=8, cols=6, strands=2, calm=0.25, bulge=0.004, paint=0.8), **words}
    return {**lock([("free", *map(float, q)) for q in way], wide, far=far, **o), "thick": thick if thick < 0.1 else wide * thick, "spin": spin}


def sweep(sh, at, to, long, lift=0.035, lie=0.30, sink=0.008, bow=0.0, n=8):
    """a way for bundle() that lies on the head first and then leaves it: hair that stands up without a root to be seen. at = its root: (x, z) on the crown, or (degrees, height) · to = (x, y, z): where the hair flows · long: metres along the head
    lift: how high its tip stands above the head · lie: share of its length that lies on the head · sink: how deep the root sits · bow: metres by which its end bends to the side"""
    a, y = at if abs(at[0]) > 1 else sh.top(at[0], at[1])[:2]
    p, d, P, out = sh.at(a, y, 0.0), np.array(to, float), [], []
    for i in range(n):
        g = unit(sh.grad(p[None])[0])
        d = unit(d - g * (d @ g))
        k = i / (n - 1)
        P.append(p + np.cross(d, g) * bow * k * k)
        out.append(-sink * (1 - k / lie) if k < lie else lift * ((k - lie) / (1 - lie)) ** 1.6)
        p = sh.put((p + d * long / (n - 1))[None], np.zeros(1))[0]
    P = np.array(P)
    return [(float(a), float(q[1]), o) for a, q, o in zip(angles(sh, P), P, out)]


# build() of common/locks.py makes a Blade of every lock; a lock with the word `thick` is a Tuft (done here, so that the common file stays as it is)
_Blade, _simple = locks.Blade, locks.simple
locks.Blade = lambda l, sh: (Tuft if "thick" in l else _Blade)(l, sh)


def tops(blades):
    """the upper sides of all locks that lie on the head, hidden ones too -> triangles, which lock. (build() has thrown away the hair that only tufts cover; the shape for far away needs it)"""
    I, own, n = [], [], 0
    for k, b in enumerate(blades):
        t, m = b.rows(b.l["rows"]), b.l["cols"] + 1
        r = len(t) - 1
        q = n + np.arange(r * m).reshape(r, m)
        a, c, d, e = q[:-1, :-1].ravel(), q[:-1, 1:].ravel(), q[1:, :-1].ravel(), q[1:, 1:].ravel()
        if not isinstance(b, Tuft):
            I += [np.stack([a, c, d], 1), np.stack([c, e, d], 1), np.stack([q[-1, :-1], q[-1, 1:], np.full(m - 1, n + r * m)], 1)]
        own += [k] * (sum(map(len, I)) - len(own))
        n += r * m + 1 + 2 * (r - (int(np.searchsorted(t, b.l["free"] - 0.1)) if "to" in b.l else 0)) + 1
    return np.concatenate(I), np.array(own)


def turns(E, least):
    """a closed line of heights -> the places where it turns: every tip and every gap that is at least `least` deep"""
    n, i0 = len(E), int(np.argmin(E))
    F = np.roll(E, -i0)
    at, lo, hi, up = [0], 0, 0, True
    for i in range(1, n):
        if up:
            hi = i if F[i] > F[hi] else hi
            if F[hi] - F[i] > least:
                at.append(hi)
                up, lo = False, i
        else:
            lo = i if F[i] < F[lo] else lo
            if F[i] - F[lo] > least:
                at.append(lo)
                up, hi = True, i
    if up:
        at.append(hi)
    return sorted({(k + i0) % n for k in at})


def largest(P, I):
    """the triangles of the largest piece of a shape (the far ears are pieces of their own)"""
    k = np.unique(np.round(P, 4), axis=0, return_inverse=True)[1].reshape(-1)[I]
    own = np.arange(k.max() + 1)
    while True:
        n = own.copy()
        for c in range(3):
            np.minimum.at(n, k[:, c], own[k].min(1))
        if (n == own).all():
            break
        own = n
    piece = own[k[:, 0]]
    return I[piece == np.bincount(piece).argmax()]


def mantle(name, sh, blades, near, picture, weights, out, columns=26, rings=5, least=0.008, inner=(70, 2), hide=1.352, edge=None, limit=350):
    """the shape for far away of short hair. One mantle whose corners below are the tips and gaps of the near locks; what lies behind the ears stays hidden behind them from the front; the inside of the hair beside the face has the colour of hair; a tuft is a closed body of three sides in the light of the crown
    columns: how many ways from the crown to the edge · least: how deep a gap must be · inner: (as far as this many degrees to both sides of the face, so many rings from below) the inside is drawn · hide: below this height behind the ears it stays narrower than the head · edge: own corners (degrees, height) instead of the measured ones"""
    P0, U0 = near[0], near[2]
    I0, _ = tops(blades)
    lies, top = locks.tree(P0, I0), sh.c[1] + sh.r[1]
    hP, hI = locks.places(os.path.join(out, "far_head.glb"))
    fI = largest(hP, hI)
    face = locks.tree(hP, fI)
    A = np.arange(-180, 180, 1.0)

    def outer(a, y):
        w = math.radians(a)
        d = np.array([math.sin(w), 0, -math.cos(w)])
        h = lies.ray_cast(Vector(np.array([0, y, sh.c[2]]) + d * 0.6), Vector(-d), 0.62)
        if h[0] is None:
            return None
        t = I0[h[2]]
        k = np.linalg.lstsq(np.stack([*P0[t].T, np.ones(3)]), np.array([*h[0], 1.0]), rcond=None)[0]
        u = np.clip((k @ U0[t]) * picture.shape[0], 0, picture.shape[0] - 1).astype(int)
        return np.array(h[0]), picture[u[1], u[0]]

    def end(a):
        if abs(a) > 100:
            return next((y for y in np.arange(1.05, top - 0.03, 0.004) if outer(a, y) is not None), top - 0.05)
        y = top - 0.05
        while y > 1.05 and (outer(a, y) is not None or outer(a, y - 0.012) is not None):
            y -= 0.004
        return y

    if edge is None:
        E = np.array([end(a) for a in A])
        while True:
            keep = turns(E, least)
            if len(keep) <= columns - 2:
                break
            least += 0.001
        while len(keep) < columns:
            L = np.interp(np.arange(360), [*[k - 360 for k in keep[-1:]], *keep, *[k + 360 for k in keep[:1]]], E[[keep[-1], *keep, keep[0]]])
            gap = np.array([min(min(abs(i - k), 360 - abs(i - k)) for k in keep) for i in range(360)])
            keep = sorted({*keep, int(np.argmax(np.abs(E - L) * (gap >= 3) + gap * 0.0010))})
        edge = [(A[k], E[k]) for k in keep]
    print("  far edge", " ".join("%d:%.3f" % e for e in edge))
    P, C, I, V = [[0, top - 0.002, sh.c[2]]], [1.0], [], []
    m = len(edge)
    for a, y1 in edge:
        for r in range(1, rings + 1):
            g = (r / rings) ** 0.92
            e = (math.pi / 2 + max(0, sh.c[1] - y1) / 0.177 if y1 < sh.c[1] else math.acos(np.clip((y1 - sh.c[1]) / sh.r[1], -1, 1))) * g
            y = sh.c[1] + sh.r[1] * math.cos(e) if e < math.pi / 2 else sh.c[1] - (e - math.pi / 2) * 0.177
            got = [outer(a + da, y + dy) for da, dy in ((0, 0), (2, 0), (-2, 0), (0, 0.010), (4, 0.012), (-4, 0.012))]
            here = next((q for q in got if q is not None), None)
            q = sh.at(a, min(y, top - 1e-3), 0.001 if here is None else max(sh.out(np.array(here[0])[None])[0], -0.045) + 0.001)
            if abs(a) > 84 and y < hide:  # behind the ear: no wider than the face is there, seen from the front (a far ear stands off, one looks through between it and the face), but never inside of the head
                wide = max((h[0][0] * np.sign(a) for z in np.arange(-0.06, 0.05, 0.01) if (h := face.ray_cast(Vector((np.sign(a) * 0.3, float(y), float(z))), Vector((-np.sign(a), 0, 0)), 0.3))[0] is not None), default=0.06) - 0.003
                own = face.ray_cast(Vector((np.sign(a) * 0.3, float(y), float(max(q[2], 0.036)))), Vector((-np.sign(a), 0, 0)), 0.3)[0]
                k = soft(125, 100, abs(a)) * soft(hide, hide - 0.02, y)
                x = max(min(abs(q[0]), wide), (abs(own[0]) if own else 0) + 0.004)
                q[0] = np.sign(a) * (abs(q[0]) * (1 - k) + min(abs(q[0]), x) * k)
            P.append(q)
            C.append(np.mean([z[1] for z in got if z is not None]) if here is not None else 0.9)
    f = lambda c, r: 1 + (c % m) * rings + r - 1
    for c in range(m):
        I.append((0, f(c, 1), f(c + 1, 1)))
        for r in range(1, rings):
            q = (f(c, r), f(c, r + 1), f(c + 1, r + 1), f(c + 1, r))
            one = np.linalg.norm(np.subtract(P[q[0]], P[q[2]])) < np.linalg.norm(np.subtract(P[q[1]], P[q[3]]))
            I += [(q[0], q[1], q[2]), (q[0], q[2], q[3])] if one else [(q[0], q[1], q[3]), (q[1], q[2], q[3])]
    P, C, I = np.array(P, float), np.array(C, float), np.array(I)
    if ((P[I].mean(1) - sh.c) * np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]])).sum() < 0:
        I = I[:, [0, 2, 1]]
    # the flat faces between two ways cut a corner: where the head would come through, push them out
    H = np.concatenate([hP[np.unique(fI)], hP[fI].mean(1), hP[fI[:, :2]].mean(1), hP[fI[:, 1:]].mean(1), hP[fI[:, [0, 2]]].mean(1)])
    H = H[(H[:, 1] > 1.24) & (H[:, 1] < 1.50)]
    for _ in range(3):
        push, own = np.zeros(len(P)), locks.tree(P, I)
        for q in H:
            d = np.array([q[0], 0, q[2] - sh.c[2]])
            r = np.linalg.norm(d)
            h = own.ray_cast(Vector((0, float(q[1]), sh.c[2])), Vector((d / max(r, 1e-6)).tolist()), 0.4)
            if r > 0.03 and h[0] is not None and h[3] < r + 0.003:
                push[I[h[2]]] = np.maximum(push[I[h[2]]], r + 0.003 - h[3])
        P += unit((P - [0, 0, sh.c[2]]) * [1, 0, 1] + 1e-9) * np.clip(push, 0, 0.008)[:, None]
    N = unit(sh.grad(P))
    # the inside beside the face
    deg = np.array([0.0] + [abs(a) for a, _ in edge for _ in range(rings)])
    ring = np.array([0] + [r for _ in edge for r in range(1, rings + 1)])
    J = I[(deg[I].max(1) <= inner[0]) & (ring[I].min(1) >= rings - inner[1])]
    u = np.unique(J)
    no = np.full(len(P), -1)
    no[u] = len(P) + np.arange(len(u))
    P, N, C, I = [P, P[u] - N[u] * 0.0025], [N, unit(-N[u] + [0, -0.5, 0])], [C, np.full(len(u), 0.80)], [I, no[J][:, [0, 2, 1]]]
    z = len(P[0]) + len(P[1])
    for b in blades:
        if not isinstance(b, Tuft) or not b.l["far"]:
            continue
        n = 3 if b.l["far"] is True else b.l["far"]
        t = np.linspace(0.10, 1, n + 1)
        q = b.place(np.minimum(t, 0.97), np.array([0.0, 0.64, -0.64]))
        q[-1] = q[-1].mean(0)
        p = np.concatenate([q[:-1].reshape(-1, 3), q[-1][:1]])
        P.append(p)
        N.append(unit(sh.grad(p) + [0, 0.6, 0]))
        C.append(np.concatenate([np.tile([1.02, 0.94, 0.94], n) * np.repeat(np.interp(t[:-1], [0, 0.5], [0.90, 1.0]), 3), [1.0]]))
        j = [v for r in range(n - 1) for k in range(3) for v in ((r * 3 + k, r * 3 + (k + 1) % 3, r * 3 + 3 + k), (r * 3 + (k + 1) % 3, r * 3 + 3 + (k + 1) % 3, r * 3 + 3 + k))] + [((n - 1) * 3 + k, (n - 1) * 3 + (k + 1) % 3, n * 3) for k in range(3)]
        j = np.array(j)
        v = np.cross(p[j[:, 1]] - p[j[:, 0]], p[j[:, 2]] - p[j[:, 0]])
        mid = np.concatenate([np.repeat(q[:-1].mean(1), 3, 0), q[-1][:1]])
        I.append((j if ((p[j] - mid[j]).mean(1) * v).sum() > 0 else j[:, [0, 2, 1]]) + z)
        z += len(p)
    P, N, C, I = (np.concatenate(v) for v in (P, N, C, I))
    I = I[np.linalg.norm(np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]), axis=1) > 2e-7]
    used = np.unique(I)
    no = np.full(len(P), -1)
    no[used] = np.arange(len(used))
    W = np.zeros((len(P), locks.BONES))
    W[:, locks.CHEST] = weights(P)
    W[:, locks.HEAD] = 1 - W[:, locks.CHEST]
    col = np.stack([np.full(len(P), 255), np.zeros(len(P)), np.zeros(len(P)), np.round(np.clip(C, 0.5, 1.2) * 204)], 1)
    locks.write(os.path.join(out, "far_" + name + ".glb"), P[used], N[used], no[I], W[used], C=col[used], name="far_" + name)
    print("  far", len(I), "" if len(I) <= limit else "MORE THAN %d" % limit)
    return len(I)


def _far(name, sh, blades, fine, near, picture, weights, out, *rest, **words):
    if "mantle" in words:
        return mantle(name, sh, blades, near, picture, weights, out, **words["mantle"])
    return _simple(name, sh, blades, fine, near, picture, weights, out, *rest, **words)


locks.simple = _far


def say(out, name, **words):
    """after build(): more words for the app. band=[how wide, how high]: where the band of headphones and a crown sit; without it tools/pack-folk.mjs measures it at the highest tip, which is wrong for tufts that a band presses down"""
    f = os.path.join(out, "index", name + ".json")
    x = json.load(open(f))
    x.update(words)
    json.dump(x, open(f, "w"))
