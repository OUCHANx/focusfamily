"""スニーカー: low canvas shoes with a padded edge close round the ankle, toe cap, tongue, three laces, a row of small waves round the foot and a small star at the heel.
python shoe_sneaker.py <parts folder>"""
from common.below import *
from common.hat import in_star

HALF = [0, 0.085, 0.175, 0.26, 0.335, 0.397, 0.452, 0.5]
ROUND = HALF + [1 - x for x in HALF[-2::-1]]
SOLE = [
    (-128, 48, 1, 1, 1, 6),
    (-150, 72, 1, 1, 1, 46),
    (-159, 81, 8, 7, 7, 52),
    (-160, 81, 28, 22, 25, 52.5),
    (-153, 75, 30, 24, 27, 48.5),
]
UPPER = [
    (-152, 74, 30, 24, 27, 48),
    (-154, 76, 46, 38, 48, 51),
    (-146, 75, 61, 51, 67, 50),
    (-124, 74, 74, 64, 83, 46.5),
    (-94, 72, 86, 76, 97, 42.5, 0.94, 0.10),
    (-60, 70, 96, 88, 107, 40.5, 1.0, 0.03),
    (-47, 69, 102, 94, 113, 39.5, 1.0, 0.0),
    (-38, 63, 101, 93, 112, 36, 1.0, 0.0),
    (-31, 54, 88, 80, 98, 28.5, 1.0, 0.0),
]
SHOE = Shoe(UPPER, a=ROUND)
CAP = 2.05  # row of the seam behind the toe cap
LACES = (2.95, 3.72, 4.48)  # rows of the three laces


def mid(q):
    """metres from the middle line over the foot"""
    return (q.a - 0.5) * 0.30


def cap(q):
    """how far behind the edge of the toe cap (metres): it runs down to the sole at both sides"""
    x = np.abs(q.a - 0.5)
    return (q.k - CAP + 26 * np.maximum(x - 0.05, 0) ** 1.6) * 0.021


def lace(q):
    """metres outside of the nearest lace: three broad bands with round ends"""
    x = np.abs(mid(q))
    d = np.full(x.shape, 9.0)
    for n, k in enumerate(LACES):
        y = (q.k - k) * 0.028 - 0.10 * x
        d = np.minimum(d, np.hypot(np.maximum(x - (0.0165 - 0.0008 * n), 0), y) - 0.0042)
    return d


def opening(q):
    """metres outside of the slit in which the tongue lies"""
    w = np.interp(q.k, [CAP + 0.35, CAP + 0.62, 5.6], [0.0, 0.0105, 0.0135])
    return np.where(q.k < CAP + 0.35, 9, np.abs(mid(q)) - w)


def waves(q):
    """small round waves all round the foot, from the toe cap to the heel; metres from the line"""
    b = np.minimum(q.a, 1 - q.a)
    s = b * 0.36
    e = q.y - np.interp(b, [0, 0.10, 0.25, 0.42], [0.049, 0.046, 0.041, 0.045]) - 0.0040 * np.cos(s * TAU / 0.030)
    return np.abs(e) / np.sqrt(1 + (0.0040 * TAU / 0.030 * np.sin(s * TAU / 0.030)) ** 2)


def heel(q):
    """right and up on the heel, seen from behind"""
    x = np.where(q.a < 0.5, q.a, q.a - 1) * 0.33
    return x, q.y - 0.0845


def color(q):
    """0 the shoe, 1 its second colour (waves, star, edge of the tongue), 3 white (cap, laces)"""
    c, l = cap(q), lace(q)
    x, y = heel(q)
    white = np.maximum(st(0.0005, -0.0005, c), st(0.0005, -0.0004, l) * (q.k < 5.4))
    w = st(0.0026, 0.0016, waves(q)) * st(0.006, 0.008, c)
    star = (np.minimum(q.a, 1 - q.a) < 0.12) * in_star(x, y, 0.0140)
    inside = q.k > 7.35
    return np.where(inside[..., None], [0, 0, 1.0], amounts(1.0, (1, np.maximum(w, star) * (1 - white)), (3, white)))


def shade(q):
    c, l, o = cap(q), lace(q), opening(q)
    on = l < 0.0002
    k = np.ones(q.a.shape)
    # the tongue lies deeper, a sewn edge on both sides of it
    k = k - 0.17 * st(0.0004, -0.0006, o) - 0.25 * bell(o, 0.0010) * (q.k > CAP + 0.35) - 0.12 * bell(o - 0.0125, 0.0009) * (q.k > CAP + 0.3) * (q.k < 5.9)
    # the laces: clean bands with a line round them
    k = np.where(on, 1.04 - 0.05 * st(-0.0020, -0.0040, l), k - 0.40 * np.exp(-np.maximum(l, 0) / 0.0012))
    # the cap
    k = k - 0.34 * bell(c, 0.0011) * np.where(on, 0, 1) - 0.12 * bell(c + 0.0042, 0.0009) + 0.04 * bell(c + 0.020, 0.010)
    # the heel: a patch with the star, the padded edge
    b = np.minimum(q.a, 1 - q.a)
    e = (b - 0.118) * 0.33
    k = k + np.where((q.k > 0.2) & (q.k < 5.2), -0.24 * bell(e, 0.0011) - 0.10 * bell(e + 0.0042, 0.0009), 0)
    k = k - 0.20 * bell((q.k - 5.2) * 0.012, 0.0011) * (np.abs(mid(q)) > 0.012) + 0.05 * bell(q.k - 6.0, 0.4)
    # creases where the foot bends, a soft light over the instep
    for s in (-1, 1):
        x = (q.a - 0.5) * s
        for k0, m in ((3.1, 0.09), (3.75, 0.08)):
            k = k - m * bell((q.k - k0 + 3.0 * (x - 0.12)) * 0.026, 0.0028) * st(0.105, 0.13, x) * st(0.25, 0.18, x)
    k = k - 0.10 * st(0.5, 0.0, q.k) - 0.05 * bell(b - 0.27, 0.06)
    return np.where(q.k > 7.35, 0.70, np.where(q.k > 6.9, 0.72, k))


def sole_color(q):
    """white with one line in the colour of the shoe"""
    h = (q.k - 2.52) * 0.018
    return amounts(st(0.0021, 0.0013, np.abs(h)))


def sole_shade(q):
    k = 1.0 - 0.16 * st(3.3, 3.95, q.k) - 0.06 * st(2.3, 1.9, q.k)
    # the bumper over the toes: a finely ribbed piece
    x = np.abs(q.a - 0.5)
    p = np.abs(((q.a * 60) % 1) - 0.5)
    k = k - 0.13 * st(0.22, 0.12, p) * st(0.115, 0.105, x) * (q.k < 2.36) * (q.k > 2.02)
    return np.where(q.k < 1.2, 0.72, k)


def tongue():
    """it looks out above the laces"""
    u, v = np.meshgrid([-1, -0.55, 0, 0.55, 1], [0, 0.4, 0.85, 1.0, 0.97], indexing="ij")
    x0 = np.interp(-0.050, *np.array(Shoe.AXIS).T)
    thick = np.array([0.001, 0.0035, 0.0035, 0.0010, -0.0015])[None]
    x = x0 + u * np.array([0.0150, 0.0165, 0.0165, 0.0135, 0.0125])[None]
    y = 0.084 + 0.036 * v - 0.0045 * np.abs(u) ** 2.5 * v
    z = -0.0475 + 0.011 * v + 0.0085 * u * u - thick
    p = Cloth(np.stack([x, y, z], -1), col=lambda q: np.where(q.j > 1.55, 1, 0), shade=lambda q: 1.0 - 0.30 * st(0.9, 0.0, q.j) - 0.24 * bell((q.j - 1.5) * 0.014, 0.0010) - 0.22 * st(3.0, 3.8, q.j), bones=foot_bones, pair=True, far=False, weld=False, fine=0.9, name="tongue")
    n = np.cross(p.G[4, 1] - p.G[0, 1], p.G[2, 2] - p.G[2, 1])
    p.out = 1 if n[2] < 0 else -1
    return p


def make(folder):
    far = [0, 1, 3, 5.5, 7, 8.5, 11, 13, 14]
    sole = Shoe(SOLE, a=ROUND).piece(col=sole_color, shade=sole_shade, far=(far, [1, 3.9]), name="sole", weld=False, hand=0.006)
    upper = SHOE.piece(col=color, shade=shade, far=(far, [0, 2.6, 6.2]), name="upper", weld=False, fine=1.15)
    sock = bare_leg([0.052, 0.096, 0.122], [-0.010] * 3, n=10, far=False, col=2, shade=0.94, name="sock", weld=False, fine=0.3)
    finish(folder, "shoe_sneaker", [sole, upper, tongue(), sock], ["shoe", "shoeAcc", "sock"], rest="#fdfbf8", size=256)


if __name__ == "__main__":
    run({"shoe_sneaker": make})
