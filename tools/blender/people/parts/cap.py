# A cap with a round peak. The worked example for everything that is worn on the head (README.md).
import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "common"))
from base import *

EDGE = hat_edge(front=0.185, back=0.055)  # high enough that fringe and brows are seen


def cap_():
    """Crown of soft cloth, a darker band inside the edge, six seams, a button, a peak that bends down at the sides, a star."""
    form = grow(HATFORM, 0.022)
    M = [dome(form, EDGE, n=32, rows=8), dome(grow(HATFORM, 0.026), EDGE, up=-0.004, low=0.024, n=32, rows=1, zone=2)]
    # the peak: a sheet with thickness, wide at the head, round in front
    n, d = EDGE
    G = []
    for r in np.linspace(0, 1, 5):
        row = []
        for a in np.radians(np.linspace(-50, 50, 13)):
            x, z = math.sin(a) * 0.350, HATC[2] - math.cos(a) * 0.362
            y = (d - n[0] * x - n[2] * z) / n[1] + 0.004
            out = 0.165 * r * math.cos(a * 1.75) ** 0.5 if abs(a * 1.75) < math.pi / 2 else 0.0
            row.append((x * (1 + 0.10 * r), y - 0.055 * (out / 0.15) ** 1.6 - 0.16 * x * x * r, z - out))
        G.append(row)
    G = np.array(G)
    M += [outward(grid(G + [0, 0.006, 0], 0), np.tile([0, 1.0, 0], (65, 1))), outward(grid(G - [0, 0.006, 0], 2), np.tile([0, -1.0, 0], (65, 1)))]
    lip = np.stack([G[-1] + [0, 0.006, 0], G[-1] + [0, 0, -0.006], G[-1] - [0, 0.006, 0]])
    M += [outward(grid(lip, 0), np.tile([0, 0, -1.0], (39, 1)))]
    M += [put(piece(egg((0, 0, 0), (0.020, 0.011, 0.020)), 0.005, 40, 13), d=(0, HATC[1] + HATR[1] + 0.022, HATC[2]))]
    for phi in range(30, 360, 60):  # seams
        S = []
        for th in np.linspace(4, 66, 9):
            u = np.array([math.sin(math.radians(phi)) * math.sin(math.radians(th)), math.cos(math.radians(th)), -math.cos(math.radians(phi)) * math.sin(math.radians(th))])
            p = laid(form, [np.array(HATC) + u * 0.36], 6)[0] + u * 0.0012
            w = np.array([math.cos(math.radians(phi)), 0, math.sin(math.radians(phi))]) * 0.0028
            S.append([p - w, p + w])
        S = np.array(S)
        M += [outward(grid(S, 2), S.reshape(-1, 3) - np.array(HATC))]
    M += [onto(soft(np.array(star(0.052, 0.54, 5, (0, 0.272))), 0.008, 3), form, 0.004, 13, step=0.022, on=M[0])]
    return M


if __name__ == "__main__":
    save_hat("hat_cap", cap_(), EDGE)
