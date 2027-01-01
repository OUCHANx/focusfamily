"""ウェーブ (hair7): to just above the shoulders, parted over her left eye, large soft waves; one side falls before the cheek, the other goes behind the ear.
   python tools/blender/folk/hair7.py <folder with the parts>
The numbers to turn: WALL = where it hangs, S = the wave that runs round the whole head, the lists below = the locks (words of a lock: common/locks.py, common/waves.py)."""
import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "common"))
from locks import *
from waves import *

# height, half width, front, back: it gets fuller towards the tips
WALL = [(1.32, 0.168, -0.148, 0.194), (1.26, 0.170, -0.142, 0.196), (1.20, 0.174, -0.126, 0.196), (1.15, 0.176, -0.112, 0.192), (1.10, 0.172, -0.105, 0.184)]
sh = Shell(WALL, r=(0.170, 0.196, 0.174))
top = sh.top
# the turn of the wave: at the height of the eyes the locks swing away from the face, at the cheek they come back to it
S = Swing(start=1.43, long=0.112, out=0.0115, side=0.015, full=0.11, lean=0.45, grow=0.12, turn=3.1)

L = []
# from the parting (over her left eye) round the head: large locks, each a little earlier or later than its neighbour. The two sides cross at the parting: a soft furrow, no gap
R = dict(root=0.86, at=0.34, bulge=(0.002, 0.009, 0.013), rows=36, cols=4, strands=5, paint=1.0, hairs=5, line=0.10)
L += [
    # her right side and the back
    wave(S, [top(-0.050, -0.034, -0.012), top(0.020, -0.036, -0.001), (70, 1.475), (88, 1.385), (92, 1.29), (90, 1.20), (92, 1.125, -0.006)], 0.126, late=0.25, tip=3.4, lean=(-0.0035, -0.005, -0.0055), ridge=0.1, hook=0.026, **R),
    wave(S, [top(-0.046, 0.000, -0.012), top(0.022, 0.014, -0.001), (112, 1.475), (128, 1.38), (132, 1.28), (130, 1.19), (134, 1.110, -0.006)], 0.142, late=-0.25, tip=3.4, lean=(-0.0035, -0.005, -0.0055), ridge=-0.1, hook=0.030, **R),
    wave(S, [top(-0.036, 0.022, -0.013), top(0.000, 0.052, -0.002), (168, 1.470), (173, 1.37), (170, 1.27), (175, 1.18), (174, 1.100, -0.006)], 0.138, late=0.20, tip=3.2, lean=(-0.002, -0.002, -0.002), hook=-0.026, **R),
    wave(S, [top(-0.024, 0.010, -0.012), top(-0.050, 0.040, -0.001), (-144, 1.470), (-147, 1.38), (-149, 1.28), (-145, 1.19), (-148, 1.112, -0.006)], 0.144, late=-0.30, tip=3.4, lean=(0.003, 0.004, 0.0045), ridge=0.1, hook=-0.030, **R),
    # her left side: over the ear, then down behind it
    wave(S, [top(-0.026, -0.030, -0.013), top(-0.074, -0.024, -0.002), (-88, 1.462, -0.003), (-103, 1.395, -0.009), (-112, 1.310, -0.008), (-110, 1.20), (-112, 1.122, -0.004)], 0.130, late=0.15, tip=3.2, lean=(0.0035, 0.005, 0.0055), ridge=-0.1, hook=-0.026, **{**R, "root": 0.95}),
]
# before her right cheek: one long lock from the parting over the temple, over the ear, down to the collar
F = dict(root=0.60, at=0.38, bulge=(0.002, 0.009, 0.012), rows=36, cols=4, strands=4, hairs=4, line=0.09, loose=True)
L += [
    wave(S, [top(-0.050, -0.066, -0.012), top(0.010, -0.080, -0.001), (28, 1.465), (47, 1.400), (56, 1.335, 0.001), (56, 1.265, 0.002), (55, 1.200, 0.002), (57, 1.120, 0.002)], 0.104, late=0.0, tip=3.4, lean=-0.004, ridge=-0.1, hook=0.022, **F),
    # under it, close to the head: no piece of the ear looks out
    lock([(50, 1.420, -0.020), (56, 1.370, -0.022), (57, 1.310, -0.026), (59, 1.255, -0.026), (64, 1.215, -0.024)], 0.068, root=0.5, at=0.40, tip=2.0, bulge=(0.000, 0.005, 0.006), rows=9, cols=3, strands=2, dark=0.3),
]
# her left temple: over the top of the ear and tucked behind it, closes the edge there; a small one ends before the ear
T = dict(root=0.62, at=0.40, tip=1.8, bulge=(0.001, 0.007, 0.008), rows=19, cols=4, strands=3, hairs=3, line=0.08)
L += [
    wave(S, [top(-0.028, -0.060, -0.013), (-32, 1.474, -0.003), (-50, 1.432, -0.006), (-68, 1.402, -0.014), (-86, 1.380, -0.024), (-100, 1.345, -0.028), (-105, 1.285, -0.024), (-103, 1.225, -0.018), (-107, 1.170, -0.014)], 0.092, late=0.3, much=0.6, lean=0.003, hook=0.006, **T),
    # it swings like the others over the ear and ends behind it; beside it a thin one on the skin
    wave(S, [(-20, 1.470, -0.010), (-32, 1.428, 0.000), (-45, 1.398, -0.004), (-60, 1.372, -0.013), (-78, 1.352, -0.021), (-94, 1.318, -0.025)], 0.056, late=0.15, much=0.9, root=0.40, at=0.44, tip=2.2, bulge=(0.000, 0.006, 0.007), rows=16, cols=4, strands=2, paint=0.6, hook=0.012, hairs=2, line=0.08),
    # broad enough for the corner of the painted scalp before the ear (it ends at 1.355)
    wave(S, [(-34, 1.424, -0.020), (-48, 1.388, -0.027), (-62, 1.362, -0.034), (-78, 1.346, -0.037)], 0.052, late=0.3, much=0.4, root=0.40, at=0.44, tip=1.8, bulge=(0.000, 0.004, 0.004), rows=8, cols=2, strands=1, hook=0.008),
]
# fringe: three locks that swing to her right and end at three heights over the brow, a short one behind them
P = dict(root=0.55, bulge=(0.002, 0.007, 0.009), rows=16, cols=4, strands=2, paint=0.8, hairs=3, line=0.07, at=0.46, tip=2.0)
L += [
    wave(S, [top(-0.050, -0.080, -0.013), (-5, 1.476, -0.002), (15, 1.432, 0.003), (29, 1.394, 0.004), (43, 1.338, 0.000)], 0.060, late=0.0, much=0.8, lean=-0.003, hook=-0.016, **P),
    wave(S, [top(-0.050, -0.082, -0.013), (-9, 1.475, 0.000), (5, 1.432, 0.007), (16, 1.396, 0.008), (28, 1.352, 0.003)], 0.050, late=0.3, much=0.9, lean=-0.003, hook=-0.015, **P),
    wave(S, [top(-0.050, -0.084, -0.013), (-14, 1.472, -0.003), (-4, 1.430, 0.003), (4, 1.400, 0.004), (13, 1.366, -0.001)], 0.040, late=0.6, much=1.0, hook=-0.013, **P),
    lock([(-19, 1.464, -0.018), (-12, 1.428, -0.010), (-6, 1.402, -0.008), (1, 1.376, -0.010)], 0.044, root=0.25, at=0.42, tip=1.6, bulge=(0.000, 0.005, 0.006), rows=9, cols=3, strands=1, paint=0.6, hook=-0.010),
]
# narrow locks that come out of the valleys and end by themselves
A = dict(root=0.10, at=0.50, bulge=(0.000, 0.006, 0.010), rows=17, cols=3, strands=2, tip=3.0)
L += [
    wave(S, [(109, 1.42, -0.020), (111, 1.32, -0.004), (112, 1.23, 0.006), (110, 1.16, 0.008), (113, 1.095, 0.006)], 0.060, late=0.1, hook=0.022, lean=-0.002, **A),
    wave(S, [(151, 1.42, -0.020), (151, 1.31, -0.004), (152, 1.22, 0.006), (151, 1.15, 0.007), (153, 1.082, 0.004)], 0.056, late=0.3, hook=-0.022, **A),
    wave(S, [(-164, 1.42, -0.020), (-166, 1.31, -0.004), (-166, 1.22, 0.006), (-168, 1.14, 0.007), (-166, 1.082, 0.004)], 0.058, late=-0.1, hook=0.022, **A),
    wave(S, [(-128, 1.42, -0.020), (-130, 1.31, -0.004), (-130, 1.22, 0.006), (-128, 1.15, 0.008), (-131, 1.092, 0.006)], 0.058, late=0.0, hook=-0.024, lean=0.002, **A),
    wave(S, [(74, 1.290, -0.030), (75, 1.245, -0.010), (75, 1.20, 0.005), (74, 1.15, 0.008), (76, 1.100, 0.006)], 0.054, late=0.35, hook=0.020, lean=-0.002, loose=True, **A),
]
# a lower layer under the gaps between the tips and beside the neck
U = dict(root=0.6, at=0.45, bulge=(0.000, 0.005, 0.007), rows=8, cols=3, strands=2, tip=2.6, dark=0.7, much=0.7)
L += [
    # these two come from behind the jaw, thin at first: from the front no straight edge stands beside the neck
    wave(S, [(84, 1.270, -0.038), (80, 1.220, -0.032), (74, 1.160, -0.026), (64, 1.112, -0.026)], 0.074, hook=-0.012, loose=True, **{**U, "root": 0.10}),
    wave(S, [(-126, 1.35, -0.040), (-119, 1.26, -0.034), (-110, 1.17, -0.026), (-100, 1.115, -0.024)], 0.074, hook=0.012, **{**U, "root": 0.10}),
    wave(S, [(112, 1.22, -0.026), (111, 1.16, -0.020), (110, 1.105, -0.018)], 0.080, hook=-0.012, **U),
    wave(S, [(152, 1.22, -0.026), (153, 1.15, -0.020), (156, 1.092, -0.018)], 0.080, hook=0.012, **U),
    wave(S, [(-168, 1.22, -0.026), (-167, 1.15, -0.020), (-164, 1.098, -0.018)], 0.080, hook=-0.012, **U),
    wave(S, [(-131, 1.22, -0.026), (-130, 1.15, -0.020), (-128, 1.098, -0.018)], 0.080, hook=0.012, **U),
]


def low(a):
    if a < 0:  # her left ear is free
        return float(np.interp(-a, [0, 40, 58, 72, 88, 100, 114, 150, 180], [1.45, 1.43, 1.385, 1.375, 1.362, 1.318, 1.24, 1.17, 1.15]))
    # over her right ear it ends higher: headphones press the hair there, and it would look out
    return float(np.interp(a, [0, 40, 60, 70, 96, 112, 180], [1.45, 1.42, 1.40, 1.415, 1.415, 1.20, 1.14]))


def hem(a):
    """lower edge of the lining: 3 cm above the tips; none beside the free ear"""
    if a < 0:
        return float(np.interp(-a, [0, 100, 110, 120, 132, 180], [1.40, 1.40, 1.24, 1.145, 1.13, 1.16]))
    return float(np.interp(a, [60, 68, 78, 88, 100, 112, 180], [1.20, 1.14, 1.16, 1.13, 1.155, 1.13, 1.16]))


def weights(p):
    return 0.0 * p[:, 1]


if __name__ == "__main__":
    build("hair7", sh, L, sys.argv[1], low=low, weights=weights, inside=dict(a0=66, top=1.40, hem=hem, out=-0.026), far=dict(spokes=20, steps=S.rings))
