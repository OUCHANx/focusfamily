# Long straight hair, wispy fringe, a thin plait of light strands in front of the shoulders.
import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "common"))
from base import *
from strands import *


def strands_():
    """Falls from the whirl over the back; ends at four heights, each with a soft point; fringe nearly straight with gaps; long locks before the ears."""
    L = []
    add = adder(L, 21)
    e = lambda p, t, o=0.0: s(p, t, o, E1)
    whirl = e(178, 11, -0.008)
    side = lambda phi: 1 if phi < 180 else -1
    L.append(cap(lambda p: 50 + 76 * smooth(35, 105, turned(p)), E1, -0.028, rings=8))
    # ground layer
    for k, phi in enumerate(np.linspace(104, 256, 7)):
        q = side(phi)
        add(
            [
                e(phi, 60, -0.022),
                e(phi, 84, -0.018),
                cyl(phi, 0.286, -0.130),
                cyl(phi, 0.246, -0.260),
                cyl(phi, 0.226, -0.400),
                cyl(phi + q * 2, 0.226, -0.520),
                cyl(phi + q * 5, 0.236, -0.600 + 0.03 * (k % 2)),
            ],
            blade(0.086, 0.9, 0.44, 1.9, 0.9),
            PUFF(0.022),
            n=10,
            under_from=0.45,
        )
        under(L[-1])
    # the long locks
    LONG = [
        (98, 0.084, -0.560, 0.292, 4),
        (120, 0.094, -0.662, 0.290, 6),
        (143, 0.076, -0.606, 0.286, -4),
        (164, 0.096, -0.700, 0.272, 5),
        (187, 0.080, -0.640, 0.270, -6),
        (209, 0.096, -0.690, 0.276, -5),
        (232, 0.078, -0.610, 0.288, 5),
        (254, 0.092, -0.654, 0.292, -6),
        (272, 0.076, -0.548, 0.294, -4),
    ]
    for k, (phi, w, lo, far, tip) in enumerate(LONG):
        q, sw = side(phi), 3.5 * math.sin(k * 2.2 + 0.4)
        add(
            [
                whirl,
                e(178 + (phi - 178) * 0.72, 30, 0.0),
                e(phi + sw, 57, 0.004),
                e(phi + sw, 82, 0.008),
                cyl(phi, 0.322, -0.110),
                cyl(phi - sw, 0.284, -0.240),
                cyl(phi - sw * 0.6, 0.262, -0.380),
                cyl(phi + tip * 0.3, 0.256, (lo - 0.380) / 2),
                cyl(phi + tip * 1.4, far, lo),
            ],
            blade(w, 0.10, 0.38, 1.8, 1.0),
            PUFF(0.040),
            n=17,
            roll=q * 3,
        )
        add(
            [
                cyl(phi + q * 10, 0.306, -0.130),
                cyl(phi + q * 10, 0.280, -0.270),
                cyl(phi + q * 10 + tip * 0.4, 0.268, -0.420),
                cyl(phi + q * 9 + tip * 1.6, 0.296, lo + 0.050 * ((k % 3) - 0.4)),
            ],
            blade(0.028, 0.3, 0.5, 1.7, 0.92),
            PUFF(0.018),
            n=10,
            under_from=0.35,
            roll=q * 6,
        )
    # upper layer: breaks the long fall
    for phi, turn, lo, w in ((112, 5, -0.250, 0.060), (152, -5, -0.330, 0.066), (196, 6, -0.290, 0.060), (240, -6, -0.340, 0.066)):
        add(
            [
                whirl,
                e(178 + (phi - 178) * 0.72, 30, 0.004),
                e(phi, 58, 0.014),
                e(phi, 82, 0.018),
                cyl(phi + turn * 0.3, 0.330, -0.100),
                cyl(phi + turn, 0.304, lo * 0.62 - 0.03),
                cyl(phi + turn * 1.8, 0.318, lo),
            ],
            blade(w, 0.1, 0.40, 1.75, 0.86),
            PUFF(0.032),
            n=13,
            roll=side(phi) * 3,
        )
    # fringe: thin and thick by turns
    top = e(0, 15, -0.008)
    for a, w, r, o in [
        ([(-34, 36), (-49, 60), (-58, 80), (-58, 104)], 0.058, -6, 0),
        ([(34, 36), (49, 60), (58, 80), (58, 104)], 0.058, 6, 0),
        ([(-23, 34), (-34, 58), (-41, 78), (-42, 98)], 0.050, -5, 0.003),
        ([(23, 34), (34, 58), (41, 78), (43, 99)], 0.050, 5, 0.003),
        ([(-13, 34), (-20, 58), (-24, 77), (-26, 97)], 0.044, -4, 0.005),
        ([(13, 34), (20, 58), (24, 77), (23, 96)], 0.044, 4, 0.005),
        ([(-4, 34), (-7, 58), (-9, 77), (-7, 98)], 0.040, -3, 0.007),
        ([(4, 34), (6, 58), (8, 77), (11, 95)], 0.036, 3, 0.007),
        ([(-17, 34), (-28, 58), (-32, 76), (-34, 92)], 0.018, 0, 0.028),
        ([(9, 34), (13, 58), (15, 75), (17, 91)], 0.016, 0, 0.028),
        ([(28, 36), (41, 59), (49, 78), (51, 94)], 0.018, 0, 0.028),
    ]:
        add(
            [top, *[e(p, t, u + o * v) for (p, t), u, v in zip(a, (0.002, 0.010, 0.004, -0.032), (0, 0.75, 1.1, 1.1))]],
            blade(w, 0.15, 0.50, 1.8, 0.88),
            PUFF(0.030),
            n=14,
            roll=r,
            tip=0.8,
            dens=1.5,
        )
    # before the ears, down over the shoulders
    for q in (-1, 1):
        add(
            [
                e(q * 28, 24, -0.006),
                e(q * 58, 50, 0.002),
                e(q * 74, 76, 0.006),
                (q * 0.334, -0.070, -0.108),
                (q * 0.322, -0.190, -0.134),
                (q * 0.286, -0.320, -0.150),
                (q * 0.252, -0.450, -0.160),
                (q * 0.250, -0.560, -0.166),
            ],
            blade(0.058, 0.25, 0.42, 1.7, 0.86),
            PUFF(0.034),
            n=16,
            roll=q * 7,
        )
        add(
            [
                e(q * 66, 58, 0.004),
                e(q * 78, 80, 0.012),
                (q * 0.340, -0.080, -0.080),
                (q * 0.322, -0.200, -0.102),
                (q * 0.296, -0.330, -0.120),
                (q * 0.306, -0.450, -0.130),
            ],
            blade(0.026, 0.4, 0.5, 1.7, 0.9),
            PUFF(0.016),
            n=11,
            roll=q * 7,
            under_from=0.3,
        )
        add(
            [
                e(q * 80, 50, 0.0),
                e(q * 86, 78, 0.006),
                (q * 0.336, -0.090, -0.020),
                (q * 0.306, -0.220, 0.000),
                (q * 0.270, -0.360, 0.010),
                (q * 0.262, -0.440, 0.020),
            ],
            blade(0.060, 0.3, 0.44, 1.8, 0.88),
            PUFF(0.032),
            n=12,
            roll=q * 6,
        )
    add(
        [whirl, whirl + [0.006, 0.026, -0.010], whirl + [0.030, 0.050, -0.022], whirl + [0.066, 0.044, -0.030]],
        blade(0.011, 0.8, 0.4, 1.6),
        0.008,
        n=7,
        avoid=None,
        under_from=0,
        soft=0,
    )
    return L


if __name__ == "__main__":
    save_hair("hair2", strands_())
