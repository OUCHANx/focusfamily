"""月がらニット: a soft round sweater like the evening sky. A large moon and one star beside it a little out of the middle of the breast, tiny stars on the shoulders, on the sleeves and behind; neck, cuffs and hem ribbed in a colour of their own.
python top_moonknit.py <parts folder>"""
from common.knit import *

HEM, BAND, MIX = 0.685, 0.744, 0.85
MOON, STAR = (0.014, 0.944, 0.061), (-0.072, 1.014, 0.0225)
body_ = shaped(
    [0, 30, 60, 90, 120, 150, 180],
    [0.738, 0.744, 0.754, 0.775, 0.81, 0.86, 0.90, 0.94],
    [[137, 139, 142, 142, 128, 108, 98], [144, 147, 151, 151, 138, 116, 106], [147, 151, 157, 158, 146, 123, 113], [147, 152, 159, 161, 149, 127, 115], [145, 150, 158, 160, 149, 126, 114], [142, 147, 154, 154, 146, 121, 106], [139, 142, 148, 148, 142, 114, 98], [134, 136, 142, 139, 136, 108, 91]],
    MIX,
)


def neck(a):
    r = 0.064
    return np.stack([np.sin(np.radians(a)) * r, round_(a, 1.096, 1.137, 1.148), 0.0284 - np.cos(np.radians(a)) * r], 1)


def loose(a, t):
    return np.interp(t, [0.0, 0.04, 0.10, 0.20, 0.28, 0.312, 0.328, 0.340], np.array([0, 1, 2, 3, 5, 5, 1, -4]) * mm)


moon = rounded(lambda x, y: crescent(x, y, MOON[2], cut=0.83, off=0.43, tilt=40), 0.066, 0.0034)
star_ = rounded(lambda x, y: star(x, y, 1.0, inner=0.56), 1.05, 0.085)
# small stars: x, y, half size, turn
FRONT = [(0.096, 1.050, 0.0120, 14), (-0.090, 1.076, 0.0080, -10), (0.044, 1.050, 0.0072, -20), (-0.094, 0.908, 0.0105, 20), (-0.048, 0.836, 0.0076, -18), (0.056, 0.822, 0.0100, 10), (0.106, 0.900, 0.0070, 0), (-0.104, 0.790, 0.0068, 6)]
FAR = [(0.088, 1.036, 0.0165), (-0.086, 0.902, 0.0150), (0.058, 0.828, 0.0165), (-0.046, 0.816, 0.0140)]
BACK = [(-0.088, 0.930, 0.0085, 22), (0.030, 0.918, 0.0070, -8), (0.090, 0.882, 0.0105, 8), (-0.040, 0.856, 0.0110, -12), (0.028, 0.806, 0.0075, 16), (-0.096, 0.800, 0.0070, 0)]
ARM_ = [(0.012, 0.108, 0.0110, 10), (-0.046, 0.166, 0.0080, -14), (0.054, 0.186, 0.0075, 18), (-0.010, 0.246, 0.0095, 6), (0.044, 0.292, 0.0070, -10), (-0.066, 0.300, 0.0075, 12)]
# the Great Bear high on the back, where a chair does not hide it: seven stars, joined by a thin thread
BEAR = np.array([[1.00, 0.60], [0.95, 0.24], [0.63, 0.17], [0.58, 0.43], [0.36, 0.50], [0.19, 0.58], [0.0, 0.42]])
BEAR = (BEAR - [0.5, 0.40]) * 0.172 @ np.array([[math.cos(0.20), math.sin(0.20)], [-math.sin(0.20), math.cos(0.20)]]) + [0.0, 1.018]
THREAD = [(0, 1), (1, 2), (2, 3), (3, 0), (3, 4), (4, 5), (5, 6)]


def make(folder):
    ys = [0.738, 0.744, 0.754, 0.775, 0.805, 0.84, 0.875, 0.907]
    ts = [0.014, 0.038, 0.072, 0.106, 0.14, 0.172, 0.2003, 0.226, 0.255, 0.285, 0.310, 0.328, 0.340]
    top = Top(MIX, ys, ts, neck, out=body_, arm=loose, light=0.85, hand=0.014)
    n = top.n
    roll = neck_roll(foot=(1.090, 1.131, 1.142), high=0.030, r=(0.0700, 0.0690, 0.0635, 0.0570), thick=0.0085, col=1)

    def signs(q):
        """metres outside of the moon and the stars of the trunk"""
        d = np.minimum(moon(q.x - MOON[0], q.y - MOON[1]), star_(q.x - STAR[0], q.y - STAR[1], -12, STAR[2]))
        e = np.full(d.shape, 9.0)
        for a, b, r, t in FRONT:
            d = np.minimum(d, star_(q.x - a, q.y - b, t, r))
        for a, b, r, t in BACK:
            e = np.minimum(e, star_(q.x - a, q.y - b, t, r))
        for k, (a, b) in enumerate(BEAR):
            e = np.minimum(e, star_(q.x - a, q.y - b, k * 23 % 40 - 20, 0.0112))
        for a, b in THREAD:
            e = np.minimum(e, line_(q.x, q.y, BEAR[a], BEAR[b], 0.0026, (0.0118, 0.0118)))
        return np.where(q.z < 0.012, d, e)

    def spots(q):
        x, y, d = q.a / 360 * 0.355, along(q.P), 9.0
        for a, b, r, t in ARM_:
            d = np.minimum(d, star_(x - a, b - y, t, r))
        return d

    def silver(q):
        """the moon is a little round: light on its back, shade towards its hollow, three soft dimples"""
        x, y = q.x - MOON[0], q.y - MOON[1]
        d, front = moon(x, y), q.z < 0.012
        c, s = math.cos(math.radians(40)), math.sin(math.radians(40))
        k = 0.03 - 0.085 * st(-0.2, 1.0, (x * c + y * s) / MOON[2] + 0.75)
        for a, b, r in ((-0.020, -0.042, 0.0072), (-0.043, -0.012, 0.0055), (0.012, -0.050, 0.0048)):
            e = np.hypot(x - a, y - b) - r
            k = k - 0.10 * st(0.0010, -0.0010, e) + 0.05 * bell(e + 0.0006, 0.0010) * (y < b)
        return np.where(front & (d < 0), k, 0)

    def edge(d):
        """knitted in: a fine line round every sign; on white cloth it is all that shows the moon"""
        return 0.26 * np.where(d > 0, np.exp(-((d / 0.0021) ** 2)), 0) + 0.05 * np.where(d > 0, np.exp(-d / 0.0045), 0)

    def close(q):
        hollow = (np.stack([np.abs(q.x), q.y, q.z], -1) - [0.140, 0.942, 0.020]) * [1, 0.8, 0.6]
        return 1 - 0.15 * np.exp(-np.linalg.norm(hollow, axis=-1) / 0.020)

    def body(q):
        k, front = close(q) - 0.20 * np.exp(-np.maximum(q.y - BAND, 0) / 0.006) + beside(q, roll), q.z < 0.012
        d = signs(q)
        k = k + silver(q)
        k = k - edge(d) + np.where(d < 0, 0.03 - 0.06 * np.exp(d / 0.0016), 0)
        k = k + seam(q.off - 0.0016, 0.18, 0.0014, 0.06, 0.006) * (q.off > 0)
        for x, h, w, back in ((-0.105, 0.036, 0.07, 0), (-0.052, 0.022, 0.05, 0), (0.066, 0.028, 0.05, 0), (0.112, 0.036, 0.07, 0), (-0.085, 0.040, 0.07, 1), (-0.030, 0.026, 0.05, 1), (0.036, 0.034, 0.06, 1), (0.092, 0.030, 0.07, 1)):
            s = np.sign(x)
            k = k + np.where(front != bool(back), fold(q.x, q.y, [(x, 0.740), (x + 0.004 * s, 0.740 + h * 0.6), (x + 0.012 * s, 0.740 + h * 1.5)], 0.007, w, ends=(0.05, 0.6)), 0)
        for s, back, w in ((-1, 0, 0.060), (1, 0, 0.055), (-1, 1, 0.060), (1, 1, 0.065)):
            k = k + np.where(front != bool(back), fold(q.x, q.y, [(s * 0.128, 0.955), (s * 0.108, 0.912), (s * 0.102, 0.860), (s * 0.106, 0.812)], 0.010, w, light=0.6 * s, ends=(0.2, 0.7)), 0)
        return k

    def arm(q):
        k = close(q) - 0.10 * st(110, 170, np.abs(q.a)) - 0.17 * np.exp(-np.maximum(0.338 - along(q.P), 0) / 0.007)
        k = k + seam(q.off - 0.0020, 0.16, 0.0016, 0.10, 0.006)
        d = spots(q)
        return k + arm_folds(q, "soft") - edge(d)

    hold = lambda q: trunk(q, HEM, arms=top.low)
    skin = Skin(top)
    # the moon and its star from afar
    arc = lambda x, r, half: np.stack([x[0] + r * np.cos(a := np.radians(np.linspace(40 + half, 400 - half, 9))), x[1] + r * np.sin(a)], 1)
    m = np.array(MOON[:2])
    hollow = m + np.array([math.cos(math.radians(40)), math.sin(math.radians(40))]) * 0.43 * MOON[2]
    x, y, r = STAR
    far_i = [0, 2.5, 5, 7, 9, 11.5, 14, 16.5, 19, 21, 23, 25.5, 28]
    sheets = [
        top.trunk(HEM, shade=body, col=lambda q: np.where(signs(q) < 0, 2, 0), far=False, name="trunk", fine=1.25),
        only_far(top.trunk(HEM, shade=close, far=(far_i, [0, 3, n, n + 2, n + 4, n + 6, n + 9]), name="trunk from afar")),
        top.sleeve(shade=arm, col=lambda q: np.where(spots(q) < 0, 2, 0), far=False, name="sleeve"),
        only_far(top.sleeve(shade=close, far=(np.arange(0, 21, 2), [0, 5, 9, 12, 13]), name="sleeve from afar")),
        far_sign(skin, (arc(m, MOON[2] * 1.04, 51), arc(hollow, 0.80 * MOON[2], 77)), 2, hold),
        far_sign(skin, star_far(x, y, r * 0.8, -12), 2, hold, name="star from afar"),
        # never a moon with one star alone: on red or green that would be the sign of a faith and of a flag. From afar a small star is a square on its corner
        *[far_sign(skin, (np.array([[a, b + c], [a + c * 0.8, b]]), np.array([[a - c * 0.8, b], [a, b - c]])), 2, hold, name="small star from afar") for a, b, c in FAR],
        hem(top, HEM, BAND, col=1, fine=1.05),
        cuff(0.332, 0.394, 1.0, col=1, fine=1.05),
        roll,
    ]
    save(folder, "top_moonknit", sheets, ["cloth", "acc", "acc2"], rest="#fdfaf4", hem=dict(y=0.690, rx=0.120, rz=0.098, cz=-0.012), lap=1)


if __name__ == "__main__":
    run({"top_moonknit": make})
