# What a hand holds: the notebook.
import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "common"))
from base import *


def notebook():
    """A notebook with a pen, to hold in the hand: the cover looks to -z."""
    return [
        piece(prism(soft(np.array(rect(0, 0, 0.112, 0.148)), 0.008), 0.016, 0.004), 0.009, 60, 0),
        piece(prism(rect(0.004, 0, 0.106, 0.140), 0.012, 0.001, c=(0, 0, 0)) & half((-1, 0, 0), 0.05), 0.009, 24, 1),
        lit(onto(soft(np.array(rect(-0.004, 0.022, 0.066, 0.030)), 0.006), prism(rect(0, 0, 0.112, 0.148), 0.016, 0.002), 0.0022, 1, step=0.05)),
        onto(star(0.017, 0.54, 5, (-0.004, -0.034)), prism(rect(0, 0, 0.112, 0.148), 0.016, 0.002), 0.0022, 13, step=0.05),
        onto(rect(0.044, 0, 0.008, 0.148), prism(rect(0, 0, 0.112, 0.148), 0.016, 0.002), 0.0018, 2, step=0.08),
    ]


def pencil():
    """Held between thumb and fingers: the point is at the origin, the end at +y."""
    r = 0.0068
    return [
        spin([(0.0, 0.0), (0.0020, 0.006)], 6, 8),
        spin([(0.0020, 0.006), (r, 0.024)], 6, 7),
        spin([(r, 0.024), (r, 0.128)], 6, 0),
        spin([(r * 1.08, 0.128), (r * 1.08, 0.138)], 6, 11),
        spin([(r, 0.138), (r, 0.150), (0.0, 0.153)], 6, 9),
    ]


def book():
    """An open book for the desk: two pages that arch a little, a cover under them. It lies on y 0, its lower edge to +z."""
    M = [piece(block((0, 0.004, 0), (0.172, 0.004, 0.118), 0.003), 0.02, 40, 0)]
    for q in (-1, 1):
        G = [
            [(q * x, 0.008 + h, z) for x, h in ((0.0, 0.004), (0.020, 0.016), (0.070, 0.017), (0.125, 0.010), (0.164, 0.004))]
            for z in (-0.110, 0.110)
        ]
        M.append(lit(outward(grid(G, 1), np.tile([0, 1.0, 0], (10, 1)))))
        for z in (-0.110, 0.110):
            low = [[(q * x, 0.007, z) for x in (0.0, 0.020, 0.070, 0.125, 0.164)], [(p[0], p[1], z) for p in G[0]]]
            M.append(outward(grid(low, 7), np.tile([0, 0, z], (10, 1))))
        for k in range(5):  # lines of writing
            z = -0.076 + 0.034 * k
            w = (0.122, 0.112, 0.124, 0.080, 0.104)[(k + (q > 0)) % 5]
            pts = [(x, h) for x, h in ((0.022, 0.0162), (0.070, 0.0170), (0.022 + w * 0.86, 0.0118))]
            M.append(
                lit(
                    outward(
                        grid([[(q * x, 0.0098 + h, z - 0.0032) for x, h in pts], [(q * x, 0.0098 + h, z + 0.0032) for x, h in pts]], 11 if k else 13),
                        np.tile([0, 1.0, 0], (6, 1)),
                    )
                )
            )
    return M


def footrest():
    """A board between the legs of the chair where the feet stand (soles at FOOT = .305 m in common/poses.js). It belongs to the seat: y 0 = floor, x 0 z 0 = middle of the seat, metres of the app."""
    y = 0.305
    M = [piece(prism(soft(np.array(rect(0, -0.245, 0.30, 0.19)), 0.03), 0.022, 0.006, turn=rot(90, 0, 0), c=(0, y - 0.012, 0)), 0.012, 90, 0)]
    for q in (-1, 1):
        M.append(tube([(q * 0.105, y - 0.018, -0.20), (q * 0.150, y - 0.060, -0.150)], 0.011, 6, 13, segs=1))
    return M


if __name__ == "__main__":
    save("hold_notebook", cloth(notebook()), "limb", ff_level=[-0.030, 0.030, 0.020, -0.12, 0.10, 0.16])
    save("hold_pencil", cloth(pencil()), "limb", ff_pen=1, ff_grip=[-0.030, -0.020, -0.030, 0, 0, 0])
    save("desk_book", cloth(book()), "limb")
    m = cloth(footrest())
    save("seat_footrest", {**m, "p": m["p"] / K}, "limb")
