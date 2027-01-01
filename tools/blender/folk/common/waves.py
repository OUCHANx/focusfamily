"""Waves and curls for the hairs of common/locks.py: locks with a shape of their own (`form` of a lock).
   Swing    one soft wave that runs round the whole head: every lock that is given to it swings with its neighbours, a little earlier or later. Hills are light, valleys are dark
   Curl     the lower part of a lock winds like a ribbon round a stick
   Comma    a plump lock that rolls up at its end, for short curly hair
   Plump    a short curl like a piece of a ring with a fine tail, for hair that is a cloud of them
   Ground   calm hair below such curls, instead of the dark cap
   curls()  after build(): the light lies on every curl by itself
   far_curls()  the shape far away of a hair full of curls"""
import math, os
import cv2
import numpy as np
from locks import Blade, Panel, comb, lock, soft, unit


def hairs(a, U, V, n, line, late, stray=0.0, fine=0.0):
    """n painted hairs along a curl, every second one stronger. late: a number of its own for every curl · stray: 0 = all hairs run along the whole curl, 1 = each begins, ends and shows as it likes · fine: 1 = thin hairs at uneven steps (even ones look like ribbed noodles)"""
    on = soft(0.06, 0.30, V) * (1 - soft(0.72, 0.95, V))
    for k in range(n):
        c = 0.5 + ((k + 1) / (n + 1) - 0.5) * (1.05 - 0.25 * V) + 0.02 * np.sin(6 * V + 2.1 * k + late) + fine * 0.38 / (n + 1) * math.sin(2.7 * k + 1.9 * late)
        r = 0.5 + 0.5 * np.sin(1.7 * late + 2.4 * k + np.array([0.0, 1.3, 2.9, 4.1]))
        own = soft(0.05 + 0.34 * r[0], 0.20 + 0.40 * r[0], V) * (1 - soft(0.48 + 0.26 * r[1], 0.78 + 0.18 * r[1], V))
        a = a * (1 - line * (1 if k % 2 else 0.6) * (1 - 0.6 * stray * r[2]) * np.exp(-(((U - c - 0.05 * stray * (r[3] - 0.5)) / (0.040 - 0.010 * stray - 0.010 * fine * (k % 3))) ** 2)) * (on * (1 - stray) + own * stray))
    return a


class Swing:
    """start: height where the wave begins · long: metres from hill to hill · out: how far hills stand out and valleys go in · side: how far the locks swing to the side · full: metres below `start` where it has its whole strength
    lean: how many radians later the wave comes for every radian round the head (a hill then runs a little downwards round the head, no ring) · grow: how much stronger it is 10 cm further down"""

    def __init__(s, start=1.43, long=0.095, out=0.010, side=0.012, full=0.10, lean=0.35, grow=0.25, turn=0.0):
        s.start, s.long, s.out, s.side, s.full, s.lean, s.grow, s.turn = start, long, out, side, full, lean, grow, turn

    def at(s, sh, p, late):
        """-> how strong, phase"""
        a = np.arctan2(p[..., 0], -(p[..., 2] - sh.c[2]))
        d = s.start - p[..., 1]
        # the same from both sides at the back: the wave comes later the further a place is from the face
        return soft(0, s.full, d) * (1 + s.grow * d / 0.1), 2 * math.pi * d / s.long + late + s.turn - s.lean * np.abs(a)

    def rings(s, a, edge, crown=(1.525, 1.455), n=9):
        """heights of the rings of the simple shape: two on the crown, then every hill and every valley down to the edge"""
        lean = s.lean * math.radians(abs(a)) - s.turn
        y = [s.start - s.long * (k * math.pi + math.pi / 2 + lean) / (2 * math.pi) for k in range(-3, 12)]
        y = [v for v in y if edge + 0.02 < v < crown[-1] - 0.025][: n - len(crown) - 1]
        y = [*crown, *y, edge]
        while len(y) < n:  # a short way (over the forehead, over an ear): the widest gap gets one more
            k = int(np.argmax(-np.diff(y)))
            y.insert(k + 1, (y[k] + y[k + 1]) / 2)
        return y

    def move(s, sh, p, late, much):
        k, f = s.at(sh, p, late)
        g = unit(sh.grad(p))
        h = unit(np.cross(np.array([0.0, 1, 0]), g))
        k = (k * much)[..., None]
        return p + g * k * s.out * np.sin(f)[..., None] + h * k * s.side * np.cos(f)[..., None]


class Wave(Blade):
    """a lock that swings. Words more than a lock has: swing = the Swing · late: radians by which it comes later · much: how strong (1)"""

    def place(s, t, x):
        l = s.l  # towards its point a lock swings less: a thin tip that goes to and fro looks like a flash of lightning
        return l["swing"].move(s.sh, super().place(t, x), l["late"], l["much"] * (1 - l["still"] * soft(0.72, 1.0, t))[:, None])

    def hill(s, t, x):
        """1 = on a hill, -1 = in a valley, a little above the highest line: there the light falls"""
        k, f = s.l["swing"].at(s.sh, super().place(t, x), s.l["late"])
        return np.minimum(k, 1.2) * np.sin(f + 0.55) * s.l["much"]

    def rows(s, n):
        """close where it swings, few on the crown"""
        k, _ = s.l["swing"].at(s.sh, s.P, 0)
        thin = np.abs(np.gradient(np.gradient(s.w))) * 260
        d = (0.48 + np.minimum(1, k * s.l["much"])) / s.M + 0.20 * thin / max(thin.sum(), 1e-6)
        c = np.concatenate([[0], np.cumsum((d[1:] + d[:-1]) / 2)])
        return np.interp(np.linspace(0, c[-1], n + 1), c, s.t)

    def touch(s, a, U, V):
        t, x = np.linspace(0, 1, 90), np.linspace(-1, 1, 9)
        h = s.hill(t, x).astype(np.float32)
        h = cv2.remap(h, (U * 8).astype(np.float32), (V * 89).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        a = hairs(a, U, V, s.l["hairs"], s.l["line"], s.l["late"] * 9)
        return a * (1 + s.l["glow"] * np.maximum(h, 0) - s.l["deep"] * np.maximum(-h, 0))


def wave(swing, way, wide, *, late=0.0, much=1.0, still=0.6, glow=0.10, deep=0.15, hairs=0, line=0.10, **words):
    """a lock (words: lock() in locks.py) that swings with `swing`. still: how much less at its tip · glow, deep: how light the hills and how dark the valleys are painted · hairs, line: painted hairs along it, and how strong"""
    return {**lock(way, wide, **{"calm": 0.25, **words}), "form": Wave, "swing": swing, "late": late, "much": much, "still": still, "glow": glow, "deep": deep, "hairs": hairs, "line": line}


class Curl(Blade):
    """a lock that comes down smooth and then runs on a spiral round a stick that hangs inside of it. It keeps looking outwards while it swings to and fro and in and out; only its end rolls over, there one sees its inside.
    Words more than a lock has: begin = height where it starts to wind · r = radius of the spiral · turns: whole turns and what the end rolls over (1.4 = one turn, then 0.4 of a turn) · hand: 1 or -1, which way round
    band: width of the lock there, in metres · face: degrees by which it turns with the spiral before its end · end: radius at the tip as a share of r · dip: how far it goes inwards as a share of how far it goes to the sides (neighbours and the lining stay clear of each other) · thick: how round it is there (m)"""

    def __init__(s, l, sh):
        super().__init__(l, sh)
        k = np.flatnonzero(s.P[:, 1] < l["begin"])
        t0 = s.t[max(4, int(k[0]) if len(k) else s.M // 2)]
        s.u = u = np.clip((s.t - t0) / (1 - t0), 0, 1)
        e = 0.45  # it starts to turn slowly
        go = np.where(u < e, u * u / (2 * e), u - e / 2) / (1 - e / 2)
        s.th = th = 2 * math.pi * l["turns"] * go
        r = l["r"] * soft(0, 0.60, u) * (1 + (l["end"] - 1) * soft(0.55, 1, u))
        h = l["hand"]
        c, d = np.cos(th)[:, None], h * np.sin(th)[:, None]
        N0, B0 = s.N, s.B
        s.P = s.P + (N0 * (c - 1) * l["dip"] + B0 * d) * r[:, None]
        # what looks outwards: a little with the spiral, at the end all of it
        k = l["roll"] * soft(0.62, 0.95, u)
        f = h * ((1 - k) * math.radians(l["face"]) * np.sin(th) + k * (th - 2 * math.pi * math.floor(l["turns"] + 0.5)))
        n = N0 * np.cos(f)[:, None] + B0 * np.sin(f)[:, None]
        # the lines across stay level while the lock swings: a wide ribbon that turned with its way would fold over itself in every bend
        s.N, s.B = n, np.cross(s.T, n)
        s.long = float(np.linalg.norm(np.diff(s.P, axis=0), axis=1).sum())
        s.hug = s.hug * (1 - soft(0, 0.18, u))
        # from the smooth lock to a round strand, which ends in a point: width and thickness go together
        go = soft(t0 - 0.16, t0 + 0.08, s.t)
        thin = (1 - np.clip((u - 0.62) / 0.38, 0, 1) ** l["tip"]) ** 0.92
        s.w = s.w + (l["band"] / 2 * thin - s.w) * go
        s.b = s.b + (l["thick"] * thin**0.8 - s.b) * go

    def rows(s, n):
        # the crown is an outline of the head too: rows further apart than 2 cm cut it flat
        d = (0.40 + 0.75 * (1 - soft(0.16, 0.34, s.t)) * (s.l["root"] > 0.5) + 1.0 * soft(0, 0.10, s.u)) / s.M
        c = np.concatenate([[0], np.cumsum((d[1:] + d[:-1]) / 2)])
        return np.interp(np.linspace(0, c[-1], n + 1), c, s.t)

    def touch(s, a, U, V):
        """light on the hills, dark in the valleys"""
        h = np.interp(V, s.t, np.cos(s.th - 0.5) * soft(0, 0.20, s.u))
        a = hairs(a, U, V, s.l["hairs"], s.l["line"], s.l["turns"] * 9)
        return a * (1 + s.l["glow"] * np.maximum(h, 0) - s.l["deep"] * np.maximum(-h, 0))


def curl(way, wide, *, begin=1.25, r=0.024, turns=1.4, hand=1, band=0.058, face=30, end=0.9, dip=0.62, roll=0.45, thick=0.021, glow=0.10, deep=0.20, hairs=0, line=0.12, **words):
    """a lock (words: lock() in locks.py) that becomes a loose curl below the height `begin`
    r: radius of the winding, end: how much of it is left at the tip · band: how wide the ribbon is · face: degrees it turns from side to side · dip: how deep it goes in and out (1 = a round winding) · roll: how far the tip rolls over
    thick: how round the ribbon is · glow, deep: how light the hills and how dark the valleys are painted · hairs, line: painted hairs along it, and how strong"""
    return {**lock(way, wide, **{"calm": 0.25, **words}), "form": Curl, "begin": begin, "r": r, "turns": turns, "hand": hand, "band": band, "face": face, "end": end, "dip": dip, "roll": roll, "thick": thick, "glow": glow, "deep": deep, "hairs": hairs, "line": line}


class Comma(Blade):
    """a plump lock like a comma or an S: a narrow root that comes out of the depth of the hair, a fat belly, a round end that turns in. Its section is half an oval: steep at the rims, so that two neighbours meet in one clean line and never cut through each other at a flat angle"""

    def __init__(s, l, sh):
        super().__init__(l, sh)
        t, e = s.t, l["round"]
        u = np.clip((t - (1 - e)) / e, 0, 1)
        s.cap = np.sqrt(np.clip(1 - u * u, 0, 1))  # the end is round like a finger
        g = l["root"] + (1 - l["root"]) * soft(0, l["at"], t)
        g = g * (1 - (1 - l["end"]) * soft(l["at"], 1, t))
        s.w = l["wide"] / 2 * g * np.maximum(s.cap, 0.02)
        s.g = g
        # a tight turn has less room on its inner side: narrower there, so that its rim does not fold
        T = unit(np.gradient(s.P, axis=0))
        k = (np.cross(T, np.gradient(T, axis=0)) * s.N).sum(1) / np.maximum(np.linalg.norm(np.gradient(s.P, axis=0), axis=1), 1e-6)
        k = np.convolve(np.pad(k, 6, "edge"), np.ones(13) / 13, "valid")
        s.room = np.stack([np.minimum(1, l["room"] / np.maximum(q * k * s.w, 1e-6)) if q else 1 for q in (1, -1)], 1)

    def place(s, t, x):
        x = np.asarray(x, float)
        g = lambda a: np.stack([np.interp(t, s.t, a[:, k]) for k in range(3)], -1)
        v = lambda a: np.interp(t, s.t, a)[:, None]
        c, B = g(s.P), unit(g(s.B))
        f = x * math.pi / 2
        side = np.sin(f)[None] * np.where(x[None] < 0, v(s.room[:, 0]), v(s.room[:, 1]))
        high, deep = s.l["high"], s.l["deep"]
        up = (high + deep) * np.cos(f)[None] ** 0.72 * (v(s.g) * v(s.cap)) ** 0.8 - deep
        up = up + side * v(s.lean)
        return s.sh.put(c[:, None] + B[:, None] * (side * v(s.w))[..., None], v(s.o) + up)

    def rows(s, n):
        """a few more at the round end"""
        d = 1 + 1.6 * soft(1 - 1.3 * s.l["round"], 1, s.t)
        c = np.concatenate([[0], np.cumsum((d[1:] + d[:-1]) / 2)])
        return np.interp(np.linspace(0, c[-1], n + 1), c, s.t)

    def touch(s, a, U, V):
        """two clean tones: light above, shade on the side that looks down; what lies above throws a soft shade, never a black one"""
        t, x = np.linspace(0, 0.985, 40), np.linspace(-0.97, 0.97, 15)
        p = s.place(t, x)
        n, g = s.normal(t, x)[1], unit(s.sh.grad(p))
        up = unit(np.array([0, 1.0, 0]) - g * g[..., 1:2])
        d = -(n * up).sum(-1)
        d = cv2.remap(d.astype(np.float32), ((U * 2 - 1 + 0.97) / 1.94 * 14).astype(np.float32), (V / 0.985 * 39).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        a = 1 - (1 - a) * s.l["soft"]
        a = a * (1 - s.l["shade"] * soft(0.34, 0.56, d) + 0.05 * soft(0.05, 0.5, -d))
        return hairs(a, U, V, s.l["hairs"], s.l["line"], s.l["late"], s.l["stray"], 1.0)


def walk(sh, a, y, parts, to=0.0, n=96, soft_=11):
    """a way over the shell: it starts with its head turned by `to` degrees from "straight down" (+ = towards higher a) and goes on through parts (metres, degrees it turns there). The middle of its last part comes to lie at (a, y) -> n + 1 places"""
    long = sum(q[0] for q in parts)
    e = np.cumsum([0] + [q[0] for q in parts]) / long
    m = (np.arange(n) + 0.5) / n
    k = np.zeros(n)
    for (l, f), u, v in zip(parts, e, e[1:]):
        k[(m >= u) & (m < v)] = math.radians(f) / max(1, ((m >= u) & (m < v)).sum())
    g = np.hanning(soft_ + 2)[1:-1]
    k = np.convolve(np.pad(k, soft_ // 2, "edge"), g / g.sum(), "valid")
    at = sh.at(a, y, 0.0)
    p0 = at
    for _ in range(7):
        p = sh.put(p0[None], np.zeros(1))[0]
        N = unit(sh.grad(p[None]))[0]
        d = unit(np.array([0, -1.0, 0]) + N * N[1])
        f = math.radians(to)
        d = d * math.cos(f) + np.cross(d, N) * math.sin(f)
        P = [p]
        for q in k:
            p = sh.put((p + d * long / n)[None], np.zeros(1))[0]
            N = unit(sh.grad(p[None]))[0]
            d = unit(d - N * (d @ N))
            d = d * math.cos(q) + np.cross(d, N) * math.sin(q)
            P.append(p)
        P = np.array(P)
        r = P[int(e[-2] * n) :]
        p0 = P[0] + at - (r.max(0) + r.min(0)) / 2
    return P


def comma(sh, a, y, wide, *, down=0.07, roll=0.095, turn=190, sway=0, to=0, out=0.0, rise=0.0, under=(0.028, 0.006), high=0.012, deep=0.016, root=0.28, end=0.24, round=0.10, at=0.38, room=0.80, hairs=5, line=0.26, late=0.0, stray=0.55, soft_=0.55, shade=0.16, **words):
    """a lock like a hook or a comma: it comes down from its root and rolls up at its end. a, y: the middle of the roll · wide: metres · down, roll: length of its calm part and of the roll · turn: degrees of the roll, with a sign (+ = towards higher a) · sway: degrees by which it swings to and fro on its way down (an S) · to: which way the root runs (0 = down, + = to higher a)
    out: metres above the shell · rise: how much further out the roll stands · under: how much deeper its root and its end lie · high, deep: how far its back stands up and its rims go down · root, end: width there as a share · round: share of the length that the round end takes
    hairs, line: painted hairs, and how strong · soft_: how much of the shade of what lies above is painted · shade: how dark the side that looks down is"""
    P = walk(sh, a, y, [(down * 0.5, sway), (down * 0.5, -1.6 * sway), (roll * 0.45, turn * 0.36), (roll * 0.55, turn * 0.64)] if down else [(roll * 0.45, turn * 0.36), (roll * 0.55, turn * 0.64)], to)
    b = down / (down + roll)
    way = []
    for i in range(0, 97, 6):
        w, t = P[i], i / 96
        o = out - under[0] * max(0, 1 - t / 0.36) ** 1.6 - under[1] * max(0, (t - 0.65) / 0.35) ** 1.8 + rise * float(soft(b - 0.15, b + 0.25, t))
        way.append((math.degrees(math.atan2(w[0], -(w[2] - sh.c[2]))), float(w[1]), o))
    l = lock(way, wide, **{"root": root, "at": at, "rows": 11, "cols": 4, "strands": 1, "calm": 0.10, "paint": 0.0, **words})
    return {**l, "form": Comma, "high": high, "deep": deep, "end": end, "round": round, "room": room, "hairs": hairs, "line": line, "late": late + a * 0.7, "stray": stray, "soft": soft_, "shade": shade}


class Plump(Blade):
    """a short plump curl like a comma: it comes narrow out of the depth of the hair, turns on it like a piece of a ring and ends in a fine tail; its rims bend down into the hair, a few painted hairs run along it"""

    def __init__(s, l, sh):
        super().__init__(l, sh)
        # a tight ring has less room on its inner side: narrower there until the rims do not cross (a crossed rim is a speck of light)
        t, x = s.rows(l["rows"]), np.array([-1.0, 1.0])
        for _ in range(8):
            p = s.place(t, x)
            p, end = p[:-1], np.stack([p[-2, 0], p[-1].mean(0), p[-2, 1]])
            q = np.concatenate([np.stack([p[:-1, 0], p[1:, 0], p[:-1, 1]], 1), np.stack([p[:-1, 1], p[1:, 0], p[1:, 1]], 1), end[None]])
            n = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0])
            if ((n * unit(sh.grad(q.mean(1)))).sum(1) < 0.25 * np.linalg.norm(n, axis=1)).all():
                break
            s.l = {**s.l, "room": s.l["room"] * 0.85}

    def place(s, t, x):
        x = np.asarray(x, float)
        # on the inner side of the ring there is only so much room
        p = super().place(t, np.where(x * s.l["round"] < 0, x * s.l["room"], x))
        g = unit(s.sh.grad(p))
        return p - g * (s.l["deep"] * np.abs(x) ** 3 * np.interp(t, [0, 0.12, 0.88, 1], [0.3, 1, 1, 0.3])[:, None])[..., None]

    def normal(s, t, x):
        """never away from the outside: where the ring is tight its inner rim folds a little, and a normal that looks into the head would be a speck of light"""
        n, m = super().normal(t, x)
        g = unit(s.sh.grad(s.place(t, x)))
        return unit(n + g * np.clip(0.35 - (n * g).sum(-1), 0, None)[..., None]), m

    touch = Comma.touch


def plump(sh, a, y, size, wide, *, turn=200, angle=0, out=0.0, under=(0.040, 0.024), deep=0.012, hairs=4, line=0.20, stray=0.6, soft_=0.45, shade=0.14, n=7, **words):
    """a, y: its middle · size: radius of the ring in metres · wide: how thick the curl is · turn: degrees of the ring, with a sign: which way round · angle: which way it looks
    out: metres above the shell in its middle · under: how much deeper its narrow and its round end lie · deep: how far its rims bend down"""
    p = sh.at(a, y, 0.0)
    g = unit(sh.grad(p[None]))[0]
    down = unit(np.array([0, -1.0, 0]) + g * g[1])
    side = np.cross(down, g)
    f = np.radians(np.linspace(-turn / 2, turn / 2, n)) + math.radians(angle)
    q = np.stack([np.cos(f), np.sin(f)], 1) * size
    q = q - (q.mean(0) + q[n // 2]) / 2
    way = []
    for (u, v), t in zip(q, np.linspace(-1, 1, n)):
        w = sh.put((p + side * u + down * v)[None], np.zeros(1))[0]
        way.append((math.degrees(math.atan2(w[0], -(w[2] - sh.c[2]))), float(w[1]), out - under[int(t > 0)] * abs(t) ** 2.6))
    l = lock(way, wide, **{"root": 0.36, "at": 0.42, "tip": 1.5, "bulge": (0.006, 0.013, 0.009), "rows": 8, "cols": 3, "strands": 1, "calm": 0.12, "paint": 0.0, **words})
    return {**l, "form": Plump, "deep": deep, "hairs": hairs, "line": line, "stray": stray, "late": y * 90, "soft": soft_, "shade": shade, "round": np.sign(turn), "room": min(1.0, 0.86 * size / (wide / 2))}


class Ground(Panel):
    """calm hair below curls: never dark, so that nobody looks down on a scalp between them"""

    def rows(s, n):
        return np.concatenate([np.linspace(0, 0.94, n), [1.0]])

    def touch(s, a, U, V):
        return np.maximum(1 - (1 - a) * 0.75, 0.74)


def ground(sh, ends, at=(0, 0.03), out=(-0.010, -0.008, -0.010), **words):
    """a closed calm surface from the whorl `at` (x, z) to the edge of the hair, a little below the curls. ends: (a, height, metres above the shell) of the edge, all round · out: at the whorl, on the crown, half way"""
    ways = []
    for a, y, o in ends:
        s, k = math.sin(math.radians(a)), math.cos(math.radians(a))
        ways.append([sh.top(at[0] + 0.001 * s, at[1] - 0.001 * k, out[0]), sh.top(at[0] + 0.055 * s, at[1] - 0.055 * k, out[1]), (a, 1.480, out[1]), (a, (1.480 + y) / 2, out[2]), (a, y, o)])
    return [{**l, "form": Ground, "all": True} for l in comb(ways, closed=True, **{"free": 0.97, "rows": 6, "cols": 2, "strands": 3, "bulge": 0.0, "tip": 6, **words})]


def curls(out, name):
    """after build(): the app lets the light lie on every curl by itself and draws no joined band over them (the second amount of the picture, ffOwn in js/people/look.js)"""
    f = os.path.join(out, name + ".mask.png")
    m = cv2.imread(f)
    m[..., 1] = 255
    cv2.imwrite(f, m, [cv2.IMWRITE_PNG_COMPRESSION, 9])


def far_curls(sh, out=0.006, light=0.20, spokes=26, rings=7):
    """the words `far` of a hair full of curls: rings at even steps from the crown to the edge, every second corner stands out and is light, the others lie deeper and are dark"""

    def steps(a, edge):
        d = sh.c[1] - edge
        e = (math.pi / 2 + d / 0.19 if d > 0 else math.acos(min(1, -d / sh.r[1]))) * (np.arange(1, rings + 1) / rings) ** 0.95
        return np.where(e < math.pi / 2, sh.c[1] + sh.r[1] * np.cos(e), sh.c[1] - (e - math.pi / 2) * 0.19)

    def bump(c, r):
        k = 1 if (c % (spokes - 1) + r) % 2 else -1  # the first and the last spoke lie side by side at the back
        return out * k, 1 + light * k

    return dict(spokes=spokes, steps=steps, bump=bump)
