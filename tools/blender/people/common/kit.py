# Tools for sculpting: strands of hair, combed sheets, pieces of cloth, cords, turned parts, and the soft shade between them. Stands on clay.py.
# Hair is not melted clay: every strand is modelled on its own. It starts at the whirl, follows the skull, lies over its neighbour and ends in a soft point. So edges stay crisp
# with few triangles, and every strand knows where it is (across, along, its own number): the material draws lines, lighter tips and the ring of light without a picture.
import os, sys, math

HERE = os.path.dirname(os.path.abspath(__file__))
from clay import *
import bpy  # brings mathutils
from mathutils.bvhtree import BVHTree

A3 = lambda *a: np.array(a, dtype=np.float64)


def smooth(a, b, x):
    t = np.clip((np.asarray(x, dtype=np.float64) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def nrm(a):
    return a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-9)


def grad(sdf, P, e=2e-3):
    P = np.asarray(P, dtype=F)
    G = np.empty_like(P)
    for i in range(3):
        d = np.zeros(3, dtype=F)
        d[i] = e
        G[:, i] = sdf.f(P + d) - sdf.f(P - d)
    return nrm(G.astype(np.float64))


def path(points, m=160):
    """Dense smooth curve with even steps: (m + 1, 3)."""
    P = np.asarray(points, dtype=np.float64)
    C = centripetal(P, m * 2) if len(P) > 2 else P[0] + (P[1] - P[0]) * np.linspace(0, 1, m * 2 + 1)[:, None]
    L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))])
    t = np.linspace(0, L[-1], m + 1)
    return np.stack([np.interp(t, L, C[:, i]) for i in range(3)], 1), L[-1]


def centripetal(P, m):
    """Catmull-Rom that does not overshoot where the points lie close together."""
    Q = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]])
    k = [0.0]
    for i in range(1, len(Q)):
        k.append(k[-1] + max(np.linalg.norm(Q[i] - Q[i - 1]) ** 0.5, 1e-4))
    out = []
    T = np.linspace(k[1], k[-2], m + 1)
    for t in T:
        i = min(max(int(np.searchsorted(k, t, side="right")) - 1, 1), len(Q) - 3)
        t0, t1, t2, t3 = k[i - 1 : i + 3]
        p0, p1, p2, p3 = Q[i - 1 : i + 3]
        a1 = p0 * (t1 - t) / (t1 - t0) + p1 * (t - t0) / (t1 - t0)
        a2 = p1 * (t2 - t) / (t2 - t1) + p2 * (t - t1) / (t2 - t1)
        a3 = p2 * (t3 - t) / (t3 - t2) + p3 * (t - t2) / (t3 - t2)
        b1 = a1 * (t2 - t) / (t2 - t0) + a2 * (t - t0) / (t2 - t0)
        b2 = a2 * (t3 - t) / (t3 - t1) + a3 * (t - t1) / (t3 - t1)
        out.append(b1 * (t2 - t) / (t2 - t1) + b2 * (t - t1) / (t2 - t1))
    return np.array(out)


def prof(v, s):
    """Numbers along a lock: one number, a list at even places, a list of (place, number), or a function."""
    s = np.asarray(s, dtype=np.float64)
    if callable(v):
        return np.asarray(v(s), dtype=np.float64)
    if np.ndim(v) == 0:
        return np.full(len(s), float(v))
    v = list(v)
    X, Y = (
        (np.array([a for a, _ in v], float), np.array([b for _, b in v], float)) if np.ndim(v[0]) else (np.linspace(0, 1, len(v)), np.array(v, float))
    )
    if len(X) < 3:
        return np.interp(s, X, Y)
    d = np.diff(Y) / np.diff(X)
    m = np.zeros(len(X))
    m[1:-1] = np.where(d[:-1] * d[1:] > 0, 2 * d[:-1] * d[1:] / np.where(np.abs(d[:-1] + d[1:]) < 1e-12, 1, d[:-1] + d[1:]), 0)
    m[0], m[-1] = d[0], d[-1]
    i = np.clip(np.searchsorted(X, s, side="right") - 1, 0, len(X) - 2)
    h = X[i + 1] - X[i]
    t = np.clip((s - X[i]) / h, 0, 1)
    return (2 * t**3 - 3 * t * t + 1) * Y[i] + (t**3 - 2 * t * t + t) * h * m[i] + (3 * t * t - 2 * t**3) * Y[i + 1] + (t**3 - t * t) * h * m[i + 1]


def blade(W, root=0.12, peak=0.45, sharp=2.4, full=0.8):
    """Width of a lock along the way: narrow root, widest at `peak`, soft point at the end."""

    def f(s):
        a = root + (1 - root) * np.sin(np.clip(s / peak, 0, 1) * math.pi / 2) ** 1.1
        x = np.clip((s - peak) / (1 - peak), 0, 1)
        b = np.maximum(1 - x**sharp, 0) ** full
        return W * np.where(s < peak, a, b)

    return f


def strand(
    P,
    w,
    h,
    out,
    n=12,
    roll=0.0,
    ridge=0.25,
    skew=0.0,
    under=0.45,
    R=0.36,
    cols=(-1, -0.42, 0.42, 1),
    avoid=None,
    clear=0.004,
    proxy=None,
    keep=(0.35, 0.80),
    rnd=0.0,
    tip=1.0,
    dens=1.22,
    back=(0,),
    under_from=0.42,
    soft=0.06,
):
    """One lock of hair -> mesh. P: way points; w, h: half width and height along the way; out(P): where the outside is; roll: degrees, one side up over the neighbour;
    ridge: 0 round .. 1 roof; skew: the ridge moves to one side; avoid: a shape the lock must not enter; proxy(P): the smooth big form whose light the lock takes on (keep = how much of its own, root and tip);
    soft: how far bends are rounded off (part of the length); the inner side is only built where it can be seen (from under_from on)."""
    D, L = path(P)
    k = int(soft * len(D))
    if k > 1:
        for _ in range(2):
            Q = np.vstack([2 * D[0] - D[k:0:-1], D, 2 * D[-1] - D[-2 : -k - 2 : -1]])
            c = np.cumsum(np.vstack([np.zeros(3), Q]), 0)
            D = (c[2 * k + 1 :] - c[: -2 * k - 1]) / (2 * k + 1)
    s = 1 - (1 - np.linspace(0, 1, n + 1)) ** dens
    C = np.stack([np.interp(s, np.linspace(0, 1, len(D)), D[:, i]) for i in range(3)], 1)
    W, H, RO = np.maximum(prof(w, s), 0), np.maximum(prof(h, s), 0), np.radians(prof(roll, s))
    if avoid is not None:
        for _ in range(3):
            d = avoid.f(C.astype(F)).astype(np.float64)
            need = clear + H * under * 0.6
            C = C + grad(avoid, C) * np.clip(need - d, 0, None)[:, None]
    T = nrm(np.gradient(C, axis=0))
    O = nrm(out(C))
    N = nrm(O - (O * T).sum(1, keepdims=True) * T)
    B = np.cross(T, N)
    N, B = np.cos(RO)[:, None] * N + np.sin(RO)[:, None] * B, np.cos(RO)[:, None] * B - np.sin(RO)[:, None] * N
    cols = np.array(cols, float)
    q = np.where(cols > skew, (cols - skew) / (1 - skew), (cols - skew) / (1 + skew))
    f = (1 - ridge) * np.sqrt(np.maximum(1 - q * q, 0)) + ridge * (1 - np.abs(q))
    bk = np.array([1, *back, -1], float)
    g = np.sqrt(np.maximum(1 - bk * bk, 0)) * under
    m = n  # the last ring is one point
    lay = (
        lambda u, y, i0=0: C[i0:m, None]
        + B[i0:m, None] * (u[None, :, None] * W[i0:m, None, None])
        + N[i0:m, None] * ((H[i0:m, None] * y[None] - (u[None] * W[i0:m, None]) ** 2 / (2 * R))[..., None])
    )
    i0 = int(np.searchsorted(s, under_from)) if under_from > 0 else 0
    i0 = min(i0, m - 2)
    Po, Pi, end = lay(cols, f), lay(bk, -g, i0), C[-1:]

    def sheet(X):
        r, c = X.shape[:2]
        P = np.vstack([X.reshape(-1, 3), end])
        I = np.arange(r * c).reshape(r, c)
        a, b, d, e = I[:-1, :-1].ravel(), I[:-1, 1:].ravel(), I[1:, :-1].ravel(), I[1:, 1:].ravel()
        return P, np.vstack([np.stack([a, d, b], 1), np.stack([b, d, e], 1), np.stack([I[-1, :-1], np.full(c - 1, r * c), I[-1, 1:]], 1)])

    p1, t1 = sheet(Po)
    p2, t2 = sheet(Pi)
    n1, n2 = facing(p1, t1), facing(p2, t2)
    if (n1 * np.vstack([np.repeat(N[:m], len(cols), 0), N[-1:]])).sum() < 0:
        t1, n1 = t1[:, ::-1], -n1
    if (n2 * np.vstack([np.repeat(N[i0:m], len(bk), 0), N[-1:]])).sum() > 0:
        t2, n2 = t2[:, ::-1], -n2
    ke = keep if np.ndim(keep) else (keep, keep)
    kk = ke[0] + (ke[1] - ke[0]) * np.append(np.repeat(s[:m], len(cols)), 1)[:, None]
    if proxy is not None:
        n1 = nrm(n1 * kk + nrm(proxy(p1)) * (1 - kk))
    ch = lambda u, i0=0: np.stack(
        [
            np.ones((m - i0) * len(u) + 1),
            np.append(np.tile((u + 1) / 2, m - i0), 0.5),
            np.append(np.repeat(s[i0:m], len(u)), 1) * tip,
            np.full((m - i0) * len(u) + 1, rnd),
        ],
        1,
    )
    return {
        "p": np.vstack([p1, p2]),
        "n": np.vstack([n1, n2]),
        "t": np.vstack([t1, t2 + len(p1)]),
        "c": np.vstack([ch(cols), ch(bk, i0)]),
        "in": np.concatenate([np.zeros(len(p1)), np.ones(len(p2))]),
    }


def loose(M):
    """Marks strands that hang on a tie (tails, plaits): under a hat they are not pressed flat but move with the tie to `ff_tail`."""
    for m in M:
        m["tail"] = 1
    return M


def facing(P, T):
    g = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
    N = np.zeros_like(P)
    for k in range(3):
        np.add.at(N, T[:, k], g)
    return nrm(N)


def relax(m, a, times=3, keep=0.35):
    """Smooth a number per point along the mesh (every lock and piece stays by itself): no blotches where the triangles are large."""
    T = m["t"]
    E = np.vstack([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]])
    E = np.unique(np.sort(E, 1), axis=0)
    n = np.zeros(len(a))
    np.add.at(n, E.ravel(), 1)
    n = np.maximum(n, 1)
    for _ in range(times):
        s = np.zeros(len(a))
        np.add.at(s, E[:, 0], a[E[:, 1]])
        np.add.at(s, E[:, 1], a[E[:, 0]])
        a = np.where(n > 0, a * keep + s / n * (1 - keep), a)
    return a


def join(M):
    k = np.cumsum([0] + [len(m["p"]) for m in M[:-1]])
    return {
        "p": np.vstack([m["p"] for m in M]),
        "n": np.vstack([m["n"] for m in M]),
        "c": np.vstack([m["c"] for m in M]),
        "t": np.vstack([m["t"] + o for m, o in zip(M, k)]),
        "in": np.concatenate([m.get("in", np.zeros(len(m["p"]))) for m in M]),
        "tail": np.concatenate([np.full(len(m["p"]), float(np.max(m.get("tail", 0)))) for m in M]),
    }


def tree(M):
    M = join(M) if isinstance(M, (list, tuple)) else M
    return BVHTree.FromPolygons(M["p"].tolist(), M["t"].tolist(), all_triangles=True)


_G = math.pi * (3 - 5**0.5)


def occlude(P, N, T, reach=0.10, rays=26, start=0.003, spread=0.92):
    """How much of the open air a point sees (1 = all): rays against the real triangles, near things count more."""
    k = np.arange(rays) + 0.5
    z = np.sqrt(1 - spread * k / rays)
    r = np.sqrt(1 - z * z)
    D = np.stack([r * np.cos(k * _G), r * np.sin(k * _G), z], 1)
    out = np.empty(len(P))
    a = np.where(np.abs(N[:, 1:2]) < 0.9, [[0, 1.0, 0]], [[1.0, 0, 0]])
    X = nrm(np.cross(a, N))
    Y = np.cross(N, X)
    cast = T.ray_cast
    for i in range(len(P)):
        o = P[i] + N[i] * start
        w = D[:, :1] * X[i] + D[:, 1:2] * Y[i] + D[:, 2:] * N[i]
        s = 0.0
        for d in w:
            h = cast(o.tolist(), d.tolist(), reach)[3]
            if h is not None:
                s += 1 - h / reach
        out[i] = 1 - s / rays
    return out


def sdf(a, cell, tris, zone=0, even=False, tip=None, own=0.0, extra=None):
    """A clay shape as mesh with a fixed colour number (zone) in the second channel."""
    m = mesh(a, cell, tris, even=even, dark=0)
    k = len(m["p"])
    c = np.stack([np.ones(k), np.full(k, zone / 15), np.zeros(k), np.full(k, own)], 1)
    if extra:
        c = extra(m["p"], m["n"], c)
    return {"p": m["p"].astype(np.float64), "n": m["n"].astype(np.float64), "t": m["t"].astype(np.int64), "c": c}


def grid(P, zone=0, b=None, own=0.0, close=False, flip=False, n=None):
    """A sheet (rows, columns, 3) as mesh: pleats, collars, ribbons. b: third channel (rows, columns)."""
    P = np.asarray(P, float)
    r, c = P.shape[:2]
    I = np.arange(r * c).reshape(r, c)
    if close:
        I = np.hstack([I, I[:, :1]])
    a, b_, d, e = I[:-1, :-1].ravel(), I[:-1, 1:].ravel(), I[1:, :-1].ravel(), I[1:, 1:].ravel()
    T = np.vstack([np.stack([a, d, b_], 1), np.stack([b_, d, e], 1)])
    T = T[:, ::-1] if flip else T
    X = P.reshape(-1, 3)
    k = len(X)
    g = np.cross(X[T[:, 1]] - X[T[:, 0]], X[T[:, 2]] - X[T[:, 0]])
    T = T[np.linalg.norm(g, axis=1) > 1e-12]
    C = np.stack(
        [
            np.ones(k),
            np.full(k, zone / 15),
            np.zeros(k) if b is None else np.asarray(b, float).reshape(-1),
            np.full(k, own) if np.ndim(own) == 0 else np.asarray(own, float).reshape(-1),
        ],
        1,
    )
    return {"p": X, "n": facing(X, T) if n is None else n, "t": T, "c": C}


def put(m, T=None, d=(0, 0, 0), s=1.0):
    """Turn, scale and move a mesh."""
    T = np.eye(3) if T is None else np.asarray(T, float)
    q = dict(m)
    q["p"] = m["p"] * s @ T.T + np.asarray(d, float)
    q["n"] = m["n"] @ T.T
    return q


def flipx(m):
    q = dict(m)
    q["p"] = m["p"] * [-1, 1, 1]
    q["n"] = m["n"] * [-1, 1, 1]
    q["t"] = m["t"][:, ::-1]
    return q


def done(m):
    return {"p": m["p"].astype(F), "n": nrm(m["n"]).astype(F), "t": m["t"].astype(np.uint32), "c": np.clip(m["c"], 0, 1).astype(F)}


# ---------- cloth ----------
def piece(a, cell, tris, zone=0, pat=0, hide=None, deep=0.004, even=False, b=None, smooth_n=2e-3, drop=None):
    """A clay shape as one piece of cloth: colour number (zone), pattern number (pat). hide: a shape; triangles that lie deeper than `deep` inside it are thrown away before the others are counted.
    b(P, N): third channel; drop(centre of the triangles) -> bool: more to throw away."""
    P, Q = raw_mesh(a, cell)
    P = snap(a, P)
    T = _tri(P, Q)
    if hide is not None:
        d = hide.f(P) < -deep
        T = T[~d[T].all(1)]
    if drop is not None:
        T = T[~drop(P[T].mean(1))]
    use = np.unique(T)
    k = np.full(len(P), -1)
    k[use] = np.arange(len(use))
    P, T = P[use], k[T]
    P, T = fewer(P, T, tris, even)
    P = snap(a, P, 2)
    N = normals(a, P, smooth_n)
    g = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
    T = T[np.linalg.norm(g, axis=1) > 1e-12]
    g = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
    flip = (g * N[T].sum(1)).sum(1) < 0
    T[flip] = T[flip][:, ::-1]
    use = np.unique(T)
    k = np.full(len(P), -1)
    k[use] = np.arange(len(use))
    P, N, T = P[use], N[use], k[T]
    c = np.stack(
        [np.ones(len(P)), np.full(len(P), zone / 15), np.zeros(len(P)) if b is None else np.asarray(b(P, N), float), np.full(len(P), pat / 15)], 1
    )
    return {"p": P.astype(float), "n": N.astype(float), "t": T.astype(np.int64), "c": c}


def onto(poly2, shape, off, zone=0, pat=0, side=-1, step=0.012, on=None, far=0.6):
    """A flat drawing (outline in x, y) laid on a shape from the front (side = -1) or the back (+1): prints, seams, badges. Few triangles, no thickness; `off` above the cloth."""
    import cv2

    A = np.asarray(poly2, float)
    lo, hi = A.min(0), A.max(0)
    n = np.maximum(((hi - lo) / step).astype(int), 0)
    B = []
    for a, b in zip(A, np.roll(A, -1, 0)):
        k = max(1, int(np.linalg.norm(b - a) / step))
        B += [a + (b - a) * i / k for i in range(k)]
    B = np.array(B)
    C = B.astype(np.float32).reshape(-1, 1, 2)
    G = [
        (x, y)
        for x in np.arange(lo[0] + step / 2, hi[0], step)
        for y in np.arange(lo[1] + step / 2, hi[1], step)
        if cv2.pointPolygonTest(C, (float(x), float(y)), True) > step * 0.55
    ]
    V = np.vstack([B, np.array(G).reshape(-1, 2)])
    s = cv2.Subdiv2D((float(lo[0]) - 1, float(lo[1]) - 1, float(hi[0] - lo[0]) + 2, float(hi[1] - lo[1]) + 2))
    ids = {}
    for i, (x, y) in enumerate(V):
        ids[s.insert((float(x), float(y)))] = i
    key = {(round(float(np.float32(x)), 5), round(float(np.float32(y)), 5)): i for i, (x, y) in enumerate(V)}
    T = []
    for t in s.getTriangleList():
        q = [key.get((round(float(t[j]), 5), round(float(t[j + 1]), 5))) for j in (0, 2, 4)]
        if None in q:
            continue
        m = V[q].mean(0)
        if cv2.pointPolygonTest(C, (float(m[0]), float(m[1])), False) >= 0:
            T.append(q)
    P = np.stack([V[:, 0], V[:, 1], np.full(len(V), side * far)], 1)
    D = np.array([0, 0, -side], float)
    for _ in range(40):
        d = shape.f(P.astype(F)).astype(float) - off
        P += D * np.clip(d, -0.05, 0.05)[:, None] * 0.9
    if on is not None:  # lay it on the real triangles, so nothing sinks in
        tr = tree(on)
        for i, p in enumerate(P):
            h = tr.ray_cast((p[0], p[1], side * far), (0, 0, -side), 2 * far)[0]
            if h is not None:
                P[i, 2] = h[2] + side * off
    T = np.array(T)
    N = grad(shape, P)
    g = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
    f = (g * N[T].sum(1)).sum(1) < 0
    T[f] = T[f][:, ::-1]
    return {"p": P, "n": N, "t": T, "c": np.stack([np.ones(len(P)), np.full(len(P), zone / 15), np.zeros(len(P)), np.full(len(P), pat / 15)], 1)}


def star(r=1.0, k=0.48, n=5, c=(0, 0), a0=90, fat=1):
    return [
        (
            c[0] + math.cos(math.radians(a0 + i * 180 / n)) * r * (1 if i % 2 == 0 else k),
            c[1] + math.sin(math.radians(a0 + i * 180 / n)) * r * (1 if i % 2 == 0 else k),
        )
        for i in range(2 * n)
    ]


def soft(poly, r, k=4):
    """Round the corners of an outline."""
    A = np.asarray(poly, float)
    out = []
    for p, a, b in zip(A, np.roll(A, 1, 0), np.roll(A, -1, 0)):
        u, v = a - p, b - p
        e = min(r, np.linalg.norm(u) * 0.45, np.linalg.norm(v) * 0.45)
        q0, q1 = p + u / np.linalg.norm(u) * e, p + v / np.linalg.norm(v) * e
        out += [(1 - t) ** 2 * q0 + 2 * t * (1 - t) * p + t * t * q1 for t in np.linspace(0, 1, k)]
    return np.array(out)


def tube(P, r, n=8, zone=0, pat=0, up=(0, 0, -1), flat=1.0, ends=True, segs=12, b=None):
    """A cord or band along a curve; r one number or several, flat < 1 = flatter along `up` (one arrow, or a function: points -> arrows, for a band that lies on a round body)."""
    D, L = path(P)
    s = np.linspace(0, 1, segs + 1)
    C = np.stack([np.interp(s, np.linspace(0, 1, len(D)), D[:, i]) for i in range(3)], 1)
    W = prof(r, s)
    T = nrm(np.gradient(C, axis=0))
    U = np.asarray(up(C) if callable(up) else np.tile(np.asarray(up, float), (len(C), 1)), float)
    N = nrm(U - (T * U).sum(1, keepdims=True) * T)
    B = np.cross(T, N)
    a = np.linspace(0, 2 * math.pi, n, endpoint=False)
    G = C[:, None] + (np.cos(a)[None, :, None] * B[:, None] + np.sin(a)[None, :, None] * N[:, None] * flat) * W[:, None, None]
    m = grid(G, zone, close=True, own=pat / 15)
    mid = np.repeat(C, n, 0)
    if ends:
        k = len(m["p"])
        m["p"] = np.vstack([m["p"], C[:1], C[-1:]])
        m["n"] = np.vstack([m["n"], -T[:1], T[-1:]])
        m["c"] = np.vstack([m["c"], m["c"][:1], m["c"][-1:]])
        I = np.arange(n)
        J = (I + 1) % n
        o = segs * n
        m["t"] = np.vstack([m["t"], np.stack([np.full(n, k), I, J], 1), np.stack([np.full(n, k + 1), o + J, o + I], 1)])
        mid = np.vstack([mid, C[:1] - T[:1] * 0.01, C[-1:] + T[-1:] * 0.01])
    m["n"] = facing(m["p"], m["t"])
    return outward(m, m["p"] - np.vstack([np.repeat(C, n, 0), C[:1] + T[:1] * 0.01, C[-1:] - T[-1:] * 0.01]) if ends else m["p"] - mid)


def outward(m, d):
    """Turn every triangle so that it looks the way d (one arrow per point) says."""
    P, T = m["p"], m["t"]
    g = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
    f = (g * d[T].sum(1)).sum(1) < 0
    T = T.copy()
    T[f] = T[f][:, ::-1]
    m["t"] = T
    m["n"] = facing(P, T)
    return m


def both(m):
    return [m, flipx(m)]


def lit(m):
    m["lit"] = 1
    return m  # stays bright even in a narrow gap


def under(m, v=0.25):
    m["in"] = np.where(m["in"] == 0, v, m["in"])
    return m  # a lock of the layer below: always darker


def tris(M):
    return sum(len(m["t"]) for m in M)


from clay import _tri


def fan(edge, goal, way, n, h, rows=8, cols=(-1, -0.5, 0, 0.5, 1), ridge=0.45, proxy=None, keep=0.5, rnd=None, wig=0.0, tip=0.0, s0=0.0, pinch=0.012):
    """Hair combed to one place without a gap: `edge` = closed or open line of roots (points), goal = the place where it is tied, way(a, t) -> places on the head from root a to the goal for t in 0..1.
    Every lock is a strip of its own; neighbours share their border exactly. h: height of the ridges along the way."""
    D, _ = path(edge, 40 * n)
    t = np.linspace(0, 1, rows + 1)
    M = []
    L = np.linspace(0, len(D) - 1, n * (len(cols) - 1) + 1)
    W = [way(D[int(round(i))], t) for i in L]
    H = prof(h, t)
    cc = np.array(cols, float)
    f = (1 - ridge) * np.sqrt(np.maximum(1 - cc * cc, 0)) + ridge * (1 - np.abs(cc))
    for i in range(n):
        k = i * (len(cols) - 1)
        G = np.stack(W[k : k + len(cols)], 1)
        N = nrm(proxy(G.reshape(-1, 3))).reshape(G.shape)
        G = G + N * (H[:, None] * f[None])[..., None]
        r = rnd[i] if rnd is not None else (i * 0.618) % 1
        m = grid(G)
        n0 = nrm(proxy(m["p"]))
        m = outward(m, n0)
        m["n"] = nrm(m["n"] * keep + n0 * (1 - keep))
        c = len(cols)
        m["c"] = np.stack([np.ones(len(m["p"])), np.tile((cc + 1) / 2, rows + 1), np.repeat(s0 + (tip - s0) * t, c), np.full(len(m["p"]), r)], 1)
        m["in"] = np.zeros(len(m["p"]))
        M.append(m)
    return M


def spin(profile, n=16, zone=0, pat=0, crease=50, b=None):
    """A turned part: (radius, height) points spun round the y axis. Sharp corners stay sharp, the others are smooth. Exact and cheap: cups, buttons, posts, wheels, lamps."""
    P = np.asarray(profile, float)
    d = np.diff(P, axis=0)
    a = np.degrees(np.arctan2(d[:, 1], d[:, 0]))
    M = []
    i = 0
    A = np.linspace(0, 2 * math.pi, n, endpoint=False)
    for j in range(1, len(P)):
        if j == len(P) - 1 or abs((a[j] - a[j - 1] + 180) % 360 - 180) > crease:
            G = np.array([[(r * math.cos(t), y, r * math.sin(t)) for t in A] for r, y in P[i : j + 1]])
            m = grid(G, zone, None if b is None else np.repeat(np.asarray(b, float)[i : j + 1, None], n, 1), pat / 15, close=True)
            c = P[i : j + 1].mean(0)
            o = np.array(
                [
                    [
                        (
                            -(P[min(q + 1, j), 1] - P[max(q - 1, i), 1]) * -1 * math.cos(t),
                            -(P[min(q + 1, j), 0] - P[max(q - 1, i), 0]),
                            (P[min(q + 1, j), 1] - P[max(q - 1, i), 1]) * math.sin(t),
                        )
                        for t in A
                    ]
                    for q in range(i, j + 1)
                ]
            ).reshape(-1, 3)
            M.append(outward(m, o))
            i = j
    return join(M)


def limb(S, axis, rows, n=14, zone=0, pat=0, cap=(1, 36, 66), b=None, smooth_n=0.010, far=0.13, end=0.80):
    """A sleeve or a leg as even rings on a clay shape: axis = points of the middle line (top to bottom), rows = heights of the rings. Smooth outline with few triangles, and it bends cleanly at the elbow."""
    A = np.asarray(axis, float)[::-1]
    mid = lambda y: np.array([np.interp(y, A[:, 1], A[:, 0]), y, np.interp(y, A[:, 1], A[:, 2])])
    t = np.linspace(0, 2 * math.pi, n, endpoint=False)
    C, D = [], []
    for a in cap:
        a = math.radians(a)
        C += [mid(A[-1, 1])] * n
        D += [(math.sin(a) * math.cos(u), math.cos(a), math.sin(a) * math.sin(u)) for u in t]
    for y in rows:
        C += [mid(y)] * n
        D += [(math.cos(u), 0, math.sin(u)) for u in t]
    C, D = np.array(C), np.array(D)
    r = np.full(len(C), far)
    for _ in range(60):
        r -= np.clip(S.f((C + D * r[:, None]).astype(F)).astype(float), -0.02, 0.02) * 0.9
    P = C + D * r[:, None]
    k = len(cap) + len(rows)
    if end:
        # the edge turns inwards and the end is closed a little deeper inside: nobody looks through a cuff
        P = np.vstack([P, C[-n:] + D[-n:] * r[-n:, None] * end, C[-n:] + D[-n:] * 1e-5 + [0, 0.014, 0]])
        k += 2
    m = grid(P.reshape(k, n, 3), zone, close=True, own=pat / 15)
    o = np.vstack([D, D[-n:] * 0.1 - [0, 1, 0], D[-n:] * 0.1 - [0, 1, 0]]) if end else D
    m = outward(m, o)
    m["n"] = normals(S, P.astype(F), smooth_n).astype(float)
    if end:
        m["n"][-n:] = [0, -1, 0]
    if b is not None:
        m["c"][:, 2] = b(P, m["n"])
    return m


def mend(P, T):
    """Close small holes that the thinning of a mesh leaves: every open edge loop gets a fan of triangles."""
    T = np.asarray(T)
    _, same = np.unique(np.round(P, 5), axis=0, return_index=True)[0:2]
    _, inv = np.unique(np.round(P, 5), axis=0, return_inverse=True)
    T = same[inv.ravel()][T].astype(T.dtype)
    T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]
    e = {}
    for t in T:
        for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])):
            e[(a, b)] = e.get((a, b), 0) + 1
    nxt = {b: a for (a, b) in e if (b, a) not in e}
    more = []
    while nxt:
        a, b = nxt.popitem()
        loop = [a, b]
        while loop[-1] in nxt:
            loop.append(nxt.pop(loop[-1]))
        if loop[-1] == loop[0] and len(loop) < 40:
            loop = loop[:-1]
            more += [(loop[0], loop[i], loop[i + 1]) for i in range(1, len(loop) - 1)]
    return np.vstack([T, np.array(more, dtype=T.dtype).reshape(-1, 3)]) if more else T
