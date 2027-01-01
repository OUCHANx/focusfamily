"""Wings and a cape on the back.   python tools/blender/folk/wings.py <parts folder> [back_wings …]
How they lie on every top: common/straps.py. free = 1 in the index line: long hair is not laid over it, the thing stands so far out that one sees it on the hair; its straps stay on the cloth. hang = SHELL, the table of the shoulders a cape is made for, arms and all: the app moves the collar by the difference to the worn top; from the shoulder blades down all is moved as one piece, so that cloth and lining stay together."""
import os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common.straps import *
from common.hat import star_line, button

CHEST = lambda q: {"chest": 1}


# feathers are thin and let the light through: both sides look up to it
LIT = np.array([0, 0.95, 0])


class Wing:
    """One small wing: a plane that begins between the shoulder blades and is swept back a little, a = metres outwards, b = metres up, w = metres to the back. k: 1 right hand side, -1 left.
    Its feathers are rows, each a closed soft cushion with a round tip for every feather, one over the other, the shortest on top and thickest: so the wing keeps its shape from the side and from the front, and the ink line goes round every row."""

    def __init__(s, k, back=20):
        g = math.radians(back)
        s.e1, s.up = np.array([k * math.cos(g), 0, math.sin(g)]), np.array([-k * math.sin(g), 0.0, math.cos(g)])
        s.at, s.k = np.array([k * 0.020, 0.972, 0.118]), k
        # the bone: out of the plate, up beside the neck and out over the shoulder
        s.arm = curve([(0, 0), (0.060, 0.030), (0.116, 0.078), (0.160, 0.118), (0.192, 0.136)])

    def put(s, a, b, w):
        # it is a little hollow towards the front, as a hand that holds water
        w = w + 0.016 * np.sin(np.clip(a / 0.26, 0, 1.2) * math.pi) - 0.10 * np.maximum(-b, 0)
        return s.at + a[..., None] * s.e1 + np.array([0, 1.0, 0]) * b[..., None] + w[..., None] * s.up

    def row(s, feathers, thick, light, near=4, start=0.006, deep=0.23, below=0.0, rows=((0, 0), (0.62, 1.0), (1, 0), (0.62, -1.0), (0, 0)), far=None, name="row", lines=0.15):
        """feathers: (place on the bone 0..1, direction in degrees (0 = outwards, 90 = up), length), from the uppermost to the innermost; thick: half of the cushion's; light: its shade; below: so far the row above it throws its shade"""
        F, n = np.array(feathers, float), len(feathers)
        mid = (np.arange(n) + 0.5) / n
        ext = lambda c: np.concatenate([[1.5 * F[0, c] - 0.5 * F[1, c]], F[:, c], [1.5 * F[-1, c] - 0.5 * F[-2, c]]])
        grid = np.concatenate([[0], mid, [1]])
        G = [(lambda e: (lambda u: np.interp(u, grid, e)))(ext(c)) for c in range(3)]

        def corners(m):
            """the steps along u: the notch between two feathers and m - 1 places on each round tip"""
            q = {3: (-1, -0.52, 0.52), 4: (-1, -0.70, 0, 0.70), 5: (-1, -0.80, -0.30, 0.30, 0.80)}[m]
            return np.array([(i + (x + 1) / 2) / n for i in range(n) for x in q] + [1.0])

        def over(m):
            c = corners(m)
            return lambda u: np.interp(np.asarray(u, float), np.linspace(0, 1, len(c)), c)

        side = lambda u: 2 * np.mod(np.clip(u, 0, 1 - 1e-9) * n, 1) - 1

        def surface(steps, shape):
            v0, d0, h0 = np.linspace(0, 1, len(shape)), [p[0] for p in shape], [p[1] for p in shape]

            def f(u, v):
                u, v = np.broadcast_arrays(steps(u), np.asarray(v, float))
                t, g, l = np.clip(G[0](u), 0, 1), np.radians(G[1](u)), G[2](u)
                x = side(u)
                l = l * (1 - deep * np.abs(x) ** 2.8)
                p = s.arm(t)
                d = -start + (l + start) * np.interp(v, v0, d0)
                h = thick * np.interp(v, v0, h0) * (1 - 0.35 * x * x)
                return s.put(p[..., 0] + d * np.cos(g), p[..., 1] + d * np.sin(g), h)

            return f

        up = over(near)

        def paint(q):
            x, d = side(up(q.u)), np.interp(q.v, np.linspace(0, 1, len(rows)), [p[0] for p in rows])
            k = light - 0.20 * st(0.86, 1.0, np.abs(x)) * st(0.10, 0.45, d) * lines / 0.15 - 0.05 * bell(x, 0.10) * st(0.25, 0.5, d) * st(0.95, 0.8, d) - 0.15 * st(below + 0.13, below - 0.04, d) * (below > 0)
            return k

        look = lambda m, q: unit(0.30 * m + 0.30 * np.where((q.v < 0.5)[..., None], s.up, -s.up) + LIT)
        if far:
            return Sheet(surface(over(far), ((0, 1), (1, 0), (0, -1))), None, (n * far, 2), shade=light, bones=CHEST, name=name, fine=0.3, bend=lambda m, q: 0 * m + unit(LIT), out=s.k)
        return Sheet(surface(up, rows), (n * near, len(rows) - 1), None, shade=paint, bones=CHEST, name=name, bend=look, out=s.k)


# (place on the bone, direction, length)
LONG = ((1.0, 40, 0.098), (0.93, 17, 0.130), (0.80, -6, 0.142), (0.64, -28, 0.134), (0.46, -51, 0.114), (0.27, -76, 0.086))
MIDDLE = ((0.97, 26, 0.055), (0.83, -1, 0.072), (0.64, -26, 0.074), (0.43, -52, 0.064), (0.22, -78, 0.048))
SHORT = ((0.94, 20, 0.027), (0.72, -14, 0.037), (0.46, -42, 0.036), (0.18, -72, 0.026))


def back_wings(folder):
    """Two small wings with three rows of soft feathers, held by a small round plate between the shoulder blades and two thin straps that go under the arms."""
    out = []
    for k in (1, -1):
        w = Wing(k)
        out.append(w.row(LONG, 0.0065, 0.97, below=0.62, name="long"))
        out.append(w.row(MIDDLE, 0.0125, 1.01, below=0.55, name="middle"))
        out.append(w.row(SHORT, 0.0185, 1.05, name="short", start=0.015, rows=((0, 0), (0.45, 1.0), (1, 0), (0.45, -1.0), (0, 0)), lines=0.10))
        out.append(w.row(tuple(LONG[i] for i in (0, 1, 2, 3, 5)), 0.007, 0.92, far=3, name="whole"))
        ring = [(k * x, y, z) for x, y, z in ((0.022, 0.985, 0.104), (0.050, 1.045, 0.100), (0.078, 1.105, 0.058), (0.088, 1.125, 0.0), (0.096, 1.07, -0.065), (0.103, 0.985, -0.095), (0.120, 0.920, -0.066), (0.134, 0.895, -0.01), (0.120, 0.900, 0.050), (0.070, 0.935, 0.094), (0.022, 0.960, 0.104))]
        out.append(strap(ring, 0.0125, 0.0035, near=(3, 14), far=(0, 0.12, 0.22, 0.31, 0.44, 0.60, 0.80, 1), high=0.011, fine=0.6, lift=lambda v: 0.0030 + 0.0030 * st(0.27, 0.19, v) + 0.0040 * st(0.5, 0.65, v), shade=lambda q: 0.95, steps=[0, 0.11, 0.18, 0.24, 0.31, 0.40, 0.47, 0.525, 0.575, 0.625, 0.68, 0.74, 0.81, 0.90, 1], stitch=0.0))
    # the plate lies on the back over the ends of straps and wings
    k = np.linspace(0, TAU, 14, endpoint=False)
    oval = np.stack([0.036 * np.sign(np.cos(k)) * np.abs(np.cos(k)) ** 0.8, 0.026 * np.sign(np.sin(k)) * np.abs(np.sin(k)) ** 0.8], 1)
    lay_ = lambda x, y, z: np.array([0, 0.972, 0.1165]) + np.stack([np.asarray(x, float), np.asarray(y, float), np.asarray(z, float) - 4.0 * np.asarray(x, float) ** 2], -1)
    out.append(Sheet(button(oval, 0.017, lay_, 0.35), (14, 3), None, col=1, steps=[0, 0.3, 0.5, 1], shade=lambda q: 0.97 + 0.04 * st(0.5, 0.9, q.v) - 0.18 * st(0.3, 0.05, q.v) - 0.14 * bell(q.v - 0.52, 0.035), bones=CHEST, name="plate", fine=1.2))
    save(folder, "back_wings", out, ["own", "acc", None], free=1)


# ---------- the cape ----------
# the middle shoulders with the upper arms, millimetres from the middle of the chest: a row for every 15 degrees up (from 0), a number for every 15 degrees round (from behind to the front). The app gets them with the index line (hang)
SHELL = [
    [103, 106, 115, 128, 137, 136, 134, 134, 133, 129, 125, 123, 123],
    [108, 111, 120, 138, 172, 215, 210, 169, 145, 134, 129, 124, 123],
    [121, 125, 140, 157, 185, 217, 214, 176, 155, 144, 137, 129, 127],
    [146, 150, 164, 183, 206, 216, 210, 189, 171, 159, 148, 139, 137],
    [187, 190, 198, 208, 213, 215, 211, 200, 187, 175, 168, 159, 156],
    [214, 213, 213, 213, 212, 205, 197, 194, 189, 184, 181, 176, 173],
]


def over_(t, s, d):
    """the place there on the shoulders of whoever wears a cape, d above the cloth; s from 7 (0 degrees) up"""
    t, s = np.broadcast_arrays(np.asarray(t, float), np.asarray(s, float))
    N = np.array(SHELL) / 1000
    a = np.clip(np.abs(t) / STEP, 0, 11.999)
    b = np.clip(s - 7, 0, 4.999)
    i, k = a.astype(int), b.astype(int)
    # soft between the numbers, so that no edge is seen where a row begins
    f, g = a - i, b - k
    f, g = f * f * (3 - 2 * f) * 0.5 + f * 0.5, g
    r = (N[k, i] * (1 - f) + N[k, i + 1] * f) * (1 - g) + (N[k + 1, i] * (1 - f) + N[k + 1, i + 1] * f) * g + d
    up = (s - 7) * STEP
    return np.stack([r * np.cos(up) * np.sin(t), 0.95 + r * np.sin(up), r * np.cos(up) * np.cos(t)], -1)


SHOULDER, DOWN = np.array([0.1231, 1.0749, 0.0243]), math.radians(25)
ROWS = [0.930, 0.855, 0.775, 0.700, 0.625]
WIDE = [0.222, 0.256, 0.279, 0.294, 0.302]
SIDE = [0.103, 0.121, 0.130, 0.134, 0.135]
DEEP = [0.130, 0.154, 0.170, 0.181, 0.187]


def cape_hangs(u, v, lift=0.0, waves=3.5):
    """where the cloth hangs when the arms hang down. u across from her left to her right edge, v from below the collar to the hem; lift: so far inside"""
    w = 2 * u - 1
    a = np.abs(w)
    g = math.radians
    # the lining keeps away from the cloth where both bend over the back; at the sides they meet
    far = lift * (1 + 2.5 * (1 - a**4))
    # small gathers begin below the collar and open into the folds
    small = np.cos(w * waves * math.pi) * (1 - 0.20 * a)
    rows = [over_(w * g(70), 10.45 - 0.15 * a**2, 0.0010 + 0.004 * a**4 - far), over_(w * g(67), 9.55 + 0.05 * a**2, 0.0140 + 0.0015 * small + 0.0005 * a**4 - far), over_(w * g(64.5), 8.55 + 0.20 * a**2, 0.0125 + 0.0040 * small + 0.0075 * st(0.30, 0.55, a) - far)]
    for y, x, e, m in zip(ROWS, WIDE, SIDE, DEEP):
        fold = (0.0065 + 0.0095 * float(st(0.96, 0.66, y))) * np.cos(w * waves * math.pi) * (1 - 0.20 * a)
        z = m - (m - e) * a**3 + fold - lift - (far - lift) * 0.5 * float(st(0.86, 0.93, y))
        rows.append(np.stack([w * x + 0.10 * fold * np.sign(w), np.full(w.shape, y) + 0.010 * a**2, z], -1))
    n = len(rows) - 1
    P = np.stack(rows, 0)
    k = np.clip(v, 0, 1) * n
    i = np.minimum(k.astype(int), n - 1)
    t = (k - i)[..., None]
    at = lambda j: np.take_along_axis(P, np.clip(j, 0, n)[None, ..., None].repeat(3, -1), 0)[0]
    p0, p1, p2, p3 = at(i - 1), at(i), at(i + 1), at(i + 2)
    p0 = np.where((i == 0)[..., None], 2 * p1 - p2, p0)
    p3 = np.where((i == n - 1)[..., None], 2 * p2 - p1, p3)
    return 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t**2 + (3 * p1 - p0 - 3 * p2 + p3) * t**3)


def with_arm(u, y):
    """how much of the arm the cloth has there: its sides lie on the arms and swing with them"""
    a = np.abs(2 * u - 1)
    return st(0.24, 0.88, a) * np.interp(y, [0.60, 0.70, 0.86, 0.95, 1.05], [0.38, 0.46, 0.70, 0.62, 0.40])


def cape(lift=0.0):
    """the same in the pose of the file, with the arms a little away: the bones bring it back"""

    def f(u, v):
        u, v = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float))
        p = cape_hangs(u, v, lift)
        # the shoulders themselves are laid by the app and need no way back
        k = with_arm(u, p[..., 1]) * st(1.03, 0.94, p[..., 1])
        side = np.where(2 * u - 1 >= 0, 1.0, -1.0)
        c, s = math.cos(DOWN), math.sin(DOWN)
        # M = (1 - k) + k · (turn by DOWN about the shoulder): x' = m x + side·k·s·... solved for the place before
        ox, oy = side * SHOULDER[0], SHOULDER[1]
        m, n = 1 - k + k * c, -side * k * s
        qx, qy = p[..., 0] - ox, p[..., 1] - oy
        det = m * m + n * n
        # turned: x' = c x + side s y, y' = -side s x + c y (the arm comes down to the body)
        x = (m * qx + n * qy) / det
        y = (-n * qx + m * qy) / det
        return np.stack([x + ox, y + oy, p[..., 2]], -1)

    return f


class On:
    """the same places of a sheet with another u or v"""

    def __init__(s, q, u=None, v=None):
        s.u, s.v = q.u if u is None else np.full(np.shape(q.u), float(u)), q.v if v is None else np.full(np.shape(q.v), float(v))


def cape_bones(lift=0.0):
    def go(q):
        y = cape_hangs(np.asarray(q.u, float), np.asarray(q.v, float), lift)[..., 1]
        k = with_arm(q.u, y)
        c, h = st(0.84, 0.97, y), 1 - st(0.70, 0.84, y)
        s = np.maximum(0, 1 - c - h)
        right = np.asarray(q.u) > 0.5
        return {"chest": c * (1 - k), "spine": s * (1 - k), "hips": h * (1 - k), "armR": k * right, "armL": k * ~right}

    return go


STARS = ((-0.150, 0.705, 0.0215), (-0.020, 0.690, 0.0180), (0.118, 0.716, 0.0205), (-0.072, 0.780, 0.0155), (0.048, 0.800, 0.0150), (0.182, 0.790, 0.0125), (-0.150, 0.850, 0.0115), (-0.010, 0.870, 0.0110), (0.105, 0.888, 0.0095))


def back_cape(folder):
    """A cape: a narrow soft collar that lies round the neck and is held on the breast by one clasp with a star; the wide cloth falls from it over both shoulders with soft folds, a golden line at the hem, falling stars, a dark lining."""
    from inhand import in_star

    down = lambda q: cape_hangs(np.asarray(q.u, float), np.asarray(q.v, float))

    def stars(q):
        p = down(q)
        return np.max([in_star(p[..., 0] - x, p[..., 1] - y, r, r * 0.52, up=90 + 9 * (i % 3 - 1)) for i, (x, y, r) in enumerate(STARS)], axis=0)

    hem = lambda q: np.abs(q.v - 0.945) - 0.012
    fold = lambda q: st(0.96, 0.70, down(q)[..., 1]) * (0.5 - 0.5 * np.cos((2 * q.u - 1) * 3.5 * math.pi))
    outer = lambda q: 1.02 - 0.17 * st(0.40, 0.95, fold(q)) - 0.10 * bell(hem(q), 0.004) * (hem(q) > 0) - 0.12 * bell(stars(q) + 0.0010, 0.0013) - 0.13 * st(1.00, 1.09, down(q)[..., 1])
    side = [0, 0.09, 0.18, 0.28, 0.40, 0.55, 0.70, 0.85, 1]
    # behind the shoulders the cloth looks to the back and a little up: one clean shade
    calm = lambda m, q: unit(0.35 * m + np.array([0, 0.10, 0.9]))
    out = [
        Sheet(cape(), (22, 8), (8, 3), farf=cape(-0.008), cut=(0.18, 0.93), steps=side, col=lambda q: np.where((stars(q) > 0) | (hem(q) < 0) | (q.v > 0.995), 1, 0), shade=outer, bones=cape_bones(), name="cape", out=0, bend=calm),
        Sheet(cape(0.0050), (22, 4), None, steps=[1 / 3, 0.5, 0.67, 0.84, 1], col=0, shade=lambda q: 0.66 - 0.08 * fold(q), bones=cape_bones(0.005), name="lining", fine=0.3),
    ]
    out[1].out = -out[0].out
    # from afar the golden line is a strip of its own
    far_hem = cape(-0.008)
    out.append(Sheet(lambda u, v: far_hem(u, 0.93 + 0.07 * np.asarray(v, float)), None, (8, 1), col=1, out=out[0].out, bones=lambda q: cape_bones(-0.008)(On(q, v=0.96)), name="line", fine=0.2))
    a, b = out[0].f, out[1].f
    one = lambda u, v: np.ones(np.broadcast(u, v).shape)
    # the rims between both: the hem and the two sides
    rims = [Sheet(lambda u, v: a(u, one(u, v)) * (1 - np.asarray(v, float))[..., None] + b(u, one(u, v)) * np.asarray(v, float)[..., None], (22, 1), None, col=0, shade=0.86, bones=lambda q: cape_bones()(On(q, v=1.0)), name="hem", fine=0.4, out=1)]
    rims += [Sheet(lambda u, v, k=k: a(k * one(u, v), v) * (1 - np.asarray(u, float))[..., None] + b(k * one(u, v), v) * np.asarray(u, float)[..., None], (1, 8), None, steps=side, col=0, shade=0.92, bones=lambda q, k=k: cape_bones()(On(q, u=k)), name="edge", fine=0.4, out=1) for k in (0.0, 1.0)]
    for s, away in zip(rims, ([0, -1.0, 0], [-1.0, 0, 0], [1.0, 0, 0])):
        u, v = np.meshgrid([0.3, 0.7], [0.6, 0.8])
        s.out = 1 if (np.array(away) * s.normal(u, v, raw=True)).sum() > 0 else -1
    out += rims

    # the collar: a ring over the shoulders. f = degrees from the front
    F = [0.8, 4.5, 9, 16, 26, 38, 49, 58, 67, 76, 85, 93, 102, 116, 133, 155, 180]
    cols = np.array([-180 + f for f in F] + [180 - f for f in F[-2::-1]], float)
    ang = lambda u: np.interp(u, np.linspace(0, 1, len(cols)), cols)
    neck = lambda f: np.interp(f, [0, 10, 20, 30, 42, 60, 90, 180], [8.86, 8.92, 9.22, 9.72, 10.45, 11.05, 11.40, 11.15])

    def low(f):
        # a hand wide all the way: it stays on the shoulders, inside of the arms
        s = np.interp(f, [0, 12, 26, 38, 49, 58, 67, 76, 85, 93, 102, 116, 145, 180], [7.72, 7.78, 8.18, 8.86, 9.52, 9.98, 10.22, 10.30, 10.26, 10.18, 10.08, 9.95, 9.85, 9.80])
        return s + 0.62 * (1 - np.sqrt(np.clip(1 - np.clip(1 - f / 13, 0, 1) ** 2, 0, 1)))

    # its inner edge is turned in, so that the neck is a clean soft line on every cloth
    D = lambda v, f: np.interp(v, [0, 0.09, 0.20, 0.50, 0.90, 0.965, 1], [-0.004, 0.0085, 0.0125, 0.0120, 0.0110, 0.0085, -0.002]) + st(60, 90, f) * 0.004 * st(0.2, 0.8, v)
    round_ = lambda m, q: unit(0.7 * m + unit(q.P - np.array([0, 0.93, 0])))

    # the golden line is 1 cm wide all the way
    G = 0.21
    high = lambda v, a, b: np.where(v < 0.85, a + (b + G - a) * v / 0.85, b + G * (1 - v) / 0.15) - 0.22 * st(0.09, 0.0, v)

    def ring(u, v):
        u, v = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float))
        t = ang(u)
        f = 180 - np.abs(t)
        return over_(np.radians(t), high(v, neck(f), low(f)), D(v, f))

    def far_ring(u, v):
        t = ang(u)
        f = 180 - np.abs(t)
        a, b = neck(f), low(f)
        return over_(np.radians(t), a + (b - a) * np.interp(v, [0, 1 / 3, 2 / 3, 1], [0, 0.55, 0.84, 1]), 0.014 + 0.006 * st(60, 90, f) * v)

    rows = [0, 0.09, 0.20, 0.42, 0.64, 0.85, 0.965, 1]
    out.append(Sheet(ring, (len(cols) - 1, 7), (12, 3), farf=far_ring, steps=rows, half=True, out=0, col=lambda q: np.where(q.v > 0.85, 1, 0), shade=lambda q: 1.06 - 0.16 * st(0.10, 0.0, q.v) - 0.15 * bell(q.v - 0.842, 0.012) - 0.14 * st(0.955, 1, q.v), bones=lambda q: trunk(q, 0.35), name="collar", bend=round_))
    # the clasp
    e = 0.02
    p = over_(math.pi, 8.33, 0.0060)
    y = unit(over_(math.pi, 8.33 + e, 0.006) - over_(math.pi, 8.33 - e, 0.006))
    x = np.array([-1.0, 0, 0])
    n = np.cross(x, y)
    lay_ = lambda i, j, k: p + np.asarray(i)[..., None] * x + np.asarray(j)[..., None] * y + np.asarray(k)[..., None] * n
    k = np.linspace(0, TAU, 14, endpoint=False)
    disc = np.stack([0.0205 * np.cos(k), 0.0205 * np.sin(k)], 1)
    flat = lambda q: ((q.P - p) @ x, (q.P - p) @ y)
    out.append(Sheet(button(disc, 0.0085, lay_, 0.25), (14, 3), None, col=lambda q: np.where((q.v > 0.45) & (in_star(*flat(q), 0.0130, 0.0068) > 0), 0, 1), steps=[0, 0.3, 0.5, 1], shade=lambda q: np.where(q.v < 0.3, 0.84, 1.04) - 0.10 * bell(in_star(*flat(q), 0.0130, 0.0068) + 0.0012, 0.0010) * (q.v > 0.45), bones=lambda q: {"chest": 1}, name="clasp", fine=1.6))
    save(folder, "back_cape", out, ["own", "acc", None], hang=SHELL)


MAKE = {"back_wings": back_wings, "back_cape": back_cape}
if __name__ == "__main__":
    run(MAKE)
