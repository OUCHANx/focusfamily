"""ポニーテール (hair11) and its tie (pin_scrunchie): combed back over the ears to a high tie at the back of the head, the tail rises in an arc and falls to her left.
   python tools/blender/folk/hair11.py <folder with the parts>
The numbers to turn: WALL = how full the hair lies on the head, TIE = where it is bound, TAIL = the way and the thickness of the tail, the lists below = the locks (words of a lock: common/locks.py)."""
import math, os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "common"))
from locks import *
from ties import scrunchie

# height, half width, front, back: full at the crown and behind, close to the head from the ear down to the nape
WALL = [(1.33, 0.140, -0.137, 0.184), (1.30, 0.125, -0.133, 0.161), (1.27, 0.105, -0.128, 0.132), (1.24, 0.082, -0.120, 0.109), (1.21, 0.060, -0.110, 0.094), (1.18, 0.054, -0.100, 0.087), (1.12, 0.052, -0.090, 0.080)]
sh = Shell(WALL, c=(0, 1.36, 0.024), r=(0.149, 0.194, 0.174))
top = sh.top
TIE = (-176, 1.452)
# x, y, z, radius: out of the hair, up in an arc, then down beside the outline of the head, the end swings out again (the bend must be wider than the tail is thick, else the locks on its inside fold)
TAIL = Tail([(-0.008, 1.440, 0.150, 0.021), (-0.013, 1.460, 0.180, 0.020), (-0.024, 1.500, 0.212, 0.024), (-0.046, 1.534, 0.252, 0.025), (-0.080, 1.538, 0.300, 0.026), (-0.114, 1.500, 0.337, 0.032), (-0.138, 1.400, 0.345, 0.050), (-0.149, 1.290, 0.317, 0.056), (-0.146, 1.198, 0.286, 0.047), (-0.146, 1.126, 0.266, 0.033), (-0.162, 1.054, 0.271, 0.013)], tie=0.055)


def tie(turn, r=0.012, out=-0.004):
    """a place round the tie: turn 0 = above it, 90 = her right, 180 = below"""
    t = math.radians(turn)
    return (TIE[0] - math.degrees(math.sin(t) * r / 0.16), TIE[1] + math.cos(t) * r, out)


L = []
# combed back: ways from the tie to the edge of the hair, all round, from the top down to the nape. The edge runs from the temple over the top of the ear, close behind it and down to the nape
right = [
    [tie(20), (166, 1.505), top(0.040, 0.066), top(0.050, -0.005), top(0.040, -0.075, -0.004), (15, 1.436, -0.014)],
    [tie(48), (150, 1.492), (126, 1.508), (96, 1.505), (62, 1.480, -0.002), (41, 1.446, -0.007), (27, 1.410, -0.015)],
    [tie(74), (143, 1.460), (110, 1.462), (80, 1.442), (61, 1.410, -0.004), (52, 1.378, -0.012)],
    [tie(94), (141, 1.424), (110, 1.410), (85, 1.394, 0.000), (71, 1.380, -0.004), (62, 1.366, -0.010)],
    [tie(110), (143, 1.394), (118, 1.376), (99, 1.366, 0.000), (86, 1.360, -0.006)],
    [tie(127), (149, 1.368), (128, 1.340), (111, 1.316, 0.001), (96, 1.304, -0.005)],
    [tie(145), (158, 1.350), (142, 1.304), (121, 1.270, 0.000), (102, 1.250, -0.005)],
    [tie(162), (169, 1.342), (160, 1.286), (146, 1.242, -0.001), (128, 1.214, -0.006)],
]
nape = [tie(180), (180, 1.340), (180, 1.282), (180, 1.234, -0.001), (180, 1.198, -0.006)]
left = [[((-352 - p[0]) if k == 0 else -p[0], *p[1:]) for k, p in enumerate(w)] for w in right]
L += comb(right + [nape] + left[::-1], free=0.985, rows=14, cols=4, strands=5, tip=4.0, paint=0.45, bulge=(0.0, 0.0032, 0.0034), calm=0.60)
# one lock a side is tucked behind the ear and closes the edge there; a few wisps at the nape
T = dict(root=0.45, at=0.38, tip=1.6, bulge=(0.001, 0.006, 0.007), rows=14, cols=4, strands=3)
s0 = lock([(52, 1.426, -0.010), (65, 1.388, 0.002), (78, 1.375, 0.006), (90, 1.356, 0.008), (98, 1.322, 0.007), (102, 1.280, 0.005), (107, 1.244, 0.004), (116, 1.216, 0.005)], 0.058, ridge=-0.2, lean=0.002, hook=0.006, **T)
L += [s0, mirror(s0, hook=-0.004)]
L[-1]["way"][-1] = (-110, 1.226, 0.005)
W = dict(root=0.5, at=0.35, tip=1.6, bulge=(0.000, 0.002, 0.003), rows=6, cols=2, strands=1)
L += [
    lock([(128, 1.244, -0.004), (130, 1.216, 0.003), (131, 1.186, 0.005)], 0.013, hook=-0.003, **W),
    lock([(156, 1.226, -0.004), (157, 1.200, 0.003), (161, 1.168, 0.005)], 0.014, hook=0.003, **W),
    lock([(-134, 1.240, -0.004), (-135, 1.210, 0.003), (-133, 1.176, 0.005)], 0.013, hook=0.003, **W),
    lock([(-165, 1.222, -0.004), (-166, 1.200, 0.003), (-169, 1.180, 0.004)], 0.012, hook=-0.003, **W),
]
# the tail: its locks are narrow where it is thin, else they push through each other on the inside of the bend
B = dict(on=TAIL, root=0.62, at=0.50, tip=1.9, bulge=(0.001, 0.005, 0.013), rows=22, cols=5, strands=4, calm=0.35, lean=(0.000, 0.003, 0.006), paint=1.2)
L += [
    lock([(178, 0.02, -0.004), (180, 0.20), (187, 0.45), (184, 0.75), (192, 1.00)], 0.108, hook=0.030, **B),
    lock([(118, 0.02, -0.004), (121, 0.20), (129, 0.45), (128, 0.75), (136, 0.91)], 0.102, hook=0.022, **B),
    lock([(-122, 0.02, -0.004), (-120, 0.20), (-113, 0.45), (-116, 0.75), (-106, 0.96)], 0.104, hook=0.026, **B),
    lock([(60, 0.02, -0.004), (62, 0.20), (68, 0.42), (66, 0.62), (72, 0.80)], 0.098, hook=0.018, **B),
    lock([(-62, 0.02, -0.004), (-60, 0.20), (-53, 0.45), (-55, 0.70), (-46, 0.88)], 0.098, hook=0.020, **B),
    lock([(0, 0.02, -0.004), (0, 0.20), (4, 0.42), (2, 0.62), (-10, 0.84)], 0.094, hook=-0.014, **{**B, "dark": 0.10, "rows": 16, "cols": 4, "root": 0.50}),
    lock([(150, 0.16, -0.020), (152, 0.34, 0.003), (158, 0.58, 0.008), (156, 0.82, 0.010), (166, 0.95, 0.018)], 0.042, hook=0.020, **{**B, "rows": 10, "cols": 3, "strands": 2, "root": 0.12}),
    lock([(-90, 0.20, -0.020), (-87, 0.38, 0.003), (-80, 0.60, 0.008), (-84, 0.80, 0.008), (-74, 0.92, 0.012)], 0.040, hook=0.018, **{**B, "rows": 10, "cols": 3, "strands": 2, "root": 0.12}),
]
# calm hair under the seams of the bend: through a gap between two locks one sees hair and no hole
L += [lock([(a, 0.04, -0.006), (a, 0.20, o), (a + 3, 0.34, o), (a + 5, 0.46, o - 0.008), (a + 6, 0.56, -0.022)], 0.076, on=TAIL, root=0.7, at=0.5, tip=3.0, bulge=(0.000, 0.002, 0.002), rows=12, cols=2, strands=2, calm=0.4, dark=0.0) for a, o in ((-150, -0.003), (-92, -0.004), (-30, -0.005), (32, -0.005), (90, -0.004), (149, -0.003))]
# before the ear: broad above, inwards at the cheek, the tip turns out again
S = dict(root=0.40, at=0.36, tip=1.8, bulge=(0.002, 0.007, 0.008), rows=14, cols=4, strands=3, calm=0.5)
s1 = lock([top(0.045, -0.045, -0.012), (48, 1.455, -0.004), (59, 1.398, 0.001), free(0.130, 1.342, -0.058), free(0.125, 1.288, -0.068), free(0.113, 1.236, -0.073), free(0.110, 1.192, -0.066), free(0.120, 1.158, -0.056)], 0.058, ridge=-0.2, lean=-0.002, hook=0.006, **S)
L += [s1, mirror(s1, hook=-0.006)]
L[-1]["way"][-2:] = [free(-0.108, 1.182, -0.068), free(-0.121, 1.138, -0.058)]
# fringe: parted over her left eye; one half is combed to her right in one sweep, a third to her left, a small tuft stands between; behind them a second layer that ends higher
P = dict(root=0.45, bulge=(0.002, 0.007, 0.009), rows=13, cols=5, strands=3, paint=0.8)
Q = dict(root=0.22, bulge=(0.000, 0.005, 0.006), rows=9, cols=3, strands=1, paint=0.6)
L += [
    lock([top(0.022, -0.030, -0.016), (24, 1.480, -0.004), (40, 1.420, 0.002), (52, 1.368, 0.001), (64, 1.306, -0.008)], 0.088, at=0.44, tip=1.45, ridge=0.2, lean=-0.004, hook=-0.010, **P),
    lock([top(0.004, -0.034, -0.015), (4, 1.478, -0.002), (18, 1.420, 0.005), (28, 1.380, 0.004), (35, 1.344, -0.002)], 0.092, at=0.46, tip=1.40, ridge=0.1, lean=-0.004, hook=-0.014, **P),
    lock([(-2, 1.462, -0.012), (5, 1.415, 0.004), (10, 1.378, 0.006), (10, 1.342, 0.000)], 0.044, at=0.42, tip=1.35, hook=-0.010, **{**Q, "cols": 4, "strands": 2}),
    lock([top(-0.024, -0.032, -0.016), (-26, 1.478, -0.004), (-42, 1.418, 0.002), (-53, 1.366, 0.001), (-64, 1.304, -0.008)], 0.094, at=0.44, tip=1.45, ridge=-0.2, lean=0.004, hook=0.011, **P),
    lock([(-14, 1.462, -0.014), (-21, 1.418, -0.002), (-27, 1.390, -0.001), (-32, 1.360, -0.005)], 0.040, at=0.42, tip=1.4, hook=0.008, **{**Q, "dark": 0.15}),
    # deep in the parting: the edge of the painted scalp does not look out
    lock([(-4, 1.480, -0.018), (-7, 1.458, -0.016), (-9, 1.431, -0.017)], 0.050, at=0.5, tip=5.0, **{**Q, "root": 0.8, "rows": 5, "cols": 2, "dark": 0.3}),
    lock([(38, 1.440, -0.012), (43, 1.400, -0.003), (47, 1.376, -0.003), (49, 1.350, -0.007)], 0.034, at=0.42, tip=1.5, hook=-0.007, **{**Q, "dark": 0.2}),
]


def low(a):
    a = abs(a)
    return float(np.interp(a, [0, 40, 58, 72, 88, 100, 114, 150, 180], [1.45, 1.43, 1.395, 1.385, 1.372, 1.322, 1.264, 1.230, 1.226]))


def weights(p):
    """the lower half of the tail hangs, it does not follow every nod"""
    return 0.45 * soft(1.36, 1.10, p[:, 1]) * soft(0.18, 0.22, p[:, 2])


if __name__ == "__main__":
    build("hair11", sh, L, sys.argv[1], low=low, weights=weights)
    scrunchie("pin_scrunchie", TAIL, 0.055, sys.argv[1])
