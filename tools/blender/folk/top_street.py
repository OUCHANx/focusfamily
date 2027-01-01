"""くろのジャケット: a short light jacket that stands open over a white T-shirt; the shirt looks out below the band too. A small knitted collar, thin light lines on both halves of the zip and on the slanting pockets, one broad light band across the back, a pocket with a zip on the upper sleeve, elastic band and cuffs, roomy sleeves.
python top_street.py <parts folder>"""
from common.hoods import *

HEM, LOW, BAND = 0.690, 0.724, 0.764
mm = 1e-3


def over(th, y):
    """wide and light: it swells over the band"""
    return np.interp(y, [0.758, 0.764, 0.773, 0.788, 0.815, 0.86, 0.95, 1.05], np.array([-6, 3, 9, 10, 8, 6, 5, 3]) * mm) + st(105, 165, th) * (9 * bell(y - 0.885, 0.05) + 2 * st(0.95, 1.02, y)) * mm


def neck(a):
    r = 0.056
    return np.stack([np.sin(np.radians(a)) * r, np.interp(a, [0, 90, 180], [1.116, 1.152, 1.156]), 0.0284 - np.cos(np.radians(a)) * r], 1)


def gap(y):
    """half of the opening"""
    return np.interp(y, [0.72, 0.764, 0.85, 0.95, 1.04, 1.09, 1.14], [0.031, 0.031, 0.035, 0.041, 0.046, 0.047, 0.045])


# the shirt
def inner(th, y):
    return np.interp(y, [0.69, 0.72, 0.80, 0.90, 1.00, 1.08], np.array([-6, -9, -9, -8, -8, -7]) * mm)


def shirt_neck(a):
    r = np.interp(a, [0, 45, 90, 180], [63, 60, 53, 50]) * mm
    return np.stack([np.sin(np.radians(a)) * r, np.interp(a, [0, 30, 60, 90, 180], [1.096, 1.103, 1.118, 1.133, 1.143]), 0.0284 - np.cos(np.radians(a)) * r], 1)


def close(q):
    hollow = (np.stack([np.abs(q.x), q.y, q.z], -1) - [0.140, 0.950, 0.020]) * [1, 0.8, 0.6]
    return 1 + seam(q.off, 0.24, 0.0013, 0.08, 0.006) - 0.15 * np.exp(-np.linalg.norm(hollow, axis=-1) / 0.021)


POCKET = [(0.103, 0.858), (0.094, 0.826), (0.080, 0.794)]


# from behind: one broad light band below the shoulders
YOKE = height([(0, 1.2), (0.1, 1.2), (0.2, 1.2)], [(0, 1.020), (0.040, 1.0195), (0.080, 1.0145), (0.128, 1.002), (0.2, 0.985)])


def on_yoke(q, half=0.0085):
    return (q.z > 0) & (q.y < 1.04) & (np.abs(YOKE(q.P)) < half)


def on_pocket(q, half=0.0021):
    k = np.zeros(q.x.shape, bool)
    for s in (-1, 1):
        e, t = way(q.x, q.y, [(s * x, y) for x, y in POCKET])
        k |= (q.z < 0) & (np.abs(e) < half) & (t > 0.0) & (t < 1.0)
    return k


# a small pocket on the upper sleeve: degrees round the arm (0 outside, 90 in front), metres from the shoulder
ARM = (6, 0.076, 0.126)


def on_arm(q):
    """metres from: the zip with its tab, the middle of the zip (and metres along it), the sewn edge of the pocket"""
    a, s, e = ARM
    x, y = (q.a - a) / 360 * 0.33, along(q.P)
    rest = np.maximum(np.maximum(s - y, y - e), 0)
    tape, tab = np.hypot(np.maximum(np.abs(x) - 0.0026, 0), rest), np.hypot(np.maximum(np.abs(x) - 0.0020, 0), np.maximum(np.abs(y - e - 0.0075) - 0.0060, 0))
    edge = np.maximum(np.abs(x + 0.004) - 0.021, np.abs(y - (s + e) / 2 - 0.004) - 0.037)
    return np.minimum(tape, tab) - 0.0014, x + 9 * (rest > 0), y, edge


def body(q):
    k, front = close(q), q.z < 0
    k = k - 0.22 * np.exp(-np.maximum(q.y - BAND, 0) / 0.006)
    e = YOKE(q.P)
    k = k + np.where(~front, -0.30 * bell(np.abs(e) - 0.0095, 0.0010) - 0.10 * bell(np.abs(e) - 0.0068, 0.0007) - 0.08 * np.exp(-np.maximum(-e - 0.0085, 0) / 0.005) * (e < 0), 0) * (q.y < 1.04)
    for s in (-1, 1):
        e, t = way(q.x, q.y, [(s * x, y) for x, y in POCKET])
        k = k + np.where(front & (t > 0) & (t < 1), -0.30 * bell(np.abs(e) - 0.0031, 0.0010) - 0.07 * np.exp(-np.maximum(np.abs(e) - 0.003, 0) / 0.005), 0)
        # long folds from the hollow of the arm, one from the collar over the chest
        k = k + np.where(front, fold(q.x, q.y, [(s * 0.128, 0.970), (s * 0.108, 0.925), (s * 0.098, 0.875)], 0.009, 0.10, light=0.7 * s, ends=(0.2, 0.7)), 0)
        k = k + np.where(front, fold(q.x, q.y, [(s * 0.112, 1.052), (s * 0.090, 1.008), (s * 0.074, 0.955)], 0.008, 0.06, light=-0.6 * s, ends=(0.3, 0.6)), 0)
        k = k + np.where(~front, fold(q.x, q.y, [(s * 0.128, 0.982), (s * 0.102, 0.930), (s * 0.090, 0.862)], 0.010, 0.10, light=0.7 * s, ends=(0.2, 0.7)), 0)
        # gathered by the elastic band
        for x, h, d in ((0.046, 0.030, 0.07), (0.072, 0.044, 0.10), (0.101, 0.034, 0.08), (0.126, 0.050, 0.10)):
            k = k + np.where(front, fold(q.x, q.y, [(s * x, 0.760), (s * (x + 0.003), 0.760 + h * 0.6), (s * (x + 0.010), 0.760 + h * 1.5)], 0.0065, d, light=0.6, ends=(0.05, 0.6)), 0)
        for x, h, d in ((0.014, 0.040, 0.08), (0.040, 0.028, 0.06), (0.068, 0.046, 0.10), (0.097, 0.034, 0.08), (0.122, 0.048, 0.10)):
            k = k + np.where(~front, fold(q.x, q.y, [(s * x, 0.760), (s * (x + 0.003), 0.760 + h * 0.6), (s * (x + 0.010), 0.760 + h * 1.5)], 0.0065, d, light=0.6, ends=(0.05, 0.6)), 0)
    return k - 0.14 * np.exp(-np.maximum(np.hypot(q.x, q.z - 0.0284) - 0.060, 0) / 0.006) * st(1.085, 1.105, q.y + 0.025 * st(-0.03, 0.03, -q.z))


def arm(q):
    d, x, y, edge = on_arm(q)
    k = close(q) - 0.32 * bell(d - 0.0009, 0.0010) - 0.07 * np.exp(-np.maximum(d, 0) / 0.005) + seam(edge, 0.22, 0.0011, 0.05, 0.005) - 0.10 * bell(edge + 0.0045, 0.0008)
    k = k - (0.30 + 0.22 * bell(np.mod(y, 0.0056) - 0.0028, 0.0012)) * bell(x, 0.0010) - 0.10 * st(110, 170, np.abs(q.a)) - 0.18 * np.exp(-np.maximum(0.336 - along(q.P), 0) / 0.007)
    x, y = q.a / 360 * 0.33, -along(q.P)
    for a, h, d in ((-0.120, 0.040, 0.08), (-0.078, 0.030, 0.06), (-0.034, 0.046, 0.09), (0.008, 0.030, 0.07), (0.052, 0.044, 0.09), (0.098, 0.032, 0.07), (0.140, 0.040, 0.08)):
        k = k + fold(x, y, [(a, -0.336), (a + 0.003, -0.336 + h * 0.6), (a + 0.010, -0.336 + h * 1.4)], 0.0065, d, light=0.6, ends=(0.05, 0.6))
    return k + arm_folds(q, "soft", 1.25)


def cotton(q):
    """the shirt: quiet, soft shade beside the edges of the jacket and under the band"""
    k = 1.0 - 0.17 * np.exp(-np.maximum(gap(q.y) - np.abs(q.x), 0) / 0.007) * (q.y > BAND - 0.004)
    k = k - 0.22 * np.exp(-np.maximum(LOW - q.y, 0) / 0.006) * ((q.y < LOW + 0.002) & ((np.abs(q.x) > 0.032) | (q.z > 0)))
    k = k + seam(q.y - HEM - 0.0095, 0.15, 0.0010, 0.02, 0.004) - 0.10 * (q.y < HEM + 0.0008)
    k = k + fold(q.x, q.y, [(-0.044, 0.948), (-0.012, 0.925), (0.020, 0.930)], 0.008, 0.07) + fold(q.x, q.y, [(0.040, 0.850), (0.012, 0.828), (-0.022, 0.836)], 0.008, 0.07, light=-0.5) + fold(q.x, q.y, [(-0.034, 0.782), (0.0, 0.768), (0.030, 0.774)], 0.007, 0.06)
    return k


def back_band(top):
    """the band across the back as it is seen from far away"""
    def f(u, v):
        x = (np.asarray(u, float) - 0.5) * 0.236
        p, n = top.place(x, np.interp(np.abs(x), [0, 0.040, 0.080, 0.128], [1.020, 1.0195, 1.0145, 1.002]) + (np.asarray(v, float) - 0.5) * 0.017, True)
        return p + n * 0.005

    s = Sheet(f, None, (3, 1), 2, 1.0, out=1, name="far band", bones=sewn(top, HEM), fine=0.1)
    s.out = 1 if s.normal(np.array([0.5]), np.array([0.5]), raw=True)[0, 2] * s.out > 0 else -1
    return s


def make(folder):
    ys, ts = [0.758, 0.764, 0.773, 0.790, 0.815, 0.845, 0.875, 0.905], [0.014, 0.032, 0.06, 0.09, 0.122, 0.156, 0.182, 0.2003, 0.222, 0.25, 0.283, 0.314, 0.336]
    roomy = lambda a, t: np.interp(t, [0.0, 0.06, 0.20, 0.30, 0.322, 0.336], np.array([0, 4, 5, 5, 6, 0]) * mm)
    top = Top(1.0, ys, ts, neck, out=over, arm=roomy, light=1.0, hand=0.02)
    front = Front(top, gap)
    n = top.n
    bones = lambda q: trunk(q, HEM)

    # the band: its two middle columns end at the opening
    hem = ribbed(top, LOW, BAND)
    G = hem.G
    for j in range(G.shape[1]):
        G[15, j], G[13, j] = G[15, j] * [0, 1, 1] + [0.031, 0, 0], G[13, j] * [0, 1, 1] - [0.031, 0, 0]
    hem = Patch(G, col=0, shade=hem.shade, bones=bones, loop=True, near=(np.arange(29), np.arange(6)), far=([0, 2.5, 5, 7, 9, 11, 13, 15, 17, 19, 21, 23, 25.5, 28], [1.7, 5]), weld=False, fine=1.1, hole=[(13, 15, -1, 9)], name="band")

    neck_, end = open_collar(54, [(0.0588, 1.1350), (0.0605, 1.1470), (0.0590, 1.1520)], [(0.0650, 1.1730), (0.0610, 1.1810), (0.0565, 1.1850)], ribs_=1.0, far=6)
    E = G[15, [1, 2, 4]]
    below = (E, np.tile(unit(G[16, 3] - G[15, 3]), (3, 1)), np.tile([0.15, 0, -1.0], (3, 1)))
    tape = front.tape(below=below, above=[k[1:] for k in end], rows=[0, 2, 3, 4, 5, 7, 9, 11, 13, 14, 15, 16, 17, 18, 19, 21])

    shirt = Top(1.0, [0.697, 0.690, 0.700, 0.742, 0.790, 0.845, 0.905], ts, shirt_neck, out=inner, yoke=2, light=0.8, hand=0.014)
    m = shirt.n
    a = np.concatenate([np.linspace(0, 180, 9), np.linspace(157.5, 0, 8)])
    ring_ = shirt_neck(a) * np.where(np.arange(17) < 9, -1, 1)[:, None] ** np.array([1, 0, 0])
    way_ = unit((ring_ - [0, 0, 0.0284]) * [1, 0, 1])
    R = np.stack([ring_ + way_ * o + [0, h, 0] for o, h in ((0.0040, -0.0050), (0.0034, 0.0), (0.0004, 0.0085), (-0.0025, 0.0098), (-0.0050, 0.0070), (-0.0050, -0.006))], 1)
    sheets = [
        top.trunk(HEM, col=lambda q: np.where(on_pocket(q) | on_yoke(q), 2, 0), shade=body, far=([0, 2.5, 5, 7, 9, 11, 13, 15, 17, 19, 21, 23, 25.5, 28], [0, 3, n, n + 2, n + 4, n + 6, n + 9]), name="trunk"),
        top.sleeve(col=lambda q: np.where(on_arm(q)[0] < 0, 2, 0), shade=arm, far=(np.arange(0, 21, 2), [0, 5, 8, 11, 13]), name="sleeve"),
        back_band(top),
        hem,
        ribbed_cuff(),
        neck_,
        tape,
        # the shirt: a strip all round below the band, the breast in the opening (it goes with the jacket over it, or it comes through when the arms go forward), its neck
        Patch(shirt.G[:, 1:4], col=1, shade=shirt.painted(cotton, 7), bones=bones, loop=True, far=([0, 5, 9, 13, 15, 19, 23, 28], [0, 1.7]), name="shirt below"),
        Patch(between(shirt, lambda y: gap(y) + 0.018, slice(2, None)), col=1, shade=shirt.painted(cotton, 7), bones=sewn(top, HEM), near=(np.arange(7), [1, 3, 4.5, 7, 9.5, 11.5, 14]), far=([0, 3, 6], [0, 4, 7.5, 14]), fine=1.1, name="shirt"),
        Patch(R, col=1, shade=lambda q: 1.0 + ribs(q.r, 0.0080) * 0.7 * st(1.0, 1.5, q.j) * st(3.6, 3.0, q.j) - 0.24 * bell(q.j - 0.9, 0.35) - 0.28 * st(3.6, 5, q.j), bones=CHEST, loop=True, near=(np.linspace(0, 16, 17), np.arange(6)), far=(np.linspace(0, 16, 6), [1, 3]), weld=False, fine=1.0, name="neckband"),
    ]
    save(folder, "top_street", sheets, ["cloth", "acc", "acc2"], rest="#fdfaf4", hem=dict(y=0.693, rx=0.122, rz=0.099, cz=-0.013), lap=1, stand=1)


if __name__ == "__main__":
    run({"top_street": make})
