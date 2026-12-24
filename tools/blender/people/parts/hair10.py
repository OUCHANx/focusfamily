# Two long tails.
import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "common"))
from base import *
from strands import *


def strands_():
    """Hair combed from a parting that wanders a little to two high tails; full round fringe, long locks at the cheeks, a few fine hairs in the neck."""
    L = []
    add = adder(L, 5)
    e = lambda p, t, o=0.0: s(p, t, o, E2)
    L.append(cap(lambda p: 52 + 76 * smooth(62, 140, turned(p)), E2, -0.024, spokes=24, rings=8))
    PART = [
        (0, 26, -0.006, 0.0),
        (0, 4, -0.008, 0.004),
        (180, 18, -0.012, -0.010),
        (180, 40, -0.015, 0.012),
        (180, 62, -0.015, -0.010),
        (180, 84, -0.014, 0.010),
    ]  # place, below the round (a soft valley), to the side
    for q in (-1, 1):
        T = TIE2 * [q, 1, 1]
        line = [e(q * p, t, -0.010) for p, t in ((74, 92), (62, 70), (40, 52), (14, 38))] + [e(p, t, o) + np.array([x, 0, 0]) for p, t, o, x in PART]
        line += [
            cyl(q * p % 360, r, y)
            for p, r, y in (
                (179.0, 0.272, -0.130),
                (177, 0.214, -0.200),
                (166, 0.202, -0.226),
                (146, 0.205, -0.214),
                (122, 0.235, -0.165),
                (104, 0.309, -0.090),
                (92, 0.322, -0.040),
            )
        ]

        def way(a, t, T=T):
            u, v = nrm(a - C0), nrm(T - C0)
            g = max(math.acos(float(np.clip(u @ v, -1, 1))), 1e-3)
            out = []
            ra, rt = np.linalg.norm(a - C0), np.linalg.norm(T - C0)
            for x in t:
                d = nrm((math.sin((1 - x) * g) * u + math.sin(x * g) * v) / math.sin(g))
                r = 0.36
                for _ in range(8):
                    r -= float(E2.f((C0 + r * d)[None].astype(F))[0]) - (-0.006 + 0.010 * math.sin(math.pi * x))
                w = float(smooth(0, 0.30, x))
                r = (ra + (rt - ra) * x) * (1 - w) + r * w if ra < 0.345 else r
                out.append(C0 + r * d)
            out = np.array(out)
            d = out - T
            far = np.linalg.norm(d, axis=1, keepdims=True)
            return np.where(t[:, None] > 0.72, T + d / np.maximum(far, 1e-6) * np.maximum(far, 0.017), out)

        L += fan(
            line, T, way, 12, [(0, 0.004), (0.25, 0.030), (0.80, 0.026), (1, 0.008)], rows=7, cols=(-1, -0.35, 0.35, 1), proxy=big, keep=0.70, s0=0.34
        )
        first = len(L)
        axis = [
            T,
            T + [q * 0.070, 0.050, 0.004],
            T + [q * 0.158, 0.008, 0.004],
            T + [q * 0.208, -0.160, -0.004],
            T + [q * 0.186, -0.380, -0.022],
            T + [q * 0.206, -0.560, -0.040],
            T + [q * 0.276, -0.690, -0.050],
        ]
        bundle(
            add,
            axis,
            [(0, 0.014), (0.10, 0.040), (0.30, 0.076), (0.55, 0.070), (0.85, 0.042), (1, 0.020)],
            6,
            blade(0.064, 0.35, 0.34, 1.9, 0.78),
            [(0, 0.012), (0.3, 0.032), (0.75, 0.030), (1, 0.008)],
            phase=0.4 * q,
            twist=q * 95,
            ends=(1.0, 0.86, 0.96, 0.78, 1.0, 0.90),
            flare=0.040,
            segs=13,
            keep=(0.35, 0.7),
            under_from=0.62,
            tip=1.1,
        )
        for x0, x1, y1 in ((0.140, 0.262, -0.400), (0.120, 0.090, -0.520)):  # thin ones that leave the tail
            add(
                [
                    T + [q * x0, 0.0, -0.05],
                    T + [q * (x0 + 0.075), -0.150, -0.070],
                    T + [q * (x0 * 0.4 + x1 * 0.6 + 0.03), y1 * 0.75, -0.090],
                    T + [q * x1, y1, -0.080],
                ],
                blade(0.018, 0.4, 0.45, 1.6, 0.9),
                0.010,
                n=10,
                avoid=None,
                under_from=0.2,
                tip=1.1,
            )
        loose(L[first:])
        add(
            [
                e(q * 30, 22, -0.008),
                e(q * 58, 48, 0.002),
                e(q * 74, 74, 0.002),
                (q * 0.326, -0.04, -0.115),
                (q * 0.318, -0.16, -0.140),
                (q * 0.300, -0.27, -0.160),
                (q * 0.278, -0.355, -0.182),
            ],
            blade(0.060, 0.3, 0.58, 2.0, 0.8),
            PUFF(0.036),
            n=14,
            roll=q * 6,
        )
        add(
            [e(q * 62, 56, 0.008), e(q * 80, 80, 0.010), (q * 0.338, -0.10, -0.075), (q * 0.325, -0.20, -0.095), (q * 0.352, -0.290, -0.110)],
            blade(0.028, 0.5, 0.5, 1.7, 0.8),
            0.018,
            n=8,
            under_from=0,
            roll=q * 8,
        )
    for p, turn, low, w in (
        (174, 10, 0.120, 0.010),
        (189, -12, 0.095, 0.008),
        (152, 12, 0.090, 0.009),
        (210, -10, 0.110, 0.010),
    ):  # fine hairs in the neck
        add(
            [cyl(p, 0.240, -0.170), cyl(p, 0.202, -0.215), cyl(p + turn * 0.4, 0.186, -0.215 - low * 0.55), cyl(p + turn * 1.6, 0.204, -0.215 - low)],
            blade(w, 0.7, 0.4, 1.5, 0.9),
            0.007,
            n=6,
            avoid=None,
            under_from=0,
            soft=0,
        )
    top = e(0, 14, -0.010)
    for a, w, r, o in [
        ([(-30, 36), (-46, 60), (-55, 79), (-56, 103)], 0.060, -6, 0),
        ([(30, 36), (46, 60), (55, 79), (56, 103)], 0.060, 6, 0),
        ([(-18, 34), (-30, 58), (-35, 78), (-32, 100)], 0.060, -5, 0.003),
        ([(18, 34), (31, 58), (37, 78), (36, 99)], 0.060, 5, 0.003),
        ([(-5, 33), (-9, 58), (-12, 77), (-12, 97)], 0.062, -4, 0.005),
        ([(6, 33), (11, 58), (12, 77), (9, 95)], 0.062, 4, 0.006),
        ([(-12, 34), (-20, 58), (-23, 76), (-21, 92)], 0.028, 0, 0.026),
        ([(20, 34), (27, 58), (26, 75), (22, 89)], 0.022, 0, 0.030),
    ]:
        add(
            [top, *[e(p, t, u + o * v) for (p, t), u, v in zip(a, (0.004, 0.012, 0.006, -0.030), (0, 0.75, 1.1, 1.1))]],
            blade(w, 0.15, 0.52, 1.85, 0.86),
            PUFF(0.034),
            n=16,
            roll=r,
            tip=0.8,
            dens=1.5,
        )
    return L


if __name__ == "__main__":
    save_hair("hair10", strands_(), tail=(0.050, -0.235, 0.020))
