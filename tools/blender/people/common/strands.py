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
