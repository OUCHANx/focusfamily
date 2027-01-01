"""シンプルパーカー: a soft body that falls over a ribbed band, wide sleeves with ribbed cuffs, a hood that lies on the back, one pocket in front, two cords.
python top_plain.py <parts folder>"""
from common.cloth import *

HEM, BAND = 0.681, 0.748
mm = 1e-3

# the hood: angles round the neck, metres from its middle, heights (each line = one of the eight places)
AT = [0, 18, 40, 62, 85, 108, 132, 156, 180]
FAR = np.array([[45, 45, 45, 45, 45, 45, 45, 45, 45], [64, 68, 75, 79, 79, 77, 77, 80, 83], [82, 88, 98, 102, 99, 97, 100, 106, 110], [98, 104, 112, 118, 121, 123, 122, 123, 125], [106, 112, 118, 125, 134, 139, 134, 130, 132], [108, 114, 119, 124, 133, 137, 128, 120, 121], [104, 109, 113, 117, 125, 128, 114, 101, 98], [96, 100, 104, 108, 115, 116, 98, 80, 74]]).T * mm
UP = np.array([[1104, 1106, 1110, 1115, 1119, 1122, 1124, 1126, 1127], [1102, 1108, 1119, 1132, 1142, 1147, 1147, 1145, 1144], [1106, 1118, 1135, 1156, 1168, 1174, 1174, 1171, 1169], [1097, 1110, 1127, 1144, 1154, 1156, 1150, 1140, 1135], [1085, 1094, 1110, 1124, 1130, 1122, 1102, 1086, 1080], [1073, 1082, 1098, 1112, 1118, 1106, 1076, 1053, 1043], [1066, 1075, 1092, 1107, 1113, 1100, 1069, 1045, 1034], [1070, 1080, 1098, 1113, 1118, 1106, 1077, 1054, 1044]]).T * mm
HOOD = Hood(AT, FAR, UP)


def over(th, y):
    """the cloth falls over the band: tucked in below, fullest two centimetres above it; straight down behind"""
    return np.interp(y, [0.742, 0.748, 0.756, 0.768, 0.79, 0.82], np.array([-5, 3, 6, 4, 1, 0]) * mm) + st(105, 165, th) * (9 * bell(y - 0.885, 0.05) - 4 * bell(y - 0.785, 0.03) + 2 * st(0.95, 1.02, y)) * mm


def neck(a):
    """where the cloth goes under the hood"""
    r = np.interp(a, [0, 90, 180], [84, 88, 74]) * mm
    return np.stack([np.sin(np.radians(a)) * r, np.interp(a, [0, 40, 90, 140, 180], [1.086, 1.106, 1.136, 1.120, 1.110]), 0.0284 - np.cos(np.radians(a)) * r], 1)


def close(q):
    """what lies near: the hood on the shoulders and on the back, the hollow under the arm"""
    hollow = (np.stack([np.abs(q.x), q.y, q.z], -1) - [0.140, 0.940, 0.020]) * [1, 0.8, 0.6]
    return 1 + HOOD.under(q) - 0.15 * np.exp(-np.linalg.norm(hollow, axis=-1) / 0.020)


def body(q):
    k, front = close(q), q.z < 0.02
    # small soft folds hang over the band
    k = k - 0.20 * np.exp(-np.maximum(q.y - BAND, 0) / 0.006)
    for x, h, d, back in ((-0.105, 0.030, 0.07, 0), (-0.052, 0.022, 0.05, 0), (0.018, 0.020, 0.045, 0), (0.066, 0.028, 0.06, 0), (0.112, 0.036, 0.07, 0), (-0.085, 0.040, 0.07, 1), (-0.030, 0.026, 0.05, 1), (0.036, 0.034, 0.06, 1), (0.092, 0.030, 0.07, 1)):
        s = np.sign(x)
        k = k + np.where(front != bool(back), fold(q.x, q.y, [(x, 0.744), (x + 0.004 * s, 0.744 + h * 0.6), (x + 0.012 * s, 0.744 + h * 1.5)], 0.007, d, ends=(0.05, 0.6)), 0)
    # long and calm ones from under the arm down over the side of the chest and of the back
    for s, back, d in ((-1, 0, 0.050), (1, 0, 0.042), (-1, 1, 0.050), (1, 1, 0.055)):
        k = k + np.where(front != bool(back), fold(q.x, q.y, [(s * 0.128, 0.960), (s * 0.104, 0.915), (s * 0.094, 0.860), (s * 0.098, 0.810)], 0.010, d, light=0.6 * s, ends=(0.2, 0.7)), 0)
    # the pocket lies on it
    return k - np.where(front, 0.13 * np.exp(-np.maximum(outside(q.x, q.y), 0) / 0.006), 0)


def arm(q):
    k = close(q) - 0.10 * st(110, 170, np.abs(q.a)) - 0.16 * np.exp(-np.maximum(0.335 - along(q.P), 0) / 0.007)
    # the seam where the sleeve begins: a hand below the shoulder, towards the hollow of the arm lower
    k = k + seam((-along(q.P) + 0.046 + 0.050 * (1 - np.cos(np.radians(q.a))) / 2) * 0.94, 0.20, 0.0019, 0.06, 0.007) * st(176, 160, np.abs(q.a))
    return k + arm_folds(q, "soft")


# ---- the pocket: wide below, cut slanting for the hands ----
P0, P1, WIDE, NARROW, BEND = 0.758, 0.850, 0.090, 0.056, 0.28


def half(v):
    return np.interp(v, [0, BEND, 1], [WIDE, WIDE, NARROW])


def outside(x, y):
    """metres outside of the outline of the pocket (< 0 inside)"""
    v = (y - P0) / (P1 - P0)
    slope = (WIDE - NARROW) / ((1 - BEND) * (P1 - P0))
    side = np.maximum(np.abs(x) - WIDE, (np.abs(x) - half(np.clip(v, 0, 1))) / np.where(v > BEND, math.hypot(1, slope), 1))
    return np.maximum(side, np.maximum(P0 - y, y - P1))


def pocket(top):
    def f(u, v):
        u, v = np.asarray(u, float), np.asarray(v, float)
        p, n = top.place((2 * u - 1) * half(v), P0 + (P1 - P0) * v)
        e = np.minimum(1 - np.abs(2 * u - 1), 0.12) / 0.12
        return p + n * ((1.2 + 2.6 * np.clip(e, 0, 1) ** 0.5 * st(-0.02, 0.10, v) * st(1.02, 0.90, v)) * mm)[..., None]

    def shade(q):
        d = -outside(q.x, q.y)
        k = 1.04 - 0.26 * bell(d, 0.0013) - 0.05 * np.exp(-np.maximum(d, 0) / 0.004)
        # the sewn line beside the opening and along the top
        k = k + np.where(q.v > BEND, seam(d - 0.0085, 0.10, 0.0009, 0.02, 0.003), seam(d - 0.004, 0.08, 0.0008, 0, 0.003))
        # it hangs a little: two soft folds
        return k + fold(q.x, q.y, [(-0.045, 0.846), (-0.040, 0.815), (-0.020, 0.790)], 0.009, 0.05) + fold(q.x, q.y, [(0.030, 0.762), (0.036, 0.785), (0.050, 0.806)], 0.008, 0.05, ends=(0.1, 0.6))

    return Sheet(f, (8, 4), None, 0, shade, out=-1, name="pocket", steps=[0, BEND, 0.52, 0.76, 1], bones=lambda q: trunk(q, HEM))


def make(folder):
    ys, ts = [0.742, 0.748, 0.757, 0.775, 0.80, 0.835, 0.87, 0.905], [0.014, 0.032, 0.06, 0.09, 0.12, 0.15, 0.178, 0.2003, 0.222, 0.25, 0.28, 0.305, 0.322, 0.335]
    top = Top(1.0, ys, ts, neck, out=over, yoke=1, light=0.75, hand=0.016)
    n = top.n
    sheets = [
        top.trunk(HEM, shade=body, far=([0, 2.5, 5, 7, 9, 11.5, 14, 16.5, 19, 21, 23, 25.5, 28], [0, 3, n, n + 2, n + 4, n + 6, n + 7]), name="trunk"),
        top.sleeve(shade=arm, far=(np.arange(0, 21, 2), [0, 5, 9, 12, 14]), name="sleeve"),
        ribbed(top, HEM, BAND),
        ribbed_cuff(),
        HOOD.sheet(),
        neckband([0.051, 0.0495, 0.046, 0.044], [1.096, 1.119, 1.1215, 1.116]),
        pocket(top),
        cord(top, [0.031, 0.0325, 0.034, 0.0345, 0.0335], [1.086, 1.072, 1.045, 1.015, 0.988], start=[[0.030, 1.086, -0.0768], [0.0318, 1.070, -0.0858]]),
    ]
    save(folder, "top_plain", sheets, ["cloth", "acc", None], rest="#fcfbf9", hem=dict(y=0.690, rx=0.120, rz=0.098, cz=-0.014), lap=1)  # y a little above the real edge: lower, and the thighs come through a skirt on a chair


if __name__ == "__main__":
    run({"top_plain": make})
