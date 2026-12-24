# Rucksack.
import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "common"))
from base import *


def backpack():
    """Small rucksack with a round lid, a pocket with a star, a charm; the straps lie on the shoulders."""
    b = prism(soft(np.array(rect(0, 0, 0.196, 0.232)), 0.05), 0.092, 0.026, c=(0, 0.655, 0.196))
    lid = cut(grow(b, 0.007), half((0, -1, 0.18), -0.665), k=0.006)
    pk = prism(soft(np.array(rect(0, 0, 0.136, 0.092)), 0.026), 0.040, 0.016, c=(0, 0.600, 0.240))
    M = [
        piece(b, 0.012, 130, 0, smooth_n=0.008),
        piece(lid, 0.010, 90, 3, hide=grow(b, 0.001), smooth_n=0.006),
        piece(pk, 0.009, 76, 0, hide=b, smooth_n=0.005),
    ]
    M += [
        onto(star(0.028, 0.52, 5, (0, 0.598)), pk, 0.0035, 13, side=1, step=0.03, on=M[2]),
        onto(rect(0, 0.634, 0.108, 0.0065), pk, 0.0030, 2, side=1, step=0.03, on=M[2]),
        tube([(-0.026, 0.772, 0.190), (-0.020, 0.806, 0.190), (0.020, 0.806, 0.190), (0.026, 0.772, 0.190)], 0.0075, 6, 2, segs=7),
    ]
    S = grow(HOODIE, 0.005)
    sh = lambda P: [np.array(p) - grad(S, np.array([p]))[0] * float(S.f(np.array([p], F))[0]) for p in P]
    for q in (-1, 1):
        M += [
            tube(
                [
                    (q * 0.072, 0.790, 0.150),
                    *sh(
                        [
                            (q * 0.078, 0.868, 0.070),
                            (q * 0.080, 0.900, 0.004),
                            (q * 0.082, 0.850, -0.090),
                            (q * 0.088, 0.760, -0.120),
                            (q * 0.104, 0.670, -0.110),
                            (q * 0.140, 0.600, -0.050),
                            (q * 0.150, 0.575, 0.040),
                            (q * 0.120, 0.570, 0.110),
                        ]
                    ),
                    (q * 0.080, 0.572, 0.165),
                ],
                0.0165,
                6,
                2,
                segs=15,
                up=lambda C: grad(S, C),
                flat=0.30,
            )
        ]
    M += [
        tube([(0.082, 0.640, 0.244), (0.092, 0.612, 0.250), (0.094, 0.592, 0.250)], 0.0028, 4, 1, segs=3),
        put(piece(prism(soft(np.array(star(0.020, 0.56, 5)), 0.005), 0.012, 0.004), 0.005, 40, 6, 5), T=rot(0, 0, 8), d=(0.095, 0.572, 0.252)),
    ]
    return M


if __name__ == "__main__":
    save("back_rucksack", cloth(backpack()), "body")
