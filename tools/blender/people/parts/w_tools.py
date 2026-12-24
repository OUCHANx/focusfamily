# Tools for the clothes of letter W (writes no part of its own): tops as even rings with openings, folded collars, bands, buttons, seams.
import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "common"))
from base import *

TAU = 2 * math.pi
C0 = np.array([0, 0.785, 0.006])  # from here the shoulders are closed upwards


RIB = blend(grow(BODY, 0.028), egg((0, 0.458, 0), (0.1605, 0.062, 0.1445)), k=0.03)  # the hem of a knit: wide enough for the pleats of a skirt


def arm(S, top=0.046):
    """The top of a sleeve is a little flatter than a ball, so the shoulder runs into the neck without a horn."""
    return cut(S, below(top), k=0.028)


def shoot(S, C, D, far=0.34):
    """From outside along D to the surface of S."""
    r = np.full(len(C), far)
    for _ in range(70):
        r -= np.clip(S.f((C + D * r[:, None]).astype(F)).astype(float), -0.02, 0.02) * 0.9
        r = np.maximum(r, 0.004)
    return C + D * r[:, None]


def level(a, e=0.0):
    a = np.asarray(a, float)
    return np.stack([np.sin(a) * np.cos(e), np.broadcast_to(np.sin(e), a.shape), -np.cos(a) * np.cos(e)], 1)


def trunk(S, hem=0.446, side=8, up=4, n=28, neck=0.062, gap=None, upto=None, zone=0, pat=0, tuck=0.93, b=None, smooth_n=0.007, shift=None, ends=True, spread=None, roof=0.886):
    """The cloth round the body as even rings on the (uncut) shape S: from the hem up to the hole of the neck, or only up to `upto` (a band).
    gap(y): half width of an opening in front (0 = the edges meet); shift(a, y): moves a ring up or down (a border that is not level); tuck: the edges are turned in, so cloth looks thick.
    b(P, a, t): third channel from the points, the angle (0 = front) and the way from the hem (0) to the end (1); spread: heights of the rings."""
    top = upto or C0[1]
    S = cut(S, below(roof), k=0.030)  # shoulders end below the chin
    ys = np.linspace(hem, top, side + 1) if spread is None else np.asarray(spread, float)
    U = np.linspace(0, 1, n + 1) if gap else np.arange(n) / n

    def angles(y):  # columns of one ring; y one height per column
        if not gap:
            return U * TAU
        a0 = 0.0
        for _ in range(5):
            g = float(gap(float(np.atleast_1d(y)[0])))
            p = shoot(S, np.array([[0, float(np.atleast_1d(y)[0]), 0]]), level([a0]))[0]
            a0 = math.asin(min(0.98, g / max(np.hypot(p[0], p[2]), 1e-3)))
        return a0 + U * (TAU - 2 * a0)

    G, An = [], []
    for y in ys:
        a = angles(y)
        yy = np.full(len(a), y) + (shift(a, y) if shift else 0)
        G.append(shoot(S, np.stack([0 * a, yy, 0 * a], 1), level(a)))
        An.append(a)
    if not upto:

        def ring_at(t, a):
            lo, hi = np.zeros(len(a)), np.full(len(a), 1.5)
            for _ in range(24):
                m = (lo + hi) / 2
                p = shoot(S, np.tile(C0, (len(a), 1)), level(a, m))
                out = np.hypot(p[:, 0], p[:, 2] - 0.012) > neck
                lo, hi = np.where(out, m, lo), np.where(out, hi, m)
            return shoot(S, np.tile(C0, (len(a), 1)), level(a, lo * t))

        for t in np.linspace(0, 1, up + 1)[1:]:
            a = angles(C0[1])
            for _ in range(4 if gap else 1):
                p = ring_at(t, a)
                a = angles(p[0, 1])
            G.append(ring_at(t, a))
            An.append(a)
    G, An = np.array(G), np.array(An)
    N = normals(S, G.reshape(-1, 3).astype(F), smooth_n).astype(float).reshape(G.shape)
    T = np.repeat(np.linspace(0, 1, len(G))[:, None], G.shape[1], 1)
    if ends:  # turned edges: hem and neck
        c = lambda g: g * [0, 1, 0]
        h = c(G[0]) + (G[0] - c(G[0])) * tuck
        if upto:
            k = c(G[-1]) + (G[-1] - c(G[-1])) * tuck
        else:
            k = G[-1] - N[-1] * 0.012
        G = np.concatenate([h[None], G, k[None]])
        N = np.concatenate([nrm(N[0] * 0.5 - [0, 1, 0])[None], N, nrm(N[-1] * 0.6 + [0, 0.3 if not upto else 1, 0])[None]])
        An, T = np.concatenate([An[:1], An, An[-1:]]), np.concatenate([T[:1], T, T[-1:]])
    if gap:  # and the two edges of the opening
        side_ = [[1, 0, 0]] * len(G)
        a, z = G[:, :1] - N[:, :1] * 0.012, G[:, -1:] - N[:, -1:] * 0.012
        G = np.concatenate([a, G, z], 1)
        N = np.concatenate([nrm(N[:, :1] * 0.5 - [1, 0, 0]), N, nrm(N[:, -1:] * 0.5 + [1, 0, 0])], 1)
        An, T = np.concatenate([An[:, :1], An, An[:, -1:]], 1), np.concatenate([T[:, :1], T, T[:, -1:]], 1)
    P = G.reshape(-1, 3)
    m = grid(G, zone, None if b is None else np.asarray(b(P, An.ravel(), T.ravel()), float), pat / 15, close=not gap)
    m = outward(m, N.reshape(-1, 3))
    m["n"] = nrm(N.reshape(-1, 3))
    return m


def rings(S, axis, rows, n=14, zone=0, pat=0, b=None, t0=0.90, t1=0.42, smooth_n=0.006):
    """A short piece of sleeve or leg (cuff, band, sock) with turned edges above (t0) and below (t1); 0 = open edge."""
    A = np.asarray(axis, float)[::-1]
    mid = lambda y: np.array([np.interp(y, A[:, 1], A[:, 0]), y, np.interp(y, A[:, 1], A[:, 2])])
    a = np.arange(n) / n * TAU + math.pi / 2  # first column at +x
    G = [shoot(S, np.tile(mid(y), (n, 1)), level(a), 0.14) for y in rows]
    N = [normals(S, g.astype(F), smooth_n).astype(float) for g in G]
    if t0:
        G, N = [mid(rows[0]) + (G[0] - mid(rows[0])) * t0, *G], [nrm(N[0] * 0.5 + [0, 1, 0]), *N]
    if t1:
        G, N = [*G, mid(rows[-1]) + (G[-1] - mid(rows[-1])) * t1], [*N, nrm(N[-1] * 0.5 - [0, 1, 0])]
    G, N = np.array(G), np.array(N)
    m = grid(G, zone, close=True, own=pat / 15)
    m = outward(m, N.reshape(-1, 3))
    m["n"] = nrm(N.reshape(-1, 3))
    if b is not None:
        m["c"][:, 2] = b(m["p"], m["n"])
    return m


def sheet(G, zone=0, pat=0, thick=0.0, b=None, up=None):
    """A sheet of points (rows, columns, 3) as cloth with a second side `thick` below it when it can be seen from behind."""
    G = np.asarray(G, float)
    m = grid(G, zone, b, pat / 15)
    return outward(m, np.asarray(up, float) if up is not None else m["n"])


def fold_collar(S, a0=0.10, stand=0.030, edge=None, n=18, zone=1, r=0.061, off=0.006, back=0.902, front=0.876, puff=0.008, pat=0, line=None, line_r=0.0044):
    """A folded collar round the neck: it stands up `stand`, turns over in one soft roll and lies on the cloth S.
    a0: where it opens in front (angle); edge(u) -> (angle, distance from the middle, height) of its outer edge, u = 0 in front .. 1 behind; mirrored."""
    U = np.linspace(0, 1, n // 2 + 1)
    U = np.concatenate([U, U[-2::-1]])
    sgn = np.concatenate([np.ones(n // 2 + 1), -np.ones(n // 2)])
    S = cut(S, below(0.886), k=0.030)  # like the shoulders of trunk()
    L = grow(S, off)
    rows = [[] for _ in range(7)]
    for u, s_ in zip(U, sgn):
        a = a0 + (math.pi - a0) * u
        e, d, y = edge(u)
        lift = front + (back - front) * smooth(0.0, 0.85, u)
        at = lambda rr, yy, aa=a: np.array([s_ * math.sin(aa) * rr, yy, 0.012 - math.cos(aa) * rr])
        p_in, p_top, p_out = at(r, lift - stand), at(r + 0.001, lift), at(r + 0.010, lift + 0.001)
        tip = np.array([s_ * math.sin(e) * d, y, 0.006 - math.cos(e) * d])
        tip = np.array(laid(L, [tip], 8)[0])
        m1 = p_out + (tip - p_out) * 0.40
        m1 = m1 + nrm(m1 - [0, m1[1] - 0.05, 0.01]) * puff
        m2 = p_out + (tip - p_out) * 0.75
        m2 = m2 + nrm(m2 - [0, m2[1] - 0.05, 0.01]) * puff * 0.7
        for k, p in enumerate((p_in, p_top, p_out, m1, m2, tip, tip - nrm(grad(S, tip[None].astype(F))[0].astype(float)) * off * 1.2)):
            rows[k].append(p)
    # keep the middle above the cloth
    for k in (3, 4):
        P = np.array(rows[k])
        d = S.f(P.astype(F)).astype(float)
        g = grad(S, P.astype(F)).astype(float)
        rows[k] = P + g * np.maximum(off - d, 0)[:, None]
    G = np.array(rows)
    m = grid(G, zone, own=pat / 15)
    P = m["p"]
    k = np.repeat(np.arange(7), len(U))
    o = P - [0, 0.80, 0.012]
    o[k == 0] = -(P[k == 0] - [0, P[0, 1], 0.012])
    o[k == 1] = [0, 1, 0]
    m = outward(m, o)
    if line is None:
        return m
    # a cord along the outer edge, from one side of the neck to the other
    way = np.vstack([G[2:6, 0], G[5, 1:-1], G[2:6, -1][::-1]]) + [0, 0.001, 0]
    return join([m, tube(way, line_r, 4, line, segs=len(way) + 1, ends=False, up=(0, 1, 0.3))])


def stand_collar(a0=0.08, h=0.036, r=0.064, y=0.852, tilt=0.35, thick=0.008, n=18, zone=0, pat=0, b=None, flare=0.0, closed=False, round_=0.0):
    """A collar that stands: a band round the neck, open in front (a0), lower in front (tilt); round_: its upper corners are cut round."""
    U = np.linspace(a0, TAU - a0, n + 1) if not closed else np.arange(n) / n * TAU
    rows = []
    for k, (rr, t) in enumerate(((r + thick, -0.40), (r + thick * 1.05 + flare * 0.5, 0.5), (r + thick + flare, 0.93), (r + thick * 0.5 + flare, 1.0), (r + flare * 0.9, 0.93), (r, -0.10))):
        g = []
        for i, a in enumerate(U):
            q = min(i, n - i) / n if not closed else 1
            hh = h * (1 - round_ * math.exp(-((q / 0.035) ** 2)))
            z = -math.cos(a) * rr
            g.append((math.sin(a) * rr, y + z * tilt + 0.004 + hh * t, 0.012 + z))
        rows.append(g)
    G = np.array(rows)
    if not closed:  # close the two ends
        G = np.concatenate([G[:, :1] * 0 + G[:, :1].mean(0), G, G[:, -1:] * 0 + G[:, -1:].mean(0)], 1)
    m = grid(G, zone, None, pat / 15, close=closed)
    c = G.mean(0)
    o = (G - c[None]).reshape(-1, 3)
    if b is not None:
        m["c"][:, 2] = np.repeat([0, 0.5, 0.93, 1, 0.93, 0], G.shape[1]) * b
    return outward(m, o)


def button(S, x, y, r=0.011, h=0.0055, zone=13, pat=5, n=10, side=-1, hole=2, off=0.0):
    """A round button lying on the cloth, two dots in it."""
    p = laid(grow(S, off), [(x, y, side * 0.13)], 10)[0]
    n = min(n, 8)
    d = grad(S, np.array([p], F))[0].astype(float)
    Z = nrm(d)
    X = nrm(np.cross([0, 1, 0], Z))
    R = np.stack([X, np.cross(Z, X), Z], 1)
    turn_ = np.stack([R[:, 0], R[:, 2], -R[:, 1]], 1)
    k = np.arange(n) / n * TAU
    disc = [[(0, h * 0.85, 0)] * n] + [[(math.cos(t) * rr, y, math.sin(t) * rr) for t in k] for rr, y in ((r * 0.74, h), (r, h * 0.45), (r * 0.97, -h))]
    m = grid(disc, zone, close=True, own=pat / 15)
    M = [put(outward(m, m["p"] - [0, -0.02, 0]), T=turn_, d=p)]
    if hole:
        dark = 8 if zone in (1, 13, 14) else 2
        for q in (-1, 1):
            c = grid([[(r * (q * 0.27 + a), h * 1.06, r * c_ * 1.3) for a in (-0.11, 0.11)] for c_ in (-0.11, 0.11)], dark)
            M.append(put(outward(c, np.tile([0, 1.0, 0], (4, 1))), T=turn_, d=p))
    return M


def seam(points, S, w=0.0046, off=0.0028, zone=2, side=-1, on=None, step=0.035, pat=0):
    """A line of stitching or an edge along points (x, y)."""
    P = np.asarray(points, float)
    D = []
    for a, b in zip(P[:-1], P[1:]):
        k = max(1, int(np.linalg.norm(b - a) / step))
        D += [a + (b - a) * i / k for i in range(k)]
    D = np.array(D + [P[-1]])
    T = np.gradient(D, axis=0)
    T /= np.linalg.norm(T, axis=1, keepdims=True)
    Q = np.stack([-T[:, 1], T[:, 0]], 1) * w / 2
    G = np.zeros((2, len(D), 3))
    G[0, :, :2], G[1, :, :2] = D + Q, D - Q
    G[:, :, 2] = side * 0.6
    P3 = G.reshape(-1, 3)
    tr = tree(on) if on is not None else None
    for i, p in enumerate(P3):
        h = tr.ray_cast((p[0], p[1], side * 0.6), (0, 0, -side), 1.2)[0] if tr else None
        if h is not None:
            P3[i, 2] = h[2] + side * off
        else:
            q = np.array([[p[0], p[1], side * 0.4]])
            for _ in range(60):
                q[:, 2] -= side * np.clip(S.f(q.astype(F)).astype(float) - off, -0.02, 0.02) * 0.9
            P3[i, 2] = q[0, 2]
    m = grid(P3.reshape(2, -1, 3), zone, own=pat / 15)
    N = grad(S, P3.astype(F)).astype(float)
    m = outward(m, N)
    m["n"] = nrm(N)
    return m


def lane(S, P, w, zone=3, h=0.0055, pat=0, deep=0.0055):
    """A flat band with soft edges along points of the cloth S: button bands, edges of openings, straps."""
    P = np.array(laid(grow(S, h), P, 6))
    N = grad(S, P.astype(F)).astype(float)
    S_ = nrm(np.cross(nrm(np.gradient(P, axis=0)), N))
    w = np.broadcast_to(np.asarray(w, float).reshape(-1, 1), (len(P), 1))
    G = np.array([P + S_ * w - N * deep, P + S_ * w * 0.88, P - S_ * w * 0.88, P - S_ * w - N * deep])
    c = outward(grid(G, zone, own=pat / 15), np.tile(N, (4, 1)))
    c["n"] = nrm(np.concatenate([S_ + N * 0.6, S_ * 0.15 + N, N - S_ * 0.15, N * 0.6 - S_]))
    return c


def patch(poly, S, h=0.005, zone=0, pat=0, side=-1, on=None, step=0.016, rim=0.9, b=None):
    """A pocket or badge with a little height: a flat drawing h above the cloth with a slope at its edge."""
    A = np.asarray(poly, float)
    m = onto(A, S, h, zone, pat, side, step, on)
    # the slope: outline again, pulled into the cloth
    n = 0
    B = []
    for p, q in zip(A, np.roll(A, -1, 0)):
        k = max(1, int(np.linalg.norm(q - p) / step))
        B += [p + (q - p) * i / k for i in range(k)]
    n = len(B)
    top_ = m["p"][:n]
    c = top_.mean(0)
    low = top_ + (top_ - c) * [0.03, 0.03, 0] - m["n"][:n] * (h + 0.002)
    e = grid(np.array([top_, low]), zone, own=pat / 15, close=True)
    e = outward(e, np.tile(top_ - c, (2, 1)))
    e["n"] = nrm(e["n"] + np.tile(m["n"][:n], (2, 1)) * 0.8)
    M = [m, e]
    if b is not None:
        for q in M:
            q["c"][:, 2] = b(q["p"])
    return M


def hood_down(S, lining=13, zone=0, tris_=205, R=0.096, y=0.884, lie=None):
    """A hood that hangs on the back: soft roll round the neck, a bag behind, its lining and its edge."""
    hood = blend(
        blend(ring((0, y, 0.010), R, 0.031, axis=(0, 1, -0.34), flat=1.15), egg((0, 0.842, 0.128), (0.110, 0.078, 0.052)), k=0.05),
        egg((0, 0.780, 0.142), (0.062, 0.060, 0.030)),
        k=0.04,
    )
    hood = carve(hood, prism([(-0.009, 0.80), (0.009, 0.80), (0.026, 0.95), (-0.026, 0.95)], 0.3, 0.006, c=(0, 0, -0.18)), k=0.012)
    hole = blend(stick((0, 0.84, 0.006), (0, 1.02, -0.02), 0.070), egg((0, 0.925, 0.080), (0.070, 0.040, 0.060)), k=0.03)
    M = [piece(carve(hood, hole, k=0.014), 0.010, tris_, zone, hide=grow(S, 0.003))]
    M += [inside(lambda a: (math.sin(a) * 0.088, 0.903 + math.cos(a) * 0.033, 0.008 + math.cos(a) * 0.086), zone=lining)]
    t = np.linspace(0.42, TAU - 0.42, 15)
    M += [tube([(math.sin(a) * 0.094, 0.908 + math.cos(a) * 0.034, 0.006 - math.cos(a) * 0.092) for a in t], 0.0078, 4, 2 if zone == 0 else zone, segs=13, up=(0, 1, 0))]
    return M, hood


def cords(S, hood, x=0.030, end=0.712, zone=1, tip=13, r=0.0050):
    lie = grow(blend(S, hood, k=0.01), 0.004) if hood is not None else grow(S, 0.004)
    M = both(tube(laid(lie, [(x, 0.846, -0.128), (x + 0.004, 0.806, -0.134), (x + 0.008, 0.770, -0.132), (x + 0.012, end + 0.026, -0.130)], 6), r, 4, zone, segs=4))
    M += both(tube(laid(lie, [(x + 0.012, end + 0.029, -0.130), (x + 0.0135, end, -0.130)], 6), r * 1.44, 5, tip, segs=1))
    return M


def arc(c, r, a, b, n):
    return [(c[0] + math.cos(math.radians(t)) * r, c[1] + math.sin(math.radians(t)) * r) for t in np.linspace(a, b, n)]


def heart(r=1.0, c=(0, 0), n=16):
    t = np.linspace(0, TAU, n, endpoint=False)
    x = 16 * np.sin(t) ** 3
    y = 13 * np.cos(t) - 5 * np.cos(2 * t) - 2 * np.cos(3 * t) - np.cos(4 * t)
    return [(c[0] + a * r / 16, c[1] + b * r / 16) for a, b in zip(x, y)]


def collar_edge(front=0.088, back=0.095, y_front=0.815, y_back=0.848, a_front=0.34, point=0.03):
    """Outer edge of a shirt collar: a point in front, a soft arc round the back."""

    def f(u):
        k = math.exp(-((u / 0.16) ** 2))
        a = a_front * (1 - u) + math.pi * u if u > 0 else a_front
        return a, front + (back - front) * smooth(0, 0.6, u) + point * k, y_front + (y_back - y_front) * smooth(0, 0.7, u)

    return f
