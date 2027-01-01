"""デニム: straight jeans, washed paler on the thighs, with seams and pockets in light thread and a broad turned-up hem that shows the pale inner side.
python pants_denim.py <parts folder>"""
from common.below import *

HIGH = 0.044  # of the turned-up hem
PALE = 0.30  # so much of the colour is left on the inner side


def out(a, y):
    """a little closer below the knee than the plain trousers, so that the turned hem stands out"""
    return -4.0 * mm * st(0.40, 0.30, y) * st(0.07, 0.12, y)


LEG_ = Leg([0.082, 0.136, 0.180, 0.235, 0.290, 0.340, 0.378, 0.410, 0.445, 0.490, 0.540, 0.580], out=out, hem=0.28, wave=1.5)
# the pocket behind: middle (metres from the middle line, height), half the width above and below, half the height
BX, BY, BW, BB, BH = 0.0700, 0.6560, 0.0370, 0.0320, 0.0430


def back_pocket(x, y):
    """metres outside of the five-cornered pocket (< 0 inside), and the height in it"""
    x, y = x - BX, y - BY
    w = np.interp(y, [-BH * 0.62, BH], [BB, BW])
    side = np.abs(x) - w
    point = -(y + BH * 0.62) * 0.93 + (np.abs(x) - BB) * 0.36 * 0.93 - 0.0
    d = np.maximum(np.maximum(side, y - BH), np.where(y < -BH * 0.30, point - (BH * 0.0), -9))
    return d, y


def opening(q):
    """the slanting front pocket: a curve from the waist to the outer seam; metres above it"""
    return mouth(q, [0.18, 0.21, 0.25, 0.30, 0.37, 0.44, 0.50], [0.732, 0.697, 0.672, 0.654, 0.642, 0.636, 0.634])


def threads(q):
    """all sewn lines of light thread"""
    side = (q.a - 0.5) * 0.44
    k = np.maximum(stitch(side - 0.0042, q.y), 0.0) * (q.y > 0.10)
    k = np.maximum(k, stitch(opening(q) - 0.0045, (q.a - 0.3) * 0.44) * (q.a < 0.5) * (q.a > 0.18) * (q.y < 0.74))
    d, y = back_pocket(q.x, q.y)
    behind = q.a > 0.5
    inside = np.abs(d + 0.0050)
    way_ = np.where(np.abs(q.x - BX) > 0.030, q.y, q.x)
    k = np.maximum(k, np.where(behind, stitch(inside, way_), 0))
    # one line across it, no more: nothing that looks like the sign of a maker
    k = np.maximum(k, np.where(behind & (d < -0.0050), stitch(y - BH + 0.0165, q.x), 0))
    # beside the seam in the middle behind; in front only the seam itself
    k = np.maximum(k, stitch(q.x - 0.0052, q.y) * (q.y > 0.612) * behind)
    return k


def color(q):
    x, front = across(q)
    # washed: the front of the thigh down to the knee, a breath behind
    y = q.y
    wash = 0.20 * bell(x + 0.004, 0.036) * np.where(front, 1, 0) * (st(0.30, 0.42, y) * st(0.71, 0.58, y)) + 0.10 * bell(x, 0.042) * np.where(front, 0, 1) * (st(0.52, 0.62, y) + 0.6 * bell(y - 0.33, 0.05))
    seam_ = 0.10 * bell((q.a - 0.5) * 0.44 + 0.004, 0.006)  # beside the thick seam it is worn paler
    return amounts(1 - wash - seam_ * 0.8, (1, threads(q)))


def shade(q):
    side = (q.a - 0.5) * 0.44
    k = 1.0 + leg_folds(q, ("crotch", "knee", "hem"), 1.35)
    k = k + seam(side, 0.26, 0.0014, 0.05, 0.006) * (q.y > 0.09)
    d, y = back_pocket(q.x, q.y)
    behind = q.a > 0.5
    k = k + np.where(behind, -0.26 * bell(d, 0.0013) - np.where(d > 0, 0.13 * np.exp(-np.maximum(d, 0) / 0.0045) * np.where(y > BH * 0.8, 0.3, 1), 0) + np.where(d < 0, 0.05, 0), 0)
    o = opening(q)
    k = k + np.where((q.a < 0.5) & (q.a > 0.18) & (q.y < 0.74), -0.30 * bell(o, 0.0014) - np.where(o > 0, 0.12 * np.exp(-np.maximum(o, 0) / 0.006), 0), 0)
    k = k + np.where(q.y > 0.604, seam(q.x - 0.0004, 0.24, 0.0012, 0.05, 0.006), 0)
    # under the turned hem's edge
    return k - 0.20 * np.exp(-np.maximum(q.y - (0.082 + HIGH) + 0.28 * q.z, 0) / 0.007)


def inner(q):
    """the turned hem: the pale side of the cloth, its seam and one line of thread"""
    side = (q.a - 0.5) * 0.44
    seam_ = st(0.0125, 0.0105, np.abs(side)) * 0.20
    t = np.maximum(stitch(np.abs(side) - 0.0112, q.h), stitch(q.h - HIGH + 0.0085, q.a * 0.44))
    inside = st(1.6, 1.2, q.j)
    return amounts(np.clip(PALE + 1.6 * seam_ + 0.4 * inside, 0, 1), (1, t * (q.j > 2.2)))


def inner_shade(q):
    side = (q.a - 0.5) * 0.44
    k = 1.02 + seam(np.abs(side) - 0.0125, 0.16, 0.0012, 0.03, 0.003) - 0.05 * bell(q.h - HIGH + 0.0125, 0.0016)
    x, front = across(q)
    for x0, s in ((-0.03, 1), (0.045, -1)):
        k = k + fold(x, q.h, [(x0, 0.004), (x0 + 0.006 * s, 0.018), (x0 + 0.010 * s, 0.036)], 0.006, 0.07, light=0.5 * s, ends=(0.1, 0.5))
    return k


def make(folder):
    far = ([0, 2.5, 4.7, 7, 9.3, 11.5, 14], [0.7, 4, 7.6, 12, 13, 14.6, 16])
    sheets = [
        LEG_.piece(color, shade, far=far),
        turnup(LEG_, HIGH, col=inner, shade=inner_shade, thick=0.0062, fine=1.05),
    ]
    finish(folder, "pants_denim", sheets, ["bottom", "bottomAcc", None], rest="#fdfcfa")


if __name__ == "__main__":
    run({"pants_denim": make})
