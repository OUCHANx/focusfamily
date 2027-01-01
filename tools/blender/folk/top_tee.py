"""シンプルTシャツ: a loose T-shirt that falls straight, sleeves that stand away a little; neckband, the edge of the sleeves and of the small breast pocket in the second colour. The arms are bare.
python top_tee.py <parts folder>"""
from common.sewn import *

HEM = 0.694
END = 0.143  # metres from the shoulder to the edge of the sleeve
POCKET = (-0.062, 0.962, 0.054, 0.055)
mm = 1e-3


def box(th, y):
    """a straight, roomy cut, closer than a jacket"""
    front = np.interp(y, [0.694, 0.75, 0.80, 0.85, 0.90, 0.95], [140, 139, 138, 137, 136, 137])
    side = np.interp(y, [0.694, 0.75, 0.80, 0.85, 0.90, 0.94], [140, 136, 131, 125, 120, 118])
    back = np.interp(y, [0.694, 0.75, 0.80, 0.85, 0.90, 0.94], [114, 109, 103, 97, 92, 90])
    c = np.cos(np.radians(th))
    want = np.where(c > 0, side + (front - side) * c**2, side + (back - side) * c**2) * mm
    want = want + 5 * mm * np.sin(np.radians(2 * th)) ** 2 * np.where(c > 0, 1, 0.8)
    return (want - measured("slim", th, y)) * (1 - st(0.93, 0.985, y)) - 0.0012 * (y < HEM + 0.0004)


def neck(a):
    a = np.asarray(a, float)
    r = np.interp(a, [0, 45, 90, 180], [56, 55.5, 54, 51]) * mm
    y = soft(np.array([1101.0, 1105.5, 1121, 1140, 1147, 1149.5, 1150])[:, None] * mm)(a / 30)[:, 0]
    return np.stack([np.sin(np.radians(a)) * r, y, 0.0284 - np.cos(np.radians(a)) * r], 1)


def make(folder):
    ys = [0.6965, HEM, 0.702, 0.735, 0.775, 0.815, 0.855, 0.895, 0.935]
    ts = [0.014, 0.034, 0.060, 0.090, 0.116, END - 0.0015, END, END - 0.010]
    wide = lambda a, t: np.interp(t, [0.0, 0.05, 0.10, END], np.array([0, -1.0, 1.0, 4.0]) * mm) - 0.0045 * (np.arange(len(ts)) == 7)
    top = Top(0.15, ys, ts, neck, out=box, arm=wide, light=0.9, hand=0.018)
    top.G[:, 0] = np.stack([top.G[:, 0, 0] * 0.95, top.G[:, 0, 1] + 0.004, 0.004 + (top.G[:, 0, 2] - 0.004) * 0.95], -1)
    ease_front(top)
    n, skin = top.n, Skin(top)
    band = rib_neck(skin, neck, hem=HEM)
    edge = band.G[:, 0]
    small = pocket(skin, *POCKET, band=1, point=0.007, r=0.006, hem=HEM)

    def close(q):
        hollow = (np.stack([np.abs(q.x), q.y, q.z], -1) - [0.131, 0.965, 0.020]) * [1, 0.7, 0.6]
        return 1 + seam(q.off, 0.22, 0.0012, 0.08, 0.006) - 0.14 * np.exp(-np.linalg.norm(hollow, axis=-1) / 0.021)

    def body(q):
        k, front = close(q), q.z < 0
        for s, back, pts, w, d in (
            (1, 0, [(0.122, 0.980), (0.100, 0.940), (0.086, 0.885)], 0.008, 0.08),
            (-1, 0, [(-0.122, 0.968), (-0.106, 0.925), (-0.098, 0.872)], 0.008, 0.07),
            (1, 0, [(0.112, 0.816), (0.074, 0.796), (0.030, 0.804)], 0.008, 0.07),
            (-1, 0, [(-0.110, 0.778), (-0.066, 0.757), (-0.018, 0.764)], 0.008, 0.07),
            (1, 1, [(0.122, 0.982), (0.098, 0.935), (0.088, 0.875)], 0.008, 0.08),
            (-1, 1, [(-0.122, 0.982), (-0.098, 0.930), (-0.088, 0.868)], 0.008, 0.08),
            (1, 1, [(0.112, 0.806), (0.062, 0.780), (0.006, 0.790)], 0.008, 0.07),
        ):
            k = k + np.where(front != bool(back), fold(q.x, q.y, pts, w, d, light=0.6 * s, ends=(0.15, 0.7)), 0)
        k = k - 0.20 * np.exp(-to_line(q.P, edge) / 0.0045) + near(q, small.line, 0.16)
        # below the sewn hem. No seam across the back: it ended in the middle of the cloth
        return k + seam(q.y - HEM - 0.013, 0.15, 0.0010, 0.03, 0.004) - 0.22 * (q.j < 0.6)

    def arm(q):
        t, d = along(q.P), 0.0125
        k = close(q) - 0.10 * st(110, 170, np.abs(q.a)) - 0.28 * (q.j > 6.6)
        k = k - 0.17 * np.exp(-np.abs(t - END + d) / 0.0028) * (q.j < 6.1) - 0.08 * bell(t - END, 0.0012)
        return k + fold(q.a / 360 * 0.32, -t, [(-0.03, -0.056), (0.02, -0.090), (0.075, -0.106)], 0.007, 0.07) + fold(q.a / 360 * 0.32, -t, [(0.115, -0.040), (0.085, -0.078), (0.050, -0.108)], 0.007, 0.07, light=-0.5)

    sheets = [
        top.trunk(HEM, shade=body, far=([0, 2.5, 5, 7, 9, 11.5, 14, 16.5, 19, 21, 23, 25.5, 28], [1, 4, n, n + 2, n + 4, n + 6, n + 9]), name="trunk"),
        top.sleeve(shade=arm, col=lambda q: np.where((along(q.P) > END - 0.0125) & (q.j < 6.3), 1, 0), far=(np.arange(0, 21, 2), [0, 4.4, 4.75, 6]), name="sleeve"),
        bare(0.100),
        band,
        small,
    ]
    save(folder, "top_tee", sheets, ["cloth", "acc", "skin"], rest="#fcfbf9", hem=dict(y=HEM, rx=0.122, rz=0.098, cz=-0.004), stand=1)


if __name__ == "__main__":
    run({"top_tee": make})
