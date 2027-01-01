"""ウルフ (hair14): a round layered crown, a light fringe with gaps, locks along the cheeks that flick outwards at the jaw, then a clear step in and long thin locks at the nape down to the collar.
   python tools/blender/folk/hair14.py <folder with the parts>
The numbers to turn: WALL = the outline (wide down to the ears, narrow at the neck, wide again at the collar), the lists below = the locks (words: common/locks.py, common/tufts.py)."""
import math, os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "common"))
from locks import *
from tufts import bundle, dome, fall

# height, half width, front, back. The step in is at 1.21; below it the hair lies outside of a hood that hangs on the back (0.12 to 0.13 from the middle)
WALL = [(1.33, 0.166, -0.143, 0.192), (1.29, 0.156, -0.139, 0.180), (1.25, 0.132, -0.130, 0.152), (1.22, 0.104, -0.116, 0.124), (1.20, 0.100, -0.106, 0.122), (1.17, 0.117, -0.100, 0.142), (1.14, 0.129, -0.100, 0.156), (1.11, 0.137, -0.100, 0.165), (1.07, 0.145, -0.100, 0.174)]
sh = Shell(WALL, c=(0, 1.36, 0.024), r=(0.168, 0.190, 0.171))
WHORL = (-0.006, 0.036)

L = []


def add(way, wide, ends=((0, 1, 0),), **w):
    L.extend(bundle(sh, way, wide, ends, **w))


down = lambda *q, **k: fall(sh, WHORL, *q, **k)
# below everything. In front its edge hides the blurred edge of the painted scalp (y 1.43 to 1.44, at the temple 1.36)
L += dome(sh, WHORL, [(0, 1.430, -0.020), (32, 1.424, -0.018), (60, 1.350, -0.014), (90, 1.320), (120, 1.302), (150, 1.292), (180, 1.286), (-150, 1.292), (-120, 1.302), (-90, 1.320), (-60, 1.350, -0.014), (-32, 1.424, -0.018)], free=0.86, r=0.0008, sway=10, rows=10, cols=3, strands=2, tip=2.0, bulge=(0.0, 0.002, 0.007), calm=0.75, paint=0.6)
# the nape: closed down to the hood, over it long locks to the collar, unequal, their thin tips turn outwards
L += comb([[(a, 1.290, -0.026), (a, 1.245, -0.021), (a, 1.205, -0.016), (a, y, -0.011)] for a, y in ((94, 1.150), (119, 1.150), (147, 1.146), (174, 1.146), (-157, 1.144), (-122, 1.146), (-94, 1.150))], closed=False, free=0.86, rows=6, cols=2, strands=2, tip=1.5, bulge=(0.0, 0.003, 0.003), dark=0.5)
N = dict(root=0.85, at=0.36, tip=1.75, bulge=(0.002, 0.007, 0.007), rows=9, strands=2, calm=0.45)
for a, y, w, h, b, ends in (
    (102, 1.124, 0.066, 0.022, -5, ((-0.9, 0.50, -0.014), (0.5, 0.70, 0.002))),
    (131, 1.110, 0.070, 0.024, -3, ((-0.7, 0.42, -0.026), (0.3, 0.78, 0.004))),
    (160, 1.118, 0.066, 0.018, -2, ((0.9, 0.44, -0.012), (-0.3, 0.74, 0.000))),
    (-171, 1.098, 0.070, -0.016, 2, ((0.8, 0.44, -0.022), (-0.3, 0.76, 0.004))),
    (-139, 1.114, 0.074, -0.024, 3, ((-0.9, 0.42, -0.012), (0.3, 0.76, 0.000))),
    (-105, 1.120, 0.072, -0.022, 5, ((0.9, 0.46, -0.018), (-0.4, 0.72, 0.004))),
):
    add([(a, 1.320, -0.028), (a, 1.255, -0.006), (a + b, 1.205, 0.002), (a + b * 0.6, 1.160, 0.005), (a, y, 0.012 if abs(a) > 140 else 0.024)], w, [(p, q, l, dict(hook=h * q * 1.2)) for p, q, l in ends], step=0.007, **N)
# the middle layer: tips in groups just above the step
M = dict(root=0.25, at=0.60, tip=1.7, bulge=(0.000, 0.008, 0.012), rows=8, calm=0.5, paint=1.1)
for a, y, w, h, s, e in ((114, 1.268, 0.080, 0.018, -6, 0.030), (146, 1.248, 0.084, 0.016, -5, 0.055), (178, 1.256, 0.082, -0.014, 5, 0.035), (-147, 1.242, 0.086, -0.018, 6, 0.060), (-115, 1.264, 0.080, -0.018, 6, 0.030)):
    k = 1 if h > 0 else -1
    add(down(a, y, start=e, sway=s, out=(-0.008, -0.001, 0.003, 0.012)), w, [(-0.8 * k, 0.56, -0.012, dict(hook=h * 0.5, cols=3)), (0.5 * k, 0.66, 0.003, dict(hook=h))], **M)
# the crown: a short layer from the whorl, its tips stand out a little all round
C = dict(root=0.30, at=0.60, tip=1.7, bulge=(0.000, 0.007, 0.012), rows=9, calm=0.5, paint=1.1)
for a, y, w, h, s in ((88, 1.384, 0.074, 0.018, 14), (124, 1.336, 0.086, 0.020, 12), (164, 1.366, 0.078, 0.018, 12), (-156, 1.322, 0.088, -0.016, 10), (-118, 1.372, 0.078, -0.020, 8), (-85, 1.348, 0.076, -0.016, 8)):
    k = 1 if h > 0 else -1
    add(down(a, y, sway=s, out=(-0.007, 0.002, 0.008, 0.017)), w, [(-0.8 * k, 0.56, -0.014, dict(hook=h * 0.5, cols=3)), (0.5 * k, 0.66, 0.004, dict(hook=h))], **C)
# the sides: over the ear to the jaw, the tips flick outwards; before the ear a longer one along the cheek
S = dict(root=0.30, at=0.50, tip=1.6, bulge=(0.001, 0.009, 0.010), rows=11, cols=4, calm=0.45)
for s in (1, -1):
    a = lambda *w: [(s * p[0], *p[1:]) for p in w]
    add(a((90, 1.450, -0.012), (98, 1.390, 0.000), (100, 1.320, 0.002), (97, 1.262, 0.005), (104, 1.226 + 0.004 * s, 0.045)), 0.072, [(0.7 * s, 0.6, -0.014, dict(hook=0.020 * s)), (-0.5 * s, 0.62, 0.002, dict(hook=0.026 * s))], **S)
    add(a((64, 1.460, -0.012), (74, 1.395, 0.002), (78, 1.325, 0.004), (76, 1.266, 0.005), (84, 1.229 - 0.003 * s, 0.042)), 0.076, [(0.7 * s, 0.6, -0.010, dict(hook=0.020 * s)), (-0.5 * s, 0.62, 0.002, dict(hook=0.028 * s))], **S)
    add(a((46, 1.480, -0.012), (55, 1.410, 0.004), (60, 1.340, 0.002), (60, 1.280, -0.005), (60, 1.236, -0.005), (64, 1.203, 0.002), (72, 1.170 + 0.004 * s, 0.020)), 0.062, [(0, 1, 0, dict(hook=0.010 * s, rows=12, turn=30 * s, tip=1.9))], **S)
# on the skin of the temples, under the fringe: they cover the square corner of the painted scalp (it ends at 1.355)
for s in (1, -1):
    L.append(lock([(s * 42, 1.430, -0.022), (s * 55, 1.392, -0.028), (s * 66, 1.360, -0.034), (s * 76, 1.332, -0.036)], 0.054, root=0.4, at=0.45, tip=1.8, bulge=(0.000, 0.004, 0.005), rows=8, cols=3, strands=1, dark=0.25, hook=0.006 * s))
# fringe: light groups with gaps that flow to her left, one opening over her right eye; the outermost ones close the temples
F = dict(root=0.42, at=0.50, tip=1.35, bulge=(0.001, 0.007, 0.009), rows=11, cols=4, calm=0.45, paint=0.9)
for a, y, w, h, s, e in ((52, 1.306, 0.056, 0.014, 12, 0.075), (31, 1.341, 0.048, -0.014, -12, 0), (10, 1.348, 0.056, -0.018, -12, 0.062), (-11, 1.343, 0.040, -0.014, -10, 0), (-30, 1.350, 0.054, -0.018, -14, 0.085), (-50, 1.304, 0.054, -0.014, -12, 0)):
    add(down(a, y, start=0.030 if e else 0.060, sway=s, out=(-0.009, 0.003, 0.007, 0.005), early=e), w, [(0, 1, 0, dict(hook=h, rows=13 if e else 11))], **F)
Q = dict(root=0.25, at=0.42, tip=1.3, bulge=(0.000, 0.005, 0.006), rows=8, cols=3, strands=1, paint=0.6)
for a, y, w, h in ((21, 1.364, 0.026, -0.010), (-2, 1.358, 0.024, -0.008), (-39, 1.342, 0.028, -0.010)):
    add([(a * 0.7 + 8, 1.455, -0.012), (a * 0.9 + 5, 1.410, 0.000), (a, y, 0.001)], w, [(0, 1, 0, dict(hook=h))], **Q)


def low(a):
    return float(np.interp(abs(a), [0, 40, 60, 80, 98, 110, 180], [1.455, 1.43, 1.38, 1.30, 1.26, 1.25, 1.25]))


def weights(p):
    """the long locks lie on the collar"""
    return 0.65 * soft(1.20, 1.09, p[:, 1])


if __name__ == "__main__":
    build("hair14", sh, L, sys.argv[1], low=low, weights=weights, ears=0, under=(0.86, 0.92, 1.00), far=dict(mantle=dict(inner=(90, 2), columns=26, rings=6, hide=0)))
