"""えのぐスモック: a painter's smock. Wide from a yoke down to the upper thigh, a small round collar, cuffs and a large front pocket in the second colour, sleeves gathered at the wrist, clean dabs of paint, a brush in the pocket.
Its lower part hangs on the skirt bones: it goes with the thighs and lies on the lap on a chair (ffSkirt in js/people/look.js), over trousers and over a skirt.
python top_smock.py <parts folder>"""
from common.long import CREASE, armside, beside
from common.sewn import *

mm = 1e-3
LOW, WAIST = 0.620, 0.738  # its edge; from here down it is cloth over the lap
YOKE = 1.028
POCKET = (0.0, 0.856, 0.152, 0.088)  # above the crease of the lap (y .80), else the cloth comes through it on a chair
BUTTONS = [(0.0, 1.072), (0.0, 1.044)]


def wide(th, y):
    """a bell: wider than the skirts of the wardrobe at every height below the waist"""
    front = np.interp(y, [0.62, 0.69, 0.75, 0.80, 0.85, 0.90, 0.95], [168, 162, 156, 151, 146, 142, 139])
    side = np.interp(y, [0.62, 0.65, 0.69, 0.75, 0.80, 0.85, 0.90, 0.94], [212, 205, 194, 176, 162, 149, 136, 127])
    back = np.interp(y, [0.62, 0.65, 0.69, 0.75, 0.80, 0.85, 0.90, 0.94], [186, 178, 166, 148, 132, 117, 104, 95])
    c = np.cos(np.radians(th))
    want = np.where(c > 0, side + (front - side) * c**2, side + (back - side) * c**2) * mm
    want = want + 5 * mm * np.sin(np.radians(2 * th)) ** 2 * np.where(c > 0, 1, 0.8)
    # soft folds that begin below the yoke
    want = want + np.interp(y, [0.62, 0.75, 0.86, 0.94], [6.5, 4.6, 2.2, 0]) * mm * np.cos(np.radians(7 * th + 188))
    return (want - measured("slim", th, y)) * (1 - st(0.93, 0.985, y))


def neck(a):
    a = np.asarray(a, float)
    r = np.interp(a, [0, 45, 90, 180], [52, 54, 55, 53]) * mm
    y = soft(np.array([1101.5, 1106, 1122, 1143, 1149.5, 1152, 1152.5])[:, None] * mm)(a / 30)[:, 0]
    return np.stack([np.sin(np.radians(a)) * r, y, 0.0284 - np.cos(np.radians(a)) * r], 1)


def bones(q, low=None):
    """above the waist as every top, below it on the skirt bones like the skirts"""
    b = trunk(q, 0.45, coat=0.0, arms=low)
    s = np.maximum(1 - st(0.640, 0.725, q.y), 0.04 * (q.y < WAIST + 0.075))
    r = st(-0.055, 0.055, q.x)
    h = b["hips"]
    return {**b, "hips": h * (1 - s), "skirtR": h * s * r, "skirtL": h * s * (1 - r)}


# ---- the round collar: angle on the neckline, place on its edge ----
LEAF = np.array([
    (0, 0, 1.0940, -0.080), (6, 0.0105, 1.0785, -0.087), (12, 0.0230, 1.0685, -0.092), (20, 0.0385, 1.0640, -0.092), (31, 0.0550, 1.0665, -0.084), (45, 0.0705, 1.0775, -0.070), (62, 0.0850, 1.0970, -0.044),
    (78, 0.0945, 1.1160, -0.018), (92, 0.0980, 1.1290, 0.010), (107, 0.0960, 1.1330, 0.035), (122, 0.0875, 1.1280, 0.058), (137, 0.0730, 1.1210, 0.077), (152, 0.0530, 1.1160, 0.090), (166, 0.0275, 1.1130, 0.098), (180, 0, 1.1120, 0.100),
])


def blob(x, y, r, turn):
    """a clean dab of paint: a soft round spot with a drop beside it"""
    a = np.arctan2(y, x) + math.radians(turn)
    d = np.hypot(x, y)
    edge = r * (0.86 + 0.050 * np.sin(3 * a + 0.4) + 0.050 * np.sin(2 * a + 2.0) + 0.030 * np.sin(5 * a))
    t = math.radians(turn * 1.7 + 40)
    drop = np.hypot(x - 1.22 * r * math.cos(t), y - 1.22 * r * math.sin(t)) < 0.17 * r
    return (d < edge) | drop


def make(folder):
    ys = [LOW - 0.0008, LOW + 0.0012, 0.648, 0.676, 0.702, 0.735, 0.775, 0.798, 0.820, 0.842, 0.865, 0.885, 0.905, 0.940]  # close behind the pocket: there the body bends at a desk
    ts = [0.014, 0.032, 0.055, 0.090, 0.125, 0.158, 0.184, 0.2003, 0.217, 0.245, 0.280, 0.310, 0.332, 0.345, 0.349]
    full = np.interp(ts, [0, 0.05, 0.15, 0.25, 0.31, 0.332, 0.345, 0.349], np.array([0, 2.5, 4.5, 7.0, 9.5, 7.0, -1.5, -7.0]) * mm)
    top = Top(0.15, ys, ts, neck, out=wide, arm=lambda a, t: full[None] + 0 * a, light=0.9, hand=0.018)
    ease_front(top)
    n, skin = top.n, Skin(top)
    low = top.low
    mine = lambda q: bones(q, low)
    on_cloth = lambda q: mine(Under(skin.lay(q.P)))

    a, outer = LEAF[:, 0], LEAF[:, 1:]
    inner = neck(a) + [0, 0.004, 0]
    inner[[0, -1], 0] = 0
    v = np.array([0.18, 0.40, 0.62, 0.84, 1.0])
    h = np.array([5.6, 5.0, 4.6, 4.2, 3.6]) * mm + 0 * a[:, None]
    collar_ = flat_collar(skin, inner, outer, np.ones(len(a)), v, h, WAIST, low, col=1, shade=lambda q: -0.13 * bell(q.edge - 0.0046, 0.0008) - 0.30 * bell(q.x, 0.0009) * (q.z < 0) - 0.06 * bell(q.x, 0.006) * (q.z < 0), far=([0, 2, 4, 6, 8, 10, 12, 14], [2, 4, 7]), stand=0.003)
    big = pocket(skin, *POCKET, col=1, r=0.028, at=[0, 0.024, 0.085, 0.184, 0.5, 0.816, 0.915, 0.976, 1], thick=0.0062, stand=0.0092, hem=WAIST, bones=on_cloth, sag=0.004, stitch=0.12, edge=0.0042, lift=0.004, shade=lambda q, x, y: -0.12 * bell(POCKET[3] / 2 - y - 0.0125, 0.0009) + 0.03 * bell(x, 0.05), far=(3, 1))

    # ---- the dabs of paint ----
    def dab(x, y, r, turn, col, back=False, z=None):
        p, m = skin.lay(np.array([[x, y, z if z is not None else (0.16 if back else -0.17)]]), 0, both=True)
        return (p[0], m[0], r, turn, col, blob)

    dabs = Print([
        dab(-0.058, 0.962, 0.0100, 20, 2), dab(-0.078, 0.934, 0.0165, 130, 3), dab(-0.046, 0.916, 0.0080, 250, 1), dab(0.118, 0.934, 0.0095, 15, 1), dab(0.014, 0.752, 0.0085, 140, 2),
        dab(-0.112, 0.738, 0.0195, 70, 1), dab(-0.078, 0.696, 0.0120, 200, 2), dab(0.104, 0.752, 0.0175, 310, 3), dab(0.076, 0.676, 0.0105, 90, 2),
        dab(0.066, 0.862, 0.0185, 40, 3, True), dab(0.034, 0.826, 0.0100, 160, 2, True), dab(-0.078, 0.752, 0.0200, 280, 2, True), dab(-0.040, 0.716, 0.0120, 100, 1, True), dab(0.090, 0.688, 0.0150, 60, 1, True), dab(-0.072, 0.930, 0.0090, 200, 1, True),
        dab(0.176, 0.770, 0.0140, 10, 2, z=0.03), dab(-0.170, 0.790, 0.0130, 60, 3, z=0.03),
    ])
    S = Patch(top.S, loop=True)

    def on_arm_(i, t, r, turn, col):
        j = float(np.interp(t, ts, np.arange(1, len(ts) + 1)))
        p, c = S.on([i], [j])[0, 0], S.on(np.arange(20), [j])[:, 0].mean(0)
        d = unit(FORE if t > LONG else UPPER)
        return (p, unit((p - c) - d * ((p - c) @ d)), r, turn, col, blob)

    arm_dabs = Print([on_arm_(11.5, 0.262, 0.0150, 30, 2), on_arm_(13.2, 0.296, 0.0100, 200, 1), on_arm_(7.5, 0.120, 0.0125, 120, 3), on_arm_(5.0, 0.240, 0.0120, 80, 3)])

    def close(q):
        k = 1 + seam(q.off, 0.22, 0.0013, 0.08, 0.006)
        return k - 0.15 * np.exp(-np.linalg.norm((np.stack([np.abs(q.x), q.y, q.z], -1) - [0.131, 0.968, 0.020]) * [1, 0.7, 0.6], axis=-1) / 0.022)

    def body(q):
        k = close(q) + under(q, collar_, deep=0.20, inner=0) + ring(q, BUTTONS, 0.0088) + beside(q)
        front = q.z < 0
        th = np.degrees(np.arctan2(q.x, -(q.z - 0.01)))
        # the yoke: a seam from arm to arm, below it the cloth is gathered
        line = YOKE + np.where(front, 0, 0.008) - 0.004 * np.cos(np.radians(th)) ** 2
        d = line - q.y
        k = k + seam(d, 0.26, 0.0012, 0.05, 0.004) - 0.09 * np.exp(-np.maximum(d, 0) / 0.012) * (d > 0)
        rnd = np.random.default_rng(12)
        x0 = np.linspace(-0.118, 0.118, 15)
        for back in (0, 1):
            for m_, x in enumerate(x0 + rnd.uniform(-0.0035, 0.0035, 15)):
                long = rnd.uniform(0.075, 0.125) if m_ % 3 == 1 else rnd.uniform(0.022, 0.050)
                k = k - np.where((front != bool(back)) & (d > 0), rnd.uniform(0.085, 0.125) * bell(q.x - x * (1 + 1.2 * np.maximum(d, 0)), 0.0019 + 0.055 * np.clip(d, 0, 0.12)) * st(long, 0.0, d), 0)
        # the long soft folds, dark in the hollows
        k = k - 0.105 * st(0.94, 0.78, q.y) * st(0.35, -1, np.cos(np.radians(7 * th + 188))) + 0.035 * st(0.94, 0.80, q.y) * st(0.4, 1, np.cos(np.radians(7 * th + 188)))
        k = k + near(q, big.line, 0.18, 0.0045)
        # the short opening in front
        k = k + np.where(front & (q.y > line) & (q.y < 1.094), seam(q.x - 0.0115, 0.18, 0.0010, 0.05, 0.004), 0)
        return k + seam(q.y - LOW - 0.016, 0.14, 0.0010, 0.03, 0.004) - 0.18 * (q.j < 0.6)

    def arm(q):
        t = along(q.P)
        k = close(q) + armside(q) - 0.10 * st(112, 170, np.abs(q.a)) + arm_folds(q, "soft", 0.95) - 0.30 * st(12.9, 14.0, q.j)
        # gathered into the cuff
        for b, w in ((-150, 0.08), (-118, 0.10), (-84, 0.08), (-52, 0.10), (-20, 0.09), (12, 0.10), (44, 0.09), (78, 0.10), (112, 0.08), (146, 0.09)):
            k = k - w * bell((q.a - b) / 360 * 0.26 + 0.08 * (0.342 - t), 0.0040) * st(0.292, 0.334, t)
        return k

    # ---- the brush in the pocket ----
    foot, m = skin.lay(np.array([[0.036, POCKET[1] + POCKET[3] / 2 - 0.022, -0.17]]), 0, both=True)
    foot, m = foot[0], unit(m[0])
    lean = math.radians(13)
    up = unit(np.array([math.sin(lean), math.cos(lean), 0]) - m * (m @ np.array([math.sin(lean), math.cos(lean), 0])))
    side = unit(np.cross(up, m))
    AT = np.array([0, 0.40, 0.44, 0.58, 0.62, 0.75, 0.88, 1.0])  # handle, ferrule, hair
    WIDE = np.array([3.4, 3.7, 4.6, 5.0, 6.0, 7.0, 5.0, 0.4]) * mm

    def tool(u, v):
        c, v = np.asarray(u, float) * TAU, np.asarray(v, float)
        r = np.interp(v, AT, WIDE)
        p = foot + (v * 0.090)[..., None] * up + (np.interp(v, [0, 0.27, 0.50, 1], [-0.4, 3.4, 6.4, 7.6]) * mm)[..., None] * m
        return p + (np.cos(c) * r)[..., None] * side + (np.sin(c) * r * 0.8)[..., None] * m

    brush_ = Sheet(tool, (6, 7), None, col=lambda q: np.where(q.v < 0.42, 3, np.where(q.v < 0.60, 0, 2)), shade=lambda q: 1.0 - 0.12 * (q.v < 0.42) - 0.22 * bell(q.v - 0.42, 0.012) - 0.24 * bell(q.v - 0.60, 0.012) - 0.12 * st(0.3, -1, np.sin(q.u * TAU)) - 0.08 * bell(q.v - 0.80, 0.05), steps=list(AT), bones=on_cloth, name="brush", fine=1.4)
    if brush_.normal(np.array([0.25]), np.array([0.5]), raw=True)[0] @ m < 0:
        brush_.out = -brush_.out

    # its inner side: closes the smock from below
    def inside(u, v):
        p = np.stack([np.interp(u, np.linspace(0, 1, len(top.G)), top.G[:, 0, k]) for k in range(3)], -1)
        q = np.stack([p[..., 0] * 0.55, np.full(np.shape(u), 0.700), p[..., 2] * 0.50 + 0.004], -1)
        return p + (q - p) * np.asarray(v, float)[..., None]

    lining = Sheet(inside, (28, 1), None, col=0, shade=lambda q: 0.80 - 0.22 * q.v, bones=mine, name="lining", fine=0.35)
    if lining.normal(np.array([0.5]), np.array([0.5]), raw=True)[0][1] > 0:
        lining.out = -lining.out

    far_i = [0, 2, 4, 6, 9, 11.5, 14, 16.5, 19, 22, 24, 26, 28]
    body_ = top.trunk(WAIST, col=lambda q: dabs(q), shade=body, far=(far_i, [0, 2, 4, 7, n, n + 2, n + 4, n + 6, n + 9]), name="trunk")
    body_.bones = mine
    body_.hole = body_.hole + [(26, 28, n + 7, top.rows - 1), (0, 2, n + 7, top.rows - 1), (19, 26, n + 8, top.rows - 1), (2, 9, n + 8, top.rows - 1)]
    sheets = [
        body_,
        top.sleeve(shade=arm, col=lambda q: arm_dabs(q), far=(np.arange(0, 21, 2), [0, 6, 11, 13, 15]), name="sleeve"),
        sewn_cuff(0.341, 0.3875, r=1.0, col=1),
        collar_,
        big,
        brush_,
        lining,
    ] + [button(top, x, y, r=0.0088, thick=0.0040, col=2, far=False, hem=WAIST, n=10) for x, y in BUTTONS]
    save(folder, "top_smock", sheets, ["cloth", "acc", "acc2"], rest="#ffd35c", hem=dict(y=CREASE, rx=0.178, rz=0.155, cz=0.004, low=0.660), stand=1)


if __name__ == "__main__":
    run({"top_smock": make})
