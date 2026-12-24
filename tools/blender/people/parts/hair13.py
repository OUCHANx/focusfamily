# Short hair with a middle parting: two full waves, a clean neck.
import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "common"))
from base import *
from strands import *


def strands_():
    """The fringe rises at the parting, falls in two waves over the temples and turns out at the ends; soft layers behind, short in the neck."""
    L = []
    add = adder(L, 33)
    e = lambda p, t, o=0.0: s(p, t, o, E1)
    whirl = e(170, 12, -0.004)
    part = e(2, 19, 0.004)
    side = lambda phi: 1 if phi < 180 else -1
    L.append(cap(lambda p: 40 + 86 * smooth(40, 125, turned(p)), E1, -0.030, rings=9))
    for k, phi in enumerate((114, 136, 158, 180, 202, 224, 246)):  # neck, close and short
        q = side(phi)
        add(
            [
                e(phi, 64, -0.010),
                e(phi, 90, -0.012),
                cyl(phi, 0.268, -0.130),
                cyl(phi, 0.212, -0.205),
                cyl(phi + q * 3, 0.198, -0.244),
                cyl(phi + q * 8, 0.224, -0.292 + 0.030 * (k % 2)),
            ],
            blade(0.064, 0.8, 0.42, 1.9, 0.85),
            PUFF(0.026),
            n=10,
            under_from=0.3,
        )
    # behind: rounded layers whose ends turn in and out by turns
    for k, (phi, w) in enumerate(((92, 0.084), (117, 0.092), (143, 0.080), (168, 0.094), (194, 0.080), (219, 0.094), (244, 0.080), (268, 0.086))):
        q = side(phi)
        sw = 8 * math.sin(k * 2.4)
        lo = (-0.082, -0.150, -0.108, -0.172)[k % 4]
        add(
            [
                whirl,
                e(170 + (phi - 170) * 0.7, 30, 0.004),
                e(phi, 57, 0.008),
                e(phi + sw * 0.5, 80, 0.012),
                cyl(phi + sw, 0.328, lo * 0.5),
                cyl(phi + sw * 1.7, (0.366, 0.330, 0.360, 0.314)[k % 4], lo),
            ],
            blade(w, 0.10, 0.40, 1.75, 0.86),
            PUFF(0.044),
            n=14,
            roll=q * 3,
        )
        if k % 2:
            continue
        add(
            [
                e(phi + 11, 64, 0.004),
                e(phi + 11, 84, 0.016),
                cyl(phi + 11 + sw * 0.8, 0.330, lo * 0.7 - 0.03),
                cyl(phi + 9 + sw * 2, 0.352, lo - 0.066),
            ],
            blade(0.026, 0.4, 0.5, 1.6, 0.9),
            0.014,
            n=7,
            under_from=0.2,
        )
    for phi, a, b, up, w, turn in (
        (60, 14, 52, 0.020, 0.054, 14),
        (110, 16, 60, 0.030, 0.060, 12),
        (150, 18, 58, 0.038, 0.056, 12),
        (205, 18, 62, 0.040, 0.060, 12),
        (255, 16, 60, 0.030, 0.058, -12),
        (302, 14, 50, 0.022, 0.054, -14),
    ):  # crown
        add(
            [whirl + (0, 0.008, 0), e(phi, a, 0.010), e(phi + turn * 0.3, (a + b) / 2, 0.015), e(phi + turn, b, up)],
            blade(w, 0.5, 0.42, 1.7, 1.0),
            PUFF(0.032),
            n=11,
            under_from=0.3,
        )
    # two waves from the parting: up, over the temples, out at the ends; inside them locks that come down to the brows
    for q in (-1, 1):
        for a, w, r in [
            ([(16, 22, 0.010), (44, 44, 0.008), (66, 64, 0.012), (78, 86, 0.010), (90, 104, 0.034)], 0.068, 7),
            ([(12, 25, 0.012), (31, 48, 0.016), (51, 68, 0.020), (64, 88, 0.010), (74, 107, 0.030)], 0.068, 7),
            ([(7, 27, 0.012), (18, 52, 0.022), (33, 72, 0.026), (47, 90, 0.010), (57, 106, 0.012)], 0.064, 6),
            ([(4, 27, 0.012), (9, 52, 0.026), (18, 73, 0.030), (30, 90, 0.010), (39, 102, -0.004)] if q > 0 else [(3, 27, 0.010), (6, 52, 0.024), (14, 73, 0.028), (24, 89, 0.006), (31, 99, -0.010)], 0.056, 5),
        ]:
            add([part, *[e(2 + q * p, t, o) for p, t, o in a]], blade(w, 0.45, 0.46, 1.8, 0.92), PUFF(0.038), n=16, roll=q * r, dens=1.45)
        add(
            [e(q * 78, 60, 0.004), e(q * 84, 84, 0.004), (q * 0.322, -0.080, -0.058), (q * 0.304, -0.146, -0.086)],
            blade(0.040, 0.3, 0.5, 1.8, 0.95),
            PUFF(0.026),
            n=9,
            roll=q * 6,
        )
    # one lock that fell across the parting
    add([part, e(4, 30, 0.012), e(6, 54, 0.034), e(3, 74, 0.036), e(-5, 92, 0.004)], blade(0.030, 0.5, 0.46, 1.7, 0.95), 0.016, n=13, under_from=0.2)
    return L


if __name__ == "__main__":
    save_hair("hair13", strands_())
