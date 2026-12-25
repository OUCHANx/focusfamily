# Pleated skirt to just above the knee.
import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "common"))
from base import *


def skirt(n=16):
    """Box of knife pleats, each fold with its own edge; checks are drawn by the material."""
    rows = [
        (0.520, 0.114, 0.097, 0.000),
        (0.496, 0.125, 0.108, 0.003),
        (0.430, 0.154, 0.137, 0.009),
        (0.355, 0.180, 0.163, 0.013),
        (0.282, 0.200, 0.183, 0.015),
    ]
    M = []

    def pt(t, r, o):
        y, rx, rz, a = r
        return (math.sin(t) * (rx + a * o), y - 0.006 * (o > 0) * (r is rows[-1]), -math.cos(t) * (rz + a * o))

    for k in range(n):
        t0 = 2 * math.pi * k / n
        dt = 2 * math.pi / n
        A = [(0, -0.7), (0.45, 0.45), (0.90, 0.8)]
        M.append(grid([[pt(t0 + u * dt, r, o) for u, o in A] for r in rows], 0, [[u for u, _ in A] for _ in rows], own=3 / 15))
        M.append(grid([[pt(t0 + u * dt, r, o) for u, o in ((0.90, 0.8), (1.0, -0.7))] for r in rows[1:]], 2, own=0))
    m = join(M)
    m = outward(m, m["p"] * [1, 0, 1] + [0, 0.02, 0])
    I = grid(
        [
            [pt(2 * math.pi * k / n, (r[0], r[1] * q, r[2] * q, 0), 0) for k in range(n)]
            for r, q in ((rows[-1], 0.97), ((0.40, 0.150, 0.135, 0), 0.62), ((0.41, 0.02, 0.02, 0), 1))
        ],
        2,
        close=True,
    )
    I = outward(I, -I["p"] * [1, 0, 1] + [0, -1, 0])
    I["c"][:, 0] = 0.3
    I["dark"] = 1
    return [m, I]


if __name__ == "__main__":
    save("skirt_pleat", cloth(skirt()), "body")
