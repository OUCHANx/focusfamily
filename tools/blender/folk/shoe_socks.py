"""Feet without shoes: nobody wears shoes on straw mats (the Japanese room, js/app/scene3d.js). Heel and toes in the second colour of the sock, where a sock has one.
python shoe_socks.py <parts folder>"""
from common.below import *

HALF = [0, 0.075, 0.155, 0.235, 0.32, 0.41, 0.5]
SOCK = Shoe(
    [
        (-96, 26, 1, 1, 1, 7),
        (-121, 49, 1, 1, 1, 26),
        (-133, 58, 4.5, 4, 4.5, 33),
        (-138, 62, 13, 12, 13, 36),
        (-136, 63, 23, 23, 25, 36),
        (-126, 62, 34, 35, 39, 33.5),
        (-102, 60, 47, 48, 52, 33),
        (-72, 60, 62, 61, 64, 35.5),
        (-49, 60.5, 81, 80, 82, 37.4),
        (-38, 60, 104, 104, 104, 36.6),
        (-20, 50, 124, 124, 124, 28),
    ],
    a=HALF + [1 - x for x in HALF[-2::-1]],
    square=0.8,
)


def zones(q):
    """how much of a place is toe cap or heel: the edges curve like the seams of a sock"""
    toe = st(0.0022, -0.0022, q.z + 0.104 - 0.010 * np.cos((q.a - 0.5) * TAU) * (q.k > 3))
    heel = st(-0.0022, 0.0022, q.z - 0.030 - 0.018 * st(4.5, 7.2, q.k)) * st(7.4, 6.9, q.k)
    return np.maximum(toe, heel)


def shade(q):
    z = zones(q)
    k = 1.0 - 0.16 * bell(z - 0.5, 0.22)
    # the sole: ball and heel press a little flatter, the arch lies in shade
    sole = q.k < 2.2
    k = k - np.where(sole, 0.10 + 0.07 * bell(q.z + 0.018, 0.030), 0)
    # soft folds round the ankle
    fold = bell(q.k - 7.35 + 0.5 * np.cos(q.a * TAU), 0.10) + 0.7 * bell(q.k - 8.15 - 0.4 * np.cos(q.a * TAU), 0.09)
    k = k - 0.09 * fold * (0.6 + 0.4 * np.cos((q.a - 0.5) * TAU))
    # light on the instep, the inner side a little darker
    return k + 0.03 * bell(q.a - 0.5, 0.10) * st(4, 6, q.k) - 0.05 * bell(q.a - 0.25, 0.12)


def color(q):
    return np.where(zones(q) > 0.5, 1, 0)


def make(folder):
    foot = SOCK.piece(col=color, shade=shade, far=([0, 2, 4.4, 6, 7.6, 10, 12], [1, 3.2, 5.6, 8]), name="foot", weld=False)
    finish(folder, "shoe_socks", [foot], ["sock", "sockAcc", None], rest="#fdfbf6", size=256)


if __name__ == "__main__":
    run({"shoe_socks": make})
