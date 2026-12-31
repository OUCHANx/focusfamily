"""Hoods that are up (cat hood, rain hood) and the space helmet.   python tools/blender/folk/hoods.py <parts folder> [hat_cathood …]
A hood hangs on five arches like the roof of a pram: FRONT is the edge round the face, it closes at the throat; CHEEK stands before the ears, MIDDLE goes over them, BACK over the back of the head, SEAM is the line behind where left and right meet. Each arch is written for the right hand side, from the neck up to the middle line (x, y, z in metres).
Below the neck a mantle lies on the shoulders like a round collar (mantle): it is made for the thickest of all tops at every place (THICK), so no shirt collar comes through, and it covers a bow. A bow or a tie in the neck is not drawn under it (index line: wraps, js/chibi.js), and the ears of the head are laid flat (ffEars in js/people/look.js).
PRESS = the plane of the face: all hair behind it goes into the egg of the head, the fringe before it stays free."""
import os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common.hat import *

FRONT = [(0.000, 1.152, -0.085), (0.040, 1.158, -0.081), (0.083, 1.180, -0.073), (0.122, 1.218, -0.066), (0.150, 1.285, -0.062), (0.157, 1.360, -0.068), (0.146, 1.428, -0.086), (0.108, 1.489, -0.108), (0.056, 1.522, -0.122), (0, 1.533, -0.126)]
CHEEK = [(0.074, 1.149, -0.060), (0.089, 1.161, -0.052), (0.116, 1.183, -0.040), (0.145, 1.230, -0.030), (0.169, 1.302, -0.022), (0.172, 1.378, -0.024), (0.157, 1.450, -0.036), (0.118, 1.510, -0.050), (0.062, 1.543, -0.060), (0, 1.553, -0.064)]
MIDDLE = [(0.119, 1.150, 0.012), (0.130, 1.163, 0.016), (0.146, 1.186, 0.020), (0.166, 1.235, 0.028), (0.181, 1.312, 0.032), (0.177, 1.395, 0.031), (0.153, 1.472, 0.026), (0.108, 1.524, 0.018), (0.056, 1.550, 0.013), (0, 1.558, 0.012)]
BACK = [(0.095, 1.145, 0.094), (0.103, 1.160, 0.103), (0.117, 1.183, 0.118), (0.134, 1.226, 0.142), (0.145, 1.298, 0.166), (0.136, 1.380, 0.174), (0.109, 1.452, 0.168), (0.074, 1.502, 0.155), (0.038, 1.524, 0.146), (0, 1.531, 0.142)]
SEAM = [(0, 1.138, 0.130), (0, 1.154, 0.143), (0, 1.178, 0.164), (0, 1.222, 0.194), (0, 1.278, 0.214), (0, 1.335, 0.226), (0, 1.388, 0.232), (0, 1.434, 0.226), (0, 1.462, 0.217), (0, 1.482, 0.206)]
TURNS = [i / 18 for i in (0, 1, 2, 3, 4, 5, 6, 7, 8, 9)]  # where the steps along an arch are
TURNS = TURNS + [1 - t for t in TURNS[-2::-1]]
ROWS = [0, 0.09, 0.20, 0.33, 0.47, 0.61, 0.75, 0.88, 1]  # and the steps from the face to the seam behind
EDGE = [0, 0.20, 0.34, 0.46, 0.62, 0.80, 1]  # the steps over the edge and into the lining
PRESS = [0.0, 5.8, -0.0944, 0.94]
# the outside of all tops together, a hood on the back pressed flat: millimetres from (0, .95, 0), a row for every 10 degrees up (from 10), a number for every 15 degrees round, from behind to the front
THICK = [
    [110, 113, 122, 136, 163, 247, 242, 142, 140, 143, 144, 140, 136],
    [115, 117, 126, 144, 181, 232, 225, 160, 153, 155, 150, 145, 146],
    [123, 127, 138, 156, 190, 228, 217, 180, 162, 161, 158, 144, 142],
    [138, 142, 154, 175, 202, 229, 218, 190, 172, 175, 160, 146, 144],
    [160, 164, 176, 194, 209, 228, 219, 198, 181, 175, 163, 153, 151],
    [180, 183, 190, 200, 209, 211, 206, 194, 183, 189, 178, 165, 162],
    [190, 192, 197, 204, 206, 206, 199, 199, 200, 196, 190, 185, 177],
]


def thick(t, el):
    """how far out the thickest top is there: t = degrees round (0 behind, 180 in front), el = degrees up. Soft between the numbers"""
    N = np.array(THICK, float)
    N = np.pad(N, ((1, 1), (4, 4)), mode="reflect")
    N[0], N[-1] = 2 * N[1] - N[2], 2 * N[-2] - N[-3]
    # round like a collar: it stands out before and behind the arms as far as they do
    most = np.stack([np.r_[r[:1], r[:-1]] for r in N]), N, np.stack([np.r_[r[1:], r[-1:]] for r in N])
    N = np.maximum(np.stack([np.convolve(r, [0.12, 0.22, 0.32, 0.22, 0.12], "same") for r in np.max(most, 0)]) * 0.6 + N * 0.4, N)
    a, b = np.clip(np.abs(t) / 15, 0, 11.999), np.clip(np.asarray(el, float) / 10 - 1, 0, 5.999)
    i, k = a.astype(int), b.astype(int)
    f, g = a - i, b - k
    f, g = f * f * (3 - 2 * f), g * g * (3 - 2 * g)
    at = lambda k, i: N[k + 1, i + 4]
    return ((at(k, i) * (1 - f) + at(k, i + 1) * f) * (1 - g) + (at(k + 1, i) * (1 - f) + at(k + 1, i + 1) * f) * g) / 1000


def mantle(near, far, col=0, shade=None, low=0.0, roll=0.006):
    """the round collar below the hood: from its neck over the shoulders, with a thick soft hem. u goes round from behind (0) over the right hand side to the front (.5), v from the neck to the hem and in again below it"""
    around = curve([p[0] for p in (SEAM, BACK, MIDDLE, CHEEK, FRONT)])
    k = np.linspace(0, 1, 60)
    p = around(k)
    turn = np.degrees(np.arctan2(p[:, 0], p[:, 2]))
    turn[-1] = 180
    # how high its hem lies: over the arms higher than before and behind
    g = np.arange(0, 181, 5.0)
    e0 = np.interp(g, [0, 15, 30, 45, 60, 75, 90, 105, 120, 140, 160, 180], [26, 26, 29, 35, 41, 43, 42, 39, 35, 32, 30, 30])
    e0 = np.convolve(np.pad(e0, 3, mode="reflect"), np.ones(7) / 7, "valid")
    around_ = lambda t: np.interp(t, g, e0)

    def f(u, v):
        u, v = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float))
        w = 1 - np.abs(2 * np.mod(u, 1) - 1)
        side = np.where(np.mod(u, 1) <= 0.5, 1.0, -1.0)
        t = 180 * w
        n = around(np.interp(t, turn, k))
        n = np.stack([n[..., 0] * st(0, 3, 180 - t), n[..., 1], n[..., 2]], -1) - [0, 0.95, 0]
        rn = np.linalg.norm(n, axis=-1)
        en = np.degrees(np.arcsin(n[..., 1] / rn))
        eh = around_(t) + low
        q = np.interp(v, [0, 0.80, 0.90, 1.0], [0, 1.0, 1.0, 0.93])
        # its steps are close at the neck, where it leaves the hood
        e = en + (eh - en) * q
        r = thick(t, e) + np.interp(v, [0, 0.4, 0.72, 0.80, 0.90, 1.0], [0.004, 0.006, 0.006 + roll * 0.5, 0.004 + roll * 0.5, 0.0, -0.001])
        c = st(0.42, 0.0, v)
        r = r * (1 - c) + rn * c + 0.0035 * bell(v - 0.09, 0.06)
        a, e = np.radians(t), np.radians(e)
        return np.stack([side * r * np.cos(e) * np.sin(a), 0.95 + r * np.sin(e), r * np.cos(e) * np.cos(a)], -1)

    def paint(q):
        w = 1 - np.abs(2 * q.u - 1)
        k = 1.0 - 0.20 * st(0.13, 0.0, q.v)
        # soft folds that begin at the neck and open
        for c, l in ((0.16, 0.9), (0.30, 1.0), (0.44, 0.9), (0.60, 1.0), (0.76, 0.8)):
            k = k - 0.13 * l * bell(w - c, 0.012 + 0.030 * q.v) * st(0.72, 0.30, q.v)
        k = k - 0.13 * bell(q.v - 0.70, 0.010) - 0.12 * st(0.84, 0.92, q.v)
        return k * (shade(q) if shade else 1)

    def rest(q):
        # over the shoulders it goes a little with the arms
        a = 0.42 * st(0.095, 0.160, np.abs(q.x)) * st(0.2, 0.7, q.v)
        h = grip(q)["head"]
        return {"head": h * (1 - a), "chest": (1 - h) * (1 - a), "armR": a * (q.x > 0), "armL": a * (q.x <= 0)}

    return Sheet(f, (near, 4), (far, 1), half=True, col=col, shade=paint, bones=rest, steps=[0, 0.16, 0.42, 0.78, 0.92], cut=(0, 0.85), name="mantle", fine=0.8)


def arches(*half):
    """the surface over these arches: u goes along an arch (0 = collar at the right, .5 = middle line, 1 = collar at the left), v from the first arch to the last"""
    K = np.array([list(a) + [(-x, y, z) for x, y, z in a[-2::-1]] for a in half], float)
    # beyond the seam the other side begins; before the first arch it goes on straight
    K = np.concatenate([[2 * K[0] - K[1]], K, [K[-2] * [-1, 1, 1]]])
    K = np.concatenate([2 * K[:, :1] - K[:, 1:2], K, 2 * K[:, -1:] - K[:, -2:-1]], 1)
    J, I = K.shape[0] - 3, K.shape[1] - 3

    def taps(t, n):
        t = np.clip(t, -0.05, 1.05) * n
        i = np.clip(np.floor(t).astype(int), 0, n - 1)
        x = t - i
        return i, [0.5 * (-x + 2 * x**2 - x**3), 0.5 * (2 - 5 * x**2 + 3 * x**3), 0.5 * (x + 4 * x**2 - 3 * x**3), 0.5 * (-(x**2) + x**3)]

    def f(u, v):
        i, a = taps(np.asarray(u, float), I)
        j, b = taps(np.asarray(v, float), J)
        return sum((a[p] * b[q])[..., None] * K[j + q, i + p] for p in range(4) for q in range(4))

    return f


def grip(q):
    """bones: the lower edge stays with the collar, all above goes with the head"""
    h = st(1.132, 1.215, q.y)
    return {"head": h, "chest": 1 - h}


def hem(shell, broad=0.012, thick=0.0042, deep=0.70):
    """the edge round the face: a soft roll over the edge, then the lining, as far in as one can look from the front (v of the hood = deep). v < .4 is outside"""
    s = Sheet(shell, (1, 1))

    def f(u, v):
        u, v = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float))
        o = np.zeros_like(u)
        e, t, n = shell(u, o), unit(shell(u, o + 0.05) - shell(u, o)), s.normal(u, o)
        a = np.interp(v, [0, 0.20, 0.34, 0.46, 1], [broad, 0.003, -0.0045, 0.001, 0.03])
        b = np.interp(v, [0, 0.20, 0.34, 0.46, 1], [thick * 0.6, thick, 0.0, -thick, -thick * 2])
        roll = e + t * a[..., None] + n * b[..., None]
        d = deep * np.clip((v - 0.46) / 0.54, 0, 1)
        lining = shell(u, d) - s.normal(u, d) * (0.0060 + 0.004 * st(0, 0.2, d))[..., None]
        k = st(0.46, 0.60, v)[..., None]
        return roll * (1 - k) + lining * k

    return f


def point(n, q):
    """normals where the arches meet behind: there the surface has no direction of its own"""
    w = (st(0.90, 1, q.v) * st(0.09, 0.0, np.abs(q.u - 0.5)))[..., None]
    return n * (1 - w) + np.array([0, 0.62, 0.78]) * w


def even(f):
    """the same surface, its even steps along u laid where TURNS says"""
    return lambda u, v: f(np.interp(np.asarray(u, float), np.linspace(0, 1, len(TURNS)), TURNS), v)


def snap(col, r=0.0105):
    """the button that holds the collar at the throat"""
    lay = lambda x, y, z: np.array([0, 1.1355, -0.0935]) + np.stack([np.asarray(x, float), np.asarray(y, float), -np.asarray(z, float) - 0.35 * np.asarray(y, float)], -1)
    k = np.linspace(0, TAU, 10, endpoint=False)
    return Sheet(button(np.stack([r * np.cos(k), r * np.sin(k)], 1), 0.0065, lay, 0.4), (10, 3), None, col=col, steps=[0, 0.3, 0.5, 1], shade=lambda q: 1.03 - 0.16 * st(0.35, 0.1, q.v), bones=grip, name="snap", fine=1.5)


def folds(q, high, seam=0.15):
    """the shade that both hoods have: drawn together at the neck, soft folds above it, a seam behind, soft light above"""
    s, y = q.s, q.y
    k = 0.97 + 0.05 * st(1.30, 1.50, y) - 0.17 * st(1.172, 1.146, y)
    for c, l, w, g in ((0.050, 0.9, 0.0055, 1.270), (0.105, 1.0, 0.0070, 1.235), (0.160, 0.8, 0.0055, 1.265), (0.215, 0.9, 0.0065, 1.225)):
        k = k - 0.15 * l * bell(s - c - 0.45 * (y - 1.14), w + 0.10 * np.maximum(y - 1.14, 0)) * st(g, 1.16, y)
    return k - (seam * bell(high - s, 0.0016) + seam * 0.33 * bell(high - s, 0.010)) * st(1.13, 1.16, y)


def paw(x, y, r=0.034):
    """a paw print round (0, 0): a soft pad and four toes; r = half its width. > 0 inside, about in metres"""
    egg = lambda cx, cy, a, b, lean: 1 - np.hypot(((x - cx) * math.cos(lean) + (y - cy) * math.sin(lean)) / a, ((y - cy) * math.cos(lean) - (x - cx) * math.sin(lean)) / b)
    pad = np.maximum(egg(0, -0.26 * r, 0.50 * r, 0.44 * r, 0), np.maximum(egg(-0.30 * r, -0.44 * r, 0.32 * r, 0.27 * r, -0.35), egg(0.30 * r, -0.44 * r, 0.32 * r, 0.27 * r, 0.35)))
    toes = [egg(sx * cx * r, cy * r, 0.21 * r, 0.29 * r, -sx * lean) for sx in (-1, 1) for cx, cy, lean in ((0.29, 0.62, 0.10), (0.80, 0.20, 0.40))]
    return np.max([pad * 0.5, *[t * 0.25 for t in toes]], axis=0) * r


def hat_cathood(folder):
    """The hood of a hooded jacket, up, over a round collar, with two soft cat ears; its edge and its lining are cream, in the ears it is pink, and behind on the head sits one large pink paw print with a cream edge."""
    shell = even(arches(FRONT, CHEEK, MIDDLE, BACK, SEAM))
    S = Sheet(shell, (1, 1))
    edge = hem(shell)

    def shade(q):
        k = folds(q, S.high)
        # the seam over the middle of the head, the stitches beside the edge
        k = k - (0.14 * bell(q.r, 0.0015) + 0.05 * bell(q.r, 0.009)) * st(0.0, 0.03, q.s) - 0.10 * np.exp(-np.maximum(q.s - 0.014, 0) / 0.005)
        o = print_(q)
        return np.where(o > -0.0065, 1.02 - 0.10 * bell(o, 0.0012), k)

    # the paw behind, a little above the middle of the head
    print_ = lambda q: np.where(q.z > 0.10, paw(q.x, q.y - 1.335, 0.052), -1.0)

    def hem_shade(q):
        k = 1.02 - 0.14 * st(0.10, 0.0, q.v)
        return np.where(q.v < 0.36, k, 0.95 - 0.30 * st(0.42, 0.72, q.v))

    def ear(side):
        at, up = np.array([side * 0.0820, 1.4970, 0.006]), unit([side * 0.42, 1, 0.02])
        look = np.array([side * 0.86, 0, -1])  # they turn to the side: the pink is seen from there too
        front = unit(look - up * (look @ up))
        x = np.cross(up, front) * side

        def f(u, v):
            a, v = np.asarray(u, float) * TAU, np.asarray(v, float)
            # it begins a little inside the cloth: lower at the outer side, where the hood falls away
            b = 0.34 - 0.10 * np.maximum(np.sin(a), 0) - 0.13 * np.maximum(-np.sin(a), 0)
            v = b + (1 - b) * v
            w = 0.0540 * (1 - v**2.0) ** 0.76
            d = 0.0200 * (1 - v**2.2)
            c = np.cos(a)
            # the front is hollow, the back round
            d = d * np.where(c > 0, c * (1 - 1.05 * np.maximum(1 - (np.sin(a) / 0.80) ** 2, 0)), 1.35 * c)
            return at + up * (0.108 * v)[..., None] + x * (w * np.sin(a))[..., None] + front * d[..., None]

        def col(q):
            a = q.u * TAU
            return np.where((np.cos(a) > 0) & (np.abs(np.sin(a)) < 0.72) & (q.v < 0.84 - 0.34 * np.abs(np.sin(a))), 1, 0)

        def paint(q):
            a = q.u * TAU
            inner = col(q) == 1
            k = 0.94 + 0.09 * q.v - 0.16 * st(0.20, 0.04, q.v)
            return np.where(inner, 1.0 - 0.20 * st(0.40, 0.08, q.v) - 0.12 * st(0.54, 0.72, np.abs(np.sin(a))), k)

        return Sheet(f, (11, 4), (4, 1), col=col, shade=paint, steps=[0, 0.34, 0.66, 0.88, 1], name="ear")

    sheets = [
        Sheet(shell, (len(TURNS) - 1, 8), (9, 3), half=True, steps=ROWS, col=lambda q: np.where(print_(q) > 0, 1, np.where(print_(q) > -0.0050, 2, 0)), shade=shade, bones=grip, bend=point, name="hood"),
        Sheet(edge, (len(TURNS) - 1, len(EDGE) - 1), (9, 1), half=True, col=2, shade=hem_shade, bones=grip, out=-S.out, steps=EDGE, cut=(0, 0.46), name="edge"),
        mantle(22, 10),
        snap(1),
        ear(1),
        ear(-1),
    ]
    save(folder, "hat_cathood", sheets, ["own", "acc", "acc2"], hat=PRESS, wraps=1)


def hat_rainhood(folder):
    """The hood of a raincoat, up, over a round collar: a soft blue peak with a white edge that keeps the rain off the face, a few large drops at the sides, the hard light of wet cloth along the top, and behind one broad light band from the top of the head down to the hem."""
    shell = even(arches(FRONT, CHEEK, MIDDLE, BACK, SEAM))
    S = Sheet(shell, (1, 1))
    edge = hem(shell)

    # places of the drops: u, v on the hood, how large
    DROPS = []
    for u0, v0, r in ((0.635, 0.36, 0.0170), (0.690, 0.50, 0.0130), (0.365, 0.50, 0.0170), (0.305, 0.36, 0.0125)):
        lay = on(shell, u0, v0, up=(0, 1, 0.1))
        p = lay(0.0, 0.0, 0.0)
        DROPS.append((p, lay(1.0, 0.0, 0.0) - p, lay(0.0, 1.0, 0.0) - p, r))

    def drop(q):
        """how far inside a drop (> 0), about in metres"""
        k = np.full(q.u.shape, -1.0)
        for p0, ex, ey, r in DROPS:
            d = q.P - p0
            dx, dy = d @ ex, d @ ey
            w = np.where(dy < 0, np.sqrt(np.maximum(r * r - dy * dy, 0)), r * np.clip(1 - dy / (1.9 * r), 0, 1) ** 0.85)
            k = np.maximum(k, np.where((dy > -r) & (dy < 1.9 * r) & (np.linalg.norm(d, axis=-1) < 0.05), w - np.abs(dx), -1.0))
        return k

    # the band behind, down to the hem of the collar
    BAND = 0.017
    tape = lambda q: (np.abs(q.x) < BAND) & (q.z > 0.02)
    beside = lambda q: 0.13 * bell(np.abs(q.x) - BAND - 0.001, 0.0022) * (q.z > 0.02)

    def wet(q):
        """wet cloth: a hard long light beside the top at both sides, a short one under it"""
        line = lambda u0, v0, half, broad: np.abs(np.minimum(q.u, 1 - q.u) - u0 + 0.05 * (q.v - 0.36)) < broad * np.sqrt(np.clip(1 - ((q.v - v0) / half) ** 4, 0, 1))
        return line(0.424, 0.36, 0.15, 0.0062) | line(0.404, 0.30, 0.06, 0.0040)


    def shade(q):
        k = folds(q, S.high, seam=0.0)
        k = np.where(tape(q), 1.0 - 0.10 * st(1.17, 1.146, q.y), k - beside(q)) - 0.10 * np.exp(-np.maximum(q.s - 0.013, 0) / 0.005)
        k = np.where(wet(q), 1.16, k)
        o = drop(q)
        return np.where(o > 0, 1.0 + 0.12 * bell(o - 0.007, 0.0025), k)

    def peak(u, v):
        U = 0.330 + 0.340 * np.clip(u, 0, 1)
        o = np.zeros_like(U)
        c = np.maximum(np.sin(np.clip(u, 0, 1) * math.pi), 0) ** 0.55
        e = edge(U, o + 0.24)
        way = np.interp(v, [0, 0.46, 0.5, 0.54, 1], [0, 0.98, 1, 0.98, 0])
        l = 0.047 * c * way
        p = e + np.stack([e[..., 0] * 1.3 * l, -0.46 * l - 4.0 * l * l - 1.6 * e[..., 0] ** 2 * way * c, -0.92 * l], -1)
        p[..., 1] += np.interp(v, [0, 0.46, 0.5, 0.54, 1], [1, 1, 0, -1, -1]) * 0.0017
        return p

    way_ = lambda q: np.interp(q.v, [0, 0.5, 1], [0, 1, 0])

    def peak_shade(q):
        k = 1.02 - 0.16 * st(0.20, 0.0, way_(q)) + 0.10 * bell(way_(q) - 0.50, 0.09) * bell(q.u - 0.42, 0.16)
        return np.where(q.v < 0.52, k, 0.86)

    sheets = [
        Sheet(shell, (len(TURNS) - 1, 8), (10, 3), steps=ROWS, shade=shade, bones=grip, bend=point, col=lambda q: np.where(drop(q) > 0, 2, np.where(tape(q) | wet(q), 1, 0)), name="hood"),
        Sheet(edge, (len(TURNS) - 1, len(EDGE) - 1), (9, 1), half=True, col=lambda q: np.where(q.v < 0.36, 0, 1), shade=lambda q: np.where(q.v < 0.36, 1.02 - 0.14 * st(0.10, 0.0, q.v), 0.95 - 0.30 * st(0.42, 0.72, q.v)), bones=grip, out=-S.out, steps=EDGE, cut=(0, 0.46), name="border"),
        snap(1),
        mantle(22, 10, col=lambda q: np.where(tape(q), 1, 0), shade=lambda q: np.where(tape(q), 1.0, 1 - beside(q))),
        Sheet(peak, (14, 4), (6, 1), col=lambda q: np.where((way_(q) > 0.84) & (q.v < 0.54), 1, 2), shade=peak_shade, steps=[0, 0.30, 0.47, 0.53, 1], cut=(0, 0.5), name="peak"),
    ]
    save(folder, "hat_rainhood", sheets, ["own", "acc", "acc2"], hat=PRESS, wraps=1)


BALL, SIZE = np.array([0, 1.337, 0.020]), np.array([0.206, 0.226, 0.218])  # the helmet: its middle, half its width, height, depth


def globe(u, deg, more=1.0):
    """a place on the ball of the helmet: u round the way to the front (0 and 1 = below, .5 = above, more than .5 = left hand), deg = 0 in front of the nose, 180 behind"""
    a, p = np.asarray(u, float) * TAU, np.radians(deg)
    more = np.asarray(more, float)[..., None]
    front, up = unit([0, 0.10, -1]), unit([0, 1, 0.10])
    d = front * np.cos(p)[..., None] - up * (np.sin(p) * np.cos(a))[..., None] + np.array([1.0, 0, 0]) * (np.sin(p) * np.sin(a))[..., None]
    return BALL + SIZE * more * d


def window(u):
    """where the edge of the window is, in degrees from the nose: a little wider than high"""
    a = np.asarray(u, float) * TAU
    return 52 + 7 * np.sin(a) ** 2


def hat_helmet(folder):
    """A round space helmet: white shell with a stripe over the middle, a frame round the window, round caps at the ears, a short antenna, a ring at the neck. The glass is a part of its own. All hair goes into the ball."""
    shell = lambda u, v: globe(u, window(u) + (180 - window(u)) * np.asarray(v, float))
    S = Sheet(shell, (1, 1))

    RINGS = 9

    def stripe(u, v, up=0.0014):
        # over the middle from the window to the neck, its steps are those of the shell
        deg = 52 + (180 - 52) * np.asarray(v, float) * 14 / RINGS
        p = np.radians(deg)
        front, top = unit([0, 0.10, -1]), unit([0, 1, 0.10])
        d = front * np.cos(p)[..., None] + top * np.sin(p)[..., None]
        x = (np.asarray(u, float) - 0.5) * 0.042
        out = BALL + (SIZE + up) * d * np.sqrt(1 - (x / SIZE[0]) ** 2)[..., None]
        out[..., 0] = x
        return out

    def shade(q):
        k = 0.98 + 0.04 * st(1.32, 1.50, q.y) - 0.10 * st(1.26, 1.14, q.y)
        k = k - 0.20 * np.exp(-np.maximum(q.s - 0.010, 0) / 0.006) 
        # the shell is made of two halves: a fine joint from ear to ear, shade round the caps
        k = k - 0.12 * bell(q.z - 0.045, 0.0012) - 0.16 * np.exp(-np.maximum(np.hypot(q.y - 1.325, q.z - 0.045) - 0.043, 0) / 0.006) * (np.abs(q.x) > 0.15)
        return k

    def frame(u, v):
        u, v = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float))
        deg = window(u) + np.interp(v, [0, 0.3, 0.7, 1], [4.6, 3.6, -1.6, -3.2])
        return globe(u, deg, np.interp(v, [0, 0.3, 0.7, 1], [0.992, 1.034, 1.034, 0.965]))

    def ring(u, v):
        a, t = np.asarray(u, float) * TAU, np.asarray(v, float) * TAU
        r = 1 + 0.112 * np.cos(t)
        return np.stack([0.129 * np.sin(a) * r, 1.147 + 0.0210 * np.sin(t), 0.029 - 0.127 * np.cos(a) * r], -1)

    round_ = np.stack([np.cos(np.arange(14) / 14 * TAU), np.sin(np.arange(14) / 14 * TAU)], 1)

    def cap(side):
        lay = lambda x, y, z: np.array([side * 0.197, 1.325, 0.045]) + np.stack([side * np.asarray(z), np.asarray(y), np.asarray(x) * 1.0], -1)

        def f(u, v):
            g = button(round_, 1, lambda x, y, z: np.stack([x, y], -1))(u, 0 * np.asarray(v, float) + 0.1)
            r = np.interp(v, [0, 0.30, 0.42, 0.60, 0.72, 1], [0.043, 0.042, 0.037, 0.025, 0.020, 0])
            x, y = g[..., 0] * r, g[..., 1] * r
            # its foot follows the ball
            foot = SIZE[0] * np.sqrt(1 - ((1.325 + y - BALL[1]) / SIZE[1]) ** 2 - ((0.045 + x - BALL[2]) / SIZE[2]) ** 2) - 0.197 - 0.004
            z = np.interp(v, [0, 0.30, 0.42, 0.60, 0.72, 1], [0, 0.014, 0.0185, 0.0190, 0.0225, 0.0245])
            return lay(x, y, np.where(np.asarray(v) < 0.30, foot + (0.014 - foot) * np.asarray(v) / 0.30, z))

        return Sheet(f, (11, 4), (6, 1), col=lambda q: np.where(q.v > 0.60, 2, 0), shade=lambda q: 1.0 - 0.14 * st(0.28, 0.05, q.v) - 0.16 * bell(q.v - 0.60, 0.035), steps=[0, 0.30, 0.42, 0.66, 1], cut=(0.3, 1), name="ear cap")

    foot = globe(np.array(0.5 - 0.115), np.array(98.0))
    tip = foot + unit(foot - BALL) * 0.055
    stick = lambda u, v: foot + (tip - foot) * np.asarray(v, float)[..., None] + np.stack([np.sin(np.asarray(u, float) * TAU), 0 * np.asarray(u, float), -np.cos(np.asarray(u, float) * TAU)], -1) * np.interp(v, [0, 0.25, 1], [0.0085, 0.0036, 0.0030])[..., None]
    knob = lambda u, v: tip + np.stack([np.sin(np.asarray(v, float) * math.pi) * np.sin(np.asarray(u, float) * TAU), -np.cos(np.asarray(v, float) * math.pi), -np.sin(np.asarray(v, float) * math.pi) * np.cos(np.asarray(u, float) * TAU)], -1) * 0.0125
    sheets = [
        Sheet(shell, (22, RINGS), (10, 3), half=True, shade=shade, farf=lambda u, v: globe(u, window(u) + (180 - window(u)) * np.asarray(v, float), 1.035), name="shell"),
        Sheet(stripe, (1, 14), (1, 5), col=1, shade=lambda q: 1.0 - 0.10 * st(1.26, 1.14, q.y) - 0.20 * np.exp(-q.s / 0.012), out=-1, farf=lambda u, v: stripe(u, v, 0.012), cut=(0, 5 * 3 / 14), name="stripe"),
        # an inner wall: the shell alone would lie half in its own shadow, in shreds
        Sheet(lambda u, v: globe(u, window(u) + (135 - window(u)) * np.asarray(v, float), 0.958), (14, 2), None, half=True, col=3, shade=lambda q: 1.12 - 0.22 * st(0.05, 0.6, q.v), out=-S.out, fine=0.4, name="inner wall"),
        Sheet(frame, (22, 3), (10, 1), half=True, col=3, shade=lambda q: 1.0 + 0.05 * bell(q.v - 0.42, 0.08) - 0.22 * st(0.24, 0.04, q.v) - 0.24 * st(0.74, 0.96, q.v), out=-S.out, steps=[0, 0.3, 0.7, 1], cut=(0.15, 0.85), name="frame"),
        Sheet(ring, (13, 4), (7, 2), half=True, col=lambda q: np.where(np.abs(q.y - 1.147) < 0.0060, 1, 3), shade=lambda q: 0.98 + 0.05 * np.sin(q.v * TAU) - 0.10 * bell(np.abs(q.y - 1.147) - 0.0060, 0.0010), bones=lambda q: {"head": 0 * q.u + 0.4, "chest": 0 * q.u + 0.6}, fine=0.8, name="ring"),
        cap(1),
        cap(-1),
        Sheet(stick, (5, 2), None, col=3, shade=0.9, steps=[0, 0.25, 1], fine=0.5, name="antenna"),
        Sheet(knob, (6, 3), None, col=2, shade=lambda q: 0.84 + 0.22 * st(0.25, 0.85, q.v), fine=0.8, name="knob"),
    ]
    save(folder, "hat_helmet", sheets, ["own", "acc", "acc2"], rest="#8d96b0", hat=[0.0, 0.0, -0.7, 0.99])


def hat_helmet_glass(folder):
    """The window of the helmet: clear, with a long light above at one side and a small one below at the other."""
    pane = lambda u, v: globe(u, (window(u) + 1) * (1 - np.asarray(v, float)), 0.985)

    def light(q):
        a, d = np.mod(q.u, 1) * 360, (1 - q.v)
        # a = 180 is above; more than 180 is the left hand of the figure, the right hand of the viewer
        long_ = st(0.70, 0.725, d) * st(0.90, 0.875, d) * st(100, 106, a) * st(156, 150, a)
        dot = st(0.70, 0.725, d) * st(0.90, 0.875, d) * st(161, 164, a) * st(174, 171, a)
        low = st(0.83, 0.845, d) * st(0.90, 0.885, d) * st(292, 300, a) * st(338, 330, a)
        return glass(0.010 + 0.50 * long_ + 0.42 * dot + 0.30 * low)

    save(folder, "hat_helmet_glass", [Sheet(pane, (24, 4), (10, 2), shade=light, name="glass")], ["own", None, None], rest="own", size=128, clear=0)


MAKE = {"hat_cathood": hat_cathood, "hat_rainhood": hat_rainhood, "hat_helmet": hat_helmet, "hat_helmet_glass": hat_helmet_glass}
if __name__ == "__main__":
    run(MAKE)
