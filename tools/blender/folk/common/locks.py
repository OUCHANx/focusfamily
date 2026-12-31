"""Hairs of the people four heads tall, drawn lock by lock. A hair is a list of locks; build() makes the finished part of it:
   <name>.glb (near), far_<name>.glb, <name>.mask.png, .shade.png, .fringe.png and index/<name>.json (what they are: tools/pack-folk.mjs).

How a hair is thought of
   Shell   the smooth outside of the whole hair: a dome over the head, below it a wall (half width, front, back at some heights) that says where long hair hangs
   lock()  one lock: a way over the shell from the root to the tip, how wide it is, how round. Places are (a, y, out): a = degrees round the head, 0 = face, 90 = her right side (+x), 180 = behind;
           y = height in metres; out = metres above (+) or below (-) the shell. free(x, y, z) is any place in the room, for tips that fly.
           What lies further out covers what lies further in. `lean` lifts one side of a lock over its neighbour and lets the other go under the next one: that is how locks lie like shingles
   comb()  hair combed flat to a tie or away from a parting: one closed surface of panels between ways
   Tail    bound hair that hangs free, a shell of its own for its locks
   A lock is a closed blade: a round top with its own strip in the picture, a flat dark under side whose rims carry the outline.
Everything else is worked out: triangles nobody can see are left out, the picture (soft strands along every lock, dark at the root and where another lock lies above) and the shade on the forehead come from the shape.
Metres, floor y = 0, the face looks to -z, +x is her right hand. Python: bpy, numpy, cv2."""
import json, math, os, struct
import bpy  # noqa: F401  (brings mathutils)
import cv2
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

HEAD, CHEST, TAIL = 4, 2, 25  # bones (js/people/bones.js, the last one: js/people/look.js)
BONES = 26
LOOSE = 1.36  # below this height a loose lock hangs on the bone TAIL


def soft(a, b, x):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


# ---------- the shell ----------
class Shell:
    def __init__(s, wall, c=(0, 1.36, 0.024), r=(0.178, 0.198, 0.176)):
        """wall: rows (y, half width, z of the front, z of the back) from c[1] downwards"""
        s.c, s.r = np.array(c, float), np.array(r, float)
        w = np.array(sorted([(c[1] + 0.02, r[0], c[2] - r[2], c[2] + r[2]), (c[1], r[0], c[2] - r[2], c[2] + r[2]), *wall]), float)
        s.y = np.arange(0.6, c[1] + 0.05, 0.002)
        g = np.exp(-0.5 * (np.arange(-24, 25) / 8.0) ** 2)
        g /= g.sum()
        s.w = [np.convolve(np.pad(np.interp(s.y, w[:, 0], w[:, k]), 24, "edge"), g, "valid") for k in (1, 2, 3)]

    def wall(s, y):
        return [np.interp(y, s.y, k) for k in s.w]

    def f(s, p):
        """about how far outside of the shell a place is"""
        x, y, z = p[..., 0], p[..., 1], p[..., 2] - s.c[2]
        up = y > s.c[1]
        rx, zf, zb = s.wall(np.minimum(y, s.c[1]))
        rz = np.where(z < 0, s.c[2] - zf, zb - s.c[2])
        h = np.where(up, (y - s.c[1]) / s.r[1], 0)
        return (np.sqrt((x / rx) ** 2 + h * h + (z / rz) ** 2 + 1e-12) - 1) * 0.177

    def grad(s, p, e=5e-4):
        return np.stack([(s.f(p + d) - s.f(p - d)) / (2 * e) for d in np.eye(3) * e], -1)

    def put(s, p, out):
        """to the nearest place that lies `out` above the shell"""
        for _ in range(5):
            g = s.grad(p)
            l = np.maximum(np.linalg.norm(g, axis=-1, keepdims=True), 0.25)
            p = p + g / l * ((out - s.f(p))[..., None] / l)
        return p

    def out(s, p):
        g = np.linalg.norm(s.grad(p), axis=-1)
        return s.f(p) / np.maximum(g, 0.25)

    def at(s, a, y, out=0.0):
        a = math.radians(a)
        k = math.sqrt(max(0.0, 1 - ((y - s.c[1]) / s.r[1]) ** 2)) if y > s.c[1] else 1.0
        rx, zf, zb = s.wall(min(y, s.c[1]))
        rz = s.c[2] - zf if math.cos(a) > 0 else zb - s.c[2]
        return s.put(np.array([[math.sin(a) * rx * k, y, s.c[2] - math.cos(a) * rz * k]]), np.array([out]))[0]


    def top(s, x, z, out=0.0):
        """a place on the dome, looked at from above -> (a, y, out)"""
        u, v = x / s.r[0], (z - s.c[2]) / s.r[2]
        return (math.degrees(math.atan2(u, -v)), s.c[1] + s.r[1] * math.sqrt(max(0, 1 - u * u - v * v)), out)


class Tail(Shell):
    """bound hair that hangs free: a round body along a curved middle line. Its locks say lock([(a, t, out), ...], on=the tail): a = degrees round it, 0 = the side towards the head, 90 = her right, 180 = outside; t = 0..1 along it"""

    def __init__(s, line, tie=0.09):
        """line: places (x, y, z, radius) from the head to the end; tie: share of it where it is bound. The whole tail with its tie goes under the edge of a hat as one piece (bone TAIL)"""
        s.p, s.long = even(spline(line, 600), 220)
        s.C, s.R = s.p[:, :3], s.p[:, 3]
        s.tie = s.C[int(round(tie * (len(s.C) - 1)))]
        s.T = unit(np.gradient(s.C, axis=0))
        # the direction "towards the head" is carried along without any turn round the line: in a bend that also goes sideways the locks run straight on and do not fold
        s.In = np.repeat(unit(np.cross([1.0, 0, 0], s.T[0]))[None], len(s.T), 0)
        for i in range(1, len(s.T)):
            s.In[i] = unit(s.In[i - 1] - s.T[i] * (s.In[i - 1] @ s.T[i]))
        s.Side = np.cross(s.T, s.In)
        s.Side *= np.sign(s.Side[0, 0])

    def f(s, p):
        q = p.reshape(-1, 3)
        i = np.argmin(((q[:, None] - s.C[None]) ** 2).sum(-1), 1)
        step = s.long / (len(s.C) - 1)
        k = np.clip(((q - s.C[i]) * s.T[i]).sum(1), -step, step)
        r = np.interp(i + k / step, np.arange(len(s.R)), s.R)
        return (np.linalg.norm(q - s.C[i] - s.T[i] * k[:, None], axis=1) - r).reshape(p.shape[:-1])

    def at(s, a, t, out=0.0):
        a, i = math.radians(a), t * (len(s.C) - 1)
        g = lambda v: np.array([np.interp(i, np.arange(len(v)), v[:, k]) for k in range(3)])
        return g(s.C) + (math.cos(a) * g(s.In) + math.sin(a) * g(s.Side)) * (np.interp(i, np.arange(len(s.R)), s.R) + out)


# ---------- one lock ----------
def free(x, y, z):
    return ("free", x, y, z)


def lock(way, wide, *, root=0.35, at=0.5, tip=2.6, bulge=0.007, ridge=0.0, lean=0.0, hook=0.0, turn=0.0, rows=11, cols=4, far=False, strands=4, dark=0.0, calm=0.6, paint=1.0, on=None, loose=False):
    """way: places from the root to the tip · wide: width in metres where it is widest (share `at` of its length), `root` = share of it at the root · tip: small = long thin point, large = stays wide and ends quickly
    bulge: how round (m), or (root, middle, tip) · ridge: -1..1 where the back of the blade lies · lean: metres by which the +a side is lifted over the neighbour (little at the crown, all of it below)
          or (root, middle, tip) · on: the Tail it belongs to, when it is not on the head
    hook: metres by which the tip swings to the +a side, like a comma · turn: degrees by which the tip is turned round its own way
    paint: how strongly the roundness is painted · calm: 0..1 how far the light takes it for a part of the smooth shell (at the root always: there a lock comes out of the hair below it without an edge)
    loose: True = hangs before the shoulder: under a hood, which would cut it, its lower part goes away · "hood" = the same for a hair with a tie: it stays where it is when tie and tail slide down under a hat
    far: True or a number of rows = this lock stands away from the head: the simple shape draws it by itself (all other locks become one mantle there, a Tail becomes a tube), None = too fine for the simple shape, left out there · dark: 0..1 a lock of the lower layer"""
    return dict(way=way, wide=wide, root=root, at=at, tip=tip, bulge=bulge, ridge=ridge, lean=lean, hook=hook, turn=turn, rows=rows, cols=cols, far=far, strands=strands, dark=dark, calm=calm, paint=paint, on=on, loose=loose)


def mirror(l, **more):
    """the same lock on the other side of the head"""
    o = dict(l)
    o["way"] = [("free", -p[1], *p[2:]) if p[0] == "free" else (-p[0], *p[1:]) for p in l["way"]]
    for k in ("ridge", "lean", "turn", "hook"):
        o[k] = tuple(-v for v in l[k]) if isinstance(l[k], tuple) else -l[k]
    o.update(more)
    return o


def spline(P, n):
    """a smooth way through all points (Catmull-Rom, the steps by the distance of the points) -> n points, share along the way of each"""
    P = np.asarray(P, float)
    k = np.concatenate([[0], np.cumsum(np.maximum(np.linalg.norm(np.diff(P[:, :3], axis=0), axis=1), 1e-4) ** 0.5)])
    m = np.zeros_like(P)
    d = np.diff(P, axis=0) / np.diff(k)[:, None]
    m[1:-1] = (d[:-1] * np.diff(k)[1:, None] + d[1:] * np.diff(k)[:-1, None]) / (k[2:] - k[:-2])[:, None]
    m[0], m[-1] = 1.5 * d[0] - 0.5 * m[1], 1.5 * d[-1] - 0.5 * m[-2]
    t = np.linspace(0, k[-1], n)
    i = np.clip(np.searchsorted(k, t, "right") - 1, 0, len(P) - 2)
    h = (k[i + 1] - k[i])[:, None]
    u = ((t - k[i]) / h[:, 0])[:, None]
    return (2 * u**3 - 3 * u**2 + 1) * P[i] + (u**3 - 2 * u**2 + u) * h * m[i] + (3 * u**2 - 2 * u**3) * P[i + 1] + (u**3 - u**2) * h * m[i + 1]


def even(P, n):
    """n points in even steps along a way; more columns go along"""
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P[:, :3], axis=0), axis=1))])
    t = np.linspace(0, s[-1], n)
    return np.stack([np.interp(t, s, P[:, k]) for k in range(P.shape[1])], 1), s[-1]


class Blade:
    """a lock as a surface: place(t, x) with t 0..1 from root to tip, x -1..1 across"""

    M = 121

    def __init__(s, l, sh):
        s.l, s.sh = l, sh
        rows = []
        for p in l["way"]:
            if p[0] == "free":
                q = np.array(p[1:], float)
                rows.append([*q, float(sh.out(q[None])[0]), 0.0])
            else:
                rows.append([*sh.at(*p[:3]), p[2] if len(p) > 2 else 0.0, 1.0])
        P = spline(rows, 400)
        hug = np.clip(P[:, 4:5], 0, 1)
        P[:, :3] += hug * (sh.put(P[:, :3], P[:, 3]) - P[:, :3])
        if l["hook"]:
            G = unit(sh.grad(P[:, :3]))
            P[:, :3] += np.cross(unit(np.gradient(P[:, :3], axis=0)), G) * (l["hook"] * np.clip((np.linspace(0, 1, len(P)) - 0.62) / 0.38, 0, 1) ** 2)[:, None]
            P[:, :3] += hug * (sh.put(P[:, :3], P[:, 3]) - P[:, :3])
        P, s.long = even(P, s.M)
        s.P, s.o, s.hug = P[:, :3], P[:, 3], np.clip(P[:, 4], 0, 1)
        T = unit(np.gradient(s.P, axis=0))
        N = np.zeros_like(T)
        last = None
        G = unit(sh.grad(s.P))
        for i in range(s.M):
            n = G[i] - T[i] * (G[i] @ T[i])
            k = soft(0.15, 0.5, np.linalg.norm(n))
            n = n / max(np.linalg.norm(n), 1e-6)
            if last is not None:
                q = unit(last - T[i] * (last @ T[i]))
                n = unit(n * k + q * (1 - k)) if n @ q > -0.2 else q
            N[i] = last = n
        s.T, s.N, s.B = T, N, np.cross(T, N)
        s.t = np.linspace(0, 1, s.M)
        w = l["wide"] / 2
        at, u = l["at"], np.clip((s.t - l["at"]) / (1 - l["at"]), 0, 1)
        s.w = w * np.where(s.t < at, l["root"] + (1 - l["root"]) * np.sin(np.clip(s.t / at, 0, 1) * np.pi / 2) ** 1.2, (1 - u ** l["tip"]) ** 0.92)
        b = l["bulge"]
        b = b if isinstance(b, (tuple, list)) else (b * 0.35, b, b * 0.9)
        s.b = np.interp(s.t, [0, 0.5, 0.88, 1], [b[0], b[1], b[2], b[2] * 0.4])
        e = l["lean"]
        s.lean = np.interp(s.t, [0, 0.5, 1], e) if isinstance(e, tuple) else e * np.interp(s.t, [0, 0.25, 0.6, 1], [0.2, 0.45, 1, 1.1])
        s.turn = math.radians(1) * l["turn"] * soft(0.45, 1, s.t)

    def place(s, t, x):
        """t (n,), x (m,) -> (n, m, 3)"""
        g = lambda a: np.stack([np.interp(t, s.t, a[:, k]) for k in range(3)], -1)
        v = lambda a: np.interp(t, s.t, a)
        c, B, N = g(s.P), unit(g(s.B)), unit(g(s.N))
        a = v(s.turn)[:, None]
        B, N = B * np.cos(a) + N * np.sin(a), N * np.cos(a) - B * np.sin(a)
        r = s.l["ridge"]
        q = np.where(x > r, (x - r) / (1 - r), (x - r) / (1 + r))
        w, b, hug = v(s.w), v(s.b), v(s.hug)
        round_ = b[:, None] * (0.62 - np.abs(q)[None] ** 1.9) * np.minimum(1, w / max(s.w.max() * 0.35, 1e-6))[:, None]
        h = round_ + x[None] * (v(s.lean) * np.minimum(1, w / s.w.max()))[:, None]
        p = c[:, None] + B[:, None] * (x[None] * w[:, None])[..., None]
        on = s.sh.put(p, v(s.o)[:, None] + h)
        off = p + N[:, None] * h[..., None]
        k = hug[:, None, None] * soft(0.25, 1.0, np.cos(a))[..., None]
        return off + (on - off) * k

    def normal(s, t, x):
        """from the shape itself, then partly from the shell: calm light"""
        e, d = 0.012, 0.06
        u = s.place(np.clip(t + e, 0, 0.995), x) - s.place(np.clip(t - e, 0, 0.995), x)
        n = np.zeros((len(t), len(x), 3))
        for j, q in enumerate(x):
            r = s.place(np.minimum(t, 0.985), np.array([max(q - d, -1), min(q + d, 1)]))
            n[:, j] = np.cross(r[:, 1] - r[:, 0], u[:, j])
        n = unit(n)
        g = unit(s.sh.grad(s.place(t, x)))
        k = s.l["calm"]
        k = np.maximum(k, 1 - soft(0.0, 0.34, t))[:, None] if "to" not in s.l else k
        k = (k * soft(-0.1, 0.6, (n * g).sum(-1)))[..., None]
        return unit(n * (1 - k) + g * k), n

    def rows(s, n):
        """n + 1 rows, closer where the way bends or the lock gets narrow quickly"""
        T = unit(np.gradient(s.P, axis=0))
        bend = np.linalg.norm(np.gradient(T, axis=0), axis=1)
        thin = np.abs(np.gradient(np.gradient(s.w))) * 260
        d = 1 / s.M + 0.55 * bend / max(bend.sum(), 0.6) + 0.35 * thin / max(thin.sum(), 1e-6)
        c = np.concatenate([[0], np.cumsum((d[1:] + d[:-1]) / 2)])
        return np.interp(np.linspace(0, c[-1], n + 1), c, s.t)


class Panel(Blade):
    """a piece of combed hair between two ways (way and to). Neighbours share the way between them, so that the surface is closed; only the ends are free and pointed"""

    ROWS = (0.72, 0.80, 0.87, 0.94, 1.0)  # the last rows are the same for all panels: neighbours share their corners

    def __init__(s, l, sh):
        a, b = (Blade({**l, "way": w, "hook": 0, "lean": 0.0}, sh) for w in (l["way"], l["to"]))
        s.l, s.sh, s.a, s.b_ = l, sh, a, b
        s.t = a.t
        s.P = sh.put((a.P + b.P) / 2, (a.o + b.o) / 2)
        s.o, s.long = (a.o + b.o) / 2, (a.long + b.long) / 2
        s.T = unit(np.gradient(s.P, axis=0))
        g = unit(sh.grad(s.P))
        s.N = unit(g - s.T * (g * s.T).sum(1)[:, None])
        s.B = np.cross(s.T, s.N)
        u = np.clip((s.t - l["free"]) / (1 - l["free"]), 0, 1)
        s.s = (1 - u ** l["tip"]) ** 0.92
        s.w = np.linalg.norm(a.P - b.P, axis=1) / 2 * s.s
        # is `way` on the -1 side or on the +1 side?
        s.flip = ((b.P - a.P) * s.B).sum() < 0

    def place(s, t, x):
        g = lambda v: np.stack([np.interp(t, s.t, v[:, k]) for k in range(3)], -1)[:, None]
        k = (np.interp(t, s.t, s.s)[:, None] * x[None] * (-1 if s.flip else 1) + 1) / 2
        o = np.interp(t, s.t, s.a.o)[:, None] * (1 - k) + np.interp(t, s.t, s.b_.o)[:, None] * k
        b = s.l["bulge"]
        b = b if isinstance(b, (tuple, list)) else (0.0, b, b)
        o = o + np.interp(t, [0, 0.35, 1], b)[:, None] * (1 - np.abs(2 * k - 1) ** 1.7)
        return s.sh.put(g(s.a.P) * (1 - k[..., None]) + g(s.b_.P) * k[..., None], o)

    def rows(s, n):
        return np.concatenate([np.linspace(0, s.ROWS[0], n - 3), s.ROWS[1:]])


def comb(ways, *, closed=True, free=0.72, **words):
    """hair combed flat: panels between neighbouring ways (from the tie or the parting to the edge of the hair)
    free: share of the length from which an end gets narrow (0.72 = long points, 0.98 = a closed edge; one number or one for each panel) · bulge: how high each panel is arched between its two ways (tie, middle, edge): the ridges of combed hair
    other words: rows, cols, strands, tip, paint, ... as for a lock"""
    n = len(ways) if closed else len(ways) - 1
    free = free if isinstance(free, (list, tuple)) else [free] * n
    return [{**lock(ways[i], 0.1, **{"calm": 0.75, "bulge": 0.0, **words}), "to": ways[(i + 1) % len(ways)], "free": free[i]} for i in range(n)]


def stay(W, q):
    """loose = "hood": back on the head, only a trace of the bone TAIL is left (less than 6 of 255 would be dropped by tools/pack-folk.mjs), that is enough to go away under a hood (ffLoad in js/people/look.js)"""
    W[q, HEAD], W[q, TAIL] = W[q, TAIL] - 0.03, 0.03


# ---------- files ----------
def write(f, P, N, I, W, U=None, C=None, name="part"):
    """a plain .glb with one mesh (the 4 strongest bones of every corner)"""
    B, views, acc, attr = bytearray(), [], [], {}

    def put(a, ty, target=34962, **k):
        while len(B) % 4:
            B.append(0)
        views.append({"buffer": 0, "byteOffset": len(B), "byteLength": a.nbytes, "target": target})
        B.extend(a.tobytes())
        acc.append({"bufferView": len(views) - 1, "componentType": {"f": 5126, "I": 5125, "B": 5121}[a.dtype.char], "count": len(a), "type": ty, **k})
        return len(acc) - 1

    P = P.astype(np.float32)
    attr["POSITION"] = put(P, "VEC3", min=P.min(0).tolist(), max=P.max(0).tolist())
    attr["NORMAL"] = put(N.astype(np.float32), "VEC3")
    if U is not None:
        attr["TEXCOORD_0"] = put(U.astype(np.float32), "VEC2")
    o = np.argsort(-W, 1)[:, :4]
    q = np.round(np.take_along_axis(W, o, 1) * 255).astype(int)
    q[:, 0] += 255 - q.sum(1)
    o[q == 0] = 0
    attr["JOINTS_0"], attr["WEIGHTS_0"] = put(o.astype(np.uint8), "VEC4"), put(q.astype(np.uint8), "VEC4", normalized=True)
    if C is not None:
        attr["COLOR_0"] = put(C.astype(np.uint8), "VEC4", normalized=True)
    ix = put(I.astype(np.uint32).ravel(), "SCALAR", 34963)
    while len(B) % 4:
        B.append(0)
    J = {"asset": {"version": "2.0"}, "scene": 0, "scenes": [{"nodes": [0]}], "nodes": [{"mesh": 0, "name": name}], "meshes": [{"primitives": [{"attributes": attr, "indices": ix}]}], "buffers": [{"byteLength": len(B)}], "bufferViews": views, "accessors": acc}
    j = json.dumps(J, separators=(",", ":")).encode()
    j += b" " * (-len(j) % 4)
    open(f, "wb").write(struct.pack("<III", 0x46546C67, 2, 28 + len(j) + len(B)) + struct.pack("<II", len(j), 0x4E4F534A) + j + struct.pack("<II", len(B), 0x4E4942) + bytes(B))


def places(f):
    """places and triangles of a plain .glb"""
    b = open(f, "rb").read()
    n = struct.unpack("<I", b[12:16])[0]
    J, o = json.loads(b[20 : 20 + n]), 28 + n
    p = J["meshes"][0]["primitives"][0]

    def get(i):
        a, k = J["accessors"][i], {"SCALAR": 1, "VEC3": 3}
        v = J["bufferViews"][a["bufferView"]]
        return np.frombuffer(b, {5126: "<f4", 5125: "<u4", 5123: "<u2"}[a["componentType"]], a["count"] * k[a["type"]], o + v.get("byteOffset", 0) + a.get("byteOffset", 0)).reshape(-1, k[a["type"]])

    return get(p["attributes"]["POSITION"]).astype(float), get(p["indices"]).reshape(-1, 3).astype(int)


def tree(P, I):
    return BVHTree.FromPolygons([tuple(p) for p in P], [tuple(int(k) for k in t) for t in I])


def ball(n):
    """n directions, evenly over a ball"""
    i = np.arange(n) + 0.5
    y, a = 1 - 2 * i / n, i * math.pi * (1 + 5**0.5)
    r = np.sqrt(1 - y * y)
    return np.stack([np.cos(a) * r, y, np.sin(a) * r], 1)


# ---------- the whole hair ----------
def cap(sh, low, rows=5, spokes=16, out=-0.016):
    """what lies below all locks, so that no skin shows. low(a) = height of its edge at a (degrees)"""
    P, I = [sh.at(0, sh.c[1] + sh.r[1] - 1e-4, out)], []
    for r in range(1, rows + 1):
        for k in range(spokes):
            a = 360 * k / spokes
            top, y = sh.c[1] + sh.r[1], low((a + 180) % 360 - 180)
            g = r / rows
            e = math.acos(np.clip((max(y, sh.c[1]) - sh.c[1]) / sh.r[1], -1, 1)) + max(0, sh.c[1] - y) / 0.177
            e *= g
            h = sh.c[1] + sh.r[1] * math.cos(e) if e < math.pi / 2 else sh.c[1] - (e - math.pi / 2) * 0.177
            P.append(sh.at(a, min(h, top - 1e-4), out))
    n = lambda r, k: 1 + (r - 1) * spokes + k % spokes
    for k in range(spokes):
        I.append((0, n(1, k), n(1, k + 1)))
        for r in range(1, rows):
            I += [(n(r, k), n(r + 1, k), n(r + 1, k + 1)), (n(r, k), n(r + 1, k + 1), n(r, k + 1))]
    return np.array(P), np.array(I)[:, [0, 2, 1]]


def lining(sh, a0, top, hem, out=-0.020, cols=22, rows=5):
    """the inside of long hair, as it is seen past the cheeks and the neck: one closed, calm surface that looks inwards and covers the under sides of all locks.
    a0: degrees where it begins beside the face · top: height of its upper edge · hem(a): height of its lower edge (end it 3 cm above the tips) · out: metres above the shell, a number or out(y)"""
    A = np.linspace(a0, 360 - a0, cols + 1)
    P = np.array([sh.at(a, y, out(y) if callable(out) else out) for a in A for y in np.linspace(top, hem(a if a <= 180 else a - 360), rows + 1)])
    # soft normals, a little downwards: no light from above falls in, so it is one even dark tone
    N = unit(-unit(sh.grad(P)) + np.array([0, -0.8, 0]))
    w = rows + 1
    I = np.array([k for a in range(cols) for b in range(rows) for k in ((a * w + b, a * w + b + 1, (a + 1) * w + b), (a * w + b + 1, (a + 1) * w + b + 1, (a + 1) * w + b))])
    if (np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]) * N[I[:, 0]]).sum() < 0:
        I = I[:, [0, 2, 1]]
    # place in its picture: along = height, across = from beside the face to behind the neck
    U = np.stack([(top - P[:, 1]) / max(top - P[:, 1].min(), 1e-6), np.repeat(1 - np.abs(A - 180) / (180 - a0), w)], 1)
    return P, N, I, U


def shelves(sizes, S, gap=4):
    """rectangles (w, h) side by side in a square -> places, or None when they do not fit"""
    at, x, y, high = [None] * len(sizes), gap // 2, gap // 2, 0
    for i in sorted(range(len(sizes)), key=lambda i: -sizes[i][1]):
        w, h = sizes[i]
        if x + w + gap // 2 > S:
            x, y, high = gap // 2, y + high + gap, 0
        if y + h + gap // 2 > S or w + gap > S:
            return None
        at[i] = (x, y)
        x, high = x + w + gap, max(high, h)
    return at


def noise(rng, n, k):
    """a soft line of n numbers with about k waves, -1..1"""
    v = rng.uniform(-1, 1, k + 3)
    x = np.linspace(0, k, n)
    i = x.astype(int)
    f = x - i
    f = f * f * (3 - 2 * f)
    return v[i] * (1 - f) + v[i + 1] * f


def build(name, sh, locks, out, *, low, weights, size=512, ears=None, cover=(), inside=None, limit=4200, seed=3, far=None, under=(0.50, 0.56, 0.72)):
    """locks -> the finished part in the folder `out`. low: edge of the cap · weights(p) = share of the chest · cover: other parts (names in `out`) that may hide triangles · ears 0: hair hangs over them · inside: words of lining(), for long hair · far: words of simple() · under: how light the under sides of the locks are painted (root, middle, tip)"""
    rng = np.random.default_rng(seed)
    blades = [l.get("form", Panel if "to" in l else Blade)(l, l["on"] or sh) for l in locks]  # form: a lock with a shape of its own (waves.py)
    hP, hI = places(os.path.join(out, "head.glb"))
    # shape: top and under side of every lock
    V, F, own = [], [], []  # places; triangles; (lock, "top" | "under", t, x)
    tops, n = [], 0
    for k, b in enumerate(blades):
        l = b.l
        t, x = b.rows(l["rows"]), np.linspace(-1, 1, l["cols"] + 1)
        if l["ridge"]:
            x = np.interp(np.linspace(-1, 1, len(x)), [-1, 0, 1], [-1, l["ridge"], 1])
        p, m = b.place(t, x), len(x)
        nl, _ = b.normal(t, x)
        T = np.stack([np.interp(t, b.t, b.T[:, c]) for c in range(3)], -1)
        P = np.concatenate([p[:-1].reshape(-1, 3), p[-1].mean(0)[None]])
        N = np.concatenate([nl[:-1].reshape(-1, 3), unit(nl[-1].mean(0))[None]])
        uv = np.concatenate([np.stack(np.meshgrid(t[:-1], (x + 1) / 2, indexing="ij"), -1).reshape(-1, 2), [[1, 0.5]]])
        r = len(t) - 1
        I = [q for i in range(r - 1) for j in range(m - 1) for q in ((i * m + j, i * m + j + 1, (i + 1) * m + j), (i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j))]
        I += [((r - 1) * m + j, (r - 1) * m + j + 1, r * m) for j in range(m - 1)]
        tops.append((n, r, m, t, x))
        # under side: from rim to rim, its normals look to the sides, so that the line goes round the lock
        z = int(np.searchsorted(t, l["free"] - 0.1)) if "to" in l else 0  # a panel needs it only at its free end
        r, t_, p = r - z, t[z:], p[z:]
        a, c = p[:-1, 0], p[:-1, -1]
        side = unit(c - a + 1e-9)
        nn = unit(np.stack([np.interp(t_[:-1], b.t, b.N[:, q]) for q in range(3)], -1))
        P2 = np.concatenate([np.stack([a, c], 1).reshape(-1, 3), p[-1].mean(0)[None]])
        N2 = np.concatenate([np.stack([unit(-side - nn * 0.45), unit(side - nn * 0.45)], 1).reshape(-1, 3), T[-1][None]])
        uv2 = np.concatenate([np.stack([np.repeat(t_[:-1], 2), np.tile([0.0, 1.0], r)], 1), [[1, 0.5]]])
        I2 = [q for i in range(r - 1) for q in ((2 * i, 2 * i + 2, 2 * i + 1), (2 * i + 1, 2 * i + 2, 2 * i + 3))] + [(2 * r - 2, 2 * r, 2 * r - 1)]
        for PP, NN, UU, II, w in ((P, N, uv, I, 0), (P2, N2, uv2, I2, 1)):
            if w and l.get("bare"):  # no under side: it lies deep in the hair and has no line round it
                continue
            V.append((PP, NN, UU, np.full(len(PP), k), np.full(len(PP), w)))
            F.append(np.array(II) + n)
            n += len(PP)
    cP, cI = cap(sh, low)
    V.append((cP, unit(sh.grad(cP)), np.tile([[0.3, 0.5]], (len(cP), 1)), np.full(len(cP), -1), np.full(len(cP), 2)))
    F.append(cI + n)
    n += len(cP)
    if inside:
        lP, lN, lI, lU = lining(sh, **inside)
        V.append((lP, lN, lU, np.full(len(lP), -2), np.full(len(lP), 3)))
        F.append(lI + n)
    P, N, U0, K, side = (np.concatenate([v[i] for v in V]) for i in range(5))
    I = np.concatenate(F)
    # what nobody can see goes: rays from every corner and every middle of a triangle to all sides
    more = [places(os.path.join(out, c + ".glb")) for c in ("head", *cover)]
    allP, allI = [P], [I]
    m = len(P)
    for p, i in more:
        allP.append(p)
        allI.append(i + m)
        m += len(p)
    T_ = tree(np.concatenate(allP), np.concatenate(allI))
    D = ball(90)

    def open_(p, nrm, least=0.0):
        """how much of the space before a place is free (0..1), over the directions that lie more than `least` along nrm"""
        d = D[D @ nrm > least]
        o = Vector(p)
        return sum(T_.ray_cast(o, Vector(q))[0] is None for q in d) / max(len(d), 1)

    fn = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]])
    area = np.linalg.norm(fn, axis=1) / 2
    fn = unit(fn)
    keep = area > 1e-9
    for q in np.flatnonzero(keep):
        if K[I[q, 0]] >= 0 and side[I[q, 0]] == 0 and blades[K[I[q, 0]]].l.get("all"):  # a calm surface below curls (waves.py): it is seen through many small gaps
            continue
        t = P[I[q]]
        mid = t.mean(0)
        see = 0
        for s in (mid, *(mid * 0.2 + t * 0.8), *((t + t[[1, 2, 0]]) / 2 * 0.8 + mid * 0.2)):
            see = max(see, open_(s + fn[q] * 0.0008, fn[q], 0.05))
            if see > 0.03:
                break
        # an under side also stays where one of its rims is an edge that can be seen
        if side[I[q, 0]] == 1 and see <= 0.03:
            for a, c in ((0, 1), (1, 2), (2, 0)):
                s = (t[a] + t[c]) / 2
                see = max(see, open_(s + unit(N[I[q, a]] + N[I[q, c]]) * 0.0045, unit(N[I[q, a]] + N[I[q, c]]), -0.3))
        keep[q] = see > 0.03
    print(name, "triangles", len(I), "seen", int(keep.sum()), "(top %d, under %d, cap %d, lining %d)" % tuple((keep & (side[I[:, 0]] == w)).sum() for w in range(4)))
    I = I[keep]
    # the picture: one strip a lock, a small one for all under sides and the cap
    dens = 1.0
    while True:
        px = [(max(10, int(round((b.w.max() * 2 + 0.006) * 900 * dens))), max(18, int(round(b.long * 330 * dens)))) for b in blades] + [(28, 96), (40, 40)]
        at = shelves(px, size)
        if at:
            break
        dens *= 0.985
    print("  %.1f points a cm across, %.1f along, picture used %.0f %%" % (9 * dens, 3.3 * dens, 100 * sum(w * h for w, h in px) / size**2))
    shade = np.full((size, size), 0.7, np.float32)
    flat = np.zeros((size, size), np.uint8)  # where the hair is combed or bound: there no strands of the shader run down from the crown
    UV = np.zeros((len(P), 2))
    fine = []
    for k, b in enumerate(blades):
        l, (w, h), (x0, y0) = b.l, px[k], at[k]
        # how much lies above: near things narrow and strong, far ones wide and weak
        gt, gx = np.linspace(0.004, 0.99, max(9, int(b.long / 0.014))), np.linspace(-0.97, 0.97, max(7, int(b.w.max() * 2 / 0.0055)))
        p = b.place(gt, gx)
        nl, ng = b.normal(gt, gx)
        occ = np.zeros(p.shape[:2])
        for i in range(p.shape[0]):
            for j in range(p.shape[1]):
                g = ng[i, j]
                o = Vector(p[i, j] + g * 0.0022)
                s = c = 0.0
                for d in D:
                    f = d @ g
                    if f < 0.12:
                        continue
                    f = f * (1.25 if d[1] > 0 else 0.75)
                    c += f
                    hit = T_.ray_cast(o, Vector(d), 0.05)
                    if hit[0] is not None:
                        s += f * (1 - hit[3] / 0.05) ** 0.7
                occ[i, j] = s / c
        occ = cv2.GaussianBlur(occ.astype(np.float32), (3, 3), 0.7)
        fine.append((gt, gx, p, occ))
        # strands
        M = 3
        u = (np.arange(-M, w + M) + 0.5) / w
        v = (np.arange(-M, h + M) + 0.5) / h
        U_, V_ = np.meshgrid(np.clip(u, 0, 1), np.clip(v, 0, 1))
        a = np.ones_like(U_)
        ns = l["strands"]
        for q in range(ns):
            c = (q + 0.5 + rng.uniform(-0.28, 0.28)) / ns
            line = c + 0.035 * noise(rng, len(v), 3)[:, None] * np.ones_like(U_)
            t0, t1 = rng.uniform(-0.1, 0.35), rng.uniform(0.7, 1.1)
            on = soft(t0, t0 + 0.2, V_) * (1 - soft(t1 - 0.25, t1, V_))
            wide = rng.uniform(0.05, 0.12)
            a *= 1 - rng.uniform(0.03, 0.08) * (1.35 if "to" in l else 1.0) * on * np.exp(-(((U_ - line) / wide) ** 2))
            a *= 1 + rng.uniform(0.02, 0.05) * on * np.exp(-(((U_ - line - 0.09) / (wide * 1.3)) ** 2))
        a *= 1 + 0.035 * noise(rng, len(u), 3)[None]
        r = l["ridge"] / 2 + 0.5
        side_ = np.where(U_ > r, (U_ - r) / (1 - r), (r - U_) / r)
        a *= 1 + l["paint"] * (0.07 - 0.20 * side_**2.2) * soft(0.15, 0.6, V_)
        a *= 1 - 0.07 * (1 - soft(0, 0.10, np.minimum(U_, 1 - U_) * 1.0)) * soft(0.05, 0.3, V_)
        a *= 0.96 + 0.04 * soft(0, 0.14, V_)
        a *= 1 - 0.05 * soft(0.8, 1.0, V_)
        O = cv2.remap(occ, ((U_ * 2 - 1 + 0.97) / 1.94 * (occ.shape[1] - 1)).astype(np.float32), ((V_ - 0.004) / 0.986 * (occ.shape[0] - 1)).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        a *= 1 - 0.46 * soft(0.10, 0.85, O)
        a *= 1 - 0.22 * l["dark"]
        if hasattr(b, "touch"):  # what a form paints itself, last
            a = b.touch(a, U_, V_)
        if "to" in l or l["on"]:
            flat[max(0, y0 - M) : y0 + h + M, max(0, x0 - M) : x0 + w + M] = 255
        shade[max(0, y0 - M) : y0 + h + M, max(0, x0 - M) : x0 + w + M] = a[max(0, M - y0) :, max(0, M - x0) :][: size - max(0, y0 - M), : size - max(0, x0 - M)]
        q = (K == k) & (side == 0)
        UV[q] = np.stack([x0 + 0.5 + U0[q, 1] * (w - 1), y0 + 0.5 + U0[q, 0] * (h - 1)], 1) / size
    (w, h), (x0, y0) = px[-1], at[-1]
    x, y = np.meshgrid(np.clip(np.arange(-2, w + 2) / w, 0, 1), np.clip(np.arange(-2, h + 2) / h, 0, 1))
    shade[y0 - 2 : y0 + h + 2, x0 - 2 : x0 + w + 2] = 0.66 - 0.15 * soft(0.30, 1.0, x) - 0.04 * soft(0.2, 0.7, y)
    q = side == 3
    UV[q] = np.stack([x0 + 1 + U0[q, 1] * (w - 2), y0 + 1 + U0[q, 0] * (h - 2)], 1) / size
    (w, h), (x0, y0) = px[-2], at[-2]
    shade[y0 - 2 : y0 + h + 2, x0 - 2 : x0 + w + 2] = np.interp(np.arange(-2, h + 2) / h, [0, 0.45, 1], under)[:, None]
    q = (side == 1) | (side == 2)
    UV[q] = np.stack([x0 + 2 + U0[q, 1] * (w - 4), y0 + 2 + U0[q, 0] * (h - 4)], 1) / size
    shade = np.clip(cv2.GaussianBlur(shade, (3, 3), 0.5), 0.46, 1.2)
    used = np.unique(I)
    no = np.full(len(P), -1)
    no[used] = np.arange(len(used))
    W = np.zeros((len(P), BONES))
    W[:, CHEST] = weights(P)
    W[:, HEAD] = 1 - W[:, CHEST]
    hang = np.isin(K, [k for k, b in enumerate(blades) if b.l["on"]])
    hang |= np.isin(K, [k for k, b in enumerate(blades) if b.l["loose"]]) & (P[:, 1] < LOOSE)
    W[hang, TAIL], W[hang, HEAD] = W[hang, HEAD], 0
    stay(W, np.isin(K, [k for k, b in enumerate(blades) if b.l["loose"] == "hood"]) & (P[:, 1] < LOOSE))
    write(os.path.join(out, name + ".glb"), P[used], N[used], no[I], W[used], UV[used], name=name)
    cv2.imwrite(os.path.join(out, name + ".shade.png"), np.round(shade * 204).astype(np.uint8), [cv2.IMWRITE_PNG_COMPRESSION, 9])
    red = np.zeros((size, size, 3), np.uint8)
    red[..., 2], red[..., 0] = 255 - flat, flat
    cv2.imwrite(os.path.join(out, name + ".mask.png"), red, [cv2.IMWRITE_PNG_COMPRESSION, 9])
    outer = K[I[:, 0]] != -2
    nf = simple(name, sh, blades, fine, (P, I[outer], UV, K[I[outer, 0]]), cv2.GaussianBlur(shade, (0, 0), 3), weights, out, T_, D, **(far or {}))
    fringe(name, P[used], no[I], out)
    x = {"name": name, "near": len(I), "far": nf, "col": ["hair", "hairLight", "hair" if flat.any() else None], "rest": "#2a2430"}
    if ears is not None:
        x["ears"] = ears
    for b in blades:
        if b.l["on"]:
            T = b.l["on"]  # the place of the tie and how high the tail rises above it
            x["tail"] = [round(float(v), 4) for v in (*T.tie, max(0, T.C[:, 1].max() - T.tie[1]))]
    if "tail" not in x and any(b.l["loose"] for b in blades):
        x["tail"] = [0, 1.23, -0.03]  # below the edge of every hat, but inside every hood
    json.dump(x, open(os.path.join(out, "index", name + ".json"), "w"))
    if len(I) > limit:
        print("  MORE THAN", limit)
    return P[used], no[I]


def simple(name, sh, blades, fine, near, picture, weights, out, T_, D, limit=350, spokes=26, steps=None, bump=None):
    """the shape for people far away: one closed mantle, measured from the finished hair (how far down it hangs and how far out it stands at every angle), every tail as a tube, and single locks that stand away from the head (far=True) as blades of their own
    spokes: how many ways the mantle has from the crown to its edge · steps(a, edge): the heights of its rings at an angle, from the crown to the edge (else six even steps) · bump(spoke, ring): metres outwards and a factor for the light, for curls"""
    P0, I0, U0, own = near  # places, triangles, places in the picture, which lock a triangle belongs to
    stands = [k for k, b in enumerate(blades) if b.l["far"]]
    tails = list({id(b.l["on"]): b.l["on"] for b in blades if b.l["on"]}.values())
    lie = ~np.isin(own, stands + [k for k, b in enumerate(blades) if b.l["on"] or b.l["far"] is None])
    I0 = I0[lie]
    lies = tree(P0, I0)
    top = sh.c[1] + sh.r[1]
    n = 180
    A = (np.arange(n) + 0.5) * 360 / n - 180
    Y = np.arange(0.70, top - 0.03, 0.006)

    def outer(a, y):
        """the outermost place of the hair at an angle and a height, and how light the picture is there"""
        r = math.radians(a)
        d = np.array([math.sin(r), 0, -math.cos(r)])
        o = np.array([0, y, sh.c[2]]) + d * 0.6
        h = lies.ray_cast(Vector(o), Vector(-d), 0.62)
        if h[0] is None:
            return None
        t = I0[h[2]]
        w = np.linalg.lstsq(np.stack([*P0[t].T, np.ones(3)]), np.array([*h[0], 1.0]), rcond=None)[0]
        u = np.clip((w @ U0[t]) * picture.shape[0], 0, picture.shape[0] - 1).astype(int)
        return np.array(h[0]), picture[u[1], u[0]]

    # how far down the hair hangs: going down from the crown until nothing is hit any more
    E = np.zeros(n)
    for i, a in enumerate(A):
        y = top - 0.05
        if abs(a) > 100:
            y = next((y for y in Y if outer(a, y) is not None), y)
        while abs(a) <= 100 and y > 0.70 and (outer(a, y) is not None or outer(a, y - 0.012) is not None):
            y -= 0.006
        E[i] = y
    # few corners: the ends that matter stay (tips and gaps)
    keep = sorted({0, n - 1, int(np.argmin(E)), int(np.argmax(E))})
    want = min(spokes - (4 if stands else 0) - 4 * len(tails), (limit - 84 * len(tails)) // 11)
    while len(keep) < want:
        L = np.interp(np.arange(n), keep, E[keep])
        gap = np.array([min(abs(i - k) for k in keep) for i in range(n)])
        e = np.abs(E - L) * (gap >= 2) + gap * getattr(sh, "even", 0.0006)  # sh.even: more = the corners stand more evenly round the head (hair that lies close needs it: a long flat side cuts into the skull)
        keep = sorted({*keep, int(np.argmax(e))})
    rows = len(steps(0, 1.2)) if steps else 6
    P, C, I = [[0, top, sh.c[2]]], [1.0], []
    for i in keep:
        a, y1 = A[i], E[i] + 0.004
        for r in range(1, rows + 1):
            g = (r / rows) ** 0.92
            e = (math.pi / 2 + max(0, sh.c[1] - y1) / 0.177 if y1 < sh.c[1] else math.acos(np.clip((y1 - sh.c[1]) / sh.r[1], -1, 1))) * g
            y = steps(a, y1)[r - 1] if steps else sh.c[1] + sh.r[1] * math.cos(e) if e < math.pi / 2 else sh.c[1] - (e - math.pi / 2) * 0.177
            got = [outer(a + da, y + dy) for da, dy in ((0, 0), (3, 0), (-3, 0), (0, 0.012), (4, 0.02), (-4, 0.02))]
            here = next((q for q in got if q is not None), None)
            q = sh.at(a, min(y, top - 1e-3), 0.0)
            if here is not None:
                k = max(sh.out(np.array(here[0])[None])[0], -0.03)
                q = sh.at(a, min(y, top - 1e-3), k + 0.001)
            P.append(q)
            C.append(np.mean([z[1] for z in got if z is not None]) if here is not None else 0.9)
            if bump:
                o, light = bump(len(P[1:]) // rows if r < rows else len(P[1:]) // rows - 1, r - 1)
                P[-1], C[-1] = np.asarray(q) + unit(sh.grad(np.asarray(q)[None]))[0] * o, C[-1] * light
    m = len(keep)
    f = lambda c, r: 1 + (c % m) * rows + r - 1
    for c in range(m):
        I.append((0, f(c, 1), f(c + 1, 1)))
        for r in range(1, rows):
            q = (f(c, r), f(c, r + 1), f(c + 1, r + 1), f(c + 1, r))
            # the shorter way across
            if np.linalg.norm(np.subtract(P[q[0]], P[q[2]])) < np.linalg.norm(np.subtract(P[q[1]], P[q[3]])):
                I += [(q[0], q[1], q[2]), (q[0], q[2], q[3])]
            else:
                I += [(q[0], q[1], q[3]), (q[1], q[2], q[3])]
    P, C, I = np.array(P, float), np.array(C, float), np.array(I)
    v = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]])
    if ((P[I].mean(1) - sh.c) * v).sum() < 0:
        I = I[:, [0, 2, 1]]
    N = unit(sh.grad(P))
    P, N, C, I, z = [P], [N], [C], [I], len(P)
    hang = [z, z]
    for T in tails:  # a tail is a tube with six corners, its end a zigzag
        m, R = 6, (0.0, 0.10, 0.22, 0.36, 0.52, 0.68, 0.82)
        q = [(k * 60 + 30, t) for t in R for k in range(m)] + [(k * 60 + 30, 0.88 if k % 2 else 1.0) for k in range(m)]
        p = np.array([T.at(a, t) for a, t in q])
        P.append(p)
        N.append(unit(T.grad(p)))
        light = getattr(T, "light", lambda k: 1)  # T.light(number of the corner) -> a factor, for the bands of a braid
        C.append(np.array([(0.86 + 0.12 * -math.cos(math.radians(a))) * (0.80 + 0.20 * min(1, t / 0.15)) * light(k) for k, (a, t) in enumerate(q)]))
        j = [v for r in range(len(R)) for k in range(m) for v in ((r * m + k, (r + 1) * m + k, r * m + (k + 1) % m), (r * m + (k + 1) % m, (r + 1) * m + k, (r + 1) * m + (k + 1) % m))]
        j = np.array(j)
        v = np.cross(p[j[:, 1]] - p[j[:, 0]], p[j[:, 2]] - p[j[:, 0]])
        I.append((j if (v * N[-1][j[:, 0]]).sum() > 0 else j[:, [0, 2, 1]]) + z)
        z += len(p)
        hang[1] = z
    alone, still = [], []
    for k in stands:
        b, (gt, gx, p, occ) = blades[k], fine[k]
        t, x = b.rows(b.l["far"] if b.l["far"] is not True else 5), np.linspace(-1, 1, 3)
        q = b.place(t, x)
        nl, _ = b.normal(t, x)
        P.append(np.concatenate([q[:-1].reshape(-1, 3), q[-1].mean(0)[None]]))
        N.append(np.concatenate([nl[:-1].reshape(-1, 3), unit(nl[-1].mean(0))[None]]))
        uv = np.concatenate([np.stack(np.meshgrid(t[:-1], x, indexing="ij"), -1).reshape(-1, 2), [[0.98, 0]]])
        o = cv2.GaussianBlur(occ, (0, 0), 1.2)
        C.append(1 - 0.40 * soft(0.10, 0.85, o[np.clip((uv[:, 0] * (len(gt) - 1)).round().astype(int), 0, len(gt) - 1), np.clip(((uv[:, 1] + 1) / 2 * (len(gx) - 1)).round().astype(int), 0, len(gx) - 1)]))
        r = len(t) - 1
        j3 = [v for i in range(r - 1) for j in range(2) for v in ((i * 3 + j, i * 3 + j + 1, i * 3 + 3 + j), (i * 3 + j + 1, i * 3 + 4 + j, i * 3 + 3 + j))] + [((r - 1) * 3 + j, (r - 1) * 3 + j + 1, r * 3) for j in range(2)]
        I.append(np.array(j3) + z)
        if b.l["loose"]:
            alone.append((z, z + len(P[-1])))
        if b.l["loose"] == "hood":
            still.append((z, z + len(P[-1])))
        z += len(P[-1])
    P, N, C, I = np.concatenate(P), np.concatenate(N), np.concatenate(C), np.concatenate(I)
    I = I[np.linalg.norm(np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]), axis=1) > 2e-7]
    used = np.unique(I)
    no = np.full(len(P), -1)
    no[used] = np.arange(len(used))
    W = np.zeros((len(P), BONES))
    W[:, CHEST] = weights(P)
    W[:, HEAD] = 1 - W[:, CHEST]
    q = np.zeros(len(P), bool)
    q[hang[0] : hang[1]] = True
    for a, b in alone:
        q[a:b] = P[a:b, 1] < LOOSE
    W[q, TAIL], W[q, HEAD] = W[q, HEAD], 0
    for a, b in still:
        stay(W, (np.arange(len(P)) >= a) & (np.arange(len(P)) < b) & (P[:, 1] < LOOSE))
    col = np.stack([np.full(len(P), 255), np.zeros(len(P)), np.zeros(len(P)), np.round(np.clip(C, 0.5, 1.2) * 204)], 1)
    write(os.path.join(out, "far_" + name + ".glb"), P[used], N[used], no[I], W[used], C=col[used], name="far_" + name)
    print("  far", len(I), "" if len(I) <= limit else "MORE THAN %d" % limit)
    return len(I)


def fringe(name, P, I, out):
    """where the hair throws its shade on the face: 256 x 256. Window as in js/people/face.js (FACE), light a little from her right above. .93 = shade; full white = hair lies before the skin from everywhere in front:
    only there the app paints the forehead in the colour of the hair (ffUnder in js/people/look.js), in an opening of the fringe it stays skin"""
    L = unit(np.array([-0.45, 0.62, -0.75]))
    front = [Vector(unit(np.array(d, float))) for d in ((0, 0, -1), (0, 0.27, -1), (0.35, 0.1, -1), (-0.35, 0.1, -1))]
    n = 256
    hP, hI = places(os.path.join(out, "head.glb"))
    th, t = tree(hP, hI), tree(P, I)
    g = (np.arange(n) + 0.5) / n * 0.3
    a, c, ok = (np.zeros((n, n), np.float32) for _ in range(3))
    for j in range(n):
        for i in range(n):
            h = th.ray_cast(Vector((0.15 - g[i], 1.455 - g[j], -0.5)), Vector((0, 0, 1)))
            if h[0] is not None and h[0][2] < 0.06:
                ok[j, i] = 1
                q = h[0] + Vector(L * 0.0012)
                a[j, i] = t.ray_cast(q, Vector(L))[0] is not None
                c[j, i] = all(t.ray_cast(q, d)[0] is not None for d in front)
    A, k = a * ok, ok.copy()
    for _ in range(40):
        x, y = cv2.GaussianBlur(A, (9, 9), 2), cv2.GaussianBlur(k, (9, 9), 2)
        f = (k == 0) & (y > 1e-4)
        A = np.where(f, x / np.maximum(y, 1e-6), A)
        k = np.where(f, 1, k).astype(np.float32)
    A = np.clip((cv2.GaussianBlur(A.astype(np.float32), (0, 0), 1.45) - 0.5) * 1.15 + 0.5, 0, 1)
    under = np.clip(cv2.GaussianBlur(c, (0, 0), 3.0) * 4 - 2.8, 0, 1)  # a little inside of the edge, and smooth
    cv2.imwrite(os.path.join(out, name + ".fringe.png"), np.round(np.maximum(A * 0.92, under) * 255).astype(np.uint8))
    print("  share of the face in the shade", round(float((A > 0.5)[ok > 0].mean()), 3))
