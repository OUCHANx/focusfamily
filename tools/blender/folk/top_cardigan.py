"""カーディガン: soft and a little too large, open to the breast. A ribbed border runs from the hem round the neck, on it five wooden buttons; slanting seams from the neck to the arm, two pockets, long ribbed cuffs, a white shirt in the opening.
python top_cardigan.py <parts folder>"""
from common.knit import *

HEM, BAND, MIX = 0.684, 0.742, 1.0
LOW = 0.958
V = [(0.0235, 1.003), (0.0440, 1.050), (0.0600, 1.096)]
WIDE = 0.0235  # the border
BUTTONS = [0.944, 0.8865, 0.829, 0.7715, 0.7135]
body_ = shaped(
    [0, 30, 60, 90, 120, 150, 180],
    [0.736, 0.742, 0.752, 0.775, 0.81, 0.86, 0.90, 0.94],
    [[137, 138, 141, 141, 128, 108, 98], [144, 146, 150, 150, 137, 115, 105], [146, 150, 156, 157, 145, 122, 112], [146, 151, 158, 160, 149, 126, 114], [144, 150, 157, 160, 149, 126, 113], [140, 146, 153, 154, 146, 120, 104], [136, 141, 147, 148, 143, 113, 96], [131, 134, 141, 140, 138, 108, 90]],
    MIX,
)


def neck(a):
    r = 0.050
    return np.stack([np.sin(np.radians(a)) * r, np.interp(a, [0, 90, 180], [1.122, 1.157, 1.161]), 0.0284 - np.cos(np.radians(a)) * r], 1)


def soft(a, t):
    """soft sleeves that fall over the cuff"""
    return np.interp(t, [0.0, 0.10, 0.20, 0.28, 0.312, 0.328, 0.340], np.array([0, 0, 1, 3, 4, 2, -2]) * mm)


def make(folder):
    ys = [0.736, 0.742, 0.752, 0.775, 0.805, 0.84, 0.875, 0.907]
    ts = [0.014, 0.042, 0.078, 0.114, 0.148, 0.178, 0.2003, 0.222, 0.25, 0.28, 0.308, 0.328, 0.342]
    top = Top(MIX, ys, ts, neck, out=body_, arm=soft, light=0.8, hand=0.016)
    n = top.n
    skin = Skin(top)
    line = vee(skin, LOW, V, back=(0.0, 1.161, 0.086))
    low = hem(top, HEM, BAND)
    lay = Over(skin, Front(skin, Skin(low, part=(1, 4.9))), LOW - 0.012, 0.012)

    def close(q):
        hollow = (np.stack([np.abs(q.x), q.y, q.z], -1) - [0.140, 0.940, 0.020]) * [1, 0.8, 0.6]
        return 1 - 0.15 * np.exp(-np.linalg.norm(hollow, axis=-1) / 0.020)

    def body(q):
        k, front = close(q) - 0.20 * np.exp(-np.maximum(q.y - BAND, 0) / 0.006), q.z < 0.012
        x = np.abs(q.x)
        # the seams from the neck to the arm
        for on, pts in ((front, [(0.060, 1.122), (0.084, 1.066), (0.108, 1.012), (0.133, 0.966)]), (~front, [(0.044, 1.156), (0.080, 1.088), (0.112, 1.018), (0.138, 0.957)])):
            d, t = way(x, q.y, pts)
            k = k + np.where(on & (t < 1), seam(d, 0.22, 0.0016, 0.07, 0.007) + 0.03 * bell(d + 0.006, 0.004), 0)
        # under the border, the buttons lie on that
        k = k - 0.17 * np.exp(-np.maximum(near_line(q.P * np.where(q.x[..., None] < 0, [-1, 1, 1], [1, 1, 1]), line) - WIDE / 2, 0) / 0.006) * (q.y > LOW - 0.02)
        k = k - np.where(front & (q.y < LOW + 0.01), 0.17 * np.exp(-np.maximum(x - WIDE / 2, 0) / 0.006), 0)
        k = k - np.where(front, 0.15 * np.exp(-np.maximum(bag(q), 0) / 0.0055), 0)
        for x0, h, d, back in ((-0.112, 0.036, 0.07, 0), (0.030, 0.022, 0.05, 0), (0.116, 0.032, 0.07, 0), (-0.085, 0.040, 0.07, 1), (-0.030, 0.026, 0.05, 1), (0.036, 0.034, 0.06, 1), (0.092, 0.030, 0.07, 1)):
            s = np.sign(x0)
            k = k + np.where(front != bool(back), fold(q.x, q.y, [(x0, 0.738), (x0 + 0.004 * s, 0.738 + h * 0.6), (x0 + 0.012 * s, 0.738 + h * 1.5)], 0.007, d, ends=(0.05, 0.6)), 0)
        for s, back, d in ((-1, 0, 0.060), (1, 0, 0.052), (-1, 1, 0.060), (1, 1, 0.065)):
            k = k + np.where(front != bool(back), fold(q.x, q.y, [(s * 0.128, 0.952), (s * 0.104, 0.912), (s * 0.094, 0.860), (s * 0.100, 0.812)], 0.010, d, light=0.6 * s, ends=(0.2, 0.7)), 0)
        d = inside(q, line)
        return np.where(d > 0, shirt(q, d - 0.006, buttons=(1.070, 1.030, 0.990)), k)

    def arm(q):
        k = close(q) - 0.10 * st(110, 170, np.abs(q.a)) - 0.17 * np.exp(-np.maximum(0.340 - along(q.P), 0) / 0.007)
        return k + arm_folds(q, "soft")

    pocket, bag = pouch(top, 0.0715, 0.756, 0.066, 0.074, hem_=HEM)
    outside = bag
    bag = lambda q: outside(type("Q", (), {"x": np.abs(q.x), "y": q.y})())
    hold = lambda q: trunk(q, HEM, arms=top.low)

    def long(q):
        """the border is knitted lengthwise"""
        e = np.abs(q.c)
        return 0.75 * ribs(q.c + 0.0030, 0.0060) * st(WIDE * 0.5 - 0.001, WIDE * 0.5 - 0.004, e)

    flat = [(8.6, -1.4), (8.0, 2.6), (3.4, 4.0), (-3.4, 4.0), (-8.0, 2.8), (-8.7, -1.6)]
    # one strip: from under the left side up the right one, round the neck, down the left side to the hem
    left = line[::-1] * [-1, 1, 1]
    end = [[-0.0070, LOW + 0.017, left[-1][2]], [-0.0004, LOW - 0.016, left[-1][2] - 0.001]] + [[0, y, -0.14] for y in (0.90, 0.84, 0.78, 0.75, 0.72, HEM + 0.0012)]
    way_ = np.concatenate([[[0.0035, LOW + 0.004, line[0][2]]], line[1:], left[1:-2], end])
    f = curve(way_)(np.linspace(0, 1, 400))
    p, back_ = np.linspace(0, 1, 400), np.argmax(f[:, 2])
    # below the V its corners stand at the heights of the rows of the trunk: no corner of the cloth comes through
    low_ = [p[200 + np.abs(f[200:, 1] - y).argmin()] for y in [LOW - 0.014] + ys[::-1][:-1] + [0.733, 0.710]]
    at = np.concatenate([p[back_] * np.array([0, 0.15, 0.29, 0.43, 0.56, 0.68, 0.78, 0.86, 0.93]), p[back_] + (low_[0] - p[back_]) * np.array([0, 0.055, 0.11, 0.18, 0.27, 0.39, 0.53, 0.68, 0.82, 0.92]), low_, [1.0, 1.0]])
    thick = np.concatenate([[0.2, 0.7], np.ones(len(at) - 3), [-0.1]])
    thick[-12:-8] = 1.35
    strip = border(lay, way_, at, width=WIDE, profile=flat, rib=0, shade=long, pair=False, fine=1.5, bones=hold, thick=thick, name="border")
    P, N = lay.on(np.array([[0, y, -0.14] for y in BUTTONS]))
    white = lambda q: np.where(inside(q, line) > 0, 1, 0)
    far_i = [0, 2.5, 5, 7, 9, 11.5, 14, 16.5, 19, 21, 23, 25.5, 28]
    # from afar the shirt in the opening is a piece of its own with a clean edge: painted on the few corners of the trunk it was a white blot
    v = curve(line)(np.linspace(0, 1, 120))
    v = v[v[:, 2] < -0.04]
    y = np.array([LOW + 0.004, 0.985, 1.020, 1.062, v[:, 1].max()])
    P_ = np.stack([np.stack([k * np.interp(y, v[:, 1], v[:, 0]), y, np.interp(y, v[:, 1], v[:, 2])], -1) for k in (-1.0, 0.0, 1.0)])
    P_, N_ = skin.on(P_)
    chest = only_far(Patch(P_ + N_ * 0.005, col=1, bones=hold, far=([0, 1, 2], np.arange(5)), weld=False, name="shirt from afar", out=1), 0.3)
    chest.out = chest.out if (np.cross(P_[2, 2] - P_[0, 2], P_[1, 3] - P_[1, 1])[2] < 0) else -chest.out
    sheets = [
        chest,
        top.trunk(HEM, shade=body, col=white, far=False, name="trunk"),
        only_far(top.trunk(HEM, shade=close, far=(far_i, [0, 3, n, n + 2, n + 4, n + 6, n + 9]), name="trunk from afar"), 0.3),
        top.sleeve(shade=arm, far=(np.arange(0, 21, 2), [0, 5, 9, 12, 14]), name="sleeve"),
        low,
        cuff(0.336, 0.402, 1.0),
        strip,
        shirt_collar(skin, col=1),
        pocket,
    ] + [disc(p + m * 0.0036, m, n=10, bones=hold) for p, m in zip(P, N)]
    save(folder, "top_cardigan", sheets, ["cloth", "acc", "acc2"], rest="#fdfaf4", hem=dict(y=0.690, rx=0.120, rz=0.098, cz=-0.014), lap=1)


if __name__ == "__main__":
    run({"top_cardigan": make})
