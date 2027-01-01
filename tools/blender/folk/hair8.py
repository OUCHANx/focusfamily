"""もこもこ (hair8): a cloud of plump curls, larger than the head on all sides, with a soft uneven outline; small curls along the forehead, the temples and the nape; ears free.
   python tools/blender/folk/hair8.py <folder with the parts>
The numbers to turn: WALL and r = how large the cloud is, edge() = how far down the large curls go, SIZE and WIDE = their form, SMALL = the curls of the hairline.
Every large curl is laid where the hair is still most open, so that no gap stays; it has its own size, turn, height and shade (plump() in common/waves.py)."""
import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "common"))
from locks import *
from waves import *

# height, half width, front, back
WALL = [(1.33, 0.186, -0.150, 0.224), (1.28, 0.174, -0.126, 0.217), (1.24, 0.152, -0.096, 0.200), (1.19, 0.118, -0.070, 0.172)]
sh = Shell(WALL, r=(0.188, 0.212, 0.186))
SIZE, WIDE, MOST = 0.032, 0.072, 57
rng = np.random.default_rng(5)


def edge(a):
    """lowest height for the middle of a large curl"""
    return np.interp(np.abs(a), [0, 38, 52, 64, 96, 106, 135, 180], [1.468, 1.452, 1.418, 1.398, 1.394, 1.292, 1.272, 1.268])


def spots(n):
    """n places all over the shell -> angle, height, place"""
    P = sh.put(sh.c + ball(n) * 0.19, np.zeros(n))
    a = np.degrees(np.arctan2(P[:, 0], -(P[:, 2] - sh.c[2])))
    k = P[:, 1] > edge(a)
    return a[k], P[k, 1], P[k]


def low(a):  # the calm hair below the curls takes the place of the cap
    return 1.56


L = ground(sh, [(0, 1.430, -0.044), (28, 1.422, -0.046), (48, 1.380, -0.052), (68, 1.356, -0.058), (90, 1.354, -0.058), (104, 1.300, -0.056), (120, 1.238, -0.026), (145, 1.222, -0.022), (170, 1.218, -0.022), (-170, 1.218, -0.022), (-145, 1.222, -0.022), (-120, 1.238, -0.026), (-104, 1.300, -0.056), (-90, 1.354, -0.058), (-68, 1.356, -0.058), (-48, 1.380, -0.052), (-28, 1.422, -0.046)], out=(-0.008, -0.008, -0.010))
base = len(L)
A, Y, P = spots(2400)
open_ = np.full(len(P), 0.2)  # metres to the nearest curl


def lay(l):
    """puts a curl on the head and notes what it covers"""
    global open_
    L.append(l)
    b = l["form"](l, sh)
    for p, w, t in zip(b.P[::6], b.w[::6], b.t[::6]):
        if 0.12 < t < 0.88:
            open_ = np.minimum(open_, np.linalg.norm(P - p, axis=1) - w * 0.80)


# over the forehead they lie by hand: angle, height, degrees of the turn, which way the root runs
for a, y, turn, to in [(-36, 1.476, -215, 20), (-19, 1.490, -225, 10), (-2, 1.478, 220, -10), (15, 1.492, 225, -10), (33, 1.476, 215, -20)]:
    lay(comma(sh, a, y, 0.058, down=0.045, roll=0.102, turn=turn, to=to, out=0.002, deep=0.022, line=0.20, rows=11))
while len(L) - base < MOST:
    i = int(np.argmax(open_ + rng.uniform(0, 0.012, len(P))))
    gap = open_[i]
    if gap < 0.004:
        break
    k = np.interp(gap, [0.004, 0.035], [0.72, 1.04]) * rng.uniform(0.92, 1.10)
    l = {**plump(sh, A[i], Y[i], SIZE * k, WIDE * k, turn=rng.choice([-1, 1]) * rng.uniform(210, 290), angle=rng.uniform(0, 360), out=np.interp(gap, [0.004, 0.035], [-0.006, 0.002]) + rng.uniform(-0.005, 0.008), under=(0.028, 0.016), rows=8, dark=rng.uniform(0, 0.12)), "bare": True}
    lay(l)
many = len(L) - base
# the hairline: angle, height, size, metres above the shell (nearer to the skin at the temples and behind the ears)
for a, y, turn, to in [(-45, 1.408, -200, 0), (-32, 1.424, -215, 10), (-20, 1.436, 210, -10), (-7, 1.430, -215, 10), (6, 1.440, 215, -10), (19, 1.430, -210, 10), (32, 1.426, 215, -10), (45, 1.408, 200, 0)]:
    L.append(comma(sh, a, y, 0.040, down=0.030, roll=0.076, turn=turn, to=to, out=-0.012, high=0.010, deep=0.012, room=0.95, line=0.18, hairs=4, rows=9))
SMALL = [(50, 1.386, 1.1, -34), (-51, 1.384, 1.1, -34), (59, 1.368, 1.1, -26), (-60, 1.366, 1.0, -26), (76, 1.366, 1.0, -14), (-78, 1.368, 1.1, -14), (92, 1.362, 1.2, -18), (-93, 1.360, 1.2, -18)]
SMALL += [(101, 1.336, 1.2, -38), (-101, 1.338, 1.2, -38), (104, 1.292, 1.3, -30), (-104, 1.290, 1.3, -30), (112, 1.262, 1.2, -16), (-112, 1.260, 1.2, -16)]
SMALL += [(55, 1.408, 1.3, -10), (-57, 1.406, 1.3, -10)]
SMALL += [(125, 1.246, 1.0, -10), (143, 1.232, 1.3, -10), (162, 1.244, 1.2, -8), (180, 1.226, 1.3, -10), (-161, 1.244, 1.2, -8), (-142, 1.230, 1.3, -10), (-124, 1.248, 1.0, -10)]
SMALL += [(108, 1.270, 1.0, -30), (-107, 1.272, 0.9, -28)]
SMALL += [(113, 1.385, 1.3, -14), (50, 1.398, 1.2, -24), (-106, 1.356, 1.3, -14)]  # three that only close small gaps through which the light came
for i, (a, y, k, o) in enumerate(SMALL):
    L.append(plump(sh, a, y, 0.020 * k, 0.044 * k, turn=(1 if i % 2 else -1) * rng.uniform(170, 240), angle=90 + rng.uniform(-50, 50), out=o / 1000, under=(0.026, 0.016), deep=0.009, bulge=(0.004, 0.009, 0.007), rows=8 if abs(a) < 62 else 6, cols=4 if abs(a) < 62 else 3, hairs=1, dark=rng.uniform(0.0, 0.12)))


def weights(p):
    return np.zeros(len(p))


if __name__ == "__main__":
    print("curls", many, "+", len(SMALL), "largest gap %.1f cm" % (open_.max() * 100))
    build("hair8", sh, L, sys.argv[1], low=low, weights=weights, far=far_curls(sh, 0.007, 0.12))
    curls(sys.argv[1], "hair8")
