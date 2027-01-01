"""センターパート (hair13): a parting a little beside the middle runs as a groove from the forehead to the whorl; from it the hair rises and falls to both sides in two large sweeps to the cheekbones, their tips turn outwards; soft layers over the upper ear, behind two soft layers down to the nape.
   python tools/blender/folk/hair13.py <folder with the parts>
The numbers to turn: WALL = how round the hair stands off the head, X = where the parting is, the lists below = the locks (words: common/locks.py, common/tufts.py)."""
import math, os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "common"))
from locks import *
from tufts import behind, bundle, part, rim

# height, half width, front, back: widest beside the eyes, then in to the ear and to the nape
WALL = [(1.33, 0.157, -0.141, 0.187), (1.30, 0.148, -0.137, 0.178), (1.27, 0.131, -0.130, 0.161), (1.24, 0.106, -0.121, 0.135), (1.21, 0.080, -0.111, 0.110), (1.18, 0.066, -0.100, 0.098), (1.12, 0.056, -0.090, 0.090)]
sh = Shell(WALL, c=(0, 1.36, 0.024), r=(0.160, 0.184, 0.167))
X = -0.005
top = lambda x, z, out=0.0: sh.top(x + X, z, out)
groove = lambda z, out=-0.012: top(0.0, z, out)

L = []


def add(way, wide, ends=((0, 1, 0),), **w):
    L.extend(bundle(sh, way, wide, ends, **w))


# the closed hair below everything: panels from the parting to the edge. In front its edge stays a little behind the sweeps, so nobody sees it; only where the two part it is the edge itself, one smooth arch
side = lambda s: [
    [groove(-0.1245, -0.012), (9 * s, 1.439, -0.004), (19 * s, 1.421, -0.005), (28 * s, 1.394, -0.007), (36 * s, 1.366, -0.010), (43 * s, 1.334, -0.012)],
    [groove(-0.092), top(0.020 * s, -0.092, 0.000), (30 * s, 1.462, -0.006), (44 * s, 1.420, -0.010), (52 * s, 1.385, -0.011), (58 * s, 1.345, -0.012)],
    [groove(-0.060), top(0.024 * s, -0.058, 0.002), (62 * s, 1.474, -0.002), (74 * s, 1.420, -0.006), (80 * s, 1.385, -0.008), (83 * s, 1.348, -0.008)],
    [groove(-0.026), top(0.026 * s, -0.020, 0.003), (84 * s, 1.476, 0.000), (93 * s, 1.420, -0.004), (98 * s, 1.375, -0.005), (101 * s, 1.332, -0.004)],
    [groove(0.008), top(0.026 * s, 0.018, 0.003), (106 * s, 1.476, 0.000), (113 * s, 1.420, -0.003), (117 * s, 1.355, -0.004), (120 * s, 1.292, -0.004)],
    [groove(0.038), top(0.022 * s, 0.054, 0.003), (130 * s, 1.476, 0.000), (135 * s, 1.420, -0.003), (138 * s, 1.350, -0.004), (140 * s, 1.280, -0.004)],
    [groove(0.062), top(0.013 * s, 0.082, 0.002), (156 * s, 1.476, 0.000), (158 * s, 1.420, -0.003), (159 * s, 1.345, -0.004), (160 * s, 1.274, -0.004)],
]
back = [groove(0.076, -0.010), top(0.0, 0.098, 0.000), (180, 1.476, 0.000), (180, 1.420, -0.003), (180, 1.345, -0.004), (180, 1.272, -0.004)]
L += part(side(1) + [back] + side(-1)[::-1], free=[0.99, 0.97, 0.90, 0.86, 0.84, 0.84, 0.84, 0.84, 0.84, 0.84, 0.86, 0.90, 0.97, 0.99], rows=12, cols=4, strands=2, tip=1.9, bulge=(0.0, 0.004, 0.008), calm=0.7, paint=0.8)
# the nape: a soft second layer close to the neck, six tips in three groups
N = dict(root=0.8, at=0.40, tip=1.8, bulge=(0.002, 0.006, 0.006), rows=8, calm=0.5, dark=0.08)
L += [behind(sh, 1, tip=1.196), behind(sh, -1, tip=1.200, hook=0.004)]
add([(127, 1.330, -0.026), (131, 1.272, -0.015), (138, 1.216, -0.003), (146, 1.176, 0.005)], 0.098, [(-0.7, 0.60, -0.012, dict(hook=0.004)), (0.5, 0.66, 0.004, dict(hook=0.012))], **N)
add([(178, 1.330, -0.026), (178, 1.270, -0.013), (177, 1.212, 0.000), (174, 1.168, 0.006)], 0.086, [(0.8, 0.58, -0.010, dict(hook=-0.004)), (-0.5, 0.66, 0.004, dict(hook=-0.012))], **N)
add([(-127, 1.330, -0.026), (-131, 1.270, -0.014), (-139, 1.214, -0.002), (-148, 1.180, 0.005)], 0.098, [(0.7, 0.58, -0.010, dict(hook=-0.004)), (-0.5, 0.66, 0.002, dict(hook=-0.012))], **N)
# behind, on top: four large locks from the end of the parting, long and short, their tips part
B = dict(root=0.40, at=0.62, tip=1.8, bulge=(0.000, 0.006, 0.011), rows=12, calm=0.6, swept=1)
add([groove(0.030, -0.016), top(0.030, 0.046, 0.004), (118, 1.478, 0.003), (124, 1.420, 0.005), (127, 1.350, 0.007), (130, 1.268, 0.013)], 0.082, [(-0.7, 0.55, -0.018, dict(hook=0.010)), (0.5, 0.66, 0.004, dict(hook=0.018))], **B)
add([groove(0.066, -0.016), top(0.016, 0.092, 0.003), (160, 1.478, 0.003), (163, 1.420, 0.005), (164, 1.340, 0.007), (166, 1.246, 0.012)], 0.084, [(-0.7, 0.55, -0.016, dict(hook=0.010)), (0.5, 0.66, 0.002, dict(hook=0.018))], **B)
add([groove(0.066, -0.016), top(-0.018, 0.090, 0.003), (-156, 1.478, 0.003), (-159, 1.420, 0.005), (-161, 1.345, 0.007), (-163, 1.262, 0.012)], 0.084, [(0.7, 0.55, -0.018, dict(hook=-0.010)), (-0.5, 0.66, 0.004, dict(hook=-0.018))], **B)
add([groove(0.030, -0.016), top(-0.030, 0.046, 0.004), (-118, 1.478, 0.003), (-123, 1.420, 0.005), (-125, 1.350, 0.007), (-127, 1.274, 0.013)], 0.082, [(0.7, 0.55, -0.014, dict(hook=-0.010)), (-0.5, 0.66, 0.002, dict(hook=-0.018))], **B)
# the sides: soft layers over the upper ear that flow back; right and left are not the same
S = dict(root=0.50, at=0.58, tip=1.8, bulge=(0.000, 0.007, 0.011), rows=12, calm=0.6, swept=1)
for s in (1, -1):
    a = lambda *w: [(s * p[0], *p[1:]) for p in w]
    k = (s + 1) // 2  # 1 = her right
    add([groove(-0.004, -0.016), top(0.032 * s, 0.004, 0.004), *a((97, 1.476, 0.003), (103, 1.420, 0.005), (107, 1.360, 0.007), (112, 1.300 - 0.006 * k, 0.015))], 0.076, [(0.7 * s, 0.58, -0.002, dict(hook=0.016 * s)), (-0.6 * s, 0.62, -0.010, dict(hook=0.018 * s))], **S)
    add([groove(-0.040, -0.016), top(0.032 * s, -0.036, 0.004), *a((73, 1.476, 0.004), (82, 1.420, 0.006), (87, 1.362, 0.008), (95, 1.300 + 0.006 * k, 0.014))], 0.078, [(0.7 * s, 0.58, -0.006, dict(hook=0.016 * s)), (-0.6 * s, 0.62, 0.000, dict(hook=0.018 * s))], **S)
    add(a((64, 1.455, -0.008), (71, 1.402, 0.000), (77, 1.352, 0.003), (84, 1.300 + 0.006 * s, 0.008)), 0.060, [(0, 1, 0, dict(hook=0.012 * s, rows=8, root=0.7))], at=0.45, tip=1.7, bulge=(0.000, 0.006, 0.009), calm=0.6)
    # one large sweep a side out of the groove: it is drawn by its edge beside the forehead (up, over the brow, down to the cheekbone) and has three tips; her left one is a centimetre longer
    e, h = 0.010 * (1 - k), lambda a, more=0: s * (a + (more if s < 0 else 0))  # h: the parting stands 2 degrees beside the middle, so the left edge begins 4 degrees further out
    way = rim(sh, [(-2, 1.447, -0.016), (h(6, 4), 1.444, 0.001), (h(14, 3), 1.429, 0.010), (h(23, 2), 1.402, 0.012), (h(30, 1), 1.368, 0.011), (h(36), 1.334, 0.009), (h(44), 1.300 - e, 0.008), (h(56), 1.274 - e, 0.017)], 0.094 * s)
    F = dict(root=1.0, at=0.40, bulge=(0.000, 0.009, 0.011), calm=0.55, rows=14, swept=1)
    add(way, 0.094, [(1.0 * s, 0.50, -0.004, dict(hook=0.012 * s, tip=1.8)), (0.1 * s, 0.50, 0.006, dict(hook=0.016 * s, tip=1.7)), (-1.0 * s, 0.48, -0.014, dict(hook=0.014 * s, tip=1.6))], step=0.0025, spread=0.8, **F)


def low(a):
    return float(np.interp(abs(a), [0, 26, 46, 62, 78, 100, 114, 150, 180], [1.47, 1.46, 1.41, 1.36, 1.345, 1.33, 1.26, 1.215, 1.21]))


def weights(p):
    return np.zeros(len(p))


if __name__ == "__main__":
    build("hair13", sh, L, sys.argv[1], low=low, weights=weights, under=(0.86, 0.92, 1.00), far=dict(mantle=dict(inner=(125, 2))))
