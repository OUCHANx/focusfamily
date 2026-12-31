"""Glasses.   python tools/blender/folk/glasses.py <parts folder> [glasses_round …]
A pair = two rims (tubes along an outline), two glasses, the bridge over the nose and two arms that go under the hair."""
import os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common.hat import *

EYE = np.array([0.0605, 1.304])  # the middle of a glass: x, y
LEAN = 0.05  # the lower edge stands a little nearer to the face
FRONT = (0.25, 0.75)  # the front half of a tube: from afar a flat ribbon


def stand(x, y):
    """where the glasses stand before the face: bent round it, 1 cm before the eye"""
    return np.stack([x, y, -0.1165 + 2.7 * x * x + LEAN * (1.304 - y)], -1)


def ring(corners, soft=0.0):
    """a closed line through corners (x, y from the middle of the glass) -> function of 0..1"""
    p = np.asarray(corners, float)
    c = curve(np.vstack([p, p[:1]]) if soft == 0 else p)
    return c


def tube(line, a, b):
    """a tube along a closed line (x, y): a = half its width seen from the front, b = half its depth. v goes round it: 0 = behind, .5 = in front"""

    def f(u, v):
        u, v = np.asarray(u, float), np.asarray(v, float)
        e = 2e-3
        p, d = line(np.mod(u, 1)), line(np.mod(u + e, 1)) - line(np.mod(u - e, 1))
        n = unit(np.stack([d[..., 1], -d[..., 0]], -1))
        t = (v - 0.5) * TAU
        q = EYE + p + n * (np.sin(t) * a)[..., None]
        out = stand(q[..., 0], q[..., 1])
        out[..., 2] -= np.cos(t) * b
        return out

    return f


def band(corners, a, b):
    """the frame for an outline with corners (x, y): flat, with a low ridge, a = half its width, b = how far it stands out. v: 0 = inner edge, 1 = outer edge"""
    p = np.asarray(corners, float)
    n = len(p)
    d0, d1 = unit(p - np.roll(p, 1, 0)), unit(np.roll(p, -1, 0) - p)
    m = unit(d0 + d1)
    side = np.stack([m[:, 1], -m[:, 0]], 1) * (a / np.maximum((d0 * m).sum(1), 0.75))[:, None]

    def f(u, v):
        u, v = np.mod(np.asarray(u, float), 1) * n, np.asarray(v, float) * 2 - 1
        i = np.minimum(u.astype(int), n - 1)
        k = (u - i)[..., None]
        mix = lambda q: q[i] * (1 - k) + q[(i + 1) % n] * k
        q = EYE + mix(p) + mix(side) * v[..., None]
        out = stand(q[..., 0], q[..., 1])
        out[..., 2] -= b * (1 - v * v)
        return out

    return f


def bar(points, a, b, up=(0, 1, 0)):
    """a tube along an open line in space"""
    c = curve(points)

    def f(u, v):
        u, v = np.asarray(u, float), np.asarray(v, float)
        d = unit(c(np.clip(u + 1e-3, 0, 1)) - c(np.clip(u - 1e-3, 0, 1)))
        y = unit(np.asarray(up, float) - d * (d @ np.asarray(up, float))[..., None])
        x = np.cross(d, y)
        t = (v - 0.5) * TAU
        return c(u) + y * (np.sin(t) * a)[..., None] + x * (np.cos(t) * b)[..., None]

    return f


def mirror(f):
    return lambda u, v: f(u, v) * np.array([-1, 1, 1])


def light(q, x0, y0, r, much):
    """the glass itself: almost nothing, and one soft streak along the lower outer edge, over the cheek: never over the eye or the lashes"""
    x, y = np.abs(q.x) - x0, q.y - y0
    a, d = np.degrees(np.arctan2(y, x)), np.hypot(x, y) / r
    return glass(0.004 + much * st(0.70, 0.78, d) * st(0.92, 0.84, d) * st(-66, -50, a) * st(-12, -28, a))


def glasses(folder, name, rim, pane, shine, bridge, hinge):
    """rim: the sheet of the frame round one glass (the one before the right eye); pane: the glass itself, ((u, v) -> x, y from its middle, steps); shine: how strong its lights are"""
    glass_ = lambda u, v: stand(*np.moveaxis(EYE + pane[0](np.asarray(u, float), np.asarray(v, float)), -1, 0))

    def metal(q):
        # light from above, a small bright place above outside
        top = (q.y - EYE[1]) / 0.044
        return 0.93 + 0.07 * top - 0.12 * bell(q.v - 0.02, 0.18) - 0.12 * bell(q.v - 0.98, 0.18) + 0.10 * bell(np.hypot(np.abs(q.x) - EYE[0] - 0.026, q.y - EYE[1] - 0.031), 0.012)

    clear = lambda q: light(q, EYE[0], EYE[1], 0.0420, shine)

    c = np.asarray(hinge, float)
    arm = bar([c, [0.1215, 1.329, -0.040], [0.1335, 1.342, 0.004], [0.1290, 1.339, 0.040]], 0.0026, 0.0014)
    mid = [stand(*bridge[0]), stand(*bridge[1]), stand(*(np.array(bridge[1]) * [-1, 1])), stand(*(np.array(bridge[0]) * [-1, 1]))]
    sheets = []
    for side in (1, -1):
        way = (lambda f: f) if side > 0 else mirror
        sheets += [
            Sheet(way(rim.f), rim.near, rim.far, shade=rim.shade if callable(rim.shade) else metal, bend=rim.bend, farf=way(rim.farf), cut=rim.cut, name="rim"),
            Sheet(way(glass_), pane[1], None, col=1, shade=clear, bend=lambda n, q: np.broadcast_to([0, 0, -1.0], n.shape), fine=0.9, name="glass"),
            Sheet(way(arm), (2, 3), (1, 1), shade=0.92, cut=FRONT, fine=0.6, name="arm"),
        ]
    sheets.append(Sheet(bar(mid, 0.0024, 0.0020), (4, 3), (1, 1), farf=bar(mid, 0.0030, 0.0020), cut=FRONT, shade=lambda q: 0.92 + 0.10 * bell(q.v - 0.75, 0.2), name="bridge"))
    save(folder, name, sheets, ["own", "acc", None], rest="acc", size=128, clear=1)


def glasses_round(folder):
    """Round glasses with a thin frame: big enough that the whole eye stands in them, the upper edge between lashes and brows."""
    o = np.arange(24) / 24 * TAU
    line = ring(np.stack([np.sin(o) * 0.0435, np.cos(o) * 0.0415], 1))
    pane = lambda u, v: np.stack([-np.cos(u * math.pi) * 0.0435, np.sin(u * math.pi) * (1 - 2 * v) * 0.0415], -1)
    rim = Sheet(tube(line, 0.0026, 0.0022), (18, 3), (10, 1), farf=tube(line, 0.0034, 0.0022), cut=FRONT)
    glasses(folder, "glasses_round", rim, (pane, (10, 1)), 0.24, [(0.0185, 1.310), (0.0070, 1.3165)], [0.1030, 1.316, -0.0878])


def glasses_star(folder):
    """Glasses for a feast: two plump stars, a frame 6 mm wide and 5 mm thick along their outline, and in it a clear glass with two soft lights. A short bar joins the points at the nose; the upper points stand before the fringe."""
    MID = np.array([0.0645, 1.3000])
    OUT, IN = 0.0675, 0.0440
    line, ends = [], []
    for k in range(5):
        a = math.radians(90 + 72 * k)
        way = lambda t: np.array([math.cos(t), math.sin(t)])
        tip, h0, h1 = OUT * way(a), IN * way(a - math.radians(36)), IN * way(a + math.radians(36))
        line += [h0, tip + unit(h0 - tip) * 0.0068, tip * 0.955, tip + unit(h1 - tip) * 0.0068]
        ends += [h0, tip]
    line, ends = np.array(line), np.array(ends)

    def inside(edge, wide):
        """the same outline, wide metres further in on every side"""
        n = len(edge)
        q = np.array([[0, 0]] * n, float)
        for i in range(n):
            a, b, c = edge[i - 1], edge[i], edge[(i + 1) % n]
            d0, d1 = unit(b - a), unit(c - b)
            m = unit(np.array([-d0[1] - d1[1], d0[0] + d1[0]]))
            q[i] = b + m * wide / max(0.55, float(m @ np.array([-d0[1], d0[0]])))
        return q

    def place(p, up):
        x, y = p[..., 0], p[..., 1]
        q = stand(x, y)
        q[..., 2] += -0.0040 - 5.2 * np.maximum(y - 1.314, 0) ** 2 - up
        return q

    def along(edge, u):
        n = len(edge)
        u = np.mod(np.asarray(u, float), 1) * n
        i = np.minimum(u.astype(int), n - 1)
        k = (u - i)[..., None]
        return edge[i] * (1 - k) + edge[(i + 1) % n] * k

    def frame(edge, thick, wide):
        inner = inside(edge, wide)

        def f(u, v):
            # from the glass up over the front and down at the outer edge
            u, v = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float))
            t = np.interp(v, [0, 0.26, 0.74, 1], [0, 0.14, 0.86, 1])[..., None]
            return place(MID + along(inner, u) * (1 - t) + along(edge, u) * t, np.interp(v, [0, 0.26, 0.74, 1], [-0.0008, thick, thick, -0.0008]))

        return f

    def shade(q):
        # light from above, darker at both edges, a light line inside the outer edge
        top = (q.y - MID[1]) / 0.069
        return 0.99 + 0.06 * top - 0.20 * st(0.24, 0.08, q.v) - 0.16 * st(0.78, 0.94, q.v) + 0.08 * bell(q.v - 0.62, 0.08) * st(-0.5, 0.4, top)

    W = 0.0060
    lens = inside(ends, W * 0.6)
    pane = lambda u, v: place(MID + along(lens, u) * np.asarray(v, float)[..., None], 0.0008)

    def tint(q):
        # almost nothing, and two slanting lights below the eye
        x, y = np.abs(q.x) - MID[0], q.y - MID[1]
        d = x * 0.80 + y * 0.60
        return glass(0.015 + 0.04 * st(0.0, -0.04, y) + 0.26 * (bell(d - 0.0005, 0.0022) + 0.7 * bell(d - 0.0085, 0.0012)) * st(-0.024, -0.030, y))

    c = [0.1200, 1.3215, -0.0800]
    arm = bar([c, [0.1235, 1.329, -0.040], [0.1335, 1.342, 0.004], [0.1290, 1.339, 0.040]], 0.0026, 0.0014)
    sheets = []
    for side in (1, -1):
        way = (lambda f: f) if side > 0 else mirror
        sheets += [
            Sheet(way(frame(line, 0.0046, W)), (20, 3), (10, 1), shade=shade, steps=[0, 0.26, 0.74, 1], bend=lambda n, q: n * 0.55 + np.array([0, 0.30, -1.0]), farf=way(frame(ends, 0.0046, W * 1.15)), cut=(0.20, 0.80), out=side, name="star"),
            Sheet(way(pane), (10, 1), None, col=1, shade=tint, bend=lambda n, q: np.broadcast_to([0, 0, -1.0], n.shape), out=side, fine=0.9, name="glass"),
            Sheet(way(arm), (2, 3), (1, 1), shade=0.92, cut=FRONT, fine=0.6, name="arm"),
        ]
    y = MID[1] + OUT * 0.93 * math.sin(math.radians(18))
    joint = [place(np.array([x, y]), 0.0018) for x in (-0.0075, 0.0, 0.0075)]
    sheets.append(Sheet(bar(joint, 0.0028, 0.0022), (2, 3), (1, 1), cut=FRONT, shade=0.97, fine=0.8, name="bridge"))
    save(folder, "glasses_star", sheets, ["own", "acc", None], rest="acc", size=128, clear=1)


MAKE = {"glasses_round": glasses_round, "glasses_star": glasses_star}
if __name__ == "__main__":
    run(MAKE)
