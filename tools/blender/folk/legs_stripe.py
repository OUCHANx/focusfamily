"""しましま靴下: the bare leg with a knee sock in five stripes.
python legs_stripe.py <parts folder>"""
from common.below import *

TOP = 0.345
STRIPES = [(0.3075, 0.3305), (0.2605, 0.2845), (0.2125, 0.2370), (0.1640, 0.1890), (0.1150, 0.1405)]
YS = [0.066, 0.110, 0.170, 0.240, 0.305, TOP - 0.001, TOP + 0.0012, 0.395, 0.460, 0.600]
SKIN = 5.5  # from this row on


def color(q):
    m = np.zeros((*q.y.shape, 3))
    sock = q.j < SKIN
    line = np.zeros(q.y.shape)
    for a, b in STRIPES:
        line = np.maximum(line, st(a - 0.0006, a + 0.0006, q.y) * st(b + 0.0006, b - 0.0006, q.y))
    # knees and calves blush a little (the rest colour)
    front = bell(q.a - 0.25, 0.14)
    blush = 0.16 * bell(q.y - 0.402, 0.026) * front + 0.10 * bell(q.y - 0.365, 0.02) * bell(q.a - 0.75, 0.2)
    skin = amounts(1 - blush)
    m[..., 0] = np.where(sock, 0, skin[..., 0])
    m[..., 1] = np.where(sock, 1 - line, 0)
    m[..., 2] = np.where(sock, line, 0)
    return m


def shade(q):
    sock = q.j < SKIN
    k = 1.0 + 0.045 * bell(q.a - 0.27, 0.11) - 0.09 * (bell(q.a, 0.11) + bell(q.a - 1, 0.11)) - 0.03 * bell(q.a - 0.6, 0.1)
    # the knitted edge above: fine ribs and one line; it throws a shade on the leg
    k = k + np.where(sock, ribs((q.a - 0.5) * 0.33, 0.0092) * 0.8 * st(TOP - 0.0125, TOP - 0.0110, q.y) - 0.14 * bell(q.y - TOP + 0.0128, 0.0014), -0.13 * np.exp(-np.maximum(q.y - TOP, 0) / 0.006))
    # folds at the ankle, the back of the knee
    x = np.where(q.a < 0.5, q.a - 0.25, 0.75 - q.a) * 0.24
    for back, pts, w, d in ((0, [(-0.050, 0.150), (-0.012, 0.130), (0.030, 0.134)], 0.0055, 0.10), (0, [(0.052, 0.124), (0.016, 0.110), (-0.024, 0.113)], 0.0050, 0.09), (1, [(-0.040, 0.130), (0.0, 0.116), (0.044, 0.124)], 0.0055, 0.10)):
        k = k + np.where((q.a < 0.5) != bool(back), fold(x, q.y, pts, w, d, light=0.5, ends=(0.2, 0.6)), 0)
    knee = np.where(q.a < 0.5, -0.07 * bell(q.y - 0.383, 0.007) * bell(q.a - 0.25, 0.10) + 0.03 * bell(q.y - 0.408, 0.014) * bell(q.a - 0.25, 0.09), -0.06 * bell(q.y - 0.402, 0.010) * bell(q.a - 0.75, 0.12))
    return k + np.where(sock, 0, knee) + brush(q, 0.010, seed=4)


def make(folder):
    grow = [0.0, 0.0008, 0.0010, 0.0010, 0.0014, 0.0024, 0, 0, 0, 0]
    # from afar two broad stripes are left of the five
    at = lambda y: np.interp(y, YS, np.arange(len(YS)))
    far = ([0, 3, 6, 9, 12], [at(0.082), at(0.1278), at(0.2007), at(0.2725), 4.95, 6, at(0.56)])
    leg = bare_leg(YS, grow, far=far, col=color, shade=shade, name="leg")
    finish(folder, "legs_stripe", [leg], ["skin", "sock", "sockAcc"], rest="#ee9a8a", size=256)


if __name__ == "__main__":
    run({"legs_stripe": make})
