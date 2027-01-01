"""Knitwear for tops made by numbers (common/cloth.py): what a knitted thing has and a jacket has not. Handbook: README.md beside this folder, "Tops by numbers".
The cloth
  shaped(angles, heights, table, mix)   a body with an outline of its own as the rule `out` of Top: millimetres from the axis
  Skin(top)            the cloth of the trunk as a place to lay things on: skin.on(places) -> the nearest places of the cloth, their outsides; Over(...), Front(...) = several cloths as one
  only_far(piece)      a calm copy that is drawn from afar only (cables and small signs give dirty spots there)
Borders
  vee(skin, ...), inside(q, line)       the line of a V over the shoulder to the back; metres inside of it = where the shirt is seen
  border(skin, path, at, lines=...)     a ribbed border along any line on the cloth, with coloured lines; edging() = only its corners
  armband(top, skin), hem(top, ...), cuff(...), turned(...)   armhole, ribbed hem, ribbed cuff, thick cuff that is turned up; lines=[(height, width, colour)]
  peek(cuff)           the edge of a shirt cuff that looks out of a knitted one
  round_(a, front, side, behind), neck_roll(...), beside(q, roll)   a round line about the neck, the ribbed neck on it, its shade on the cloth
Cables
  cable(across, along, half, long, strands)   a relief that is only painted: 2 = rope, 3 = plait
  along_cloth(skin, line), track(P, line)     a line that lies on the cloth; metres beside it and along it (a rope over the shoulder)
  raised(top, ...)     a strip that really stands out, for the plait in the middle
The shirt under it
  shirt(q, ...), shirt_collar(skin, leaf=LEAF or TUCKED), cotton(q)   its front in the V (painted), its collar (edge free, or tucked under the border), folds of its sleeves
Small things
  tag, disc, pouch     a sewn label, a wooden button, a pocket with a ribbed edge
  star, crescent, heart, line_, rounded(shape, half, r)   signs as metres outside of them (< 0 inside); rounded() makes their points soft
  far_sign(skin, outline), star_far(...)                  the same sign as a few triangles from afar
Metres; + across a border = away from the neck. All of it is worn, so everything takes its bones from the cloth below it."""
import types

from common.cloth import *

mm = 1e-3


class Skin:
    def __init__(s, top, fine=8, part=None):
        """the soft cloth of the trunk, sampled close; the hole of the sleeve is closed by a lid. top may be a finished piece too (a hem); part: only these rows of it (from, to)"""
        p = top if isinstance(top, Patch) else Patch(top.G, loop=True)
        a, b = part or (0, p.G.shape[1] - 1)
        i, j = np.linspace(0, 28, 28 * fine + 1), np.linspace(a, b, round((b - a) * fine) + 1)
        s.P = p.on(i, j)
        a = np.concatenate([s.P[-2:-1], s.P, s.P[1:2]])
        s.u = (a[2:] - a[:-2]) / 2
        s.v = np.gradient(s.P, axis=1)
        s.N = unit(np.cross(s.u, s.v)) * p.out

    def on(s, P):
        P = np.asarray(P, float)
        q = P.reshape(-1, 3)
        S = s.P.reshape(-1, 3)
        k = np.concatenate([((q[a : a + 64, None] - S[None]) ** 2).sum(-1).argmin(1) for a in range(0, len(q), 64)])
        p, u, v, n = [a.reshape(-1, 3)[k] for a in (s.P, s.u, s.v, s.N)]
        d = q - p
        go = lambda e: np.clip((d * e).sum(1) / np.maximum((e * e).sum(1), 1e-12), -0.75, 0.75)[:, None] * e
        return (p + go(u) + go(v)).reshape(P.shape), n.reshape(P.shape)


class Over:
    def __init__(s, above, below, y, soft=0.014):
        """two cloths as one place to lay things on: above the height y the first, below it the second"""
        s.a, s.b, s.y, s.soft = above, below, y, soft

    def on(s, P):
        (p, n), (q, m) = s.a.on(P), s.b.on(P)
        w = st(s.y + s.soft, s.y - 0.002, np.asarray(P)[..., 1:2])
        return p * (1 - w) + q * w, unit(n * (1 - w) + m * w)


class Hidden(list):
    __bool__ = lambda s: False


def only_far(p, fine=0.16):
    """this piece is there from afar only; its colours are the mean of the painting, not single dark and light points of a cable"""
    p.near, p.fine = Hidden(p.near), fine
    return p


class Front:
    def __init__(s, *cloths, reach=0.007):
        """several cloths seen from the front as one: always the foremost of them (a band that runs over trunk and hem)"""
        P = np.concatenate([c.P.reshape(-1, 3) for c in cloths])
        s.P, s.reach = P[(P[:, 2] < 0) & (np.abs(P[:, 0]) < 0.06)], reach

    def deep(s, x, y):
        d = np.abs(s.P[None, :, :2] - np.stack([x, y], -1)[:, None])
        k = (d[..., 0] < 0.005) & (d[..., 1] < s.reach)
        return np.where(k, s.P[None, :, 2], 0).min(1)

    def on(s, P):
        q = np.asarray(P, float).reshape(-1, 3)
        x, y, e = q[:, 0], q[:, 1], 0.008
        z = np.mean([s.deep(x, y + k * e / 2) for k in (-1, 0, 1)], 0)
        n = unit(np.stack([(s.deep(x + e, y) - s.deep(x - e, y)) / (2 * e), 0.6 * (s.deep(x, y + e) - s.deep(x, y - e)) / (2 * e), np.full(len(x), -1.0)], -1))
        return np.stack([x, y, z], -1).reshape(np.shape(P)), n.reshape(np.shape(P))


def shaped(th, ys, table, mix, end=(0.935, 0.985)):
    """a body with an outline of its own: table[height][angle] = millimetres from the axis (th = angles, 0 = front, 180 = behind). -> the rule out(th, y) of Top with this mix; above the chest the measured cloth goes on"""
    T_ = np.asarray(table, float) * mm

    def out(t, y):
        t, y = np.broadcast_arrays(np.abs(np.asarray(t, float)), np.asarray(y, float))
        k = np.clip(np.interp(y, ys, np.arange(len(ys))), 0, len(ys) - 1.000001)
        l = np.clip(np.interp(t, th, np.arange(len(th))), 0, len(th) - 1.000001)
        i, j = k.astype(int), l.astype(int)
        f, g = k - i, l - j
        want = (T_[i, j] * (1 - g) + T_[i, j + 1] * g) * (1 - f) + (T_[i + 1, j] * (1 - g) + T_[i + 1, j + 1] * g) * f
        return (want - (1 - mix) * measured("slim", t, y) - mix * measured("wide", t, y)) * (1 - st(*end, y))

    return out


def crease(X, Y, points, w=0.006, deep=0.10, ends=(0.12, 0.7)):
    """a fold of thin cotton: one side of the line is sharp, the shade fades away on its left hand (w < 0: on its right hand)"""
    d, t = way(X, Y, points)
    d = d * np.sign(w)
    k = np.where((t <= 0) | (t >= 1), 0, st(0, ends[0], t) * st(1, 1 - ends[1], t))
    return -deep * k * np.where(d > 0, np.exp(-np.maximum(d, 0) / (abs(w) * (0.4 + 0.6 * k))), np.exp(-((d / 0.0011) ** 2)))


# folds of the sleeve of a shirt, in the places of ARMS (cloth.py): inside the elbow three that spread, one behind it, two long ones from the shoulder
COTTON = [
    ([(0.120, -0.186), (0.078, -0.176), (0.030, -0.150)], -0.0085, 0.12),
    ([(0.128, -0.202), (0.080, -0.204), (0.016, -0.194)], 0.0095, 0.13),
    ([(0.122, -0.218), (0.082, -0.232), (0.040, -0.262)], 0.0085, 0.11),
    ([(-0.134, -0.196), (-0.090, -0.206), (-0.036, -0.226)], 0.0080, 0.10),
    ([(0.046, -0.022), (0.052, -0.070), (0.040, -0.128)], -0.0080, 0.07),
    ([(-0.060, -0.030), (-0.066, -0.085), (-0.052, -0.150)], 0.0080, 0.08),
    ([(0.000, -0.322), (0.008, -0.282), (0.004, -0.236)], 0.0075, 0.08),
]


def cotton(q, much=1.0, wide=0.34):
    """the folds of a soft shirt sleeve"""
    x, y = q.a / 360 * wide, -along(q.P)
    return sum(crease(x, y, p, w, d * much) for p, w, d in COTTON)


# ---- borders ----
def edging(skin, path, profile, at, start=None, end=None, closed=False, thick=1.0):
    """corners of a border: path = rough places in space, pulled to the cloth; at = places along it (0 .. 1); profile = [(metres across: + away from the neck, metres above the cloth), ...] from its outer edge to its inner one.
    start, end: sin of the half angle of a corner in the plane x = 0 (two borders meet there; 1 = straight through it), None = a free end"""
    f = curve(path)
    e = 2e-3
    C, N = skin.on(f(at))
    T = unit(f(np.clip(np.asarray(at) + e, 0, 1)) - f(np.clip(np.asarray(at) - e, 0, 1)))
    if closed:
        T[[0, -1]] = unit(f(np.array([e])) - f(np.array([1 - e])))
    S = unit(np.cross(N, T))
    out = np.sign((S[len(S) // 2] * (C[len(S) // 2] - [0, C[len(S) // 2][1], 0.03])).sum()) or 1
    S = S * out
    G, thick = [], np.broadcast_to(np.asarray(thick, float), len(C))
    for a, h in profile:
        P, M = skin.on(C + S * a)
        G.append(P + M * h * thick[:, None])
    G = np.stack(G, 1)
    for k, way_, sin in ((0, 1, start), (-1, -1, end)):
        if sin is None:
            continue
        for c, (a, h) in enumerate(profile):
            P = C[k] * [0, 1, 1] + (np.array([0, -a / sin, 0]) if sin < 1 else S[k] * [0, 1, 1] * a)
            P, M = skin.on(P)
            G[k, c] = (P + M * h * thick[k]) * [0, 1, 1]
    return G


def across(profile):
    return np.array([a for a, _ in profile])


def mirrored(G, start=False, end=False):
    """the right half of something that is the same on both sides: one more row beyond the middle (not drawn), so that the light runs over the middle without a line. -> corners, places of the real rows"""
    M = np.array([-1, 1, 1])
    n = len(G)
    G = np.concatenate(([G[1:2] * M] if start else []) + [G] + ([G[-2:-1] * M] if end else []))
    return G, np.arange(n) + (1 if start else 0)


ROUND = [(8.6, -1.2), (7.8, 2.4), (3.5, 4.3), (-3.5, 4.4), (-7.4, 2.8), (-8.4, -1.6)]


def border(skin, path, at, width=17 * mm, thick=1.0, lines=(), pitch=0.0082, rib=1.0, start=None, end=None, pair=True, bones=None, col=0, shade=None, near=None, far=None, fine=1.8, name="border", profile=None):
    """a knitted border as a finished piece. lines: [(metres across from its middle, width, colour)]; ribs run across it; thick: a number or one for every place in at"""
    prof = [(a * width / 17.0, h * mm) for a, h in (profile or ROUND)]
    G, i = mirrored(edging(skin, path, prof, at, start, end, thick=thick), start == 1, end == 1)
    c = across(prof)
    long = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(G.mean(1), axis=0), axis=1))]) - (np.linalg.norm(G[1] - G[0], axis=-1).mean() if start == 1 else 0)
    more = {"c": np.broadcast_to(c, G.shape[:2]).copy(), "l": np.broadcast_to(long[:, None], G.shape[:2]).copy()}

    def color(q):
        m = np.full(q.x.shape, col)
        for y, w, k in lines:
            m = np.where(np.abs(q.c - y) < w / 2, k, m)
        return m

    def light(q):
        e = (np.abs(q.c) - width / 2) / width
        k = 1.0 + rib * ribs(q.l + pitch / 2, pitch) * st(0.02, -0.10, e) - 0.26 * st(-0.085, 0.02, e) + 0.03 * bell(q.c, width * 0.2)
        # a dark line on dark cloth is a breath lighter than the cloth
        k = k + sum(0.09 * (np.abs(q.c - y) < w / 2) for y, w, c_ in lines if c_ == 2)
        return k + (shade(q) if shade else 0)

    s = Patch(G, col=color, shade=light, bones=bones, pair=pair, more=more, near=near or (i, np.arange(G.shape[1])), far=far if far is not None else False, weld=False, fine=fine, name=name)
    return s


def vee(skin, low, points, back=(0.0, 1.160, 0.085)):
    """the line of a V: low = height of its point in front, points = [(x, y)] on the front up to the shoulder, then over the shoulder to the back. -> places in space (right half)"""
    front = np.array([[0, low, -0.12]] + [[x, y, -0.10] for x, y in points])
    P = []
    for p in front:
        # straight from the front to the cloth: the place with this x and y
        d = skin.P[skin.P[..., 2] < 0.012]
        k = ((d[:, :2] - p[:2]) ** 2).sum(1).argmin()
        P.append([p[0], p[1], d[k][2]])
    return np.array(P + [[0.0645, 1.146, 0.016], [0.0635, 1.151, 0.036], [0.053, 1.156, 0.060], [0.030, 1.159, 0.078], back])


def inside(q, line, less=0.0):
    """metres inside of the V (> 0: here the shirt is seen); only in front"""
    f = curve(line)(np.linspace(0, 1, 120))
    f = f[f[:, 2] < 0.012]
    d = np.interp(q.y, f[:, 1], f[:, 0], left=-0.05) - np.abs(q.x) - less
    return np.where((q.z < 0.012), d, -1)


def armband(top, skin, width=0.013, thick=1.0, over=0.0055, steps=18, hem_=0.69, fine=1.5, col=0, name="armband"):
    """the ribbed border of an armhole without a sleeve of its own: it lies on the trunk and its edge stands over the sleeve of the shirt below it"""
    e = np.linspace(0, 1, steps + 1)
    f = curve(top.edge)
    E = f(e)
    T = f(np.mod(e + 0.004, 1)) - f(np.mod(e - 0.004, 1))
    T = unit(T)
    lid = np.array([1.0, 0, 0])
    S = unit(np.cross(T, lid))  # in the plane of the hole
    m = E[:-1].mean(0)
    S = S * np.sign(((E - m) * S).sum(1).mean())  # away from the middle of the hole
    flat = (1 - 0.45 * st(1.04, 1.105, E[:, 1]))[:, None]  # on the shoulder it lies flat
    G = []
    for a, h, o in ((width, -0.8, 0), (width - 0.0016, 2.6, 0), (width * 0.5, 4.6, 0), (0.0005, 5.0, 0.30), (0.0, 3.4, 0.95), (0.0, -1.5, 1.0)):
        P = E
        if a > 0.0006:
            # a step along the cloth of the trunk, away from the hole
            P, N = skin.on(E - lid * a * 0.75 + S * a * 0.55)
            d = np.linalg.norm(P - E, axis=1)[:, None]
            P, N = skin.on(E + (P - E) * a / np.maximum(d, 1e-6))
        else:
            N = unit(S + 0.25 * lid)
        G.append(P + N * h * thick * mm * flat + unit(UPPER * 0.6 + lid * 0.4) * over * o * flat)
    G = np.stack(G, 1)
    l = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(E, axis=0), axis=1))])
    pitch = l[-1] / round(l[-1] / 0.0088)
    more = {"l": np.broadcast_to(l[:, None], G.shape[:2]).copy()}
    # its free edge goes with the place where trunk and sleeve meet, not with the air it stands in: else it stands off like a frill when the arm goes up
    k = np.array([0.75, 0.9, 1, 1, 1, 1])[None, :, None]
    more |= {"e" + c: a for c, a in zip("xyz", np.moveaxis(G * (1 - k) + E[:, None] * k, -1, 0))}

    def bones(q):
        p = types.SimpleNamespace(P=np.stack([q.ex, q.ey, q.ez], -1), x=q.ex, y=q.ey, z=q.ez)
        return trunk(p, hem_, arms=top.low)

    shade = lambda q: 1.0 + ribs(q.l, pitch) * st(0.5, 1.2, q.j) * st(4.6, 3.8, q.j) - 0.24 * st(0.9, 0, q.j) - 0.30 * st(3.9, 4.8, q.j)
    return Patch(G, col=col, shade=shade, bones=bones, loop=True, pair=True, more=more, far=False, weld=False, fine=fine, name=name)


# ---- hem and cuffs ----
def striped(lines, y, col=0):
    """lines = [(place, width, colour)] at the places y"""
    m = np.full(np.shape(y), col)
    for p, w, k in lines:
        m = np.where(np.abs(y - p) < w / 2, k, m)
    return m


def hem(top, low, high, lines=(), col=0, wider=0.0, pitch=0.0095, deep=1.0, fine=1.25, mix=1.0, far=None, name="hem"):
    """the ribbed hem between these two heights. lines: [(height, width, colour)]; wider: metres (a number or a rule (angle, height))"""
    y = np.array([low + 0.009, low, low + 0.003, (low + high) / 2 - 0.0025, high - 0.010, high])
    G = band(top, y, lambda th, _: (1 - mix) * measured("slim", th, np.clip(y, 0.70, 0.725)[None]) + mix * measured("wide", th, np.clip(y, 0.70, 0.725)[None]) + (wider(th, y[None]) if callable(wider) else wider) + np.array([-8.6, -3, -1, 0, -1, -6]) / 1000)
    shade = lambda q: 0.99 + sum(0.09 * (np.abs(q.y - y_) < w / 2) for y_, w, c in lines if c == 2) + deep * ribs(q.r, pitch) * st(0.6, 1.4, q.j) - 0.22 * np.exp(-(high - 0.002 - q.y) / 0.005) - 0.25 * (q.j < 0.8) - 0.10 * bell(q.y - low - 0.004, 0.002) + form(q, top.light * 0.7)
    return Patch(G, col=lambda q: striped(lines, q.y, col), shade=shade, bones=lambda q: trunk(q, low), loop=True, near=(np.arange(29), np.arange(6)), far=far or ([0, 2.5, 5, 7, 9, 11.5, 14, 16.5, 19, 21, 23, 25.5, 28], [1.7, 5]), weld=False, fine=fine, name=name)


def cuff(start=0.330, end=0.386, size=1.0, lines=(), col=0, pitch=0.0092, deep=1.0, fine=1.25, name="cuff"):
    """the ribbed cuff from start to end, metres from the shoulder along the arm. lines: [(metres along the arm, width, colour)]"""
    S = np.array(BASE["wide"]["sleeve"]).transpose(1, 0, 2)[(10 + np.arange(21)) % 20] / 1e4
    C = rows(S, [start, start + 0.015, start + 0.034, end - 0.003, end, end - 0.008], np.array(BASE["along"]) / 1e4)
    m = C[:-1].mean(0)[None]
    C = m + (C - m) * (np.array([0.84, 0.98, 1.0, 1.0, 0.95, 0.80]) * size)[None, :, None]
    shade = lambda q: 0.99 + sum(0.09 * (np.abs(along(q.P) - y_) < w / 2) for y_, w, c in lines if c == 2) + deep * ribs(q.r, pitch) * st(4.4, 3.8, q.j) - 0.24 * np.exp(-np.maximum(q.s - 0.012, 0) / 0.005) - 0.3 * st(4.2, 4.8, q.j)
    return Patch(C, col=lambda q: np.where(q.j < 3.9, striped(lines, along(q.P), col), col), shade=shade, bones=sleeve, loop=True, pair=True, near=(np.arange(21), np.arange(6)), far=(np.arange(0, 21, 4), [0, 3.3]), weld=False, fine=fine, name=name)


def peek(over, long=0.0075, size=0.90, col=3, fine=0.9, around=14, name="shirt cuff"):
    """the edge of a shirt cuff that looks out of a knitted cuff (over = the piece from cuff()): it has the same middle, so nothing comes through"""
    E = over.G[:, 4]
    m = E[:-1].mean(0)
    ring = lambda k, d: m + (E - m) * k * size + FORE * d
    G = np.stack([ring(0.97, -0.012), ring(1.0, 0.002), ring(1.0, long - 0.0010), ring(0.97, long), ring(0.90, long - 0.0008), ring(0.86, -0.006)], 1)
    shade = lambda q: 1.0 - 0.26 * np.exp(-np.maximum(q.s - 0.012, 0) / 0.0030) - 0.34 * st(3.2, 4.2, q.j)
    return Patch(G, col=col, shade=shade, bones=sleeve, loop=True, pair=True, near=(np.linspace(0, 20, around + 1), np.arange(6)), far=False, weld=False, fine=fine, name=name)


def turned(start=0.322, end=0.388, size=1.0, thick=1.0, lines=(), col=0, pitch=0.0105, deep=1.15, fine=1.25, around=16, name="cuff"):
    """a thick cuff that is turned up: its upper edge stands off the sleeve. lines as in cuff()"""
    S = np.array(BASE["wide"]["sleeve"]).transpose(1, 0, 2)[(10 + np.arange(21)) % 20] / 1e4
    C = rows(S, [start + 0.016, start + 0.002, start, start + 0.007, (start + end) / 2 + 0.004, end - 0.008, end, end - 0.004, end - 0.016], np.array(BASE["along"]) / 1e4)
    m = C[:-1].mean(0)[None]
    e = unit(C - m)
    C = m + (C - m) * size + e * (np.array([-3.0, 0.5, 4.6, 7.0, 6.2, 5.4, 2.0, -3.5, -6.5]) * mm * thick)[None, :, None]

    def shade(q):
        t = along(q.P)
        out = (q.j > 1.9) & (q.j < 6.2)
        k = 1.0 + np.where(out, deep * ribs(q.r, q.wide / round(q.wide / pitch)), 0) - 0.42 * st(2.1, 0.6, q.j) - 0.32 * st(6.0, 7.2, q.j) - 0.10 * bell(q.j - 2.3, 0.35) + 0.05 * bell(q.j - 3.2, 0.5)
        return k + sum(0.09 * (np.abs(t - y_) < w / 2) for y_, w, c in lines if c == 2)

    return Patch(C, col=lambda q: np.where((q.j > 2.2) & (q.j < 6), striped(lines, along(q.P), col), col), shade=shade, bones=sleeve, loop=True, pair=True, near=(np.linspace(0, 20, around + 1), np.arange(9)), far=(np.linspace(0, 20, 9), [3.3, 6]), weld=False, fine=fine, name=name)


def round_(a, front, side, behind):
    """a soft line round the neck through three values (a = degrees, 0 = front, 180 = behind)"""
    m, a = (front + behind) / 2, np.radians(np.asarray(a, float))
    return (m + side) / 2 + (front - behind) / 2 * np.cos(a) + (m - side) / 2 * np.cos(2 * a)


def track(P, line, n=90, start=0.0):
    """places beside a soft line in space (right half; the left half is mirrored on it): metres beside it (+ = away from the middle of the figure), metres along it"""
    c = line if len(line) == n else curve(line)(np.linspace(0, 1, n))
    P = P * np.where(P[..., :1] < 0, [-1, 1, 1], [1, 1, 1])
    best, side, at, s = np.full(P.shape[:-1], 9.0), np.ones(P.shape[:-1]), np.zeros(P.shape[:-1]), start
    for a, b in zip(c[:-1], c[1:]):
        d = b - a
        long = math.sqrt(d @ d)
        t = np.clip((P - a) @ d / (long * long), 0, 1)
        e = P - a - t[..., None] * d
        r = np.linalg.norm(e, axis=-1)
        k = r < best
        best, side, at, s = np.where(k, r, best), np.where(k, np.where(e[..., 0] >= 0, 1.0, -1.0), side), np.where(k, s + t * long, at), s + long
    return best * side, at


def along_cloth(skin, line, n=90):
    """a rough line in space as a soft line that lies on the cloth everywhere (for track(): beside it nothing is stretched)"""
    c = curve(line)(np.linspace(0, 1, n))
    for _ in range(3):
        c = skin.on(c)[0]
        c[1:-1] = c[1:-1] * 0.5 + (c[:-2] + c[2:]) * 0.25
    return c


def neck_roll(foot=(1.094, 1.130, 1.144), high=0.046, r=(0.0690, 0.0675, 0.0605, 0.0550), thick=0.0085, lines=(), col=0, pitch=0.0105, deep=1.0, fine=1.35, around=28, middle=0.0284, deepen=1.0, name="neck", rows_=None):
    """a ribbed neck that stands round and soft: foot = its lower edge in front, at the side, behind; high = metres above it; r = metres from the middle of the neck at the foot, at a third, at two thirds, on top; thick: of its upper edge. lines: [(part of its height 0 .. 1, width in metres, colour)]"""
    n = 33
    a = np.linspace(0, 360, n)
    b = np.minimum(a, 360 - a)
    y0 = round_(b, *foot)
    H = rows_ or [(r[0], -0.004), (r[0], 0.0), (r[1], 0.36), (r[2], 0.78), (r[3] + 0.0005, 0.97), (r[3] - thick * 0.45, 1.0), (r[3] - thick, 0.90), (r[3] - thick + 0.0005, -0.009)]
    R = np.array([x for x, _ in H])[None]
    Y = y0[:, None] + np.array([(v if v < 0 else v * high) for _, v in H])[None]
    x = np.radians(a)[:, None]
    G = np.stack([-R * np.sin(x), Y, middle - R * np.cos(x) * deepen], -1)
    v_ = np.array([v if v > 0 else 0 for _, v in H])
    top_ = int(np.argmax(v_))
    more = {"h": np.broadcast_to(v_, G.shape[:2]).copy()}

    def shade(q):
        out = q.j < top_ - 0.2
        k = 1.0 + deep * ribs(q.r, q.wide / round(q.wide / pitch)) * st(top_ + 0.2, top_ - 0.8, q.j) * st(0.0, 0.05, q.h)
        k = k - np.where(out, 0.30 * np.exp(-q.h * high / 0.0035), 0) + 0.05 * bell(q.h - 0.55, 0.22) * out - 0.40 * st(top_ + 0.35, top_ + 1.5, q.j)
        return k + sum(0.09 * (np.abs(q.h - y_) * high < w / 2) for y_, w, c in lines if c == 2)

    def color(q):
        m = np.full(q.x.shape, col)
        for y_, w, k in lines:
            m = np.where((q.j < top_) & (np.abs(q.h - y_) * high < w / 2), k, m)
        return m

    s = Patch(G, col=color, shade=shade, bones=lambda q: {"chest": np.ones(q.x.shape)}, loop=True, more=more, near=(np.linspace(0, n - 1, around + 1), np.arange(len(H))), far=(np.linspace(0, n - 1, 9), [1, 3, top_]), weld=False, fine=fine, name=name)
    s.foot = G[:, 1]
    return s


def beside(q, roll, deep=0.22, wide=0.007):
    """the shade that a neck_roll() throws on the cloth round it"""
    return np.where(q.y > 1.02, -deep * np.exp(-near_line(q.P, roll.foot) / wide), 0)


# ---- cables ----
def cable(x, s, half, long, strands=2, turn=1, edge=0.30, lines=0.05):
    """a cable as a painted relief. x: metres from its middle, s: metres along it, half: half of its width, long: metres until the pattern comes again; strands: 2 = rope, 3 = plait; turn = -1: mirrored. -> what it adds to the shade, metres outside of it"""
    A, w = (half * 0.46, half * 0.56) if strands == 2 else (half * 0.60, half * 0.42)
    f = TAU * s / long
    H, D, Z = [], [], []
    for k in range(strands):
        g = f + TAU * k / strands
        c, z = (A * np.cos(g), np.sin(g)) if strands == 2 else (A * np.sin(g), -np.sin(2 * g))
        d = (x * turn - c) / w
        H.append(np.where(np.abs(d) < 1, np.sqrt(np.clip(1 - d * d, 0, 1)) * 0.9 + z, -9))
        D.append(d)
        Z.append(z)
    H, D, Z = np.stack(H), np.stack(D), np.stack(Z)
    i = H.argmax(0)[None]
    take = lambda a: np.take_along_axis(a, i, 0)[0]
    h, d, z = take(H), take(D), take(Z)
    on = h > -5
    # the strand above throws its shade on the one below
    above = np.where(Z > z[None] + 0.25, np.maximum(np.abs(D) - 1, 0) * w, 9).min(0)
    k = 0.055 - edge * st(0.62, 1.0, np.abs(d)) - 0.07 * d * turn - 0.20 * st(0.25, -0.75, z) - 0.20 * np.exp(-above / 0.0022)
    k = k - lines * (bell(np.abs(d) - 0.33, 0.07))
    far = np.where(on, -w * (1 - np.abs(d)), (np.abs(D) - 1).min(0) * w)
    return np.where(on, k, -0.17 * np.exp(-np.maximum(far, 0) / 0.0035)), far


def raised(top, y0, y1, half, high, shade, x=0.0, near=(6, 18), fine=1.5, hem_=0.69, col=0, name="cable"):
    """a strip that runs up the middle of the front with a real height (metres) in its middle"""

    def f(u, v):
        u, v = np.asarray(u, float), np.asarray(v, float)
        p, n = top.place(x + (2 * u - 1) * half, y0 + (y1 - y0) * v)
        end = st(-0.004, 0.030, v)  # below it goes into the cloth
        return p + n * (high * end * (1 - np.abs(2 * u - 1) ** 2.4) - 0.0009 - 0.0030 * (1 - end))[..., None]

    return Sheet(f, near, None, col, shade, out=-1, name=name, fine=fine, steps=np.concatenate([[0, 0.022], np.linspace(0.06, 1, near[1] - 1)]), bones=lambda q: trunk(q, hem_, arms=top.low))


def tag(skin, at, wide, high, col, shade=None, thick=0.0016, bones=None, name="tag", fine=1.6, near=(2, 2)):
    """a small woven label on the cloth: at = its middle (x, y, about z)"""
    at = np.asarray(at, float)

    def f(u, v):
        u, v = np.asarray(u, float), np.asarray(v, float)
        P, N = skin.on(np.stack([at[0] + (u - 0.5) * wide, at[1] + (v - 0.5) * high, np.full(u.shape, at[2])], -1))
        return P + N * thick

    def light(q):
        d = np.minimum(np.minimum(q.u, 1 - q.u) * wide, np.minimum(q.v, 1 - q.v) * high)
        return 1.03 - 0.22 * bell(d, 0.0010) - 0.10 * bell(d - 0.0026, 0.0006)

    return Sheet(f, near, None, col, shade or light, out=-1 if at[2] < 0 else 1, name=name, fine=fine, bones=bones)


def star_far(x, y, r, tilt=0.0, inner=0.5):
    """the outline of a star of ten triangles for far_sign()"""
    a = np.radians(tilt + 36 * np.arange(11))
    k = r * np.where(np.arange(11) % 2, inner, 1.08)
    ring = np.stack([k * np.sin(a), k * np.cos(a)], 1)
    return [x, y] + ring, [x, y] + ring * 0.08


def far_sign(skin, outline, col, bones, z=-0.14, thick=0.003, name="sign from afar"):
    """a sign that is painted near by, as a few triangles for the simple shape: outline = two rows of places (x, y), one on each side of it"""
    A, B = np.asarray(outline[0], float), np.asarray(outline[1], float)
    G = np.stack([np.stack([k[:, 0], k[:, 1], np.full(len(k), z)], 1) for k in (A, B)], 1)
    P, N = skin.on(G)
    s = Patch(P + N * thick, col=col, shade=1.0, bones=bones, far=(np.arange(len(A)), np.arange(2)), weld=False, name=name, out=1)
    n = np.cross(P[1, 0] - P[0, 0], P[0, 1] - P[0, 0]) + np.cross(P[-1, 0] - P[-2, 0], P[-2, 1] - P[-2, 0])
    s.out = 1 if (n * N.reshape(-1, 3).mean(0)).sum() > 0 else -1
    return only_far(s, 0.3)


def heart(x, y, r):
    """> 0 inside of a heart of this half size"""
    x, y = x / r * 1.12, y / r * 1.12 + 0.12
    return -((x * x + y * y - 1) ** 3 - x * x * y**3)


# ---- the shirt under it ----
FOLD = ([0, 30, 60, 90, 130, 180], [1.1345, 1.150, 1.166, 1.175, 1.183, 1.186])
LEAF = ([40, 65, 90, 130, 180], [70, 66.5, 63, 60, 59], [1.112, 1.1375, 1.1500, 1.1590, 1.1620])  # its edge is seen in the opening
TUCKED = ([32, 40, 50, 65, 90, 130, 180], [91, 83.5, 75, 66.5, 62.5, 59.5, 58.5], [1.0985, 1.1090, 1.1210, 1.1322, 1.1462, 1.1575, 1.1610])  # its edge lies below the border of a V


def shirt_collar(skin, tip=(0.041, 1.079), gap=0.0001, r=0.0520, col=3, lift=3.2 * mm, name="collar", fine=1.2, fold=FOLD, leaf=LEAF):
    """the small collar of a shirt: it stands round the neck and folds over, with a point on each side in front. tip: place of the point; gap: half of the room between its two sides at the top button"""
    a = np.array([0, 9, 20, 33, 48, 64, 82, 104, 128, 154, 180.0])
    n = len(a)
    up = np.interp(a, *fold)
    R = r + 0.0010 * np.sin(np.radians(a))
    x = np.sin(np.radians(a)) * R
    x[0] = gap
    F = np.stack([x, up, 0.0284 - np.cos(np.radians(a)) * R], 1)
    # the lower edge: from the point round the shoulder to the back
    p, m = skin.on(np.array([[tip[0], tip[1], -0.09]]))
    p = p[0] + m[0] * lift
    la = np.radians(np.linspace(leaf[0][0], 180, 9))
    lr, ly = np.interp(np.degrees(la), leaf[0], leaf[1]) * mm, np.interp(np.degrees(la), leaf[0], leaf[2])
    E = np.concatenate([[p], np.stack([np.sin(la) * lr, ly, 0.0284 - np.cos(la) * lr], 1)])
    E = curve(E)(np.concatenate([[0, 0.11, 0.21, 0.31, 0.41, 0.51], np.linspace(0.61, 1, n - 6)]))
    E[-1, 0] = 0
    F[-1, 0] = 0
    mid = np.array([0, 0, 0.0284])
    out = unit((F - mid) * [1, 0, 1])
    inner = lambda d, y: F - out * d + [0, y, 0]
    row = [inner(0.0060, -0.024), inner(0.0040, -0.003), inner(0.0012, 0.0012), F + out * 0.0014]
    for v, b in ((0.30, 1.0), (0.66, 0.85), (1.0, 0.0)):
        P = F * (1 - v) + E * v + (out * 0.6 + [0, 0.8, 0]) * (0.0062 * b)
        S, N = skin.on(P)
        d = ((P - S) * N).sum(1)[:, None]
        P = np.where(P[:, 1:2] < 1.150, P + N * np.maximum(0, 0.0026 - d), P)
        row.append(P)
    P = row[-1]
    S, N = skin.on(P)
    row.append(P * 0.94 + F * 0.06 - N * 0.0016)
    G = np.stack(row, 1)
    G[-1, :, 0] = 0
    G, i = mirrored(G, end=True)

    def shade(q):
        # the edge of the leaf, a sewn line beside it, the shade in the fold
        d = np.minimum((6.0 - q.j) * 0.0165, 9)
        front = q.i * 0.012
        k = 1.0 - 0.30 * st(1.6, 0.6, q.j) - 0.10 * bell(q.j - 3.1, 0.5) - 0.42 * st(6.05, 6.9, q.j)
        e = np.minimum(np.maximum(d, 0), front)
        return k - np.where((q.j > 3) & (q.j < 6.1), 0.10 * bell(e - 0.0032, 0.0008) + 0.16 * bell(e, 0.0011), 0) + 0.03 * bell(q.j - 4.4, 0.6) * (q.j > 3)

    return Patch(G, col=col, shade=shade, bones=lambda q: {"chest": np.ones(q.x.shape)}, pair=True, near=(i, np.arange(8)), far=([0, 3, 6, 10], [3, 6]), weld=False, fine=fine, name=name, out=0)


def shirt(q, d, buttons=(1.068, 1.026), soft=0.0075):
    """the painting of the white shirt in the V: d = inside(q, line); buttons: heights"""
    k = 1.0 - 0.24 * np.exp(-np.maximum(d - 0.006, 0) / soft)
    k = k - 0.10 * bell(np.abs(q.x) - 0.0095, 0.0011) - 0.16 * np.exp(-np.maximum(1.112 - q.y, 0) / 0.020) * (q.y > 1.02)
    for y in buttons:
        e = np.hypot(q.x, q.y - y)
        k = k - 0.20 * bell(e - 0.0047, 0.0012) - 0.10 * bell(e - 0.0062, 0.0020) * (q.y < y) + 0.04 * bell(e, 0.003)
    return k


# ---- what is sewn on ----
def disc(p, m, r=0.0112, thick=0.0048, col=2, n=11, shade=None, bones=None, far=True, name="button"):
    """a wooden button at the place p with the outside m: a raised rim, a hollow with four holes"""
    p, m = np.asarray(p, float), unit(m)
    if bones:  # it is hard: all of it goes with the cloth under its middle
        at = Q.__new__(Q)
        at.P = p[None]
        at.x, at.y, at.z = p[:1], p[1:2], p[2:3]
        hard = bones(at)
        bones = lambda q: {b: np.full(q.x.shape, float(w[0])) for b, w in hard.items()}
    up = unit(np.array([0, 1.0, 0]) - m * m[1])
    side = np.cross(up, m)
    H = ([0, 0.30, 0.62, 1], [1.0, 1.0, 0.78, 0], [-0.4, 0.62, 1.0, 0.86])

    def f(u, v):
        a, v = np.asarray(u, float) * TAU, np.asarray(v, float)
        return p + (np.cos(a)[..., None] * side + np.sin(a)[..., None] * up) * (np.interp(v, H[0], H[1]) * r)[..., None] + m * (np.interp(v, H[0], H[2]) * thick)[..., None]

    def light(q):
        x, y = (q.P - p) @ side / r, (q.P - p) @ up / r
        d = np.hypot(x, y)
        k = 1.02 - 0.26 * st(0.78, 1.0, d) + 0.09 * bell(d - 0.74, 0.10) * (0.6 + 0.6 * np.clip(y - 0.5 * x, -1, 1)) - 0.13 * bell(d - 0.52, 0.09)
        return k - 0.40 * bell(np.hypot(np.abs(x) - 0.17, np.abs(y) - 0.17), 0.085)

    s = Sheet(f, (n, 3), (4, 1) if far else None, col, shade or light, out=0, name=name, steps=H[0], farf=lambda u, v: f(np.asarray(u, float) + 0.125, 0.35 + 0.65 * np.asarray(v, float)), fine=1.7, bones=bones)
    s.out = 1 if (s.normal(np.array([0.1]), np.array([0.8]), raw=True)[0] @ m) * s.out > 0 else -1
    return s


def pouch(top, x, y, wide, high, rib=0.017, round_=0.012, thick=0.0034, col=0, hem_=0.69, name="pocket", fine=1.15):
    """a knitted pocket that is sewn on: x = its middle, y = its lower edge; its opening above is a ribbed border. -> the piece, rule(q) = metres outside of it for the shade on the cloth"""
    half = lambda v: wide / 2 - round_ * (1 - np.sqrt(np.clip(1 - (1 - np.clip(v * high / round_, 0, 1)) ** 2, 0, 1))) - 0.0016 * np.clip((v - 0.5) * 2, 0, 1)

    def f(u, v):
        u, v = np.asarray(u, float), np.asarray(v, float)
        p, n = top.place(x + (2 * u - 1) * half(v), y + high * v)
        e = np.clip((1 - np.abs(2 * u - 1)) / 0.14, 0, 1) ** 0.5
        h = 0.0008 + (thick - 0.0008) * e * st(-0.03, 0.10, v) * (1 - 0.5 * st(0.985, 1.0, v)) + 0.0012 * e * st(0.6, 0.98, v)
        return p + n * h[..., None]

    def outside(q):
        v = (q.y - y) / high
        return np.maximum(np.abs(q.x - x) - half(np.clip(v, 0, 1)), np.maximum(y - q.y, q.y - y - high))

    def light(q):
        d = np.minimum((half(q.v) - np.abs(q.x - x)), q.v * high)
        top_ = (1 - q.v) * high
        k = 1.03 - 0.28 * bell(d, 0.0014) - 0.06 * np.exp(-np.maximum(d, 0) / 0.004)
        k = np.where(top_ > rib, k + seam(d - 0.0046, 0.09, 0.0008, 0.0, 0.003), k + 0.9 * ribs(q.x - x + 0.0046, 0.0092) * st(0, 0.003, top_))
        k = k - 0.17 * bell(top_ - rib - 0.0008, 0.0011) - 0.10 * np.where(top_ > rib, np.exp(-np.maximum(top_ - rib, 0) / 0.004), 0) - 0.12 * bell(top_, 0.0012)
        return k + 0.035 * bell(q.x - x, wide * 0.3) * bell(q.v - 0.45, 0.3)

    s = Sheet(f, (5, 4), None, col, light, out=-1, name=name, steps=[0, 0.05, 0.17, 1 - rib / high, 1], fine=fine, bones=lambda q: trunk(q, hem_))
    s.pair = True
    return s, outside


# ---- signs ----
def star(x, y, r, inner=0.56, points=5):
    """metres outside of a star (< 0 inside), one point up; r: its half size, inner: how deep the corners between the points lie"""
    a, s, d = np.arctan2(x, y), math.pi / points, np.hypot(x, y)
    a = np.abs(np.mod(a + s, 2 * s) - s)
    px, py = d * np.cos(a), d * np.sin(a)
    A, B = np.array([r, 0.0]), np.array([r * inner * math.cos(s), r * inner * math.sin(s)])
    e = B - A
    t = np.clip(((px - A[0]) * e[0] + (py - A[1]) * e[1]) / (e @ e), 0, 1)
    k = np.hypot(px - A[0] - t * e[0], py - A[1] - t * e[1])
    return np.where(e[0] * (py - A[1]) - e[1] * (px - A[0]) > 0, -1, 1) * k


def crescent(x, y, r, cut=0.80, off=0.42, tilt=0.0):
    """metres outside of a moon: a disc of the radius r without a second one (cut * r, moved by off * r towards tilt degrees: 0 = +x, 90 = up)"""
    c, s = math.cos(math.radians(tilt)), math.sin(math.radians(tilt))
    return np.maximum(np.hypot(x, y) - r, cut * r - np.hypot(x - c * off * r, y - s * off * r))


def rounded(shape, half, r):
    """the sign shape(x, y) with soft points: no point is thinner than 2 r. half: metres from its middle to the edge of the drawing. -> rule(x, y, turn=0, size=1) = metres outside of it"""
    n = 220
    step = half / n
    g = np.arange(-n, n + 1) * step
    m = (shape(*np.meshgrid(g, g)) < 0).astype(np.uint8)
    k = max(1, round(r / step))
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, (np.hypot(*np.meshgrid(np.arange(-k, k + 1), np.arange(-k, k + 1))) <= k + 0.3).astype(np.uint8))
    d = (cv2.distanceTransform(1 - m, cv2.DIST_L2, 5) - cv2.distanceTransform(m, cv2.DIST_L2, 5)) * step

    def rule(x, y, turn=0.0, size=1.0):
        c, s = math.cos(math.radians(turn)) / size, math.sin(math.radians(turn)) / size
        a, b = x * c + y * s, y * c - x * s
        far = np.maximum(np.maximum(np.abs(a), np.abs(b)) - half * 0.98, 0)
        look = cv2.remap(d.astype(np.float32), (np.clip(a, -half, half) / step + n).astype(np.float32), (np.clip(b, -half, half) / step + n).astype(np.float32), cv2.INTER_LINEAR)
        return (look + far) * size

    return rule


def line_(x, y, a, b, wide, less=(0.0, 0.0)):
    """metres outside of a thin straight line from a to b that begins and ends so much earlier"""
    a, b = np.asarray(a, float), np.asarray(b, float)
    e = unit(b - a)
    a, b = a + e * less[0], b - e * less[1]
    t = np.clip((x - a[0]) * e[0] + (y - a[1]) * e[1], 0, np.linalg.norm(b - a))
    return np.hypot(x - a[0] - t * e[0], y - a[1] - t * e[1]) - wide / 2
