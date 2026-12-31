"""おだんご (hair3): combed up on all sides to a round bun high at the back of the crown, wound of four thick strands, a little loose; an airy fringe, a fine lock before each ear, two at the nape.
   python tools/blender/folk/hair3.py <folder with the parts>
The numbers to turn: WALL = how full the hair lies on the head, HIGH = where the bun sits, BUN = how large it is, EDGE = the ways of the combed hair, the lists below = the locks (words of a lock: common/locks.py)."""
import json, math, os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "common"))
from braids import *

# height, half width, front, back
WALL = [(1.33, 0.140, -0.137, 0.177), (1.30, 0.123, -0.133, 0.153), (1.27, 0.101, -0.128, 0.123), (1.24, 0.077, -0.120, 0.102), (1.21, 0.056, -0.110, 0.089), (1.18, 0.051, -0.100, 0.081), (1.12, 0.050, -0.090, 0.076)]
sh = Shell(WALL, c=(0, 1.36, 0.024), r=(0.150, 0.190, 0.172))
top = sh.top
sh.even = 0.0045  # the simple shape: corners all round, for the hair lies close to the head
HIGH = 29  # degrees behind the top of the head
Q = sh.at(*parted(sh, HIGH, 0.0))
UP = unit(sh.grad(Q[None]))[0]
BUN = Bun(Q + UP * 0.037, UP + np.array([0.05, 0.03, 0]), 0.062, 0.056)

L = []
# combed up: for some directions round the tie (0 = to the forehead, 180 = to the nape) the places of the way down to the edge of the hair
EDGE = {
    0: [top(0.000, 0.030), top(0.000, -0.020), top(0.000, -0.060, -0.004), top(0.000, -0.080, -0.014), top(0.000, -0.090, -0.030)],
    22: [top(0.034, 0.036), top(0.046, -0.014), top(0.046, -0.056, -0.004), top(0.043, -0.078, -0.014), top(0.040, -0.088, -0.030)],
    42: [top(0.062, 0.048), top(0.088, 0.004), top(0.096, -0.038, -0.002), (46, 1.458, -0.012), (43, 1.445, -0.030)],
    60: [top(0.080, 0.066), (90, 1.486), (72, 1.446, -0.001), (57, 1.402, -0.010), (53, 1.390, -0.030)],
    76: [(124, 1.505), (100, 1.460), (83, 1.403), (70, 1.354, -0.008), (66, 1.342, -0.030)],
    91: [(133, 1.490), (113, 1.440), (97, 1.386), (85, 1.341, -0.006), (81, 1.326, -0.034)],
    106: [(141, 1.480), (125, 1.420), (110, 1.364), (96, 1.316, -0.004), (92, 1.300, -0.040)],
    122: [(149, 1.474), (137, 1.400), (124, 1.328), (112, 1.264, -0.002), (107, 1.246, -0.036)],
    138: [(159, 1.470), (150, 1.388), (141, 1.300), (134, 1.216, 0.001), (131, 1.196, -0.024)],
    158: [(169, 1.468), (165, 1.382), (160, 1.300), (156, 1.230, -0.001), (155, 1.210, -0.026)],
    180: [(180, 1.467), (180, 1.380), (180, 1.300), (180, 1.234, -0.001), (180, 1.214, -0.026)],
}
C = dict(free=0.985, rows=11, cols=3, tip=4.0, paint=0.45, bulge=(0.0, 0.0034, 0.0036), calm=0.60)
# broad calm ways and narrow ones between them, not the same on both sides (many equal ones look like a pumpkin)
way = lambda t: [gather(sh, HIGH, 0.030, t), *between(sh, EDGE, t)]
RIGHT, LEFT = (0, 15, 42, 56, 82, 94, 121, 135, 161, 172), (13, 38, 50, 77, 90, 114, 126, 151, 165)
round_ = [*RIGHT, *(360 - t for t in reversed(LEFT)), 360]
for l, a, b in zip(comb([way(t) for t in RIGHT] + flip([way(t) for t in LEFT]), **C), round_, round_[1:]):
    broad = b - a > 19
    L.append({**l, "form": Soft, "fade": 0.20, "strands": 3 if broad else 1, "cols": 4 if broad else 2, "bulge": (0.0, 0.0024, 0.0040) if broad else (0.0, 0.0012, 0.0018)})
# one lock a side is tucked over the ear, one behind it closes the edge; two fine locks at the nape, two short ones beside them
T = dict(root=0.45, at=0.40, tip=1.7, bulge=(0.001, 0.005, 0.005), rows=10, cols=3, strands=3)
s0 = lock([(57, 1.372, -0.016), (68, 1.349, 0.001), (80, 1.341, 0.004), (92, 1.352, 0.006), (105, 1.388, 0.006), (118, 1.438, 0.003), (130, 1.480, -0.008)], 0.036, ridge=0.2, lean=-0.002, **T)
s2 = lock([(130, 1.440, -0.010), (115, 1.386, 0.001), (101, 1.334, 0.004), (97, 1.290, 0.004), (101, 1.252, 0.003), (109, 1.222, 0.003)], 0.034, ridge=-0.2, hook=-0.004, **T)
L += [s0, mirror(s0), s2, mirror(s2)]
W = dict(root=0.5, at=0.35, tip=1.5, bulge=(0.000, 0.002, 0.003), rows=8, cols=2, strands=1, far=None)
L += [
    lock([(139, 1.240, -0.006), (141, 1.208, 0.003), (137, 1.188, 0.007), (131, 1.174, 0.012), (129, 1.162, 0.018)], 0.015, hook=0.006, **W),
    lock([(-141, 1.240, -0.006), (-144, 1.208, 0.003), (-141, 1.190, 0.007), (-134, 1.178, 0.012), (-132, 1.168, 0.018)], 0.014, hook=-0.006, **W),
    lock([(162, 1.232, -0.006), (163, 1.206, 0.002), (167, 1.186, 0.003)], 0.011, hook=0.003, **{**W, "rows": 5}),
    lock([(-168, 1.232, -0.006), (-168, 1.208, 0.002), (-172, 1.190, 0.003)], 0.010, hook=-0.003, **{**W, "rows": 5}),
]

# the bun: five thick strands of different width wound up to its top (places = the valleys between them), the end of the hair laid across its foot
R = comb(swirl([(0, 178), (84, 196), (146, 170), (232, 186), (300, 168)]), on=BUN, free=0.985, rows=12, cols=5, strands=5, tip=4.0, bulge=(0.006, 0.014, 0.010), calm=0.30, paint=1.1)
for l, high in zip(R, (0.015, 0.011, 0.016, 0.012, 0.010)):
    l["bulge"] = (0.006, high, high * 0.75)
L += R
B = dict(on=BUN, root=0.60, at=0.42, tip=1.9, bulge=(0.003, 0.009, 0.004), cols=4, strands=4, calm=0.20, paint=1.1)
W = [(a, t, o) for (a, t, _), o in zip(wind(40, 330, 0.44, 0.16, tilt=0.03, at=200, n=9), (-0.010, 0.006, 0.013, 0.014, 0.014, 0.014, 0.013, 0.010, -0.004))]
L += [lock(W, 0.036, lean=0.001, rows=15, **B)]
# before the ear: a soft lock with its broad side to the front, the tip curves in to the jaw
S = dict(root=0.40, at=0.40, tip=1.7, bulge=(0.002, 0.006, 0.006), rows=13, cols=3, strands=2, calm=0.5, paint=0.5)
s1 = lock([top(0.056, -0.050, -0.012), (52, 1.446, -0.004), (62, 1.392, 0.003), free(0.135, 1.338, -0.053), free(0.132, 1.288, -0.064), free(0.121, 1.240, -0.070), free(0.108, 1.203, -0.072)], 0.048, turn=30, ridge=-0.2, lean=-0.002, hook=-0.004, **S)
L += [s1, mirror(s1)]
L[-1]["way"][-2:] = [free(-0.122, 1.248, -0.070), free(-0.110, 1.214, -0.072)]
# fringe: airy, three groups and thin locks between them, forehead looks through
P = dict(root=0.55, bulge=(0.002, 0.006, 0.008), rows=12, cols=4, strands=3, paint=0.8)
N = dict(root=0.40, bulge=(0.000, 0.005, 0.006), rows=9, cols=3, strands=1, paint=0.6)
L += [
    lock([top(0.030, -0.056, -0.016), (32, 1.474, -0.004), (45, 1.420, 0.002), (54, 1.374, 0.001), (60, 1.322, -0.007)], 0.066, at=0.36, tip=1.40, ridge=0.2, lean=-0.004, hook=-0.009, **P),
    lock([top(0.014, -0.058, -0.015), (17, 1.474, -0.002), (24, 1.418, 0.004), (27, 1.382, 0.004), (24, 1.344, -0.001)], 0.056, at=0.34, tip=1.30, lean=-0.003, hook=0.010, **P),
    lock([top(-0.010, -0.060, -0.015), (-9, 1.474, -0.002), (-13, 1.418, 0.004), (-14, 1.382, 0.004), (-10, 1.342, -0.001)], 0.058, at=0.34, tip=1.30, lean=0.002, hook=-0.010, **P),
    lock([top(-0.030, -0.056, -0.016), (-32, 1.474, -0.004), (-45, 1.420, 0.002), (-54, 1.372, 0.001), (-61, 1.318, -0.007)], 0.070, at=0.36, tip=1.40, ridge=-0.2, lean=0.004, hook=0.010, **P),
    lock([(4, 1.476, -0.012), (5, 1.420, 0.000), (7, 1.388, 0.002), (4, 1.356, -0.002)], 0.036, at=0.32, tip=1.3, hook=-0.006, **N),
    lock([(-22, 1.474, -0.012), (-28, 1.420, 0.000), (-32, 1.386, 0.001), (-31, 1.352, -0.004)], 0.038, at=0.32, tip=1.3, hook=0.008, **N),
    lock([(28, 1.470, -0.012), (35, 1.416, 0.000), (39, 1.384, 0.001), (40, 1.352, -0.004)], 0.034, at=0.32, tip=1.3, hook=-0.007, **N),
]
# a short soft lock on each temple closes the corner between fringe and side
L += [temple(1), temple(-1)]


def low(a):
    a = abs(a)
    return float(np.interp(a, [0, 40, 58, 72, 88, 100, 114, 150, 180], [1.46, 1.44, 1.400, 1.385, 1.372, 1.322, 1.264, 1.230, 1.230]))


def weights(p):
    return 0.0 * p[:, 1]


if __name__ == "__main__":
    build("hair3", sh, L, sys.argv[1], low=low, weights=weights)
    # under a hat the bun slides down the back of the head (lower in js/people/look.js): middle of the bun, no bend, how far back it goes at most
    f = os.path.join(sys.argv[1], "index", "hair3.json")
    x = json.load(open(f))
    c = BUN.c
    x["tail"] = [0, round(float(c[1]) + 0.012, 4), round(float(c[2]), 4), 0, 0.084]
    json.dump(x, open(f, "w"))
