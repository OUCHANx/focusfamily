"""ツンツン (hair12): short close sides, on top pointed locks that leave the head and all flow up and to her left, the forehead mostly free under a few tips. Lively and sporty, not a star.
   python tools/blender/folk/hair12.py <folder with the parts>
The numbers to turn: WALL = the outline of the short hair, TOP = the pointed locks (root, where to, how long, how wide, how high the tip stands), the lists below = the locks (words: common/locks.py, common/tufts.py)."""
import math, os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "common"))
from locks import *
from tufts import behind, bundle, dome, fall, say, sweep

# height, half width, front, back
WALL = [(1.33, 0.148, -0.137, 0.179), (1.30, 0.139, -0.134, 0.169), (1.27, 0.122, -0.128, 0.151), (1.24, 0.098, -0.120, 0.126), (1.21, 0.074, -0.110, 0.103), (1.18, 0.062, -0.100, 0.092), (1.12, 0.054, -0.090, 0.086)]
sh = Shell(WALL, c=(0, 1.36, 0.024), r=(0.150, 0.166, 0.158))
WHORL = (0.012, 0.062)

L = []


def add(way, wide, ends=((0, 1, 0),), **w):
    L.extend(bundle(sh, way, wide, ends, **w))


down = lambda *q, **k: fall(sh, WHORL, *q, **k)
# below everything: short hair combed from the whorl; its edge lies hidden under the locks
L += dome(sh, WHORL, [(0, 1.426, -0.010), (26, 1.410, -0.010), (45, 1.350, -0.007), (65, 1.340, -0.007), (87, 1.336, -0.006), (106, 1.308, -0.005), (136, 1.290, -0.006), (160, 1.284, -0.006), (-176, 1.282, -0.006), (-152, 1.286, -0.006), (-128, 1.292, -0.006), (-105, 1.308, -0.005), (-86, 1.336, -0.006), (-64, 1.340, -0.007), (-44, 1.350, -0.007), (-24, 1.410, -0.010)], free=[0.90, 0.95, 0.95, 0.95, 0.88, 0.88, 0.88, 0.88, 0.88, 0.88, 0.88, 0.88, 0.95, 0.95, 0.95, 0.90], r=0.0008, sway=8, rows=8, cols=3, strands=2, tip=2.0, bulge=(0.0, 0.003, 0.006), calm=0.7, paint=0.7)
# the nape: short and close, the tips in pairs
N = dict(root=0.8, at=0.40, tip=1.8, bulge=(0.001, 0.005, 0.006), rows=7, calm=0.5, dark=0.06)
L += [behind(sh, 1, tip=1.214), behind(sh, -1, tip=1.212)]
add([(127, 1.335, -0.024), (130, 1.280, -0.013), (134, 1.232, -0.003), (138, 1.202, 0.002)], 0.086, [(-0.7, 0.60, -0.014, dict(hook=0.004)), (0.6, 0.62, 0.002, dict(hook=0.010))], **N)
add([(166, 1.335, -0.022), (167, 1.278, -0.011), (168, 1.228, -0.001), (171, 1.198, 0.003)], 0.088, [(-0.8, 0.58, -0.016, dict(hook=0.006)), (0.6, 0.64, 0.002, dict(hook=0.012))], **N)
add([(-157, 1.335, -0.022), (-156, 1.278, -0.011), (-155, 1.228, -0.001), (-157, 1.196, 0.003)], 0.084, [(0.8, 0.58, -0.014, dict(hook=-0.004)), (-0.6, 0.64, 0.002, dict(hook=-0.010))], **N)
add([(-126, 1.335, -0.024), (-128, 1.280, -0.013), (-132, 1.232, -0.003), (-137, 1.204, 0.002)], 0.082, [(0.7, 0.58, -0.012, dict(hook=-0.004)), (-0.6, 0.64, 0.002, dict(hook=-0.010))], **N)
# round the head: short locks from the whorl, close to the skull, their tips in pairs, no two edges at one height
B = dict(root=0.40, at=0.60, tip=1.8, bulge=(0.000, 0.005, 0.009), rows=10, calm=0.6)
for a, y, w, h, s, o in ((118, 1.300, 0.076, 0.014, -10, 0.006), (152, 1.272, 0.084, 0.012, -8, 0.008), (-172, 1.290, 0.080, -0.012, 8, 0.008), (-140, 1.268, 0.084, -0.014, 8, 0.008), (-110, 1.302, 0.074, -0.014, 10, 0.006)):
    k = 1 if h > 0 else -1
    add(down(a, y, sway=s, out=(-0.007, 0.001, 0.004, o)), w, [(-0.7 * k, 0.58, -0.016, dict(hook=h * 0.6)), (0.5 * k, 0.64, 0.002, dict(hook=h))], **B)
for s in (1, -1):
    add(down(92 * s, 1.334 + 0.004 * s, sway=-16 * s, out=(-0.007, 0.001, 0.004, 0.006)), 0.066, [(0.7 * s, 0.56, -0.012, dict(hook=0.012 * s)), (-0.5 * s, 0.66, 0.002, dict(hook=0.014 * s))], **B)
    add(down(68 * s, 1.332 - 0.004 * s, sway=-16 * s, out=(-0.007, 0.001, 0.004, 0.004)), 0.062, [(0.7 * s, 0.56, -0.010, dict(hook=0.010 * s)), (-0.5 * s, 0.66, 0.003, dict(hook=0.012 * s))], **B)
    add(down(49 * s, 1.352 + 0.003 * s, sway=-12 * s, out=(-0.007, 0.001, 0.003, 0.002)), 0.044, [(0, 1, 0, dict(hook=0.008 * s))], **B)
# on top: pointed locks that lie on the head first and then leave it, all of them up and to her left. root (x, z) or (degrees, height), where to, how long, how wide, how high the tip stands, how far it bends aside
TOP = [
    # out of a parting on her right side, up and over the crown; all of nearly one height: a single one that stands above the others looks like a horn from behind
    ((128, 1.458), (-0.8, 1, -0.25), 0.112, 0.064, 0.018, 0.012),
    ((103, 1.473), (-0.9, 1, -0.15), 0.122, 0.070, 0.022, 0.014),
    ((77, 1.473), (-0.9, 1, -0.10), 0.126, 0.072, 0.026, 0.014),
    ((52, 1.458), (-0.85, 1, 0.10), 0.122, 0.072, 0.028, -0.008),
    # the middle
    ((0.026, 0.096), (-1, 0, 0.35), 0.112, 0.062, 0.028, 0.012),
    ((0.034, 0.052), (-1, 0, 0.15), 0.132, 0.066, 0.028, -0.012),
    ((0.040, 0.006), (-1, 0, 0.05), 0.122, 0.066, 0.030, 0.014),
    ((0.044, -0.046), (-1, 0, -0.05), 0.126, 0.066, 0.028, -0.012),
    # her left: they lie down on the side, only the tips stand off
    ((-0.026, 0.086), (-1, 0, 0.40), 0.120, 0.062, 0.016, -0.012),
    ((-0.030, 0.040), (-1, 0, 0.12), 0.134, 0.066, 0.020, 0.012),
    ((-0.026, -0.010), (-1, 0, 0.0), 0.124, 0.064, 0.016, -0.012),
    ((-0.018, -0.054), (-1, 0, -0.12), 0.130, 0.062, 0.022, 0.012),
]
T = dict(root=0.55, at=0.40, tip=1.35, bulge=(0.000, 0.009, 0.010), rows=8, cols=3, calm=0.5, swept=1)
for i, (at, to, long, wide, lift, bow) in enumerate(TOP):
    k = 1 if i % 2 else -1
    add(sweep(sh, at, to, long, lift, bow=bow), wide, [(-0.8 * k, 0.56, -0.024, dict(hook=-0.006 * k)), (0.5 * k, 0.64, 0.004, dict(hook=0.004 * k))], **T)
# the hairline: a few tips that all fall to her left, one large, one small
F = dict(root=0.50, at=0.45, tip=1.6, bulge=(0.001, 0.008, 0.010), rows=9, cols=4, calm=0.5, paint=0.9)
for a, y, w, h, o in ((40, 1.372, 0.056, -0.008, 0.005), (22, 1.396, 0.050, -0.010, 0.010), (7, 1.384, 0.060, -0.014, 0.012), (-10, 1.404, 0.044, -0.010, 0.012), (-24, 1.380, 0.060, -0.016, 0.011), (-39, 1.362, 0.050, -0.012, 0.006)):
    add([(a + 18, 1.494, -0.008), (a + 13, 1.470, 0.005), (a + 6, 1.436, o), (a, y, o * 0.7)], w, [(0, 1, 0, dict(hook=h))], **F)


def low(a):
    return float(np.interp(abs(a), [0, 30, 50, 66, 80, 100, 114, 150, 180], [1.434, 1.430, 1.40, 1.365, 1.36, 1.33, 1.26, 1.225, 1.22]))


def weights(p):
    return np.zeros(len(p))


if __name__ == "__main__":
    build("hair12", sh, L, sys.argv[1], low=low, weights=weights, under=(0.86, 0.92, 1.00), far=dict(mantle=dict(inner=(125, 2))))
    say(sys.argv[1], "hair12", band=[0.93, 1.05])
