"""ゆるふわカール (hair5): long to the chest; smooth above, from the cheeks down every lock becomes a large loose curl; a light fringe.
   python tools/blender/folk/hair5.py <folder with the parts>
The numbers to turn: WALL = where the curls hang (their outside), the lists below = the locks (words of a lock: common/locks.py, of a curl: common/waves.py)."""
import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "common"))
from locks import *
from waves import *

# height, half width, front, back: smooth and close above, wide where the curls are. A curl reaches 5 cm inwards from here and has to stay outside of a hood on the back
WALL = [(1.30, 0.171, -0.148, 0.197), (1.24, 0.186, -0.148, 0.212), (1.18, 0.200, -0.150, 0.224), (1.11, 0.204, -0.160, 0.230), (1.04, 0.196, -0.178, 0.226), (0.94, 0.182, -0.186, 0.212)]
sh = Shell(WALL, r=(0.172, 0.197, 0.174))
top = sh.top

L = []
# the back: six locks from the crown, each ends in a curl. They all wind the same way (two neighbours never swing against each other), but each begins at its own height, so that no belt of valleys stands round the hair
R = dict(root=0.80, at=0.30, tip=1.6, bulge=(0.002, 0.008, 0.008), rows=33, cols=4, strands=4, r=0.029, band=0.064, hand=1, hairs=4, line=0.11)
L += [
    curl([top(-0.008, -0.040, 0.003), top(0.022, -0.044, 0.004), (78, 1.475), (95, 1.385), (101, 1.29), (103, 1.20), (108, 1.12), (110, 1.015)], 0.122, begin=1.340, turns=1.44, lean=(-0.003, -0.004, 0), **R),
    curl([top(-0.008, 0.000, 0.003), top(0.020, 0.010, 0.004), (112, 1.475), (129, 1.38), (133, 1.28), (133, 1.18), (136, 1.08), (138, 0.970)], 0.124, begin=1.295, turns=1.42, lean=(-0.003, -0.004, 0), **R),
    curl([top(-0.002, 0.024, 0.003), top(0.008, 0.050, 0.004), (158, 1.475), (162, 1.37), (164, 1.27), (164, 1.16), (165, 1.06), (166, 0.945)], 0.120, begin=1.330, turns=1.48, lean=(-0.002, -0.002, 0), **R),
    curl([top(-0.004, 0.024, 0.003), top(-0.014, 0.050, 0.004), (-160, 1.475), (-164, 1.37), (-164, 1.27), (-164, 1.17), (-166, 1.07), (-167, 0.955)], 0.122, begin=1.285, turns=1.42, lean=(0.002, 0.002, 0), **R),
    curl([top(0.006, 0.000, 0.003), top(-0.020, 0.008, 0.004), (-114, 1.475), (-131, 1.38), (-134, 1.28), (-134, 1.18), (-137, 1.08), (-139, 0.975)], 0.124, begin=1.325, turns=1.46, lean=(0.003, 0.004, 0), **R),
    curl([top(0.006, -0.040, 0.003), top(-0.022, -0.044, 0.004), (-78, 1.475), (-95, 1.385), (-101, 1.29), (-103, 1.20), (-108, 1.12), (-110, 1.020)], 0.122, begin=1.290, turns=1.40, lean=(0.003, 0.004, 0), **R),
]
# curls that come out of the furrows between them
A = dict(root=0.15, at=0.40, tip=1.6, bulge=(0.000, 0.006, 0.007), rows=17, cols=3, strands=2, r=0.022, band=0.046, thick=0.013, hand=1)
L += [
    curl([(117, 1.40, -0.024), (118, 1.31, -0.016), (119, 1.22, -0.014), (122, 1.13, -0.014), (125, 1.035, -0.010)], 0.056, begin=1.290, turns=1.4, **A),
    curl([(149, 1.40, -0.024), (149, 1.31, -0.016), (150, 1.21, -0.014), (151, 1.11, -0.014), (152, 0.990, -0.010)], 0.056, begin=1.270, turns=1.4, **A),
    curl([(180, 1.40, -0.024), (180, 1.31, -0.016), (180, 1.21, -0.014), (180, 1.11, -0.014), (180, 0.975, -0.010)], 0.058, begin=1.250, turns=1.4, **A),
    curl([(-149, 1.40, -0.024), (-149, 1.31, -0.016), (-150, 1.21, -0.014), (-152, 1.11, -0.014), (-153, 0.995, -0.010)], 0.056, begin=1.230, turns=1.4, **A),
    curl([(-118, 1.40, -0.024), (-119, 1.31, -0.016), (-119, 1.22, -0.014), (-122, 1.13, -0.014), (-125, 1.030, -0.010)], 0.056, begin=1.215, turns=1.35, **A),
]
# before the shoulders: a large and a small curl a side on the chest; these two sides mirror each other
F = dict(root=0.55, at=0.30, tip=1.6, bulge=(0.002, 0.008, 0.008), rows=35, cols=4, strands=3, r=0.028, band=0.058, deep=0.16, hairs=3, line=0.09, loose=True)
L += [
    curl([top(-0.008, -0.074, -0.002), top(0.020, -0.080, 0.004), (46, 1.475), (62, 1.40), (69, 1.32), (69, 1.24), (62, 1.16), (55, 1.09), (51, 1.000)], 0.100, begin=1.310, turns=1.42, hand=-1, lean=(-0.002, -0.004, 0), **F),
    curl([top(0.008, -0.074, -0.002), top(-0.020, -0.080, 0.004), (-46, 1.475), (-62, 1.40), (-69, 1.32), (-69, 1.24), (-62, 1.16), (-55, 1.09), (-51, 0.990)], 0.100, begin=1.290, turns=1.44, hand=1, lean=(0.002, 0.004, 0), **F),
    curl([(84, 1.38, -0.022), (86, 1.30, -0.012), (89, 1.22, -0.004), (91, 1.140, 0.004), (91, 1.035, 0.004)], 0.060, **{**A, "begin": 1.270, "turns": 1.35, "hand": -1, "loose": True}),
    curl([(-84, 1.38, -0.022), (-86, 1.30, -0.012), (-89, 1.22, -0.004), (-91, 1.140, 0.004), (-91, 1.027, 0.004)], 0.060, **{**A, "begin": 1.250, "turns": 1.35, "loose": True}),
]
# beside the face: one calm wave over the ear; its long thin end goes under the large curl behind it, so that nothing of it comes out again further down
S = dict(root=0.40, at=0.40, tip=1.5, bulge=(0.002, 0.007, 0.006), rows=14, cols=3, strands=2, loose=True)
L += [
    lock([top(0.012, -0.075, -0.012), (38, 1.46, -0.024), (54, 1.385, -0.025), (61, 1.325, -0.022), (60, 1.265, -0.018), (62, 1.205, -0.022), (69, 1.135, -0.034)], 0.054, turn=20, **S),
    lock([top(-0.012, -0.075, -0.012), (-38, 1.46, -0.024), (-54, 1.385, -0.025), (-61, 1.320, -0.022), (-60, 1.260, -0.018), (-62, 1.195, -0.022), (-69, 1.120, -0.034)], 0.054, turn=-20, **S),
]


def skin(a, y):
    """a place 5 mm above the skin at the temple"""
    side, front = np.interp(y, [1.32, 1.35, 1.38, 1.41, 1.44, 1.47], [0.112, 0.124, 0.126, 0.120, 0.109, 0.089]), np.interp(y, [1.32, 1.38, 1.41, 1.44, 1.47], [0.133, 0.133, 0.128, 0.117, 0.097])
    s, k = math.sin(math.radians(a)), math.cos(math.radians(a))
    r = 1 / math.hypot(s / side, k / front) + 0.005
    return free(r * s, y, 0.024 - r * k)


# the hairline at the temples
H = dict(root=0.8, at=0.4, tip=2.2, bulge=0.002, rows=4, cols=2, strands=2, dark=0.35)
L += [lock([skin(47 * k, 1.448), skin(53 * k, 1.405), skin(59 * k, 1.365), skin(64 * k, 1.325)], 0.056, **H) for k in (1, -1)]
# behind it a calm lock from the temple to the collar: nobody looks through between the curls
L += [lock([(k * 58, 1.400, -0.030), (k * 68, 1.330, -0.030), (k * 72, 1.250, -0.030), (k * 73, 1.180, -0.034), (k * 71, 1.125, -0.038)], 0.086, root=0.6, at=0.45, tip=2.4, bulge=(0.000, 0.004, 0.004), rows=8, cols=2, strands=2, dark=0.35, loose=True) for k in (1, -1)]
# a light fringe: two groups, each a large lock with a smaller one half on it, every end swings outwards. The opening lies a little to her left; one thin lock swings into it
P = dict(bulge=(0.002, 0.006, 0.007), rows=13, cols=4, strands=4, paint=0.8, tip=2.8)
L += [
    lock([top(0.006, -0.020, -0.006), top(0.013, -0.070, 0.003), (13, 1.474, 0.001), (22, 1.420, 0.000), (31, 1.386, 0.000), (42, 1.350, -0.004)], 0.076, root=0.55, at=0.46, lean=-0.003, hook=-0.022, **{**P, "rows": 15}),
    lock([top(-0.006, -0.020, -0.006), top(-0.015, -0.070, 0.003), (-17, 1.474, 0.001), (-28, 1.422, 0.000), (-37, 1.388, 0.000), (-47, 1.352, -0.004)], 0.076, root=0.55, at=0.46, lean=0.003, hook=0.022, **{**P, "rows": 15}),
    lock([(4, 1.500, -0.016), (5, 1.468, -0.008), (5, 1.422, 0.006), (8, 1.394, 0.007), (17, 1.368, 0.002)], 0.050, root=0.40, at=0.52, hook=-0.022, **P),
    lock([(-9, 1.500, -0.016), (-12, 1.468, -0.008), (-17, 1.424, 0.006), (-21, 1.395, 0.007), (-29, 1.367, 0.002)], 0.048, root=0.40, at=0.52, hook=0.020, **P),
    # the thin one comes from the whorl and closes the furrow between the two groups
    lock([top(-0.001, -0.046, -0.006), (-2, 1.480, -0.002), (-4, 1.438, 0.001), (-6, 1.402, 0.003), (-8, 1.374, 0.000)], 0.044, root=0.95, at=0.40, hook=0.014, **{**P, "rows": 11, "cols": 3, "strands": 2, "tip": 1.8}),
]
# a lower layer closes the neck
U = dict(root=0.7, at=0.45, bulge=(0.000, 0.005, 0.006), rows=6, cols=3, strands=2, tip=2.2, dark=0.7)
L += [
    lock([(104, 1.34, -0.032), (106, 1.24, -0.044), (110, 1.16, -0.054), (116, 1.095, -0.058)], 0.100, **U),
    lock([(140, 1.34, -0.032), (141, 1.24, -0.044), (143, 1.14, -0.056), (146, 1.050, -0.058)], 0.104, **U),
    lock([(180, 1.34, -0.032), (180, 1.24, -0.044), (180, 1.13, -0.056), (180, 1.035, -0.058)], 0.110, **U),
    lock([(-140, 1.34, -0.032), (-141, 1.24, -0.044), (-143, 1.14, -0.056), (-146, 1.050, -0.058)], 0.104, **U),
    lock([(-104, 1.34, -0.032), (-106, 1.24, -0.044), (-110, 1.16, -0.054), (-116, 1.095, -0.058)], 0.100, **U),
]


def low(a):
    a = abs(a)
    return float(np.interp(a, [0, 40, 60, 80, 100, 180], [1.43, 1.41, 1.37, 1.32, 1.31, 1.31]))


def hem(a):
    return float(np.interp(abs(a), [50, 90, 115, 140, 180], [1.14, 1.12, 1.09, 1.05, 1.04]))


def rings(a, edge):
    """heights of the rings of the shape for far away: close together where the curls are"""
    return [1.525, 1.455, *np.linspace(1.38 if edge < 1.32 else 1.455 - (1.455 - edge) / 7, edge, 7)]


def bump(c, r):
    """the curls far away: from the cheeks down every ring goes in or out, neighbours by turns"""
    k = (1 if (c // 2 + r) % 2 else -1) if r > 4 else 0
    return 0.011 * k, 1 + 0.10 * k


def weights(p):
    """the lower half lies on chest and back"""
    return 0.70 * soft(1.20, 1.02, p[:, 1])


if __name__ == "__main__":
    build("hair5", sh, L, sys.argv[1], low=low, weights=weights, ears=0, inside=dict(a0=70, top=1.40, hem=hem, out=lambda y: float(np.interp(y, [1.14, 1.30], [-0.064, -0.028]))), far=dict(spokes=18, steps=rings, bump=bump))
