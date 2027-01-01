"""ふたつ結び (hair10) and its bows (pin_bows): parted down the back of the head, combed to two ties behind and a little above the ears; two full tails in a soft S fall beside and before the shoulders.
   python tools/blender/folk/hair10.py <folder with the parts>
The numbers to turn: WALL = how full the hair lies on the head, TIE = where it is bound, LINE = the way and the thickness of the tails, the lists below = the locks (words of a lock: common/locks.py)."""
import math, os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "common"))
from braids import *
from hat import Sheet, TAU, bow, save

# height, half width, front, back
WALL = [(1.33, 0.146, -0.138, 0.182), (1.30, 0.131, -0.134, 0.163), (1.27, 0.110, -0.128, 0.135), (1.24, 0.084, -0.120, 0.110), (1.21, 0.061, -0.110, 0.094), (1.18, 0.054, -0.100, 0.087), (1.12, 0.052, -0.090, 0.080)]
sh = Shell(WALL, c=(0, 1.36, 0.024), r=(0.153, 0.193, 0.173))
top = sh.top
TIE = (114, 1.388)
# x, y, z, radius: out of the hair, a small arc, down behind the ear, in an S over the shoulder to the front; the end swings out (a bend must be wider than the tail is thick, else its locks fold)
LINE = [(0.101, 1.377, 0.074, 0.016), (0.120, 1.384, 0.084, 0.018), (0.146, 1.392, 0.097, 0.0170), (0.172, 1.393, 0.107, 0.021), (0.197, 1.379, 0.113, 0.028), (0.215, 1.347, 0.115, 0.036), (0.221, 1.298, 0.110, 0.0425), (0.212, 1.240, 0.089, 0.045), (0.195, 1.182, 0.045, 0.044), (0.186, 1.128, -0.010, 0.041), (0.194, 1.078, -0.047, 0.035), (0.214, 1.030, -0.062, 0.024)]
BIND = 0.110  # share of the tail where it is bound
RIGHT, LEFT = pair(LINE, BIND)


def tie(turn, r=0.013, out=-0.004):
    """a place round the tie of the right side: turn 0 = above it, 90 = towards the face, 180 = below, -90 = towards the back"""
    t = math.radians(turn)
    return (TIE[0] - math.degrees(math.sin(t) * r / 0.16), TIE[1] + math.cos(t) * r, out)


L = []
# combed to the tie from everywhere, broad and narrow ways in turn: along the hairline over the ear, up to the fringe, the parting from the forehead down to the neck, the nape in three soft points, behind the ear
edge = [fan(sh, TIE, e, r=0.013, n=9) for e in ((82, 1.352, -0.006), (59, 1.376, -0.010), (41, 1.430, -0.013))]
nape = [fan(sh, TIE, e, r=0.013, n=9, sag=g) for e, g in (((191, 1.194, -0.010), 0.010), ((150, 1.196, -0.004), 0.004), ((124, 1.212, -0.005), 0.0), ((101, 1.262, -0.007), 0.0))]
# degrees along the parting and how far a way hangs through (none runs level); the ridges of one half meet the valleys of the other
half = lambda P: edge + [furrow(sh, TIE, e, n=9, r=0.013, sag=g) for e, g in P] + nape
right = half([(-24, 0.0), (17, 0.0), (29, 0.0), (60, 0.004), (72, 0.010), (102, 0.020), (114, 0.018)])
left = half([(-22, 0.0), (6, 0.0), (36, 0.0), (48, 0.002), (79, 0.012), (91, 0.018), (118, 0.018)])
#      over the ear, temple, fringe | seven at the parting | nape, behind the ear, the ear
K1 = [2, 2, 2, 4, 1, 4, 1, 4, 1, 4, 2, 2, 1, 1]
K2 = [2, 2, 2, 2, 4, 1, 4, 1, 4, 4, 2, 2, 1, 1]
big, small = (0.0, 0.0038, 0.0), (0.0, 0.0016, 0.0)
C = dict(rows=11, tip=4.0, paint=0.45, calm=0.60)
words = lambda K: dict(cols=K, strands=[2 if k > 1 else 1 for k in K], bulge=[big if k > 2 else small for k in K])
W1, W2 = words(K1), words(K2)
L += combed(right, **C, **W1) + combed(flip(left), **C, **{k: other(v) for k, v in W2.items()})
# one lock a side is tucked over the ear, one hangs behind it: the ear is free and its edge clean; a few wisps at the nape
T = dict(root=0.45, at=0.40, tip=1.7, bulge=(0.001, 0.006, 0.006), rows=11, cols=4, strands=3)
s0 = lock([(44, 1.440, -0.012), (55, 1.408, 0.000), (69, 1.374, 0.005), (84, 1.356, 0.007), (98, 1.360, 0.006), (108, 1.376, 0.002), (113, 1.388, -0.004)], 0.046, ridge=0.2, lean=-0.002, **T)
s2 = lock([(107, 1.374, -0.006), (104, 1.346, -0.001), (103, 1.312, -0.002), (103, 1.276, -0.002), (106, 1.246, -0.001), (112, 1.222, 0.001)], 0.036, ridge=-0.2, hook=-0.003, **{**T, "rows": 9, "cols": 3, "strands": 2})
L += [s0, mirror(s0), s2, mirror(s2)]
W = dict(root=0.5, at=0.35, tip=1.6, bulge=(0.000, 0.002, 0.003), rows=6, cols=2, strands=1)
L += [
    lock([(137, 1.240, -0.004), (139, 1.212, 0.003), (138, 1.186, 0.005)], 0.013, hook=-0.003, **W),
    lock([(-134, 1.240, -0.004), (-136, 1.210, 0.003), (-134, 1.180, 0.005)], 0.013, hook=0.003, **W),
    lock([(-160, 1.236, -0.004), (-161, 1.214, 0.003), (-164, 1.194, 0.004)], 0.013, hook=-0.003, **W),
]

# the tails (round them: 0 = towards the neck, 90 = in front, 180 = outside): three large locks run together to one soft point, two to a second one, a narrow one ends higher; all tips turn outwards
B = dict(root=0.80, at=0.46, tip=2.3, bulge=(0.001, 0.006, 0.010), rows=15, cols=4, strands=4, calm=0.35, lean=(0.000, 0.003, 0.006), paint=1.2)
N = {**B, "rows": 10, "cols": 3, "strands": 2, "root": 0.12}


def tail(on, k):
    """k: 0 or 1, the two tails are not quite the same"""
    return [
        lock([(180, 0.03, -0.004), (182, 0.20), (187, 0.45), (184, 0.76, 0.002), (182, 0.985 - 0.02 * k, 0.004)], 0.088, hook=0.012, turn=15, on=on, **B),
        lock([(112, 0.03, -0.004), (114, 0.20), (120, 0.45), (128, 0.76, 0.002), (150, 0.965 + 0.02 * k, 0.002)], 0.086, hook=0.026, on=on, **B),
        lock([(-112, 0.03, -0.004), (-110, 0.20), (-106, 0.45), (-122, 0.76), (-148, 0.975 - 0.015 * k, 0.002)], 0.086, hook=-0.026, on=on, **B),
        lock([(44, 0.03, -0.004), (46, 0.20), (52, 0.44), (48, 0.68), (30, 0.895 - 0.02 * k)], 0.082, hook=0.022, on=on, **B),
        lock([(-42, 0.03, -0.004), (-40, 0.20), (-34, 0.44), (-26, 0.68), (-8, 0.88 + 0.02 * k)], 0.082, hook=0.010, on=on, **B),
        lock([(148, 0.20, -0.020), (150, 0.36, 0.003), (154, 0.54, 0.008), (150, 0.68, 0.010), (158, 0.80 + 0.03 * k, 0.012)], 0.040, hook=0.014, turn=20, on=on, **N),
    ]


L += tail(RIGHT, 0) + [mirror(l, on=LEFT) for l in tail(RIGHT, 1)]
# before the ear: a short lock to the jaw, the tip turns out
S = dict(root=0.40, at=0.38, tip=1.8, bulge=(0.002, 0.007, 0.008), rows=12, cols=4, strands=3, calm=0.5)
s1 = lock([top(0.050, -0.050, -0.012), (50, 1.450, -0.004), (60, 1.396, 0.003), free(0.135, 1.342, -0.052), free(0.131, 1.292, -0.062), free(0.120, 1.246, -0.066), free(0.123, 1.208, -0.058)], 0.050, ridge=-0.2, lean=-0.002, hook=0.006, **S)
L += [s1, mirror(s1)]
L[-1]["way"][-1] = free(-0.121, 1.200, -0.060)
# fringe: soft and round, five groups, the opening over her left eye
P = dict(root=0.45, bulge=(0.002, 0.007, 0.009), rows=12, cols=4, strands=3, paint=0.8)
Q = dict(root=0.25, bulge=(0.000, 0.005, 0.006), rows=8, cols=3, strands=1, paint=0.6)
L += [
    lock([top(0.026, -0.040, -0.016), (27, 1.478, -0.004), (43, 1.420, 0.002), (54, 1.372, 0.001), (62, 1.318, -0.008)], 0.082, at=0.46, tip=1.45, ridge=0.2, lean=-0.004, hook=-0.010, **P),
    lock([top(0.010, -0.044, -0.015), (12, 1.476, -0.002), (23, 1.420, 0.004), (29, 1.384, 0.004), (31, 1.352, -0.002)], 0.076, at=0.48, tip=1.40, ridge=0.1, lean=-0.004, hook=-0.010, **P),
    lock([top(-0.004, -0.046, -0.015), (-3, 1.474, -0.001), (0, 1.418, 0.005), (3, 1.380, 0.005), (0, 1.340, -0.001)], 0.074, at=0.48, tip=1.40, lean=0.001, hook=-0.012, **P),
    lock([top(-0.026, -0.040, -0.016), (-28, 1.478, -0.004), (-44, 1.420, 0.002), (-55, 1.370, 0.001), (-63, 1.312, -0.008)], 0.090, at=0.46, tip=1.45, ridge=-0.2, lean=0.004, hook=0.011, **P),
    lock([(-12, 1.460, -0.014), (-19, 1.418, 0.000), (-25, 1.390, 0.001), (-30, 1.356, -0.003)], 0.046, at=0.42, tip=1.4, hook=0.009, **Q),
]
# a short soft lock on each temple closes the corner between fringe and side
L += [temple(1), temple(-1)]


def low(a):
    a = abs(a)
    return float(np.interp(a, [0, 40, 58, 72, 88, 100, 114, 150, 180], [1.45, 1.43, 1.395, 1.385, 1.372, 1.322, 1.264, 1.230, 1.240]))


def weights(p):
    """the lower half of the tails follows the chest a little"""
    return 0.55 * soft(1.26, 1.04, p[:, 1])


def bows(out):
    """a soft bow on the front outer side of each tie: it stands level and looks to the front and outwards, its ends fall over the tail; a band goes round the tie"""
    sheets, on = [], lambda q: {"tail": 1}
    for side in (1, -1):
        i = int(BIND * (len(RIGHT.C) - 1))
        c, t, r = RIGHT.C[i] * [side, 1, 1], RIGHT.T[i] * [side, 1, 1], RIGHT.R[i]
        n = unit(np.array([side * 0.70, 0.20, -0.70]))
        x = np.array([side * 0.70, 0.10, 0.70])
        x = unit(x - n * (x @ n)) * side
        y = np.cross(n, x)
        sheets += ribbon(bow(c + n * (r + 0.012), x, y if y[1] > 0 else -y, n, 0.047, 0, "bow", bones=on, line=1, round_=2.2))
        p = unit(np.cross(t, [0, 1, 0]))
        q = np.cross(p, t)
        ring = lambda u, v, c=c, t=t, p=p, q=q, r=r: c + (np.cos(u * TAU)[..., None] * p + np.sin(u * TAU)[..., None] * q) * (r + 0.003 + 0.006 * np.sin(v * math.pi) ** 0.6)[..., None] + t * ((v - 0.5) * 0.020)[..., None]
        sheets.append(Sheet(ring, (8, 2), None, shade=lambda q: 0.92 - 0.12 * np.abs(2 * q.v - 1), bones=on, name="band"))
    save(out, "pin_bows", sheets, ["own", "acc", None], rest="acc", size=256)


if __name__ == "__main__":
    build("hair10", sh, L, sys.argv[1], low=low, weights=weights)
    bows(sys.argv[1])
