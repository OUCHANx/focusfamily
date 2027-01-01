"""レインコート: smooth and wide from the shoulders to above the knee, like a bell with soft waves. Four large white buttons, a small collar that falls over, a hood with a coloured lining that lies under it on the back, two slanting flaps, a line round the hem and round the cuffs, a painted shine. It goes with headwear_rainhood.
python top_raincoat.py <parts folder>"""
from common.long import *

LOW = 0.488
#        height front side behind (mm from the axis)
FORM = [(0.488, 186, 243, 216), (0.55, 181, 231, 203), (0.60, 177, 221, 192), (0.65, 172, 210, 180), (0.69, 168, 200, 169), (0.75, 161, 184, 152), (0.80, 155, 170, 138), (0.85, 149, 157, 124), (0.90, 143, 145, 111), (0.945, 139, 135, 101)]
BUTTONS = [(0.0, y) for y in (1.018, 0.944, 0.870, 0.796)]
R = 0.0165
EDGE = 0.030
LINE = (0.516, 0.5325)
CUFF = (0.330, 0.344)
FX, FY, FW, FH = 0.118, 0.690, 0.104, 0.036  # the flaps, metres round the trunk

# the hood under the collar: its ends vanish under it beside the neck
AT = [54, 70, 88, 108, 132, 156, 180]
FAR = np.array([[60, 69, 79, 87, 91, 91, 88, 84], [60, 73, 87, 97, 104, 105, 100, 92], [60, 77, 99, 114, 125, 127, 119, 107], [60, 78, 104, 126, 142, 142, 130, 114], [60, 80, 110, 131, 146, 142, 124, 102], [60, 82, 116, 135, 147, 138, 114, 86], [60, 84, 119, 137, 147, 136, 109, 80]]) * mm
UP = np.array([[1102, 1106, 1108, 1101, 1091, 1084, 1082, 1087], [1107, 1114, 1119, 1113, 1101, 1092, 1088, 1094], [1114, 1127, 1138, 1131, 1111, 1095, 1090, 1099], [1119, 1132, 1148, 1138, 1108, 1087, 1081, 1093], [1121, 1132, 1149, 1133, 1090, 1066, 1057, 1068], [1123, 1131, 1148, 1126, 1075, 1048, 1040, 1052], [1124, 1130, 1147, 1122, 1068, 1040, 1032, 1044]]) * mm
HOOD = BackHood(AT, FAR, UP)
#         upper edge: angle, from the neck, height; outer edge: angle, from the neck. In front a round leaf
COLLAR = [(3, 0.0545, 1.1075, 13, 0.0900), (8, 0.0546, 1.1090, 17.5, 0.1030), (13, 0.0548, 1.1108, 23.5, 0.1100), (19, 0.0550, 1.1133, 30.5, 0.1118), (27, 0.0553, 1.1168, 39, 0.1090), (38, 0.0557, 1.1222, 48.5, 0.1035), (52, 0.0561, 1.1300, 59, 0.0980), (68, 0.0567, 1.1385, 71, 0.0930), (88, 0.0573, 1.1460, 89, 0.0885), (110, 0.0578, 1.1510, 110, 0.0850), (133, 0.0582, 1.1540, 133, 0.0830), (156, 0.0584, 1.1555, 156, 0.0820), (180, 0.0584, 1.1560, 180, 0.0820)]


def neck(a):
    a = np.asarray(a, float)
    r = np.interp(a, [0, 45, 90, 180], [52, 54, 55, 53]) * mm
    y = knots(7, a / 30) @ (np.array([1101.5, 1106, 1122, 1143, 1149.5, 1152, 1152.5]) * mm)
    return np.stack([np.sin(np.radians(a)) * r, y, 0.0284 - np.cos(np.radians(a)) * r], 1)


WAVES, TURN = 8, 200


def folds(th, y):
    """the bell hangs in soft waves, none beside the buttons"""
    k = np.interp(y, [0.488, 0.60, 0.72, 0.84, 0.90], [7.0, 5.0, 2.6, 0.7, 0])
    return k * np.cos(np.radians(WAVES * th + TURN)) * st(12, 40, th)


def shine(q, line, drop):
    """a stroke of light and a drop below it"""
    return gloss(q.x, q.y, line, 0.0075, 0.13) + 0.13 * st(1.1, 0.8, np.hypot((q.x - drop[0]) / 0.0046, (q.y - drop[1]) / 0.0070))


FAR_I = [0, 2.2, 5, 7, 9, 10.1, 12.1, 14, 15.9, 17.9, 19, 21, 23, 25.8, 28]


def under_button(q):
    """no shadow where the button hides it: the far form takes its colours from there"""
    return st(0.55, 0.85, np.sqrt(np.min([(q.x - x) ** 2 + (q.y - y) ** 2 for x, y in BUTTONS], axis=0)) / R)


def make(folder):
    ys = [LOW - 0.0008, LOW + 0.0014, LINE[0], LINE[1], 0.580, 0.614, 0.648, 0.682, 0.712, 0.745, 0.785, 0.845, 0.900]  # below .73 as in the duffle coat: between the rows of the skirt
    ts = [0.014, 0.032, 0.060, 0.096, 0.132, 0.164, 0.184, 0.2003, 0.217, 0.244, 0.284, 0.330, 0.3625, 0.3645, 0.358]
    wide = lambda a, t: np.interp(t, [0, 0.05, 0.12, 0.20, 0.28, 0.33, 0.3625, 0.3645], np.array([1.0, 4.0, 6.0, 7.0, 9.0, 10.5, 11.5, 10.5]) * mm)
    top = Top(0.0, ys, ts, neck, out=outline(FORM, folds=folds), arm=wide, yoke=3, lift=(0.0010, 0.0030), light=0.75, hand=0.010)
    slope(top)
    S = top.S
    m = S[:-1, -1].mean(0)
    S[:, -1] = m + (S[:, -1] - m) * 0.86
    n, low = top.n, top.low
    mine = lambda q: hang(q, arms=low)
    cloth = Cloth(top)
    collar_ = fall_collar(cloth, COLLAR, hood=HOOD, near=[0, 0.7, 1.4, 2.1, 2.8, 3.6, 4.5, 5.6, 6.8, 8.2, 9.6, 11, 12], shade=lambda q: 0.13 * bell(q.j - 4.7, 0.40) * bell(np.abs(q.x) - 0.064, 0.022) * (q.z < 0.02))

    def close(q):
        k = 1 + HOOD.under(q) * 0.8 + under_collar(q, collar_)
        k = k - 0.15 * np.exp(-np.linalg.norm((np.stack([np.abs(q.x), q.y, q.z], -1) - [0.133, 0.955, 0.020]) * [1, 0.7, 0.6], axis=-1) / 0.022)
        return k

    def body(q):
        front = q.z < 0
        a, th = arc(q), np.degrees(np.arctan2(np.abs(q.x), -(q.z - 0.01)))
        k = close(q) + ring(q, BUTTONS, R) * under_button(q) + beside(q)
        # the edge in front
        d = q.x - EDGE
        k = k - np.where(front & (q.y < 1.10), 0.34 * bell(d - 0.0006, 0.0013) + np.where(d > 0, 0.13 * np.exp(-np.maximum(d, 0) / 0.006), 0) - 0.05 * bell(d + 0.0045, 0.002) + 0.11 * bell(d + 0.0090, 0.0008), 0)
        # the waves: dark in the hollows, a clear shine beside the ridges
        w = np.cos(np.radians(WAVES * th + TURN)) * st(12, 40, th)
        deep = st(0.90, 0.60, q.y)
        k = k - 0.10 * deep * st(0.2, -1, w)
        x = np.mod(WAVES * th + TURN + 34 + 180, 360) - 180
        k = k + 0.125 * st(15, 9, np.abs(x)) * st(24, 46, th) * st(0.800, 0.755, q.y) * st(0.545, 0.590, q.y)
        # the flaps lie slanting
        for s in (-1, 1):
            f, u, v = box(a, q.y, s * FX, FY, FW, FH, 0.012, -s * 13)
            k = k + np.where(front | (np.abs(q.x) > 0.1), -0.33 * bell(f, 0.0013) - np.where(f > 0, 0.20 * np.exp(-np.maximum(f, 0) / 0.0070) * np.where(v < 0, 1.0, 0.35), 0) - 0.11 * bell(f + 0.0058, 0.0008) + 0.05 * (f < 0) + 0.10 * st(0.0016, 0.0008, np.abs(v - 0.0055)) * (np.abs(u + s * 0.012) < 0.022), 0)
        # behind: one seam
        k = k + np.where(q.z > 0.02, seam(q.x, 0.20, 0.0012, 0.05, 0.006), 0)
        # shine on the breast and on the shoulder blades
        for s in (-1, 1):
            k = k + np.where(front, shine(q, [(s * 0.100, 1.005), (s * 0.090, 0.960), (s * 0.087, 0.905)], (s * 0.088, 0.884)), shine(q, [(s * 0.090, 0.990), (s * 0.082, 0.940), (s * 0.084, 0.885)], (s * 0.086, 0.862)))
        # the line round the hem, the sewn edge
        return k - sum(0.14 * bell(q.y - e, 0.0010) for e in LINE) - 0.10 * bell(q.y - LOW - 0.0105, 0.0009) - 0.20 * (q.j < 0.6)

    def arm(q):
        t = along(q.P)
        k = close(q) + armside(q) - 0.10 * st(115, 170, np.abs(q.a)) - 0.30 * st(len(ts) - 0.9, len(ts) - 0.2, q.j)
        k = k + arm_folds(q, "soft", 0.8)
        x = q.a / 360 * 0.34
        # shine along the outer side: above the elbow and below it
        k = k + gloss(x, -t, [(0.026, -0.050), (0.030, -0.100), (0.022, -0.158)], 0.0075, 0.13) + gloss(x, -t, [(0.014, -0.236), (0.022, -0.275), (0.020, -0.318)], 0.0065, 0.12)
        return k - sum(0.14 * bell(t - e, 0.0010) for e in CUFF) - 0.10 * bell(t - 0.3570, 0.0009)

    hood = HOOD.sheet(lambda q: np.where(q.j < 2.0, 2, 0))
    plain = hood.shade
    hood.shade = lambda q: plain(q) + sum(gloss(q.r, q.s - HOOD.edge, [(s * 0.060, 0.030), (s * 0.092, 0.036), (s * 0.128, 0.034)], 0.0070, 0.12) for s in (-1, 1)) + np.where(q.j < 2, 0.10, 0)
    trunk_ = top.trunk(WAIST, shade=body, col=lambda q: np.where((q.y > LINE[0]) & (q.y < LINE[1]), 2, 0), far=(FAR_I, [0, 3.9, 7.6, n, n + 2, n + 6, n + 9]), name="trunk")
    trunk_.bones = mine
    line = far_band(top, 0.510, 0.538, mine, FAR_I, [0, 3.9])
    cuff = wrist(0.0, 0.340, 0.379, r=(0.0375, 0.0345), col=3)
    sheets = [
        trunk_,
        line,
        closing(top, mine, shade=0.80),
        top.sleeve(shade=arm, col=lambda q: np.where((along(q.P) > CUFF[0]) & (along(q.P) < CUFF[1]), 2, 0), far=(np.linspace(0, 20, 9), [0, 5, 9, 13.5]), name="sleeve"),
        arm_band(top, 0.322, 0.350, col=2, step=2.5),
        cuff,
        hood,
        collar_,
        neckband([0.0500, 0.0490, 0.0455, 0.0435], [1.092, 1.1135, 1.1160, 1.110], higher=0.012),
        *[round_button(top, x, y, mine, r=R, n=12, holes=2) for x, y in BUTTONS],
    ]
    save(folder, "top_raincoat", sheets, ["cloth", "acc", "acc2"], rest="#fcfbf9", hem=dict(y=CREASE, rx=0.186, rz=0.158, cz=0.004, low=0.535))


if __name__ == "__main__":
    run({"top_raincoat": make})
