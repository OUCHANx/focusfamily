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
    # the long neck: lies close, then turns out; the outer ones furthest
    for k, (phi, far, low, turn) in enumerate(((100, 0.345, -0.330, 6), (114, 0.350, -0.410, 9), (131, 0.316, -0.470, 10), (149, 0.290, -0.430, -6), (167, 0.270, -0.500, 8), (185, 0.268, -0.450, -8), (203, 0.276, -0.505, 6), (221, 0.306, -0.440, -9), (237, 0.336, -0.470, -10), (251, 0.352, -0.400, -9), (263, 0.342, -0.322, -5))):
        q = side(phi)
        add(
            [e(phi, 66, -0.016), e(phi, 90, -0.016), cyl(phi, 0.272, -0.130), cyl(phi, 0.216, -0.220), cyl(phi, 0.206, -0.300 + 0.2 * (low + 0.42)), cyl(phi + turn * 0.4, (0.216 + far) / 2 - 0.012, low + 0.050), cyl(phi + turn, far, low)],
            blade((0.060, 0.050)[k % 2], 0.8, 0.44, 1.75, 0.95),
            PUFF(0.028),
            n=13,
            under_from=0.3,
            roll=q * 4,
        )
    # the full step: broad locks to the ears, ends turn out
    for k, (phi, w) in enumerate(((84, 0.080), (108, 0.092), (133, 0.084), (158, 0.096), (183, 0.084), (208, 0.096), (232, 0.084), (256, 0.092), (277, 0.080))):
        q, sw = side(phi), 7 * math.sin(k * 2.1 + 0.6)
        lo = (-0.140, -0.092, -0.176, -0.112)[k % 4]
        add(
            [whirl, e(172 + (phi - 172) * 0.72, 32, 0.002), e(phi, 58, 0.008), e(phi + sw * 0.4, 82, 0.014), cyl(phi + sw * 0.8, 0.338, lo * 0.5), cyl(phi + sw + q * 5, 0.404, lo)],
            blade(w, 0.10, 0.42, 1.7, 0.98),
            PUFF(0.046),
            n=14,
            roll=q * 4,
        )
        if k % 2:
            add(
                [e(phi + 11, 62, 0.006), e(phi + 11, 84, 0.018), cyl(phi + 11, 0.342, lo * 0.5 - 0.030), cyl(phi + 11 + q * 7, 0.396, lo - 0.070)],
                blade(0.034, 0.4, 0.48, 1.6, 0.95),
                0.016,
                n=8,
                under_from=0.2,
                roll=q * 5,
            )
    # short layer at the crown, tips stand off
    for phi, a, b, up, w, turn in ((30, 14, 48, 0.028, 0.058, 18), (72, 14, 54, 0.040, 0.062, 14), (112, 16, 60, 0.046, 0.066, 12), (150, 18, 62, 0.050, 0.066, -10), (192, 18, 60, 0.050, 0.068, 12), (232, 16, 60, 0.046, 0.066, -12), (274, 14, 55, 0.042, 0.062, -14), (322, 13, 48, 0.028, 0.056, -16)):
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
