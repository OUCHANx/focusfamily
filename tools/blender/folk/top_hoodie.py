"""星のパーカー: wide and very soft, with one large star like a cushion on the breast, a little turned, and two small ones beside it; one more looks out below the hood on the back. A thick hood with a light lining, light cords, a pocket with round cut openings, seams low on the arm.
python top_hoodie.py <parts folder>"""
from common.hoods import *

HEM, BAND = 0.681, 0.748
mm = 1e-3

# the hood: thicker than the one of top_plain, it runs out in a soft point on the back
AT = [0, 18, 40, 62, 85, 108, 132, 156, 180]
FAR = np.array([[45, 45, 45, 45, 45, 45, 45, 45, 45], [64, 68, 75, 79, 79, 77, 77, 80, 83], [83, 90, 101, 106, 104, 102, 105, 111, 116], [100, 108, 118, 125, 129, 131, 131, 132, 134], [109, 116, 125, 133, 142, 148, 146, 143, 145], [111, 118, 126, 132, 141, 146, 141, 135, 136], [105, 110, 116, 121, 130, 133, 123, 112, 108], [96, 100, 104, 108, 115, 116, 100, 82, 76]]).T * mm
UP = np.array([[1104, 1106, 1110, 1115, 1119, 1122, 1124, 1126, 1127], [1102, 1108, 1119, 1132, 1142, 1147, 1147, 1145, 1144], [1105, 1119, 1139, 1161, 1173, 1179, 1179, 1177, 1176], [1095, 1110, 1129, 1148, 1159, 1161, 1157, 1149, 1145], [1082, 1093, 1111, 1126, 1130, 1121, 1105, 1087, 1078], [1070, 1081, 1097, 1111, 1114, 1101, 1077, 1052, 1040], [1063, 1073, 1090, 1105, 1109, 1094, 1064, 1040, 1031], [1070, 1080, 1098, 1113, 1118, 1106, 1074, 1046, 1034]]).T * mm
HOOD = Hood(AT, FAR, UP)
# the first small star above y .985: just below the cloth is folded when the arm goes forward
BIG, ONE, TWO, BACK = (-0.004, 0.917, 0.054, 11), (0.066, 1.004, 0.0165, -16), (-0.074, 0.886, 0.0130, 24), (0.0, 0.920, 0.044, -9)


def over(th, y):
    """a size larger: round and full over the band. Between the shoulder blades it lies close: what stands off further than 10 cm there is pressed flat under a worn hood, and the star with it (flatHood in js/people/look.js)"""
    k = 1 - st(105, 150, th) * st(0.88, 0.93, y)
    return np.interp(y, [0.742, 0.748, 0.757, 0.772, 0.80, 0.85, 0.92, 1.0, 1.06], np.array([-5, 4, 10, 12, 11, 9, 7, 5, 3]) * mm) * k - st(120, 160, th) * (3 * bell(y - 0.945, 0.035) + 6 * bell(y - 0.905, 0.03)) * mm + st(105, 165, th) * (9 * bell(y - 0.885, 0.05) - 3 * bell(y - 0.785, 0.03) + 2 * st(0.95, 1.02, y)) * mm


def neck(a):
    r = np.interp(a, [0, 90, 180], [84, 88, 74]) * mm
    return np.stack([np.sin(np.radians(a)) * r, np.interp(a, [0, 40, 90, 140, 180], [1.086, 1.106, 1.136, 1.120, 1.110]), 0.0284 - np.cos(np.radians(a)) * r], 1)


def close(q):
    hollow = (np.stack([np.abs(q.x), q.y, q.z], -1) - [0.142, 0.940, 0.020]) * [1, 0.8, 0.6]
    return 1 + HOOD.under(q) - 0.15 * np.exp(-np.linalg.norm(hollow, axis=-1) / 0.021)


def body(q):
    k, front = close(q), q.z < 0.02
    k = k - 0.22 * np.exp(-np.maximum(q.y - BAND, 0) / 0.007)
    for x, h, d, back in ((-0.112, 0.040, 0.09, 0), (-0.066, 0.026, 0.06, 0), (-0.022, 0.018, 0.045, 0), (0.030, 0.022, 0.05, 0), (0.076, 0.032, 0.07, 0), (0.118, 0.044, 0.09, 0), (-0.098, 0.046, 0.09, 1), (-0.052, 0.034, 0.06, 1), (-0.012, 0.026, 0.05, 1), (0.034, 0.038, 0.07, 1), (0.080, 0.032, 0.07, 1), (0.116, 0.046, 0.09, 1)):
        s = np.sign(x)
        k = k + np.where(front != bool(back), fold(q.x, q.y, [(x, 0.744), (x + 0.005 * s, 0.744 + h * 0.6), (x + 0.014 * s, 0.744 + h * 1.5)], 0.0085, d, ends=(0.05, 0.6)), 0)
    # wide and calm: two from the hollow of the arm, one hangs between shoulder and star
    for s, back, d in ((-1, 0, 0.070), (1, 0, 0.060), (-1, 1, 0.070), (1, 1, 0.075)):
        k = k + np.where(front != bool(back), fold(q.x, q.y, [(s * 0.132, 0.966), (s * 0.110, 0.922), (s * 0.101, 0.866), (s * 0.106, 0.812)], 0.012, d, light=0.6 * s, ends=(0.2, 0.7)), 0)
        k = k + np.where(front != bool(back), fold(q.x, q.y, [(s * 0.126, 1.018), (s * 0.104, 0.990), (s * 0.084, 0.978)], 0.009, d * 0.7, light=0.4, ends=(0.3, 0.7)), 0)
    # the stars are sewn on: a line close round them, a soft shade below
    for (x, y, r, a), at in ((BIG, front), (ONE, front), (TWO, front), (BACK, ~front)):
        d = np.where(at, round_star(q.x - x, q.y - y, r, a), 9.0)
        w = min(1.0, r / 0.03)
        k = k - 0.24 * bell(np.maximum(d, 0) - 0.0006, 0.0011) - 0.10 * w * np.exp(-np.maximum(d, 0) / (0.006 * w)) * (d < 0.05)
    return k - np.where(front, 0.13 * np.exp(-np.maximum(outside(q.x, q.y), 0) / 0.006), 0)


def arm(q):
    k = close(q) - 0.10 * st(110, 170, np.abs(q.a)) - 0.18 * np.exp(-np.maximum(0.335 - along(q.P), 0) / 0.008)
    # the seam sits low: the shoulder of a jumper that is a size too large
    k = k + seam((-along(q.P) + 0.062 + 0.050 * (1 - np.cos(np.radians(q.a))) / 2) * 0.94, 0.24, 0.0019, 0.08, 0.008) * st(176, 160, np.abs(q.a))
    x, y = q.a / 360 * 0.34, -along(q.P)
    for a, h, d in ((-0.110, 0.034, 0.07), (-0.050, 0.044, 0.09), (0.006, 0.030, 0.07), (0.060, 0.046, 0.09), (0.118, 0.034, 0.07)):
        k = k + fold(x, y, [(a, -0.335), (a + 0.004, -0.335 + h * 0.6), (a + 0.012, -0.335 + h * 1.4)], 0.008, d, light=0.6, ends=(0.05, 0.6))
    return k + arm_folds(q, "soft", 1.2)


# ---- the pocket: its openings are cut round inwards ----
P0, P1, WIDE, NARROW, BEND = 0.756, 0.842, 0.090, 0.050, 0.26


def half(v):
    v = np.asarray(v, float)
    s = np.clip((v - BEND) / (1 - BEND), 0, 1)
    return np.where(v < BEND, WIDE * np.interp(v, [0, 0.08, BEND], [0.965, 0.995, 1.0]), WIDE - (WIDE - NARROW) * (1 - (1 - s) ** 2.4))


def outside(x, y):
    v = np.clip((y - P0) / (P1 - P0), 0, 1)
    lean = np.abs(np.gradient(half(np.linspace(0, 1, 101)), (P1 - P0) / 100))
    side = (np.abs(x) - half(v)) / np.hypot(1, np.minimum(np.interp(v, np.linspace(0, 1, 101), lean), 3))
    return np.maximum(side, np.maximum(P0 - y, y - P1))


def pocket(top):
    def f(u, v):
        u, v = np.asarray(u, float), np.asarray(v, float)
        p, n = top.place((2 * u - 1) * half(v), P0 + (P1 - P0) * v)
        e = np.minimum(1 - np.abs(2 * u - 1), 0.12) / 0.12
        return p + n * ((1.2 + 3.0 * np.clip(e, 0, 1) ** 0.5 * st(-0.02, 0.10, v) * st(1.02, 0.90, v)) * mm)[..., None]

    def shade(q):
        d = -outside(q.x, q.y)
        k = 1.04 - 0.26 * bell(d, 0.0013) - 0.05 * np.exp(-np.maximum(d, 0) / 0.004)
        k = k + np.where(q.v > BEND, seam(d - 0.0075, 0.12, 0.0009, 0.02, 0.003), seam(d - 0.004, 0.08, 0.0008, 0, 0.003))
        return k + fold(q.x, q.y, [(-0.036, 0.838), (-0.034, 0.810), (-0.016, 0.786)], 0.010, 0.06) + fold(q.x, q.y, [(0.026, 0.760), (0.034, 0.783), (0.050, 0.800)], 0.009, 0.06, ends=(0.1, 0.6))

    return Sheet(f, (8, 5), None, 0, shade, out=-1, name="pocket", steps=[0, BEND, 0.40, 0.56, 0.78, 1], bones=lambda q: trunk(q, HEM))


def make(folder):
    ys, ts = [0.742, 0.748, 0.757, 0.775, 0.80, 0.835, 0.87, 0.905], [0.014, 0.032, 0.06, 0.09, 0.122, 0.156, 0.182, 0.2003, 0.222, 0.25, 0.283, 0.314, 0.335]
    roomy = lambda a, t: np.interp(t, [0.0, 0.06, 0.20, 0.30, 0.322, 0.335], np.array([0, 4, 6, 7, 7, 0]) * mm)
    top = Top(1.0, ys, ts, neck, out=over, arm=roomy, yoke=1, light=0.8, hand=0.018)
    n = top.n
    hood = HOOD.sheet(lined())
    hood.near[0] = np.concatenate([[0, 0.5], np.linspace(1, HOOD.last - 1, 18), [HOOD.last - 0.5, HOOD.last]])
    hood.far[1] = np.array([1, 2.42, 4, 6.0])
    sheets = [
        top.trunk(HEM, shade=body, far=([0, 2.5, 5, 7, 9, 11.5, 14, 16.5, 19, 21, 23, 25.5, 28], [0, 3, n, n + 2, n + 4, n + 6, n + 7]), name="trunk"),
        top.sleeve(shade=arm, far=(np.arange(0, 21, 2), [0, 5, 9, 11, 13]), name="sleeve"),
        ribbed(top, HEM, BAND),
        ribbed_cuff(),
        hood,
        neckband([0.051, 0.0495, 0.046, 0.044], [1.096, 1.119, 1.1215, 1.116]),
        pocket(top),
        cord(top, [0.031, 0.0325, 0.034, 0.0345, 0.0335], [1.086, 1.072, 1.048, 1.022, 0.998], start=[[0.030, 1.085, -0.0778], [0.0318, 1.070, -0.0868]], r=0.0034, tip=0.0012, col=2),
        *star(top, *BIG, hem=HEM),
        *star(top, *ONE, thick=0.0032, soft=False, far=False, hem=HEM, name="star one"),
        *star(top, *TWO, thick=0.0028, soft=False, far=False, hem=HEM, name="star two"),
        *star(top, *BACK, behind=True, thick=0.0062, ring=True, hem=HEM, name="star back"),
    ]
    save(folder, "top_hoodie", sheets, ["cloth", "acc", "acc2"], rest="#fcfbf9", hem=dict(y=0.690, rx=0.120, rz=0.098, cz=-0.014), lap=1)


if __name__ == "__main__":
    run({"top_hoodie": make})
