"""Bound hair with a parting: two tails, braids, a bun, a bow behind. What these hairs share; a lock, combed hair and a tail themselves: common/locks.py.
   parted()   ways of combed hair that leave a parting; both halves dive under each other there, that makes the furrow
   pair()     the same tail on both sides
   flip()     locks or ways for the other side of the head"""
import math
import numpy as np
from locks import *


def parted(sh, e, x, out=0.0):
    """a place x metres to her right of the parting -> (a, y, out) for a way. e = how far along it: degrees from the crown backwards, 0 = on top, -40 = above the forehead, 90 = behind at the height of the eyes, 180 = at the nape"""
    if e < 90:
        k = math.sqrt(max(0.0, 1 - (x / sh.r[0]) ** 2))
        z, y = math.sin(math.radians(e)) * k, sh.c[1] + sh.r[1] * k * math.cos(math.radians(e))
        return (math.degrees(math.atan2(x / sh.r[0], -z)) % 360, y, out)
    y = sh.c[1] - (e - 90) / 90 * 0.18
    return (180 - math.degrees(math.asin(max(-1, min(1, x / sh.wall(y)[0])))), y, out)


def over(sh, e, half=0.03, deep=0.004):
    """the last places of a way that comes from her right side to the parting and dives under the other half"""
    return [parted(sh, e, half), parted(sh, e, 0.0, -deep), parted(sh, e, -0.02, -deep - 0.013)]


def pair(line, tie):
    """line: places (x, y, z, radius) on her right side -> (right tail, left tail)"""
    return Tail(line, tie=tie), Tail([(-x, y, z, r) for x, y, z, r in line], tie=tie)


def flip(ways):
    """ways of combed hair -> the same on the other side (in the other order, so that neighbours stay neighbours)"""
    return [[(-p[0], *p[1:]) for p in w] for w in ways[::-1]]


def near(sh, p, out=None):
    """any place in the room -> (a, y, out) of a way on the shell"""
    p = np.asarray(p, float)
    rx, zf, zb = sh.wall(min(p[1], sh.c[1]))
    z = p[2] - sh.c[2]
    return (math.degrees(math.atan2(p[0] / rx, -z / (sh.c[2] - zf if z < 0 else zb - sh.c[2]))), float(p[1]), float(sh.out(p[None])[0]) if out is None else out)


def gather(sh, e, r, turn, deep=0.006):
    """a place r metres round a tie in the middle of the head (e as in parted): turn 0 = towards the forehead, 90 = her right, 180 = down the back"""
    c = sh.at(*parted(sh, e, 0.0))
    n = unit(sh.grad(c[None]))[0]
    f = unit(np.cross([1.0, 0, 0], n))
    t = math.radians(turn)
    return near(sh, c + r * (math.cos(t) * f + math.sin(t) * np.array([1.0, 0, 0])) - n * 0.0, -deep)


def between(sh, table, turn):
    """table: {turn: [places of a way]} for some directions round a tie -> the way for any direction between them (all ways have as many places)"""
    k = sorted(table)
    P = np.array([[sh.at(*q[:3]) for q in table[i]] for i in k])
    O = np.array([[q[2] if len(q) > 2 else 0.0 for q in table[i]] for i in k])
    g = lambda v: float(np.interp(turn, k, v))
    return [near(sh, [g(P[:, j, c]) for c in range(3)], g(O[:, j])) for j in range(P.shape[1])]


class Bun(Tail):
    """a ball of wound hair, for locks lock([(a, t, out), ...], on=the bun): a = degrees round its axis, 0 = to the front, 90 = her right; t = 0 where it sits on the head .. 1 its top"""

    def __init__(s, c, axis, r, high, tie=0.5):
        s.c, s.axis, s.r, s.high = np.asarray(c, float), unit(np.asarray(axis, float)), r, high
        s.In = unit(np.cross([1.0, 0, 0], s.axis))
        s.Side = np.array([1.0, 0, 0])
        k = np.linspace(-1, 1, 220)
        s.C = s.c + k[:, None] * high * s.axis
        s.R = r * np.sqrt(np.maximum(0, 1 - k * k))
        s.T = np.repeat(s.axis[None], len(k), 0)
        s.long = 2 * high
        s.tie = s.C[int(round(tie * 219))]

    def f(s, p):
        q = p - s.c
        h = q @ s.axis
        w = np.linalg.norm(q - h[..., None] * s.axis, axis=-1)
        return (np.sqrt((h / s.high) ** 2 + (w / s.r) ** 2 + 1e-12) - 1) * (s.r + s.high) / 2

    def at(s, a, t, out=0.0):
        a, h = math.radians(a), (t - 0.5) * math.pi
        d = math.cos(a) * s.In + math.sin(a) * s.Side
        n = unit(s.axis * math.sin(h) / s.high + d * math.cos(h) / s.r)
        return s.c + s.axis * s.high * math.sin(h) + d * s.r * math.cos(h) + n * out


def wind(a0, a1, t0, t1, tilt=0.0, at=0.0, n=9, ends=(-0.014, -0.014)):
    """a way round a bun from a0 to a1 degrees, rising from t0 to t1, tilted (highest at `at` degrees); both ends dive under other strands"""
    w = []
    for i in range(n):
        k = i / (n - 1)
        a = a0 + (a1 - a0) * k
        w.append((a, t0 + (t1 - t0) * k + tilt * math.cos(math.radians(a - at)), ends[0] if i == 0 else ends[1] if i == n - 1 else 0.0))
    return w


def swirl(places, t0=0.06, t1=0.985, n=8, deep=0.002):
    """ways of a closed comb round a bun: places = (degrees at the foot, degrees it runs round until the top), one for each valley between two strands"""
    return [[(a + turn * k, t0 + (t1 - t0) * k, -deep - (0.010 if k == 1 else 0.0)) for k in np.linspace(0, 1, n).tolist()] for a, turn in places]


def onto(sh, v):
    """the place on the shell in the direction v from the middle of the head"""
    c, v = np.array([0, sh.c[1], sh.c[2]], float), unit(np.asarray(v, float))
    lo, hi = 0.02, 0.45
    for _ in range(40):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if sh.out((c + v * m)[None])[0] < 0 else (lo, m)
    return c + v * lo


def fan(sh, tie, end, r=0.016, n=5, sag=0.0, out=-0.004):
    """a way combed straight over the head from a low tie to an end (both places on the shell): the shortest way over the round of the head, so that neighbours never cross; it begins r metres beside the tie. sag: metres by which it hangs through"""
    c = np.array([0, sh.c[1], sh.c[2]], float)
    a, b = sh.at(*tie[:2], 0.0) - c, sh.at(*end[:2], 0.0) - c
    la, a, b = np.linalg.norm(a), unit(a), unit(b)
    w = math.acos(max(-1, min(1, float(a @ b))))
    way = []
    for i, k in enumerate(np.linspace(min(0.5, r / (la * w)), 1, n)):
        p = onto(sh, (math.sin((1 - k) * w) * a + math.sin(k * w) * b) / math.sin(w)) - np.array([0, sag * math.sin(math.pi * k), 0])
        way.append(near(sh, p, out if i == 0 else 0.0))
    way[-1] = (*way[-1][:2], end[2] if len(end) > 2 else 0.0)
    return way


def share_r(on, t):
    """thickness of a tail at a share of its length"""
    return float(np.interp(t, np.linspace(0, 1, len(on.R)), on.R))


def share_y(on, y):
    """share of a tail where it first comes down to a height"""
    return float(np.argmax(on.C[:, 1] < y)) / (len(on.C) - 1)


def furrow(sh, tie, e, n=8, x=-0.020, **words):
    """a way from a low tie up over the head to the parting at e (degrees from the crown backwards), where it goes slanting under the hair of the other half"""
    w = fan(sh, tie, parted(sh, e, x), n=n, **words)
    X = [sh.at(*q[:2], 0.0)[0] for q in w]
    return [(q[0], q[1], q[2] + float(np.interp(v, [x, 0.0, 0.016], [-0.016, -0.0025, 0.0]))) for q, v in zip(w, X)]


def plait(on, t0, t1, n, pitch, wide=0.80, flat=0.005, high=0.011, **words):
    """the strands of a braid along a tail: n passes, right and left in turn. Each runs half round it, always downwards: from the middle on the side of the body over the outer edge (90 or -90 degrees) to the middle in front (0 degrees), where the next one lies over its end. So the front shows a row of V.
    t0, t1: share of the tail where the first and the last pass lie at the edge · pitch: metres between two strands of one side, first and last (the braid gets finer) · wide: width of a strand as a share of its pitch · flat: metres by which the braid is flatter than round · high: how plump a strand is, first and last"""
    d = np.linspace(pitch[0], pitch[1], n)
    c = np.concatenate([[0], np.cumsum((d[:-1] + d[1:]) / 2)])
    f = (t1 - t0) / c[-1]
    c = t0 + c * f
    high = high if isinstance(high, (tuple, list)) else (high, high)
    L = []
    for k in range(n):
        side, p = 1 if k % 2 == 0 else -1, 2 * d[k] * f
        way = []
        for x, o in ((-1.10, -0.50), (-0.80, -0.10), (-0.45, 0.03), (-0.10, 0.07), (0.25, 0.07), (0.58, 0.07), (0.88, -0.03), (1.12, -0.45)):
            a, t = 90 - 96 * x, float(np.clip(c[k] + p * (0.55 * x + 0.20 * x**3), 0.0, 0.995))
            i = min(1.0, share_r(on, t) / 0.028)
            way.append((side * a, t, (o * 0.028 - flat * abs(math.cos(math.radians(a)))) * i))
        h = high[0] + (high[1] - high[0]) * k / (n - 1)
        L.append(lock(way, 2 * d[k] * wide, on=on, **{**dict(root=0.55, at=0.55, tip=2.4, bulge=(h * 0.5, h, h * 0.6), rows=8, cols=4, strands=3, calm=0.0, paint=1.3), **words}))
    return L


class Soft(Panel):
    """a piece of combed hair whose painted lines end softly before the tie (word `fade`: share of the length)"""

    def touch(s, a, U, V):
        k = soft(0.2 * s.l["fade"], s.l["fade"], V)
        return a * k + a.mean(1, keepdims=True) * (1 - k)


class Combed(Soft):
    """the same with a calm crown: its rows lie at even distances, so the outline of the head is round"""

    def rows(s, n):
        return np.concatenate([np.linspace(0, s.l["edge"], n), [1.0]])


def combed(ways, *, closed=True, free=0.985, fade=0.16, edge=0.95, **words):
    """comb() for hair that is seen as the outline of the head. A word given as a list has one value for each panel in turn (broad and narrow ways: bulge=[(0, .0045, .001), (0, .002, 0)]). edge: share of the length where the closed part ends and the point begins (the same for all panels)"""
    n = len(ways) if closed else len(ways) - 1
    one = lambda v, i: v[i % len(v)] if isinstance(v, list) else v
    return [{**lock(ways[i], 0.1, **{"calm": 0.75, "bulge": 0.0, **{k: one(v, i) for k, v in words.items()}}), "to": ways[(i + 1) % len(ways)], "free": one(free, i), "form": Combed, "fade": fade, "edge": edge} for i in range(n)]


def other(v):
    """a list with one value for each panel of a closed comb -> the same for its flip()"""
    return [*v[-2::-1], v[-1]]


def cord(sh, line, n, wide=(0.013, 0.031), long=(0.066, 0.100), across=0.30, high=(0.003, 0.008), turn=1, core=0.10, **words):
    """a twisted strand along a line on the hair, from a thin beginning to its thick end at the tie: a closed core level with the hair and over it n pads. Each runs like a long S from its lower to its upper edge, over the end of one and under the beginning of the next, so it reads as two strands wound round each other
    line: places (a, y) on the shell · wide, long, high: width and length of a pad and how far its middle stands out, first and last · across: how far a pad runs from the lower to the upper edge (share of its width) · turn: 1 or -1, the direction it is wound · core: how dark the core is between two pads"""
    P = np.array([sh.at(a, y, 0.0) for a, y in spline(np.array(line, float), 200)])
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])
    g = lambda q: np.array([np.interp(q, s, P[:, k]) for k in range(3)])
    size = np.linspace(0, 1, n)
    c = np.concatenate([[0], np.cumsum(long[0] + (long[1] - long[0]) * (size[1:] + size[:-1]) / 2)])
    at = s[-1] * (0.06 + 0.88 * c / c[-1])
    way = [(*near(sh, g(q * s[-1]))[:2], o * high[1]) for q, o in ((0.0, -0.9), (0.05, -0.30), (0.28, 0.0), (0.52, 0.10), (0.76, 0.10), (0.95, 0.0), (1.0, -0.8))]
    L = [lock(way, wide[1] * 0.92, root=wide[0] / wide[1], at=0.92, tip=6.0, bulge=high[1] * 0.35, rows=13, cols=2, strands=2, calm=0.3, paint=0.8, dark=core)]
    for i in range(n):
        f = size[i]
        c, d = g(at[i]), unit(g(min(at[i] + 0.004, s[-1])) - g(max(at[i] - 0.004, 0)))
        w, l, h = (v[0] + (v[1] - v[0]) * f for v in (wide, long, high))
        u = unit(np.cross(unit(sh.grad(c[None])[0]), d))
        u = u if u[1] > 0 else -u
        way = []
        for x, o in ((-1.0, -1.1), (-0.66, 0.05), (-0.24, 0.90), (0.18, 1.0), (0.60, 0.42), (1.0, -1.0)):
            p = c + d * x * l / 2 + u * turn * math.sin(x * 1.5) * w * across
            way.append((*near(sh, p)[:2], o * h))
        L.append(lock(way, w, **{**dict(root=0.30, at=0.50, tip=1.75, bulge=(h * 0.4, h * 0.6, h * 0.3), rows=8, cols=3, strands=2, calm=0.3, paint=1.1), **words}))
    return L


def ribbon(sheets):
    """a bow of hat.py that is seen from all sides: its knot is closed and the backs of its loops have the same folds as the front, a little darker"""
    b = lambda x, w: np.exp(-((x / w) ** 2))

    def shade(q):
        h = -np.sin(q.v * 2 * math.pi)
        k = 0.99 + 0.06 * h - 0.26 * np.exp(-q.u / 0.13)
        k = k - 0.17 * b(h - 0.30 - 0.32 * q.u, 0.085) * (1 - soft(0.15, 0.62, q.u)) - 0.15 * b(h + 0.34 + 0.22 * q.u, 0.085) * (1 - soft(0.10, 0.52, q.u)) - 0.09 * b(h + 0.02, 0.07) * (1 - soft(0.08, 0.36, q.u))
        return k * (0.90 + 0.10 * soft(0.16, 0.30, 0.5 - np.abs(q.v - 0.5)))

    for k in sheets[:2]:
        k.shade = shade
    return shut(sheets)


def temple(side=1, **words):
    """a short soft lock on the skin of the temple, from under the fringe towards the end of the brow. The app paints the skin of the temple above y 1.354 in the colour of the hair (FACEON in js/people/look.js), made for hair that covers it:
    where bound hair leaves this corner open its straight edge is seen as a dark block. side: 1 = her right, -1 = her left"""
    way = [(0.099, 1.426, -0.040), (0.110, 1.400, -0.047), (0.112, 1.374, -0.051), (0.109, 1.351, -0.055), (0.104, 1.331, -0.058)]
    l = lock([free(*p) for p in way], 0.042, **{**dict(root=0.70, at=0.40, tip=1.7, bulge=(0.000, 0.004, 0.005), hook=-0.004, rows=7, cols=3, strands=2, calm=0.3, paint=0.8, dark=0.15, far=None), **words})
    return l if side > 0 else mirror(l)


def shut(sheets):
    """the knot of a bow (its last sheet) without the small hole in its middle; gives the sheets back"""
    k = sheets[-1]
    f = k.f
    mid = f(np.linspace(0, 1, 9)[:8], np.zeros(8)).mean(0)
    k.f = lambda u, v: np.where(np.asarray(v, float)[..., None] < 1e-6, mid, f(u, v))
    return sheets
