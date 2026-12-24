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
    # ground layer: dark, close to the neck
    for k, phi in enumerate(np.linspace(84, 276, 9)):
        q = side(phi)
        add(
            [
                e(phi, 60, -0.026),
                e(phi, 82, -0.020),
                *tail(
                    phi, [(0, 0.292, -0.100), (0, 0.246, -0.19), (0, 0.228, -0.28), (q * 3, 0.250, -0.345), (q * 8, 0.306, -0.400 + 0.026 * (k % 2))]
                ),
            ],
            blade(0.080, 0.9, 0.44, 1.9, 0.85),
            PUFF(0.024),
            n=9,
            under_from=0.4,
        )
        under(L[-1])
    # the long locks: down the skull, in at the neck, out again: (place, width, how low, how far out, where the tip turns)
    LONG = [
        (66, 0.092, -0.322, 0.392, 11),
        (94, 0.108, -0.356, 0.398, 12),
        (121, 0.092, -0.318, 0.396, 13),
        (147, 0.106, -0.370, 0.374, 12),
        (174, 0.106, -0.352, 0.356, 9),
        (203, 0.098, -0.374, 0.362, -11),
        (232, 0.106, -0.326, 0.388, -13),
        (262, 0.106, -0.358, 0.398, -12),
        (292, 0.094, -0.322, 0.392, -11),
    ]
    for k, (phi, w, lo, far, tip) in enumerate(LONG):
        q, sw = side(phi), 3 * math.sin(k * 1.9 + 0.6)
        near = 165 + (phi - 165) * 0.66
        add(
            [
                whirl,
                e(near, 28, -0.004),
                e(165 + (phi - 165) * 0.92 + sw, 54),
                e(phi + sw * 1.4, 82, 0.006),
                *tail(phi, [(sw, 0.322, -0.105), (-sw * 0.4, 0.280, -0.215), (tip * 0.4 - sw, 0.302, lo + 0.040), (tip - sw, far, lo)]),
            ],
            blade(w, 0.10, 0.42, 1.9, 1.0),
            PUFF(0.038),
            n=18,
            roll=q * 3,
        )
        if k % 2:
            continue
        # beside every second one a thin lock that turns the same way
        add(
            [
                *tail(
                    phi + q * 10,
                    [
                        (0, 0.300, -0.060),
                        (1, 0.292, -0.170),
                        (tip * 0.2, 0.286, -0.250),
                        (tip * 0.7, 0.330, -0.312),
                        (tip * 1.3, 0.414 - 0.02 * (k % 2), -0.322 + 0.036 * (k % 3 - 1)),
                    ],
                )
            ],
            blade(0.040, 0.3, 0.46, 1.7, 1.0),
            PUFF(0.022),
            n=11,
            under_from=0.35,
            roll=q * 4,
        )
    for q in (-1, 1):  # fills the place between the back and the lock at the cheek
        add(
            [e(q * 66, 56, -0.012), e(q * 74, 82, -0.004), cyl(q * 76, 0.318, -0.110), cyl(q * 78, 0.296, -0.200), cyl(q * 80, 0.306, -0.262), cyl(q * 78, 0.346, -0.318)],
            blade(0.090, 0.6, 0.42, 1.9, 1.0),
            PUFF(0.028),
            n=13,
        )
    # the short upper layer: tips stand off the round
    for phi, turn, lo, far, w in (
        (96, 9, -0.150, 0.380, 0.080),
        (128, 10, -0.206, 0.386, 0.090),
        (170, 9, -0.190, 0.376, 0.094),
        (212, -10, -0.214, 0.380, 0.090),
        (252, -10, -0.170, 0.386, 0.084),
    ):
        add(
            [
                whirl,
                e(165 + (phi - 165) * 0.7, 30, 0.006),
                e(phi, 58, 0.018),
                e(phi + turn * 0.2, 80, 0.022),
                cyl(phi + turn * 0.45, 0.343, lo * 0.55),
                cyl(phi + turn, far, lo),
            ],
            blade(w, 0.1, 0.44, 1.8, 1.0),
            PUFF(0.034),
            n=14,
            roll=side(phi) * 3,
        )
    for phi, turn, a, lo, off in ((132, 16, -0.05, -0.250, 0.004), (184, -14, -0.08, -0.300, 0.004), (232, -18, -0.04, -0.232, 0.004)):  # single loose hairs
        add(
            [e(phi, 66, 0.002), e(phi, 82, off), cyl(phi + turn * 0.2, 0.345, a), cyl(phi + turn * 0.5, 0.330, (a + lo) / 2), cyl(phi + turn, 0.372, lo)],
            blade(0.013, 0.4, 0.5, 1.5, 0.95),
            0.009,
            n=8,
            avoid=None,
            under_from=0,
            soft=0.02,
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
    save_hair("hair1", strands_())
