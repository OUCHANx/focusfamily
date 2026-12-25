# Wolf cut: a full round crown in short layers, long thin ends in the neck.
import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "common"))
from base import *
from strands import *

E4 = egg((0, 0.066, 0.024), (0.340, 0.352, 0.350))


def strands_():
    """Two steps that are seen from far: above the ears a full crown whose ends turn out, below them the hair is thin and long and flicks to both sides. A fringe with a deep gap, a sharp lock on each cheek."""
    L = []
    add = adder(L, 14)
    e = lambda p, t, o=0.0: s(p, t, o, E4)
    whirl = e(172, 12, -0.006)
    side = lambda phi: 1 if phi < 180 else -1
    L.append(cap(lambda p: 50 + 78 * smooth(35, 112, turned(p)), E4, -0.034, rings=9))
    # the long neck: lies close, then turns out in six points; the outer ones furthest
    L += sculpt(
        E4, (172, 12), [90, 119, 148, 176, 205, 234, 268], [-0.16, -0.285, -0.310, -0.320, -0.310, -0.290, -0.16],
        [(-0.350, 0.346, 9), (-0.450, 0.320, 9), (-0.425, 0.286, 7), (-0.500, 0.280, 8), (-0.440, 0.306, -8), (-0.365, 0.346, -8)],
        [(0.320, -0.02), (0.300, -0.09), (0.232, -0.18), (0.212, -0.26), (0.222, -0.34), (0.262, -0.45)], h=0.030, rows=13, off=(-0.02, -0.014, -0.012), p=1.2, seed=142,
    )
    # the full step: broad locks to the ears, ends turn out
    L += sculpt(
        E4, (172, 12), [70, 104, 138, 172, 207, 242, 290], [0.00, -0.055, -0.080, -0.085, -0.080, -0.055, 0.00],
        [(-0.125, 0.398, 8), (-0.180, 0.396, 9), (-0.150, 0.384, 8), (-0.192, 0.388, 9), (-0.150, 0.396, -8), (-0.130, 0.402, -8)],
        [(0.344, -0.02), (0.342, -0.09), (0.332, -0.19)], h=0.044, rows=12, p=1.25, seed=143,
    )
    L += sculpt(
        E4, (172, 12), [90, 130, 172, 214, 262], [0.12, 0.080, 0.065, 0.080, 0.12],
        [(0.010, 0.400, 9), (-0.022, 0.400, 9), (0.004, 0.396, -8), (0.004, 0.404, -9)],
        [(0.328, 0.14), (0.360, 0.08), (0.372, 0.00)], h=0.038, rows=9, off=(0.004, 0.024, 0.032), y0=0.13, p=1.25, seed=144,
    )
    # short layer at the crown, tips stand off
    for phi, a, b, up, w, turn in ((30, 14, 48, 0.028, 0.058, 18), (72, 14, 54, 0.040, 0.062, 14), (274, 14, 55, 0.042, 0.062, -14), (322, 13, 48, 0.028, 0.056, -16)):
        add([whirl, e(phi, a, 0.010), e(phi + turn * 0.3, (a + b) / 2, 0.022), e(phi + turn, b, up)], blade(w, 0.5, 0.42, 1.65, 1.0), PUFF(0.036), n=11, under_from=0.3)
    # fringe: from the middle to both sides, one thin lock in the gap
    root = e(3, 22, 0.0)
    for q in (-1, 1):
        for a, w, r in (
            ([(26, 40, 0.004), (48, 62, 0.012), (62, 84, 0.012), (69, 108, 0.012)], 0.064, 7),
            ([(17, 38, 0.006), (31, 60, 0.018), (45, 80, 0.014), (53, 101, -0.008)], 0.066, 6),
            ([(8, 38, 0.006), (15, 60, 0.020), (27, 79, 0.016), (37, 98, -0.014)] if q > 0 else [(7, 38, 0.004), (12, 60, 0.018), (20, 79, 0.012), (24, 96, -0.018)], 0.060, 6),
        ):
            add([root, *[e(q * p, t, o) for p, t, o in a]], blade(w, 0.15, 0.50, 1.85, 0.92), PUFF(0.040), n=16, roll=q * r, tip=0.9, dens=1.5)
        # the cheek
        add(
            [whirl, e(q * 60, 38, 0.004), e(q * 72, 62, 0.010), e(q * 78, 86, 0.008), (q * 0.324, -0.090, -0.092), (q * 0.306, -0.170, -0.130), (q * 0.272, -0.250, -0.158)],
            blade(0.066, 0.12, 0.44, 1.6, 0.95),
            PUFF(0.038),
            n=15,
            roll=q * 6,
        )
    add([e(0, 36, 0.010), e(3, 58, 0.034), e(1, 76, 0.032), e(-5, 93, 0.002)], blade(0.026, 0.4, 0.48, 1.7, 0.95), 0.016, n=12, under_from=0.2)
    return L


if __name__ == "__main__":
    save_hair("hair14", strands_())
