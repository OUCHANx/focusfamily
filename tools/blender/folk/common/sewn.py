"""Pieces for thin, sewn clothes (sailor blouse, T-shirt, pyjamas, painter's smock), on top of common/cloth.py.
  Skin(top)            the outside of a trunk as one dense sheet: lay(P, h) puts any place onto it, h metres above the cloth. Everything that is sewn on lies on it, also over the shoulder, where top.place() knows no way
  flat_collar(...)     a collar that lies on chest, shoulders and back (square, round or with points). Only the right half is made, the left one is its mirror picture
  under(...)           the shade that such a collar throws on the cloth
  sewn_cuff(...)       a smooth cuff with lines
  edge_of_neck(...)    the turned edge of a neckline
  rib_neck(...)        a knitted band round the neck that lies on the slope of chest and shoulders
  pocket(...)          a pocket that is sewn on and stands off a little above; near(q, piece.line) = its shade on the cloth
  scarf(...)           a scarf tied to a soft bow
  Print(places)        stars printed on the cloth: rule(q, base) -> colours; places from scatter()
Space, words and painting as in cloth.py."""
from common.cloth import *
from common.hat import in_star


def soft(points, corner=None):
    """a soft line through these places, asked by number (0 = the first one, 0.5 = half way to the second); corner: the number of a place where it turns sharply"""
    p = np.asarray(points, float)

    def at(x):
        x = np.asarray(x, float)
        if corner is None:
            return knots(len(p), x) @ p
        a = knots(corner + 1, np.minimum(x, corner)) @ p[: corner + 1]
        b = knots(len(p) - corner, np.maximum(x, corner) - corner) @ p[corner:]
        return np.where((x <= corner)[:, None], a, b)

    return at


def to_line(P, line):
    """metres from every place to a line of straight pieces in space"""
    best = np.full(P.shape[:-1], 9.0)
    for a, b in zip(line[:-1], line[1:]):
        d = b - a
        t = np.clip((P - a) @ d / max(d @ d, 1e-12), 0, 1)
        best = np.minimum(best, np.linalg.norm(P - a - t[..., None] * d, axis=-1))
    return best


def ease_front(top, y0=1.030, k=0.7):
    """the front from the chest to the neck runs in one slope instead of a shelf (where no collar stands on it): from the height y0 on nearer to a straight line, k = how much"""
    G = top.G
    for i in range(10, 19):  # the edge of the armhole (9, 19) stays: the sleeve is sewn to it corner by corner
        w = k * math.cos(math.radians(90 * abs(i - 14) / 5.5)) ** 0.7
        a = int(np.argmin(np.abs(G[i, :, 1] - y0)))
        p, m = G[i, a:].copy(), G.shape[1] - 1
        t = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
        t = (t / t[-1])[:, None]
        # out of the chest in its own direction, then straight up to the neck
        d = unit(G[i, a] - G[i, a - 1]) * np.linalg.norm(p[-1] - p[0])
        c = (2 * t**3 - 3 * t**2 + 1) * p[0] + (t**3 - 2 * t**2 + t) * d + (3 * t**2 - 2 * t**3) * p[-1] + (t**3 - t**2) * (p[-1] - p[0]) * 0.9
        G[i, a:m] = (p + (c - p) * w)[:-1]


RIGHT = lambda P: np.where(P[..., :1] < 0, P * [-1, 1, 1], P)


class Skin:
    def __init__(s, top, fine=8):
        G = top.G
        n, m = G.shape[:2]
        p = Patch(G, loop=True)
        s.P = p.on(np.linspace(0, n - 1, (n - 1) * fine + 1), np.linspace(0, m - 1, (m - 1) * fine + 1))
        a = np.concatenate([s.P[-2:-1], s.P, s.P[1:2]])
        s.N = unit(np.cross(a[2:] - a[:-2], np.gradient(s.P, axis=1)))
        if (s.N * (s.P - [0, 0, 0.01]) * [1, 0, 1]).sum() < 0:
            s.N = -s.N
        s.a, s.n = s.P.reshape(-1, 3), s.N.reshape(-1, 3)
        s.tree = cv2.flann_Index(s.a.astype(np.float32), dict(algorithm=1, trees=2))

    def lay(s, P, h=0.0, both=False, keep=0.0):
        """the places of the cloth nearest to P, h metres above it (both: with the normals). keep: 1 = what already lies further out than that stays there (cloth that hangs free)"""
        P = np.asarray(P, float)
        q = P.reshape(-1, 3)
        k = s.tree.knnSearch(q.astype(np.float32), 1, params=dict(checks=64))[0][:, 0]
        d = q - s.a[k]
        n = s.n[k]
        out = (d * n).sum(1)[:, None]
        p = s.a[k] + d - out * n + n * np.maximum(np.broadcast_to(np.asarray(h, float), P.shape[:-1]).reshape(-1, 1), out * np.broadcast_to(np.asarray(keep, float), P.shape[:-1]).reshape(-1, 1))
        p[np.abs(q[:, 0]) < 1e-9, 0] = 0
        return (p.reshape(P.shape), n.reshape(P.shape)) if both else p.reshape(P.shape)


def spread(skin, p, right, up, a, b, step=0.004):
    """a flat piece of paper with the middle p laid on the cloth: f(x, y) -> places and normals of the cloth, for x (along right) between a[0] and a[1], y (along up) between b[0] and b[1]. Asked many times it is quick"""
    x, y = np.arange(a[0], a[1] + step, step), np.arange(b[0], b[1] + step, step)
    P, N = skin.lay(p + x[:, None, None] * right + y[None, :, None] * up, 0, both=True)
    N = unit(np.stack([cv2.GaussianBlur(N[..., k], (0, 0), 2) for k in range(3)], -1))

    def f(u, v):
        i, j = np.clip((np.asarray(u, float) - a[0]) / step, 0, len(x) - 1.001), np.clip((np.asarray(v, float) - b[0]) / step, 0, len(y) - 1.001)
        k, l = i.astype(int), j.astype(int)
        g, h = (i - k)[..., None], (j - l)[..., None]
        mix = lambda A: (A[k, l] * (1 - g) + A[k + 1, l] * g) * (1 - h) + (A[k, l + 1] * (1 - g) + A[k + 1, l + 1] * g) * h
        return mix(P), unit(mix(N))

    return f


class Under:
    """for the bones of a piece that lies on a trunk: it goes with the cloth right below it. Only what trunk() of cloth.py asks for"""

    def __init__(s, P):
        s.P, s.x, s.y, s.z = P, P[..., 0], P[..., 1], P[..., 2]


class Lying(Patch):
    """a Patch whose light does not know its turned edges: its normals come from the net G2 (the edges go straight on there)"""

    behind = 0.0  # so much further out at the back, in the form for afar

    def __init__(s, G, G2, **k):
        super().__init__(G, **k)
        s.G2 = np.asarray(G2, float)

    def net(s, far=False):
        u, v, P, N, I = super().net(far)
        i, j = [np.asarray(k, float) for k in (s.far if far else s.near)]
        n, m, e = s.G.shape[0] - 1, s.G.shape[1] - 1, 0.25
        a, b = (lambda k: np.clip(i + k, 0, n)), (lambda k: np.clip(j + k, 0, m))
        N = unit(np.cross(s.on(a(e), j, s.G2) - s.on(a(-e), j, s.G2), s.on(i, b(e), s.G2) - s.on(i, b(-e), s.G2))) * s.out
        N = N.reshape(-1, 3)
        # both halves meet in the middle
        N[np.abs(P[:, 0]) < 1e-6, 0] = 0
        N = unit(N)
        # the few flat faces from afar would run through those of the cloth below
        lift = (0.007 + s.behind * st(-0.03, -0.07, P[:, 2]))[:, None] if far else 0
        return u, v, P + N * lift, N, I


class Lifted(Patch):
    """a Patch that stands off a little further in the form for afar, where a few flat faces would run through those of the cloth below"""

    lift = 0.004

    def net(s, far=False):
        u, v, P, N, I = super().net(far)
        return u, v, P + N * (s.lift if far else 0), N, I


def flat_collar(skin, inner, outer, roll, v, h, hem, arms, col=0, shade=None, thick=0.0034, far=None, fine=1.3, middle=0.0284, name="collar", stand=0.0, free=0.0):
    """a collar that lies on the cloth. inner, outer: places (n x 3) along the neckline and along its edge, from the middle in front over the RIGHT shoulder to the middle of the back. free: places x rows, 1 = the cloth hangs there as inner and outer say and only never comes nearer than h. roll: for each of them 0 = its inner edge lies flat (along a V), 1 = it stands round the neck and falls over. v: how far out the rows lie (0 inner … 1 outer edge), h: metres above the cloth for every row (or places x rows).
    col, shade: rules as everywhere, they may ask q.edge (metres from the outer edge) and q.inner (metres from the inner one)"""
    inner, outer, v = np.asarray(inner, float), np.asarray(outer, float), np.asarray(v, float)
    n, roll = len(inner), np.asarray(roll, float)[:, None]
    H_ = np.broadcast_to(np.asarray(h, float), (n, len(v)))
    away = unit((inner - [0, 0, middle]) * [1, 0, 1])
    free = np.broadcast_to(np.asarray(free, float), (n, len(v)))
    # a straight line from edge to edge runs through the shoulder: from a little above it the way down to the cloth is clear
    na, nb = skin.lay(inner, 0, both=True)[1], skin.lay(outer, 0, both=True)[1]
    line = inner[:, None] + (outer - inner)[:, None] * v[None, :, None]
    guess = unit(na[:, None] * (1 - v)[None, :, None] + nb[:, None] * v[None, :, None])
    flat = skin.lay(line + 0.025 * guess * np.sin(np.pi * np.clip(v, 0.02, 0.98))[None, :, None], H_) * (1 - free[..., None]) + skin.lay(line, H_, keep=1.0) * free[..., None]
    low, up, over = skin.lay(inner, -0.0004), skin.lay(inner, thick * 0.75), skin.lay(inner + 0.0022 * unit(outer - inner), thick)
    G = np.stack(
        [
            low * (1 - roll) + (inner - 0.0055 * away + [0, -0.012, 0]) * roll,
            up * (1 - roll) + (inner - 0.0026 * away + [0, stand, 0]) * roll,
            over * (1 - roll) + (inner + 0.0026 * away + [0, stand - 0.0005, 0]) * roll,
        ]
        + [flat[:, k] for k in range(len(v))]
        + [skin.lay(outer, -0.0006) * (1 - free[:, -1:]) + (flat[:, -1] + (skin.lay(outer, -0.0006) - flat[:, -1]) * 0.30 + 0.0035 * unit(inner - outer)) * free[:, -1:]],
        1,
    )
    G[np.abs(inner[:, 0]) < 1e-9, :, 0] = 0
    e, i_ = G[:, -2], G[:, 1]
    mid = n // 2, 3 + len(v) // 2
    nn = np.cross(G[mid[0] + 1, mid[1]] - G[mid[0] - 1, mid[1]], G[mid[0], mid[1] + 1] - G[mid[0], mid[1] - 1])
    side = 1 if nn @ skin.lay(G[mid], 0, both=True)[1] > 0 else -1

    def ask(f):
        def g(q):
            P = RIGHT(q.P)
            q.edge, q.inner = to_line(P, e), to_line(P, i_)
            return f(q)

        return g if callable(f) else f

    last = len(v) + 3

    def paint(q):
        k = 1.0 + 0.025 * np.exp(-q.edge / 0.010) - 0.30 * bell(q.edge, 0.0012) - 0.25 * (q.j > last - 0.6)
        k = k - 0.10 * bell(q.inner, 0.0016) - 0.34 * st(0.9, 0.1, q.j) + brush(q, 0.014, seed=11)
        return k + (shade(q) if shade else 0)

    G2 = G.copy()
    G2[:, -1] = G[:, -2] + 0.3 * (G[:, -2] - G[:, -3])
    G2[:, 0] = G2[:, 1] - (G[:, 3] - G[:, 2]) * (1 - roll) + (G[:, 0] - G[:, 1]) * roll
    s = Lying(G, G2, col=ask(col), shade=ask(paint), bones=lambda q: trunk(Under(skin.lay(q.P)), hem, arms=arms), pair=True, far=far, fine=fine, weld=False, name=name, out=side)
    s.line, s.neck = e, i_
    # the lines run along it: more points of the picture across, most where its rows lie furthest apart
    d = np.linalg.norm(np.diff(G, axis=1), axis=-1)
    d = d.max(0) * 0.7 + d.mean(0) * 0.3
    s.V, s.high = np.concatenate([[0], np.cumsum(d)]) / d.sum(), float(d.sum())
    return s


def under(q, collar, deep=0.22, wide=0.007, inner=0.16):
    """the shade that a flat collar throws on the cloth round it"""
    P = RIGHT(q.P)
    return -deep * np.exp(-to_line(P, collar.line) / wide) - inner * np.exp(-to_line(P, collar.neck) / 0.005)


def sewn_cuff(start, end, r=1.0, col=2, lines=(), line=3, wide=0.0036, which="slim", full=0.0, shade=None, name="cuff", fine=1.25):
    """a smooth cuff from start to end (metres from the shoulder along the arm), r = its width against the measured sleeve; lines: how far from its end the thin lines run (their middles)"""
    S = np.array(BASE[which]["sleeve"]).transpose(1, 0, 2)[(10 + np.arange(21)) % 20] / 1e4
    J = np.array(BASE["along"]) / 1e4
    t = np.array([start, start + 0.010, (start + end) / 2 + 0.004, end - 0.0012, end, end - 0.009])
    C = rows(S, np.minimum(t, J[-1]), J)
    C = C + FORE * np.maximum(t - J[-1], 0)[None, :, None]
    m = C[:-1].mean(0)[None]
    C = m + (C - m) * (r * np.array([0.90, 1.0, 1.0, 1.0, 0.955, 0.86]))[None, :, None]
    high = float(np.linalg.norm(np.diff(C[:, :5], axis=1), axis=-1).mean(0).sum())
    hit = lambda q: np.any([np.abs(high - q.s - d) < wide / 2 for d in lines], axis=0) if lines else np.zeros(q.s.shape, bool)

    def paint(q):
        k = 1.0 - 0.26 * np.exp(-np.maximum(q.s - 0.006, 0) / 0.004) - 0.30 * st(4.05, 4.7, q.j) - 0.12 * bell(high - q.s, 0.0016) - 0.08 * st(110, 170, np.abs(-180 + 18.0 * q.i))
        return k + (shade(q) if shade else 0)

    return Patch(C, col=lambda q: np.where(hit(q) & (q.j < 4.2), line, col), shade=paint, bones=sleeve, loop=True, pair=True, near=(np.arange(0, 21, 1.25), np.arange(6)), far=(np.arange(0, 21, 4), [0, 3.3]), weld=False, fine=fine, name=name)


def edge_of_neck(ring, half=80, n=11, col=0, high=0.0022, deep=0.012, far=False, name="edge", shade=None, middle=0.0284, wide=0.003):
    """the turned edge of a neckline: ring(a) = places for the angles a (0 = front). half: so many degrees to both sides of the front (180 = all round)"""
    a = np.linspace(-half, half, n)
    P = ring(np.abs(a)) * np.where(a < 0, -1, 1)[:, None] ** np.array([1, 0, 0])
    P[np.abs(a) < 1e-9, 0] = 0
    w = unit((P - [0, 0, middle]) * [1, 0, 1])
    G = np.stack([P + w * 0.0018 + [0, -wide, 0], P + w * 0.0016 + [0, high * 0.5, 0], P - w * 0.0006 + [0, high, 0], P - w * 0.0026 + [0, high * 0.4, 0], P - w * 0.0040 + [0, -deep, 0]], 1)
    k = lambda q: 1.0 - 0.16 * bell(q.j - 0.1, 0.4) - 0.34 * st(2.7, 4, q.j) + (shade(q) if shade else 0)
    side = 1 if np.cross(G[n // 2 + 1, 1] - G[n // 2 - 1, 1], G[n // 2, 2] - G[n // 2, 0]) @ w[n // 2] > 0 else -1
    return Patch(G, col=col, shade=k, bones=lambda q: {"chest": np.ones(q.x.shape)}, loop=half == 180, far=(np.linspace(0, n - 1, 5), [0, 2]) if far else False, weld=False, fine=1.0, name=name, out=side)


def rib_neck(skin, ring, wide=0.0135, high=0.0030, col=1, pitch=0.0078, n=24, deep=0.013, hem=0.690, far=13, name="neck", middle=0.0284, ribs_=0.75):
    """a knitted band round the neck: it lies on the cloth from the neckline ring(a) (a = degrees from the front) outwards"""
    a = np.linspace(-180, 180, n + 1)
    P0 = ring(np.abs(a)) * np.where(a < 0, -1, 1)[:, None] ** np.array([1, 0, 0])
    P0[[0, -1], 0] = 0
    P0[np.abs(a) < 1e-9, 0] = 0
    w = unit((P0 - [0, 0, middle]) * [1, 0, 1])
    # walk down the cloth, away from the neck
    way_, step = [P0], wide / 9
    for _ in range(9):
        p, m = skin.lay(way_[-1], 0, both=True)
        t = unit(w - m * (w * m).sum(1)[:, None])
        q = p + t * step
        q[[0, -1], 0] = 0
        way_.append(q)
    W = np.stack(way_, 1)
    at = lambda d: np.stack([[np.interp(d / step, np.arange(10), W[i, :, c]) for c in range(3)] for i in range(n + 1)])
    # the light of a round band: its own normals would be bent by the turned edge
    lay = lambda d, h: skin.lay(at(d), h)
    G = np.stack([lay(wide, -0.0008), lay(wide - 0.0010, high * 0.72), lay(wide * 0.55, high), at(0.0012) + w * high * 0.35 + [0, high * 0.75, 0], P0 - w * 0.0022 + [0, high * 0.35, 0], P0 - w * 0.0030 + [0, -deep, 0]], 1)
    G[[0, -1], :, 0] = 0
    k = lambda q: 1.0 + ribs(q.r, pitch) * ribs_ * st(0.9, 1.5, q.j) * st(4.0, 3.2, q.j) - 0.30 * st(1.0, 0.1, q.j) - 0.34 * st(3.7, 4.8, q.j) - 0.05 * bell(q.j - 3.4, 0.4)
    side = 1 if np.cross(G[n // 2 + 1, 2] - G[n // 2 - 1, 2], G[n // 2, 3] - G[n // 2, 1]) @ [0, 0.4, -1] > 0 else -1
    return Lifted(G, col=col, shade=k, bones=lambda q: trunk(Under(skin.lay(q.P)), hem), loop=True, near=(np.arange(n + 1), np.arange(6)), far=(np.linspace(0, n, far), [0, 2, 4]) if far else False, weld=False, fine=1.35, name=name, out=side)


def _low(a, wide, high, r, point):
    """the lower edge of a pocket (a from -1 to 1): round corners, or a point in the middle"""
    d = np.clip((np.abs(a) * wide / 2 - (wide / 2 - r)) / r, 0, 1)
    return -high / 2 + r * (1 - np.sqrt(np.clip(1 - d**2, 0, 1))) - point * (1 - np.abs(a))


def pocket(skin, x, y, wide, high, col=0, band=None, band_high=0.0090, r=0.010, point=0.0, thick=0.0022, stand=0.0042, hem=0.690, far=None, shade=None, name="pocket", fine=1.4, tilt=0.0, bones=None, stitch=0.13, sag=0.0015, at=None, edge=-0.0004, lift=0.0):
    """a pocket on the front with its middle at x, y, sewn on at the sides and below; above it stands off a little. band: the colour of the strip along its open edge. at: own places of the corners along its width (0 to 1), for large round corners. edge: how high its sewn edge lies over the cloth (more on cloth with deep folds); lift: how much further out the far shape lies"""
    p, m = skin.lay(np.array([[x, y, -0.13]]), 0, both=True)
    p, m = p[0], unit(m[0])
    up = unit(np.array([0, 1.0, 0]) - m * m[1])
    right = unit(np.cross(up, m))
    right = right * np.sign(right[0])
    c, s_ = math.cos(math.radians(tilt)), math.sin(math.radians(tilt))
    right, up = right * c + up * s_, up * c - right * s_
    lie = spread(skin, p, right, up, (-0.62 * wide, 0.62 * wide), (-0.62 * high - point, 0.62 * high))

    place = lambda u: np.asarray(u, float) if at is None else np.interp(u, np.linspace(0, 1, len(at)), at)

    def paper(u, v):
        a, v = 2 * place(u) - 1, np.asarray(v, float)
        low = _low(a, wide, high, r, point)
        return a, a * wide / 2, low + (high / 2 - sag * (1 - a * a) - low) * v

    def f(u, v):
        a, X, Y = paper(u, v)
        q, n = lie(X, Y)
        h = np.interp(np.asarray(v, float), [0, 0.10, 0.6, 1], [edge, thick * 0.8, thick, stand]) * (1 - 0.86 * np.abs(a) ** 7) + edge * np.abs(a) ** 7
        return q + n * h[..., None]

    def paint(q):
        a, X, Y = paper(q.u, q.v)
        d = np.minimum(wide / 2 - np.abs(X), Y - _low(a, wide, high, r, point))
        t = high / 2 - sag * (1 - a * a) - Y  # from the open edge
        k = 1.015 - 0.26 * bell(d, 0.0012) - stitch * bell(d - 0.0036, 0.0007) * (t > band_high * bool(band)) - 0.10 * bell(t, 0.0012)
        if band is not None:
            k = k - 0.15 * np.exp(-np.maximum(t - band_high, 0) / 0.0030) * (t > band_high) - 0.08 * bell(t - band_high + 0.0004, 0.0008)
        return k + (shade(q, X, Y) if shade else 0)

    color = col if band is None else (lambda q: np.where((high / 2 - sag * (1 - (2 * place(q.u) - 1) ** 2) - paper(q.u, q.v)[2]) < band_high, band, col))
    s = Sheet(f, (6 if at is None else len(at) - 1, 4), far, col=color, shade=paint, bones=bones or (lambda q: trunk(Under(skin.lay(q.P)), hem)), name=name, fine=fine, farf=(lambda u, v: f(u, v) + m * lift) if lift else None)
    if s.normal(np.array([0.45]), np.array([0.5]), raw=True)[0] @ m < 0:
        s.out = -s.out
    low = np.linspace(0, 1, 9 if at is None else 25)
    u, v = np.concatenate([[0, 0, 0], low, [1, 1, 1]]), np.concatenate([[1, 0.7, 0.35], 0 * low, [0.35, 0.7, 1]])
    a, X, Y = paper(u, v)
    s.line = lie(X, Y)[0]
    return s


def near(q, line, deep=0.20, soft_=0.0035):
    """the shade on the cloth beside a line in space (the outline of a piece that lies on it)"""
    return -deep * np.exp(-to_line(q.P, line) / soft_)


def scarf(skin, x, y, w=0.060, long=0.105, col=1, hem=0.690, off=0.0028, droop=0.10, name="scarf"):
    """a scarf tied to a soft bow in front: a small knot, two round loops that hang a little, two broad ends cut slanting. x, y: where the knot sits; w: how far a loop reaches, long: how far down the ends hang"""
    p, m = skin.lay(np.array([[x, y, -0.13]]), 0, both=True)
    p, m = p[0], unit(m[0] * [0, 0.35, 1])
    up = unit(np.array([0, 1.0, 0]) - m * m[1])
    right = np.array([1.0, 0, 0])
    bones = lambda q: trunk(q, hem)
    lie = spread(skin, p, right, up, (-1.2 * w, 1.2 * w), (-1.15 * long, 0.8 * w))

    def loop(side):
        def f(u, v):
            u, t = np.clip(np.asarray(u, float), 0, 1), np.asarray(v, float) * TAU
            swell = np.sin(u**1.30 * math.pi * 0.995) ** 0.60
            h = 0.085 * (1 - u) + 0.35 * swell
            d = 0.035 * (1 - u) + 0.066 * swell
            b = 0.10 * np.sin(u * math.pi * 0.75) - droop * u**2 * 1.9 - h * np.sin(t) * (1 + 0.12 * np.sin(t))
            q, n = lie(side * (0.05 + 0.95 * u) * w, b * w)
            return q + n * (off + (0.054 - np.cos(t) * d) * w)[..., None]

        def shade(q):
            h, front = -np.sin(q.v * TAU), np.abs(q.v - 0.5) < 0.26
            k = 1.0 + 0.06 * h - 0.28 * np.exp(-q.u / 0.12) + 0.04 * bell(q.u - 0.72, 0.16)
            k = k - 0.20 * bell(h - 0.26 - 0.34 * q.u, 0.09) * st(0.66, 0.15, q.u) - 0.18 * bell(h + 0.36 + 0.20 * q.u, 0.09) * st(0.56, 0.10, q.u) - 0.10 * bell(h + 0.04, 0.08) * st(0.38, 0.08, q.u)
            return np.where(front, k, 0.80)

        return Sheet(f, (6, 8), (3, 3), bones=bones, col=col, shade=shade, name=name)

    def end(side):
        def f(u, v):
            u, t = np.asarray(u, float), np.asarray(v, float)  # u: down, v: across (0 = towards the middle)
            wide = 0.016 + 0.026 * np.clip(u * 1.15, 0, 1) ** 0.8
            a = side * (0.0030 + 0.009 * u + 0.003 * np.sin(u * 3.0) + (t - 0.12) * wide)
            q, n = lie(a, -0.006 - (long - 0.024 * t) * u)
            # two soft waves run down it
            return q + n * (off * 0.4 + (0.0050 * np.sin(np.clip(t, 0, 1) * math.pi) + 0.0022 * np.sin(np.clip(t, 0, 1) * math.pi * 3)) * (0.45 + 0.55 * u) + 0.002 * u)[..., None]

        def shade(q):
            d = np.minimum(np.minimum(q.v, 1 - q.v) * 0.036, (1 - q.u) * long)
            k = 0.99 - 0.30 * np.exp(-q.u / 0.10) - 0.20 * bell(q.v - 0.34 - 0.06 * q.u, 0.085) * st(1.02, 0.55, q.u) + 0.05 * bell(q.v - 0.55, 0.12)
            return k - 0.12 * bell(q.v - 0.76 - 0.06 * q.u, 0.07) * st(0.95, 0.35, q.u) - 0.22 * bell(d, 0.0011)

        return Sheet(f, (5, 5), (1, 1), bones=bones, col=col, shade=shade, name=name)

    def knot(u, v):
        u, v = np.asarray(u, float), np.asarray(v, float)
        k = np.sin(np.clip(v, 0, 1) * math.pi * 0.5) ** 0.6
        c = p + (np.cos(u * TAU) * 0.0105 * k)[..., None] * right + (np.sin(u * TAU) * 0.0130 * k + 0.0005)[..., None] * up
        return c + m * (off * 0.6 + 0.0088 * np.cos(np.clip(v, 0, 1) * math.pi * 0.5) ** 0.7)[..., None]

    l = [loop(1), loop(-1), end(1), end(-1), Sheet(knot, (8, 2), (4, 1), bones=bones, col=col, shade=lambda q: 1.05 - 0.26 * st(0.45, 1, q.v) - 0.12 * bell(np.cos(q.u * TAU) * q.v, 0.16) * st(0.2, 0.6, q.v), fine=0.9, name=name)]
    # all of them look to the front
    for s in l:
        if s.normal(np.array([0.31]), np.array([0.5 if s is not l[4] else 0.3]), raw=True)[0] @ m < 0:
            s.out = -s.out
    return l


class Print:
    """marks printed on the cloth: places = (place, normal, size, turn in degrees, colour, kind). They lie flat, whatever the net below does"""

    def __init__(s, places, fat=0.56):
        s.fat, s.at = fat, []
        for p, n, r, turn, col, *kind in places:
            n = unit(np.asarray(n, float))
            up = unit(np.array([0, 1.0, 0]) - n * n[1])
            s.at.append((np.asarray(p, float), unit(np.cross(up, n)), up, r, turn, col, kind[0] if kind else "star"))

    def __call__(s, q, base=0):
        c = np.array(np.broadcast_to(base, q.x.shape))
        for p, right, up, r, turn, col, kind in s.at:
            d = q.P - p
            near_ = (d**2).sum(-1) < (1.3 * r) ** 2
            if near_.any():
                e = d[near_]
                hit = np.zeros(q.x.shape, bool)
                hit[near_] = in_star(e @ right, e @ up, r, turn, s.fat) if kind == "star" else kind(e @ right, e @ up, r, turn)
                c[hit] = col
        return c


def scatter(spots, sizes, seed=3, turn=26.0, clear=lambda p: True, away=(), gap=0.004):
    """(place, normal) of a grid -> places of a Print: by turns the kinds of sizes = (size, colour), each turned a little; clear(p): may a mark stand here; away: places that stay free of it (the few corners of the form for afar take their colour from there)"""
    rnd, l = np.random.default_rng(seed), []
    for k, (p, n) in spots:
        r, col = sizes[k % len(sizes)]
        t = rnd.uniform(-turn, turn)
        if clear(p) and all(np.linalg.norm(p - a) > r + gap for a in away):
            l.append((p, n, r, t, col))
    return l


def round_grid(skin, ys, n, seed=5, jitter=0.12, middle=0.01):
    """places all round a trunk, n in every height, every second row between those of the first; counted so that neighbours are of another kind"""
    rnd, l = np.random.default_rng(seed), []
    for r, y in enumerate(ys):
        for k in range(n):
            a = (k + 0.5 * (r % 2) + rnd.uniform(-jitter, jitter)) * TAU / n
            p, m = skin.lay(np.array([[math.sin(a) * 0.135, y + rnd.uniform(-1, 1) * 0.05 * jitter, middle - math.cos(a) * 0.115]]), 0, both=True)
            l.append((k + r // 2 + r % 2, (p[0], m[0])))
    return l
