"""星のパジャマ（上）: a soft, loose shirt with an open collar, piping, round buttons, wide sleeves with a turned cuff and a print of stars; a small star looks out of the breast pocket. Below it a white shirt.
python top_pajama.py <parts folder>"""
from common.long import armside, beside
from common.sewn import *
from common.knit import Hidden

HEM = 0.690
mm = 1e-3
POCKET = (-0.066, 0.950, 0.058, 0.056)
BUTTONS = [(0.0, y) for y in (1.018, 0.940, 0.862, 0.784)]
OPEN = 1.043  # where the two sides of the collar meet
CUFF = 0.383


def loose(th, y):
    front = np.interp(y, [0.690, 0.72, 0.76, 0.80, 0.85, 0.90, 0.95], [151, 150, 148, 146, 144, 143, 143])
    side = np.interp(y, [0.690, 0.75, 0.80, 0.85, 0.90, 0.94], [152, 148, 143, 135, 127, 123])
    back = np.interp(y, [0.690, 0.75, 0.80, 0.85, 0.90, 0.94], [125, 118, 110, 104, 98, 95])
    c = np.cos(np.radians(th))
    want = np.where(c > 0, side + (front - side) * c**2, side + (back - side) * c**2) * mm
    want = want + 5 * mm * np.sin(np.radians(2 * th)) ** 2 * np.where(c > 0, 1, 0.8)
    return (want - measured("slim", th, y)) * (1 - st(0.93, 0.985, y)) - 0.0015 * bell(y - HEM, 0.0008)


def neck(a):
    """the neckline of the white shirt"""
    a = np.asarray(a, float)
    r = np.interp(a, [0, 45, 90, 180], [55, 57, 58, 58]) * mm
    y = soft(np.array([1101.5, 1106, 1123, 1145, 1151, 1153, 1153.5])[:, None] * mm)(a / 30)[:, 0]
    return np.stack([np.sin(np.radians(a)) * r, y, 0.0284 - np.cos(np.radians(a)) * r], 1)


# ---- the open collar, from the first button over the right shoulder to the middle of the back ----
IN = [(0, OPEN, -0.110), (0.0105, 1.060, -0.100), (0.0215, 1.077, -0.087), (0.0330, 1.096, -0.068), (0.0450, 1.1190, -0.036), (0.0535, 1.1430, 0.002), (0.0545, 1.1555, 0.032), (0.0480, 1.1600, 0.058), (0.0360, 1.1625, 0.072), (0.0200, 1.1640, 0.081), (0, 1.1645, 0.084)]
OUT = np.array([
    (0, 0.0035, 1.0345, -0.114), (0.6, 0.0270, 1.0415, -0.110), (1.2, 0.0520, 1.0530, -0.098), (1.7, 0.0745, 1.0660, -0.082),  # the point of the lapel
    (2.1, 0.0560, 1.0790, -0.080), (2.5, 0.0815, 1.0835, -0.068),  # the notch, the point of the collar
    (3.1, 0.0920, 1.1010, -0.044), (3.7, 0.0990, 1.1180, -0.022), (4.3, 0.1025, 1.1310, -0.002), (5.0, 0.1030, 1.1370, 0.018), (5.6, 0.1010, 1.1350, 0.040), (6.3, 0.0930, 1.1280, 0.062), (7.0, 0.0790, 1.1205, 0.078), (7.7, 0.0610, 1.1150, 0.089), (8.4, 0.0420, 1.1120, 0.0965), (9.2, 0.0210, 1.1100, 0.1005), (10, 0, 1.1090, 0.102),
])
AT = OUT[:, 0]


def make(folder):
    ys = [0.6935, HEM, 0.698, 0.735, 0.775, 0.815, 0.855, 0.895, 0.935]
    ts = [0.014, 0.032, 0.055, 0.085, 0.115, 0.145, 0.172, 0.188, 0.2003, 0.213, 0.232, 0.265, 0.300, 0.332, 0.3535, 0.3515, 0.366, 0.3818, CUFF, CUFF - 0.016]
    out = np.interp(ts, [0, 0.05, 0.20, 0.30, 0.35], np.array([0, 1.5, 3.0, 6.0, 8.0]) * mm)
    out[15:19] = np.array([11.0, 11.4, 11.4, 9.6]) * mm
    top = Top(0.15, ys, ts, neck, out=loose, arm=lambda a, t: out[None] + 0 * a, light=0.95, hand=0.018)
    m = top.S[:-1, -1].mean(0)
    top.S[:, -1] = m + (top.S[:, -1] - m) * 0.06  # a dark lid in the sleeve
    top.G[:, 0] = np.stack([top.G[:, 0, 0] * 0.95, top.G[:, 0, 1], 0.004 + (top.G[:, 0, 2] - 0.004) * 0.95], -1)
    ease_front(top)
    n, skin = top.n, Skin(top)

    inner = soft(IN)(AT)
    v = np.array([0.14, 0.32, 0.52, 0.72, 0.88, 1.0])
    round_ = st(2.9, 4.4, AT)[:, None]
    h = np.array([4.4, 4.6, 4.6, 4.4, 4.1, 3.6]) * mm + round_ * np.array([4.6, 2.4, 0.6, 0, 0, 0]) * mm - 1.2 * mm * st(1.2, 0.2, AT)[:, None]
    gorge = np.stack([skin.lay(inner[4:5], 0.0045)[0], skin.lay(OUT[4:5, 1:], 0.0045)[0]])
    edge_ = lambda q: q.edge < 0.0036
    collar_ = flat_collar(skin, inner, OUT[:, 1:], st(2.9, 4.4, AT), v, h, HEM, top.low, col=lambda q: np.where(edge_(q) & (q.j > 2.5), 2, 0), shade=lambda q: -0.16 * bell(q.edge - 0.0040, 0.0010) - 0.26 * bell(to_line(RIGHT(q.P), gorge), 0.0011), far=([0, 2, 3, 5, 7, 9, 11, 13, 16], [2, 5, 8]), stand=0.002)
    small = pocket(skin, *POCKET, band=2, band_high=0.0048, r=0.011, thick=0.0030, stand=0.0062, hem=HEM)

    # ---- the print ----
    far_i = [0, 2.5, 5, 7, 9, 11.5, 14, 16.5, 19, 21, 23, 25.5, 28]
    far_j = [1, 3.5, n, n + 2, n + 4, n + 6, n + 9]  # not where a button throws its shade
    far_a, far_t = np.arange(0, 21, 2), [0, 5, 9, 14, 16, 18]
    free = Patch(top.G, loop=True).on(far_i, far_j).reshape(-1, 3)

    # the front of the collar, millimetres
    shape = (np.concatenate([collar_.line[:9, :2], [[0.10, 1.2], [0, 1.2]]]) * 1e3).astype(np.float32).reshape(-1, 1, 2)

    def clear(p):
        if p[2] < 0:
            o = frame(p[0], p[1], *POCKET)[0]
            if abs(p[0]) < 0.030 or o < 0.018 or (p[1] > POCKET[1] and abs(p[0] - POCKET[0]) < 0.040 and p[1] < POCKET[1] + 0.06):
                return False
            if cv2.pointPolygonTest(shape, (abs(p[0]) * 1e3, p[1] * 1e3), True) > -15:
                return False
        elif p[1] > 1.090:
            return False
        if abs(p[0]) > 0.104 and p[1] > 0.925:  # under the arm the cloth is pulled
            return False
        return to_line(RIGHT(p[None]), collar_.line)[0] > 0.016 and to_line(p[None], top.edge * np.where(top.edge[:, :1] * p[0] < 0, [-1, 1, 1], [1, 1, 1]))[0] > 0.014 and p[1] < 1.115

    BIG, SMALL = (0.0140, 1), (0.0082, 2)
    print_ = Print(scatter(round_grid(skin, np.arange(0.722, 1.12, 0.054), 10), [BIG, SMALL], clear=clear, away=free))
    S = Patch(top.S, loop=True)
    spots = []
    for r, t in enumerate(np.arange(0.052, 0.335, 0.052)):
        j = float(np.interp(t, ts[:14], np.arange(1, 15)))
        for k in range(4):
            i = (k * 5 + 2.5 * (r % 2) + 0.6 * math.sin(r * 2.1 + k * 1.7)) % 20
            p, c = S.on([i], [j])[0, 0], S.on(np.arange(20), [j])[:, 0].mean(0)
            d = unit(FORE if t > LONG else UPPER)
            spots.append((k + r // 2 + r % 2, (p, unit((p - c) - d * ((p - c) @ d)))))
    on_arm = Print(scatter(spots, [BIG, SMALL], seed=8, away=S.on(far_a, far_t).reshape(-1, 3), clear=lambda p: near_line(p[None], top.edge)[0] > 0.016))

    def close(q):
        k = 1 + seam(q.off, 0.22, 0.0013, 0.08, 0.006)
        return k - 0.15 * np.exp(-np.linalg.norm((np.stack([np.abs(q.x), q.y, q.z], -1) - [0.131, 0.968, 0.020]) * [1, 0.7, 0.6], axis=-1) / 0.022)

    line = collar_.neck[:7]  # along the V
    inside = lambda q: (q.z < 0) & (q.y > OPEN - 0.006) & (np.abs(q.x) < np.interp(q.y, line[:, 1], line[:, 0]) + 0.004)
    slit = lambda q: q.x - 0.0125

    def color(q):
        c = print_(q)
        c = np.where((q.z < 0) & (np.abs(slit(q)) < 0.0019) & (q.y < OPEN), 2, c)
        return np.where(inside(q), 3, c)

    def body(q):
        k = close(q) + under(q, collar_, deep=0.20) + ring(q, BUTTONS, 0.0100) + beside(q, 0.11)
        front = q.z < 0
        for s, back, pts, w, deep in (
            (1, False, [(0.124, 0.985), (0.100, 0.940), (0.092, 0.880)], 0.009, 0.08),
            (-1, False, [(-0.126, 0.985), (-0.112, 0.936), (-0.108, 0.870)], 0.008, 0.07),
            (1, False, [(0.112, 0.852), (0.070, 0.832), (0.024, 0.842)], 0.008, 0.07),
            (-1, False, [(-0.116, 0.846), (-0.074, 0.824), (-0.026, 0.836)], 0.008, 0.07),
            (1, False, [(0.118, 0.768), (0.080, 0.750), (0.036, 0.756)], 0.008, 0.06),
            (1, True, [(0.124, 0.990), (0.100, 0.940), (0.092, 0.880)], 0.009, 0.08),
            (-1, True, [(-0.124, 0.990), (-0.100, 0.940), (-0.092, 0.870)], 0.009, 0.08),
            (1, True, [(0.114, 0.842), (0.066, 0.816), (0.012, 0.826)], 0.009, 0.08),
            (-1, True, [(-0.114, 0.772), (-0.064, 0.752), (-0.018, 0.758)], 0.008, 0.06),
        ):
            k = k + np.where(front != back, fold(q.x, q.y, pts, w, deep, light=0.6 * s, ends=(0.15, 0.7)), 0)
        # one side lies over the other
        k = k + np.where(front & (q.y < OPEN), -0.22 * np.exp(-np.maximum(slit(q) - 0.0019, 0) / 0.0035) * (slit(q) > 0.0019) - 0.08 * bell(slit(q) + 0.0022, 0.0008), 0)
        k = k + near(q, small.line, 0.17)
        return k + seam(q.y - HEM - 0.014, 0.13, 0.0010, 0.02, 0.004) - 0.22 * (q.j < 0.6)

    edge_t = 0.3515
    def arm(q):
        t = along(q.P)
        k = close(q) + armside(q, 0.10) - 0.09 * st(112, 170, np.abs(q.a)) + arm_folds(q, "soft", 0.95)
        # the turned cuff: its shade on the sleeve, its sewn line, the dark inside
        k = k - 0.26 * np.exp(-np.maximum(edge_t - t, 0) / 0.0045) * (q.j < 14.6) - 0.35 * bell(q.j - 15.3, 0.45)
        return k - 0.10 * bell(t - CUFF, 0.0013) * (q.j < 19.2) - 0.42 * st(18.9, 19.6, q.j)

    def on_sleeve(q):
        t = along(q.P)
        c = np.where(q.j < 14.5, on_arm(q), 0)
        return np.where((q.j > 15.6) & (t < edge_t + 0.0042) & (q.j < 18), 2, c)

    # a small star looks out of the pocket
    p, m = skin.lay(np.array([[POCKET[0] - 0.004, POCKET[1] + POCKET[3] / 2 + 0.006, -0.12]]), 0, both=True)
    p, m = p[0], unit(m[0])
    up = unit(np.array([0, 1.0, 0]) - m * m[1])
    right = unit(np.cross(up, m))
    right = right * np.sign(right[0])

    def plush(u, v):
        a, v = np.asarray(u, float) * TAU, np.asarray(v, float)
        tip = 1 - np.abs(np.mod(a / (TAU / 5), 1) - 0.5) * 2  # 0 at a point … 1 at a hollow
        r = 0.0185 * (1 - 0.42 * tip) * (1 - v)
        a = a + math.radians(-14)
        h = 0.0006 + 0.0042 * np.sin(np.clip(v, 0, 1) * math.pi / 2) ** 0.7
        return p + (np.sin(a) * r)[..., None] * right + (np.cos(a) * r)[..., None] * up + m * h[..., None]

    star = Sheet(plush, (10, 2), None, col=1, shade=lambda q: 1.03 - 0.26 * np.exp(-q.v / 0.10) + 0.03 * st(0.4, 1, q.v), steps=[0, 0.35, 1.0], bones=lambda q: trunk(Under(skin.lay(q.P)), HEM), name="star", fine=1.5)
    if star.normal(np.array([0.1]), np.array([0.6]), raw=True)[0] @ m < 0:
        star.out = -star.out

    body_ = top.trunk(HEM, col=color, shade=body, far=(far_i, far_j), name="trunk")
    body_.hole = body_.hole + [(26, 28, n + 7, top.rows - 1), (0, 2, n + 7, top.rows - 1), (19, 26, n + 8, top.rows - 1), (2, 9, n + 8, top.rows - 1)]
    sheets = [
        body_,
        top.sleeve(shade=arm, col=on_sleeve, far=(far_a, far_t), name="sleeve"),
        edge_of_neck(neck, half=76, n=11, col=3),
        collar_,
        small,
        star,
    ] + [button(top, x, y, r=0.0100, thick=0.0042, col=2, far=False, hem=HEM) for x, y in BUTTONS]
    # from afar the print would be gone: eight little stars, each a square on its corner
    for x, y, z, r in ((-0.090, 0.870, -1, 0.013), (0.072, 0.905, -1, 0.013), (-0.066, 0.768, -1, 0.011), (0.088, 0.792, -1, 0.013), (-0.066, 0.985, 1, 0.013), (0.052, 0.930, 1, 0.013), (-0.040, 0.835, 1, 0.013), (0.080, 0.775, 1, 0.011)):
        o, w = [a[0] for a in skin.lay(np.array([[x, y, 0.12 * z]]), 0.004, both=True)]
        high = unit(np.array([0, 1.0, 0]) - w * w[1])
        side = np.cross(high, w)
        quad = Patch(np.array([[o - side * r, o - high * r], [o + high * r, o + side * r]]), col=1, bones=lambda q: trunk(q, HEM), far=([0, 1], [0, 1]), weld=False, name="star from afar")
        a = quad.G
        quad.out = 1 if np.cross(a[1, 0] - a[0, 0], a[0, 1] - a[0, 0]) @ w > 0 else -1
        quad.near, quad.fine = Hidden(quad.near), 0.3
        sheets.append(quad)
    save(folder, "top_pajama", sheets, ["cloth", "acc", "acc2"], rest="#fffdf8", hem=dict(y=HEM, rx=0.130, rz=0.106, cz=-0.006), stand=1)


if __name__ == "__main__":
    run({"top_pajama": make})
