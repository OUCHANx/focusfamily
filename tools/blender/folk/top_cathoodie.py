"""ねこみみパーカー: a round, soft hood on the back with two cat ears that stand off to both sides (pink inside), a light lining, cords that end in small balls, one paw print on the breast, a round pocket, ribbed band and cuffs.
python top_cathoodie.py <parts folder>"""
from common.hoods import *

HEM, BAND = 0.681, 0.748
mm = 1e-3

# the hood: fuller and rounder behind than the one of top_plain, like the back of a head
AT = [0, 18, 40, 62, 85, 108, 132, 156, 180]
FAR = np.array([[45, 45, 45, 45, 45, 45, 45, 45, 45], [64, 68, 75, 79, 79, 77, 77, 80, 83], [82, 88, 98, 103, 101, 99, 101, 107, 111], [98, 105, 114, 121, 125, 127, 127, 127, 128], [107, 113, 120, 128, 138, 144, 142, 138, 138], [109, 115, 121, 127, 137, 143, 139, 133, 132], [104, 109, 114, 119, 128, 132, 122, 110, 106], [96, 100, 104, 108, 115, 116, 100, 82, 76]]).T * mm
UP = np.array([[1104, 1106, 1110, 1115, 1119, 1122, 1124, 1126, 1127], [1102, 1108, 1119, 1132, 1142, 1147, 1147, 1145, 1144], [1104, 1117, 1135, 1157, 1169, 1175, 1175, 1172, 1170], [1095, 1109, 1127, 1145, 1155, 1157, 1152, 1143, 1139], [1083, 1093, 1110, 1125, 1129, 1118, 1098, 1082, 1077], [1071, 1081, 1097, 1111, 1114, 1097, 1067, 1048, 1041], [1064, 1073, 1090, 1105, 1109, 1091, 1056, 1036, 1031], [1070, 1080, 1098, 1113, 1118, 1106, 1070, 1044, 1034]]).T * mm
HOOD = Hood(AT, FAR, UP)
PAW = (0.0, 0.921, 0.070, 9)


def over(th, y):
    """the cloth falls over the band: tucked in below, fullest two centimetres above it"""
    return np.interp(y, [0.742, 0.748, 0.757, 0.770, 0.795, 0.83], np.array([-5, 3, 7, 6, 3, 0]) * mm) + st(105, 165, th) * (9 * bell(y - 0.885, 0.05) - 4 * bell(y - 0.785, 0.03) + 2 * st(0.95, 1.02, y)) * mm


def neck(a):
    """where the cloth goes under the hood"""
    r = np.interp(a, [0, 90, 180], [84, 88, 74]) * mm
    return np.stack([np.sin(np.radians(a)) * r, np.interp(a, [0, 40, 90, 140, 180], [1.086, 1.106, 1.136, 1.120, 1.110]), 0.0284 - np.cos(np.radians(a)) * r], 1)


def close(q):
    hollow = (np.stack([np.abs(q.x), q.y, q.z], -1) - [0.140, 0.940, 0.020]) * [1, 0.8, 0.6]
    return 1 + HOOD.under(q) - 0.15 * np.exp(-np.linalg.norm(hollow, axis=-1) / 0.020)


EDGE = 0.0038  # the light edge round the paw


def sign(q):
    d = np.where(q.z < 0.02, paw(q.x, q.y, *PAW), 1.0)
    return np.where(d < 0, 1, np.where(d < EDGE, 2, 0))


def body(q):
    k, front = close(q), q.z < 0.02
    k = k - 0.20 * np.exp(-np.maximum(q.y - BAND, 0) / 0.006)
    for x, h, d, back in ((-0.108, 0.034, 0.08, 0), (-0.060, 0.022, 0.05, 0), (0.026, 0.018, 0.045, 0), (0.072, 0.028, 0.06, 0), (0.114, 0.036, 0.07, 0), (-0.085, 0.040, 0.07, 1), (-0.030, 0.026, 0.05, 1), (0.036, 0.034, 0.06, 1), (0.092, 0.030, 0.07, 1)):
        s = np.sign(x)
        k = k + np.where(front != bool(back), fold(q.x, q.y, [(x, 0.744), (x + 0.004 * s, 0.744 + h * 0.6), (x + 0.012 * s, 0.744 + h * 1.5)], 0.007, d, ends=(0.05, 0.6)), 0)
    for s, back, d in ((-1, 0, 0.050), (1, 0, 0.042), (-1, 1, 0.050), (1, 1, 0.055)):
        k = k + np.where(front != bool(back), fold(q.x, q.y, [(s * 0.128, 0.960), (s * 0.106, 0.915), (s * 0.097, 0.860), (s * 0.100, 0.810)], 0.010, d, light=0.6 * s, ends=(0.2, 0.7)), 0)
    # the paw is sewn on: a fine dark line round it, the pads a little domed
    d = np.where(front, paw(q.x, q.y, *PAW), 1.0)
    k = k - 0.17 * bell(d - EDGE - 0.0009, 0.0012) - 0.06 * np.exp(-np.maximum(d - EDGE, 0) / 0.004) * (d > EDGE) - np.where(d < 0, 0.10 * np.exp(d / 0.0028) - 0.02, 0)
    # the pocket lies on it
    return k - np.where(front, 0.13 * np.exp(-np.maximum(outside(q.x, q.y), 0) / 0.006), 0)


def arm(q):
    k = close(q) - 0.10 * st(110, 170, np.abs(q.a)) - 0.16 * np.exp(-np.maximum(0.335 - along(q.P), 0) / 0.007)
    k = k + seam((-along(q.P) + 0.046 + 0.050 * (1 - np.cos(np.radians(q.a))) / 2) * 0.94, 0.20, 0.0019, 0.06, 0.007) * st(176, 160, np.abs(q.a))
    return k + arm_folds(q, "soft")


# ---- the pocket: round like a belly, a light tape at both openings ----
P0, P1, WIDE, NARROW, BEND = 0.758, 0.846, 0.088, 0.052, 0.30


def half(v):
    v = np.asarray(v, float)
    return NARROW + (WIDE - NARROW) * np.sqrt(np.clip(1 - np.clip((v - BEND) / (1 - BEND), 0, 1) ** 2.0, 0, 1)) * np.interp(v, [0, 0.13, BEND], [0.86, 0.985, 1.0])


def outside(x, y):
    """metres outside of the outline of the pocket (< 0 inside), about"""
    v = np.clip((y - P0) / (P1 - P0), 0, 1)
    lean = np.abs(np.gradient(half(np.linspace(0, 1, 101)), (P1 - P0) / 100))
    side = (np.abs(x) - half(v)) / np.hypot(1, np.minimum(np.interp(v, np.linspace(0, 1, 101), lean), 6))
    return np.maximum(side, np.maximum(P0 - y, y - P1))


def pocket(top):
    def f(u, v):
        u, v = np.asarray(u, float), np.asarray(v, float)
        p, n = top.place((2 * u - 1) * half(v), P0 + (P1 - P0) * v)
        e = np.minimum(1 - np.abs(2 * u - 1), 0.12) / 0.12
        return p + n * ((1.2 + 2.8 * np.clip(e, 0, 1) ** 0.5 * st(-0.02, 0.10, v) * st(1.02, 0.90, v)) * mm)[..., None]

    tape = lambda q: (q.v > BEND + 0.03) & (outside(q.x, q.y) > -0.0052) & (np.abs(q.x) > NARROW + 0.001)

    def shade(q):
        d = -outside(q.x, q.y)
        k = 1.03 - 0.24 * bell(d, 0.0013) - 0.05 * np.exp(-np.maximum(d, 0) / 0.004)
        k = k + np.where(q.v > BEND, seam(d - 0.0062, 0.13, 0.0010, 0.02, 0.003), seam(d - 0.004, 0.08, 0.0008, 0, 0.003))
        return k + fold(q.x, q.y, [(-0.040, 0.842), (-0.036, 0.812), (-0.018, 0.788)], 0.009, 0.05) + fold(q.x, q.y, [(0.028, 0.762), (0.034, 0.785), (0.048, 0.806)], 0.008, 0.05, ends=(0.1, 0.6))

    return Sheet(f, (8, 6), None, lambda q: np.where(tape(q), 2, 0), shade, out=-1, name="pocket", steps=[0, 0.13, BEND, 0.52, 0.72, 0.88, 1], bones=lambda q: trunk(q, HEM))


def make(folder):
    ys, ts = [0.742, 0.748, 0.757, 0.775, 0.80, 0.835, 0.87, 0.905], [0.014, 0.032, 0.06, 0.09, 0.122, 0.156, 0.182, 0.2003, 0.222, 0.25, 0.283, 0.314, 0.335]
    top = Top(1.0, ys, ts, neck, out=over, yoke=1, light=0.75, hand=0.016)
    n = top.n
    hood = HOOD.sheet(lined())
    hood.near[0] = np.concatenate([[0, 0.5], np.linspace(1, HOOD.last - 1, 19), [HOOD.last - 0.5, HOOD.last]])
    hood.far[1] = np.array([1, 2.42, 4, 6.0])
    line = [0.031, 0.0325, 0.034, 0.0345, 0.0338]
    down, start = [1.086, 1.072, 1.045, 1.018, 0.996], [[0.030, 1.084, -0.0778], [0.0318, 1.069, -0.0868]]
    end, out = top.place(np.array([line[-1]]), np.array([down[-1] - 0.007]))
    sheets = [
        top.trunk(HEM, shade=body, col=sign, far=([0, 2.5, 5, 7, 9, 11.5, 14, 16.5, 19, 21, 23, 25.5, 28], [0, 3, n, n + 2, n + 4, n + 6, n + 7]), name="trunk"),
        top.sleeve(shade=arm, far=(np.arange(0, 21, 2), [0, 5, 9, 11, 13]), name="sleeve"),
        ribbed(top, HEM, BAND),
        ribbed_cuff(),
        hood,
        *ear([0.106, 1.099, 0.119], [0.40, 0.88, 0.26], [0.57, 0.10, 0.81]),
        neckband([0.051, 0.0495, 0.046, 0.044], [1.096, 1.119, 1.1215, 1.116]),
        pocket(top),
        cord(top, line, down, start=start, col=2, tip=0),
        spot(top, *PAW[:2], 0.056, 0.052),
        pompon(end[0] + out[0] * 0.0075, 0.0130),
    ]
    save(folder, "top_cathoodie", sheets, ["cloth", "acc", "acc2"], rest="#fcfbf9", hem=dict(y=0.690, rx=0.120, rz=0.098, cz=-0.014), lap=1)


if __name__ == "__main__":
    run({"top_cathoodie": make})
