# Short and lively, for anybody.
import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "common"))
from base import *
from strands import *


def strands_():
    """Fringe swept to one side, tips that spray from the whirl and break the outline, ears free, tapered neck."""
    L = []
    add = adder(L, 11)
    e = lambda p, t, o=0.0: s(p, t, o, E1)
    whirl = e(150, 13, -0.006)
    side = lambda phi: 1 if phi < 180 else -1
    L.append(cap(lambda p: 52 + 76 * smooth(45, 125, turned(p)), E1, -0.030, rings=9))
    for k, phi in enumerate((116, 138, 159, 180, 201, 222, 244)):  # neck
        q = side(phi)
        add(
            [
                e(phi, 62, -0.010),
                e(phi, 88, -0.010),
                cyl(phi, 0.278, -0.120),
                cyl(phi, 0.222, -0.200),
                cyl(phi + q * 4, 0.205, -0.240),
                cyl(phi + q * 9, 0.240, -0.290 + 0.026 * (k % 2)),
            ],
            blade(0.066, 0.8, 0.42, 2.1, 0.8),
            PUFF(0.030),
            n=10,
            under_from=0.3,
        )
    # upper layer: ends stand off, three lengths
    for k, (phi, w) in enumerate(((84, 0.080), (108, 0.092), (132, 0.074), (156, 0.092), (181, 0.078), (207, 0.092), (234, 0.076), (262, 0.088))):
        sw = -14 + 9 * math.sin(k * 2.1)
        lo = (-0.090, -0.036, -0.122, -0.064)[k % 4]
        add(
            [
                whirl,
                e(150 + (phi - 150) * 0.70, 30),
                e(phi, 56, 0.006),
                e(phi + sw * 0.5, 80, 0.012),
                cyl(phi + sw, 0.330, -0.030 + lo * 0.3),
                cyl(phi + sw * 1.9, 0.392, lo),
            ],
            blade(w, 0.10, 0.46, 1.9, 0.95),
            PUFF(0.044),
            n=14,
            roll=-4,
        )
        if k % 2 == 0:
            continue
        add(
            [e(phi + 12, 66, 0.004), e(phi + 11, 84, 0.018), cyl(phi + 6 + sw * 0.5, 0.350, lo * 0.7 - 0.02), cyl(phi + sw * 1.2, 0.396, lo - 0.050)],
            blade(0.034, 0.4, 0.46, 1.6, 1.0),
            0.014,
            n=7,
            roll=-5,
            under_from=0.2,
        )
    # tips that spray from the whirl: (place, start and end from the top, how far up, width, turn)
    for phi, a, b, up, w, turn in (
        (20, 14, 47, 0.038, 0.052, 26),
        (62, 12, 48, 0.064, 0.054, 20),
        (98, 16, 58, 0.068, 0.058, 16),
        (132, 20, 66, 0.056, 0.058, 18),
        (166, 18, 60, 0.046, 0.060, 14),
        (200, 16, 62, 0.050, 0.058, 16),
        (236, 18, 66, 0.066, 0.060, 14),
        (270, 12, 56, 0.070, 0.058, 18),
        (306, 12, 46, 0.058, 0.052, 22),
        (342, 16, 40, 0.034, 0.042, 24),
    ):
        add(
            [whirl, e(phi, a, 0.010), e(phi + turn * 0.3, (a + b) / 2, 0.026), e(phi + turn, b, up)],
            blade(w, 0.55, 0.40, 1.7, 1.0),
            PUFF(0.036),
            n=11,
            under_from=0.3,
            roll=-6,
        )
    # fringe
    for a, w, r in [
        ([(-50, 34), (-62, 60), (-68, 80), (-64, 104)], 0.066, -8),
        ([(-38, 34), (-46, 60), (-48, 79), (-38, 99)], 0.070, -6),
        ([(34, 36), (54, 60), (70, 82), (80, 103)], 0.062, 7),
        ([(16, 34), (36, 58), (54, 78), (66, 101)], 0.074, 7),
        ([(2, 34), (18, 58), (36, 77), (50, 98)], 0.078, 7),
        ([(-12, 32), (-2, 57), (14, 76), (30, 97)], 0.078, 7),
        ([(-26, 32), (-24, 57), (-14, 77), (0, 96)], 0.070, 6),
    ]:
        add(
            [whirl, *[e(p, t, o) for (p, t), o in zip(a, (0.002, 0.014, 0.008, -0.030))]],
            blade(w, 0.10, 0.52, 2.0, 0.80),
            PUFF(0.042),
            n=16,
            roll=r,
            tip=0.9,
            dens=1.55,
        )
    for a, w in [([(10, 38), (28, 61), (47, 81), (62, 104)], 0.022)]:  # thin ones between
        add([e(p, t, o) for (p, t), o in zip(a, (0.022, 0.044, 0.040, 0.004))], blade(w, 0.4, 0.5, 1.6, 0.9), 0.012, n=10, under_from=0.3, tip=0.9)
    for q in (-1, 1):
        add(
            [
                whirl,
                e(q * 70, 38),
                e(q * 82, 64, 0.002),
                e(q * 86, 86, 0.000),
                (q * 0.324, -0.075, -0.058),
                (q * 0.312, -0.138, -0.090),
                (q * 0.300, -0.184, -0.118),
            ],
            blade(0.054, 0.10, 0.50, 1.8, 0.8),
            PUFF(0.032),
            n=12,
            roll=q * 6,
        )
        add(
            [whirl, e(q * 86, 38, 0.004), e(q * 96, 62, 0.010), e(q * 106, 82, 0.012), cyl(q * 114, 0.350, -0.060)],
            blade(0.066, 0.10, 0.50, 1.9, 0.8),
            PUFF(0.036),
            n=11,
            roll=-7,
        )
    return L


if __name__ == "__main__":
    save_hair("hair0", strands_())
