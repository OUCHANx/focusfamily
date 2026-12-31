"""ロング (hair2): straight, over the shoulders to the chest and down the back.   python tools/blender/folk/hair2.py <folder with the parts>
The numbers to turn: WALL = where the long hair hangs, the lists below = the locks (words of a lock: common/locks.py)."""
import math, os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "common"))
from locks import *

# height, half width, front, back. In front of the shoulders it lies on the chest of a jacket, behind it hangs 2 cm before a hood that lies on the back
WALL = [(1.28, 0.182, -0.146, 0.202), (1.20, 0.180, -0.130, 0.199), (1.16, 0.184, -0.118, 0.195), (1.10, 0.186, -0.135, 0.187), (1.045, 0.164, -0.172, 0.178), (0.98, 0.149, -0.186, 0.166), (0.90, 0.146, -0.188, 0.158)]
sh = Shell(WALL)
sh.even = 0.0001  # far away its corners go to the tips and gaps of the fringe
top = sh.top

L = []
# the back: five large groups of unequal width, each in a slight S; between them lie real furrows (bulge), every tip has its own length and direction
R = dict(root=0.80, at=0.40, bulge=(0.002, 0.011, 0.016), rows=18, cols=6, strands=5, calm=0.42, paint=1.25)
L += [
    lock([top(-0.008, -0.045, -0.010), top(0.020, -0.047, -0.002), (76, 1.475), (93, 1.385), (101, 1.29), (102, 1.19), (109, 1.10), (118, 1.02), (120, 0.950, 0.010)], 0.130, tip=2.4, lean=-0.005, ridge=0.15, hook=0.030, **R),
    lock([top(-0.008, -0.004, -0.010), top(0.020, 0.004, -0.002), (112, 1.475), (130, 1.375), (137, 1.27), (135, 1.16), (140, 1.06), (148, 0.97), (150, 0.885, 0.004)], 0.165, tip=2.6, lean=-0.005, ridge=-0.15, hook=0.034, **R),
    lock([top(-0.002, 0.024, -0.011), top(0.006, 0.052, -0.003), (166, 1.475, -0.001), (170, 1.37, -0.002), (167, 1.25, -0.002), (172, 1.13, -0.002), (176, 1.03, -0.002), (171, 0.935, 0.000)], 0.118, tip=2.0, lean=-0.002, hook=-0.026, **R),
    lock([top(-0.004, 0.024, -0.010), top(-0.020, 0.048, -0.002), (-148, 1.475), (-150, 1.37), (-146, 1.25), (-150, 1.13), (-154, 1.02), (-150, 0.93), (-144, 0.850, 0.004)], 0.172, tip=2.5, lean=0.004, ridge=0.2, hook=-0.036, **R),
    lock([top(0.006, -0.020, -0.010), top(-0.018, -0.022, -0.002), (-92, 1.475), (-104, 1.38), (-108, 1.28), (-104, 1.18), (-110, 1.09), (-119, 1.01), (-120, 0.915, 0.010)], 0.146, tip=2.4, lean=0.005, ridge=-0.15, hook=-0.030, **R),
]
# narrow locks that come out of the furrows and end by themselves, some swing outwards
A = dict(root=0.10, at=0.50, bulge=(0.000, 0.007, 0.010), cols=4, strands=2, calm=0.5)
L += [
    lock([(120, 1.42, -0.022), (122, 1.32, -0.013), (122, 1.21, 0.002), (125, 1.11, 0.010), (133, 1.02, 0.012), (134, 0.955, 0.026)], 0.052, tip=2.0, rows=11, hook=0.026, lean=-0.002, **A),
    lock([(-164, 1.42, -0.022), (-163, 1.31, -0.013), (-166, 1.20, 0.001), (-167, 1.10, 0.009), (-163, 1.01, 0.011), (-168, 0.925, 0.018)], 0.054, tip=2.0, rows=11, hook=0.024, lean=0.002, **A),
    lock([(-127, 1.42, -0.022), (-126, 1.31, -0.013), (-123, 1.20, 0.002), (-128, 1.10, 0.010), (-134, 1.02, 0.012), (-131, 0.965, 0.030)], 0.050, tip=2.0, rows=11, hook=-0.028, lean=0.002, **A),
    lock([(156, 1.24, -0.022), (155, 1.13, -0.007), (158, 1.04, 0.003), (160, 0.97, 0.005), (162, 0.90, 0.006)], 0.048, tip=2.2, rows=8, hook=0.020, **A),
]
# before the shoulders: one broad lock a side, thick and round, that follows the collar inwards and lies on the chest beside the lapel; the arm of somebody who writes passes outside of it
F = dict(root=0.55, at=0.30, bulge=(0.002, 0.012, 0.013), rows=19, cols=6, strands=4, calm=0.5, loose=True, far=7)
L += [
    lock([top(-0.008, -0.078, -0.010), top(0.020, -0.082, -0.002), (47, 1.475), (68, 1.40), (78, 1.32), (78, 1.24), (66, 1.165, 0.002), (47, 1.095, 0.004), (39, 1.035, 0.004), (40, 0.985, 0.003)], 0.100, tip=2.3, ridge=-0.15, lean=-0.004, hook=0.014, **F),
    lock([top(0.008, -0.078, -0.010), top(-0.020, -0.082, -0.002), (-47, 1.475), (-68, 1.40), (-78, 1.32), (-78, 1.24), (-67, 1.165, 0.002), (-49, 1.090, 0.004), (-41, 1.020, 0.004), (-43, 0.945, 0.003)], 0.104, tip=2.3, ridge=0.15, lean=0.004, hook=-0.014, **F),
    lock([(-82, 1.33, -0.012), (-80, 1.25, 0.002), (-69, 1.17, 0.010), (-55, 1.10, 0.012), (-50, 1.045, 0.010), (-54, 1.000, 0.006)], 0.040, root=0.10, at=0.45, tip=2.3, bulge=(0.000, 0.007, 0.009), rows=10, cols=4, strands=2, calm=0.5, loose=True, hook=-0.012),
]
# beside the face: over the ear, along the cheek, the tip turns away at the jaw
S = dict(root=0.40, at=0.42, tip=1.9, bulge=(0.002, 0.008, 0.009), rows=12, cols=4, strands=3, loose=True)
L += [
    lock([top(0.010, -0.075, -0.012), (39, 1.46, -0.022), (57, 1.385, -0.014), (65, 1.325, -0.014), (66, 1.265, -0.018), (63, 1.205, -0.017), (69, 1.150, -0.006)], 0.050, ridge=-0.2, lean=-0.002, hook=0.008, **S),
    lock([top(-0.010, -0.075, -0.012), (-39, 1.46, -0.022), (-57, 1.385, -0.014), (-65, 1.325, -0.014), (-66, 1.260, -0.018), (-62, 1.190, -0.017), (-69, 1.125, -0.006)], 0.052, ridge=0.2, lean=0.002, hook=-0.008, **S),
]
# fringe: a tuft between the eyes and two sweeps to the temples, unequal; behind them a second layer that ends higher
P = dict(root=0.45, bulge=(0.002, 0.007, 0.009), rows=13, cols=5, strands=3, paint=0.8)
Q = dict(root=0.25, bulge=(0.000, 0.005, 0.006), rows=9, cols=3, strands=1, paint=0.6)
L += [
    lock([top(0.012, -0.080, -0.013), (22, 1.470, -0.007), (36, 1.412, 0.000), (47, 1.370, 0.000), (59, 1.312, -0.008)], 0.096, at=0.46, tip=1.45, ridge=0.2, lean=-0.004, hook=-0.012, **P),
    lock([top(-0.002, -0.084, -0.011), (1, 1.462, -0.002), (7, 1.405, 0.003), (8, 1.374, 0.003), (4, 1.342, -0.003)], 0.072, at=0.50, tip=1.4, hook=-0.013, **P),
    lock([top(-0.012, -0.080, -0.013), (-22, 1.468, -0.007), (-37, 1.410, 0.000), (-48, 1.364, 0.000), (-60, 1.300, -0.008)], 0.098, at=0.46, tip=1.45, ridge=-0.2, lean=0.004, hook=0.012, **P),
    lock([(12, 1.456, -0.012), (21, 1.412, 0.002), (27, 1.385, 0.005), (31, 1.354, 0.000)], 0.036, at=0.42, tip=1.4, hook=-0.008, **Q),
    lock([(-6, 1.450, -0.012), (-7, 1.408, 0.000), (-7, 1.382, 0.001), (-11, 1.355, -0.003)], 0.030, at=0.42, tip=1.4, hook=0.007, **Q),
    lock([(-17, 1.448, -0.014), (-24, 1.410, -0.004), (-29, 1.386, -0.004), (-33, 1.358, -0.007)], 0.040, at=0.42, tip=1.5, hook=0.008, **{**Q, "dark": 0.2}),
]


def low(a):
    a = abs(a)
    return float(np.interp(a, [0, 40, 60, 80, 100, 180], [1.43, 1.41, 1.36, 1.26, 1.16, 1.12]))


def hem(a):
    """lower edge of the lining: before the shoulder it ends high under the lock in front (else it lies on the chest as a flat strip, cut off straight), at the side the shoulder hides it, behind it ends 3 cm above the shortest tips"""
    return float(np.interp(abs(a), [63, 74, 84, 94, 115, 140, 180], [1.185, 1.165, 1.125, 1.06, 1.00, 0.965, 0.965]))


def weights(p):
    """the lower half lies on chest and back"""
    return 0.70 * soft(1.20, 1.02, p[:, 1])


if __name__ == "__main__":
    build("hair2", sh, L, sys.argv[1], low=low, weights=weights, ears=0, inside=dict(a0=63, top=1.40, hem=hem), far=dict(spokes=31))
