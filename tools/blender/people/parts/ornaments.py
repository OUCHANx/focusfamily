# What is worn in the hair: star clip, bows on the two tails.
import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "common"))
from base import *
from strands import *


def clip():
    """Two stars for the side of the fringe, round their own middle, looking to -z: look.js lays them on the hair (`ff_clip` of every hair)."""
    big_, small_ = soft(np.array(star(0.036, 0.56, 5)), 0.008), soft(np.array(star(0.021, 0.56, 5)), 0.005)
    return [
        put(piece(prism(big_, 0.018, 0.007), 0.005, 130, 0, 5), T=rot(0, 0, 12)),
        put(piece(prism(small_, 0.014, 0.005), 0.004, 80, 13, 5), T=rot(0, 16, -14), d=(0.044, -0.056, 0.010)),
    ]


def bow_loop(n=9, m=12):
    """One loop of a bow, from the knot at 0 to +x: narrow at the knot, full and round at the end, with two soft folds."""
    G = []
    for i, u in enumerate(np.linspace(0, 1, n)):
        s_ = 1 - (1 - u) ** 1.7  # closer rings at the round end
        a = math.sin(math.pi / 2 * min(s_ / 0.68, 1)) ** 1.3 if s_ < 0.68 else math.sqrt(max(1 - ((s_ - 0.68) / 0.32) ** 2, 0))  # how open: a drop
        h, d = (1e-4, 1e-4) if i == n - 1 else (0.012 * (1 - u) + 0.062 * a, 0.012 * (1 - u) + 0.030 * a)
        x = 0.132 * s_
        G.append([(x, (h + 0.004 * math.cos(3 * t) * (1 - u)) * math.sin(t) + 0.006 * u, -d * math.cos(t)) for t in np.linspace(0, 2 * math.pi, m, endpoint=False)])
    G = np.array(G)
    M = grid(G, 0, close=True)
    M = outward(M, M["p"] - np.repeat(G.mean(1), m, 0))
    return M


def bow_tail(a):
    """An end of the ribbon: gets wider, bends once, is cut on the slant."""
    G = [[(x * w, -y, -0.010 * math.sin(3 * y / 0.11) + z) for x in (-1, 0, 1)] for y, w, z in ((0, 0.010, 0), (0.040, 0.019, 0), (0.080, 0.025, 0), (0.116, 0.029, 0))]
    G[-1] = [(x, y + (0.022 if i == 1 else 0), z) for i, (x, y, z) in enumerate(G[-1])]
    f = outward(grid(G, 2), np.tile([0, 0, -1.0], (12, 1)))
    b = outward(grid(np.array(G) + [0, 0, 0.004], 2), np.tile([0, 0, 1.0], (12, 1)))
    return [put(m, T=rot(0, 0, a)) for m in (f, b)]


def bows():
    """A bow on each tie: two round loops, a knot, two ends. It looks to the front and stands clear of the hair, so it belongs to the outline."""
    M = []
    for q in (-1, 1):
        c = TIE2 * [q, 1, 1] + [q * 0.022, 0.080, -0.060]
        T = rot(-10, q * -12, q * -22)
        for d in (1, -1):
            loop = bow_loop() if d > 0 else flipx(bow_loop())
            M.append(put(loop, T=T @ rot(0, 0, 10 * d), d=c))
        for a in (26, -22):
            M += [put(m, T=T, d=c + [0, -0.004, 0.006]) for m in bow_tail(a)]
        M.append(put(piece(egg((0, 0, -0.004), (0.0215, 0.0245, 0.032)), 0.006, 40, 2), T=T, d=c))
        ring_ = [(0.034 * math.cos(t), 0, 0.034 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 9)]
        M.append(put(tube(ring_, 0.011, 5, 2, segs=8, ends=False, up=(0, 1, 0)), T=rot(0, 0, q * 40), d=TIE2 * [q, 1, 1] + [q * 0.012, 0.004, 0]))
    return M


if __name__ == "__main__":
    save("pin_stars", cloth(clip()), "head", ff_pin=1)
    save("pin_bows", cloth(bows()), "head", ff_tie=1)
