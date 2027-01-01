"""Tops made by numbers, so that all of them look cut by one tailor. Both finished tops (blazer, varsity jacket) were measured once on the same net: common/cloth.json holds "slim" (the blazer) and "wide" (the jacket), without their details. A garment is a mixture of both (Top(mix=0 … 1)) with its own offsets, its own rows, its own pieces (band, cuffs, hood, collar, plates) and its own folds.
The net of a top: 28 columns round the trunk (0 and 28 = middle of the back, 14 = front, > 14 = right hand), rows from the hem to the neck, two armholes of 20 corners that belong to trunk and sleeve; 20 columns round a sleeve (0 = inner side, 5 = behind, 10 = outer side, 15 = front). Left and right sleeve share one picture.
Space: metres, floor y = 0, the figure looks to -z, +x is its RIGHT hand. Only numpy and cv2.
A new garment = one short script beside this folder (top_plain.py: soft, with band, hood, pocket, cords; top_gakuran.py: firm, with collar, buttons, flaps, shirt cuff):
  1. top = Top(mix, rows, rings, neck, out, arm …) cuts trunk and sleeves; out(th, y) and arm(a, t) say how much wider than the measured cloth. The rows must stand close together where the outline turns.
  2. body(q) and arm(q) paint folds, seams and shade with fold(), seam(), arm_folds(), way(), frame(); the light of the body and the hand of the painter come by themselves.
  3. pieces: ribbed, ribbed_cuff, wrist (white shirt cuff), bare (the arm below a short sleeve; the garment then has a third colour "skin"), collar (stands), Hood, cord, neckband, button + ring, plate (flap, pocket), Patch and Sheet for all others.
  4. save(…, hem = the ellipse inside which skirt and trousers stay: y = lower edge, not below 0.690, else the thighs come through a skirt on a chair; rx, rz a little less than the inside of the hem; cz its middle), stand=1 for a collar that stays as it is under a worn hood."""
from common.part import *

BASE = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "cloth.json")))
ARM, ELBOW, WRIST = np.array([0.1231, 1.0749, 0.0243]), np.array([0.2373, 0.9104, 0.0284]), np.array([0.358, 0.7606, 0.0203])
UPPER, FORE = unit(ELBOW - ARM), unit(WRIST - ELBOW)
LONG = float(np.linalg.norm(ELBOW - ARM))
SIDE = unit(np.cross(UPPER, [0, 0, -1.0]))
SIDE = SIDE if SIDE[0] > 0 else -SIDE
SWAP = [NO[b[:-1] + {"R": "L", "L": "R"}[b[-1]]] if b[-1] in "RL" and b not in ("",) else NO[b] for b in BONES]


# ---- a net of corners as a soft surface ----
def knots(n, x, loop=False):
    """how much each of n corners in a row counts at the places x (soft line through all of them): len(x) x n"""
    x = np.asarray(x, float)
    i = np.clip(np.floor(x + 1e-9).astype(int), 0, n - 2)
    t = np.clip(x - i, 0, 1)
    w = [-0.5 * t + t**2 - 0.5 * t**3, 1 - 2.5 * t**2 + 1.5 * t**3, 0.5 * t + 2 * t**2 - 1.5 * t**3, -0.5 * t**2 + 0.5 * t**3]
    M, o = np.zeros((len(x), n)), np.arange(len(x))
    for k in range(4):
        j = i + k - 1
        if loop:
            np.add.at(M, (o, j % (n - 1)), w[k])
            continue
        low, high = j < 0, j > n - 1
        mid = ~(low | high)
        np.add.at(M, (o[mid], j[mid]), w[k][mid])
        for q, a, b in ((low, 0, 1), (high, n - 1, n - 2)):
            np.add.at(M, (o[q], np.full(q.sum(), a)), 2 * w[k][q])
            np.add.at(M, (o[q], np.full(q.sum(), b)), -w[k][q])
    return M


def rows(G, at, js):
    """the rows at the places at[...] of a net whose rows stand at js"""
    M = knots(len(js), np.interp(at, js, np.arange(len(js))))
    return np.einsum("jk,ikc->ijc", M, G)


class Patch:
    def __init__(s, G, col=0, shade=1.0, bones=None, loop=False, near=None, far=None, fine=1.0, pair=False, weld=True, hole=(), name="", out=0, more=None):
        """a piece of cloth: G[i, j] = its corners. near, far: (places along i, places along j) of the two nets (None: every corner; far False: not there from afar). loop: i closes (first and last corner are the same). pair: there is the same piece on the other side (one picture for both). weld: its shade runs on into the other pieces with weld. hole: (i0, i1, j0, j1) without cloth. more: {name: numbers for every corner} for the rules of the painting (q.<name>)"""
        s.G, s.col, s.shade, s.bones, s.loop, s.fine, s.pair, s.weld, s.hole, s.name, s.more = np.asarray(G, float), col, shade, bones, loop, fine, pair, weld, hole, name, more or {}
        n, m = s.G.shape[:2]
        s.near = (np.arange(n), np.arange(m)) if near is None else [np.asarray(k, float) for k in near]
        s.far = None if far is False else (np.arange(0, n, 2), np.arange(0, m, 2)) if far is None else [np.asarray(k, float) for k in far]
        s.half = False
        du = np.linalg.norm(np.diff(s.G, axis=0), axis=-1).mean(1)
        dv = np.linalg.norm(np.diff(s.G, axis=1), axis=-1).mean(0)
        s.wide, s.high = float(du.sum()), float(dv.sum())
        s.U, s.V = np.concatenate([[0], np.cumsum(du)]) / s.wide, np.concatenate([[0], np.cumsum(dv)]) / s.high
        s.out = out or s.side()

    def side(s):
        P = s.G
        n = np.cross(P[1:, 1:] - P[:-1, :-1], P[:-1, 1:] - P[1:, :-1])
        return 1 if ((P[:-1, :-1] - P.reshape(-1, 3).mean(0)) * n).sum() > 0 else -1

    def on(s, i, j, G=None):
        """the surface at all pairs of the places i and j"""
        G = s.G if G is None else G
        n, m = G.shape[:2]
        return np.einsum("ai,bj,ijc->abc", knots(n, i, s.loop), knots(m, j), G)

    def ask(s, i, j, flat=False):
        """what the rules may ask for at all pairs of the places i and j; flat: the places on the finished net with its flat faces instead of the soft surface, so that a painted straight line stays straight"""
        q = Q.__new__(Q)
        q.i, q.j = np.meshgrid(i, j, indexing="ij")
        q.u, q.v = np.interp(q.i, np.arange(len(s.U)), s.U), np.interp(q.j, np.arange(len(s.V)), s.V)
        if flat:
            a, b = [np.interp(x, at, np.arange(len(at))) for x, at in ((i, s.near[0]), (j, s.near[1]))]
            line = lambda n, x: np.maximum(0, 1 - np.abs(x[:, None] - np.arange(n)))
            q.P = np.einsum("ai,bj,ijc->abc", line(len(s.near[0]), a), line(len(s.near[1]), b), s.on(*s.near))
        else:
            q.P = s.on(i, j)
        q.x, q.y, q.z = q.P[..., 0], q.P[..., 1], q.P[..., 2]
        q.s, q.r, q.wide, q.high = q.v * s.high, (q.u - 0.5) * s.wide, s.wide, s.high
        for k, a in s.more.items():
            line = lambda n, x: np.maximum(0, 1 - np.abs(np.asarray(x, float)[:, None] - np.arange(n)))
            setattr(q, k, np.einsum("ai,bj,ij->ab", line(a.shape[0], i), line(a.shape[1], j), a))
        return q

    def net(s, far=False):
        i, j = s.far if far else s.near
        q = s.ask(i, j)
        P = q.P
        e = 0.02
        a = lambda k: np.clip(np.asarray(i, float) + k, 0, len(s.U) - 1) if not s.loop else np.mod(np.asarray(i, float) + k, len(s.U) - 1)
        b = lambda k: np.clip(np.asarray(j, float) + k, 0, len(s.V) - 1)
        N = unit(np.cross(s.on(a(e), j) - s.on(a(-e), j), s.on(i, b(e)) - s.on(i, b(-e)))) * s.out
        nu, nv = len(i) - 1, len(j) - 1
        no = np.arange((nu + 1) * (nv + 1)).reshape(nu + 1, nv + 1)
        x, y = np.meshgrid(np.arange(nu), np.arange(nv), indexing="ij")
        ci, cj = (np.asarray(i, float)[x] + np.asarray(i, float)[x + 1]) / 2, (np.asarray(j, float)[y] + np.asarray(j, float)[y + 1]) / 2
        k = np.ones(x.shape, bool)
        for h in s.hole:
            k &= ~((ci > h[0]) & (ci < h[1]) & (cj > h[2]) & (cj < h[3]))
        x, y = x[k], y[k]
        A_, B_, C_, D_ = no[x, y], no[x + 1, y], no[x + 1, y + 1], no[x, y + 1]
        p = P.reshape(-1, 3)
        k = np.linalg.norm(p[A_] - p[C_], axis=1) <= np.linalg.norm(p[B_] - p[D_], axis=1)
        I = np.concatenate([np.where(k[:, None], np.stack([A_, B_, C_], 1), np.stack([A_, B_, D_], 1)), np.where(k[:, None], np.stack([A_, C_, D_], 1), np.stack([B_, C_, D_], 1))])
        e = np.cross(p[I[:, 1]] - p[I[:, 0]], p[I[:, 2]] - p[I[:, 0]])
        I = I[np.linalg.norm(e, axis=1) > 1e-10]
        if s.out < 0:
            I = I[:, ::-1]
        s.asked = q
        return q.u.ravel(), q.v.ravel(), p, N.reshape(-1, 3), I

    def paint(s, w, h, pad):
        g = lambda n: np.clip(((np.arange((n + 2 * pad) * FINE) + 0.5) / FINE - 0.5 - pad) / (n - 1), 0, 1)
        q = s.ask(np.interp(g(w), s.U, np.arange(len(s.U))), np.interp(g(h), s.V, np.arange(len(s.V))), flat=True)
        c = np.broadcast_to(np.asarray(s.col(q) if callable(s.col) else s.col), q.u.shape)
        m = np.stack([(c == k).astype(np.float32) for k in range(3)], -1)
        d = np.broadcast_to(np.asarray(s.shade(q) if callable(s.shade) else s.shade, float), q.u.shape)
        small = lambda a: cv2.resize(a.astype(np.float32).swapaxes(0, 1), (w + 2 * pad, h + 2 * pad), interpolation=cv2.INTER_AREA)
        return np.dstack([small(m), small(d)])


# ---- folds and lines of the painting ----
def way(X, Y, points):
    """how far from a soft line through these places (+ = on its left hand when Y goes up and X to the right) and where along it (0 .. 1)"""
    c = curve(points)(np.linspace(0, 1, 13)) if len(points) > 2 else np.linspace(points[0], points[1], 2)
    best, side, at = np.full(X.shape, 9.0), np.ones(X.shape), np.zeros(X.shape)
    n = len(c) - 1
    for k in range(n):
        d = c[k + 1] - c[k]
        ex, ey = X - c[k][0], Y - c[k][1]
        t = np.clip((ex * d[0] + ey * d[1]) / (d @ d), 0, 1)
        r = np.hypot(ex - t * d[0], ey - t * d[1])
        b = r < best
        best = np.where(b, r, best)
        side = np.where(b, np.where(d[0] * ey - d[1] * ex >= 0, 1.0, -1.0), side)
        at = np.where(b, (k + t) / n, at)
    return best * side, at


def fold(X, Y, points, w=0.010, deep=0.12, light=0.5, ends=(0.3, 0.45)):
    """a soft fold: dark along the line, a light ridge on its left hand; thin at both ends"""
    d, t = way(X, Y, points)
    k = st(0, ends[0], t) * st(1, 1 - ends[1], t)
    k = np.where((t <= 0) | (t >= 1), 0, k)
    return deep * k * (light * bell(d - 1.7 * w, w) - bell(d, w * (0.55 + 0.45 * k)))


def seam(d, deep=0.30, w=0.0011, soft=0.06, wide=0.006):
    """a sewn line at distance d: thin and dark, soft shade beside it"""
    d = np.abs(d)
    return -deep * bell(d, w) - soft * np.exp(-d / wide)


def form(q, much=1.0):
    """the light that is painted on every top, as on the two measured ones: brighter in the middle of the chest and of the back and along the outer side of the arm, darker towards the sides"""
    y = q.P[..., 1]
    g = np.degrees(np.arctan2(np.abs(q.P[..., 0]), np.abs(q.P[..., 2] - 0.01)))  # 0 = middle, 90 = side
    k = 0.060 * bell(g - 20, 28) - 0.115 * st(46, 92, g)
    t = st(1.00, 1.09, y)
    k = k * (1 - t) + 0.035 * t
    if hasattr(q, "a"):
        t = st(0, 0.07, q.off)
        k = k * (1 - t) + (0.065 * bell(q.a - 12, 45) - 0.055 * st(70, 150, np.abs(q.a))) * t
    return much * k


def brush(q, much=0.02, wide=0.024, long=0.065, seed=7):
    """the hand of the painter: soft strokes that run down the cloth, so that no large piece has one dead tone. Closed round the piece, gone at the armhole"""
    rnd, k = np.random.default_rng(seed), np.zeros(q.u.shape)
    for size, part in ((1.0, 0.8), (0.45, 0.5)):
        n, m = max(3, round(q.wide / wide / size)), max(2, round(q.high / long / size))
        A = rnd.normal(size=(n, m + 2))
        x, y = q.u * n + 0.4 * np.sin(q.v * 5 + size), np.clip(q.v, 0, 1) * m + 0.001
        i, j = np.floor(x).astype(int), np.floor(y).astype(int)
        f, g = st(0, 1, x - i), st(0, 1, y - j)
        k = k + part * ((A[i % n, j] * (1 - f) + A[(i + 1) % n, j] * f) * (1 - g) + (A[i % n, j + 1] * (1 - f) + A[(i + 1) % n, j + 1] * f) * g)
    return much * k * (st(0, 0.035, q.off) if hasattr(q, "off") else 1)


# folds of a sleeve: (places in metres (round the arm: 0 = outer side, + = in front; along it from the shoulder, negative), width, depth); a negative width: the light lies on the other side
ARMS = {
    "soft": [
        ([(0.004, -LONG + 0.030), (0.048, -LONG + 0.004), (0.100, -LONG - 0.004), (0.130, -LONG + 0.010)], 0.012, 0.115),
        ([(0.132, -LONG - 0.020), (0.090, -LONG - 0.034), (0.046, -LONG - 0.028)], -0.009, 0.08),
        ([(-0.020, -LONG + 0.018), (-0.060, -LONG - 0.004), (-0.110, -LONG - 0.010)], -0.008, 0.075),
        ([(-0.018, -0.284), (0.022, -0.306), (0.074, -0.302)], 0.008, 0.07),
        ([(-0.128, -0.290), (-0.086, -0.308), (-0.040, -0.303)], 0.008, 0.07),
        ([(0.122, -0.104), (0.088, -0.136), (0.038, -0.156)], -0.006, 0.05),
    ],
    "firm": [
        ([(-0.004, -LONG + 0.036), (0.040, -LONG + 0.004), (0.085, -LONG - 0.006), (0.122, -LONG + 0.010)], 0.011, 0.14),
        ([(0.128, -LONG - 0.018), (0.084, -LONG - 0.036), (0.030, -LONG - 0.030)], -0.008, 0.11),
        ([(0.020, -LONG + 0.070), (0.060, -LONG + 0.042), (0.108, -LONG + 0.034)], 0.006, 0.07),
        ([(-0.010, -LONG + 0.026), (-0.052, -LONG - 0.004), (-0.112, -LONG - 0.010)], -0.007, 0.10),
        ([(0.112, -0.052), (0.080, -0.096), (0.030, -0.122)], -0.007, 0.07),
    ],
}


def arm_folds(q, which, much=1.0):
    """the folds of a sleeve at the elbow and before the cuff"""
    x, y, k = q.a / 360 * {"soft": 0.34, "firm": 0.30}[which], -along(q.P), 0
    for points, w, deep in ARMS[which]:
        k = k + fold(x, y, points, abs(w), deep * much, light=0.65 * np.sign(w), ends=(0.18, 0.65))
    return k


# ---- how the bones hold the cloth ----
def trunk(q, hem, coat=0.85, deep=0.075, arms=None):
    """bones of the trunk; hem: height of its lower edge; arms: height of the lowest corner of the armhole"""
    y = q.y
    chest = st(0.875, 0.985, y)
    hips = 1 - st(0.75, 0.875, y)
    out = {"hips": hips, "chest": chest, "spine": np.clip(1 - hips - chest, 0, 1)}
    c = coat * (1 - st(hem + 0.006, hem + deep, y)) * st(-0.01, -0.07, q.z) * (1 - st(0.085, 0.165, np.abs(q.x)))
    out["coat"] = out["hips"] * c
    out["hips"] = out["hips"] * (1 - c)
    if arms:
        a = held(q.P) * st(arms - 0.05, arms - 0.002, y)
        for k in list(out):
            out[k] = out[k] * (1 - a)
        out["armR"], out["armL"] = np.where(q.x > 0, a, 0), np.where(q.x > 0, 0, a)
    return out


def held(P):
    """how much of the cloth goes with the arm (the rest stays with the chest). A long way from chest to arm, as in the measured blazer: else the sleeve folds back over the shoulder in a square corner when the arm goes up"""
    P = P * np.where(P[..., :1] < 0, [-1, 1, 1], [1, 1, 1])
    t, s = (P - ARM) @ UPPER, np.clip((P - ARM) @ SIDE / 0.05, -1.05, 1.05)
    half, wide = 0.030 - 0.055 * s, 0.125 + 0.025 * np.maximum(s, 0)
    # the middle of the breast never goes with an arm: hands on the lap would draw it together
    return st(half - wide, half + wide, t) * st(0.045, 0.110, P[..., 0])


def along(P):
    """metres from the shoulder along the arm (right one)"""
    a, b = (P - ELBOW) @ UPPER, (P - ELBOW) @ FORE
    k = st(-0.03, 0.03, (a + b) / 2)
    return LONG + a * (1 - k) + b * k


def sleeve(q):
    """bones of a (right) sleeve"""
    a = held(q.P)
    f = st(-0.056, 0.054, along(q.P) - LONG)
    f = np.where(along(q.P) > LONG + 0.054, 1.0, f)
    a = np.maximum(a, f)
    rest = 1 - a
    chest = rest * st(0.875, 0.985, q.y)
    return {"armR": a * (1 - f), "foreR": a * f, "chest": chest, "spine": rest - chest}


def measured(which, th, y):
    """metres from the axis of the trunk to the cloth of "slim" or "wide", as measured (th = degrees, 0 = front, 180 = behind)"""
    b = BASE[which]
    R, H_, t = np.array(b["trunk"]) / 1e4, np.array(BASE["heights"]) / 1e4, np.array(b["theta"])
    y, th = np.broadcast_arrays(np.asarray(y, float), np.asarray(th, float))
    k = np.clip(np.interp(y, H_, np.arange(len(H_))), 0, len(H_) - 1.000001)
    l = np.clip(np.interp(th, t, np.arange(len(t))), 0, len(t) - 1.000001)
    i, j = k.astype(int), l.astype(int)
    f, g = k - i, l - j
    return (R[i, j] * (1 - g) + R[i, j + 1] * g) * (1 - f) + (R[i + 1, j] * (1 - g) + R[i + 1, j + 1] * g) * f


# ---- trunk and sleeves ----
class Top:
    def __init__(s, mix, ys, ts, neck, out=None, arm=None, yoke=3, lift=(0.0, 0.0), light=1.0, hand=0.02):
        """mix: 0 = cut of the blazer … 1 = cut of the varsity jacket. ys: heights of the rows from the hem to below the armpit. ts: places of the rings of the sleeve (metres from the shoulder along the arm; the armhole comes before them). neck(a) -> ring of the neck (a = angle, 0 = front, 180 = back). out(th, y): metres that the trunk stands wider (th = angle, 0 = front, 180 = back). arm(a, t): the same for the sleeve (a = -180 inner side, -90 behind, 0 outer side, 90 front). lift: the shoulder higher by, further out by. light, hand: how strong form() and brush() are painted on it"""
        s.light, s.hand = light, hand
        s.ys, s.ts = np.asarray(ys, float), np.asarray(ts, float)
        pick = lambda f: (1 - mix) * f(BASE["slim"]) + mix * f(BASE["wide"])
        th = np.radians(pick(lambda b: np.array(b["theta"])))
        th[0], th[14] = 0, math.pi
        H_ = np.array(BASE["heights"]) / 1e4
        R = pick(lambda b: np.array(b["trunk"]) / 1e4)
        low = np.stack([np.interp(s.ys, H_, R[:, j]) for j in range(15)])
        up = pick(lambda b: np.array([[p or [np.nan] * 3 for p in r] for r in b["upper"]], float) / 1e4).transpose(1, 0, 2)
        tt, rr = np.arctan2(up[..., 0], -(up[..., 2] - 0.01)), np.hypot(up[..., 0], up[..., 2] - 0.01)
        if out:
            low = low + out(np.degrees(th)[:, None], s.ys[None])
            add = out(np.degrees(np.nan_to_num(tt)), np.nan_to_num(up[..., 1]))
            up = up + np.stack([np.sin(tt), 0 * tt, -np.cos(tt)], -1) * add[..., None]
        # the shoulder higher and further out
        k = st(0.98, 1.10, np.nan_to_num(up[..., 1])) * st(0.02, 0.125, np.nan_to_num(up[..., 0]))
        up = up + k[..., None] * np.array([lift[1], lift[0], 0])
        low = np.stack([low * np.sin(th)[:, None], np.broadcast_to(s.ys, low.shape), 0.01 - low * np.cos(th)[:, None]], -1)
        low[[0, 14], :, 0] = 0
        # over the shoulder to the neck
        top, before = up[:, 6], up[:, 5].copy()
        side = np.arange(5, 10)
        before[side] = top[side] + np.array([0.02, -0.0085, 0])
        ring = neck(np.degrees(np.arctan2(top[:, 0], -(top[:, 2] - 0.0284))))
        way_ = np.linalg.norm(ring - top, axis=1)[:, None]
        T0 = unit(top - before) * way_
        T1 = unit(np.stack([-np.sin(np.arctan2(top[:, 0], -(top[:, 2] - 0.0284))) * 0.75, np.full(15, 0.66), np.cos(np.arctan2(top[:, 0], -(top[:, 2] - 0.0284))) * 0.75], 1)) * way_
        x = (np.arange(1, yoke + 1) / yoke)[None, :, None]
        a, b, c, d = 2 * x**3 - 3 * x**2 + 1, x**3 - 2 * x**2 + x, -2 * x**3 + 3 * x**2, x**3 - x**2
        over = a * top[:, None] + b * T0[:, None] + c * ring[:, None] + d * T1[:, None]
        over[[0, 14], :, 0] = 0
        # the armhole as a soft lid, only for the painting and the normals beside it
        for r in range(1, 6):
            for j in range(6, 9):
                k = (j - 5) / 4
                p, l = up[5, r] * (1 - k) + up[9, r] * k, r / 6
                e = up[j, 0] * (1 - l) + up[j, 6] * l
                m = (up[5, 0] * (1 - k) + up[9, 0] * k) * (1 - l) + (up[5, 6] * (1 - k) + up[9, 6] * k) * l
                up[j, r] = p + e - m
        half = np.concatenate([low, up, over], 1)
        s.G = np.concatenate([half[:0:-1] * [-1, 1, 1], half], 0)
        s.n = len(s.ys)
        s.rows = s.G.shape[1]
        s.hole = [(19, 23, s.n, s.n + 6), (5, 9, s.n, s.n + 6)]
        s.low = float(np.nanmin(up[5:10, 0, 1]))
        # sleeve
        J = np.array(BASE["along"]) / 1e4
        S = pick(lambda b: np.array(b["sleeve"]) / 1e4).transpose(1, 0, 2)
        l = np.zeros((20, 3))
        for r in range(7):
            l[8 - r], l[(12 + r) % 20] = up[5, r], up[9, r]
        for q in range(5):
            l[8 + q], l[(2 - q) % 20] = up[5 + q, 0], up[5 + q, 6]
        S = S + (l - S[:, 0])[:, None] * (1 - st(0, 0.11, J))[None, :, None]
        S = np.concatenate([S[:, :1], rows(S, s.ts, J)], 1)
        o = (10 + np.arange(21)) % 20
        S = S[o]
        a = -180 + 18.0 * np.arange(21)
        if arm:
            m = S[:-1].mean(0)[None]
            S[:, 1:] += unit(S - m)[:, 1:] * arm(a[:, None], s.ts[None])[..., None]
        s.S, s.a = S, np.broadcast_to(a[:, None], S.shape[:2]).copy()
        s.front = None
        # metres from the armhole for every corner of trunk and sleeve: 0 along its whole edge, so a line painted there runs exactly on it
        g, n = s.G, s.n
        s.edge = np.concatenate([g[19:24, n], g[23, n + 1 : n + 7], g[19:23, n + 6][::-1], g[19, n : n + 6][::-1]])
        s.off = near_line(g * np.where(g[..., :1] < 0, [-1, 1, 1], [1, 1, 1]), s.edge, 200)
        for i in (19, 5):
            s.off[[i, i + 4], n : n + 7] = 0
            s.off[i : i + 5, [n, n + 6]] = 0
        s.far_off = np.concatenate([np.zeros((21, 1)), np.cumsum(np.linalg.norm(np.diff(S, axis=1), axis=-1), axis=1)], 1)

    def painted(s, shade, seed):
        return lambda q: (shade(q) if callable(shade) else shade) + form(q, s.light) + brush(q, s.hand, seed=seed)

    def sleeve(s, shade=1.0, **k):
        return Patch(s.S, bones=sleeve, loop=True, pair=True, more={"a": s.a, "off": s.far_off}, shade=s.painted(shade, 5), **k)

    def trunk(s, hem, shade=1.0, **k):
        coat = k.pop("coat", {})
        return Patch(s.G, bones=lambda q: trunk(q, hem, arms=s.low, **coat), loop=True, hole=s.hole, more={"off": s.off}, shade=s.painted(shade, 7), **k)

    def place(s, x, y, behind=False):
        """the cloth of the front (or the back) at x and height y: places and normals"""
        x, y = np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float))
        shape = x.shape
        x, y = x.ravel(), y.ravel()
        if s.front is None:
            p = Patch(s.G, loop=True)
            s.gi, s.gj = np.linspace(0, 28, 28 * 8 + 1), np.linspace(0, s.rows - 1, (s.rows - 1) * 8 + 1)
            s.front = p.on(s.gi, s.gj)
        D = s.front
        i, j = (14 + np.sign(x + 1e-9) * 0 + x / 0.036) if not behind else np.where(x > 0, 28 - x / 0.03, -x / 0.03), np.interp(y, D[14 * 8, :, 1], s.gj)

        def look(i, j):
            a, b = np.clip(i * 8, 0, 28 * 8 - 1e-6), np.clip(j * 8, 0, len(s.gj) - 1 - 1e-6)
            k, l = a.astype(int), b.astype(int)
            f, g = (a - k)[:, None], (b - l)[:, None]
            return (D[k, l] * (1 - f) + D[k + 1, l] * f) * (1 - g) + (D[k, l + 1] * (1 - f) + D[k + 1, l + 1] * f) * g

        lo, hi = (0, 28) if behind else (7.5, 20.5)
        for _ in range(14):
            P = look(i, j)
            dx = (look(i + 0.1, j) - look(i - 0.1, j))[:, 0] / 0.2
            dy = (look(i, j + 0.1) - look(i, j - 0.1))[:, 1] / 0.2
            i = np.clip(i + 0.8 * (x - P[:, 0]) / np.where(np.abs(dx) < 0.008, 0.008 * np.where(dx < 0, -1, 1), dx), lo, hi)
            j = np.clip(j + 0.8 * (y - P[:, 1]) / np.maximum(dy, 0.004), 0, s.rows - 1)
        P = look(i, j)
        n = unit(np.cross(look(i + 0.3, j) - look(i - 0.3, j), look(i, j + 0.3) - look(i, j - 0.3)))
        n = n * np.where((n * (P - [0, 0, 0.01]) * [1, 0, 1]).sum(1) < 0, -1, 1)[:, None]
        return P.reshape(*shape, 3), n.reshape(*shape, 3)


def band(top, ys, r, inside=0.006, **k):
    """a band round the hem: ys = heights from below to above, r(th, y) = metres from the axis"""
    th = np.radians(np.linspace(0, 360, 29) - 180)  # 0 and 28 = behind, 14 = front, > 14 = right hand
    ys = np.asarray(ys, float)
    R = r(np.degrees(np.abs(th))[:, None], ys[None])
    G = np.stack([R * np.sin(th)[:, None], np.broadcast_to(ys, R.shape), 0.01 - R * np.cos(th)[:, None]], -1)
    G[[0, 14, 28], :, 0] = 0
    return G


def near_line(P, line, n=40):
    """metres from every place to a line in space (soft through its points)"""
    c = curve(line)(np.linspace(0, 1, n))
    best = np.full(P.shape[:-1], 9.0)
    for a, b in zip(c[:-1], c[1:]):
        d = b - a
        t = np.clip((P - a) @ d / (d @ d), 0, 1)
        best = np.minimum(best, np.linalg.norm(P - a - t[..., None] * d, axis=-1))
    return best


# ---- small pieces that lie on the cloth ----
def button(top, x, y, r=0.0105, thick=0.0045, col=1, n=12, far=True, name="button", hem=None):
    """a round button with a soft dome at the place x, y of the front; the cloth round it gets its shade by ring()"""
    p, m = top.place(np.array([x]), np.array([y]))
    p, m = p[0], m[0]
    up = unit(np.array([0, 1.0, 0]) - m * m[1])
    side = np.cross(up, m)

    def f(u, v):
        a, v = np.asarray(u, float) * TAU, np.asarray(v, float)
        k = np.interp(v, [0, 0.35, 0.6, 1], [1.0, 1.0, 0.72, 0])[..., None] * r
        z = np.interp(v, [0, 0.35, 0.6, 1], [-0.4, 0.55, 0.92, 1.0])[..., None] * thick
        return p + (np.cos(a)[..., None] * side + np.sin(a)[..., None] * up) * k + m * z

    def shade(q):
        d = np.linalg.norm(q.P - p, axis=-1) / r
        light = ((q.P - p) @ up + (q.P - p) @ side * -0.5) / r
        return 1.0 - 0.24 * st(0.74, 0.98, d) + 0.05 * bell(d - 0.62, 0.12) + 0.05 * np.clip(light, -1, 1)

    s = Sheet(f, (n, 3), (4, 1) if far else None, col, shade, out=0, name=name, steps=[0, 0.35, 0.6, 1], farf=lambda u, v: f(np.asarray(u, float) + 0.125, 0.35 + 0.65 * np.asarray(v, float)), fine=1.25, bones=lambda q: trunk(q, hem if hem is not None else top.ys.min()))
    m_ = m
    s.out = 1 if (s.normal(np.array([0.1]), np.array([0.8]), raw=True)[0] @ m_) * s.out > 0 else -1
    return s


def ring(q, places, r=0.0105):
    """the shade round buttons at these places (x, y) of the front"""
    k = np.zeros(q.x.shape)
    for x, y in places:
        d = np.hypot(q.x - x, q.y - y)
        k = np.maximum(k, np.where(q.z < 0, 0.30 * np.exp(-np.maximum(d - r, 0) / 0.0028), 0))
    return -k


def plate(top, line, up, wide, high, thick=0.003, shade=None, col=0, near=(5, 3), pair=False, name="plate", hem=None, tuck=True, fine=1.1):
    """a flat piece on the front that is sewn on above and stands off a little below (flap, tab, patch). line(u) -> x, y of its upper edge (u from 0 to 1 towards the right hand); up: how far below the edge v = 1 lies; wide, high: only for the shade; shade(q, d): d = metres from the outline"""

    def f(u, v):
        u, v = np.asarray(u, float), np.asarray(v, float)
        x, y = line(u)
        w = np.interp(v, [0, 0.10, 1], [0.02, 0, 1]) if tuck else v
        p, n = top.place(x, y - up(u) * (1 - w))
        h = np.interp(v, [0, 0.10, 0.5, 1], [0.0, thick, thick * 0.85, 0.0011]) if tuck else thick
        return p + n * np.asarray(h)[..., None]

    def paint(q):
        w = np.interp(q.v, [0, 0.10, 1], [0.02, 0, 1])
        d = np.minimum(np.minimum(q.u, 1 - q.u) * wide, np.minimum(w, 1 - w) * high)
        k = 1.01 - 0.30 * bell(d, 0.0013) - 0.04 * np.exp(-d / 0.004)
        return shade(q, d, k) if shade else k

    s = Sheet(f, near, None, col, paint, out=-1, name=name, steps=[0, 0.10, 0.5, 1] if tuck else None, fine=fine, bones=lambda q: trunk(q, hem if hem is not None else top.ys.min()))
    s.pair = pair
    return s


def frame(x, y, cx, cy, wide, high, tilt=0.0):
    """metres outside of a flat rectangle with this middle (< 0 inside); tilt: degrees, + = higher towards the right hand"""
    c, s = math.cos(math.radians(tilt)), math.sin(math.radians(tilt))
    a, b = (x - cx) * c + (y - cy) * s, -(x - cx) * s + (y - cy) * c
    dx, dy = np.abs(a) - wide / 2, np.abs(b) - high / 2
    return np.where((dx > 0) & (dy > 0), np.hypot(np.maximum(dx, 0), np.maximum(dy, 0)), np.maximum(dx, dy)), a, b


def collar(low, high, rim=0.0028, inside=0.016, gap=-0.0004, corner=0.006, line=2, col=0, fine=1.3, near=26, far=8, middle=0.0284, name="collar"):
    """a collar that stands round the neck, closed in front. low, high: (front, side, behind) as (metres from the middle of the neck, height). rim: a thin light line that looks out above it (colour number line), 0 = none"""
    at = np.array([0, 90, 180.0])
    n = 33
    t = np.linspace(0, 1, n)
    a = 360 * t  # from the front over the left hand round the back to the front again
    b = np.minimum(a, 360 - a)
    w = (1 - np.cos(np.radians(b))) / 2  # soft from the front to behind, the side a value of its own
    get = lambda three, k: (three[0][k] * (1 - w) + three[2][k] * w) + (three[1][k] - (three[0][k] + three[2][k]) / 2) * np.sin(np.radians(b)) ** 2
    r0, y0, r1, y1 = get(low, 0), get(low, 1), get(high, 0), get(high, 1)
    # rounded corners in front
    way_ = np.radians(b) * r1
    y1 = y1 - corner * (1 - st(0, 0.011, way_)) ** 1.5
    g = np.where(b < 1, gap, 0) * np.where(a < 180, -1, 1)  # below 0: the ends lie over each other and nothing looks through
    # v: foot, half way, edge, light line up, over, down inside
    R = np.stack([r0 - 0.004, r0, r0 * 0.45 + r1 * 0.55 + 0.0006, r1, r1 - 0.0014, r1 - 0.0022, r1 - 0.0045, r1 - 0.0055], 1)
    Y = np.stack([y0 - 0.006, y0, y0 * 0.45 + y1 * 0.55, y1, y1 + 0.0004, y1 + rim, y1 + rim, y1 - inside], 1)
    x = np.radians(a)[:, None]
    G = np.stack([-R * np.sin(x) + g[:, None], Y, middle - R * np.cos(x)], -1)

    def color(q):
        end = np.minimum(q.i, n - 1 - q.i) / (n - 1) * 0.35
        return np.where((q.j > 3.5) & (end > 0.0011), line if rim else col, col)

    def shade(q):
        k = 1.0 - 0.24 * np.exp(-np.maximum(q.y - np.interp(q.i, np.arange(n), y0), 0) / 0.0045) * (q.j < 3)
        k = k - 0.30 * bell(q.j - 3.6, 0.16) + 0.04 * bell(q.j - 2.9, 0.25)
        k = k - np.where(q.j > 6.05, 0.10 + 0.20 * st(6.0, 7.0, q.j), 0)
        end = np.minimum(q.i, n - 1 - q.i) / (n - 1) * 0.35
        return k - 0.46 * bell(end, 0.0019) * (q.j < 3.5) - 0.10 * bell(end, 0.006) * (q.j < 3.5)

    i = np.concatenate([[0, 0.55], np.linspace(1.3, n - 2.3, near - 3), [n - 1.55, n - 1]])
    return Patch(G, col=color, shade=shade, bones=lambda q: {"chest": np.ones(q.x.shape)}, near=(i, np.arange(8)), far=(np.linspace(0, n - 1, far + 1), [0, 3, 5]), weld=False, fine=fine, name=name, out=1)


def wrist(mix, start, end, r=(0.0375, 0.0350), col=3, name="cuff", far=True, deep=0.010):
    """a shirt cuff that looks out of the sleeve: from start to end (metres from the shoulder along the arm)"""
    d = FORE
    f = unit(np.array([0, 0, -1.0]) - d * -d[2])
    u = np.cross(d, f)
    u = u if u[0] > 0 else -u
    a = np.radians(-180 + 18.0 * np.arange(21))
    t = np.array([start, end - 0.001, end, end, end - deep])
    R = np.array([r[0], r[1] + 0.0004, r[1] - 0.0006, r[1] - 0.0026, r[1] - 0.0030])
    c = ELBOW + d * (t - LONG)[:, None]
    # the arm in the sleeve lies a little behind and inside of the line of the bones
    J = np.array(BASE["along"]) / 1e4
    S = np.array(BASE["slim"]["sleeve"]).transpose(1, 0, 2) / 1e4
    m = rows(S, np.minimum(t, 0.372), J).mean(0)
    off = m - (ELBOW + d * (np.minimum(t, 0.372) - LONG)[:, None])
    c = c + off - (off @ d)[:, None] * d
    G = c[None] + R[None, :, None] * (np.cos(a)[:, None, None] * u + np.sin(a)[:, None, None] * f)
    return Patch(G, col=col, shade=lambda q: 1.0 - 0.22 * np.exp(-np.maximum(q.s - (0.012), 0) / 0.004) - 0.28 * st(2.8, 3.4, q.j), bones=sleeve, loop=True, pair=True, near=(np.arange(0, 21, 1.25), np.arange(5)), far=(np.arange(0, 21, 4), [0, 1]) if far else False, weld=False, fine=0.9, name=name)


def bare(start, name="arm"):
    """the arm itself, in the colour of the skin (col 2 of the garment), from under a short sleeve (start: metres from the shoulder) over the wrist of the hand (js/people/hands.js: an oval of 15 x 22 mm), with which its end turns"""
    wrist = np.linalg.norm(WRIST - ELBOW) + LONG
    t = np.concatenate([[start], [x for x in (0.110, 0.140, 0.168, 0.186, 0.2003, 0.214, 0.232, 0.260, 0.300) if x > start + 0.012], wrist + np.array([-0.060, -0.040, -0.018, -0.0020, 0.0085])])
    k = st(-0.03, 0.03, t - LONG)[:, None]
    d = unit(UPPER * (1 - k) + FORE * k)
    f = unit(np.array([0, 0, -1.0]) - d * -d[:, 2:])
    u = np.cross(d, f)
    u = u * np.sign(u[:, :1])
    m = np.mean([np.where(x[:, None] < LONG, ARM + UPPER * x[:, None], ELBOW + FORE * (x[:, None] - LONG)) for x in (t - 0.016, t, t + 0.016)], 0)
    a = np.radians(-180 + 18.0 * np.arange(21))
    at = wrist + np.array([-0.32, -0.24, -0.193, -0.150, -0.110, -0.036, -0.016, -0.0045, -0.0030])
    wide, deep = np.interp(t, at, np.array([28, 26.5, 24.5, 24.5, 22.5, 17.4, 16.7, 16.3, 13.8]) * 1e-3), np.interp(t, at, np.array([31, 29, 26.5, 27, 25, 21.8, 21.7, 23.0, 20.0]) * 1e-3)
    G = m[None] + (np.cos(a)[:, None] * wide)[..., None] * u[None] + (np.sin(a)[:, None] * deep)[..., None] * f[None]
    # the last four rings are the oval of the hand itself (PALM in js/people/hands.js), first a breath outside it, at last below it: arm and hand run into each other without an edge
    h0 = unit(np.array([0.4131, 0.716, 0.0122]) - WRIST)
    n0 = np.array([-0.62, -0.78, 0.04])
    n0 = unit(n0 - h0 * (n0 @ h0))
    t0 = np.cross(h0, n0)
    t0 = t0 * -np.sign(t0[2])
    c, z = np.sin(a), -np.cos(a)
    for i, (x, over) in enumerate(((-0.040, 0.0016), (-0.018, 0.0016), (-0.0020, 0.0005), (0.0085, -0.0018)), len(t) - 4):
        w, d2 = np.interp(x, [-0.046, -0.02, 0.002, 0.02], [0.0205, 0.0200, 0.0225, 0.0285]), np.interp(x, [-0.046, -0.02, 0.002, 0.02], [0.0165, 0.0155, 0.0148, 0.0152])
        G[:, i] = WRIST + (FORE if x < 0 else h0) * x + (np.sign(c) * np.abs(c) ** 0.8 * (w + over))[:, None] * t0 + (np.sign(z) * np.abs(z) ** 0.9 * (d2 + over))[:, None] * n0

    def bones(q):
        h = 1 - np.clip((0.004 - along(q.P) + wrist) / 0.022, 0, 1)
        return {**{b: w * (1 - h) for b, w in sleeve(q).items()}, "handR": h}

    n = len(t) - 1
    return Patch(G, col=2, shade=lambda q: 1.0 - 0.13 * np.exp(-np.maximum(along(q.P) - start - 0.045, 0) / 0.010), bones=bones, loop=True, pair=True, near=(np.linspace(0, 20, 13), np.arange(n + 1)), far=(np.linspace(0, 20, 6), [0, n // 2 - 1, n - 1]), weld=False, fine=0.6, name=name)


# ---- knitted bands, the hood on the back, cords, the shirt under it ----
def ribs(m, pitch=0.0094):
    """the painted ribs of a knitted band; m: metres across them"""
    return -0.105 * bell(np.mod(m + pitch / 2, pitch) - pitch / 2, pitch * 0.17)


def ribbed(top, low, high, col=0, name="band"):
    """the knitted band below: between these two heights; the cloth above falls over it"""
    y = np.array([low + 0.009, low, low + 0.003, (low + high) / 2 - 0.0025, high - 0.010, high])
    G = band(top, y, lambda th, _: measured("wide", th, np.clip(y, 0.70, 0.725)[None]) + np.array([-8.6, -3, -1, 0, -1, -6]) / 1000)
    shade = lambda q: 0.98 + ribs(q.r, 0.0095) * st(0.6, 1.4, q.j) - 0.22 * np.exp(-(high - 0.002 - q.y) / 0.005) - 0.25 * (q.j < 0.8) - 0.10 * bell(q.y - low - 0.004, 0.002) + form(q, top.light * 0.7)
    return Patch(G, col=col, shade=shade, bones=lambda q: trunk(q, low), loop=True, near=(np.arange(29), np.arange(6)), far=([0, 2.5, 5, 7, 9, 11.5, 14, 16.5, 19, 21, 23, 25.5, 28], [1.7, 5]), weld=False, fine=1.15, name=name)


def ribbed_cuff(start=0.330, end=0.386, col=0, name="cuff"):
    """the knitted cuff: from start to end, metres from the shoulder along the arm"""
    S = np.array(BASE["wide"]["sleeve"]).transpose(1, 0, 2)[(10 + np.arange(21)) % 20] / 1e4
    C = rows(S, [start, start + 0.015, start + 0.034, end - 0.003, end, end - 0.008], np.array(BASE["along"]) / 1e4)
    m = C[:-1].mean(0)[None]
    C = m + (C - m) * np.array([0.84, 0.98, 1.0, 1.0, 0.95, 0.80])[None, :, None]
    shade = lambda q: 0.98 + ribs(q.r, 0.0092) * st(4.4, 3.8, q.j) - 0.24 * np.exp(-np.maximum(q.s - 0.012, 0) / 0.005) - 0.3 * st(4.2, 4.8, q.j)
    return Patch(C, col=col, shade=shade, bones=sleeve, loop=True, pair=True, near=(np.arange(21), np.arange(6)), far=(np.arange(0, 21, 4), [0, 3.3]), weld=False, fine=1.15, name=name)


class Hood:
    def __init__(s, at, far, up, middle=0.0284):
        """a hood that lies on the back. at: angles round the neck (0 = front … 180 = behind); far, up: for each of them eight places from the neck over the edge to the cloth under it: metres from the middle of the neck, height above the floor. 2 = edge of the opening, 5 = where it rests on the cloth, 7 = hidden under it. In front the left side lies slanting on the right one"""
        at, far, up = np.asarray(at, float), np.asarray(far, float), np.asarray(up, float)
        m = len(at)
        k = np.concatenate([np.arange(m), np.arange(m - 1)[::-1]])
        r, y = far[k].copy(), up[k].copy()
        a = np.radians(np.repeat(np.concatenate([[0], at[1:], 360 - at[1:-1][::-1], [359]])[:, None], 8, 1))
        a[0] = np.radians([0, 0, -3, -7, -10, -12, -13, -13])
        r[0, 1:] += 0.0026
        y[0, 1:] -= 0.0015
        r[-1, 1:] -= 0.0015
        s.G, s.last = np.stack([-r * np.sin(a), y, middle - r * np.cos(a)], -1), 2.0 * m - 2
        s.low = s.G[:, 5]

    def under(s, q):
        """the shade that it throws on the cloth"""
        return np.where(q.y > 0.98, -0.26 * np.exp(-near_line(q.P, s.low) / np.where(q.z > 0.02, 0.015, 0.009)), 0)

    def shade(s, q):
        edge, mid, k = s.edge, (q.i - s.last / 2) * 0.72 / s.last, 1.0
        # deep inside it is dark
        k = k - st(2.05, 1.9, q.j) * (0.10 + 0.22 * st(1.7, 0.4, q.j))
        # the hem of the opening, one seam behind, folds that run round
        k = k + seam(q.s - edge - 0.011, 0.10, 0.0010, 0.02, 0.004) - 0.05 * bell(q.s - edge, 0.0025)
        k = k + np.where(q.j > 2, seam(np.abs(q.x), 0.11, 0.0013, 0.04, 0.008) * (q.z > 0.05), 0)
        for t in (-1, 1):
            k = k + fold(mid, -q.s, [(t * 0.29, -edge - 0.030), (t * 0.20, -edge - 0.052), (t * 0.09, -edge - 0.062)], 0.010, 0.10, light=0.5 * t) + fold(mid, -q.s, [(t * 0.27, -edge - 0.060), (t * 0.19, -edge - 0.085), (t * 0.10, -edge - 0.098)], 0.010, 0.08, light=0.5 * t)
        # the left edge lies on the right one: a thin line on it, soft shade under it
        out = st(1.6, 2.2, q.j)
        k = k - 0.14 * st(5.2, 6.0, q.j) - 0.30 * bell(q.i, 0.08) * out
        return k - np.where(q.i > s.last - 1.5, 0.22 * np.exp(-near_line(q.P, s.G[0, 2:6]) / 0.005), 0) * out + brush(q, 0.018, seed=3) + 0.05 * bell(q.s - edge - 0.034, 0.018)

    def sheet(s, col=0, name="hood"):
        n = s.last
        p = Patch(s.G, col=col, shade=s.shade, bones=lambda q: {"chest": np.ones(q.x.shape)}, near=(np.concatenate([[0, 0.5], np.linspace(1, n - 1, 23), [n - 0.5, n]]), [0, 1, 2, 2.6, 3.3, 4, 4.7, 5.4, 6.2, 7]), far=(np.linspace(0, n, 9), [1, 2, 4, 6]), weld=False, name=name)
        s.edge = p.V[2] * p.high
        return p


def cord(top, x, y, start=(), off=0.0032, r=0.0031, tip=0.0010, col=1, name="cord"):
    """two cords that hang down in front (right and left): x, y = places on the front from above to below, start: the first places in space instead (where they come out of a hood)"""
    p, n = top.place(np.asarray(x, float), np.minimum(y, 1.06))
    p[:, 1] = y
    p = p + n * off
    for k, a in enumerate(start):
        p[k] = a
    c = curve(p)

    def f(u, v):
        u, v = np.asarray(u, float), np.asarray(v, float)
        m, d = c(v), unit(c(np.clip(v + 0.02, 0, 1)) - c(np.clip(v - 0.02, 0, 1)))
        o = unit(np.array([0.15, 0, -1.0]) - d * (d @ np.array([0.15, 0, -1.0]))[..., None])
        w = (r + tip * st(0.83, 0.86, v)) * np.sqrt(np.clip(1 - st(0.985, 1.0, v) * 0.6, 0, 1))
        a = (u - 0.5) * math.radians(230)
        return m + (np.cross(d, o) * np.sin(a)[..., None] + o * np.cos(a)[..., None]) * w[..., None]

    def shade(q):
        k = 1.0 - 0.22 * st(0.25, 0.5, np.abs(q.u - 0.5))
        k = k - 0.10 * bell(np.mod(q.s, 0.0075) - 0.00375, 0.0011) * (q.v < 0.83)
        return k - np.where(q.v > 0.84, 0.10, 0) - 0.3 * bell(q.v - 0.84, 0.012)

    def far(u, v):
        """from afar a flat strip that stands a little off the cloth"""
        d = unit(c(np.clip(v + 0.02, 0, 1)) - c(np.clip(v - 0.02, 0, 1)))
        return c(v) + np.cross(d, [0, 0, -1.0]) * ((np.asarray(u, float) - 0.5) * 0.0065)[..., None] + [0, 0, -0.004]

    s = Sheet(f, (4, 8), (1, 2), col, shade, name=name, steps=[0, 0.12, 0.27, 0.42, 0.57, 0.70, 0.83, 0.86, 1], farf=far, bones=lambda q: {"chest": np.ones(q.x.shape)}, fine=1.2, out=1)
    s.pair = True
    return s


def neckband(r, y, higher=0.010, col=3, far=False, line=0.017, middle=0.0284, name="shirt"):
    """the round neck of a shirt: r, y = metres from the middle of the neck and height, from below over the edge to the inside; higher: so much more behind than in front"""
    a, r, y = np.radians(np.linspace(0, 360, 17))[:, None], np.asarray(r, float)[None], np.asarray(y, float)[None]
    G = np.stack([-r * np.sin(a), y + higher * (1 - np.cos(a)) / 2, middle - r * np.cos(a) * 0.98 - 0.001 * np.cos(a)], -1)
    shade = lambda q: 0.98 - 0.16 * np.exp(-q.s / 0.008) - 0.1 * bell(q.s - line, 0.0012)
    return Patch(G, col=col, shade=shade, bones=lambda q: {"chest": np.ones(q.x.shape)}, loop=True, far=(np.arange(0, 17, 2), [0, 2]) if far else False, weld=False, name=name, fine=0.8)


# ---- the finished part ----
def nest(sizes, S):
    """rectangles (w, h) into a square of S points: always the lowest free place on the line of what lies there already. -> places or None"""
    for by in (lambda i: (-sizes[i][1], -sizes[i][0]), lambda i: (-sizes[i][0], -sizes[i][1]), lambda i: -sizes[i][0] * sizes[i][1], lambda i: -sizes[i][0] - sizes[i][1]):
        line, at = np.zeros(S, int), {}
        for i in sorted(range(len(sizes)), key=by):
            w, h = sizes[i][0] + GAP, sizes[i][1] + GAP
            if w > S or h > S:
                return None
            top = np.array([line[x : x + w].max() for x in range(S - w + 1)])
            x = int(np.argmin(top))
            if top[x] + h > S:
                break
            at[i] = (x + GAP // 2, int(top[x]) + GAP // 2)
            line[x : x + w] = top[x] + h
        else:
            return [at[i] for i in range(len(sizes))]
    return None


def layout(sheets, S):
    """as many points a metre as go into the picture"""
    sizes = lambda k: [(max(4, min(S - GAP, round(p.wide * (0.5 if p.half else 1) * k * p.fine))), max(4, min(S - GAP, round(p.high * k * p.fine)))) for p in sheets]
    lo, hi = 100.0, 5000.0
    for _ in range(18):
        k = (lo * hi) ** 0.5
        if nest(sizes(k), S):
            lo = k
        else:
            hi = k
    z = sizes(lo)
    return z, nest(z, S), lo


def smooth(P, N, I, on, calm=2):
    """one normal for corners at the same place, by the angles of the faces round them; on: which corners take part. calm: so many times every normal takes half of its neighbours, so that the border of the light runs in one soft line"""
    key = np.round(P * 1e5).astype(np.int64)
    _, same = np.unique(key, axis=0, return_inverse=True)
    same = same.ravel()
    n = np.zeros((same.max() + 1, 3))
    T_ = I[on[I].all(1)]
    f = unit(np.cross(P[T_[:, 1]] - P[T_[:, 0]], P[T_[:, 2]] - P[T_[:, 0]]))
    for k in range(3):
        a, b = unit(P[T_[:, (k + 1) % 3]] - P[T_[:, k]]), unit(P[T_[:, (k + 2) % 3]] - P[T_[:, k]])
        np.add.at(n, same[T_[:, k]], f * np.arccos(np.clip((a * b).sum(1), -1, 1))[:, None])
    N = N.copy()
    ok = on & (np.linalg.norm(n[same], axis=1) > 1e-6)
    n = unit(n)
    e = np.unique(np.sort(np.concatenate([same[T_[:, [0, 1]]], same[T_[:, [1, 2]]], same[T_[:, [2, 0]]]]), axis=1), axis=0)
    for _ in range(calm):
        b, c = np.zeros(n.shape), np.zeros(len(n))
        for x, y in ((0, 1), (1, 0)):
            np.add.at(b, e[:, x], n[e[:, y]])
            np.add.at(c, e[:, x], 1)
        n = unit(n + b / np.maximum(c, 1)[:, None])
    m = n[same]
    N[ok] = m[ok]
    return N


def save(folder, name, sheets, col, rest="#fdfaf4", size=512, **more):
    """like save() of common/part.py, and: pieces that are there twice (pair), normals that run on over all pieces with weld"""
    os.makedirs(os.path.join(folder, "index"), exist_ok=True)
    px, at, k = layout(sheets, size)
    pic = np.zeros((size, size, 4), np.float32)
    pic[..., 3] = 1
    near, far = [], []
    g = GAP // 2
    for s, (w, h), (x, y) in zip(sheets, px, at):
        pic[y - g : y + h + g, x - g : x + w + g] = s.paint(w, h, g)
    soft = cv2.GaussianBlur(pic, (0, 0), 1.5)
    for s, (w, h), (x, y) in zip(sheets, px, at):
        for kind, list_ in ((False, near), (True, far)):
            if not (s.far if kind else s.near):
                continue
            u, v, P, N, I = s.net(kind)
            W = np.zeros((len(u), len(BONES)))
            if isinstance(s, Patch):
                for b, a in s.bones(s.asked).items():
                    W[:, NO[b]] += np.broadcast_to(a, s.asked.x.shape).ravel()
            else:
                W = loads(s, u, v)
            if more.get("lap"):  # a knitted band lies on the lap by itself (ffBand in js/people/look.js), it does not turn up like the front of a jacket
                W[:, NO["hips"]] += W[:, NO["coat"]]
                W[:, NO["coat"]] = 0
            t = 1 - np.abs(2 * u - 1) if s.half else u
            U = np.stack([x + 0.5 + t * (w - 1), y + 0.5 + v * (h - 1)], 1)
            c = soft[np.clip(U[:, 1].astype(int), y + 1, max(y + 1, y + h - 2)), np.clip(U[:, 0].astype(int), x + 1, max(x + 1, x + w - 2))]
            weld = np.full(len(u), bool(getattr(s, "weld", False)))
            list_.append((P, N, I, W, U / size, c, weld))
            if getattr(s, "pair", False):
                list_.append((P * [-1, 1, 1], N * [-1, 1, 1], I[:, ::-1], W[:, SWAP], U / size, c, weld))

    def one(l):
        n = np.cumsum([0] + [len(p[0]) for p in l])
        P, N, W, U, C, on = [np.concatenate([p[k] for p in l]) for k in (0, 1, 3, 4, 5, 6)]
        I = np.concatenate([p[2] + n[i] for i, p in enumerate(l)])
        P = np.round(P, 6)
        return P, smooth(P, N, I, on), I, W, U, C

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
