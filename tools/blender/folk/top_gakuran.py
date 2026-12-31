"""学ラン: straight front with five gold buttons, a collar that stands round the neck with a thin light line, a breast pocket, two flaps, firm shoulders, a white cuff.
python top_gakuran.py <parts folder>"""
from common.cloth import *

HEM = 0.690
mm = 1e-3
BUTTONS = [(0.0, y) for y in (1.078, 1.003, 0.928, 0.853, 0.778)]
EDGE = 0.0185  # the left side lies on the right one and ends here
# how far the cloth stands from the axis below the chest: straight down, a trace of a waist
TH, HIGH = [0, 30, 60, 90, 120, 150, 180], [0.69, 0.75, 0.80, 0.85, 0.90, 0.94]
WIDE = np.array([[143, 146, 151, 150, 138, 124, 118], [143, 146, 149, 147, 134, 119, 113], [144, 145, 146, 142, 128, 112, 105], [145, 144, 143, 136, 123, 106, 99], [145, 142, 139, 131, 120, 102, 95], [145, 142, 137, 127, 119, 101, 92]]) * mm


def straight(th, y):
    """the body falls straight down below the chest: the difference to the measured blazer"""
    th, y = np.broadcast_arrays(np.asarray(th, float), np.asarray(y, float))
    want = np.array([np.interp(th.ravel(), TH, row) for row in WIDE])
    k = np.interp(y.ravel(), HIGH, np.arange(len(HIGH)))
    i, c = np.minimum(k.astype(int), len(HIGH) - 2), np.arange(k.size)
    w = (want[i, c] * (1 - k + i) + want[i + 1, c] * (k - i)).reshape(y.shape)
    return (w - measured("slim", th, y)) * (1 - st(0.935, 0.985, y)) + np.interp(y, [0.6895, 0.6905, 0.697, 0.698], np.array([0, -1.5, 0, 0]) * mm)


def neck(a):
    """the ring on which the collar stands"""
    r = np.radians(a)
    return np.stack([np.sin(r) * 0.054, np.interp(a, [0, 90, 180], [1.122, 1.156, 1.160]), 0.0284 - np.cos(r) * 0.054], 1)


def make(folder):
    ys = [0.6935, 0.690, 0.698, 0.735, 0.775, 0.815, 0.855, 0.895, 0.935]
    ts = [0.014, 0.032, 0.055, 0.085, 0.115, 0.145, 0.172, 0.188, 0.2003, 0.213, 0.232, 0.265, 0.305, 0.345, 0.374, 0.379, 0.3745]
    longer = lambda a, t: np.interp(t, [0.35, 0.372, 0.3745, 0.379], np.array([0, 2.4, 3.0, 4.2]) * mm) + 2.5 * mm * bell(t - 0.02, 0.05) * st(100, 40, np.abs(a))
    top = Top(0.0, ys, ts, neck, out=straight, arm=longer, lift=(0.0, 0.004), light=1.0, hand=0.022)
    top.G[:, 0] = np.stack([top.G[:, 0, 0] * 0.95, top.G[:, 0, 1], 0.004 + (top.G[:, 0, 2] - 0.004) * 0.95], -1)  # the edge turned in
    S = top.S
    m = S[:-1, -1].mean(0)
    S[:, -1] = m + (S[:, -1] - m) * 0.86
    n = top.n

    def close(q):
        """the seam round the armhole, the hollow under the arm"""
        k = 1 + seam(q.off, 0.30, 0.0014, 0.09, 0.006)
        return k - 0.17 * np.exp(-np.linalg.norm((np.stack([np.abs(q.x), q.y, q.z], -1) - [0.131, 0.968, 0.020]) * [1, 0.7, 0.6], axis=-1) / 0.022)

    def body(q):
        k = close(q)
        front = q.z < 0.0
        # the edge of the front, from the collar to the hem; the other side lies under it
        d = q.x - EDGE
        k = k - np.where(front, 0.34 * bell(d - 0.0006, 0.0012) + np.where(d > 0, 0.12 * np.exp(-np.maximum(d, 0) / 0.005), 0) - 0.05 * bell(d + 0.0035, 0.002), 0)
        k = k + ring(q, BUTTONS)
        # the breast pocket at the left hand
        o, a, b = frame(q.x, q.y, -0.076, 0.992, 0.054, 0.0125, -5)
        k = k - np.where(front, 0.30 * bell(o, 0.0012) + np.where(o > 0, 0.08 * np.exp(-np.maximum(o, 0) / 0.004), 0), 0)
        # under the flaps
        for s in (-1, 1):
            o, a, b = frame(q.x, q.y, s * FX, FY - FH / 2, FW, FH, 0)
            k = k - np.where(front & (o > 0), 0.20 * np.exp(-np.maximum(o, 0) / 0.004) * np.where(b > FH / 2, 0.45, 1), 0)
            # a sewn line that gives the body its form
            e, t = way(q.x, q.y, [(s * 0.070, 0.945), (s * 0.067, 0.885), (s * 0.069, 0.812)])
            k = k + np.where(front & (t > 0) & (t < 1), seam(e, 0.10, 0.0012, 0.03, 0.006) * st(0, 0.15, t) * st(1, 0.85, t), 0)
        # behind: one seam down the middle
        k = k + np.where(q.z > 0.02, seam(q.x, 0.26, 0.0012, 0.06, 0.007), 0)
        # soft folds: at the waist, over the shoulder blades
        for s, back, pts, w, deep in (
            (1, False, [(0.026, 0.912), (0.060, 0.896), (0.108, 0.904)], 0.006, 0.07),
            (-1, False, [(-0.022, 0.836), (-0.056, 0.850), (-0.106, 0.846)], 0.006, 0.06),
            (1, True, [(0.128, 0.878), (0.080, 0.846), (0.022, 0.850)], 0.007, 0.09),
            (-1, True, [(-0.128, 0.862), (-0.078, 0.832), (-0.020, 0.838)], 0.007, 0.09),
            (1, True, [(0.122, 0.990), (0.096, 0.950), (0.086, 0.890)], 0.006, 0.08),
            (-1, True, [(-0.122, 0.990), (-0.096, 0.950), (-0.086, 0.890)], 0.006, 0.08),
            (1, False, [(0.124, 0.990), (0.106, 0.950), (0.099, 0.892)], 0.006, 0.08),
            (-1, False, [(-0.124, 0.990), (-0.106, 0.950), (-0.099, 0.892)], 0.006, 0.08),
        ):
            k = k + np.where((q.z > 0.02) == back, fold(q.x, q.y, pts, w, deep, light=0.5 * s, ends=(0.12, 0.75)), 0)
        # the shade under the collar, the turned edge of the hem
        k = k - 0.16 * np.exp(-np.maximum(np.hypot(q.x, q.z - 0.0284) - 0.058, 0) / 0.008) * (q.y > 1.08)
        return k - 0.22 * (q.j < 0.6) - 0.05 * bell(q.y - 0.6925, 0.002)

    def arm(q):
        k = close(q) - 0.10 * st(115, 170, np.abs(q.a)) - 0.25 * (q.j > len(ts) - 0.5)
        k = k + arm_folds(q, "firm")
        # two small buttons behind at the wrist
        for t in SMALL:
            d = np.hypot((q.a + 62) / 360 * 0.27, along(q.P) - t)
            k = k - 0.30 * np.exp(-np.maximum(d - 0.0046, 0) / 0.0022) * (d > 0.0046) - 0.16 * bell(d - 0.0044, 0.0012) * (d <= 0.0046)
        return k

    def gold(q):
        m = np.zeros(q.x.shape, int)
        for t in SMALL:
            m = np.where(np.hypot((q.a + 62) / 360 * 0.27, along(q.P) - t) < 0.0046, 1, m)
        return m

    far_i = [0, 2.5, 5, 7, 9, 11.5, 14, 16.5, 19, 21, 23, 25.5, 28]
    flap = plate(top, lambda u: (FX + (u - 0.5) * FW, FY + 0.002 * u), lambda u: FH + 0.0015 * np.sin(np.pi * u), FW, FH, pair=True, name="flap", hem=HEM)
    sheets = [
        top.trunk(HEM, col=0, shade=body, far=(far_i, [1, 4, n, n + 2, n + 4, n + 6, n + 9]), name="trunk"),
        top.sleeve(col=gold, shade=arm, far=(np.arange(0, 21, 2), [0, 5, 9, 16]), name="sleeve"),
        collar([(0.0585, 1.1185), (0.0590, 1.1470), (0.0575, 1.1525)], [(0.0545, 1.1545), (0.0545, 1.1805), (0.0530, 1.1870)]),
        wrist(0, 0.362, 0.3885),
        flap,
    ] + [button(top, x, y, hem=HEM) for x, y in BUTTONS]
    save(folder, "top_gakuran", sheets, ["cloth", "acc", "acc2"], rest="#fdfaf4", hem=dict(y=HEM, rx=0.127, rz=0.107, cz=-0.003), stand=1)


FX, FY, FW, FH = 0.083, 0.812, 0.064, 0.025
SMALL = (0.348, 0.362)

if __name__ == "__main__":
    run({"top_gakuran": make})
