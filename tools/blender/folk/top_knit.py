"""ケーブルニット: the pullover of a school. A V with the white collar of a shirt, one small rope on each side of it that runs over the shoulder and down to the hem in front and behind, two coloured lines at neck, cuffs and hem.
python top_knit.py <parts folder>   (in the catalogue: top_cable)"""
from common.knit import *

HEM, BAND, MIX = 0.687, 0.741, 0.42
LOW = 1.008
V = [(0.0195, 1.041), (0.0400, 1.078), (0.0560, 1.111)]
ROPE = 0.0118
body_ = shaped(
    [0, 30, 60, 90, 120, 150, 180],
    [0.735, 0.741, 0.750, 0.769, 0.80, 0.85, 0.90, 0.94],
    [[133, 135, 137, 135, 121, 104, 95], [140, 142, 145, 143, 129, 110, 101], [143, 145, 149, 147, 134, 115, 105], [143, 146, 150, 149, 137, 117, 106], [141, 145, 149, 148, 137, 117, 105], [139, 142, 146, 143, 134, 113, 99], [137, 139, 141, 137, 130, 106, 93], [135, 137, 138, 132, 127, 104, 90]],
    MIX,
)


def neck(a):
    r = 0.050
    return np.stack([np.sin(np.radians(a)) * r, np.interp(a, [0, 90, 180], [1.122, 1.157, 1.161]), 0.0284 - np.cos(np.radians(a)) * r], 1)


def slim(a, t):
    return np.interp(t, [0.0, 0.03, 0.10, 0.20, 0.28, 0.312, 0.328, 0.338], np.array([0, 1, 2, 3, 4.5, 4.5, 1, -3]) * mm)


def make(folder):
    ys = [0.735, 0.741, 0.750, 0.769, 0.80, 0.835, 0.87, 0.905]
    ts = [0.012, 0.036, 0.07, 0.105, 0.14, 0.172, 0.2003, 0.226, 0.255, 0.285, 0.310, 0.327, 0.338]
    top = Top(MIX, ys, ts, neck, out=body_, arm=slim, light=0.85, hand=0.013)
    n = top.n
    skin = Skin(top)
    line = vee(skin, LOW, V)
    # the line of a rope: beside the V, over the shoulder, down behind
    up = np.array([0.738, 0.80, 0.86, 0.92, 0.97, 1.02, 1.06, 1.095])
    x_f = np.interp(up, [0.738, 0.95, 1.02, 1.06, 1.095], [0.052, 0.050, 0.053, 0.062, 0.0745])
    x_b = np.interp(up, [0.738, 0.95, 1.05, 1.095], [0.052, 0.052, 0.058, 0.072])
    over = skin.on(np.array([[0.0835, 1.14, z] for z in (-0.024, 0.002, 0.028, 0.050)]))[0]
    rope = along_cloth(skin, np.concatenate([top.place(x_f, up)[0], over, top.place(x_b, up, behind=True)[0][::-1]]))

    def close(q):
        hollow = (np.stack([np.abs(q.x), q.y, q.z], -1) - [0.137, 0.945, 0.020]) * [1, 0.8, 0.6]
        return 1 - 0.15 * np.exp(-np.linalg.norm(hollow, axis=-1) / 0.021)

    def body(q):
        side, long = track(q.P, rope)
        c, d = cable(side, long, ROPE, 0.036, 2)
        e = np.abs(side)
        k = close(q) - 0.18 * np.exp(-np.maximum(q.y - BAND, 0) / 0.006) + c - 0.15 * bell(e - ROPE - 0.0048, 0.0020) + 0.05 * bell(e - ROPE - 0.0088, 0.0020)
        # fine ribs between the ropes
        k = k + 0.42 * ribs(q.x + 0.0060, 0.0120) * st(ROPE + 0.010, ROPE + 0.016, -side) * (np.abs(q.x) < 0.045)
        k = k - 0.13 * np.exp(-np.maximum(near_line(q.P * np.where(q.x[..., None] < 0, [-1, 1, 1], [1, 1, 1]), line) - 0.008, 0) / 0.006)
        # the seam of the sleeve
        k = k + seam(q.off - 0.0016, 0.18, 0.0014, 0.06, 0.006) * (q.off > 0)
        for s, back, pts, w, deep in (
            (1, 0, [(0.128, 0.930), (0.106, 0.890), (0.100, 0.830)], 0.010, 0.06),
            (-1, 0, [(-0.128, 0.930), (-0.108, 0.885), (-0.102, 0.835)], 0.010, 0.06),
            (1, 1, [(0.126, 0.945), (0.104, 0.900), (0.096, 0.835)], 0.010, 0.065),
            (-1, 1, [(-0.126, 0.945), (-0.104, 0.905), (-0.096, 0.845)], 0.010, 0.065),
        ):
            k = k + np.where((q.z > 0.02) == bool(back), fold(q.x, q.y, pts, w, deep, light=0.6 * s, ends=(0.2, 0.7)), 0)
        v = inside(q, line)
        return np.where(v > 0, shirt(q, v, buttons=(1.062, 1.030)), k)

    def arm(q):
        k = close(q) - 0.10 * st(110, 170, np.abs(q.a)) - 0.17 * np.exp(-np.maximum(0.336 - along(q.P), 0) / 0.007)
        k = k + seam(q.off - 0.0020, 0.16, 0.0016, 0.10, 0.006)
        return k + arm_folds(q, "soft", 0.95)

    rib = cuff(0.330, 0.387, 0.90, lines=[(0.3580, 0.0062, 1), (0.3690, 0.0062, 2)])
    hold = lambda q: trunk(q, HEM, arms=top.low)
    white = lambda q: np.where(inside(q, line) > 0, 3, 0)
    far_i = [0, 2.5, 5, 7, 9, 11.5, 14, 16.5, 19, 21, 23, 25.5, 28]
    at = np.concatenate([[0, 0.062, 0.14, 0.23, 0.32, 0.41], np.linspace(0.50, 1, 8)])
    sheets = [
        top.trunk(HEM, shade=body, col=white, far=False, name="trunk"),
        only_far(top.trunk(HEM, shade=close, col=white, far=(far_i, [0, 3, n, n + 2, n + 4, n + 6, n + 9]), name="trunk from afar"), 0.3),
        top.sleeve(shade=arm, far=(np.arange(0, 21, 2), [0, 5, 9, 12, 13]), name="sleeve"),
        hem(top, HEM, BAND, lines=[(HEM + 0.0345, 0.0062, 1), (HEM + 0.0235, 0.0062, 2)]),
        rib,
        border(skin, line, at, lines=[(0.0030, 0.0036, 1), (-0.0028, 0.0036, 2)], start=0.52, end=1, bones=hold, name="vee"),
        shirt_collar(skin, leaf=TUCKED),
        peek(rib),
    ]
    save(folder, "top_knit", sheets, ["cloth", "acc", "acc2"], rest="#fdfaf4", hem=dict(y=0.690, rx=0.120, rz=0.097, cz=-0.008), lap=1)


if __name__ == "__main__":
    run({"top_knit": make})
