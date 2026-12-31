"""The kit for things that are worn (hats, glasses, pins, bags …) in the look of the people four heads tall.
A part is a list of sheets. A sheet is a surface f(u, v) -> place in metres, u and v from 0 to 1, with its own number of steps near and far away and with two rules for its painting:
    col(q)    which of the four colours is there: 0, 1, 2 = first, second, third colour of the index line, 3 = the rest colour (a number or an array)
    shade(q)  how light the painted cloth is: 1 = as its colour, .8 = in a fold, 1.05 = on a raised edge
q has u, v, P (places), N (normals), x, y, z and s = metres along v, r = metres along u (from the middle of the sheet).
save(...) lays all sheets side by side in one square picture and writes what tools/pack-folk.mjs wants: <name>.glb, far_<name>.glb, <name>.mask.png, <name>.shade.png, index/<name>.json.
Space: metres, floor y = 0, the face looks to -z, +x is the RIGHT hand. Only numpy and cv2."""
import json, math, os, struct, sys
import numpy as np, cv2

BONES = ["hips", "spine", "chest", "neck", "head", "armR", "foreR", "handR", "fingR", "armL", "foreL", "handL", "fingL", "legR", "shinR", "footR", "legL", "shinL", "footL", "skirtR", "skirtL", "coat", "hold", "clip", "arch", "tail"]
NO = {n: i for i, n in enumerate(BONES)}
TAU = 2 * math.pi
FINE = 3  # so many points of the painting for one point of the picture, each way
GAP = 4  # points between two sheets


def st(a, b, x):
    """0 at a, 1 at b, soft at both ends"""
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def bell(x, w):
    """1 at x = 0, soft to nothing at about 2 w"""
    return np.exp(-((np.asarray(x, float) / w) ** 2))


def glass(a):
    """the shade of glass (index line: clear = which colour is glass): a = how much of it one sees, 0 .. 1"""
    return (90 + 165 * np.clip(a, 0, 1)) / 204


def unit(v):
    v = np.asarray(v, float)
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


def curve(points, n=200):
    """a soft line through all points (Catmull-Rom), even steps -> function of 0..1"""
    p = np.asarray(points, float)
    e = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    out = []
    for i in range(1, len(e) - 2):
        # the pace of the root of the distances: no loops at close points
        t = [0]
        for k in range(3):
            t.append(t[-1] + max(np.linalg.norm(e[i + k] - e[i + k - 1]), 1e-6) ** 0.5)
        x = np.linspace(t[1], t[2], 24, endpoint=i == len(e) - 3)[:, None]
        a = [(t[k + 1] - x) / (t[k + 1] - t[k]) * e[i + k - 1] + (x - t[k]) / (t[k + 1] - t[k]) * e[i + k] for k in range(3)]
        b = [(t[k + 2] - x) / (t[k + 2] - t[k]) * a[k] + (x - t[k]) / (t[k + 2] - t[k]) * a[k + 1] for k in range(2)]
        out.append((t[2] - x) / (t[2] - t[1]) * b[0] + (x - t[1]) / (t[2] - t[1]) * b[1])
    q = np.concatenate(out)
    way = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))])
    way /= way[-1]
    return lambda t: np.stack([np.interp(t, way, q[:, k]) for k in range(q.shape[1])], -1)


def turn(axis, a):
    """turn about an axis, degrees"""
    x, y, z = unit(axis)
    c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
    return np.array([[c + x * x * (1 - c), x * y * (1 - c) - z * s, x * z * (1 - c) + y * s], [y * x * (1 - c) + z * s, c + y * y * (1 - c), y * z * (1 - c) - x * s], [z * x * (1 - c) - y * s, z * y * (1 - c) + x * s, c + z * z * (1 - c)]])


class Q:
    """what the rules of a painting may ask for"""

    def __init__(s, sheet, u, v):
        s.u, s.v = u, v
        s.P = sheet.f(u, v)
        s.x, s.y, s.z = s.P[..., 0], s.P[..., 1], s.P[..., 2]
        s.N = sheet.normal(u, v)
        s.s, s.r = v * sheet.high, (u - 0.5) * sheet.wide


class Sheet:
    def __init__(s, f, near, far=None, col=0, shade=1.0, out=0, half=False, bones=None, fine=1.0, bend=None, name="", steps=None, farf=None, cut=None):
        """near, far = (steps along u, along v); far None: not there from afar, near None: only there from afar (give it a small fine). out: 1 or -1, which side is the front (0 = found by itself: the outside of the shape, for a flat one the side away from the head). half: left and right are the same, one half of the picture is enough (a full round, u = .5 is the middle).
        bones: rule q -> {bone: weight}, else all head. fine: more or fewer points of the picture than the others. bend: rule (q.N, q) -> other normals. steps: own places along v (a list from 0 to 1) instead of even ones. farf: another surface from afar; cut: from afar only this piece of v (a, b): the front of a tube, the upper side of a brim"""
        s.f, s.near, s.far, s.col, s.shade, s.out, s.half, s.bones, s.fine, s.bend, s.name, s.steps, s.farf, s.cut = f, near, far, col, shade, out, half, bones, fine, bend, name, steps, farf, cut
        g = np.linspace(0, 1, 41)
        P = f(*np.meshgrid(g, g, indexing="ij"))
        s.wide = float(np.linalg.norm(np.diff(P, axis=0), axis=-1).sum(0).max())
        s.high = float(np.linalg.norm(np.diff(P, axis=1), axis=-1).sum(1).max())
        if not out:
            m = P.reshape(-1, 3).mean(0)
            a, b, c, d = P[:-1, :-1], P[1:, :-1], P[1:, 1:], P[:-1, 1:]
            n = np.cross(c - a, d - b)
            at = (a + b + c + d) / 4
            room, area = float(((at - m) * n).sum()), float(np.linalg.norm(n, axis=-1).sum())
            if abs(room) < 0.02 * area * max(s.wide, s.high):
                room = float(((at - [0, 1.33, 0.02]) * n).sum())
            s.out = 1 if room > 0 else -1

    def normal(s, u, v, raw=False, f=None):
        f = f or s.f
        e = 1e-3
        a, b = np.clip(v - e, 0, 1), np.clip(v + e, 0, 1)
        n = np.cross(f(u + e, v) - f(u - e, v), f(u, b) - f(u, a)) * s.out
        l = np.linalg.norm(n, axis=-1)
        # a point where all of u meet: the mean of the ring beside it
        bad = l < 1e-9 * max(s.wide, 0.01)
        if bad.any():
            w = np.where(v[bad] > 0.5, v[bad] - 0.03, v[bad] + 0.03)
            m = np.zeros((bad.sum(), 3))
            for k in np.linspace(0, 1, 16, endpoint=False):
                uu = np.full(w.shape, k)
                m += unit(np.cross(f(uu + e, w) - f(uu - e, w), f(uu, w + e) - f(uu, w - e)) * s.out)
            n[bad] = m
        n = unit(n)
        if s.bend and not raw:
            q = Q.__new__(Q)
            q.u, q.v, q.P, q.N = u, v, f(u, v), n
            q.x, q.y, q.z, q.s, q.r = q.P[..., 0], q.P[..., 1], q.P[..., 2], v * s.high, (u - 0.5) * s.wide
            n = unit(s.bend(n, q))
        return n

    def net(s, far=False):
        nu, nv = s.far if far else s.near
        vs = np.linspace(0, 1, nv + 1) if far or s.steps is None else np.asarray(s.steps, float)
        nv = len(vs) - 1
        u, v = np.meshgrid(np.linspace(0, 1, nu + 1), vs, indexing="ij")
        f = (s.farf or s.f) if far else s.f
        a, b = s.cut if far and s.cut else (0, 1)
        whole, f = f, lambda u, v: whole(u, a + (b - a) * v)
        P, N = f(u, v), s.normal(u, v, f=f)
        v = a + (b - a) * v
        no = np.arange((nu + 1) * (nv + 1)).reshape(nu + 1, nv + 1)
        i, j = np.meshgrid(np.arange(nu), np.arange(nv), indexing="ij")
        A, B, C, D = no[i, j].ravel(), no[i + 1, j].ravel(), no[i + 1, j + 1].ravel(), no[i, j + 1].ravel()
        p = P.reshape(-1, 3)
        # the shorter diagonal
        k = np.linalg.norm(p[A] - p[C], axis=1) <= np.linalg.norm(p[B] - p[D], axis=1)
        I = np.concatenate([np.where(k[:, None], np.stack([A, B, C], 1), np.stack([A, B, D], 1)), np.where(k[:, None], np.stack([A, C, D], 1), np.stack([B, C, D], 1))])
        e = np.cross(p[I[:, 1]] - p[I[:, 0]], p[I[:, 2]] - p[I[:, 0]])
        I = I[np.linalg.norm(e, axis=1) > 1e-10]
        if s.out < 0:
            I = I[:, ::-1]
        return u.ravel(), v.ravel(), p, N.reshape(-1, 3), I

    def paint(s, w, h, pad):
        """amounts of three colours and the shade, with an edge of pad points round them"""
        g = lambda n: np.clip(((np.arange((n + 2 * pad) * FINE) + 0.5) / FINE - 0.5 - pad) / (n - 1), 0, 1)
        v, u = np.meshgrid(g(h), g(w), indexing="ij")
        q = Q(s, u * (0.5 if s.half else 1), v)
        c = np.asarray(s.col(q) if callable(s.col) else s.col)
        c = np.broadcast_to(c, u.shape)
        m = np.stack([(c == k).astype(np.float32) for k in range(3)], -1)
        d = np.broadcast_to(np.asarray(s.shade(q) if callable(s.shade) else s.shade, float), u.shape)
        small = lambda a: cv2.resize(a.astype(np.float32), (w + 2 * pad, h + 2 * pad), interpolation=cv2.INTER_AREA)
        return np.dstack([small(m), small(d)])


def pack(sizes, S):
    """rectangles (w, h) with a gap into a square of S points, in shelves. -> places or None"""
    order = sorted(range(len(sizes)), key=lambda i: -sizes[i][1])
    at, x, y, row = {}, 0, 0, 0
    for i in order:
        w, h = sizes[i][0] + GAP, sizes[i][1] + GAP
        if x + w > S:
            x, y, row = 0, y + row, 0
        if x + w > S or y + h > S:
            return None
        at[i] = (x + GAP // 2, y + GAP // 2)
        x += w
        row = max(row, h)
    return [at[i] for i in range(len(sizes))]


def layout(sheets, S):
    """as many points a metre as go into the picture"""

    def sizes(k):
        return [(max(4, min(S - GAP, round(p.wide * (0.5 if p.half else 1) * k * p.fine))), max(4, min(S - GAP, round(p.high * k * p.fine)))) for p in sheets]

    lo, hi = 10.0, 60000.0
    for _ in range(40):
        k = (lo * hi) ** 0.5
        if pack(sizes(k), S):
            lo = k
        else:
            hi = k
    z = sizes(lo)
    return z, pack(z, S), lo


def glb(path, P, N, I, W, U=None, C=None):
    """W: corners x bones; the 4 strongest count"""
    B, views, acc, attr = bytearray(), [], [], {}

    def put(a, kind, target=34962, **k):
        while len(B) % 4:
            B.append(0)
        views.append({"buffer": 0, "byteOffset": len(B), "byteLength": a.nbytes, "target": target})
        B.extend(a.tobytes())
        acc.append({"bufferView": len(views) - 1, "componentType": {"f": 5126, "I": 5125, "B": 5121}[a.dtype.char if a.dtype.char != "L" else "I"], "count": len(a), "type": kind, **k})
        return len(acc) - 1

    P = P.astype(np.float32)
    o = np.argsort(-W, 1, kind="stable")[:, :4]
    w = np.take_along_axis(W, o, 1)
    q = np.round(w / w.sum(1)[:, None] * 255).astype(int)
    q[:, 0] += 255 - q.sum(1)
    o[q == 0] = 0
    attr["POSITION"] = put(P, "VEC3", min=P.min(0).tolist(), max=P.max(0).tolist())
    attr["NORMAL"] = put(N.astype(np.float32), "VEC3")
    if U is not None:
        attr["TEXCOORD_0"] = put(U.astype(np.float32), "VEC2")
    if C is not None:
        attr["COLOR_0"] = put(C.astype(np.uint8), "VEC4", normalized=True)
    attr["JOINTS_0"] = put(o.astype(np.uint8), "VEC4")
    attr["WEIGHTS_0"] = put(q.astype(np.uint8), "VEC4", normalized=True)
    ix = put(I.astype(np.uint32).ravel(), "SCALAR", 34963)
    while len(B) % 4:
        B.append(0)
    J = {"asset": {"version": "2.0"}, "scene": 0, "scenes": [{"nodes": [0]}], "nodes": [{"mesh": 0}], "meshes": [{"primitives": [{"attributes": attr, "indices": ix}]}], "buffers": [{"byteLength": len(B)}], "bufferViews": views, "accessors": acc}
    j = json.dumps(J, separators=(",", ":")).encode()
    j += b" " * (-len(j) % 4)
    open(path, "wb").write(struct.pack("<III", 0x46546C67, 2, 28 + len(j) + len(B)) + struct.pack("<II", len(j), 0x4E4F534A) + j + struct.pack("<II", len(B), 0x4E4942) + bytes(B))


def loads(sheet, u, v, f=None):
    """corners x bones"""
    W = np.zeros((len(u), len(BONES)))
    if not sheet.bones:
        W[:, NO["head"]] = 1
        return W
    for b, w in sheet.bones(Q(sheet, u, v)).items():
        W[:, NO[b]] += w
    return W


def save(folder, name, sheets, col, rest="#fdfaf4", size=256, **more):
    """the finished part. col: words of the three colours (own, acc, acc2, hair … or #hex), rest: the fourth; more: what else belongs into the index line (hat, clip, clear …)"""
    os.makedirs(os.path.join(folder, "index"), exist_ok=True)
    px, at, k = layout(sheets, size)
    pic = np.zeros((size, size, 4), np.float32)
    pic[..., 3] = 1
    near, far = [], []
    for s, (w, h), (x, y) in zip(sheets, px, at):
        g = GAP // 2
        pic[y - g : y + h + g, x - g : x + w + g] = s.paint(w, h, g)
    soft = cv2.GaussianBlur(pic, (0, 0), 1.5)
    for s, (w, h), (x, y) in zip(sheets, px, at):
        for kind, list_ in ((False, near), (True, far)):
            if not (s.far if kind else s.near):
                continue
            u, v, P, N, I = s.net(kind)
            t = 1 - np.abs(2 * u - 1) if s.half else u
            U = np.stack([x + 0.5 + t * (w - 1), y + 0.5 + v * (h - 1)], 1)
            c = soft[np.clip(U[:, 1].astype(int), y + 1, max(y + 1, y + h - 2)), np.clip(U[:, 0].astype(int), x + 1, max(x + 1, x + w - 2))]
            list_.append((P, N, I, loads(s, u, v), U / size, c))

    def one(l):
        n = np.cumsum([0] + [len(p[0]) for p in l])
        return [np.concatenate([p[k] for p in l]) for k in (0, 1)] + [np.concatenate([p[2] + n[i] for i, p in enumerate(l)])] + [np.concatenate([p[k] for p in l]) for k in (3, 4, 5)]

    P, N, I, W, U, _ = one(near)
    glb(f"{folder}/{name}.glb", P, N, I, W, U=U)
    p, n, i, w, _, c = one(far or near)
    c = np.concatenate([c[:, :3] * 255, c[:, 3:] * 204], 1)
    glb(f"{folder}/far_{name}.glb", p, n, i, w, C=np.clip(np.round(c), 0, 255))
    cv2.imwrite(f"{folder}/{name}.mask.png", np.clip(pic[..., 2::-1] * 255, 0, 255).round().astype(np.uint8))
    cv2.imwrite(f"{folder}/{name}.shade.png", np.clip(pic[..., 3] * 204, 0, 255).round().astype(np.uint8))
    index = {"name": name, "near": len(I), "far": len(i), "col": (list(col) + [None] * 3)[:3], "rest": rest, "sure": 1, **more}
    json.dump(index, open(f"{folder}/index/{name}.json", "w"))
    print(f"{name}: {len(I)} / {len(i)} triangles, picture {size}, {1000 / k:.1f} mm a point, x {P[:, 0].min():.3f} {P[:, 0].max():.3f} y {P[:, 1].min():.3f} {P[:, 1].max():.3f} z {P[:, 2].min():.3f} {P[:, 2].max():.3f}")


def run(make):
    """python <script>.py <parts folder> [names]: makes these parts (all, if none is named). make: {name: function(folder)}"""
    if len(sys.argv) < 2:
        raise SystemExit("python " + sys.argv[0] + " <parts folder> [" + " ".join(make) + "]")
    for n in sys.argv[2:] or list(make):
        make[n](sys.argv[1])
