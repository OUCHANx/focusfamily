"""ダッフルコート: a warm coat of thick wool to the middle of the thigh. Three horn toggles with double cords, a hood on the back whose edge is turned out and shows its tartan lining, a curved yoke over shoulders and back, two large pockets with flaps, straps at the cuffs, a knitted neck and cuffs that look out.
python top_duffle.py <parts folder>"""
from common.long import *

LOW = 0.545
#        height front side behind (mm from the axis): boxy above, a little wider below than the skirts of the wardrobe
FORM = [(0.545, 175, 226, 200), (0.60, 172, 216, 190), (0.65, 168, 206, 179), (0.69, 164, 196, 168), (0.75, 158, 180, 151), (0.80, 153, 168, 137), (0.85, 148, 156, 123), (0.90, 141.5, 144, 110), (0.945, 138, 134, 100)]
TOGGLES = (0.998, 0.914, 0.830)
EDGE = 0.027  # the left side lies on the right one and ends here
TURN = 0.0165  # so much of the lining is turned out round the hood
PX, PY, PW, PH = 0.114, 0.695, 0.098, 0.118  # the pockets, metres round the trunk
FLAP = 0.036

# the hood: thick cloth, it falls open on the back
AT = [0, 18, 40, 62, 85, 108, 132, 156, 180]
FAR = np.array([[47, 47, 47, 47, 47, 47, 47, 47, 47], [66, 70, 77, 81, 82, 81, 82, 86, 89], [84, 91, 101, 107, 106, 105, 110, 118, 123], [100, 108, 117, 124, 129, 133, 135, 139, 142], [108, 115, 123, 131, 141, 149, 150, 149, 150], [110, 116, 123, 130, 140, 147, 145, 139, 138], [106, 111, 116, 121, 130, 134, 127, 115, 109], [98, 102, 106, 110, 117, 118, 104, 86, 80]]).T * mm
UP = np.array([[1104, 1106, 1110, 1115, 1119, 1122, 1124, 1126, 1127], [1102, 1108, 1119, 1131, 1140, 1144, 1143, 1141, 1140], [1105, 1118, 1137, 1157, 1168, 1173, 1171, 1167, 1165], [1096, 1110, 1128, 1146, 1156, 1157, 1149, 1138, 1132], [1083, 1093, 1110, 1125, 1129, 1119, 1100, 1082, 1073], [1071, 1081, 1097, 1111, 1113, 1099, 1075, 1052, 1041], [1064, 1073, 1090, 1105, 1108, 1092, 1064, 1041, 1030], [1068, 1078, 1096, 1111, 1115, 1102, 1075, 1053, 1043]]).T * mm
HOOD = Hood(AT, FAR, UP)


def neck(a):
    r = np.interp(a, [0, 90, 180], [84, 88, 74]) * mm
    return np.stack([np.sin(np.radians(a)) * r, np.interp(a, [0, 40, 90, 140, 180], [1.086, 1.106, 1.136, 1.120, 1.110]), 0.0284 - np.cos(np.radians(a)) * r], 1)


def folds(th, y):
    """thick cloth: three calm waves behind, one at each side"""
    k = np.interp(y, [0.545, 0.68, 0.82, 0.90], [4.6, 2.0, 0.4, 0])
    return k * np.cos(np.radians(5 * th + 180)) * np.interp(th, [0, 55, 80, 180], [0.15, 0.4, 1, 1])


def yoke(q):
    """metres above the lower edge of the yoke: nearly straight in front, one long curve behind"""
    x = np.abs(q.x)
    front = 1.036 - 0.018 * np.clip(x / 0.135, 0, 1.2) ** 1.6
    back = 0.948 + 0.030 * np.clip(x / 0.125, 0, 1.2) ** 2
    return q.y - np.where(q.z < 0.015, front, back)


def make(folder):
    ys = [LOW - 0.0008, LOW + 0.0014, 0.580, 0.614, 0.648, 0.682, 0.712, 0.745, 0.785, 0.830, 0.875, 0.915, 0.945]
    ts = [0.014, 0.032, 0.060, 0.096, 0.132, 0.164, 0.184, 0.2003, 0.217, 0.244, 0.284, 0.326, 0.3625, 0.3645, 0.360]
    thick = lambda a, t: np.interp(t, [0, 0.05, 0.20, 0.30, 0.345, 0.3625, 0.3645], np.array([2.0, 4.0, 5.0, 6.0, 6.5, 6.0, 5.0]) * mm)
    top = Top(0.0, ys, ts, neck, out=outline(FORM, folds=folds), arm=thick, yoke=1, lift=(0.0015, 0.004), light=0.85, hand=0.022)
    S = top.S
    m = S[:-1, -1].mean(0)
    S[:, -1] = m + (S[:, -1] - m) * 0.84
    n, low = top.n, top.low
    mine = lambda q: hang(q, arms=low)

    def close(q):
        k = 1 + HOOD.under(q) * np.where(q.z > 0.02, 1.0, 0.8) + seam(q.off, 0.26, 0.0014, 0.09, 0.006)
        return k - 0.16 * np.exp(-np.linalg.norm((np.stack([np.abs(q.x), q.y, q.z], -1) - [0.135, 0.955, 0.020]) * [1, 0.7, 0.6], axis=-1) / 0.022)

    def body(q):
        front = q.z < 0
        a = arc(q)
        k = close(q) + under_toggles(q, TOGGLES) + beside(q)
        # the edge in front: a firm fold of cloth, a sewn line beside it
        d = q.x - EDGE
        k = k - np.where(front & (q.y < 1.10), 0.36 * bell(d - 0.0006, 0.0014) + np.where(d > 0, 0.15 * np.exp(-np.maximum(d, 0) / 0.006), 0) - 0.05 * bell(d + 0.0040, 0.002) + 0.13 * bell(d + 0.0105, 0.0009), 0)
        # the yoke lies on the coat: a dark edge, shade below, a sewn line above
        e = yoke(q)
        k = k - 0.32 * bell(e + 0.0004, 0.0013) - 0.13 * np.exp(-np.maximum(-e, 0) / 0.007) * (e < 0) - 0.12 * bell(e - 0.0072, 0.0009) + 0.03 * (e > 0)
        # pockets with flaps
        for s in (-1, 1):
            o, u, v = box(a, q.y, s * PX, PY, PW, PH, 0.016, s * 4.5)
            f, _, w = box(u, v, 0, PH / 2 + 0.004, PW + 0.010, FLAP, 0.011)
            on_ = front | (np.abs(q.x) > 0.1)
            pocket = -0.30 * bell(o, 0.0013) - np.where(o > 0, 0.11 * np.exp(-np.maximum(o, 0) / 0.0055), 0) - 0.12 * bell(o + 0.0062, 0.0009) + 0.03 * (o < 0)
            flap = -0.34 * bell(f, 0.0014) - np.where((f > 0), 0.22 * np.exp(-np.maximum(f, 0) / 0.0075) * np.where(w < 0, 1.0, 0.4), 0) - 0.12 * bell(f + 0.0062, 0.0009) + 0.05 * (f < 0)
            k = k + np.where(on_, np.where(f < 0.0005, flap, pocket * (f > 0.0005) + flap), 0)
        # behind: the middle seam from the yoke down, open from the hip on
        v = 0.690
        k = k + np.where((q.z > 0.02) & (e < 0), seam(q.x, 0.24, 0.0012, 0.06, 0.007) * (q.y > v) - (q.y <= v) * (0.36 * bell(q.x - 0.0006, 0.0014) + np.where(q.x > 0, 0.16 * np.exp(-np.maximum(q.x, 0) / 0.008), 0) - 0.04 * bell(q.x + 0.005, 0.003)), 0)
        k = k - np.where((q.z > 0.02) & (q.x < 0) & (q.x > -0.016), 0.13 * bell(q.y - v - 0.5 * q.x, 0.0010), 0)
        # calm folds in thick cloth
        for s, back, pts, w, deep in (
            (1, False, [(0.128, 0.985), (0.112, 0.935), (0.108, 0.870), (0.112, 0.800)], 0.011, 0.085),
            (-1, False, [(-0.128, 0.985), (-0.112, 0.935), (-0.108, 0.870), (-0.112, 0.800)], 0.011, 0.085),
            (1, False, [(0.058, 0.760), (0.060, 0.680), (0.066, 0.570)], 0.010, 0.070),
            (-1, False, [(-0.040, 0.740), (-0.044, 0.660), (-0.052, 0.556)], 0.010, 0.065),
            (1, True, [(0.126, 0.985), (0.098, 0.930), (0.090, 0.850), (0.100, 0.760)], 0.012, 0.095),
            (-1, True, [(-0.126, 0.985), (-0.098, 0.930), (-0.090, 0.850), (-0.100, 0.760)], 0.012, 0.095),
            (1, True, [(0.074, 0.760), (0.092, 0.660), (0.108, 0.560)], 0.013, 0.095),
            (-1, True, [(-0.074, 0.760), (-0.092, 0.660), (-0.108, 0.560)], 0.013, 0.095),
        ):
            k = k + np.where((q.z > 0.02) == back, fold(q.x, q.y, pts, w, deep, light=0.6 * s, ends=(0.2, 0.7)), 0)
        # the sewn hem
        return k - 0.13 * bell(q.y - LOW - 0.0170, 0.0010) - 0.05 * bell(q.y - LOW - 0.003, 0.003) - 0.20 * (q.j < 0.6)

    def arm(q):
        t = along(q.P)
        k = close(q) + armside(q) - 0.10 * st(115, 170, np.abs(q.a)) - 0.30 * st(len(ts) - 0.9, len(ts) - 0.2, q.j)
        k = k + arm_folds(q, "firm", 0.9)
        # the shade under the strap, the sewn line at the end
        return k - 0.12 * bell(t - 0.3565, 0.0010) - 0.17 * np.exp(-np.maximum(np.abs(t - 0.3315) - 0.0095, 0) / 0.0035) * st(-168, -150, q.a) * st(62, 40, q.a)

    def lining(q):
        """the tartan runs round the opening and into the hood"""
        inside = q.s < HOOD.edge + TURN
        c, k = tartan(q.r, q.s - HOOD.edge - 0.0025)
        return np.where(inside[..., None], c, np.array([1.0, 0, 0])), np.where(inside, k, 0)

    hood = painted(HOOD.sheet(lambda q: lining(q)[0], name="hood"))
    hood.fine = 0.95
    plain = hood.shade
    hood.shade = lambda q: plain(q) + lining(q)[1] - 0.30 * bell(q.s - HOOD.edge - TURN - 0.0004, 0.0013) - 0.10 * np.exp(-np.maximum(q.s - HOOD.edge - TURN, 0) / 0.006) * (q.s > HOOD.edge + TURN)
    hood.far[1] = np.array([1, 3.1, 4, 6.0])

    trunk_ = top.trunk(WAIST, shade=body, far=([0, 2.2, 5, 7, 9, 10.1, 12.1, 14, 15.9, 17.9, 19, 21, 23, 25.8, 28], [0, 3.6, 8, n, n + 2, n + 6, n + 7]), name="trunk")
    trunk_.bones = mine
    cuff = ribbed_cuff(0.345, 0.385, col=1)
    cuff.near[0] = np.arange(0, 21, 1.25)
    band_ = strap(top, 0.3225, 0.3405, -160, 52)
    sheets = [
        trunk_,
        closing(top, mine, shade=0.78),
        top.sleeve(shade=arm, far=(np.arange(0, 21, 2), [0, 5, 9, 11, 13.5]), name="sleeve"),
        cuff,
        hood,
        neckband([0.0530, 0.0555, 0.0545, 0.0510, 0.0465], [1.088, 1.112, 1.127, 1.1325, 1.124], higher=0.013, col=1),
        band_,
        arm_button(top, 0.3315, 40, off=0.0026),
        *[s for y in TOGGLES for s in toggle(top, y, mine)],
    ]
    save(folder, "top_duffle", sheets, ["cloth", "acc", "acc2"], rest="#8a5a38", hem=dict(y=CREASE, rx=0.181, rz=0.156, cz=0.004, low=0.585))


if __name__ == "__main__":
    run({"top_duffle": make})
