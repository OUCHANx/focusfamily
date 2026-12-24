# School blazer with lapels over a knitted vest and a shirt, its sleeve, the ribbon and the tie.
import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "common"))
from base import *


def top_blazer():
    """School blazer with lapels over a knitted vest and a shirt."""
    J0 = blend(grow(BODY, 0.022), egg((0, 0.480, 0), (0.146, 0.085, 0.124)), k=0.07)
    J = cut(cut(J0, above(0.446), k=0.010), below(0.880), k=0.012)
    V = [(-0.060, 0.94), (0.060, 0.94), (0.004, 0.640), (-0.004, 0.640)]
    J = carve(carve(carve(J, flat(V), k=0.006), flat([(-0.026, 0.42), (0.030, 0.42), (0.002, 0.490)]), k=0.006), NECK, k=0.012)
    deep = grow(BODY, 0.010)
    M = []
    M += [piece(J, 0.010, 560, 0, hide=deep, deep=0.002, smooth_n=0.007)]
    base = M[0]
    M += [
        piece(cut(grow(BODY, 0.013), flat([(-0.075, 0.90), (0.075, 0.90), (0.03, 0.70), (-0.03, 0.70)])), 0.010, 60, 1, hide=grow(BODY, 0.009)),
        piece(
            cut(grow(BODY, 0.0155), flat([(-0.072, 0.815), (0, 0.718), (0.072, 0.815), (0.05, 0.61), (-0.05, 0.61)])),
            0.009,
            60,
            7,
            hide=grow(BODY, 0.011),
        ),
    ]
    M += [
        piece(
            cut(
                grow(J0, 0.007),
                sym(
                    [
                        (0.056, 0.884),
                        (0.032, 0.775),
                        (0.003, 0.648),
                        (0.030, 0.688),
                        (0.062, 0.742),
                        (0.090, 0.782),
                        (0.070, 0.796),
                        (0.092, 0.826),
                        (0.078, 0.876),
                    ]
                ),
                k=0.004,
            ),
            0.006,
            170,
            0,
            hide=grow(J0, 0.001),
            even=True,
        )
    ]
    M += [
        piece(
            cut(grow(BODY, 0.031), sym([(0.002, 0.866), (0.050, 0.892), (0.062, 0.852), (0.030, 0.812)]), k=0.004),
            0.006,
            84,
            1,
            hide=grow(BODY, 0.022),
            even=True,
        ),
        piece(cut(ring((0, 0.874, 0.010), 0.058, 0.011, flat=1.7), half((0, 0, 1), 0.06)), 0.007, 60, 1),
    ]
    M += [piece(cut(grow(J0, 0.006), sym(rect(0.088, 0.548, 0.056, 0.020)), k=0.003), 0.006, 60, 2, hide=grow(J0, 0.002), even=True)]
    M += [
        onto([(0.0015, 0.640), (0.0060, 0.640), (0.0042, 0.490), (-0.0002, 0.490)], J0, 0.0015, 2, step=0.05),
        onto(star(0.0185, 0.52, 5, (-0.080, 0.752)), J0, 0.0024, 6, 5, step=0.02, on=base),
    ]
    M += [put(piece(egg((0, 0, 0), (0.0095, 0.0095, 0.006)), 0.003, 26, 6, 5), d=laid(J, [(0.014, y, -0.125)])[0]) for y in (0.615, 0.553)]
    M += [
        onto(rect(0, 0.618, 0.104, 0.021), J0, 0.0030, 2, side=1, step=0.022, on=base),
        *[put(piece(egg((0, 0, 0), (0.0075, 0.0075, 0.005)), 0.003, 18, 6, 5), d=laid(J, [(x, 0.618, 0.110)])[0]) for x in (-0.040, 0.040)],
        onto([(-0.002, 0.56), (0.002, 0.56), (0.002, 0.449), (-0.002, 0.449)], J0, 0.0015, 2, side=1, step=0.05),
    ]
    return M


def arm_blazer():
    S = cut(sleeve(0.055, 0.050, 0.051), above(-0.300), k=0.006)
    return [
        limb(S, sleeve_axis(-0.305, -0.034), RINGS + (-0.262, -0.290, -0.2995)),
        piece(cut(stick((0, -0.27, -0.026), (0, -0.312, -0.036), 0.042), above(-0.311), k=0.004), 0.007, 60, 1, hide=S),
    ] + [put(piece(egg((0, 0, 0), (0.004, 0.0065, 0.0065)), 0.0028, 14, 6, 5), d=(0.050, y, -0.018)) for y in (-0.262, -0.280)]


def ribbon():
    c = (0, 0.836, -0.088)
    loop = mirror(
        blend(
            prism([(0.004, 0.005), (0.050, 0.027), (0.060, 0.004), (0.052, -0.021), (0.004, -0.005)], 0.022, 0.009),
            egg((0.036, 0.002, 0), (0.022, 0.017, 0.014)),
            k=0.012,
        )
    )
    tails = mirror(prism([(0.001, -0.004), (0.013, -0.006), (0.036, -0.062), (0.022, -0.060), (0.012, -0.070)], 0.010, 0.004, turn=rot(-8, 0, 0)))
    return [
        put(piece(loop, 0.006, 150, 13, even=True), d=c),
        put(piece(tails, 0.005, 70, 13, even=True), d=c),
        put(piece(egg((0, 0, -0.008), (0.010, 0.012, 0.010)), 0.004, 40, 13), d=c),
    ]


def tie():
    k = cut(grow(BODY, 0.040), flat([(-0.012, 0.858), (0.012, 0.858), (0.009, 0.828), (-0.009, 0.828)]), k=0.004)
    b = cut(grow(BODY, 0.026), flat([(-0.009, 0.832), (0.009, 0.832), (0.019, 0.735), (0.0, 0.700), (-0.019, 0.735)]), k=0.003)
    return [piece(k, 0.005, 50, 13, 7, hide=grow(BODY, 0.024)), piece(b, 0.006, 60, 13, 7, hide=grow(BODY, 0.015))]


if __name__ == "__main__":
    save("top_blazer", top(top_blazer()), "body", ff_over=1)
    save("arm_blazer", cloth(arm_blazer()), "limb")
    save("neck_ribbon", top(ribbon()), "body")
    save("neck_tie", top(tie()), "body")
