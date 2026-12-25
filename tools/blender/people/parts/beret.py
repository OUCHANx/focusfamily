# A beret, worn a little to one side.
import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "common"))
from base import *

EDGE = hat_edge(front=0.215, back=0.085, side=0.060)


def beret():
    """A narrow band and one soft round cushion above it that hangs a little to the left and to the back, with a little stalk. The cushion is a turned form (rings, no melted shapes): no dents."""
    n, d = np.array(EDGE[0]), EDGE[1]
    band = dome(grow(HATFORM, 0.022), EDGE, up=-0.006, low=0.032, n=36, rows=1, zone=2, pat=1)
    rim = dome(grow(HATFORM, 0.016), EDGE, up=0.020, low=0.004, n=36, rows=1)["p"][36:72]
    q = rim.mean(0)
    # way of the cloth from the band outwards, round the side, over the top: [width, height above the band]
    way = np.array([(0.98, -0.004), (1.09, 0.012), (1.185, 0.052), (1.205, 0.100), (1.13, 0.150), (0.96, 0.189), (0.70, 0.215), (0.36, 0.229), (0.0, 0.233)])
    C, _ = path([(w, h, 0) for w, h in way], 13)
    G = []
    for w, h, _ in C:
        side = np.array([-0.050, 0, 0.034]) * smooth(0, 0.17, h)
        p = q + (rim - q) * max(w, 0.004) + n * h + side
        p[:, 1] += -0.030 * smooth(0.03, 0.12, h) * (-(rim - q)[:, 0] / 0.33) * min(w, 1)  # the left side sinks
        G.append(p)
    M = [outward(grid(G, 0, close=True), np.concatenate(G) - (q + n * 0.09)), band]
    top_ = G[-1].mean(0)
    M += [tube([top_ + (0, -0.010, 0), top_ + (-0.004, 0.018, 0.004), top_ + (0.007, 0.038, 0.006)], [0.013, 0.010, 0.012], 7, 2, segs=4)]
    return M


if __name__ == "__main__":
    save_hat("hat_beret", beret(), EDGE)
