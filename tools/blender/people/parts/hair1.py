# Bob whose ends flick outward.
import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "common"))
from base import *
from strands import *


def strands_():
    """Fringe swept from a parting on one side, layers at the back that end at three heights and flick to different sides, two loose strands at the whirl."""
    L = []
    add = adder(L, 3)
    e = lambda p, t, o=0.0: s(p, t, o, E0)
    whirl = e(165, 12, -0.012)
    side = lambda phi: 1 if phi < 180 else -1
    L.append(cap(lambda p: 50 + 72 * smooth(30, 95, turned(p)), E0, -0.030, rings=8))
    # the back: a dark ground, seven broad locks, over them four shorter ones; all tips turn the same way
    BODY = [(0.330, -0.02), (0.326, -0.10), (0.302, -0.19), (0.292, -0.26), (0.300, -0.34)]
    L += ground(E0, (165, 12), 64, 296, [(0.300, -0.02), (0.280, -0.12), (0.240, -0.20), (0.226, -0.28)], -0.270)
    L += sculpt(
        E0,
        (165, 12),
        [60, 96, 129, 162, 196, 228, 262, 300],
        [-0.20, -0.265, -0.285, -0.270, -0.290, -0.265, -0.280, -0.20],
        [(-0.335, 0.372, 8), (-0.372, 0.372, 9), (-0.352, 0.352, 7), (-0.392, 0.348, 8), (-0.358, 0.352, 6), (-0.378, 0.372, 7), (-0.338, 0.374, 5)],
        BODY,
        h=0.042,
        seed=3,
    )
    for q in (-1, 1):  # fills the place between the back and the lock at the cheek
        add(
            [e(q * 66, 56, -0.012), e(q * 74, 82, -0.004), cyl(q * 76, 0.318, -0.110), cyl(q * 78, 0.296, -0.200), cyl(q * 80, 0.306, -0.262), cyl(q * 78, 0.346, -0.318)],
            blade(0.090, 0.6, 0.42, 1.9, 1.0),
            PUFF(0.028),
            n=13,
        )
    # the short upper layer
    L += sculpt(
        E0,
        (165, 12),
        [82, 122, 166, 210, 254, 284],
        [-0.02, -0.080, -0.105, -0.085, -0.075, -0.02],
        [(-0.150, 0.366, 9), (-0.205, 0.366, 10), (-0.180, 0.362, 9), (-0.215, 0.366, 9), (-0.135, 0.370, 6)],
        [(0.346, -0.02), (0.344, -0.10), (0.336, -0.20)],
        h=0.036,
        rows=11,
        off=(0.004, 0.022, 0.026),
        seed=5,
    )
    # fringe
    for a, w, r, o in [
        ([(-26, 34), (-42, 60), (-54, 80), (-58, 103)], 0.074, -7, 0),
        ([(-22, 32), (-30, 58), (-37, 78), (-36, 98)], 0.066, -6, 0.004),
        ([(4, 34), (34, 60), (54, 80), (62, 104)], 0.080, 7, 0),
        ([(-4, 32), (18, 57), (37, 78), (46, 100)], 0.080, 6, 0.004),
        ([(-11, 32), (0, 56), (15, 77), (25, 98)], 0.076, 5, 0.008),
        ([(-18, 32), (-18, 57), (-16, 77), (-9, 94)], 0.064, 4, 0.004),
        ([(-15, 32), (-7, 57), (3, 76), (9, 90)], 0.024, 0, 0.030),
        ([(12, 34), (27, 58), (43, 78), (54, 97)], 0.022, 0, 0.030),
    ]:
        add(
            [whirl, *[e(p, t, u + o * v) for (p, t), u, v in zip(a, (0.0, 0.008, 0.002, -0.032), (0, 0.75, 1.1, 1.1))]],
            blade(w, 0.10, 0.52, 1.9, 0.86),
            PUFF(0.036),
            n=16,
            roll=r,
            tip=0.85,
            dens=1.55,
        )
    # in front of the ears: a long lock that follows the cheek, and a thin one that parts from it
    for q in (-1, 1):
        add(
            [
                whirl,
                e(q * 44, 34, -0.002),
                e(q * 62, 58, 0.002),
                e(q * 76, 82, 0.010),
                (q * 0.338, -0.085, -0.100),
                (q * 0.330, -0.185, -0.128),
                (q * 0.300, -0.275, -0.156),
                (q * 0.266, -0.345, -0.182),
            ],
            blade(0.062, 0.16, 0.36, 1.7, 0.80),
            PUFF(0.036),
            n=16,
            roll=q * 7,
        )
        add(
            [e(q * 62, 54, -0.010), e(q * 68, 78, 0.014), (q * 0.326, -0.07, -0.146), (q * 0.316, -0.15, -0.170), (q * 0.338, -0.225, -0.180)],
            blade(0.024, 0.4, 0.5, 1.7, 0.9),
            PUFF(0.016),
            n=9,
            roll=q * 7,
            under_from=0.3,
        )
    # the whirl: two that will not lie down
    add(
        [whirl, whirl + [0.008, 0.034, -0.012], whirl + [0.040, 0.066, -0.028], whirl + [0.092, 0.058, -0.040]],
        blade(0.014, 0.8, 0.4, 1.6),
        0.010,
        n=9,
        avoid=None,
        under_from=0,
        soft=0,
    )
    add(
        [whirl, whirl + [-0.010, 0.022, 0.002], whirl + [-0.040, 0.038, 0.012], whirl + [-0.078, 0.022, 0.018]],
        blade(0.011, 0.8, 0.4, 1.6),
        0.008,
        n=7,
        avoid=None,
        under_from=0,
        soft=0,
    )
    return L


if __name__ == "__main__":
    save_hair("hair1", strands_(), far=820)
