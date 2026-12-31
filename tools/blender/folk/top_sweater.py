"""ざっくりセーター: thick and round. A broad plait runs up the middle of the front (it really stands out), a narrow rope on each side of it, the same behind, one rope down every sleeve; a ribbed neck that stands a little, shoulders that drop, thick cuffs that are turned up.
python top_sweater.py <parts folder>"""
from common.knit import *

HEM, BAND, MIX = 0.683, 0.746, 1.0
PLAIT, ROPE, SIDE_ = 0.030, 0.0125, 0.0665  # half widths of the cables; how far the ropes stand from the middle
body_ = shaped(
    [0, 30, 60, 90, 120, 150, 180],
    [0.740, 0.746, 0.756, 0.778, 0.81, 0.86, 0.90, 0.94],
    [[139, 141, 145, 145, 131, 110, 100], [147, 150, 155, 156, 142, 119, 108], [150, 154, 161, 163, 150, 126, 115], [150, 156, 164, 166, 154, 130, 118], [148, 154, 163, 166, 154, 130, 117], [144, 150, 158, 160, 150, 124, 108], [140, 145, 152, 153, 146, 117, 100], [134, 137, 144, 143, 140, 110, 92]],
    MIX,
)


def neck(a):
    r = 0.062
    return np.stack([np.sin(np.radians(a)) * r, round_(a, 1.103, 1.140, 1.153), 0.0284 - np.cos(np.radians(a)) * r], 1)


def thick(a, t):
    return np.interp(t, [0.0, 0.04, 0.10, 0.20, 0.28, 0.312, 0.330, 0.342], np.array([0, 1.5, 3, 4, 5, 4, 0, -4]) * mm)


def make(folder):
    ys = [0.740, 0.746, 0.756, 0.778, 0.808, 0.842, 0.875, 0.907]
    ts = [0.014, 0.034, 0.064, 0.098, 0.132, 0.164, 0.186, 0.212, 0.240, 0.275, 0.308, 0.330, 0.342]
    top = Top(MIX, ys, ts, neck, out=body_, arm=thick, light=0.8, hand=0.012, lift=(0.002, 0.0))
    n = top.n
    low = hem(top, HEM, BAND, wider=0.0045, pitch=0.0115, deep=1.2)
    roll = neck_roll()
    # the line of a rope: up the front, round the neck over the shoulder, down behind
    up = np.array([0.742, 0.80, 0.86, 0.92, 0.98, 1.03, 1.07, 1.10])
    side_ = SIDE_ + 0.014 * st(1.035, 1.11, up)
    skin = Skin(top)
    over = skin.on(np.array([[0.0815, 1.14, z] for z in (-0.030, -0.005, 0.020, 0.045)]))[0]
    rope = along_cloth(skin, np.concatenate([top.place(side_, up)[0], over, top.place(side_, up, behind=True)[0][::-1]]))
    plait = lambda q: cable(q.x, q.y, PLAIT, 0.092, 3)
    ditch = lambda d, at: -0.13 * bell(d - at, 0.0022) + 0.04 * bell(d - at - 0.0045, 0.0022)

    def close(q):
        hollow = (np.stack([np.abs(q.x), q.y, q.z], -1) - [0.142, 0.940, 0.020]) * [1, 0.8, 0.6]
        return 1 - 0.15 * np.exp(-np.linalg.norm(hollow, axis=-1) / 0.020)

    def body(q):
        k, front, x = close(q) - 0.20 * np.exp(-np.maximum(q.y - BAND, 0) / 0.006), q.z < 0.012, np.abs(q.x)
        # the cables, each between two deep lines
        # (the ropes give way to the neck and run on over the shoulder)
        side, long = track(q.P, rope)
        a, d = cable(side, long, ROPE, 0.040, 2)
        b, e = plait(q)
        k = k + a + ditch(np.abs(side), ROPE + 0.0052)
        k = k + np.where(front, -0.16 * np.exp(-np.maximum(x - PLAIT, 0) / 0.004), b) + ditch(x, PLAIT + 0.0052)
        # the shade under the neck
        k = k + beside(q, roll)
        for x0, h, d_, back in ((-0.114, 0.036, 0.07, 0), (0.104, 0.030, 0.06, 0), (-0.096, 0.040, 0.07, 1), (0.100, 0.034, 0.07, 1)):
            s = np.sign(x0)
            k = k + np.where(front != bool(back), fold(q.x, q.y, [(x0, 0.742), (x0 + 0.004 * s, 0.742 + h * 0.6), (x0 + 0.012 * s, 0.742 + h * 1.5)], 0.007, d_, ends=(0.05, 0.6)), 0)
        for s, back, d_ in ((-1, 0, 0.060), (1, 0, 0.055), (-1, 1, 0.060), (1, 1, 0.065)):
            k = k + np.where(front != bool(back), fold(q.x, q.y, [(s * 0.132, 0.955), (s * 0.112, 0.912), (s * 0.106, 0.860), (s * 0.110, 0.812)], 0.010, d_, light=0.6 * s, ends=(0.2, 0.7)), 0)
        return k

    def arm(q):
        t = along(q.P)
        k = close(q) - 0.10 * st(110, 170, np.abs(q.a)) - 0.20 * np.exp(-np.maximum(0.326 - t, 0) / 0.007)
        # the shoulder drops: the seam lies a hand below it
        e = (t - 0.050 - 0.040 * (1 - np.cos(np.radians(q.a))) / 2) * 0.95
        k = k + (-0.22 * bell(e, 0.0021) - 0.08 * np.exp(-np.abs(e) / 0.007) + 0.05 * bell(e + 0.007, 0.004)) * st(176, 160, np.abs(q.a))
        x = q.a / 360 * 0.366
        c, d = cable(x, t, ROPE * 1.05, 0.042, 2)
        on = st(0.0, 0.006, e)
        return k + on * (c + ditch(np.abs(x), ROPE + 0.0058)) + 0.8 * arm_folds(q, "soft")

    def front(q):
        k, d = plait(q)
        e = PLAIT - np.abs(q.x)
        return 1.0 + k - 0.10 * bell(e, 0.0018) - 0.20 * np.exp(-np.maximum(q.y - BAND, 0) / 0.006) + beside(q, roll) + form(q, 0.8)

    hold = lambda q: trunk(q, HEM, arms=top.low)
    lap = Skin(low, part=(1.2, 4.6))

    def sign(q):
        d = np.minimum(np.minimum(q.u, 1 - q.u) * 0.030, np.minimum(q.v, 1 - q.v) * 0.020)
        return 1.03 - 0.26 * bell(d, 0.0010) - 0.12 * bell(d - 0.0028, 0.0006)

    love = lambda q: np.where(heart((q.u - 0.5) * 0.030, (q.v - 0.5) * 0.020, 0.0055) > 0, 3, 1)
    # from afar: a light plait between two dark lines
    far_i = [0, 1, 3, 5, 7, 9, 11, 13, 14, 15, 17, 19, 21, 23, 25, 27, 28]
    sheets = [
        top.trunk(HEM, shade=body, far=False, name="trunk"),
        only_far(top.trunk(HEM, shade=lambda q: body(q) - 0.10 * bell(np.abs(q.x) - 0.036, 0.004), far=(far_i, [0, 3, n, n + 2, n + 4, n + 6, n + 9]), name="trunk from afar")),
        top.sleeve(shade=arm, far=False, name="sleeve"),
        only_far(top.sleeve(shade=arm, far=(np.arange(0, 21, 2), [0, 6, 10, 13]), name="sleeve from afar")),
        low,
        turned(0.318, 0.390),
        roll,
        raised(top, 0.742, 1.106, PLAIT + 0.001, 0.0062, front, hem_=HEM),
        tag(lap, (-0.078, 0.715, -0.14), 0.030, 0.020, love, sign, bones=hold),
    ]
    save(folder, "top_sweater", sheets, ["cloth", "acc", None], rest="#fdfaf4", hem=dict(y=0.690, rx=0.122, rz=0.100, cz=-0.014), lap=1)


if __name__ == "__main__":
    run({"top_sweater": make})
