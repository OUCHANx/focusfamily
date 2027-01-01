"""三つ編み (hair6) and its beads (pin_beads): parted down the back of the head and combed down to behind the ears; two plump braids lie before the shoulders on the chest; a straight soft fringe.
   python tools/blender/folk/hair6.py <folder with the parts>
The numbers to turn: WALL = how full the hair lies on the head, TIE = where a braid begins, LINE = the way and the thickness of a braid, KNOT = where its beads sit, the lists below = the locks (words of a lock: common/locks.py, of a braid: common/braids.py)."""
import math, os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "common"))
from braids import *
from hat import Sheet, TAU, save

# height, half width, front, back
WALL = [(1.33, 0.147, -0.138, 0.183), (1.30, 0.136, -0.134, 0.168), (1.27, 0.119, -0.128, 0.146), (1.24, 0.096, -0.120, 0.121), (1.21, 0.068, -0.110, 0.099), (1.18, 0.056, -0.100, 0.088), (1.12, 0.052, -0.090, 0.080)]
sh = Shell(WALL, c=(0, 1.36, 0.024), r=(0.153, 0.193, 0.173))
top = sh.top
sh.even = 0.0022  # the simple shape: corners all round
TIE = (124, 1.262)
# x, y, z, radius: out of the hair behind the ear, over the shoulder, down the chest beside the lapel
LINE = [(0.086, 1.282, 0.080, 0.016), (0.101, 1.248, 0.074, 0.021), (0.112, 1.216, 0.054, 0.0255), (0.118, 1.189, 0.022, 0.0285), (0.120, 1.162, -0.014, 0.0295), (0.118, 1.130, -0.048, 0.0290), (0.114, 1.098, -0.077, 0.0275), (0.111, 1.069, -0.098, 0.0245), (0.110, 1.046, -0.111, 0.0190), (0.1105, 1.032, -0.118, 0.0185), (0.113, 1.011, -0.124, 0.0205), (0.118, 0.986, -0.127, 0.0070)]
RIGHT, LEFT = pair(LINE, 0.06)
KNOT = share_y(RIGHT, 1.044)  # share of the tail where the beads sit

# from afar the braids are tubes with light and dark bands in the shape of a V (six corners a ring)
RIGHT.light = LEFT.light = lambda k: 1.32 if (k // 6 + min(k % 6, 5 - k % 6)) % 2 else 0.66

L = []
# combed down to behind the ears, broad and narrow ways in turn: from the hairline, the parting and the nape (three soft points)
F = lambda *end, up=0.0: fan(sh, TIE, end, r=0.004, n=9, sag=-up)  # up: arches over the ear
P_ = lambda e: furrow(sh, TIE, e, n=9, r=0.004, sag=-float(np.interp(e, [-45, 5], [0.034, 0.0])))
front = [F(80, 1.345, -0.007, up=0.004), F(60, 1.383, -0.010, up=0.024), F(38, 1.446, -0.013, up=0.035)]
nape = [F(191, 1.194, -0.010), F(160, 1.198, -0.004), F(136, 1.196, -0.005), F(112, 1.222, -0.006), F(93, 1.298, -0.008)]
right = front + [P_(e) for e in (-32, -4, 8, 38, 50, 82, 94, 124)] + nape
left = front + [P_(e) for e in (-32, -20, 12, 24, 56, 68, 100, 128)] + nape
#     over the ear, temple, fringe | eight at the parting | nape, behind the ear
K1 = [2, 2, 2, 3, 1, 3, 1, 3, 1, 2, 2, 1, 1, 1, 1, 1]
K2 = [2, 2, 2, 1, 3, 1, 3, 1, 3, 2, 2, 1, 1, 1, 1, 1]
big, small = (0.0, 0.0042, 0.0), (0.0, 0.0018, 0.0)
C = dict(rows=12, tip=4.0, paint=0.45, calm=0.60)
words = lambda K: dict(cols=K, strands=[2 if k > 1 else 1 for k in K], bulge=[big if k > 2 else small for k in K])
W1, W2 = words(K1), words(K2)
L += combed(right, **C, **W1) + combed(flip(left), **C, **{k: other(v) for k, v in W2.items()})
# one lock a side is tucked over the ear and goes down behind it, its end dives under the root of the braid
T = dict(root=0.45, at=0.45, tip=1.9, bulge=(0.002, 0.005, 0.004), rows=11, cols=3, strands=3)
s0 = lock([(50, 1.424, -0.018), (61, 1.398, -0.001), (76, 1.370, 0.002), (90, 1.353, 0.004), (101, 1.328, 0.004), (112, 1.296, 0.002), (122, 1.264, -0.012)], 0.046, ridge=0.1, **T)
L += [s0, mirror(s0)]

# the braids and the brush below the beads; inside a dark core, that nobody looks through between two strands
core = lambda on: [lock([(a, 0.03, -0.006), (a, 0.28, -0.007), (a, 0.55, -0.007), (a, KNOT + 0.04, -0.005)], 0.052, root=0.9, at=0.5, tip=5.0, bulge=0.001, rows=8, cols=2, strands=1, calm=0.2, dark=0.6, on=on) for a in (30, 150, 270)]
W = dict(root=0.62, at=0.42, tip=1.6, bulge=(0.002, 0.007, 0.006), rows=7, cols=3, strands=3, calm=0.2, paint=1.1)
brush = lambda on: [lock([(a, KNOT - 0.02, -0.008), (a, KNOT + 0.05, 0.000), (a + d, KNOT + 0.12, 0.002), (a + 2 * d, e, 0.002)], 0.034, hook=h, on=on, **W) for a, d, e, h in ((8, 3, 0.990, 0.003), (74, 4, 0.945, 0.004), (146, 0, 0.915, 0.0), (218, 0, 0.900, 0.0), (292, -4, 0.965, -0.004))]
plaits = lambda on: core(on) + plait(on, 0.10, KNOT - 0.040, 10, (0.0280, 0.0170), wide=1.02, high=(0.0135, 0.0092), root=0.64, tip=3.0, rows=8, cols=4) + brush(on)
R = plaits(RIGHT)
L += R + [mirror(l, on=LEFT) for l in plaits(RIGHT)]

# before the ear: a soft lock with its broad side to the front, it ends above the first strand of the braid
S = dict(root=0.45, at=0.40, tip=1.6, bulge=(0.002, 0.006, 0.006), rows=12, cols=3, strands=2, calm=0.5, paint=0.5)
s1 = lock([top(0.052, -0.050, -0.012), (51, 1.450, -0.004), (61, 1.396, 0.003), free(0.136, 1.342, -0.054), free(0.133, 1.298, -0.065), free(0.124, 1.258, -0.071), free(0.113, 1.226, -0.071)], 0.044, turn=30, ridge=-0.2, lean=-0.002, hook=-0.004, **S)
L += [s1, mirror(s1)]
L[-1]["way"][-1] = free(-0.112, 1.234, -0.071)
# fringe: straight and soft, broad and narrow groups, one opening over her left eye
P = dict(root=0.42, at=0.60, tip=2.3, bulge=(0.002, 0.006, 0.008), rows=11, cols=4, strands=3, paint=0.8)
Q = dict(root=0.25, at=0.5, tip=1.9, bulge=(0.000, 0.005, 0.006), rows=8, cols=3, strands=1, paint=0.6)
L += [
    lock([top(0.034, -0.038, -0.016), (36, 1.474, -0.004), (47, 1.422, 0.001), (54, 1.380, 0.001), (59, 1.330, -0.006)], 0.066, ridge=0.2, lean=-0.003, hook=-0.008, **P),
    lock([top(0.018, -0.042, -0.015), (20, 1.474, -0.002), (30, 1.423, 0.003), (34, 1.387, 0.004), (37, 1.352, -0.001)], 0.056, lean=-0.003, hook=-0.007, **P),
    lock([top(0.004, -0.044, -0.015), (5, 1.474, -0.001), (12, 1.421, 0.004), (15, 1.385, 0.005), (15, 1.345, 0.000)], 0.072, lean=-0.002, hook=-0.006, **P),
    lock([top(-0.008, -0.044, -0.015), (-7, 1.474, -0.001), (-6, 1.421, 0.004), (-5, 1.386, 0.005), (-5, 1.356, 0.000)], 0.056, lean=0.002, hook=0.004, **P),
    lock([top(-0.020, -0.041, -0.015), (-23, 1.474, -0.002), (-34, 1.423, 0.003), (-41, 1.386, 0.004), (-46, 1.346, -0.001)], 0.066, lean=0.003, hook=0.008, **P),
    lock([top(-0.034, -0.038, -0.016), (-38, 1.474, -0.004), (-50, 1.422, 0.001), (-58, 1.378, 0.001), (-62, 1.327, -0.006)], 0.062, ridge=-0.2, lean=0.003, hook=0.007, **P),
    lock([(24, 1.452, -0.014), (24, 1.414, 0.000), (26, 1.388, 0.002), (26, 1.361, -0.002)], 0.036, hook=0.004, **Q),
    lock([(-18, 1.456, -0.014), (-20, 1.424, 0.000), (-22, 1.408, 0.001), (-23, 1.391, -0.003)], 0.032, hook=-0.003, **Q),
    lock([(46, 1.440, -0.014), (47, 1.408, 0.000), (48, 1.384, 0.001), (49, 1.354, -0.003)], 0.034, hook=-0.004, **Q),
]
# a short soft lock on each temple closes the corner between fringe and side
L += [temple(1), temple(-1)]


def low(a):
    a = abs(a)
    return float(np.interp(a, [0, 40, 58, 72, 88, 100, 114, 150, 180], [1.45, 1.43, 1.395, 1.385, 1.372, 1.322, 1.250, 1.222, 1.236]))


def weights(p):
    """the braids lie on the chest and follow it below the shoulder"""
    return 0.55 * soft(1.22, 1.06, p[:, 1])


def beads(out):
    """two round beads on every braid, one in each colour, before the band that holds its end"""
    sheets = []
    on = lambda q: {"tail": 0.45, "chest": 0.55}
    for side, T in ((1, RIGHT), (-1, LEFT)):
        i = int(KNOT * (len(T.C) - 1))
        c, t, r, n, x = T.C[i], T.T[i], T.R[i], T.In[i], np.array([side, 0, 0.0])
        x = unit(x - t * (x @ t))
        for m, size, col in ((c + n * (r + 0.009) + x * 0.0105 + t * -0.002, 0.0135, 0), (c + n * (r + 0.008) - x * 0.0125 + t * 0.003, 0.0120, 1)):

            def ball(u, v, m=m, size=size):
                a, b = np.asarray(u, float) * TAU, (np.asarray(v, float) - 0.5) * math.pi
                return m + np.stack([np.cos(b) * np.sin(a), np.sin(b), -np.cos(b) * np.cos(a)], -1) * size

            def shade(q, m=m, size=size):
                d = (q.P - m) / size
                return 0.86 + 0.16 * (d[..., 1] * 0.5 + 0.5) + 0.30 * np.exp(-(((d - unit(np.array([-0.45, 0.62, -0.64]))) ** 2).sum(-1)) / 0.045)

            sheets.append(Sheet(ball, (9, 5), (5, 3), out=-1, col=col, shade=shade, bones=on, bend=lambda n_, q, m=m: unit(q.P - m), name="bead"))
        # the band lies on the braid, which is flatter than round
        def ring(u, v, T=T):
            a, w = np.broadcast_arrays(np.asarray(u, float) * 360, np.asarray(v, float))
            q = [T.at(x, KNOT + (y - 0.5) * 0.012 / T.long, 0.0005 + 0.0055 * math.sin(max(0.0, min(1.0, y)) * math.pi) ** 0.6 - 0.0045 * abs(math.cos(math.radians(x)))) for x, y in zip(a.ravel(), w.ravel())]
            return np.array(q).reshape(*a.shape, 3)

        sheets.append(Sheet(ring, (8, 2), None, shade=lambda q: 0.92 - 0.12 * np.abs(2 * q.v - 1), bones=on, name="band"))
    save(out, "pin_beads", sheets, ["own", "acc", None], rest="acc", size=128)


if __name__ == "__main__":
    build("hair6", sh, L, sys.argv[1], low=low, weights=weights)
    beads(sys.argv[1])
