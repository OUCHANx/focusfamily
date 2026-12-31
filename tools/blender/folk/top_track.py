"""ジャージ: sports jacket with a stand-up collar, closed to the top. Shoulders and upper sleeves are of the light cloth, a curved seam runs round the whole body, and from it one broad light panel runs down the outside of each sleeve. (Never two or three lines side by side: that is the sign of a maker of sports clothes.) The zip is light on the dark cloth and dark on the light one.
python top_track.py <parts folder>"""
from common.hoods import *

HEM, BAND = 0.686, 0.744
mm = 1e-3
YOKE = height([(0, 1.040), (0.035, 1.037), (0.075, 1.020), (0.115, 1.001), (0.160, 0.994), (0.215, 0.995), (0.300, 1.000)], [(0, 0.990), (0.040, 0.992), (0.080, 0.997), (0.120, 0.998), (0.160, 0.994), (0.215, 0.995), (0.300, 1.000)])
ROUND, MID, WIDE = 0.31, 0.002, 0.030  # metres round a sleeve, the middle of its panel lies a little behind its outer side, how wide the panel is


def over(th, y):
    """straight and light; it falls over the band"""
    return np.interp(y, [0.738, 0.744, 0.753, 0.768, 0.79, 0.83], np.array([-5, 3, 7, 6, 3, 0]) * mm) + st(110, 165, th) * 5 * mm * bell(y - 0.875, 0.05)


def neck(a):
    r = 0.056
    return np.stack([np.sin(np.radians(a)) * r, np.interp(a, [0, 90, 180], [1.116, 1.152, 1.156]), 0.0284 - np.cos(np.radians(a)) * r], 1)


def change(light, line):
    """1 = light cloth: the lines have the other colour"""
    return np.where(light != line, 1, 0)


def close(q):
    hollow = (np.stack([np.abs(q.x), q.y, q.z], -1) - [0.135, 0.955, 0.020]) * [1, 0.8, 0.6]
    d = YOKE(q.P)
    return 1 + seam(q.off, 0.20, 0.0012, 0.07, 0.006) - 0.15 * np.exp(-np.linalg.norm(hollow, axis=-1) / 0.021) + seam(d, 0.24, 0.0011, 0.05, 0.0045) + 0.03 * bell(d - 0.0035, 0.002)


def zip_(q):
    return (q.z < 0) & (np.abs(q.x) < 0.0042)


def body(q):
    k, front = close(q), q.z < 0
    k = k + np.where(front, zipper(q.x, q.y), 0) - 0.20 * np.exp(-np.maximum(q.y - BAND, 0) / 0.006)
    for s in (-1, 1):
        # the pocket: one slanting cut with a sewn line beside it
        e, t = way(q.x, q.y, [(s * 0.100, 0.848), (s * 0.090, 0.812), (s * 0.077, 0.778)])
        k = k + np.where(front & (t > 0) & (t < 1), seam(e, 0.34, 0.0013, 0.09, 0.006) - 0.10 * bell(np.abs(e) - 0.0052, 0.0009), 0)
        k = k + np.where(front, fold(q.x, q.y, [(s * 0.126, 0.972), (s * 0.106, 0.925), (s * 0.094, 0.872)], 0.009, 0.075, light=0.6 * s, ends=(0.2, 0.7)), 0)
        k = k + np.where(~front, fold(q.x, q.y, [(s * 0.126, 0.978), (s * 0.100, 0.930), (s * 0.090, 0.866)], 0.009, 0.075, light=0.6 * s, ends=(0.2, 0.7)), 0)
        for x, h in ((0.036, 0.024), (0.085, 0.034), (0.118, 0.030)):
            k = k + fold(q.x, q.y, [(s * x, 0.740), (s * (x + 0.004), 0.740 + h * 0.6), (s * (x + 0.010), 0.740 + h * 1.4)], 0.007, 0.065, ends=(0.05, 0.6))
    # under the collar
    return k - 0.13 * np.exp(-np.maximum(np.hypot(q.x, q.z - 0.0284) - 0.060, 0) / 0.0055) * st(1.085, 1.105, q.y + 0.025 * st(-0.03, 0.03, -q.z))


def panel(q):
    """metres outside of the light cloth of a sleeve: the shoulder with the panel that hangs from it, the two corners between them a little round"""
    a, b = -YOKE(q.P), np.abs(q.a / 360 * ROUND + MID) - WIDE / 2
    return melt(a, b, 0.012)


def side_panel(top):
    """the panel as it is seen from far away"""
    p, m = Patch(top.S, loop=True), top.S.shape[1] - 1

    def f(u, v):
        i, j = 10 - MID / ROUND * 20 + (np.asarray(u, float) - 0.5) * WIDE / ROUND * 20, 6 + (m - 6) * np.asarray(v, float)
        at = lambda i, j: p.on([i], [j])[0, 0]
        i, j = np.broadcast_arrays(i, j)
        P = np.array([at(x, y) for x, y in zip(i.ravel(), j.ravel())])
        C = np.array([p.on(np.arange(20), [y])[:, 0].mean(0) for y in j.ravel()])
        return (P + unit(P - C) * 0.004).reshape(*i.shape, 3)

    s = Sheet(f, None, (1, 3), 1, 1.0, out=1, name="far panel", bones=sleeve, fine=0.1)
    s.out = 1 if s.normal(np.array([0.5]), np.array([0.3]), raw=True)[0, 0] > 0 else -1
    s.pair = True
    return s


def arm(q):
    d = panel(q)
    # the seam of the shoulder goes on as the edge of the panel
    k = close(q) - seam(YOKE(q.P), 0.24, 0.0011, 0.05, 0.0045) + seam(d, 0.24, 0.0011, 0.05, 0.0045) - 0.10 * st(110, 170, np.abs(q.a)) - 0.16 * np.exp(-np.maximum(0.338 - along(q.P), 0) / 0.007)
    return k + arm_folds(q, "soft")


def make(folder):
    ts = [0.014, 0.032, 0.055, 0.085, 0.115, 0.145, 0.172, 0.188, 0.2003, 0.213, 0.232, 0.265, 0.297, 0.320, 0.335]
    top = Top(0.5, [0.738, 0.744, 0.753, 0.775, 0.80, 0.835, 0.87, 0.905], ts, neck, out=over, arm=lambda a, t: 3 * mm * bell(t - 0.312, 0.022), light=0.85, hand=0.018)
    n = top.n
    stand = collar([(0.0605, 1.110), (0.0610, 1.1440), (0.0590, 1.1500)], [(0.0560, 1.1520), (0.0565, 1.1810), (0.0545, 1.1880)], rim=0.0034, line=1, inside=0.018, corner=0.004)
    plain, dark = stand.col, stand.shade
    end = lambda q: np.minimum(q.i, 32 - q.i) / 32 * 0.35
    stand.col = lambda q: np.where((end(q) < 0.0042) & (q.j < 6), 1, plain(q))
    stand.shade = lambda q: dark(q) + 0.30 * bell(end(q), 0.0019) * (q.j < 3.5) + zipper(end(q), q.y) * (q.j < 6)
    sheets = [
        top.trunk(HEM, shade=body, col=lambda q: change(YOKE(q.P) > 0, zip_(q)), far=(FAR_I, [0, 3, n, n + 2, n + 4, n + 6, n + 9]), name="trunk"),
        top.sleeve(shade=arm, col=lambda q: np.where(panel(q) < 0, 1, 0), far=(np.arange(0, 21, 2), [0, 5, 9, 12, 15]), name="sleeve"),
        side_panel(top),
        ribbed(top, HEM, BAND),
        ribbed_cuff(),
        stand,
        pull(top, 0, 1.090, hem=HEM),
        strip(top, 0, [0.750, 0.880, 1.030], 0.0085),
        strip(top, 0, [1.030, 1.112], 0.0085, col=0),
    ]
    save(folder, "top_track", sheets, ["cloth", "acc", "acc2"], rest="#fcfbf9", lap=1, hem=dict(y=0.692, rx=0.122, rz=0.100, cz=-0.010), stand=1)


if __name__ == "__main__":
    run({"top_track": make})
