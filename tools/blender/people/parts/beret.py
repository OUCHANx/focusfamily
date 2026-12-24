# A beret, worn a little to one side.
import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "common"))
from base import *

EDGE = hat_edge(front=0.215, back=0.085, side=0.060)


def beret():
    """A narrow band and a full round cloth above it that leans to the left, with a little stalk."""
    n, d = EDGE
    lean = rot(-9, 0, 9)
    cloth_ = blend(egg((-0.022, 0.296, 0.050), (0.366, 0.122, 0.370), lean), grow(HATFORM, 0.014), k=0.04)
    M = [dome(cloth_, EDGE, up=0.022, n=34, rows=11, smooth_n=0.012), dome(grow(HATFORM, 0.022), EDGE, up=-0.006, low=0.032, n=34, rows=1, zone=2, pat=1)]
    M += [tube([(-0.040, 0.408, 0.056), (-0.044, 0.434, 0.060), (-0.034, 0.456, 0.062)], [0.012, 0.009, 0.011], 7, 2, segs=4)]
    return M


if __name__ == "__main__":
    save_hat("hat_beret", beret(), EDGE)
