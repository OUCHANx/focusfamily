"""うちゅうふく（上）: a soft, padded suit; with pants_space it is one piece. Its joints are blue rings (neck, belt, ankles), its marks are orange: a band round the upper arm and the thigh, the gloves with their cuffs, our star. Three padded rolls at the elbow, a small panel with three buttons on the breast. The ring at the neck lies under the one of hat_helmet.
python top_space.py <parts folder>"""
from common.long import *

HEM = 0.690
BELT = 0.7325
#        height front side behind (mm from the axis)
FORM = [(0.689, 139, 145, 98), (0.712, 141, 148, 101), (0.732, 140, 148, 102), (0.738, 141, 149, 104), (0.752, 146, 157, 113), (0.772, 149, 163, 120), (0.800, 149, 164, 121), (0.850, 145, 156, 110), (0.900, 139, 147, 100), (0.945, 136, 139, 96)]
BAND = (0.088, 0.117)
ROLLS = (0.178, 0.202, 0.226)
CUFF = 0.3200
PANEL = (0.0, 0.940, 0.092, 0.047)
SPOTS = (-0.0275, 0.0, 0.0275)


def neck(a):
    a = np.asarray(a, float)
    r = np.interp(a, [0, 45, 90, 180], [54, 56, 57, 55]) * mm
    y = knots(7, a / 30) @ (np.array([1100, 1104.5, 1120, 1140, 1147, 1149.5, 1150]) * mm)
    return np.stack([np.sin(np.radians(a)) * r, y, 0.0284 - np.cos(np.radians(a)) * r], 1)


def make(folder):
    ys = [0.6888, 0.6916, 0.712, 0.7315, 0.7378, 0.752, 0.772, 0.800, 0.835, 0.870, 0.905, 0.940]
    ts = [0.022, 0.056, 0.088, 0.117, 0.150, 0.166, 0.178, 0.190, 0.202, 0.214, 0.226, 0.238, 0.272, 0.304, 0.3180, 0.3215, 0.343, 0.3630, 0.3645, 0.358]
    wide = lambda a, t: np.interp(t, [0, 0.03, 0.088, 0.117, 0.150, 0.166, 0.178, 0.190, 0.202, 0.214, 0.226, 0.238, 0.272, 0.304, 0.3180, 0.3215, 0.343, 0.3630, 0.3645], np.array([2, 5, 6.5, 6.5, 7, 4.0, 10.4, 4.4, 11.0, 4.4, 10.4, 4.0, 7.5, 6.8, 4.5, 11, 9, 7.5, 6.5]) * mm)
    top = Top(0.0, ys, ts, neck, out=outline(FORM), arm=wide, yoke=3, lift=(0.0020, 0.0050), light=0.95, hand=0.014)
    S = top.S
    m = S[:-1, -1].mean(0)
    S[:, -1] = m + (S[:, -1] - m) * 0.84
    n, low = top.n, top.low
    mine = lambda q: trunk(q, HEM, arms=low)
    side = lambda y: np.interp(y, [0.735, 0.80, 0.88, 0.95, 0.985], [0.070, 0.081, 0.094, 0.110, 0.122])

    def pads(q):
        """the seams between the soft pieces: every piece swells between them"""
        x, front = np.abs(q.x), q.z < 0
        d = x - side(q.y)
        k = np.where((q.y < 0.985) & (q.y > BELT), seam(d, 0.22, 0.0012, 0.06, 0.006) - 0.075 * np.exp(-np.abs(d) / 0.013), 0)
        # across the shoulders
        y = q.y - np.where(front, 1.006 - 1.4 * np.maximum(x - 0.02, 0) ** 1.6, 1.022 - 1.2 * x**1.8)
        k = k + np.where((x < 0.13) & (np.asarray(q.y) > 0.94), seam(y, 0.22, 0.0012, 0.06, 0.006) - 0.07 * np.exp(-np.abs(y) / 0.012), 0)
        return k

    def body(q):
        front = q.z < 0
        a, th = arc(q), np.degrees(np.arctan2(np.abs(q.x), -(q.z - 0.01)))
        k = 1 + pads(q) * (q.j < n + 7) - 0.14 * np.exp(-np.linalg.norm((np.stack([np.abs(q.x), q.y, q.z], -1) - [0.133, 0.955, 0.020]) * [1, 0.7, 0.6], axis=-1) / 0.022)
        # the zip in front, a seam behind
        k = k + np.where(front & (q.y > BELT) & (q.y < 1.085), -0.30 * bell(np.abs(q.x) - 0.0032, 0.0011) + 0.05 * (np.abs(q.x) < 0.0022) - 0.06 * np.exp(-np.maximum(np.abs(q.x) - 0.004, 0) / 0.010), 0)
        # gathered into the belt
        g = st(BELT + 0.052, BELT + 0.004, q.y) * (q.y > BELT)
        k = k - g * (0.07 + 0.075 * np.maximum(0, np.cos(np.radians(th * 10.5) + 1.0)) ** 2) - 0.20 * bell(q.y - BELT - 0.0035, 0.0035)
        # the belt: a soft roll with a line at both edges and a buckle
        b = q.y < BELT
        f, u, v = box(a, q.y, 0.0, 0.7120, 0.046, 0.0275, 0.0065)
        k = np.where(b, 1.02 - 0.10 * bell(th - 90, 14) - 0.22 * bell(q.y - BELT + 0.0012, 0.0014) - 0.12 * bell(q.y - 0.7010, 0.0011) - 0.12 * bell(q.y - 0.7265, 0.0009) + 0.05 * bell(q.y - 0.7165, 0.0045) - 0.25 * (q.j < 0.6), k)
        k = np.where(b & front, k - np.where(f > 0, 0.26 * np.exp(-np.maximum(f, 0) / 0.0040), 0), k)
        k = np.where(b & front & (f < 0), 1.12 - 0.26 * st(-0.0032, 0, f) - 0.16 * bell(f + 0.0060, 0.0010) + 0.05 * (v > 0), k)
        # shade under the panel
        p, _, v = box(q.x, q.y, *PANEL, 0.011)
        k = k - np.where(front & (p > -0.004) & (q.y > BELT), 0.24 * np.exp(-np.maximum(p, 0) / 0.0045) * np.where(v < 0, 1, 0.5), 0)
        # and round both stars
        for x, y, r, back in ((SX, SY, 0.0165, 0), (0, BY, BR, 1)):
            d = np.hypot(q.x - x, q.y - y) - r * 0.72
            k = k - np.where(front != bool(back), 0.13 * np.exp(-np.maximum(d, 0) / 0.0050), 0)
        return k - RING_.under(q)

    def color(q):
        f = box(arc(q), q.y, 0.0, 0.7120, 0.046, 0.0275, 0.0065)[0]
        return np.where(q.y < BELT, np.where((q.z < 0) & (f < 0), 3, 2), np.where((np.hypot(q.x, q.z - 0.0284) < 0.115) & RING_.inside(q), 3, 0))

    def arm(q):
        t = along(q.P)
        k = 1 + pads(q) * (q.j < 1.4) * 0 - 0.12 * st(110, 170, np.abs(q.a)) - 0.05 * bell(t - 0.052, 0.012)
        # the band
        k = k - sum(0.26 * bell(t - e, 0.0012) + 0.07 * np.exp(-np.abs(t - e) / 0.006) * ((t < BAND[0]) | (t > BAND[1])) for e in BAND) + 0.04 * bell(t - sum(BAND) / 2, 0.006)
        # the rolls
        for e in ROLLS:
            k = k + 0.055 * bell(t - e, 0.0048)
        for e in (0.166, 0.190, 0.214, 0.238):
            k = k - 0.25 * bell(t - e, 0.0022) - 0.06 * bell(t - e, 0.0055)
        # soft folds above and below them, on the inner side of the elbow
        inner = bell(np.abs(q.a) - 90, 40)
        k = k - 0.07 * inner * bell(t - 0.146 - 0.00006 * q.a, 0.005) - 0.08 * inner * bell(t - 0.268 + 0.00008 * q.a, 0.006)
        # the cuff of the glove
        k = k - 0.34 * bell(t - 0.3183, 0.0024) - 0.13 * bell(t - 0.3300, 0.0010) + 0.05 * bell(t - 0.3262, 0.0022) - 0.12 * bell(t - 0.3560, 0.0010)
        return k - 0.30 * st(len(ts) - 0.9, len(ts) - 0.2, q.j)

    slope(top, 1.045, 0.5)
    RING_ = neck_ring(Cloth(top), (0.0785, 0.0820, 0.0620), 0.0165, 0.0150, rise=0.50)

    def knob(q, a, b):
        k = 0
        for x in SPOTS:
            d = np.hypot(a - x, b)
            k = k - 0.34 * bell(d - 0.0116, 0.0011) - 0.10 * bell(d - 0.0145, 0.0014) + np.where(d < 0.0106, -0.08 + 0.20 * st(0.0030, 0.0020, np.hypot(a - x + 0.0034, b - 0.0036)) - 0.12 * st(0.0066, 0.0106, d), 0)
        return k

    def dots(q, a, b):
        c = np.full(np.shape(a), 3)
        for x, i in zip(SPOTS, (1, 0, 2)):
            c = np.where(np.hypot(a - x, b) < 0.0109, i, c)
        return c

    trunk_ = top.trunk(HEM, shade=body, col=color, far=(FAR_I, [0, 6, n, n + 2, n + 4, n + 6, n + 9]), name="trunk")
    sheets = [
        trunk_,
        far_band(top, 0.6895, 0.7330, mine, FAR_I, [0, 6]),
        top.sleeve(shade=arm, col=lambda q: np.where(((along(q.P) > BAND[0]) & (along(q.P) < BAND[1])) | (along(q.P) > CUFF), 1, 0), far=(np.arange(0, 21, 2), [0, 6, 10.5, 14.6, 19]), name="sleeve"),
        arm_band(top, BAND[0] - 0.002, BAND[1] + 0.002),
        wrist(0.0, 0.340, 0.381, r=(0.0370, 0.0315), col=1, far=False),
        RING_,
        neckband([0.0520, 0.0510, 0.0465, 0.0440], [1.095, 1.1125, 1.1160, 1.108], higher=0.026),
        plaque(top, *PANEL, 0.012, 0.0060, mine, dots, knob, name="panel"),
        far_plate(top, *PANEL, mine),
        star(top, SX, SY, 0.0170, mine, tilt=-10),
        star(top, 0, BY, BR, mine, thick=0.0042, behind=True, far=(10, 1)),
    ]
    save(folder, "top_space", sheets, ["cloth", "acc", "acc2"], rest="#8d96b0", hem=dict(y=HEM, rx=0.121, rz=0.098, cz=-0.012), stand=1)


FAR_I = [0, 2.5, 5, 7, 9, 11.5, 14, 16.5, 19, 21, 23, 25.5, 28]
SX, SY = -0.0680, 1.0330
BY, BR = 0.9250, 0.0400

if __name__ == "__main__":
    run({"top_space": make})
