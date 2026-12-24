# Tools of the hats, bags and things (letter S): bands and brims along the edge of a hat, hoods with rings round the face, swept forms, bobbles, drawings on any side of a form.
import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "common"))
from base import *

C0 = np.array(HATC)


def frame(n):
    """Two arrows across an arrow: (to the right, to the back) for a hat, (right, down) for a hood."""
    n = nrm(np.asarray(n, float))
    u = nrm(np.cross(n, [0, 0, 1.0]) if abs(n[2]) < 0.95 else np.cross(n, [0, 1.0, 0]))
    u = u if u[0] >= 0 else -u
    return u, np.cross(u, n)


def cross(shape, edge, h, n=36, turn=0.0):
    """Where the surface of a form meets the plane h above the edge of the hat: n points round the head (0 = behind, a quarter = right)."""
    nn, dd = edge
    u, v = frame(nn)
    c = C0 + nn * (dd + h - C0 @ nn)
    A = np.linspace(0, 2 * math.pi, n, endpoint=False) + turn
    D = np.sin(A)[:, None] * u + np.cos(A)[:, None] * (v if v[2] > 0 else -v)
    if isinstance(shape, tuple):  # (middle at the edge, radius): a round hat that does not follow the head
        q = shape[0] + nn * (dd + h - shape[0] @ nn)
        return q + D * shape[1], D
    r = np.full(n, 0.45)
    for _ in range(60):
        r -= np.clip(shape.f((c + D * r[:, None]).astype(F)).astype(float), -0.03, 0.03) * 0.8
        r = np.maximum(r, 0.02)
    return c + D * r[:, None], D


def band(edge, profile, n=36, zone=0, pat=0, form=HATFORM, crease=50, b=None, wave=None):
    """A ring along the edge of a hat: profile = [(height above the edge, distance from the form), ...], walked so that the outside is on the left hand when height grows. Sharp corners stay sharp.
    wave(A, i) -> extra (height, distance) per place round the head: soft brims."""
    nn, _ = edge
    R = []
    A = np.linspace(0, 2 * math.pi, n, endpoint=False)
    for i, (h, off) in enumerate(profile):
        P, D = cross(form, edge, h, n)
        P = P + D * off
        if wave is not None:
            dh, do = wave(A, i)
            P = P + nn * np.broadcast_to(dh, n)[:, None] + D * np.broadcast_to(do, n)[:, None]
        R.append(P)
    R = np.array(R)
    q = np.array([[off + cross(form, edge, h, 4)[0][1] @ [1, 0, 0], h] for h, off in profile])
    d = np.diff(q, axis=0)
    a = np.degrees(np.arctan2(d[:, 1], d[:, 0]))
    M, i = [], 0
    for j in range(1, len(R)):
        if j == len(R) - 1 or abs((a[j] - a[j - 1] + 180) % 360 - 180) > crease:
            G = R[i : j + 1]
            m = grid(G, zone, None if b is None else np.repeat(np.asarray(b, float)[i : j + 1, None], n, 1), pat / 15, close=True)
            _, D = cross(form, edge, profile[i][0], n)
            t = np.gradient(q[i : j + 1], axis=0)
            o = np.concatenate([D * t[k, 1] - nn * t[k, 0] for k in range(j + 1 - i)])
            M.append(outward(m, o))
            i = j
    return join(M)


def shell(shape, edge, n=30, rows=8, zone=0, pat=0, lip=0.94, end=2.75, c=C0, power=1.0, start=0.0):
    """A hood: like dome() of base.py, but the rings run round the axis of the edge, so a steep opening (round the face) gets a clean rim. -> mesh, points of the rim"""
    nn, dd = edge
    c = np.asarray(c, float)
    u, v = frame(nn)
    A = np.linspace(0, 2 * math.pi, n, endpoint=False)

    def surf(th):
        D = np.sin(th)[:, None] * (np.cos(A)[:, None] * u + np.sin(A)[:, None] * v) + np.cos(th)[:, None] * nn
        r = np.full(n, 0.50)
        for _ in range(80):
            r -= np.clip(shape.f((c + D * r[:, None]).astype(F)).astype(float), -0.03, 0.03) * 0.7
            r = np.maximum(r, 0.05)
        return c + D * r[:, None]

    a, b = np.full(n, 0.02), np.full(n, end)
    for _ in range(26):
        m = (a + b) / 2
        over = surf(m) @ nn - dd > 0
        a, b = np.where(over, m, a), np.where(over, b, m)
    t1 = (a + b) / 2
    G = [surf(t1 * t) for t in np.linspace(1, start, rows + 1) ** power]
    rim = G[0]
    q = rim.mean(0)
    G = np.array([q + (rim - q) * lip, *G])
    m = grid(G, zone, close=True, own=pat / 15)
    m = outward(m, m["p"] - c)
    m["n"] = normals(shape, m["p"].astype(F), 0.008).astype(float)
    m["n"][:n] = nrm(-nn + 0.4 * nrm(rim - q))
    return m, rim


def sweep(C, R, n=20, zone=0, pat=0, flat=None, start=False, end=True, up=(0, 0, 1.0), b=None):
    """Rings of radius R along the middle line C (one row per ring): cones, bent tips, sleeves. flat: second radius along `up`. The end closes in one point."""
    C, R = np.asarray(C, float), np.asarray(R, float)
    T = nrm(np.gradient(C, axis=0))
    N = np.zeros_like(C)
    g = np.asarray(up, float)
    for i, t in enumerate(T):  # carried along, so the rings do not twist
        g = nrm(g - (g @ t) * t)
        N[i] = g
    B = np.cross(T, N)
    A = np.linspace(0, 2 * math.pi, n, endpoint=False)
    R2 = R if flat is None else np.asarray(flat, float)
    G = C[:, None] + np.sin(A)[None, :, None] * B[:, None] * R[:, None, None] + np.cos(A)[None, :, None] * N[:, None] * R2[:, None, None]
    m = grid(G, zone, None if b is None else np.repeat(np.asarray(b, float)[:, None], n, 1), close=True, own=pat / 15)
    m = outward(m, m["p"] - np.repeat(C, n, 0))
    for k, on in ((0, start), (len(C) - 1, end)):
        if not on:
            continue
        i, o = len(m["p"]), k * n
        s = 1 if k else -1
        tip = C[k] + T[k] * s * R[k] * 0.5
        I = np.arange(n)
        t = np.stack([np.full(n, i), o + I, o + (I + 1) % n], 1)
        m = {"p": np.vstack([m["p"], tip]), "n": np.vstack([m["n"], T[k] * s]), "c": np.vstack([m["c"], m["c"][o]]), "t": np.vstack([m["t"], t])}
        g2 = np.cross(m["p"][t[:, 1]] - m["p"][t[:, 0]], m["p"][t[:, 2]] - m["p"][t[:, 0]]) @ (T[k] * s)
        if g2.sum() < 0:
            m["t"][-n:] = t[:, ::-1]
        m["n"] = facing(m["p"], m["t"])
    return m


def fluff(r=0.085, k=34, tris=300, zone=0, c=(0, 0, 0), size_=0.44):
    """A bobble of wool: many small tufts on a ball."""
    i = np.arange(k) + 0.5
    y = 1 - 2 * i / k
    a = i * math.pi * (3 - 5**0.5)
    s = np.sqrt(1 - y * y)
    D = np.stack([s * np.cos(a), y, s * np.sin(a)], 1)
    S = union(ball((0, 0, 0), r * 0.80), *[ball(d * r * 0.72, r * size_ * (0.86 + 0.22 * ((j * 0.618) % 1))) for j, d in enumerate(D)])
    S = blend(S, k=0.0) if False else S
    m = piece(S, r / 9, tris, zone, smooth_n=r * 0.10)
    m["n"] = nrm(m["n"] * 0.55 + nrm(m["p"]) * 0.45)
    return put(m, d=c)


def sticker(poly2, shape, c, look, off, up=(0, 1, 0), zone=0, pat=0, step=0.012, on=None):
    """A flat drawing (x to the right for the viewer, y up) laid on a form from any side: c = its middle (near the surface), look = the way the viewer looks (into the form)."""
    w = nrm(np.asarray(look, float))
    y = nrm(np.asarray(up, float) - w * (np.asarray(up, float) @ w))
    x = np.cross(w, y)  # to the right for somebody who looks along w
    T = np.stack([x, y, -w], 1)
    T = T if np.linalg.det(T) > 0 else np.stack([-x, y, -w], 1)
    c = np.asarray(c, float)
    loc = Shape(lambda P: shape.f((P @ T.T + c).astype(F)), (-0.5, -0.5, -0.5), (0.5, 0.5, 0.5))
    onm = None if on is None else {**on, "p": (on["p"] - c) @ T, "n": on["n"] @ T}
    m = onto(poly2, loc, off, zone, pat, side=1, step=step, on=onm, far=0.3)
    return put(m, T=T, d=c)


def puffy(poly2, r=0.012, tris=120, zone=0, pat=0, cell=0.005):
    """A soft cushion form (plush star, heart): fuller in the middle."""
    from clay import poly

    g, lo, hi = poly(poly2)
    S = Shape(lambda P: (np.sqrt(np.maximum(g(P[:, :2]) + r, 0) ** 2 + P[:, 2] ** 2 * (1 + 0 * P[:, 2])) - r) * 0.9, (lo[0] - r, lo[1] - r, -r * 1.2), (hi[0] + r, hi[1] + r, r * 1.2))
    return piece(S, cell, tris, zone, pat, smooth_n=0.004)


def strip(shape, pts, w, zone=2, off=0.0015, pat=0, b=None, segs=None):
    """A flat line laid on a form: seams, piping. w = half width (one number or several)."""
    D, _ = path(pts) if len(pts) > 2 else (np.asarray(pts, float), 0)
    n = segs or max(2, len(pts) - 1)
    C = np.stack([np.interp(np.linspace(0, 1, n + 1), np.linspace(0, 1, len(D)), D[:, i]) for i in range(3)], 1)
    for _ in range(5):
        C = C - grad(shape, C) * shape.f(C.astype(F)).astype(float)[:, None]
    N = grad(shape, C)
    C = C + N * off
    B = nrm(np.cross(nrm(np.gradient(C, axis=0)), N))
    W = prof(w, np.linspace(0, 1, n + 1))[:, None]
    G = np.stack([C - B * W, C + B * W], 1)
    m = outward(grid(G, zone, own=pat / 15), np.repeat(N, 2, 0))
    m["n"] = np.repeat(N, 2, 0)
    return m


def star_on(T, c, look, r, zone, turn=0.0, off=0.004, k=0.50):
    """A flat star (10 triangles) sewn on a finished mesh: T = tree(mesh), c = a place near the surface, look = the way into the cloth."""
    look = nrm(np.asarray(look, float))
    h, n, _, _ = T.ray_cast((np.asarray(c, float) - look * 0.12).tolist(), look.tolist(), 0.4)
    if h is None:
        return None
    n = np.array(n) if np.array(n) @ look < 0 else -np.array(n)
    y = nrm(np.array([0, 1.0, 0]) - n * n[1])
    x = np.cross(y, n)
    p = np.array(star(r, k, 5, (0, 0), 90 + turn))
    P = np.vstack([[(0, 0)], p])
    P = np.array(h) + n * off + P[:, :1] * x + P[:, 1:] * y
    m = {"p": P, "n": np.tile(n, (11, 1)), "t": np.array([[0, i + 1, (i + 1) % 10 + 1] for i in range(10)]), "c": np.tile([1, zone / 15, 0, 0], (11, 1))}
    m = outward(m, np.tile(n, (11, 1)))
    return lit(m)


def lining(shape, edge, n=28, rows=4, zone=2, end=2.45, to=0.62, inner=0.012, c=C0):
    """The inner side of a hood, seen from the front below the ears: rings from the edge a part of the way to the back."""
    m, _ = shell(grow(shape, -inner), edge, n, rows, zone, lip=0.999, end=end, c=c, start=to)
    m["t"] = m["t"][:, ::-1]
    m["n"] = -m["n"]
    return m


def heart(r=1.0, c=(0, 0), n=18):
    t = np.linspace(0, 2 * math.pi, n, endpoint=False)
    return np.stack([c[0] + r * 1.0 * np.sin(t) ** 3, c[1] + r * (13 * np.cos(t) - 5 * np.cos(2 * t) - 2 * np.cos(3 * t) - np.cos(4 * t)) / 16], 1)


def disc(r, c=(0, 0), n=14, sy=1.0):
    t = np.linspace(0, 2 * math.pi, n, endpoint=False)
    return np.stack([c[0] + r * np.cos(t), c[1] + r * sy * np.sin(t)], 1)
