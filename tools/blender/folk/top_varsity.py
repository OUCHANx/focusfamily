"""スタジャン: a jacket with white sleeves that stands open over a white hoodie: its hood lies on the back, its shirt with two cords is seen in the opening and below the band. The colour changes at a seam below the shoulder, where trunk and sleeve are two pieces. Snaps, light welts at the pockets, two light lines on band and cuffs, one small star on the breast.
python top_varsity.py <parts folder>"""
from common.hoods import *

HEM, LOW, BAND = 0.688, 0.716, 0.758
mm = 1e-3
WHITE = 3  # hood, shirt, welts, snaps, lines; 1 = the sleeves

# the hood of the shirt: it falls wide over the collar of the jacket and runs out in a soft point behind
AT = [0, 18, 40, 62, 85, 108, 132, 156, 180]
FAR = np.array([[45, 45, 45, 45, 45, 45, 45, 45, 45], [62, 66, 75, 79, 79, 77, 77, 80, 83], [79, 86, 100, 107, 107, 105, 106, 111, 116], [94, 104, 119, 129, 134, 135, 133, 132, 134], [101, 112, 127, 139, 147, 152, 148, 143, 145], [102, 113, 127, 138, 146, 150, 143, 135, 136], [97, 106, 118, 127, 135, 137, 125, 112, 108], [88, 96, 105, 113, 112, 100, 80, 64, 58]]).T * mm
UP = np.array([[1104, 1106, 1110, 1115, 1119, 1122, 1124, 1126, 1127], [1104, 1109, 1119, 1132, 1142, 1147, 1147, 1145, 1144], [1110, 1121, 1139, 1161, 1173, 1179, 1179, 1177, 1176], [1103, 1114, 1131, 1149, 1159, 1161, 1157, 1149, 1145], [1091, 1099, 1113, 1126, 1130, 1121, 1103, 1083, 1074], [1079, 1087, 1099, 1111, 1114, 1101, 1074, 1046, 1034], [1072, 1079, 1091, 1105, 1109, 1094, 1064, 1040, 1031], [1078, 1085, 1098, 1113, 1118, 1106, 1074, 1046, 1034]]).T * mm
HOOD = Hood(AT, FAR, UP)
STAR = (-0.084, 1.012, 0.0185, 10)
SNAPS = [0.792, 0.850, 0.908, 0.966]
WELT = [(0.088, 0.868), (0.098, 0.836), (0.113, 0.806)]


SIDE_ = 22


def over(th, y):
    """wide: it swells over the band and stands straight below the arms, so that it is not cut in at the waist by the light sleeves before it"""
    return np.interp(y, [0.752, 0.758, 0.767, 0.784, 0.815, 0.86, 0.95, 1.05], np.array([-6, 3, 9, 10, 8, 6, 5, 3]) * mm) + st(105, 165, th) * (7 * bell(y - 0.885, 0.05)) * mm + SIDE_ * bell(th - 66, 26) * bell(y - 0.930, 0.055) * mm - 9 * bell(th - 80, 34) * bell(y - 0.785, 0.045) * mm


def neck(a):
    r = np.interp(a, [0, 90, 180], [84, 88, 74]) * mm
    return np.stack([np.sin(np.radians(a)) * r, np.interp(a, [0, 40, 90, 140, 180], [1.088, 1.106, 1.136, 1.120, 1.110]), 0.0284 - np.cos(np.radians(a)) * r], 1)


def gap(y):
    """half of the opening"""
    return np.interp(y, [0.71, 0.758, 0.82, 0.90, 0.98, 1.04, 1.09, 1.14], np.array([49, 47, 42, 41, 43, 48, 52, 52]) * mm)


# the shirt
def inner(th, y):
    return np.interp(y, [0.69, 0.72, 0.80, 0.90, 1.00, 1.08], np.array([-6, -9, -9, -8, -8, -7]) * mm)


def shirt_neck(a):
    r = np.interp(a, [0, 90, 180], [76, 78, 66]) * mm
    return np.stack([np.sin(np.radians(a)) * r, np.interp(a, [0, 40, 90, 140, 180], [1.098, 1.110, 1.132, 1.116, 1.106]), 0.0284 - np.cos(np.radians(a)) * r], 1)


def drop(a):
    """the seam below the shoulder, by rows of the sleeve: outside 6 cm down the arm, at the armpit 3 cm"""
    return 2.0 + 1.1 * st(150, 60, np.abs(a))


def close(q):
    hollow = (np.stack([np.abs(q.x), q.y, q.z], -1) - [0.140, 0.950, 0.020]) * [1, 0.8, 0.6]
    return 1 + HOOD.under(q) - 0.15 * np.exp(-np.linalg.norm(hollow, axis=-1) / 0.021)


def on_welt(q):
    """metres from the middle of the light edge of a pocket, + = towards the middle of the body"""
    e, t = way(np.abs(q.x), q.y, WELT)
    x0, y0, x1, y1 = *WELT[0], *WELT[-1]
    over_ = np.maximum(np.maximum((q.y - y0), (y1 - q.y)), 0)
    return np.where(q.z < 0, np.hypot(e, over_), 9.0)


def welt(top):
    """the light edge of a pocket: a narrow strip that stands off a little, and its twin"""
    c = curve([(x, y) for x, y in WELT])

    def f(u, v):
        v, u = np.asarray(v, float), np.asarray(u, float)
        d = c(np.clip(v + 0.02, 0, 1)) - c(np.clip(v - 0.02, 0, 1))
        d = unit(d)
        w = (u - 0.5) * 2 * 0.0040
        p, n = top.place(c(v)[..., 0] + d[..., 1] * w, c(v)[..., 1] - d[..., 0] * w)
        return p + n * np.where(np.abs(u - 0.5) < 0.4, 0.0032, 0.0)[..., None]

    g = f
    f = lambda u, v: g(np.interp(u, [0, 1 / 3, 2 / 3, 1], [0, 0.14, 0.86, 1]), v)
    s = Sheet(f, (3, 4), None, WHITE, lambda q: 1.02 - 0.16 * st(0.30, 0.42, np.abs(q.u - 0.5)), out=-1, name="welt", bones=sewn(top, HEM), fine=1.0)
    k = np.array([0.5]), np.array([0.5])
    s.out = 1 if s.normal(*k, raw=True)[0, 2] * s.out < 0 else -1
    s.pair = True
    return s


def on_snap(q):
    d = np.full(q.x.shape, 9.0)
    for y in SNAPS:
        d = np.minimum(d, np.hypot(np.abs(q.x) - gap(y) - 0.0165, q.y - y))
    return np.where(q.z < 0, d, 9.0)


def patch(q):
    return np.where(q.z < 0, round_star(q.x - STAR[0], q.y - STAR[1], STAR[2], STAR[3]), 9.0)


def dye(q):
    return np.where((patch(q) < 0.0066), WHITE, 0)


def body(q):
    k, front = close(q), q.z < 0
    k = k + seam(q.off, 0.20, 0.0012, 0.05, 0.005) - 0.22 * np.exp(-np.maximum(q.y - BAND, 0) / 0.006)
    # what is sewn on: a thin dark line round it
    for d, r, w in ((on_welt(q), 0.0036, 0.0011), (on_snap(q), 0.0066, 0.0011), (patch(q), 0.0066, 0.0010)):
        k = k - 0.34 * bell(d - r - 0.0007, w) - 0.07 * np.exp(-np.maximum(d - r, 0) / 0.004) * (d > r)
    for s in (-1, 1):
        k = k + np.where(front, fold(q.x, q.y, [(s * 0.128, 0.968), (s * 0.112, 0.925), (s * 0.106, 0.880)], 0.009, 0.09, light=0.7 * s, ends=(0.2, 0.7)), 0)
        k = k + np.where(~front, fold(q.x, q.y, [(s * 0.128, 0.982), (s * 0.102, 0.930), (s * 0.090, 0.862)], 0.010, 0.10, light=0.7 * s, ends=(0.2, 0.7)), 0)
        for x, h, d in ((0.074, 0.040, 0.09), (0.101, 0.032, 0.07), (0.126, 0.046, 0.09)):
            k = k + np.where(front, fold(q.x, q.y, [(s * x, 0.755), (s * (x + 0.003), 0.755 + h * 0.6), (s * (x + 0.010), 0.755 + h * 1.4)], 0.0065, d, light=0.6, ends=(0.05, 0.6)), 0)
        for x, h, d in ((0.014, 0.040, 0.08), (0.040, 0.028, 0.06), (0.068, 0.046, 0.10), (0.097, 0.034, 0.08), (0.122, 0.048, 0.10)):
            k = k + np.where(~front, fold(q.x, q.y, [(s * x, 0.755), (s * (x + 0.003), 0.755 + h * 0.6), (s * (x + 0.010), 0.755 + h * 1.5)], 0.0065, d, light=0.6, ends=(0.05, 0.6)), 0)
    return k


def cotton(q):
    """the shirt: quiet, one soft shade beside the edges of the jacket and under the hood, a clean line beside each cord"""
    k = 1.0 + HOOD.under(q) * 0.55 - 0.15 * np.exp(-np.maximum(gap(q.y) - np.abs(q.x), 0) / 0.006) * (q.y > BAND - 0.004)
    k = k - 0.20 * np.exp(-np.maximum(LOW - q.y, 0) / 0.006) * ((q.y < LOW + 0.002) & ((np.abs(q.x) > 0.048) | (q.z > 0)))
    k = k + seam(q.y - HEM - 0.0095, 0.15, 0.0010, 0.02, 0.004) - 0.10 * (q.y < HEM + 0.0008)
    c = np.abs(np.abs(q.x) - np.interp(q.y, CORD_Y[::-1], CORD_X[::-1]))
    on = st(CORD_Y[-1] - 0.007, CORD_Y[-1] - 0.003, q.y) * (q.z < 0)
    k = k - 0.30 * bell(np.maximum(c - 0.0030, 0), 0.0022) * on
    return k + fold(q.x, q.y, [(-0.040, 0.900), (-0.010, 0.880), (0.020, 0.886)], 0.008, 0.022) + fold(q.x, q.y, [(0.036, 0.822), (0.010, 0.802), (-0.020, 0.810)], 0.008, 0.022, light=-0.5)


CORD_X, CORD_Y = [0.0240, 0.0245, 0.0250, 0.0250, 0.0245], [1.086, 1.066, 1.036, 1.004, 0.978]


def snap(top, x, y, r=0.0066, thick=0.0042):
    """a small round snap and its twin at the other edge"""
    P, _ = top.place(np.array([x, x + 0.030, x, x]), np.array([y, y, y - 0.02, y + 0.02]))
    p, m = P[0], unit(np.cross(P[1] - P[0], P[3] - P[2]))
    m = m * -np.sign(m[2])
    up = unit(np.array([0, 1.0, 0]) - m * m[1])
    side = np.cross(up, m)

    def f(u, v):
        a, v = np.asarray(u, float) * TAU, np.asarray(v, float)
        k, z = np.interp(v, [0, 0.4, 1], [1.0, 0.86, 0])[..., None] * r, np.interp(v, [0, 0.4, 1], [-0.3, 0.8, 1.0])[..., None] * thick
        return p + (np.cos(a)[..., None] * side + np.sin(a)[..., None] * up) * k + m * z

    s = Sheet(f, (8, 2), None, WHITE, lambda q: 1.02 - 0.10 * st(0.35, 0.0, q.v), out=1, name="snap", steps=[0, 0.4, 1], bones=sewn(top, HEM), fine=1.0)
    s.out = 1 if (s.normal(np.array([0.1]), np.array([0.7]), raw=True)[0] @ m) > 0 else -1
    s.pair = True
    return s


def make(folder):
    ys, ts = [0.752, 0.758, 0.767, 0.786, 0.822, 0.864, 0.905], [0.014, 0.034, 0.060, 0.09, 0.122, 0.156, 0.182, 0.2003, 0.222, 0.25, 0.283, 0.314, 0.336]
    roomy = lambda a, t: np.interp(t, [0.0, 0.06, 0.20, 0.30, 0.322, 0.336], np.array([0, 3, 4, 5, 6, 0]) * mm) - 7 * mm * st(80, 150, np.abs(a)) * bell(t - 0.09, 0.07)
    top = Top(1.0, ys, ts, neck, out=over, arm=roomy, yoke=1, light=1.0, hand=0.016)
    front = Front(top, gap)
    n = top.n
    cap, sleeve_, line = dropped(top, drop)
    to_line = lambda q: near_line(q.P, line, 60)
    inside_ = lambda q: st(176, 150, np.abs(q.a))

    def shoulder(q):
        return close(q) - 0.24 * bell(to_line(q), 0.0016) - 0.06 * np.exp(-to_line(q) / 0.006) + seam(q.off, 0.12, 0.0012, 0.04, 0.005)

    def arm(q):
        k = close(q) - 0.16 * bell(to_line(q), 0.0013) - 0.05 * np.exp(-to_line(q) / 0.006) - 0.07 * st(110, 170, np.abs(q.a)) - 0.16 * np.exp(-np.maximum(0.336 - along(q.P), 0) / 0.007)
        x, y = q.a / 360 * 0.33, -along(q.P)
        for a, h, d in ((-0.110, 0.038, 0.05), (-0.050, 0.044, 0.06), (0.006, 0.030, 0.045), (0.060, 0.044, 0.06), (0.118, 0.034, 0.05)):
            k = k + fold(x, y, [(a, -0.336), (a + 0.003, -0.336 + h * 0.6), (a + 0.010, -0.336 + h * 1.4)], 0.0065, d, light=0.6, ends=(0.05, 0.6))
        return k + arm_folds(q, "soft", 0.6)

    # the band: open in front like the jacket, with two light lines
    hem = ribbed(top, LOW, BAND)
    G, shade_ = hem.G, hem.shade
    for i, s in ((15, 1), (13, -1)):
        G[i] = G[i] * [0, 1, 1] + [s * gap(LOW), 0, 0]
    two = lambda x, mid: np.abs(np.abs(x - mid) - 0.0070) < 0.0034
    mid = (LOW + BAND) / 2 - 0.002
    hem = Patch(G, col=lambda q: np.where(two(q.y, mid) & (q.j > 1), WHITE, 0), shade=shade_, bones=lambda q: trunk(q, HEM), loop=True, near=(np.arange(29), [0, 1, 2, 4, 5]), far=([0, 2.5, 5, 7, 9, 11, 13, 15, 17, 19, 21, 23, 25.5, 28], [1.7, 5]), weld=False, fine=1.35, hole=[(13, 15, -1, 9)], name="band")
    cuff = ribbed_cuff(col=lambda q: np.where(two(along(q.P), 0.3625) & (q.j < 4.2), WHITE, 0))
    cuff.fine, cuff.near = 1.35, [np.linspace(0, 20, 13), np.array([0, 1, 2, 3, 4, 5.0])]

    E = G[15, [1, 2, 4]]
    below = (E, np.tile(unit(G[16, 3] - G[15, 3]), (3, 1)), np.tile([0.15, 0, -1.0], (3, 1)))
    m = top.rows - 1 + 3 - 1
    edge = front.tape(below=below, col=0, rows=[0, *range(2, m + 1)], hem=HEM, name="edge")
    # from afar the cloth ends as it is: a strip as narrow as this stood off it there
    edge.far = None
    two_y = lambda q: two(q.y, mid) & (q.y < BAND - 0.004)
    edge.col = lambda q: np.where(two_y(q) & (q.j < 3), WHITE, 0)
    edge.shade = lambda q: 1.03 - 0.22 * st(1.0, 0.6, q.j) - 0.12 * st(2.4, 3.0, q.j) - 0.22 * st(3.0, 4.0, q.j)

    shirt = Top(1.0, [0.697, 0.690, 0.700, 0.742, 0.790, 0.845, 0.905], ts, shirt_neck, out=inner, yoke=1, light=0.5, hand=0.010)
    # its middle comes forward to the hood
    hood = HOOD.sheet(WHITE)
    hood.near[0] = np.concatenate([[0, 0.5], np.linspace(1, HOOD.last - 1, 15), [HOOD.last - 0.5, HOOD.last]])
    hood.near[1] = np.array([0, 1, 2, 2.7, 3.5, 4.3, 5.2, 6.1, 7])
    drawn = hood.shade
    # white cloth: its folds half as deep, the edge that lies over the other as one clear line
    hood.shade = lambda q: 1 - (1 - drawn(q)) * np.where(q.j > 2, 0.5, 0.8) - 0.18 * bell(q.i, 0.05) * st(1.9, 2.3, q.j)
    hood.far = [np.linspace(0, HOOD.last, 9), np.array([0, 2.2, 4, 6.0])]
    neck_ = neckband([0.051, 0.0495, 0.046, 0.044], [1.096, 1.119, 1.1215, 1.116])
    neck_.near = (np.linspace(0, 16, 11), np.arange(4))
    cords = cord(shirt, CORD_X, CORD_Y, start=[[CORD_X[0], CORD_Y[0], -0.0690]], r=0.0032, tip=0.0012, col=WHITE)
    light = cords.shade
    cords.shade = lambda q: 0.08 + light(q)
    cords.near, cords.steps = (3, 6), [0, 0.20, 0.45, 0.66, 0.83, 0.86, 1]
    sheets = [
        top.trunk(HEM, col=dye, shade=body, far=([0, 2.5, 5, 7, 9, 11, 13, 15, 17, 19, 21, 23, 25.5, 28], [1, n, n + 2, n + 4, n + 6, n + 7]), fine=1.1, name="trunk"),
        cap(shoulder, col=0, far=(np.arange(0, 21, 2), [0, 2]), name="shoulder"),
        sleeve_(arm, col=1, far=(np.arange(0, 21, 2), [0, 5, 9, 13]), name="sleeve"),
        hem,
        cuff,
        hood,
        neck_,
        edge,
        Patch(shirt.G[:, 1:4], col=WHITE, shade=shirt.painted(cotton, 7), bones=lambda q: trunk(q, HEM), loop=True, near=(np.linspace(0, 28, 17), np.arange(3)), far=([0, 5, 9, 13, 15, 19, 23, 28], [0, 1.7]), name="shirt below"),
        Patch(between(shirt, lambda y: gap(y) + 0.018, slice(2, None)) - [0, 0, 0.0012], col=WHITE, shade=shirt.painted(cotton, 7), bones=sewn(top, HEM), near=(np.arange(7), [0.35, 3, 4.5, 7, 9.5, 11.5, 12]), far=([0, 3, 6], [0, 4, 7.5, 12]), fine=1.2, name="shirt front"),
        welt(top),
        *[snap(top, x_, y_) for y_ in SNAPS for x_ in (gap(y_) + 0.0165,)],
        cords,
        *star(top, *STAR, thick=0.0034, col=2, far=False, hem=HEM, name="star"),
        spot(top, STAR[0], STAR[1], 0.052, 0.052, col=2),
    ]
    save(folder, "top_varsity", sheets, ["cloth", "arms", "#ffc94f"], rest="#fcfbf9", lap=1, hem=dict(y=0.690, rx=0.122, rz=0.099, cz=-0.013))


if __name__ == "__main__":
    run({"top_varsity": make})
