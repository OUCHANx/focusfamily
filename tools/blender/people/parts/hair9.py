# Short hair straight out of bed: pressed flat on one side, one horn standing up on the other.
import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "common"))
from base import *
from strands import *

E9 = blend(egg((0.006, 0.048, 0.024), (0.330, 0.336, 0.342)), egg((-0.120, 0.120, 0.050), (0.200, 0.220, 0.240)), k=0.05)  # fuller where nobody slept on it


def strands_():
    """Soft round locks from a whirl that sits off the middle. Right side: slept on, flat, the ends bent up and out. Left side: a horn of five locks. Behind: a lock that stands off. The fringe parts where the pillow was."""
    L = []
    add = adder(L, 91)
    e = lambda p, t, o=0.0: s(p, t, o, E9)
    whirl = e(205, 15, -0.006)
    side = lambda phi: 1 if phi < 180 else -1
    L.append(cap(lambda p: 52 + 76 * smooth(45, 120, turned(p)), E9, -0.030, rings=9))
    # neck: close, soft points
    L += sculpt(
        E9, (205, 15), [98, 128, 158, 188, 218, 248, 264], [-0.09, -0.180, -0.200, -0.205, -0.195, -0.160, -0.09],
        [(-0.205, 0.262, 6), (-0.268, 0.248, 6), (-0.256, 0.226, 5), (-0.285, 0.236, -5), (-0.250, 0.250, -6), (-0.190, 0.280, -5)],
        [(0.326, -0.02), (0.300, -0.08), (0.246, -0.15), (0.214, -0.20), (0.206, -0.26)], h=0.028, rows=10, off=(-0.02, -0.012, -0.010), seed=92,
    )
    # the full layer from the whirl: broad locks, tips turn in and out
    L += sculpt(
        E9, (205, 15), [80, 112, 146, 180, 214, 249, 284], [0.00, -0.060, -0.080, -0.090, -0.080, -0.060, 0.00],
        [(-0.130, 0.372, 9), (-0.172, 0.360, 8), (-0.150, 0.376, 9), (-0.182, 0.360, 8), (-0.150, 0.372, -8), (-0.125, 0.386, -8)],
        [(0.342, -0.02), (0.338, -0.09), (0.326, -0.18)], h=0.044, rows=12, p=1.5, seed=93,
    )
    L += sculpt(
        E9, (205, 15), [96, 138, 182, 226, 262], [0.12, 0.075, 0.060, 0.080, 0.12],
        [(0.004, 0.378, 10), (-0.030, 0.376, 9), (0.000, 0.380, 9), (-0.005, 0.384, -8)],
        [(0.322, 0.14), (0.348, 0.08), (0.352, 0.00)], h=0.036, rows=9, off=(0.004, 0.022, 0.030), y0=0.13, p=1.5, seed=94,
    )
    # short upper layer
    for phi, a, b, up, w, turn in ((60, 14, 54, 0.016, 0.066, 14), (22, 14, 46, 0.018, 0.056, 20)):
        add([whirl, e(phi, a, 0.008), e(phi + turn * 0.3, (a + b) / 2, 0.018), e(phi + turn, b, up)], blade(w, 0.5, 0.42, 1.7, 1.0), PUFF(0.034), n=11, under_from=0.3)
    # the horn: grows out of the head, all locks bend the same way, the largest in front
    def horn(phi, th, way, long, w, bend, h=0.040, n=13, look=(0, 0, -1)):
        b = e(phi, th, -0.030)
        u = grad(E9, b[None])[0]
        f = nrm(np.array(way) - (np.array(way) @ u) * u)
        add(
            [b - f * 0.030, b + u * 0.055 + f * 0.004, b + u * long * 0.62 + f * long * 0.20 * bend, b + u * long * 0.90 + f * long * 0.52 * bend, b + u * long * 0.92 + f * long * 0.98 * bend],
            blade(w, 0.75, 0.34, 1.7, 1.0),
            PUFF(h),
            n=n,
            under_from=0.12,
            roll=4,
            out=lambda P: np.tile(nrm(u * 0.3 - f * 0.5 + np.array(look)), (len(P), 1)),
            keep=(0.45, 0.8),
            under=1.0,
        )

    horn(-52, 30, (-1, 0.1, 0.25), 0.225, 0.060, 0.75)
    horn(-74, 33, (-1, 0.0, 0.5), 0.190, 0.058, 0.90, look=(-0.4, 0, -1))
    horn(-38, 26, (-1, 0.2, 0.1), 0.170, 0.050, 0.80)
    horn(-80, 25, (-1, 0.0, 0.7), 0.205, 0.056, 0.72, look=(-0.2, 0, 1))
    horn(-58, 42, (-1, -0.1, 0.1), 0.130, 0.042, 1.05, 0.026, 10)
    # behind, a lock that nobody sees in the mirror
    horn(150, 50, (0.6, 0.8, 0.2), 0.140, 0.056, 0.80, 0.034, 10, (0, 0, 1))
    horn(164, 56, (0.7, 0.6, 0.0), 0.105, 0.042, 0.95, 0.026, 9, (0, 0, 1))
    # fringe: thick locks, one gap where the pillow was
    for a, w, r in (
        ([(-38, 34), (-54, 58), (-64, 80), (-66, 103)], 0.068, -7),
        ([(-24, 34), (-38, 58), (-46, 78), (-50, 99)], 0.070, -6),
        ([(-10, 34), (-18, 58), (-26, 78), (-34, 96)], 0.068, -5),
        ([(34, 36), (52, 60), (66, 82), (76, 106)], 0.066, 7),
        ([(22, 34), (38, 58), (50, 78), (54, 101)], 0.070, 6),
        ([(10, 34), (20, 58), (30, 78), (32, 97)], 0.068, 6),
        ([(-1, 34), (0, 58), (6, 78), (14, 95)], 0.056, 5),
    ):
        add([whirl, *[e(p, t, o) for (p, t), o in zip(a, (0.002, 0.014, 0.008, -0.026))]], blade(w, 0.10, 0.52, 1.95, 0.86), PUFF(0.042), n=16, roll=r, tip=0.9, dens=1.55)
    add([e(-6, 40, 0.010), e(-9, 58, 0.036), e(-13, 72, 0.050), e(-20, 82, 0.076)], blade(0.026, 0.4, 0.46, 1.7, 0.95), 0.015, n=10, under_from=0.2, tip=0.9)
    # beside the ears. slept on: close, then bent up; the other side falls
    add([whirl, e(80, 40, 0.0), e(86, 64, 0.000), e(88, 86, 0.000), (0.330, -0.082, -0.050), (0.330, -0.150, -0.070), (0.392, -0.176, -0.086)], blade(0.056, 0.10, 0.50, 1.8, 0.9), PUFF(0.032), n=14, roll=6)
    add([e(94, 60, 0.004), e(97, 84, 0.006), (0.340, -0.060, 0.030), (0.340, -0.120, 0.034), (0.394, -0.128, 0.040)], blade(0.040, 0.3, 0.50, 1.8, 0.9), PUFF(0.024), n=11, roll=6, under_from=0.3)
    add([whirl, e(-70, 38, 0.002), e(-78, 64, 0.010), e(-82, 86, 0.010), (-0.334, -0.080, -0.056), (-0.322, -0.150, -0.086), (-0.300, -0.205, -0.112)], blade(0.070, 0.10, 0.46, 1.8, 0.9), PUFF(0.036), n=13, roll=-6)
    return L


if __name__ == "__main__":
    save_hair("hair9", strands_())
