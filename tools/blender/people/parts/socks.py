# A bare leg with a sock that ends under the knee (the colour of the piece is the skin, the first accent the sock).
import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "common"))
from base import *

AXIS = [(0, 0, 0), (0, KNEE, -0.003), (0, -0.345, 0.006)]
TOP = -0.212  # upper edge of the sock


def leg_sock():
    skin = limb(
        cut(LEG, above(TOP - 0.012), k=0.002), AXIS, (0.0, -0.060, -0.105, -0.132, -0.156, -0.180, -0.202, TOP - 0.010), n=12, cap=(1, 45), end=0
    )
    sock = limb(
        cut(cut(grow(LEG, 0.0045), below(TOP), k=0.004), above(-0.356)),
        [(0, TOP - 0.006, 0), *AXIS[2:]],
        (-0.224, -0.244, -0.270, -0.300, -0.328, -0.352),
        n=12,
        zone=13,
        cap=(60,),
        end=0,
    )
    band = piece(cut(cut(grow(LEG, 0.0075), below(TOP + 0.002), k=0.003), above(TOP - 0.020), k=0.003), 0.007, 70, 14, 1, hide=grow(LEG, 0.001))
    return [skin, sock, band]


if __name__ == "__main__":
    save("leg_sock", cloth(leg_sock()), "limb", ff_bare=1)
