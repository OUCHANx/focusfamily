# Sneakers and loafers.
import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "common"))
from base import *

BIG = 1.09  # rounder and a little larger than in the first design

FOOT = [
    (0, -0.142),
    (0.024, -0.138),
    (0.042, -0.120),
    (0.0535, -0.088),
    (0.0545, -0.052),
    (0.049, -0.012),
    (0.0475, 0.030),
    (0.040, 0.058),
    (0.022, 0.071),
    (0, 0.073),
]
FOOT = FOOT + [(-x, z) for x, z in FOOT[-2:0:-1]]


def slab(y0, y1, r=0.008, s=1.0):
    return prism(
        [(x * s, -(z + 0.034) * s + 0.034 * 1) for x, z in FOOT], y1 - y0, r, c=(0, (y0 + y1) / 2, 0), turn=rot(-90, 0, 0)
    )  # a foot seen from above, y0 to y1 high


def onto_side(U, poly, sd):
    """A flat print on the side of a shoe (outline in z, y)."""
    R = rot(0, 90, 0)
    V = Shape(lambda P: U.f(np.stack([P[:, 2] * sd, P[:, 1], P[:, 0]], 1).astype(F)), v3(-0.2, -0.2, -0.2), v3(0.2, 0.2, 0.2))
    m = onto([(z, y) for z, y in poly], V, 0.0022, 13, side=1, step=0.022)
    q = dict(m)
    q["p"] = np.stack([m["p"][:, 2] * sd, m["p"][:, 1], m["p"][:, 0]], 1)
    q["n"] = np.stack([m["n"][:, 2] * sd, m["n"][:, 1], m["n"][:, 0]], 1)
    return outward(q, np.tile([sd, 0.2, 0.0], (len(q["p"]), 1)))


def shoe_sneaker():
    """Canvas shoe: thick sole with a line, clean toe cap, dark tongue under three white laces, a flash on the side."""
    U = blend(
        egg((0, 0.040, -0.060), (0.0485, 0.050, 0.075)),
        egg((0, 0.056, 0.022), (0.044, 0.060, 0.046)),
        stick((0, 0.06, 0.018), (0, 0.112, 0.019), 0.040, 0.040),
        k=0.03,
    )
    U = cut(cut(U, above(0.018)), below(0.090), k=0.006)
    sole = slab(0, 0.031, 0.009)
    M = [piece(sole, 0.008, 150, 1, 6, b=lambda P, N: P[:, 1] / 0.031, smooth_n=0.004)]
    M += [
        piece(U, 0.008, 210, 0, 10, hide=grow(sole, -0.002), smooth_n=0.008),
        tube(
            [(math.sin(t) * 0.034, 0.088, 0.019 + math.cos(t) * 0.036) for t in np.linspace(0, 2 * math.pi, 12)],
            0.0095,
            5,
            13,
            segs=12,
            ends=False,
            up=(0, 1, 0),
        ),
    ]
    M += [
        piece(
            cut(cut(grow(U, 0.005), prism(rect(0, 0.092, 0.030, 0.062), 0.2, 0.008, c=(0, 0, -0.1)), k=0.005), half((0, 0, -1), 0.086)),
            0.007,
            36,
            2,
            hide=grow(U, 0.001),
            drop=lambda c: c[:, 2] > -0.004,
        )
    ]
    for z, y in ((-0.070, 0.074), (-0.054, 0.080), (-0.039, 0.086)):
        P = np.array([[x, y + 0.03, z - 0.006] for x in (-0.024, -0.008, 0.008, 0.024)])
        D = np.array([0, -1.0, 0.55]) / 1.14
        for _ in range(20):
            P = P + D * np.clip(grow(U, 0.009).f(P.astype(F)), -0.02, 0.02)[:, None]
        M.append(lit(tube(P, 0.0050, 4, 1, segs=2, up=(0, 1, -0.5))))
    for sd in (-1, 1):
        M.append(onto_side(U, [(-0.034, 0.034), (-0.014, 0.034), (0.008, 0.066), (0.019, 0.078), (0.007, 0.079), (-0.006, 0.066)], sd))
    return M


def shoe_loafer():
    U = blend(egg((0, 0.035, -0.062), (0.0480, 0.041, 0.077)), egg((0, 0.040, 0.022), (0.0430, 0.046, 0.048)), k=0.03)
    hole = blend(egg((0, 0.088, 0.018), (0.034, 0.040, 0.040)), egg((0, 0.080, -0.018), (0.026, 0.022, 0.026)), k=0.02)
    U = carve(cut(U, above(0.010)), hole, k=0.008)
    sole = slab(0, 0.018, 0.006, 1.0)
    M = [piece(sole, 0.008, 130, 8, 11), piece(U, 0.008, 220, 0, 5, hide=grow(sole, -0.002))]
    V = blend(egg((0, 0.035, -0.062), (0.0480, 0.041, 0.077)), egg((0, 0.040, 0.022), (0.0430, 0.046, 0.048)), k=0.03)
    M += [
        piece(
            cut(
                grow(V, 0.005),
                prism([(-0.09, 0.058), (0.09, 0.058), (0.09, 0.082), (-0.09, 0.082)], 0.3, 0.004, c=(0, 0.05, 0), turn=rot(-90, 0, 0)) & above(0.02),
                k=0.003,
            ),
            0.006,
            90,
            2,
            5,
            hide=grow(V, 0.001),
        )
    ]
    M += [
        put(
            piece(
                blend(
                    egg((0.013, 0, 0), (0.014, 0.005, 0.008), rot(0, 14, 0)),
                    egg((-0.013, 0, 0), (0.014, 0.005, 0.008), rot(0, -14, 0)),
                    ball((0, 0.002, 0), 0.006),
                    k=0.004,
                ),
                0.004,
                50,
                6,
                5,
            ),
            T=rot(12, 0, 0),
            d=(0, 0.0755, -0.070),
        )
    ]
    return M


if __name__ == "__main__":
    save("shoe_sneaker", cloth([put(m, s=BIG) for m in shoe_sneaker()], reach=0.05), "limb")
    save("shoe_loafer", cloth([put(m, s=BIG) for m in shoe_loafer()], reach=0.05), "limb")
