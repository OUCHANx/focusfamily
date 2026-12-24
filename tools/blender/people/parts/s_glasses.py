# まるめがね and 星めがね: thin wire before the eyes, arms along the temples to the ears, a stroke of light on the glass. Nothing covers the eyes.
from s_tools import *

FACE_ = blend(SK, grow(SK, 0.0), k=0.0)
EYE = (0.133, -0.088)


def before(x, y, off):
    """A place in front of the face: the plane of the glasses, a little bent round the head, never nearer than `off` to the skin."""
    z = -0.352 + 0.42 * x * x
    p = np.array([x, y, z])
    s = float(SK.f(p[None].astype(F))[0])
    if s < off:
        p[2] -= (off - s) * 1.1
    return p


def ring_of(poly2, r, n, zone, pat, off=0.016, closed=True, seg=None):
    P = [before(x, y, off) for x, y in poly2]
    return tube([*P, P[0], P[1]] if closed else P, r, n, zone, pat, segs=seg or len(P), ends=not closed, up=(0, 0, -1.0))


def closed_wire(poly2, r, n, zone=0, pat=0, off=0.016):
    """A closed wire: rings exactly at the points of the outline."""
    P = np.array([before(x, y, off) for x, y in poly2])
    k = len(P)
    T = nrm(np.roll(P, -1, 0) - np.roll(P, 1, 0))
    U = np.array([0, 0, -1.0])
    N = nrm(U - (T @ U)[:, None] * T)
    B = np.cross(T, N)
    a = np.linspace(0, 2 * math.pi, n, endpoint=False)
    G = P[:, None] + (np.cos(a)[None, :, None] * B[:, None] + np.sin(a)[None, :, None] * N[:, None]) * r
    G = np.concatenate([G, G[:1]])
    m = grid(G, zone, close=True, own=pat / 15)
    m = outward(m, m["p"] - np.repeat(np.vstack([P, P[:1]]), n, 0))
    m["n"] = nrm(m["p"] - np.repeat(np.vstack([P, P[:1]]), n, 0))
    return m


def arms_(x, y, r, zone=0, pat=0):
    """From the frame round the temple to the ear."""
    p = before(x, y, 0.016)
    near_ = laid(grow(SK, r + 0.003), [(0.262, y + 0.002, -0.200), (0.300, y + 0.004, -0.120), (0.312, y + 0.010, -0.050), (0.316, -0.030, 0.000)], 6)
    P = [p, *near_, (0.334, -0.022, 0.030), (0.336, -0.046, 0.058)]
    return both(tube(P, [r, r, r * 0.95, r * 0.95, r * 0.95], 5, zone, pat, segs=9, up=(1.0, 0, 0)))


def shine(c, a, b, w, off=0.018):
    """A slanting stroke of light: from a to b, w wide."""
    a, b = np.array(a, float) + c, np.array(b, float) + c
    G = []
    for t in np.linspace(0, 1, 4):
        q = a + (b - a) * t
        k = w * math.sin(math.pi * (0.12 + 0.76 * t))
        G.append([before(q[0] - k, q[1] + k * 0.4, off), before(q[0] + k, q[1] - k * 0.4, off)])
    m = outward(grid(np.array(G), 1), np.tile([0, 0, -1.0], (8, 1)))
    m["n"][:] = [0, 0.5, -0.86]
    return lit(m)


def round_():
    R = 0.106
    M = []
    for q in (1, -1):
        c = np.array([EYE[0] * q, EYE[1]])
        M += [closed_wire(disc(R, c, 30, 0.98), 0.0052, 6, 0, 5)]
        M += [shine(c, (-0.066, 0.060), (-0.086, 0.030), 0.0050), shine(c, (0.080, -0.044), (0.056, -0.076), 0.0040)]
        # small pads at the nose
        M += [put(piece(egg((0, 0, 0), (0.0055, 0.010, 0.006)), 0.004, 20, 1), d=before(q * 0.026, -0.118, 0.010) + [0, 0, 0.008])]
    x = EYE[0] - R
    M += [tube([before(-x, EYE[1] + 0.012, 0.016), before(-x * 0.5, EYE[1] + 0.026, 0.016), before(x * 0.5, EYE[1] + 0.026, 0.016), before(x, EYE[1] + 0.012, 0.016)], 0.0048, 6, 0, 5, segs=6)]
    M += arms_(EYE[0] + R, EYE[1] + 0.016, 0.0048, 0, 5)
    for q in (1, -1):  # hinge: a tiny star
        M += [put(piece(prism(soft(np.array(star(0.0145, 0.56)), 0.003), 0.009, 0.003), 0.004, 40, 13, 5), d=before(q * (EYE[0] + R + 0.004), EYE[1] + 0.017, 0.022))]
    return M


def star_rim(o, i, zone=0, pat=5, off=0.018, thick=0.0075):
    """A flat frame of plastic between an outer and an inner outline, with soft edges."""
    m_ = (np.array(o) + np.array(i)) / 2
    fr = lambda A, k: np.array(A) + (m_ - np.array(A)) * k
    lay = lambda A, h: np.array([before(x, y, off) - [0, 0, h] for x, y in A])
    G = np.array([lay(o, -0.002), lay(o, thick * 0.55), lay(fr(o, 0.35), thick), lay(fr(i, 0.35), thick), lay(i, thick * 0.55), lay(i, -0.002)])
    m = grid(np.concatenate([G, G[:, :1]], 1), zone, own=pat / 15)
    d = nrm(np.pad(np.array(o) - np.array(i), ((0, 0), (0, 1))))
    N = np.array([nrm(d * a + [0, 0, -c]) for a, c in ((1, 0.1), (1, 0.7), (0.25, 1), (-0.25, 1), (-1, 0.7), (-1, 0.1))])
    N = np.concatenate([N, N[:, :1]], 1).reshape(-1, 3)
    m = outward(m, N)
    m["n"] = N
    return m


def star_():
    M = []
    R = 0.134
    for q in (1, -1):
        c = np.array([EYE[0] * q, EYE[1] - 0.002])
        t = rot(0, 0, q * 5)[:2, :2].T
        s = np.array(star(1.0, 0.66, 5, (0, 0), 90))
        o = np.array(soft(s * R, 0.016, 3)) @ t + c
        i = np.array(soft(s * (R - 0.0235), 0.0135, 3)) @ t + c
        M += [star_rim(o, i)]
        # a small light point on every second tip
        for k in (0, 1, 4):
            a = math.radians(90 + 72 * k + q * 5)
            p = before(c[0] + math.cos(a) * (R - 0.018), c[1] + math.sin(a) * (R - 0.018), 0.018)
            M += [put(piece(egg((0, 0, 0), (0.0062, 0.0062, 0.0040)), 0.004, 14, 13, 5), d=p + [0, 0, -0.0085])]
        M += [shine(c, (-0.040, 0.058), (-0.062, 0.036), 0.0050)]
    M += [tube([before(-0.018, EYE[1] + 0.032, 0.018), before(0, EYE[1] + 0.036, 0.020), before(0.018, EYE[1] + 0.032, 0.018)], 0.0080, 6, 0, 5, segs=4)]
    M += arms_(EYE[0] + 0.108, EYE[1] + 0.036, 0.0066, 0, 5)
    return M


if __name__ == "__main__":
    save("glasses_round", cloth(round_(), reach=0.02), "head")
    save("glasses_star", cloth(star_(), reach=0.02), "head")
