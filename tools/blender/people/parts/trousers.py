# Long trousers: the top (hips) and one leg with soft folds at the knee and at the shoe. Between the legs stays a gap.
import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "common"))
from base import *


def hips():
    """The light on it comes from simple columns (body above, legs below), so the edge of shade runs straight down like on the legs."""
    legs = [stick((x, 0.44, 0), (x, 0.372, 0), 0.064) for x in (-HIP[0], HIP[0])]
    m = piece(cut(blend(grow(BODY, 0.010), *legs, k=0.03), below(0.468)), 0.011, 260, 0, 9, even=True, smooth_n=0.016)
    P = m["p"]
    w = smooth(0.450, 0.385, P[:, 1])[:, None]
    body = nrm(P * [1, 0, 1.25])
    leg = nrm(np.stack([(P[:, 0] - np.sign(P[:, 0]) * HIP[0]) * smooth(0.004, 0.040, np.abs(P[:, 0])), np.zeros(len(P)), P[:, 2]], 1))
    m["n"] = nrm(m["n"] * 0.15 + (body * (1 - w) + leg * w) * 0.85)
    m["lit"] = 1
    return [m]


AXIS = [(0, 0, 0), (0, KNEE, -0.004), (0, -0.330, 0.015)]
ROWS = (0.0, -0.050, -0.096, -0.128, -0.154, -0.176, -0.198, -0.222, -0.246, -0.264, -0.280, -0.295, -0.309, -0.321)


def leg_pants():
    """Narrower to the shoe, where the cloth rests in two folds; the hem is wide enough to hang round the shaft of every shoe."""
    s = blend(stick((0, 0.02, 0), (0, KNEE, -0.004), 0.063, 0.0535), stick((0, KNEE, -0.004), (0, -0.40, 0.020), 0.0535, 0.0620), k=0.02)
    folds = [
        ring((0, -0.272, 0.004), 0.046, 0.0150, axis=(0, 1, 0.18)),
        ring((0, -0.306, 0.012), 0.050, 0.0125, axis=(0, 1, -0.14)),
        ring((0, KNEE - 0.004, 0.010), 0.036, 0.0165, axis=(0, 1, -0.30)),
    ]
    s = cut(blend(s, *folds, k=0.012), above(-0.324), k=0.006)
    return [limb(s, AXIS, ROWS, n=12, cap=(1, 45), smooth_n=0.006, end=0.72)]


if __name__ == "__main__":
    save("hips_pants", cloth(hips()), "body")
    save("leg_pants", cloth(leg_pants()), "limb")
