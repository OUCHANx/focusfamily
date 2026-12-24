# Soft shapes for Focusfamily, modelled like clay: every shape is a distance field (a function that says how far a point is from the skin of the shape),
# so shapes melt into each other without seams, clothes are "the body, 1.5 cm larger", and a hat always fits its hair. Only numpy, plus Blender's own
# "decimate" for few triangles (bpy). Space of the app: metres, Y up, the face looks toward -Z, +X is the figure's own right hand side seen from behind.
#
#   from clay import *
#   head = egg((0, 0, 0), (.40, .36, .37)); cheek = mirror(ball((.2, -.12, -.2), .16))
#   skin = blend(head, cheek, k=.12)                          melt together, k = how softly (metres)
#   m = mesh(skin, cell=.012, tris=3600)                      points, normals (exact, from the field), triangles
#   write_glb("head.glb", {"head": m})
import numpy as np, json, struct, math

F = np.float32


def v3(*a):
    return np.array(a[0] if len(a) == 1 else a, dtype=F)


def unit(a):
    a = np.asarray(a, dtype=F)
    n = np.linalg.norm(a, axis=-1, keepdims=True)
    return a / np.maximum(n, 1e-9)


class Shape:
    """f(P): signed distance of the points P (N, 3) to the surface, negative inside; lo, hi: a box that holds the shape."""

    def __init__(s, f, lo, hi):
        s.f, s.lo, s.hi = f, v3(lo), v3(hi)

    def __call__(s, P):
        return s.f(np.asarray(P, dtype=F))

    def near(s, P, room):
        """Like f, but cheap for points far from the shape: they get their distance to the box (a safe lower bound)."""
        q = np.maximum(np.maximum(s.lo - P, P - s.hi), 0)
        far = np.sqrt((q * q).sum(1))
        m = far < room
        if m.all():
            return s.f(P)
        out = far + 1e-3
        if m.any():
            out[m] = s.f(P[m])
        return out

    def __or__(s, o):
        return union(s, o)

    def __sub__(s, o):
        return carve(s, o, 0)

    def __and__(s, o):
        return cut(s, o, 0)


# ---------- basic shapes ----------
def ball(c, r):
    c = v3(c)
    return Shape(lambda P: np.linalg.norm(P - c, axis=1) - r, c - r, c + r)


def egg(c, r, turn=None):
    """Ellipsoid with the half axes r = (x, y, z); turn = 3x3 matrix (rot(...))."""
    c, r = v3(c), v3(r)
    T = None if turn is None else np.asarray(turn, dtype=F)

    def f(P):
        q = P - c
        if T is not None:
            q = q @ T
        a = np.linalg.norm(q / r, axis=1)
        b = np.linalg.norm(q / (r * r), axis=1)
        return a * (a - 1) / np.maximum(b, 1e-6)

    R = r if T is None else np.sqrt(((T * r) ** 2).sum(1))
    return Shape(f, c - R, c + R)


def superegg(c, r, p=2.6, turn=None):
    """Rounded box between an ellipsoid (p = 2) and a box (p large): good for heads, shoes, bags."""
    c, r = v3(c), v3(r)
    T = None if turn is None else np.asarray(turn, dtype=F)
    p = np.broadcast_to(np.asarray(p, dtype=F), (3,))

    def f(P):
        q = P - c
        if T is not None:
            q = q @ T
        u = np.abs(q / r)
        m = p.max()
        g = (u**p).sum(1) ** (1 / m)
        return (g - 1) * r.min()

    R = r if T is None else np.abs(T) @ r
    return Shape(f, c - R, c + R)


def stick(a, b, ra, rb=None):
    """Round stick from a to b with the radii ra and rb (arms, legs, fingers)."""
    a, b = v3(a), v3(b)
    rb = ra if rb is None else rb
    ab = b - a
    L2 = float(ab @ ab)

    def f(P):
        q = P - a
        t = np.clip(q @ ab / L2, 0, 1)
        return np.linalg.norm(q - t[:, None] * ab, axis=1) - (ra + (rb - ra) * t)

    return Shape(f, np.minimum(a - ra, b - rb), np.maximum(a + ra, b + rb))


def block(c, h, r=0.01, turn=None):
    """Box with the half sizes h and round edges r."""
    c, h = v3(c), v3(h)
    T = None if turn is None else np.asarray(turn, dtype=F)
    r = min(r, float(h.min()) * 0.98)
    k = h - r

    def f(P):
        q = P - c
        if T is not None:
            q = q @ T
        q = np.abs(q) - k
        return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - r

    R = h if T is None else np.abs(T) @ h
    return Shape(f, c - R, c + R)


def ring(c, R, r, axis=(0, 1, 0), flat=1.0):
    """Torus round the axis; flat > 1 makes the tube wider along the axis (bands, hems)."""
    c, n = v3(c), unit(v3(axis))

    def f(P):
        q = P - c
        h = q @ n
        w = np.linalg.norm(q - h[:, None] * n, axis=1) - R
        return np.sqrt(w * w + (h / flat) ** 2) - r

    e = R * np.sqrt(np.maximum(1 - n * n, 0)) + r * max(1, flat)
    return Shape(f, c - e, c + e)


def poly(points, r=0.0):
    """2D distance to a closed polygon [(x, y), ...], grown by r (round corners). For prism() and lathe()."""
    A = np.asarray(points, dtype=F)
    B = np.roll(A, -1, 0)

    def f(p):
        d2 = np.full(len(p), 1e9, dtype=F)
        ins = np.zeros(len(p), bool)
        for a, b in zip(A, B):
            e = b - a
            w = p - a
            t = np.clip(w @ e / max(float(e @ e), 1e-12), 0, 1)
            q = w - t[:, None] * e
            d2 = np.minimum(d2, (q * q).sum(1))
            c = (a[1] <= p[:, 1]) != (b[1] <= p[:, 1])
            if abs(e[1]) > 1e-12:
                ins ^= c & (p[:, 0] < a[0] + (p[:, 1] - a[1]) / e[1] * e[0])
        return np.sqrt(d2) * np.where(ins, -1, 1) - r

    return f, A.min(0) - r, A.max(0) + r


def lathe(points, r=0.0, c=(0, 0, 0), sx=1.0, sz=1.0):
    """A closed outline [(radius, y), ...] turned round the Y axis; sx, sz squash it to an oval."""
    g, lo, hi = poly(points, r)
    c = v3(c)
    s = min(sx, sz)
    f = lambda P: g(np.stack([np.sqrt(((P[:, 0] - c[0]) / sx) ** 2 + ((P[:, 2] - c[2]) / sz) ** 2), P[:, 1] - c[1]], 1)) * s
    return Shape(f, c + v3(-hi[0] * sx, lo[1], -hi[0] * sz), c + v3(hi[0] * sx, hi[1], hi[0] * sz))


def prism(points, depth, r=0.01, c=(0, 0, 0), turn=None):
    """A flat outline [(x, y), ...] with the thickness depth along Z and round edges r (stars, hearts, badges, leaves)."""
    g, lo, hi = poly(points, 0)
    c = v3(c)
    T = None if turn is None else np.asarray(turn, dtype=F)
    h = depth / 2 - r

    def f(P):
        q = P - c
        if T is not None:
            q = q @ T
        a = g(q[:, :2])
        b = np.abs(q[:, 2]) - h
        return np.sqrt(np.maximum(a, 0) ** 2 + np.maximum(b, 0) ** 2) + np.minimum(np.maximum(a, b), 0) - r

    m = v3(max(abs(lo[0]), abs(hi[0])) + r, max(abs(lo[1]), abs(hi[1])) + r, depth / 2)
    R = m if T is None else np.abs(T) @ m
    return Shape(f, c - R, c + R)


def curve(points, n=24):
    """Smooth curve (Catmull-Rom) through the points: n + 1 places."""
    P = np.asarray(points, dtype=F)
    if len(P) == 2:
        t = np.linspace(0, 1, n + 1)[:, None]
        return (P[0] * (1 - t) + P[1] * t).astype(F)
    Q = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]])
    out = []
    m = len(P) - 1
    u = np.linspace(0, m, n + 1)
    for x in u:
        i = min(int(x), m - 1)
        t = x - i
        a, b, c, d = Q[i : i + 4]
        out.append(0.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t**3))
    return np.array(out, dtype=F)


def along(values, n):
    """Values given at even places along a curve, smoothly filled up to n + 1 places."""
    v = np.asarray(values, dtype=F)
    if v.ndim == 0:
        return np.full(n + 1, float(v), dtype=F)
    x = np.linspace(0, 1, len(v))
    t = np.linspace(0, 1, n + 1)
    if len(v) < 3:
        return np.interp(t, x, v).astype(F)
    return np.clip(curve(np.stack([v, 0 * v, 0 * v], 1), n)[:, 0], v.min(), v.max())


def lock(points, wide, thick, out=(0, 0, 0), n=20, p=2.0, twist=0.0, ridge=0.0):
    """A lock of hair, a petal, a ribbon, a leaf, a sleeve: a soft band along the curve `points`.
    wide, thick: half width and half thickness, one number or several along the way (the last one is the tip).
    out: a point the flat side turns its back to (the middle of the skull). p: 2 = oval section, 3 = fuller. ridge: 0..1 raises the middle line (a crease of light).
    """
    C = curve(points, n)
    W, H = along(wide, n), along(thick, n)
    T = np.gradient(C, axis=0)
    T = unit(T)
    O = unit(C - v3(out))
    N = unit(O - (O * T).sum(1, keepdims=True) * T)
    B = np.cross(T, N)
    if twist:
        a = np.linspace(0, twist, n + 1)[:, None]
        N, B = (np.cos(a) * N + np.sin(a) * B).astype(F), (np.cos(a) * B - np.sin(a) * N).astype(F)
    A, D = C[:-1], C[1:] - C[:-1]
    L2 = np.maximum((D * D).sum(1), 1e-12)

    def f(P):
        best = np.full(len(P), 1e9, dtype=F)
        at = np.zeros(len(P), dtype=F)
        for i in range(n):
            q = P - A[i]
            t = np.clip(q @ D[i] / L2[i], 0, 1)
            e = q - t[:, None] * D[i]
            d = (e * e).sum(1)
            m = d < best
            best[m] = d[m]
            at[m] = i + t[m]
        i = np.minimum(at.astype(int), n - 1)
        t = (at - i)[:, None]
        mix = lambda X: X[i] * (1 - t) + X[i + 1] * t
        q = P - mix(C)
        w = mix(W[:, None])[:, 0]
        h = mix(H[:, None])[:, 0]
        nn, bb, tt = unit(mix(N)), unit(mix(B)), unit(mix(T))
        u = np.abs((q * bb).sum(1)) / w
        vv = (q * nn).sum(1)
        s = (q * tt).sum(1)
        if ridge:
            h = h * (1 + ridge * np.maximum(0, 1 - u) * (vv > 0))
        v = np.abs(vv) / h
        e = np.abs(s) / np.minimum(w, h * 1.6)
        g = (u**p + v**p + e**p) ** (1 / p)
        return (g - 1) * np.minimum(w, h)

    R = np.maximum(W, H * (1 + ridge)).max()
    return Shape(f, C.min(0) - R, C.max(0) + R)


# ---------- placing ----------
def rot(x=0, y=0, z=0):
    """Matrix for turning by degrees round X, then Y, then Z (columns = the turned axes)."""
    x, y, z = (math.radians(a) for a in (x, y, z))
    cx, sx, cy, sy, cz, sz = math.cos(x), math.sin(x), math.cos(y), math.sin(y), math.cos(z), math.sin(z)
    X = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])
    Y = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
    Z = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    return (Z @ Y @ X).astype(F)


def move(a, d):
    d = v3(d)
    return Shape(lambda P: a.f(P - d), a.lo + d, a.hi + d)


def turn(a, T, c=(0, 0, 0)):
    T = np.asarray(T, dtype=F)
    c = v3(c)
    k = np.array([[x, y, z] for x in (a.lo[0], a.hi[0]) for y in (a.lo[1], a.hi[1]) for z in (a.lo[2], a.hi[2])], dtype=F)
    k = (k - c) @ T.T + c
    return Shape(lambda P: a.f((P - c) @ T + c), k.min(0), k.max(0))


def size(a, s, c=(0, 0, 0)):
    s, c = np.broadcast_to(v3(s) if np.ndim(s) else np.full(3, s, dtype=F), (3,)), v3(c)
    return Shape(lambda P: a.f((P - c) / s + c) * float(s.min()), (a.lo - c) * s + c, (a.hi - c) * s + c)


def mirror(a):
    """The shape and its twin on the other side (x -> -x)."""
    r = max(abs(float(a.lo[0])), abs(float(a.hi[0])))

    def f(P):
        Q = P.copy()
        s = 1 if a.lo[0] + a.hi[0] >= 0 else -1
        Q[:, 0] = np.abs(Q[:, 0]) * s
        return a.f(Q)

    return Shape(f, (-r, a.lo[1], a.lo[2]), (r, a.hi[1], a.hi[2]))


def warp(a, g, room=0.1):
    """Bend the space before asking the shape: g(P) -> P."""
    return Shape(lambda P: a.f(np.asarray(g(P), dtype=F)), a.lo - room, a.hi + room)


# ---------- joining ----------
def union(*S):
    S = [s for s in S if s]

    def f(P):
        d = S[0].near(P, 0.12)
        for s in S[1:]:
            d = np.minimum(d, s.near(P, 0.12))
        return d

    return Shape(f, np.min([s.lo for s in S], 0), np.max([s.hi for s in S], 0))


def _smin(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * 0.25


def blend(*S, k=0.05):
    """Melt the shapes together; k = width of the soft seam in metres."""
    S = [s for s in S if s]
    if k <= 0:
        return union(*S)

    def f(P):
        d = S[0].near(P, k + 0.1)
        for s in S[1:]:
            d = _smin(d, s.near(P, k + 0.1), k)
        return d

    return Shape(f, np.min([s.lo for s in S], 0) - k * 0.25, np.max([s.hi for s in S], 0) + k * 0.25)


def carve(a, b, k=0.0):
    """a without b (k = soft edge)."""
    return Shape((lambda P: np.maximum(a.f(P), -b.near(P, 0.15))) if k <= 0 else (lambda P: -_smin(-a.f(P), b.near(P, k + 0.15), k)), a.lo, a.hi)


def cut(a, b, k=0.0):
    """Only where both are."""
    return Shape(
        (lambda P: np.maximum(a.f(P), b.f(P))) if k <= 0 else (lambda P: -_smin(-a.f(P), -b.f(P), k)), np.maximum(a.lo, b.lo), np.minimum(a.hi, b.hi)
    )


def half(n, d=0.0):
    """Everything on the side against n: points with P.n < d."""
    n = unit(v3(n))
    return Shape(lambda P: P @ n - d, (-9, -9, -9), (9, 9, 9))


def grow(a, d):
    return Shape(lambda P: a.f(P) - d, a.lo - d, a.hi + d)


def skin(a, t, inside=0.0):
    """A layer of the thickness t on the surface of a (cloth); inside = how far it also reaches inward."""
    return Shape(lambda P: np.abs(a.f(P) - (t - inside) / 2) - (t + inside) / 2, a.lo - t, a.hi + t)


def bumpy(a, g, d):
    """Fine relief: g(P) in 0..1 raises the surface by d (knit, fur, bark). d small."""
    return Shape(lambda P: a.f(P) - g(P) * d, a.lo - d, a.hi + d)


# ---------- skin of a shape as triangles ----------
def _corner(V, i, j, k):
    return V[i : V.shape[0] - 1 + i, j : V.shape[1] - 1 + j, k : V.shape[2] - 1 + k]


def normals(a, P, e=2e-3):
    N = np.empty_like(P)
    for i in range(3):
        d = np.zeros(3, dtype=F)
        d[i] = e
        N[:, i] = a.f(P + d) - a.f(P - d)
    return unit(N)


def _slope(a, P, e=2e-3):
    G = np.empty_like(P)
    for i in range(3):
        d = np.zeros(3, dtype=F)
        d[i] = e
        G[:, i] = (a.f(P + d) - a.f(P - d)) / (2 * e)
    return G


def snap(a, P, times=3, most=0.02):
    """Pull points onto the surface."""
    for _ in range(times):
        G = _slope(a, P)
        s = a.f(P) / np.maximum((G * G).sum(1), 0.05)
        P = P - np.clip(s, -most, most)[:, None] * G
    return P


def raw_mesh(a, cell=0.012, room=None):
    """Surface nets on a grid; only the blocks near the surface are looked at."""
    lo, hi = a.lo - 2.5 * cell, a.hi + 2.5 * cell
    n = np.maximum(np.ceil((hi - lo) / cell).astype(int) + 1, 4)
    B = 6
    m = np.ceil((n - 1) / B).astype(int)
    n = m * B + 1
    g = np.stack(np.meshgrid(*[(np.arange(k) + 0.5) * B * cell for k in m], indexing="ij"), -1).reshape(-1, 3).astype(F) + lo
    d = np.concatenate([a.f(g[i : i + 200000]) for i in range(0, len(g), 200000)])
    reach = B * cell * 0.5 * math.sqrt(3) * 1.6 + cell
    act = (np.abs(d) < reach).reshape(m)
    V = np.repeat(np.repeat(np.repeat(np.where(d < 0, -9, 9).astype(F).reshape(m), B, 0), B, 1), B, 2)
    V = np.pad(V, ((0, 1),) * 3, mode="edge")
    mask = np.zeros(n, bool)
    A = np.repeat(np.repeat(np.repeat(act, B, 0), B, 1), B, 2)
    for i in (0, 1):
        for j in (0, 1):
            for k in (0, 1):
                mask[i : n[0] - 1 + i, j : n[1] - 1 + j, k : n[2] - 1 + k] |= A
    I = np.argwhere(mask)
    W = np.empty(len(I), dtype=F)
    for s in range(0, len(I), 300000):
        W[s : s + 300000] = a.f(I[s : s + 300000].astype(F) * cell + lo)
    V[mask] = W
    ins = V < 0
    c = sum(_corner(ins, i, j, k).astype(np.int8) for i in (0, 1) for j in (0, 1) for k in (0, 1))
    live = (c > 0) & (c < 8) & A
    ids = np.full(live.shape, -1, dtype=np.int64)
    cells = np.argwhere(live)
    ids[live] = np.arange(len(cells))
    S = np.zeros((len(cells), 3), dtype=F)
    K = np.zeros(len(cells), dtype=F)
    ci, cj, ck = cells.T
    for ax in range(3):
        o = [x for x in range(3) if x != ax]
        for p in (0, 1):
            for q in (0, 1):
                e0 = np.zeros(3, int)
                e0[o[0]] = p
                e0[o[1]] = q
                e1 = e0.copy()
                e1[ax] = 1
                va = V[ci + e0[0], cj + e0[1], ck + e0[2]]
                vb = V[ci + e1[0], cj + e1[1], ck + e1[2]]
                x = (va < 0) != (vb < 0)
                t = np.where(x, va / np.where(x, va - vb, 1), 0)
                pt = np.tile(e0.astype(F), (len(cells), 1))
                pt[:, ax] = t
                S[x] += pt[x]
                K[x] += 1
    P = (cells + S / np.maximum(K, 1)[:, None]) * cell + lo
    Q = []
    for ax in range(3):
        o = [(ax + 1) % 3, (ax + 2) % 3]
        sl0 = [slice(None)] * 3
        sl1 = [slice(None)] * 3
        sl0[ax] = slice(0, -1)
        sl1[ax] = slice(1, None)
        x = ins[tuple(sl0)] != ins[tuple(sl1)]
        E = np.argwhere(x)
        E = E[(E[:, o[0]] > 0) & (E[:, o[1]] > 0) & (E[:, o[0]] < n[o[0]] - 1) & (E[:, o[1]] < n[o[1]] - 1)]

        def at(du, dv):
            I = E.copy()
            I[:, o[0]] -= du
            I[:, o[1]] -= dv
            return ids[I[:, 0], I[:, 1], I[:, 2]]

        q = np.stack([at(1, 1), at(0, 1), at(0, 0), at(1, 0)], 1)
        f = ins[E[:, 0], E[:, 1], E[:, 2]]
        q[~f] = q[~f][:, ::-1]
        Q.append(q[(q >= 0).all(1)])
    return P.astype(F), np.vstack(Q)


def _tri(P, Q):
    a = np.linalg.norm(P[Q[:, 0]] - P[Q[:, 2]], axis=1) <= np.linalg.norm(P[Q[:, 1]] - P[Q[:, 3]], axis=1)
    return np.vstack([Q[a][:, [0, 1, 2]], Q[a][:, [0, 2, 3]], Q[~a][:, [0, 1, 3]], Q[~a][:, [1, 2, 3]]])


def fewer(P, T, tris, even=False):
    """Blender's decimate: fewer triangles, the shape stays. even = the same left and right."""
    if len(T) <= tris:
        return P, T
    import bpy

    me = bpy.data.meshes.new("d")
    me.from_pydata(P.tolist(), [], T.tolist())
    o = bpy.data.objects.new("d", me)
    bpy.context.scene.collection.objects.link(o)
    md = o.modifiers.new("d", "DECIMATE")
    md.ratio = tris / len(T)
    md.use_collapse_triangulate = True
    if even:
        md.use_symmetry = True
        md.symmetry_axis = "X"
    dg = bpy.context.evaluated_depsgraph_get()
    e = o.evaluated_get(dg)
    m = e.to_mesh()
    m.calc_loop_triangles()
    p = np.empty(len(m.vertices) * 3, dtype=F)
    m.vertices.foreach_get("co", p)
    t = np.empty(len(m.loop_triangles) * 3, dtype=np.int32)
    m.loop_triangles.foreach_get("vertices", t)
    e.to_mesh_clear()
    bpy.data.objects.remove(o)
    bpy.data.meshes.remove(me)
    return p.reshape(-1, 3), t.reshape(-1, 3).astype(np.int64)


def shade(world, P, N, reach=0.10, dark=0.55, steps=6):
    """Soft shade in folds and under chins: 1 = open, down to 1 - dark. `world`: everything that stands near (the whole figure)."""
    a = np.zeros(len(P), dtype=F)
    w = 0
    for i in range(1, steps + 1):
        h = reach * i / steps
        k = 0.75**i
        a += k * np.clip(1 - world.f(P + N * h) / h, 0, 1)
        w += k
    return 1 - dark * np.clip(a / w * 1.15, 0, 1)


def mesh(a, cell=0.012, tris=2000, world=None, paint=None, even=False, dark=0.5, reach=0.1, crease=None):
    """-> {p, n, t, c}: points, normals from the field, triangles, colours (N, 4) in 0..1.
    colour = (shade, second colour, tip, free): what the materials of js/chibi.js read. paint(P, N, shade) may return its own (N, 4)."""
    P, Q = raw_mesh(a, cell)
    P = snap(a, P)
    T = _tri(P, Q)
    P, T = fewer(P, T, tris, even)
    P = snap(a, P, 2)
    N = normals(a, P)
    g = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
    T = T[np.linalg.norm(g, axis=1) > 1e-12]
    use = np.unique(T)
    k = np.full(len(P), -1)
    k[use] = np.arange(len(use))
    P, N, T = P[use], N[use], k[T]
    g = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
    flip = (g * N[T].sum(1)).sum(1) < 0
    T[flip] = T[flip][:, ::-1]
    s = shade(world or a, P, N, reach, dark)
    C = np.stack([s, 0 * s, 0 * s, 0 * s + 1], 1) if paint is None else np.asarray(paint(P, N, s), dtype=F)
    return {"p": P.astype(F), "n": N.astype(F), "t": T.astype(np.uint32), "c": np.clip(C, 0, 1).astype(F)}


def merge(*M):
    k = np.cumsum([0] + [len(m["p"]) for m in M[:-1]])
    return {
        "p": np.vstack([m["p"] for m in M]),
        "n": np.vstack([m["n"] for m in M]),
        "c": np.vstack([m["c"] for m in M]),
        "t": np.vstack([m["t"] + o for m, o in zip(M, k)]).astype(np.uint32),
    }


def write_glb(path, parts, extras=None):
    """parts: {name: mesh}. One node per part, white material with vertex colours; extras: {name: {...}}."""
    j = {
        "asset": {"version": "2.0", "generator": "focusfamily clay"},
        "scene": 0,
        "scenes": [{"nodes": list(range(len(parts)))}],
        "nodes": [],
        "meshes": [],
        "materials": [{"name": "clay", "pbrMetallicRoughness": {"roughnessFactor": 0.8, "metallicFactor": 0}}],
        "accessors": [],
        "bufferViews": [],
        "buffers": [],
    }
    b = bytearray()

    def add(arr, target, kind, comp, norm=False, box=False):
        while len(b) % 4:
            b.append(0)
        j["bufferViews"].append({"buffer": 0, "byteOffset": len(b), "byteLength": arr.nbytes, "target": target})
        b.extend(arr.tobytes())
        a = {"bufferView": len(j["bufferViews"]) - 1, "componentType": comp, "count": len(arr) if kind != "SCALAR" else arr.size, "type": kind}
        if norm:
            a["normalized"] = True
        if box:
            a["min"], a["max"] = arr.min(0).tolist(), arr.max(0).tolist()
        j["accessors"].append(a)
        return len(j["accessors"]) - 1

    for name, m in parts.items():
        at = {
            "POSITION": add(m["p"].astype(F), 34962, "VEC3", 5126, box=True),
            "NORMAL": add(m["n"].astype(F), 34962, "VEC3", 5126),
            "COLOR_0": add((m["c"] * 255 + 0.5).astype(np.uint8), 34962, "VEC4", 5121, norm=True),
        }
        i = add(m["t"].reshape(-1).astype(np.uint32), 34963, "SCALAR", 5125)
        j["meshes"].append({"name": name, "primitives": [{"attributes": at, "indices": i, "material": 0}]})
        nd = {"name": name, "mesh": len(j["meshes"]) - 1}
        if extras and extras.get(name):
            nd["extras"] = extras[name]
        j["nodes"].append(nd)
    while len(b) % 4:
        b.append(0)
    j["buffers"].append({"byteLength": len(b)})
    t = json.dumps(j, separators=(",", ":")).encode()
    t += b" " * (-len(t) % 4)
    with open(path, "wb") as f:
        f.write(struct.pack("<III", 0x46546C67, 2, 28 + len(t) + len(b)))
        f.write(struct.pack("<II", len(t), 0x4E4F534A))
        f.write(t)
        f.write(struct.pack("<II", len(b), 0x004E4942))
        f.write(b)
    return {n: len(m["t"]) for n, m in parts.items()}
