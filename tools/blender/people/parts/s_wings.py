# 羽: two small soft wings, three rows of round feathers each, as if they had only just grown. They sit close to the back, so they go with every top and with a chair.
from s_tools import *


def feather(L, w, h, zone, bend=0.0, pat=0):
    """A round soft feather along +x: thick at the root, a full round end."""
    k = 6
    G = []
    for t in (0.0, 0.34, 0.66, 0.86, 0.965, 1.0):
        ww = w * (0.42 + 0.58 * math.sin(min(t / 0.62, 1) * math.pi / 2)) if t < 0.62 else w * math.sqrt(max(1 - ((t - 0.62) / 0.385) ** 2, 0.0))
        hh = h * (1 - 0.45 * t) if t < 0.99 else h * 0.12
        y0 = bend * t * t
        G.append([(L * t, y0 + ww * math.cos(a), hh * math.sin(a)) for a in np.linspace(0, 2 * math.pi, k, endpoint=False)])
    G = np.array(G)
    m = grid(G, zone, close=True, own=pat / 15)
    return outward(m, m["p"] - np.repeat(G.mean(1), k, 0))


def wings():
    M = []
    R = []
    # (angle over the horizon, length, width, how far back, colour number): long ones behind, short ones over them
    for i, a in enumerate((-50, -20, 10, 40)):
        R.append((a, (0.150, 0.190, 0.215, 0.205)[i], 0.047, 0.000, 0))
    for i, a in enumerate((-34, 0, 34)):
        R.append((a, (0.108, 0.135, 0.138)[i], 0.041, 0.016, 3))
    for i, a in enumerate((-14, 26)):
        R.append((a, (0.072, 0.080)[i], 0.034, 0.030, 1))
    for a, L, w, z, zone in R:
        f = feather(L, w, 0.016, zone, bend=0.030 * (L / 0.2))
        M += both(put(f, T=rot(0, -30, 0) @ rot(0, 0, a), d=(0.030, 0.742, 0.140 + z)))
    # where they grow: a round tuft, a heart of the second colour in the middle
    M += [put(piece(union(*[ball((0.024 * math.cos(t), 0.020 * math.sin(t), 0), 0.022) for t in np.linspace(0, 2 * math.pi, 6, endpoint=False)]), 0.008, 90, 1), d=(0, 0.742, 0.152))]
    M += [put(puffy(heart(0.017), 0.007, 60, 13, 5, cell=0.004), d=(0, 0.742, 0.180))]
    return M


if __name__ == "__main__":
    save("back_wings", top(wings()), "body")
