"""Things on the back and over the shoulders.
They are made for a middle trunk, BODY. The app measures the trunk of the top that is worn and moves every corner by the difference (js/people/straps.js, the same numbers stand there): straps follow the cloth, what stands more than 4 cm away from the back is moved as one piece.
A place is seen from the middle of the chest: t = angle round the body (0 behind, + towards the right hand), s = height (0 at .60 m, 7 at .95 m; above that the angle upwards, 15 degrees each), d = metres above the cloth.
On a chair: the seat is at y = .59, the back rest at z = .24; nothing goes lower than .60 or further behind than .23."""
import numpy as np
from common.part import *

STEP = math.radians(15)
BODY = np.array([
    [126, 127, 132, 138, 144, 153, 154, 151, 147, 146, 143, 134, 131],
    [126, 127, 132, 138, 144, 153, 154, 151, 147, 146, 143, 134, 131],
    [126, 127, 132, 138, 144, 153, 154, 151, 147, 146, 143, 134, 131],
    [132, 134, 140, 145, 152, 158, 157, 154, 149, 146, 142, 133, 131],
    [127, 132, 140, 147, 153, 159, 160, 159, 153, 145, 138, 130, 129],
    [109, 112, 122, 133, 140, 143, 145, 145, 145, 137, 131, 125, 125],
    [100, 103, 112, 126, 135, 136, 133, 134, 132, 128, 124, 118, 120],
    [100, 103, 112, 128, 138, 134, 130, 133, 133, 128, 124, 118, 116],
    [105, 109, 118, 131, 139, 140, 139, 139, 139, 135, 130, 124, 121],
    [123, 126, 136, 150, 154, 155, 155, 155, 151, 145, 137, 127, 123],
    [148, 152, 165, 185, 199, 196, 187, 178, 170, 159, 145, 134, 130],
    [189, 192, 202, 212, 219, 221, 216, 208, 195, 182, 166, 154, 149],
    [242, 243, 243, 242, 238, 234, 229, 223, 222, 219, 216, 201, 198],
]) / 1000


def body(t, s):
    """how far the cloth is from the middle"""
    a = np.clip(np.abs(np.arctan2(np.sin(t), np.cos(t))) / STEP, 0, 11.999)
    b = np.clip(s, 0, 11.999)
    i, k = a.astype(int), b.astype(int)
    f, g = a - i, b - k
    return (BODY[k, i] * (1 - f) + BODY[k, i + 1] * f) * (1 - g) + (BODY[k + 1, i] * (1 - f) + BODY[k + 1, i + 1] * f) * g


def where(p):
    """place -> t, s, metres from the middle"""
    p = np.asarray(p, float)
    x, y, z = p[..., 0], p[..., 1] - 0.95, p[..., 2]
    r = np.where(y > 0, np.sqrt(x * x + y * y + z * z), np.hypot(x, z))
    return np.arctan2(x, z), np.where(y > 0, 7 + np.arcsin(np.clip(y / np.maximum(r, 1e-9), -1, 1)) / STEP, 7 + y / 0.05), r


def lay(t, s, d=0.0):
    """the place there, d above the cloth"""
    t, s = np.asarray(t, float), np.asarray(s, float)
    r = body(t, s) + d
    up = np.maximum(s - 7, 0) * STEP
    c = np.cos(up)
    return np.stack([r * c * np.sin(t), 0.95 + np.where(s > 7, r * np.sin(up), (s - 7) * 0.05), r * c * np.cos(t)], -1)


def level(a, y, turn_=0.0):
    """how far out the cloth is, seen from a place beside the body: turn_ = the side one looks from (0 behind), a = metres to the side, y = height"""
    a, s = np.asarray(a, float), (np.asarray(y, float) - 0.95) / 0.05 + 7
    w = np.full(np.broadcast(a, s).shape, 0.11)
    for _ in range(12):
        r = body(np.arctan2(a, w) + turn_, np.minimum(s, 7))
        w = 0.5 * w + 0.5 * np.sqrt(np.maximum(r * r - a * a, 0.0004))
    return w


def trunk(q, arm=0.25):
    """what moves the cloth there: hips, spine, chest, a little of the arms on the shoulders"""
    c, h = st(0.87, 0.985, q.y), 1 - st(0.755, 0.865, q.y)
    a = arm * st(0.06, 0.12, np.abs(q.x)) * st(1.04, 1.11, q.y)
    return {"chest": c - a, "hips": h, "spine": np.maximum(0, 1 - c - h), "armR": a * (q.x > 0), "armL": a * (q.x <= 0)}


def line(points):
    """a soft line over the cloth through these places (x, y, z, roughly) -> function of 0..1 -> t, s"""
    t, s, _ = where(points)
    t = np.unwrap(t)
    c = curve(np.stack([t * 0.14, s * 0.05], -1))
    return lambda v: (c(v)[..., 0] / 0.14, c(v)[..., 1] / 0.05)


# where a strap has its corners from afar: close together on the shoulder
AFAR = (0, 0.12, 0.21, 0.29, 0.37, 0.46, 0.59, 0.72, 0.86, 1)


def strap(points, wide, thick, near=(4, 18), far=AFAR, col=0, shade=None, name="strap", lift=0.0, narrow=None, steps=None, stitch=0.09, fine=1.0, high=0.013):
    """A strap over the cloth along these places. narrow(v): how wide it is there (1 = wide). near=(3, n): flat on top, the same triangles give a third more steps along it.
    lift: so much higher above the cloth (a number or a function of v).
    far: its places from afar, where it is one flat band, high above the cloth: the simple tops are not so exact, and a band that lies close sinks into them"""
    at = line(points)
    over = (lambda u: np.interp(u, [0, 1 / 3, 2 / 3, 1], [0, 0.25, 0.75, 1])) if near[0] == 3 else (lambda u: u)
    A, H = [-0.5, -0.41, 0, 0.41, 0.5], [-0.004, thick * 0.9, thick, thick * 0.9, -0.004]

    def f(u, v):
        u, v = np.broadcast_arrays(over(np.asarray(u, float)), np.asarray(v, float))
        t, s = at(v)
        m = lay(t, s)
        T = unit(lay(*at(np.clip(v + 2e-3, 0, 1))) - lay(*at(np.clip(v - 2e-3, 0, 1))))
        N = unit(np.cross(lay(t + 0.05, s) - lay(t - 0.05, s), lay(t, s + 0.15) - lay(t, s - 0.15)))
        a = np.interp(u, [0, 0.25, 0.5, 0.75, 1], A) * wide * (narrow(v) if narrow else 1)
        p = m + unit(np.cross(T, N)) * a[..., None]
        t2, s2, _ = where(p)
        h = np.interp(u, [0, 0.25, 0.5, 0.75, 1], H)
        lean = np.maximum(0.55, (N * unit(lay(t2, s2, 0.02) - lay(t2, s2))).sum(-1))
        return lay(t2, s2, (h + (lift(v) if callable(lift) else lift) * (h > 0)) / lean)

    def flat(u, v):
        u, v = np.broadcast_arrays(np.asarray(u, float), np.interp(np.asarray(v, float), np.linspace(0, 1, len(far)), far))
        t, s = at(v)
        T = unit(lay(*at(np.clip(v + 2e-2, 0, 1))) - lay(*at(np.clip(v - 2e-2, 0, 1))))
        N = unit(np.cross(lay(t + 0.05, s) - lay(t - 0.05, s), lay(t, s + 0.15) - lay(t, s - 0.15)))
        t2, s2, _ = where(lay(t, s) + unit(np.cross(T, N)) * ((u - 0.5) * wide)[..., None])
        return lay(t2, s2, high)

    def paint(q):
        e = np.abs(over(q.u) - 0.5)
        k = 1.02 - 0.20 * st(0.24, 0.36, e) - stitch * bell(e - 0.17, 0.022)
        return k * (shade(q) if shade else 1)

    return Sheet(f, near, (1, len(far) - 1), farf=flat, col=col, shade=paint, out=0, bones=trunk, name=name, steps=steps, fine=fine)


class Bag:
    """A soft bag against the body. w, h: half its width and half its height; y0: height of its middle; deep(b): how thick it is at the height b above its middle; top, low: 2 = round, 4 = with corners; narrow: so much narrower at the top; hard: 2 = a ball, 4 = a box; turn_: which side of the body it hangs at (0 behind, + right); side: its middle so far beside; tilt: hangs aslant, degrees.
    A place on it: a = metres to the side, b = metres up, both from its middle."""

    def __init__(s, w, h, y0, deep, top=2.5, low=3.4, narrow=0.0, hard=2.6, turn_=0.0, side=0.0, start=0.004, reach=0.045, base=None, tilt=0.0):
        s.w, s.h, s.y0, s.deep, s.top, s.low, s.narrow, s.hard, s.turn, s.side, s.start, s.reach, s.base, s.tilt = w, h, y0, deep, top, low, narrow, hard, turn_, side, start, reach, base, math.radians(tilt)

    def wide(s, b):
        return s.w * (1 - s.narrow * (b / s.h + 1) / 2)

    def edge(s, a, b):
        """0 in the middle, 1 at the outline"""
        n = np.where(b >= 0, s.top, s.low)
        return ((np.abs(a) / s.wide(b)) ** n + (np.abs(b) / s.h) ** n) ** (1 / n)

    def high(s, a, b, d=None):
        """how far out its surface is there"""
        if d is None:
            d = np.maximum(0, 1 - np.minimum(s.edge(a, b), 1) ** s.hard) ** (1 / s.hard)
        x, y = s.side + a * math.cos(s.tilt) - b * math.sin(s.tilt), s.y0 + b * math.cos(s.tilt) + a * math.sin(s.tilt)
        if s.base:
            low = s.base(a, b)
            return low - s.start + (s.deep(b) + s.start) * d
        mid = level(s.side - b * math.sin(s.tilt), s.y0 + b * math.cos(s.tilt), s.turn)
        low = np.maximum(level(x, y, s.turn) - s.start, mid - s.reach)
        return low + (mid + s.deep(b) - low) * d

    def place(s, a, b, w):
        x, y = s.side + a * math.cos(s.tilt) - b * math.sin(s.tilt), s.y0 + b * math.cos(s.tilt) + a * math.sin(s.tilt)
        return np.stack([x * math.cos(s.turn) + w * math.sin(s.turn), y, w * math.cos(s.turn) - x * math.sin(s.turn)], -1)

    def f(s, u, v):
        """the whole bag: u round its outline (0 = below, .25 right, .5 top), v: 0 at the cloth, 1 the middle of its front"""
        u, v = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float))
        A, k = (u - 0.25) * TAU, np.clip(v, 0, 1) * math.pi / 2
        c, y = np.cos(A), np.sin(A)
        n = np.where(y >= 0, s.top, s.low)
        x, y = np.sign(c) * np.abs(c) ** (2 / n), np.sign(y) * np.abs(y) ** (2 / n)
        r, d = np.maximum(np.cos(k), 0) ** (2 / s.hard), np.maximum(np.sin(k), 0) ** (2 / s.hard)
        b = y * r * s.h
        a = x * r * s.wide(b)
        return s.place(a, b, s.high(a, b, d))

    def lid(s, low, thick=0.005, rim=0.93, side=1.0):
        """a lid over its upper part: u from the left to the right side, v from behind over the top to its lower edge low(x), x = -1 .. 1 from side to side; thick: so far above the bag; side < 1: it is narrower than the bag, and its sides are closed edges too"""

        def ground(u, v):
            x = -np.cos(np.clip(u, 0, 1) * math.pi)
            t = s.h * np.maximum(0, 1 - np.abs(x * side) ** s.top) ** (1 / s.top)
            k = np.clip(v / rim, 0, 1)
            b = t - (t - low(x)) * k**2
            a = x * side * s.wide(b)
            return s.place(a, b, s.high(a, b))

        def f(u, v):
            u, v = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float))
            e = 4e-3
            uu, vv = np.clip(u, 0.02, 0.98), np.clip(v, 0.02, rim - 0.02)
            n = unit(np.cross(ground(uu + e, vv) - ground(uu - e, vv), ground(uu, vv + e) - ground(uu, vv - e)))
            n = n * np.sign((n * np.array([math.sin(s.turn), 0.9, math.cos(s.turn)])).sum(-1, keepdims=True) + 1e-9)
            h = np.interp(v, [0, rim * 0.985, 1], [thick, thick, -0.004])
            if side < 1:
                h = np.where((u < 0.01) | (u > 0.99), -0.004, h)
            return ground(u, v) + n * h[..., None]

        return f

    def spot(s, a, b, lift=0.0):
        """a flat place on it for button(): lay(x, y, z), x to the right for whoever looks at it"""
        e = 2e-3
        g = lambda i, j: s.place(np.array(i), np.array(j), s.high(np.array(i), np.array(j)))
        p = g(a, b)
        y = unit(g(a, b + e) - g(a, b - e))
        n = unit(np.cross(g(a + e, b) - g(a - e, b), y))
        n = n if n @ np.array([math.sin(s.turn), 0.2, math.cos(s.turn)]) > 0 else -n
        x = np.cross(y, n)
        return lambda i, j, k: p + np.asarray(i)[..., None] * x + np.asarray(j)[..., None] * y + (np.asarray(k) + lift)[..., None] * n


def arc(points, wide, thick, near=(4, 6), far=None, col=0, up=(0, 0, 1), name="loop", bones=trunk, shade=1.0):
    """a round band through free places (a handle)"""
    c = curve(points)

    def f(u, v):
        u, v = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float))
        T = unit(c(np.clip(v + 5e-3, 0, 1)) - c(np.clip(v - 5e-3, 0, 1)))
        S = unit(np.cross(T, np.asarray(up, float)))
        N = np.cross(S, T)
        return c(v) + S * (np.cos(u * TAU) * wide / 2)[..., None] + N * (np.sin(u * TAU) * thick / 2)[..., None]

    return Sheet(f, near, far, col=col, bones=bones, name=name, shade=shade)
