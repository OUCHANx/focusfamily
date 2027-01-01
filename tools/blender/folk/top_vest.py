"""ニットベスト: the knitted vest of a school over a white shirt. A deep V with two coloured lines, the same two at the hem, ribbed armholes, full soft shirt sleeves that are gathered into a cuff.
python top_vest.py <parts folder>"""
from common.knit import *

HEM, BAND = 0.687, 0.742
V = [(0.0235, 1.030), (0.0425, 1.074), (0.0565, 1.110)]
LOW = 0.984
MIX = 0.62
# the body: straight down, only a breath of cloth over the ribbed hem. Millimetres from the axis, from the front (0) to behind (180 degrees)
body_ = shaped(
    [0, 30, 60, 90, 120, 150, 180],
    [0.736, 0.742, 0.751, 0.770, 0.80, 0.85, 0.90, 0.94],
    [[134, 136, 139, 138, 124, 106, 97], [141, 143, 147, 146, 132, 112, 103], [144, 146, 151, 150, 137, 117, 107], [144, 147, 152, 152, 140, 119, 108], [142, 146, 151, 151, 140, 119, 107], [139, 143, 148, 147, 138, 115, 101], [136, 139, 143, 142, 136, 109, 95], [133, 136, 140, 137, 134, 107, 91]],
    MIX,
)


def neck(a):
    r = 0.050
    return np.stack([np.sin(np.radians(a)) * r, np.interp(a, [0, 90, 180], [1.122, 1.157, 1.161]), 0.0284 - np.cos(np.radians(a)) * r], 1)


def full(a, t):
    """a full shirt sleeve: narrow where it comes out of the vest, widest above the cuff, gathered there"""
    return np.interp(t, [0.0, 0.014, 0.05, 0.12, 0.20, 0.27, 0.305, 0.325, 0.338, 0.346], np.array([0, -5, -3.5, 0.5, 2, 5, 6.5, 4.5, -2, -9]) * mm)


def make(folder):
    ys = [0.736, 0.742, 0.751, 0.770, 0.80, 0.835, 0.87, 0.905]
    ts = [0.010, 0.028, 0.055, 0.085, 0.118, 0.150, 0.178, 0.2003, 0.222, 0.25, 0.28, 0.305, 0.323, 0.336, 0.346]
    top = Top(MIX, ys, ts, neck, out=body_, arm=full, light=0.85, hand=0.014)
    skin = Skin(top)
    line = vee(skin, LOW, V)
    n = top.n

    def close(q):
        hollow = (np.stack([np.abs(q.x), q.y, q.z], -1) - [0.137, 0.945, 0.020]) * [1, 0.8, 0.6]
        return 1 - 0.15 * np.exp(-np.linalg.norm(hollow, axis=-1) / 0.021)

    def body(q):
        d = inside(q, line)
        k = close(q) - 0.18 * np.exp(-np.maximum(q.y - BAND, 0) / 0.006)
        # fine ribs all over, hardly seen
        k = k + 0.36 * ribs(q.r, 0.0127)
        # it lies under the ribbed borders
        k = k - 0.13 * np.exp(-np.maximum(near_line(q.P * np.where(q.x[..., None] < 0, [-1, 1, 1], [1, 1, 1]), line) - 0.008, 0) / 0.006) - 0.13 * np.exp(-np.maximum(q.off - 0.013, 0) / 0.006)
        for s, back, pts, w, deep in (
            (1, 0, [(0.128, 0.930), (0.106, 0.890), (0.098, 0.830)], 0.010, 0.06),
            (-1, 0, [(-0.128, 0.930), (-0.108, 0.885), (-0.102, 0.835)], 0.010, 0.06),
            (1, 1, [(0.126, 0.945), (0.100, 0.900), (0.092, 0.835)], 0.010, 0.065),
            (-1, 1, [(-0.126, 0.945), (-0.102, 0.905), (-0.090, 0.845)], 0.010, 0.065),
        ):
            k = k + np.where((q.z > 0.02) == bool(back), fold(q.x, q.y, pts, w, deep, light=0.6 * s, ends=(0.2, 0.7)), 0)
        return np.where(d > 0, shirt(q, d), k)

    def arm(q):
        t = along(q.P)
        k = 1 - 0.09 * st(110, 170, np.abs(q.a)) - 0.24 * np.exp(-np.maximum(q.off - 0.004, 0) / 0.006) - 0.14 * np.exp(-np.maximum(0.346 - t, 0) / 0.006)
        # gathered at the cuff
        for a, h, d in ((-150, 0.030, 0.07), (-112, 0.042, 0.10), (-78, 0.030, 0.08), (-42, 0.046, 0.10), (-8, 0.034, 0.08), (28, 0.048, 0.10), (62, 0.032, 0.08), (98, 0.044, 0.10), (140, 0.030, 0.07)):
            x = a / 360 * 0.30
            k = k + fold(q.a / 360 * 0.30, -t, [(x, -0.345), (x + 0.002, -0.345 + h * 0.6), (x + 0.006, -0.345 + h * 1.4)], 0.0055, d, ends=(0.05, 0.6))
        return k + cotton(q)

    def button_(p):
        """a small button on the cuff, the slit beside it"""
        light = p.shade
        d = lambda q: np.hypot((q.u - 0.31) * p.wide, q.s - 0.030)
        p.shade = lambda q: light(q) - 0.20 * bell(d(q) - 0.0042, 0.0012) - 0.08 * bell(d(q) - 0.006, 0.002) - 0.16 * bell((q.u - 0.255) * p.wide, 0.0010) * (q.j < 2.5)
        return p

    white = lambda q: np.where(inside(q, line) > 0, 3, 0)
    far_i = [0, 2.5, 5, 7, 9, 11.5, 14, 16.5, 19, 21, 23, 25.5, 28]
    at = np.concatenate([[0, 0.062, 0.14, 0.23, 0.32, 0.41], np.linspace(0.50, 1, 8)])
    lines = [(0.0030, 0.0036, 1), (-0.0028, 0.0036, 2)]
    sheets = [
        top.trunk(HEM, shade=body, col=white, far=False, name="trunk"),
        only_far(top.trunk(HEM, shade=close, col=white, far=(far_i, [0, 3, n, n + 2, n + 4, n + 6, n + 9]), name="trunk from afar"), 0.3),
        top.sleeve(shade=arm, col=3, far=(np.arange(0, 21, 2), [0, 5, 9, 13, 15]), name="sleeve"),
        hem(top, HEM, BAND, lines=[(HEM + 0.035, 0.0062, 1), (HEM + 0.0235, 0.0062, 2)]),
        border(skin, line, at, lines=lines, start=0.46, end=1, bones=lambda q: trunk(q, HEM, arms=top.low), name="vee"),
        armband(top, skin, hem_=HEM),
        shirt_collar(skin, leaf=TUCKED),
        button_(wrist(0.6, 0.340, 0.389, r=(0.0350, 0.0318), col=3)),
    ]
    save(folder, "top_vest", sheets, ["cloth", "acc", "acc2"], rest="arms", hem=dict(y=0.690, rx=0.120, rz=0.098, cz=-0.008), lap=1)


if __name__ == "__main__":
    run({"top_vest": make})
