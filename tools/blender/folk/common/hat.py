"""What sits on a head. All hair above the edge of a hat goes into an egg round the head (HEAD_EGG and ffHat in js/people/look.js) of the size that the hat says in its index line, so every hair fits under every hat.
Rim = the edge of a hat: a plane through that egg. From there a hat is turned like a pot: place = middle + ellipse * w + up * t (w = 1 is the egg at the edge, t = metres above the edge)."""
import numpy as np
from common.part import *

C, R = np.array([0, 1.33, 0.02]), np.array([0.178, 0.2, 0.19])


class Rim:
    def __init__(s, front, back, side=0.0, size=0.94, low=0.0):
        """front, back: how high the edge is at the forehead and behind, metres above the floor; side: so much higher at the right ear than at the left one; low: the hair is pressed so many metres below the edge too (a brim that falls down)"""
        s.size = size
        at = lambda y: R[2] * size * np.sqrt(max(0.05, 1 - ((y - C[1]) / (R[1] * size)) ** 2))
        zf, zb = C[2] - at(front), C[2] + at(back)
        b = (front - back) / (zb - zf)
        a = -side / (2 * R[0] * size)
        s.n = unit([a, 1, b])
        s.h = float(s.n @ (np.array([0, front, zf]) - C))
        s.numbers = [round(float(x), 4) for x in (a, b, s.h - 0.002 - low, size)]
        K = R * size
        m = s.n * K
        l = np.linalg.norm(m)
        m, h = m / l, s.h / l
        s.q = C + K * h * m
        f = unit(np.array([0, 0, -1.0]) - m * -m[2])
        r = np.cross(f, m)
        r = r if r[0] > 0 else -r
        w = np.sqrt(1 - h * h)
        s.F, s.S = K * f * w, K * r * w

    def ring(s, a):
        """the ellipse of the edge from its middle; a = angle, 0 = front, + = to the right hand"""
        a = np.asarray(a, float)[..., None]
        return s.F * np.cos(a) + s.S * np.sin(a)

    def at(s, a, w, t):
        w, t = np.asarray(w, float)[..., None], np.asarray(t, float)[..., None]
        return s.q + s.ring(a) * w + s.n * t

    def pot(s, line, change=None):
        """a round sheet: u goes round (0 and 1 = behind, .5 = front), v along the line of (w, t). change(a, v, w, t) -> w, t"""

        def f(u, v):
            a = (np.asarray(u, float) - 0.5) * TAU
            w, t = np.moveaxis(line(v), -1, 0)
            if change:
                w, t = change(a, v, w, t)
            return s.at(a, w, t)

        return f


def profile(points, r=0.168):
    """the profile of a hat as a soft line through (w, t); its steps are even in metres (r = metres of w = 1)"""
    c = curve([(w * r, t) for w, t in points])
    return lambda v: c(v) / np.array([r, 1.0])


def star_line(ro, ri, points=5, cut=0.16, up=90):
    """outline of a star with soft points: three corners for each of them"""
    a = np.radians(up + np.arange(2 * points) * 180 / points)
    p = np.stack([np.where(np.arange(2 * points) % 2, ri, ro) * np.cos(a), np.where(np.arange(2 * points) % 2, ri, ro) * np.sin(a)], 1)
    out = []
    for i in range(0, 2 * points, 2):
        out += [p[i] + (p[i - 1] - p[i]) * cut, p[i] + (p[i + 1] - p[i]) * cut, p[i + 1]]
    return np.array(out)


def button(outline, thick, lay, soft=0.35):
    """a flat thing with an outline (corners of x, y in metres) and a soft edge. lay(x, y, z) -> place (z = out of the cloth). v: 0 on the cloth, .3 edge, 1 middle"""
    n = len(outline)
    o = np.vstack([outline, outline[:1]])

    def f(u, v):
        u = np.mod(np.asarray(u, float), 1.0) * n
        i = np.minimum(u.astype(int), n - 1)
        k = (u - i)[..., None]
        p = o[i] * (1 - k) + o[i + 1] * k
        v = np.asarray(v, float)
        r = np.interp(v, [0, 0.3, 0.45, 1], [1, 1, 1 - soft * 0.5, 0])
        z = np.interp(v, [0, 0.3, 0.45, 1], [-0.6, 0.35, 0.9, 1.0]) * thick
        return lay(p[..., 0] * r, p[..., 1] * r, z)

    return f


def on(f, u0, v0, up=(0, 1, 0), out=0, sink=0.0):
    """a flat place on a surface f(u, v): -> lay(x, y, z) for button(); x to the right for whoever looks at it, y up"""
    s = Sheet(f, (1, 1), out=out)
    p, n = f(np.array(u0), np.array(v0)), s.normal(np.array([u0]), np.array([v0]))[0]
    y = unit(np.asarray(up, float) - n * (np.asarray(up, float) @ n))
    x = np.cross(y, n)
    return lambda a, b, z: p + np.asarray(a)[..., None] * x + np.asarray(b)[..., None] * y + (np.asarray(z) - sink)[..., None] * n


def bow(at, x, y, n, size, col=0, name="bow", bones=None, far=True, knot=0, line=None, round_=0.0):
    """a soft bow like the one on the blouse: two round filled loops, folds that run out of the knot, two ends. at = its middle, x, y, n = to the right, up, out; size = half its width in metres; col, knot: the colours of ribbon and knot; line: the colour of a thin edge at the ends; round_: radius (in sizes) of what it lies on, so that its back follows it"""
    x, y, n = [unit(np.asarray(k, float)) for k in (x, y, n)]

    def put(a, b, c):
        a, b, c = [np.asarray(k, float) for k in (a, b, c)]
        if round_:
            c = c - a * a / (2 * round_)
        return np.asarray(at) + (a[..., None] * x + b[..., None] * y + c[..., None] * n) * size

    def loop(side):
        # u: from the knot outwards, v goes round the filled loop: 0 behind, .25 below, .5 in front, .75 above
        def f(u, v):
            u, t = np.clip(np.asarray(u, float), 0, 1), np.asarray(v, float) * TAU
            swell = np.sin(np.minimum(u, 1) ** 1.25 * math.pi * 0.995) ** 0.62
            h = 0.13 * (1 - u) + 0.44 * swell
            d = 0.07 * (1 - u) + 0.215 * swell
            return put(side * (0.07 + 0.95 * u), 0.14 * np.sin(u * math.pi * 0.62) - 0.02 - h * np.sin(t), 0.17 - np.cos(t) * d)

        def shade(q):
            # height across the loop: -1 below, 1 above; two long folds and a short one from the knot, the light lies above
            h, front = -np.sin(q.v * TAU), np.abs(q.v - 0.5) < 0.26
            k = 0.99 + 0.05 * h - 0.26 * np.exp(-q.u / 0.13)
            k = k - 0.17 * bell(h - 0.30 - 0.32 * q.u, 0.085) * st(0.62, 0.15, q.u) - 0.15 * bell(h + 0.34 + 0.22 * q.u, 0.085) * st(0.52, 0.10, q.u) - 0.09 * bell(h + 0.02, 0.07) * st(0.36, 0.08, q.u)
            return np.where(front, k, 0.80)

        return Sheet(f, (5, 8), (3, 3) if far else None, bones=bones, col=col, shade=shade, name=name)

    def tail(side):
        def f(u, v):
            u, v = np.asarray(u, float), np.asarray(v, float)
            w = v - 0.5
            # broader below, cut slanting, a soft wave
            return put(side * (0.06 + 0.36 * u + 0.05 * np.sin(u * 3.0) + w * (0.20 + 0.18 * u)), -0.10 - (0.92 - 0.20 * v) * u, 0.10 + 0.09 * np.sin(u * math.pi * 1.1) + 0.05 * np.cos(w * math.pi) - 0.03)

        edge = lambda q: line if line is not None else col
        return Sheet(f, (4, 2), None, bones=bones, col=lambda q: np.where((q.u > 0.80) & (q.u < 0.88), edge(q), col), shade=lambda q: 0.97 - 0.26 * np.exp(-q.u / 0.12) - 0.10 * bell(q.v - 0.5, 0.12) * st(0.9, 0.2, q.u), name=name)

    tie = lambda u, v: put(np.cos(u * TAU) * 0.150 * np.sin(np.maximum(v, 0.02) * math.pi * 0.5) ** 0.6, 0.02 + np.sin(u * TAU) * 0.200 * np.sin(np.maximum(v, 0.02) * math.pi * 0.5) ** 0.6, 0.10 + 0.32 * np.cos(v * math.pi * 0.5) ** 0.7)
    return [loop(1), loop(-1), tail(1), tail(-1), Sheet(tie, (8, 2), (4, 1) if far else None, bones=bones, col=knot, shade=lambda q: 1.04 - 0.24 * st(0.45, 1, q.v) - 0.10 * bell(np.cos(q.u * TAU) * q.v, 0.16) * st(0.2, 0.6, q.v), fine=0.9, name=name)]


def soft_star(ro, ri, turn_=0, tip=0.30):
    """a star of five points with round tips: four corners for each of them (tip, tip, tip, hollow)"""
    out = []
    for i in range(5):
        a = math.radians(90 + turn_ + i * 72)
        t, l, r = [np.array([math.cos(x), math.sin(x)]) * q for x, q in ((a, ro), (a - math.radians(36), ri), (a + math.radians(36), ri))]
        c = t * (1 - tip * 0.42)
        out += [t + (l - t) * tip, t * (1 - tip * 0.10), t + (r - t) * tip, r]
    return np.array(out)


def woolball(mid, size, col, steps=(14, 7), far=(6, 3), seed=4):
    """a ball of wool with short soft tufts. steps: both numbers decide how many tufts there are (every second corner stands out)"""
    n, m = steps
    rnd = np.random.default_rng(seed)
    tuft = 1 + rnd.uniform(-0.03, 0.03, (n + 1, m + 2))
    tuft[n] = tuft[0]

    def ball(u, v):
        a, b = np.asarray(u, float) * TAU, (np.asarray(v, float) - 0.5) * math.pi
        i, j = np.asarray(u, float) * n, np.asarray(v, float) * m
        r = size * (1 + 0.075 * np.cos(math.pi * i) * np.cos(math.pi * j) * np.cos(b) ** 0.5)
        r = r * tuft[np.clip(np.round(i).astype(int), 0, n), np.clip(np.round(j).astype(int), 0, m + 1)]
        return mid + np.stack([np.cos(b) * np.sin(a), np.sin(b), -np.cos(b) * np.cos(a)], -1) * r[..., None]

    strokes = [(rnd.uniform(0, 1), rnd.uniform(0.16, 0.88), rnd.uniform(-0.5, 0.5), rnd.uniform(0.6, 1)) for _ in range(34)]

    def shade(q):
        # soft light above, a few short bent strokes of wool
        k = 0.90 + 0.12 * st(0.12, 0.70, q.v)
        for u, v, lean, l in strokes:
            x, y = (np.mod(q.u - u + 0.5, 1) - 0.5) * TAU * size * np.sin(math.pi * q.v), (q.v - v) * math.pi * size
            k = k - 0.10 * bell(x - lean * y - 30 * y * y, 0.0019) * st(0.0105 * l, 0.003 * l, np.abs(y))
        return k

    return Sheet(ball, steps, far, out=-1, col=col, shade=shade, bend=lambda n_, q: n_ * 0.35 + unit(q.P - mid) * 0.65, name="ball")


def horn(rim, path, to):
    """a hat that ends in a bent tip: path = stations (x, y, z of the middle, width w, how many degrees the ring is tipped towards the direction to). The first station lies on the rim (0 degrees)"""
    c = curve([(x, y, z, w * 0.168, math.radians(d) * 0.05) for x, y, z, w, d in path])
    k = unit(np.cross(rim.n, unit(np.asarray(to, float))))

    def f(u, v):
        a, v = (np.asarray(u, float) - 0.5) * TAU, np.asarray(v, float)
        p, r = c(v), rim.ring(a)
        t = (p[..., 4] / 0.05)[..., None]
        r = r * np.cos(t) + np.cross(k, r) * np.sin(t) + k * (r @ k)[..., None] * (1 - np.cos(t))
        return p[..., :3] + r * (p[..., 3:4] / 0.168)

    f.width = lambda v: c(v)[..., 3]
    return f


def stars(f, places):
    """rule for a painting: inside one of these stars that lie on a surface f? places = (u, v, size, turn)"""
    at = []
    for u, v, r, t in places:
        lay = on(f, u, v)
        p = lay(0.0, 0.0, 0.0)
        at.append((p, lay(1.0, 0.0, 0.0) - p, lay(0.0, 1.0, 0.0) - p, r, t))

    def inside(q):
        k = np.zeros(q.u.shape, bool)
        for p, x, y, r, t in at:
            d = q.P - p
            k |= in_star(d @ x, d @ y, r, t) & (np.linalg.norm(d, axis=-1) < 1.3 * r)
        return k

    return inside


def in_star(x, y, r, turn_=0.0, fat=0.55):
    """inside a star with five points? for painting: x, y from its middle, r = its size, fat = the hollows"""
    a = np.mod(np.degrees(np.arctan2(y, x)) - 90 - turn_ + 36, 72) - 36
    d, a = np.hypot(x, y), np.radians(np.abs(a))
    c, s = fat * math.cos(math.radians(36)), fat * math.sin(math.radians(36))
    # the line from the point (1, 0) to the hollow (c, s)
    return d * (np.cos(a) * s + np.sin(a) * (1 - c)) < s * r
