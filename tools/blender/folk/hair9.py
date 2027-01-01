"""ねぐせ (hair9): soft and round as after a nap. Her right side is pressed flat and lies back, her left side stands off in three round waves, nothing stands up on the crown, the fringe has slipped a little to her left. All tips are round.
   python tools/blender/folk/hair9.py <folder with the parts>
The numbers to turn: WALL and `press` = the outline (how much closer her right side lies), OUT = the waves on her left, the lists below = the locks (words: common/locks.py, common/tufts.py)."""
import math, os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "common"))
from locks import *
from tufts import Lopsided, behind, bundle, dome, fall, say

# height, half width, front, back
WALL = [(1.33, 0.160, -0.142, 0.186), (1.30, 0.150, -0.138, 0.177), (1.27, 0.132, -0.130, 0.160), (1.24, 0.106, -0.121, 0.134), (1.21, 0.080, -0.111, 0.110), (1.18, 0.066, -0.100, 0.098), (1.12, 0.056, -0.090, 0.090)]
sh = Lopsided(WALL, press=1.22, c=(0, 1.36, 0.024), r=(0.163, 0.180, 0.167))
WHORL = (0.004, 0.070)
SOFT = dict(round=0.0045, calm=0.65)

L = []


def add(way, wide, ends=((0, 1, 0),), **w):
    L.extend(bundle(sh, way, wide, ends, **{**SOFT, **w}))


down = lambda *q, **k: fall(sh, WHORL, *q, **k)
# below everything: closed calm hair from the whorl to the edge; in front it is the ground of the fringe
L += dome(sh, WHORL, [(-4, 1.404, -0.012), (24, 1.384, -0.012), (46, 1.360, -0.010), (68, 1.336, -0.006), (88, 1.334, -0.004), (106, 1.310, -0.004), (136, 1.292, -0.005), (160, 1.284, -0.006), (-176, 1.282, -0.006), (-152, 1.284, -0.006), (-128, 1.278, -0.004), (-104, 1.292, -0.004), (-86, 1.334, -0.006), (-66, 1.336, -0.008), (-46, 1.360, -0.012), (-26, 1.384, -0.012)], free=0.88, r=0.0008, sway=8, rows=10, cols=3, strands=2, tip=2.2, bulge=(0.0, 0.003, 0.006), calm=0.8, paint=0.6)
# the nape: short and soft; on her left its tips are bent up
N = dict(root=0.85, at=0.42, tip=2.0, bulge=(0.002, 0.006, 0.006), rows=8, calm=0.55, dark=0.06, round=0.0035)
L += [behind(sh, 1, tip=1.204), behind(sh, -1, tip=1.206, hook=-0.004)]
add([(127, 1.335, -0.024), (131, 1.276, -0.013), (136, 1.222, -0.002), (141, 1.186, 0.003)], 0.092, [(-0.7, 0.62, -0.014, dict(hook=0.004)), (0.6, 0.62, 0.002, dict(hook=0.008))], **N)
add([(172, 1.335, -0.024), (172, 1.274, -0.012), (171, 1.226, -0.001), (169, 1.194, 0.004)], 0.092, [(0.7, 0.60, -0.012, dict(hook=-0.006)), (-0.6, 0.62, 0.002, dict(hook=-0.010))], **N)
add([(-150, 1.335, -0.024), (-150, 1.274, -0.012), (-151, 1.222, 0.000), (-156, 1.190, 0.012)], 0.084, [(0.7, 0.58, -0.012, dict(hook=-0.006)), (-0.6, 0.64, 0.002, dict(hook=-0.014))], **N)
add([(-122, 1.335, -0.026), (-125, 1.276, -0.014), (-129, 1.232, 0.000), (-134, 1.208, 0.018)], 0.076, [(0, 1, 0, dict(hook=-0.014))], **N)
# behind: four large soft locks from the whorl
B = dict(root=0.40, at=0.62, tip=2.2, bulge=(0.000, 0.006, 0.010), rows=11, calm=0.65)
for a, y, w, h, s, o, ends in (
    (128, 1.296, 0.086, 0.012, -10, 0.008, ((-0.7, 0.56, -0.018), (0.5, 0.64, 0.002))),
    (168, 1.268, 0.090, -0.012, -6, 0.010, ((0.7, 0.54, -0.016), (-0.5, 0.66, 0.002))),
    (-152, 1.282, 0.088, -0.016, 8, 0.014, ((0.7, 0.56, -0.020), (-0.5, 0.64, 0.002))),
):
    add(down(a, y, sway=s, start=0.030, out=(-0.007, 0.002, 0.005, o)), w, [(p, q, l, dict(hook=h * q * 1.4)) for p, q, l in ends], **B)
# her right side: pressed flat, combed back from the temple; only behind the ear the tips bend up
FLAT = dict(root=0.35, at=0.60, tip=2.2, bulge=(0.000, 0.004, 0.006), rows=10, calm=0.75)
add([(70, 1.500, -0.006), (86, 1.462, 0.000), (100, 1.410, 0.003), (112, 1.352, 0.004), (124, 1.322, 0.012)], 0.082, [(0.6, 0.60, -0.010, dict(hook=0.010)), (-0.5, 0.62, 0.002, dict(hook=0.016))], **FLAT)
add([(40, 1.490, -0.006), (58, 1.452, 0.001), (74, 1.405, 0.004), (90, 1.362, 0.005), (107, 1.334, 0.009)], 0.080, [(0.6, 0.58, -0.012, dict(hook=0.008)), (-0.5, 0.62, 0.004, dict(hook=0.012))], **FLAT)
add([(30, 1.458, -0.008), (45, 1.416, -0.003), (59, 1.374, -0.003), (73, 1.342, -0.002), (87, 1.326, 0.001)], 0.062, [(0, 1, 0, dict(hook=0.008))], **FLAT)
# her left side: three bold tufts, each one broad lock with one clean point: they lift off at the height of the ear and stand up to 4 cm out, the broad side turned a little to the front
OUT = dict(root=0.40, at=0.60, tip=1.7, bulge=(0.000, 0.010, 0.012), rows=13, cols=6, calm=0.5)
add([(-92, 1.496, -0.006), (-104, 1.448, 0.002), (-112, 1.392, 0.006), (-117, 1.338, 0.011), (-119, 1.296, 0.024), (-120, 1.274, 0.040)], 0.084, [(0, 1, 0, dict(turn=-15))], **OUT)
add([(-40, 1.470, -0.006), (-56, 1.428, 0.003), (-69, 1.385, 0.006), (-79, 1.348, 0.010), (-87, 1.320, 0.022), (-93, 1.306, 0.040)], 0.086, [(0, 1, 0, dict(turn=-25))], **OUT)
add([(-28, 1.514, -0.006), (-48, 1.488, 0.003), (-64, 1.455, 0.008), (-76, 1.422, 0.014), (-84, 1.396, 0.029), (-90, 1.384, 0.048)], 0.084, [(0, 1, 0, dict(turn=-25))], **OUT)
# under them on the skin of the temple: it covers the square corner of the painted scalp (it ends at 1.355)
L.append(lock([(-44, 1.420, -0.022), (-57, 1.386, -0.028), (-68, 1.358, -0.034), (-80, 1.340, -0.036)], 0.052, root=0.4, at=0.45, tip=1.8, bulge=(0.000, 0.004, 0.005), rows=8, cols=3, strands=1, dark=0.2, hook=-0.006))
# the fringe: two soft groups that have slipped to her left, one opening between them
F = dict(root=0.40, at=0.58, tip=2.0, bulge=(0.000, 0.007, 0.010), rows=12, cols=4, spread=0.5)
add(down(24, 1.341, sway=-14, start=0.035, out=(-0.007, 0.003, 0.008, 0.007)), 0.100, [(0.9, 0.52, -0.004, dict(hook=-0.006)), (-0.8, 0.56, -0.008, dict(hook=-0.012))], **F)
add(down(-38, 1.341, sway=-8, start=0.035, out=(-0.007, 0.003, 0.008, 0.012)), 0.090, [(-0.8, 0.52, 0.002, dict(hook=-0.014)), (0.7, 0.56, -0.010, dict(hook=-0.010))], **F)
add(down(-1, 1.364, sway=-12, start=0.035, out=(-0.007, 0.004, 0.010, 0.010)), 0.050, [(0, 1, 0, dict(hook=-0.012))], **F)


def low(a):
    return float(np.interp(abs(a), [0, 30, 50, 66, 80, 100, 114, 150, 180], [1.42, 1.41, 1.39, 1.36, 1.35, 1.33, 1.26, 1.215, 1.21]))


def weights(p):
    return np.zeros(len(p))


if __name__ == "__main__":
    build("hair9", sh, L, sys.argv[1], low=low, weights=weights, under=(0.86, 0.92, 1.00), far=dict(mantle=dict(inner=(125, 2), least=0.004)))
    say(sys.argv[1], "hair9", band=[1.0, 1.06])
