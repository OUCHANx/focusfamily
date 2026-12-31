"""コットンパンツ: soft cotton trousers, easy at the thigh and narrower below the knee, large patch pockets with round corners in front and behind, the hems rolled up once.
python pants.py <parts folder>"""
from common.below import *

HIGH = 0.030  # of the rolled hem
LOW = 0.088
PALE = 0.80  # so much of the colour is left on the inner side


def out(a, y):
    """roomy at the thigh, narrower from the knee down: with the rolled hem that is what one sees from afar"""
    return (3.0 * st(0.60, 0.50, y) * st(0.36, 0.44, y) - 9.0 * st(0.40, 0.16, y)) * mm


LEG_ = Leg([LOW, 0.136, 0.180, 0.235, 0.290, 0.340, 0.378, 0.410, 0.445, 0.490, 0.540, 0.580], out=out, hem=0.24, wave=0.9)


def pocket(x, y, cx, cy, wide, high, r):
    """metres outside of a patch with two round corners below (< 0 inside); it is open above"""
    dx, dy = np.abs(x - cx) - (wide - r), (cy - high + r) - y
    return np.hypot(np.maximum(dx, 0), np.maximum(dy, 0)) + np.minimum(np.maximum(dx, dy), 0) - r


def shade(q):
    side = (q.a - 0.5) * 0.44
    behind = q.a > 0.5
    k = 1.0 + leg_folds(q, ("crotch", "knee", "hem"), 1.1) * st(0.0, 0.05, np.minimum(q.a, 1 - q.a))
    k = k + seam(side, 0.24, 0.0013, 0.05, 0.006) * (q.y > 0.10)
    # behind: a patch with a hem above and one button; in front: larger, further out, it goes up under the top
    d = np.where(behind, pocket(q.x, q.y, 0.076, 0.676, 0.0350, 0.045, 0.013), pocket(q.x, q.y, 0.0835, 0.680, 0.0360, 0.080, 0.018))
    d = np.where(behind, np.maximum(d, q.y - 0.700), d)
    on = np.where(behind, q.y > 0.600, q.y > 0.575)
    k = k + on * (-0.30 * bell(d, 0.0013) + np.where(d > 0, -0.13 * np.exp(-np.maximum(d, 0) / 0.0045), 0.035) - 0.15 * bell(d + 0.0052, 0.0009))
    b = np.hypot(q.x - 0.076, q.y - 0.6745)
    k = k + np.where(behind, -0.15 * bell(q.y - 0.6625, 0.0009) * (d < -0.005) - 0.30 * bell(b - 0.0052, 0.0011) + 0.10 * st(0.0050, 0.0040, b), 0)
    k = k + np.where(q.y > 0.604, seam(q.x - 0.0004, 0.24, 0.0012, 0.05, 0.006), 0)
    # above the rolled hem
    d = q.y - (LOW + HIGH) + 0.24 * q.z
    return k - 0.20 * np.exp(-np.maximum(d, 0) / 0.007) * st(-0.006, -0.001, d)


def color(q):
    """under the rolled hem the leg is as pale as the hem: far away, where the roll is left out, one still sees it"""
    return amounts(1 - (1 - PALE) * st(LOW + HIGH + 0.001, LOW + HIGH - 0.003, q.y + 0.24 * q.z))


def inner(q):
    return amounts(np.clip(PALE + 0.2 * st(1.6, 1.2, q.j), 0, 1))


def inner_shade(q):
    side = np.abs((q.a - 0.5) * 0.44)
    k = 1.02 + seam(side, 0.20, 0.0013, 0.03, 0.004) - 0.13 * bell(q.h - HIGH + 0.0075, 0.0010)
    x, front = across(q)
    for x0, s in ((-0.03, 1), (0.045, -1)):
        k = k + fold(x, q.h, [(x0, 0.003), (x0 + 0.005 * s, 0.014), (x0 + 0.009 * s, 0.026)], 0.006, 0.09, light=0.5 * s, ends=(0.1, 0.5))
    return k


def make(folder):
    far = ([0, 2.5, 4.7, 7, 9.3, 11.5, 14], [0, 0.50, 0.75, 4, 7.6, 12, 13, 14.6, 16])
    sheets = [LEG_.piece(color, shade, far=far), turnup(LEG_, HIGH, col=inner, shade=inner_shade, thick=0.0062, fine=1.05, far=False)]
    finish(folder, "pants", sheets, ["bottom", None, None], rest="#ffffff")


if __name__ == "__main__":
    run({"pants": make})
