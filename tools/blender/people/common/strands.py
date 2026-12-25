# How hair is laid on a head: places on the big form, the ground layer, strands, tails.
from base import *

C0 = np.array([0, 0.02, 0.02])
E0 = egg((0, 0.046, 0.026), (0.338, 0.374, 0.354))  # the big form of the bob
E1 = egg((0, 0.054, 0.024), (0.330, 0.344, 0.342))  # of short hair
E2 = egg((0, 0.042, 0.022), (0.334, 0.338, 0.346))  # of hair with two tails
E3 = egg((0, 0.050, 0.024), (0.330, 0.342, 0.344))  # of half-long hair
TIE2 = np.array([0.292, 0.178, 0.098])
KNOT = np.array([0, 0.366, 0.160])


def s(phi, th, off=0.04, sk=SK):
    """A place on a shape round the head: phi = degrees round (0 = front, 90 = +X, 180 = back), th = degrees down from the top, off = metres above it."""
    a, b = math.radians(phi), math.radians(th)
    d = np.array([math.sin(a) * math.sin(b), math.cos(b), -math.cos(a) * math.sin(b)])
    r = 0.36 + off
    for _ in range(14):
        r -= float(sk.f((C0 + r * d)[None].astype(F))[0]) - off
    return C0 + r * d


def cyl(phi, r, y, deep=1.0):
    a = math.radians(phi)
    return np.array([math.sin(a) * r, y, 0.02 - math.cos(a) * r * deep])


def big(P):
    """The smooth big form of a head of hair: a ball that runs out into a pillar below."""
    P = np.asarray(P, float)
    q = P - np.array([0, 0, 0.02])
    q[:, 1] = np.where(P[:, 1] < -0.02, (P[:, 1] + 0.02) * 0.25, P[:, 1] * 1.05 + 0.02)
    return nrm(q)


HAIR = dict(out=big, avoid=SKE, proxy=big)


def rnds(seed):
    r = np.random.RandomState(seed)
    return lambda a=0.0, b=1.0: float(a + (b - a) * r.rand())


def cap(low, env=SK, off=0.016, spokes=30, rings=9, top=-0.010):
    """The layer under the locks: from the top down to the hairline `low`(phi) in degrees from the top. At the crown it lies close under the locks, further down it is only a dark ground."""
    P = []
    U = []
    D = []
    for i in range(rings + 1):
        for k in range(spokes):
            phi = 360 * k / spokes
            th = max(low(phi) * i / rings, 0.01)
            w = float(smooth(16, 42, th))
            P.append(s(phi, th, top + (off - top) * w, env))
            U.append(0.5 + 0.5 * math.cos(k * math.pi))
            D.append(0.5 if th > 34 else 0)
    P = np.array(P)
    for _ in range(3):
        P = P + grad(SKE, P) * np.clip(0.007 - SKE.f(P.astype(F)), 0, None)[:, None]  # never under the skin
    m = grid(P.reshape(rings + 1, spokes, 3), close=True)
    n = nrm(np.asarray(big(m["p"])))
    if (facing(m["p"], m["t"]) * n).sum() < 0:
        m["t"] = m["t"][:, ::-1]
    m["n"] = n
    m["c"] = np.stack([np.ones(len(m["p"])), np.array(U), np.zeros(len(m["p"])), np.full(len(m["p"]), 0.5)], 1)
    m["in"] = np.array(D)
    return m


turned = lambda p: abs((p + 180) % 360 - 180)


def tail(phi, pts):
    return [cyl(phi + d, r, y) for d, r, y in pts]


PUFF = lambda h: [(0, 0.008), (0.22, h * 0.55), (0.5, h), (0.78, h * 0.86), (1, h * 0.25)]


def adder(L, seed):
    R = rnds(seed)
    return lambda P, w, h, **k: L.append(strand(P, w, h, rnd=k.pop("rnd", R()), **{**HAIR, **k}))


def over(env, a, b, off0=0.0, off1=0.0, k=5, bow=0.0):
    """Way over the big form from one point to another (the shortest, bent sideways by `bow`)."""
    a, b = np.asarray(a, float), np.asarray(b, float)
    u, v = nrm(a - C0), nrm(b - C0)
    g = math.acos(float(np.clip(u @ v, -1, 1)))
    side = nrm(np.cross(u, v))
    out = []
    for t in np.linspace(0, 1, k):
        d = nrm((math.sin((1 - t) * g) * u + math.sin(t * g) * v) / max(math.sin(g), 1e-4) + side * bow * math.sin(math.pi * t))
        r = 0.36
        for _ in range(12):
            r -= float(env.f((C0 + r * d)[None].astype(F))[0]) - (off0 + (off1 - off0) * t)
        out.append(C0 + r * d)
    return out


def bundle(add, axis, rad, n, w, h, phase=0.0, twist=50, ends=(1.0,), flare=0.02, segs=14, **k):
    """A tail: locks lying round an axis, each with its own length."""
    A, L = path(axis)
    t = np.linspace(0, 1, len(A))
    T = nrm(np.gradient(A, axis=0))
    ref = np.array([0, 0, 1.0])
    U = nrm(np.cross(np.broadcast_to(ref, T.shape), T))
    V = np.cross(T, U)

    def out(P):
        i = np.argmin(((np.asarray(P)[:, None] - A[None, ::4]) ** 2).sum(2), 1) * 4
        return nrm(np.asarray(P) - A[np.minimum(i, len(A) - 1)] + T[np.minimum(i, len(A) - 1)] * 1e-4)

    at = lambda X, q: np.stack([np.interp(q, t, X[:, j]) for j in range(3)], 1)
    for i in range(n):
        a = phase + 2 * math.pi * i / n
        e = ends[i % len(ends)]
        q = np.linspace(0, e, 9)
        b = a + math.radians(twist) * q
        r = prof(rad, q) + flare * smooth(0.72, 1, q / e)
        add(
            at(A, q) + r[:, None] * (np.cos(b)[:, None] * at(U, q) + np.sin(b)[:, None] * at(V, q)), w, h, out=out, proxy=out, avoid=None, n=segs, **k
        )


# ---------- hair as one sculpted form ----------
WIDE = (-1, -0.74, -0.45, -0.18, 0, 0.18, 0.45, 0.74, 1)
FEW = (-1, -0.66, -0.30, 0, 0.30, 0.66, 1)


def sculpt(env, whirl, edges, valleys, tips, body, h=0.040, rows=15, off=(0.0, 0.006, 0.010), p=1.35, seed=1, keep=(0.45, 0.80), start=0.10, wave=None, root=0.0, cols=WIDE, dark=0, near=0.72, line=None, edge=0.022, y0=-0.035, mid=None):
    """The hair of the back in one piece: few broad soft locks side by side that share their borders, so there is no gap, no flake and one clean outline below.
    whirl (phi, th): where all of it begins (mid: the locks spread round this place, if the whirl is at the front); or line(phi) -> point: begins on a line. edges: n + 1 places round the head (degrees) where the locks meet; valleys: n + 1 heights where two neighbours part;
    tips: n times (height of the tip, how far from the middle, degrees it turns); body: [(radius, height), ...] going down from the ear: how the hair falls; p: 1 = pointed .. 2 = round tips;
    h: how full each lock is; y0: height where the round of the head ends and `body` begins (a short layer: .10); wave = (out, side, per, height of a crest[, where it begins]): soft waves that run through all locks; dark: 1 = ground under the others."""
    R = rnds(seed)
    e = lambda a, t, o: s(a, t, o, env)
    n, cc = len(tips), np.array(cols, float)
    by, br = np.array([y for _, y in body])[::-1], np.array([r for r, _ in body])[::-1]
    M = []
    for i in range(n):
        a0, a1 = edges[i], edges[i + 1]
        lo, far, turn = tips[i]
        G = []
        for u in cc:
            phi = a0 + (a1 - a0) * (u + 1) / 2
            top = valleys[i] if u < 0 else valleys[i + 1]
            soft = 1 - abs(u) ** p
            end = top + (lo - top) * soft
            Y = np.linspace(max(y0, end + 0.03), end, 14)
            q = np.clip((top + 0.10 - Y) / max(top + 0.10 - lo, 0.02), 0, 1) ** 2
            r = np.interp(Y, by, br)
            r = r + (far - np.interp(lo, by, br)) * soft * q
            f = phi + turn * soft * q
            if wave:
                o, sd, per, yw = wave[:4]
                w = smooth(wave[4] if len(wave) > 4 else 0.02, (wave[4] if len(wave) > 4 else 0.02) - 0.14, Y)
                a = 2 * math.pi * (Y - yw) / per
                r = r + o * w * np.cos(a)
                f = f + np.degrees(sd * w * np.sin(a) * (1 - u * u * 0.4) / 0.32)
            if line is None:
                W, T = whirl
                c = W if mid is None else mid
                P = [e(W, T, off[0] + root), e(c + (phi - c) * near, 30, off[1]), e(c + (phi - c) * 0.94, 56, off[2])] + ([e(phi, 80, off[2])] if y0 < 0.05 else [])
            else:
                P = list(line(phi))
            P += [cyl(b, x, y) for b, x, y in zip(f, r, Y)]
            D, _ = path(P, 200)
            G.append(D)
        G = np.stack(G, 1)  # along, across
        t = 1 - (1 - np.linspace(0, 1, rows + 1)) ** 1.18
        G = np.stack([G[int(round(x * 199))] for x in t])
        N = nrm(big(G.reshape(-1, 3)) * [1, 0.5, 1]).reshape(G.shape)
        full = h * smooth(start, start + 0.34, t)[:, None] * (1 - np.abs(cc) ** 2.2)[None] * (1 - 0.45 * smooth(0.80, 1.0, t))[:, None]
        G = G + N * full[..., None]
        # never in the skull or the ear
        Q = G.reshape(-1, 3)
        for _ in range(3):
            Q = Q + grad(SKE, Q) * np.clip(0.006 - SKE.f(Q.astype(F)), 0, None)[:, None]
        G = Q.reshape(G.shape)
        # the edge is turned in: hair, not paper
        last = G[-1] - N[-1] * edge + [0, edge * 0.35, 0]
        for _ in range(3):
            last = last + grad(SKE, last) * np.clip(-0.003 - SKE.f(last.astype(F)), 0, None)[:, None]
        G = np.concatenate([G, last[None]])
        m = grid(G)
        n0 = nrm(big(m["p"]))
        k = len(cc)
        m = outward(m, np.vstack([n0[:-k], n0[-k:] * 0.2 + [0, -1, 0]]))
        kk = np.repeat(np.append(keep[0] + (keep[1] - keep[0]) * t, 0.9), k)[:, None]
        m["n"] = nrm(m["n"] * kk + n0 * (1 - kk))
        m["c"] = np.stack([np.ones(len(m["p"])), np.tile((cc + 1) / 2, rows + 2), np.repeat(np.append(t, 1), k), np.full(len(m["p"]), R())], 1)
        m["in"] = np.full(len(m["p"]), 0.5 if dark else 0.0)
        if not dark:
            m["in"][-k:] = 0.25
        M.append(m)
    return M


def ground(env, whirl, a, b, body, low, **k):
    """The dark layer under sculpt(): one smooth sheet from a to b degrees that ends at the height `low`."""
    e = np.linspace(a, b, 5)
    return sculpt(env, whirl, e, [low] * 5, [(low - 0.01, body[-1][0], 0)] * 4, body, h=0.0, rows=8, off=(-0.03, -0.03, -0.024), cols=(-1, -0.33, 0.33, 1), dark=1, edge=0.0, **k)
