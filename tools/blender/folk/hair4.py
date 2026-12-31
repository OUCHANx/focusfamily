"""くせ毛 (hair4): short hair with natural curls, for boys and girls: broad, soft locks swing from the whorl to the edge, each at its own time, and curl up at their ends; ears free, the fringe ends above the brows.
   python tools/blender/folk/hair4.py <folder with the parts>
The numbers to turn: WALL and r = how full it is, S = the wave, the lists below = the locks, the lowest first (words of a lock: wave() in common/waves.py)."""
import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "common"))
from locks import *
from waves import *
from tufts import behind, fall  # after waves: it puts its own Blade into locks.py

# height, half width, front, back
WALL = [(1.32, 0.157, -0.138, 0.190), (1.28, 0.146, -0.121, 0.185), (1.24, 0.128, -0.099, 0.174), (1.19, 0.106, -0.079, 0.157)]
sh = Shell(WALL, r=(0.162, 0.197, 0.166))


def low(a):  # the calm hair below the curls takes the place of the cap
    return 1.535


L = []
# calm hair below the curls; its edge lies 3 mm above the skin
L += ground(sh, [(-13, 1.414, -0.027), (4, 1.390, -0.027), (28, 1.390, -0.027), (48, 1.372, -0.029), (68, 1.347, -0.034), (90, 1.346, -0.034), (103, 1.292, -0.033), (112, 1.248, -0.030), (121, 1.228, -0.024), (145, 1.222, -0.020), (170, 1.218, -0.020), (-170, 1.218, -0.020), (-145, 1.222, -0.020), (-121, 1.228, -0.024), (-112, 1.248, -0.030), (-103, 1.292, -0.033), (-90, 1.346, -0.034), (-68, 1.347, -0.034), (-48, 1.372, -0.029), (-30, 1.400, -0.028)])
# the wave of the hair: short and lively; every lock comes at its own time (late), so no row and no ring of curls appears
S = Swing(start=1.530, long=0.100, out=0.0070, side=0.0115, full=0.09, lean=0.6, grow=0.15)
WHORL = (0.012, 0.030)


def curly(a, y, wide, late, hook, sway=8, start=0.030, out=(-0.008, 0.003, 0.007, 0.008), early=0, **w):
    """a broad lock from the whorl (or from a height) to (a, y): it swings to and fro and its blunt end curls up to one side"""
    L.append(wave(S, fall(sh, WHORL, a, y, start=start, sway=sway, out=out, early=early), wide, late=late, hook=hook, **{**dict(root=0.40, at=0.52, tip=2.4, bulge=(0.002, 0.010, 0.013), rows=19, cols=4, strands=2, still=0.35, deep=0.20, glow=0.10, hairs=2, line=0.20, paint=1.1), **w}))


# the nape: short ones that lie close to the neck, their ends turn out in different ways
N = dict(start=1.330, out=(-0.024, -0.010, -0.004, 0.002), root=0.6, rows=9, cols=3, hairs=1, sway=4)
for a, y, wide, late, hook in [(114, 1.232, 0.050, 0.3, 0.014), (137, 1.212, 0.062, 1.6, -0.020), (163, 1.224, 0.054, 0.2, 0.018), (-172, 1.206, 0.066, 2.2, -0.018), (-146, 1.222, 0.056, 0.8, 0.020), (-122, 1.212, 0.060, 2.6, 0.016)]:
    curly(a, y, wide, late, hook, **N)
# behind the ears, close to the skin
for k in (1, -1):
    L.append(behind(sh, k, tip=1.225, wide=0.048, hook=0.010))
# the lower layer round the back
B = dict(start=0.050, out=(-0.010, -0.004, 0.002, 0.007), root=0.25, rows=15)
for a, y, wide, late, hook in [(104, 1.292, 0.070, 1.0, -0.022), (131, 1.262, 0.086, 2.8, 0.026), (160, 1.276, 0.072, 0.4, -0.022), (-170, 1.250, 0.090, 1.9, 0.028), (-140, 1.272, 0.076, 0.0, -0.024), (-110, 1.284, 0.080, 2.4, 0.024)]:
    curly(a, y, wide, late, hook, **B)
# over and before the ears: they cover the corner of the painted scalp (it ends at 1.355)
for a, y, wide, late, hook in [(99, 1.296, 0.060, 2.0, 0.010), (84, 1.312, 0.062, 0.6, -0.010), (62, 1.322, 0.062, 1.4, 0.010), (-99, 1.294, 0.060, 0.4, -0.010), (-83, 1.316, 0.062, 2.2, 0.010), (-62, 1.318, 0.062, 0.9, -0.010)]:
    curly(a, y, wide, late, hook, start=1.440, sway=0, out=(-0.020, -0.018, -0.022, -0.026), root=0.7, rows=8, cols=3, hairs=1, bulge=(0.002, 0.006, 0.007), tip=2.8, much=0.8)
# the crown: they end at three heights and stand out a little
C = dict(start=0.018, early=0.060, out=(-0.007, 0.000, 0.006, 0.010))
for a, y, wide, late, hook in [(72, 1.404, 0.080, 1.2, -0.026), (103, 1.366, 0.094, 2.9, 0.028), (139, 1.392, 0.084, 0.6, -0.026), (174, 1.352, 0.098, 2.1, 0.030), (-151, 1.390, 0.086, 0.2, -0.028), (-117, 1.358, 0.094, 1.6, 0.028), (-80, 1.398, 0.082, 2.7, -0.026)]:
    curly(a, y, wide, late, hook, **C)
# over the forehead: three sizes, the ends curl up above the brows; the opening is above her left eye
F = dict(out=(-0.010, -0.004, 0.002, 0.000), rows=16, hairs=1)
for a, y, wide, late, hook, sway, early in [(50, 1.346, 0.066, 0.9, -0.022, 8, 0.075), (26, 1.362, 0.056, 2.4, 0.020, -8, 0), (4, 1.350, 0.070, 0.4, 0.024, -12, 0.062), (-18, 1.378, 0.046, 1.8, -0.018, -8, 0), (-46, 1.350, 0.072, 0.2, -0.026, -10, 0.080)]:
    curly(a, y, wide, late, hook, sway=sway, early=early, **{**F, **(dict(out=(-0.010, -0.004, 0.003, 0.003)) if abs(a) > 40 else {})})


def weights(p):
    return np.zeros(len(p))


if __name__ == "__main__":
    build("hair4", sh, L, sys.argv[1], low=low, weights=weights, far=dict(spokes=20, steps=S.rings))
