"""セーラー服: a straight blouse with a wide collar that lies on the shoulders and on the back as a square with two light lines, a closed piece in the V, a scarf tied to a soft bow, cuffs in the colour of the collar.
python top_sailor.py <parts folder>"""
from common.sewn import *

HEM = 0.690
mm = 1e-3


def straight(th, y):
    """looser than the school jacket and straight down, a little wider at the hem"""
    k = np.interp(y, [0.690, 0.72, 0.76, 0.80, 0.85, 0.90, 0.95], [150, 148, 146, 144, 142, 141, 141])
    side = np.interp(y, [0.690, 0.75, 0.80, 0.85, 0.90, 0.94], [150, 146, 141, 133, 125, 121])
    back = np.interp(y, [0.690, 0.75, 0.80, 0.85, 0.90, 0.94], [122, 116, 108, 102, 96, 93])
    c = np.cos(np.radians(th))
    want = np.where(c > 0, side + (k - side) * c**2, side + (back - side) * c**2) * mm
    # the corners of the chest and of the shoulder blades are fuller than an oval
    want = want + 5 * mm * np.sin(np.radians(2 * th)) ** 2 * np.where(c > 0, 1, 0.8)
    # a little hollow under the knot, so that a book before the breast does not meet it
    return -5 * mm * bell(th, 26) * bell(y - 0.972, 0.042) + (want - measured("slim", th, y)) * (1 - st(0.93, 0.985, y)) + np.interp(y, [0.6895, 0.6905, 0.697, 0.698], np.array([0, -1.5, 0, 0]) * mm)


def neck(a):
    """the ring of the neck: in front the closed piece, behind it goes under the collar"""
    r = np.interp(a, [0, 45, 90, 180], [55, 57, 58, 58]) * mm
    y = soft(np.array([1101.5, 1106, 1123, 1145, 1151, 1153, 1153.5])[:, None] * mm)(np.asarray(a, float) / 30)[:, 0]
    return np.stack([np.sin(np.radians(a)) * r, y, 0.0284 - np.cos(np.radians(a)) * r], 1)


# ---- the collar: from the point of the V over the right shoulder to the middle of the back ----
IN = [(0.0, 0.990, -0.135), (0.0135, 1.024, -0.12), (0.0275, 1.058, -0.10), (0.0410, 1.092, -0.065), (0.0520, 1.124, -0.028), (0.0560, 1.1480, 0.008), (0.0550, 1.1565, 0.034), (0.0480, 1.1600, 0.058), (0.0360, 1.1625, 0.072), (0.0200, 1.1640, 0.081), (0.0, 1.1645, 0.084)]
OUT = [(0.0050, 0.962, -0.135), (0.0400, 0.994, -0.125), (0.0710, 1.031, -0.10), (0.0950, 1.071, -0.065), (0.1080, 1.108, -0.030), (0.1130, 1.131, 0.010), (0.1130, 1.121, 0.052), (0.1130, 1.062, 0.082), (0.1130, 0.962, 0.086), (0.0580, 0.959, 0.1025), (0.0, 0.958, 0.1075)]
AT = np.array([0, 0.5, 1, 1.6, 2.2, 2.8, 3.4, 4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10])
POCKET = (-0.079, 0.925, 0.044, 0.046, 0)
LINES = ((8.6 * mm, 12.4 * mm), (17.0 * mm, 20.8 * mm))


def make(folder):
    ys = [0.6935, 0.690, 0.698, 0.735, 0.775, 0.815, 0.855, 0.895, 0.935]
    ts = [0.014, 0.032, 0.055, 0.085, 0.115, 0.145, 0.172, 0.188, 0.2003, 0.213, 0.232, 0.265, 0.297, 0.322, 0.337, 0.342]
    wide = lambda a, t: np.interp(t, [0, 0.05, 0.20, 0.30, 0.322, 0.337, 0.342], np.array([0, 1.5, 2.5, 4.0, 4.6, 2.2, -4.5]) * mm)
    top = Top(0.15, ys, ts, neck, out=straight, arm=wide, light=0.95, hand=0.018)
    top.G[:, 0] = np.stack([top.G[:, 0, 0] * 0.95, top.G[:, 0, 1], 0.004 + (top.G[:, 0, 2] - 0.004) * 0.95], -1)
    ease_front(top)
    n, skin = top.n, Skin(top)

    v = np.array([0.13, 0.28, 0.46, 0.64, 0.83, 1.0])
    free, round_ = st(6.5, 8, AT)[:, None], st(3.3, 4.6, AT)[:, None]  # behind it hangs, a little away from the back; round the neck it rolls over softly
    h = np.array([4.0, 4.0, 4.0, 4.0, 3.9, 3.6]) * mm * (1 - free) + np.array([4.6, 4.6, 5.0, 5.6, 6.4, 6.8]) * mm * free + round_ * np.array([5.0, 2.6, 0.6, 0, 0, 0]) * mm - 1.4 * mm * st(1.2, 0.2, AT)[:, None]
    h = h + 2.6 * mm * bell(AT - 8.7, 0.9)[:, None] * free * st(0.4, 0.8, v)[None]  # beside the corner behind, where the shirt comes up while an arm writes
    lines = lambda q: np.where(np.any([(q.edge > a) & (q.edge < b) for a, b in LINES], axis=0) & (q.j > 2.0), 3, 2)
    collar = flat_collar(skin, soft(IN)(AT), soft(OUT, corner=8)(AT), st(3.3, 4.6, AT), v, h, HEM, top.low, col=lines, far=([0, 3, 6, 8, 9, 11, 13, 15, 17, 19], [2, 5, 8]), stand=0.002, free=free * np.array([0, 0, 0.3, 0.7, 1, 1]))
    collar.behind = 0.004  # an arm that writes pushes the back of the shirt out below the square

    def close(q):
        k = 1 + seam(q.off, 0.24, 0.0013, 0.08, 0.006)
        return k - 0.15 * np.exp(-np.linalg.norm((np.stack([np.abs(q.x), q.y, q.z], -1) - [0.131, 0.968, 0.020]) * [1, 0.7, 0.6], axis=-1) / 0.022)

    def body(q):
        k = close(q) + under(q, collar)
        front = q.z < 0
        for s, back, pts, w, deep in (
            (1, False, [(0.124, 0.985), (0.100, 0.940), (0.090, 0.880)], 0.008, 0.08),
            (-1, False, [(-0.124, 0.985), (-0.102, 0.936), (-0.094, 0.870)], 0.008, 0.08),
            (1, False, [(0.030, 0.868), (0.066, 0.846), (0.112, 0.852)], 0.007, 0.06),
            (-1, False, [(-0.112, 0.812), (-0.070, 0.796), (-0.024, 0.806)], -0.007, 0.06),
            (1, True, [(0.124, 0.990), (0.100, 0.940), (0.090, 0.880)], 0.008, 0.08),
            (-1, True, [(-0.124, 0.990), (-0.100, 0.940), (-0.092, 0.870)], 0.008, 0.08),
            (1, True, [(0.112, 0.842), (0.066, 0.818), (0.014, 0.828)], 0.008, 0.07),
        ):
            k = k + np.where(front != back, fold(q.x, q.y, pts, abs(w), deep, light=0.6 * s * np.sign(w), ends=(0.15, 0.7)), 0)
        # it falls in two or three soft waves to the hem
        for x, up_, d, back in ((-0.088, 0.075, 0.06, 0), (0.052, 0.060, 0.05, 0), (0.100, 0.085, 0.06, 0), (-0.070, 0.080, 0.06, 1), (0.030, 0.060, 0.05, 1), (0.094, 0.080, 0.06, 1)):
            s = np.sign(x)
            k = k + np.where(front != bool(back), fold(q.x, q.y, [(x, 0.694), (x - 0.002 * s, 0.694 + up_ * 0.5), (x - 0.010 * s, 0.694 + up_)], 0.009, d, light=0.6 * s, ends=(0.02, 0.8)), 0)
        # a small pocket at the left breast
        o, a, b = frame(q.x, q.y, *POCKET)
        k = k + np.where(front, seam(o, 0.24, 0.0012, 0, 1) + np.where(o > 0, -0.07 * np.exp(-np.maximum(o, 0) / 0.004), 0.02) + np.where((o < 0) & (b < POCKET[3] / 2 - 0.009), seam(b - POCKET[3] / 2 + 0.0105, 0.10, 0.0009, 0, 1), 0), 0)
        return k + seam(q.y - HEM - 0.012, 0.12, 0.0010, 0.02, 0.004) - 0.22 * (q.j < 0.6) - 0.04 * bell(q.y - 0.6925, 0.002)

    def arm(q):
        t = along(q.P)
        k = close(q) - 0.10 * st(112, 170, np.abs(q.a)) - 0.24 * (q.j > len(ts) - 0.5)
        k = k + arm_folds(q, "soft", 0.85)
        # gathered into the cuff
        for a, w in ((-140, 0.05), (-95, 0.06), (-52, 0.05), (-10, 0.05), (34, 0.06), (78, 0.05), (125, 0.06)):
            k = k - w * bell((q.a - a) / 360 * 0.27 + 0.10 * (0.338 - t), 0.0042) * st(0.290, 0.332, t)
        return k

    far_i = [0, 2.5, 5, 7, 9, 11.5, 14, 16.5, 19, 21, 23, 25.5, 28]
    trunk_ = top.trunk(HEM, shade=body, far=(far_i, [1, 4, n, n + 2, n + 4, n + 6, n + 9]), name="trunk")
    # nothing of the back is seen under the collar
    trunk_.hole = trunk_.hole + [(24, 28, n + 2, top.rows - 1), (0, 4, n + 2, top.rows - 1), (19, 24, n + 7, top.rows - 1), (4, 9, n + 7, top.rows - 1)]
    sheets = [
        trunk_,
        top.sleeve(shade=arm, far=(np.arange(0, 21, 2), [0, 5, 9, 13, 15]), name="sleeve"),
        sewn_cuff(0.330, 0.3875, r=1.02, lines=(0.0150, 0.0245), wide=0.0040),
        edge_of_neck(neck, half=76, n=11, col=2),
        collar,
    ] + scarf(skin, 0.0, 0.981)
    save(folder, "top_sailor", sheets, ["cloth", "acc", "acc2"], rest="#fdfcf8", hem=dict(y=HEM, rx=0.128, rz=0.105, cz=-0.006), stand=1)


if __name__ == "__main__":
    run({"top_sailor": make})
