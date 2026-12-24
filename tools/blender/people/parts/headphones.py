# Headphones round the neck: they go with every hair.
import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "common"))
from base import *


def headphones():
    """The band runs over the collar behind the neck, the cups lie against the chest: dark, with a ring of metal."""
    band = [(0.128, 0.876, -0.078), (0.148, 0.903, 0.010), (0.116, 0.930, 0.106), (0, 0.940, 0.150), (-0.116, 0.930, 0.106), (-0.148, 0.903, 0.010), (-0.128, 0.876, -0.078)]
    M = [tube(band, [0.014, 0.020, 0.027, 0.029, 0.027, 0.020, 0.014], 8, 0, segs=20, up=(0, 1, 0), flat=0.55)]
    for q in (-1, 1):
        T = rot(-14, q * -42, 0) @ rot(-90, 0, 0)
        c = (q * 0.108, 0.846, -0.118)
        S = [
            spin([(0.0, -0.030), (0.036, -0.030), (0.0425, -0.024), (0.0425, -0.012)], 18, 8),
            spin([(0.044, -0.012), (0.049, -0.006), (0.049, 0.004), (0.044, 0.012), (0.036, 0.0145)], 18, 0),
            spin([(0.036, 0.0145), (0.0335, 0.0175), (0.0275, 0.0175)], 18, 13),
            spin([(0.0275, 0.0175), (0.024, 0.0150), (0.0, 0.0165)], 18, 0),
        ]
        M += [put(m, T=T, d=c) for m in S]
        M += [tube([(q * 0.118, 0.862, -0.100), (q * 0.134, 0.888, -0.068)], 0.0105, 6, 13, segs=2)]
    return M


if __name__ == "__main__":
    save("neck_headphones", top(headphones()), "body")
