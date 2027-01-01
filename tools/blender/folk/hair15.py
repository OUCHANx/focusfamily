"""ハーフアップ (hair15) and its bow (pin_halfbow): the upper part is combed back into two twisted strands that climb from the temples to a high tie; a wide bow stands on it, out of it falls a short tail; below hangs loose hair, narrow at the neck, its ends turn outwards over the shoulders.
   python tools/blender/folk/hair15.py <folder with the parts>
The numbers to turn: WALL = the outline of the loose hair, HIGH = where it is tied, STRAND = the line of the twisted strands, TAIL = the short tail, wave() = the loose locks, the lists below = the locks (words of a lock: common/locks.py)."""
import json, math, os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "common"))
from braids import *
from hat import Sheet, TAU, bow, save

# height, half width, front, back: a waist at the neck, a bell on the shoulders (from outside nobody takes it for the long hair of hair2). Behind it stays outside of a hood on the back
WALL = [(1.32, 0.166, -0.150, 0.198), (1.28, 0.162, -0.146, 0.196), (1.24, 0.152, -0.137, 0.190), (1.20, 0.143, -0.127, 0.185), (1.16, 0.146, -0.117, 0.185), (1.11, 0.163, -0.122, 0.192), (1.07, 0.178, -0.148, 0.203), (1.02, 0.190, -0.164, 0.216), (0.96, 0.194, -0.170, 0.220)]
sh = Shell(WALL, c=(0, 1.36, 0.024), r=(0.166, 0.197, 0.176))
top = sh.top
sh.even = 0.0075  # the simple shape: corners all round, else a long flat side cuts into the skull
HIGH = 36  # degrees behind the top of the head
TIE = parted(sh, HIGH, 0.0)
STRAND = [(57, 1.398), (74, 1.409), (95, 1.427), (117, 1.449), (138, 1.472), (158, 1.497), (174, 1.516)]
over_ = lambda a: float(np.interp(abs(a), [q[0] for q in STRAND], [q[1] for q in STRAND]))  # height of the strand at an angle

L = []
# the upper part: every way comes from the hairline and runs into the strand, only the middle goes on to the tie
UP = [((66, 1.404), (57, 1.392)), ((84, 1.418), (52, 1.412)), ((105, 1.438), (43, 1.432)), ((128, 1.462), (31, 1.445)), ((150, 1.488), (19, 1.451)), ((169, 1.511), (7, 1.453))]
way = lambda s, e, side: [(side * a, y, o) for a, y, o in fan(sh, s, (*e, -0.014), r=0.004, n=9)]
ways = [way(s, e, 1) for s, e in UP] + [way(s, e, -1) for s, e in UP[::-1]]
L += combed(ways, closed=False, rows=10, cols=[1, 2, 2, 2, 2, 3, 2, 2, 2, 2, 1], strands=2, tip=4.0, paint=0.45, calm=0.60, bulge=[(0.001, 0.0016, 0.0), (0.001, 0.0015, 0.0), (0.001, 0.0008, 0.0), (0.001, 0.0014, 0.0), (0.001, 0.0006, 0.0), (0.001, 0.0014, 0.0)])
# the twisted strands along its lower edge: thin at the temple, thick at the tie
R = cord(sh, STRAND, 9)
L += R + [mirror(l) for l in R]


def wave(a0, a1, y0, y1, *, amp=7.0, shift=0.0, out=0.002, n=10, flick=0.022, deep=False):
    """a loose lock from under the strand down to y1: degrees at the root and at the tip · amp: how far (degrees) its wave swings, shift: metres by which it is moved · flick: how far the last 6 cm turn outwards · deep: it begins under the others"""
    way = []
    for i in range(n):
        q = i / (n - 1)
        a, y = a0 + (a1 - a0) * q, y0 + (y1 - y0) * q
        k, p = soft(1.40, 1.10, y), 2 * math.pi * (1.36 + shift - y) / 0.285
        o = float(np.interp(y - over_(a), [-0.075, -0.03, 0.02, 0.05], [0.0, -0.005, -0.016, -0.022])) + k * (out + 0.006 * math.cos(p)) + flick * soft(y1 + 0.065, y1, y) ** 1.3
        o += [-0.013, -0.006, 0.0][min(i, 2)] if deep else 0.0
        way.append((a + k * amp * math.sin(p), y, o))
    return way


# the loose hair: five large locks in a soft wave, every tip has its own length
R = dict(root=1.0, at=0.42, bulge=(0.002, 0.011, 0.012), rows=14, cols=5, strands=4, calm=0.42, paint=1.2)
L += [
    lock(wave(99, 109, 1.455, 1.050, amp=6.0, shift=0.006), 0.120, tip=2.3, lean=-0.004, ridge=0.15, hook=-0.012, **R),
    lock(wave(134, 141, 1.490, 1.000, amp=6.0), 0.140, tip=2.4, lean=-0.004, ridge=-0.15, hook=0.018, **R),
    lock(wave(177, 179, 1.526, 1.025, amp=6.5, shift=-0.010), 0.132, tip=2.1, lean=-0.002, hook=-0.020, **R),
    lock(wave(-141, -147, 1.502, 0.985, amp=6.0), 0.146, tip=2.4, lean=0.004, ridge=0.2, hook=-0.018, **R),
    lock(wave(-101, -112, 1.455, 1.035, amp=6.0), 0.126, tip=2.3, lean=0.004, ridge=-0.15, hook=0.012, **R),
]
# narrow locks out of the furrows, their ends stand off further
A = dict(root=0.10, at=0.55, bulge=(0.000, 0.007, 0.009), cols=3, rows=9, strands=2, calm=0.5, tip=2.0)
L += [
    lock(wave(117, 124, 1.30, 1.062, out=0.009, flick=0.034, deep=True, n=7), 0.044, hook=0.012, lean=-0.002, **A),
    lock(wave(-123, -129, 1.30, 1.048, out=0.009, flick=0.036, deep=True, n=7), 0.046, hook=-0.014, lean=0.002, **A),
    lock(wave(156, 161, 1.28, 1.040, out=0.007, flick=0.026, deep=True, n=7), 0.044, hook=0.012, **A),
    lock(wave(-164, -168, 1.28, 1.030, out=0.007, flick=0.026, deep=True, n=7), 0.042, hook=-0.012, **A),
]
# out of the tie: a short tail, over the loose hair down to the middle of the head
TAIL_ = Tail([(0.000, 1.504, 0.100, 0.013), (0.000, 1.520, 0.129, 0.0150), (0.001, 1.529, 0.155, 0.0200), (0.003, 1.521, 0.182, 0.0270), (0.006, 1.494, 0.205, 0.0310), (0.010, 1.455, 0.218, 0.0300), (0.015, 1.414, 0.226, 0.0220), (0.022, 1.374, 0.240, 0.0095)], tie=0.145)
B = dict(on=TAIL_, root=0.80, at=0.50, tip=2.0, bulge=(0.001, 0.005, 0.009), rows=11, cols=4, strands=3, calm=0.35, lean=(0.000, 0.002, 0.004), paint=1.2)
N = {**B, "rows": 8, "cols": 3, "strands": 2, "root": 0.12}
L += [
    lock([(180, 0.02, -0.004), (182, 0.25), (188, 0.55), (184, 0.80, 0.001), (190, 1.00, 0.004)], 0.088, hook=0.010, **B),
    lock([(104, 0.02, -0.004), (106, 0.25), (112, 0.52), (110, 0.74), (122, 0.94, 0.003)], 0.086, hook=0.012, **B),
    lock([(-104, 0.02, -0.004), (-102, 0.25), (-96, 0.52), (-98, 0.76), (-110, 0.97, 0.003)], 0.086, hook=-0.010, **B),
    lock([(0, 0.02, -0.004), (2, 0.30), (6, 0.60), (4, 0.88)], 0.084, **{**B, "dark": 0.25, "rows": 6, "strands": 2}),
    lock([(146, 0.24, -0.018), (147, 0.42, 0.002), (152, 0.62, 0.007), (147, 0.80, 0.008), (158, 0.95, 0.012)], 0.030, hook=0.010, **N),
    lock([(-140, 0.24, -0.018), (-139, 0.42, 0.002), (-134, 0.62, 0.007), (-138, 0.78, 0.008), (-150, 0.91, 0.010)], 0.028, hook=-0.010, **N),
]
# before the shoulders: two locks a side of different length on the chest, their tips turn inwards
F_ = dict(root=0.62, at=0.36, bulge=(0.002, 0.009, 0.009), rows=14, cols=4, strands=3, calm=0.5, loose="hood")
f1 = lock([(74, 1.425, -0.020), (78, 1.370, -0.006), (81, 1.310, -0.002), (78, 1.245, 0.001), (67, 1.180, 0.002), (50, 1.115, 0.002), (41, 1.065, -0.003), (31, 1.022, -0.010)], 0.066, tip=2.0, ridge=-0.15, lean=-0.004, hook=-0.012, far=6, **F_)
f2 = lock([(88, 1.360, -0.014), (90, 1.300, -0.002), (89, 1.235, 0.004), (80, 1.170, 0.008), (64, 1.110, 0.008), (54, 1.066, 0.003)], 0.050, tip=1.9, hook=-0.012, **{**F_, "root": 0.20, "at": 0.50, "rows": 10, "cols": 3, "strands": 2})
L += [f1, mirror(f1), f2, mirror(f2)]
L[-3]["way"][-3:] = [(-51, 1.105, 0.002), (-42, 1.045, -0.003), (-32, 0.995, -0.010)]
# beside the face: long locks from the temples, over the beginning of the strands, in one wave to the collar
S = dict(root=0.42, at=0.40, tip=1.9, bulge=(0.002, 0.008, 0.008), rows=13, cols=4, strands=3, paint=0.8, loose="hood")
L += [
    lock([top(0.030, -0.054, -0.014), (40, 1.466, -0.007), (52, 1.412, 0.006), (61, 1.355, 0.004), (65, 1.290, -0.006), (61, 1.225, -0.008), (55, 1.165, -0.004), (56, 1.112, 0.004)], 0.056, ridge=-0.2, lean=-0.002, hook=-0.008, **S),
    lock([top(-0.032, -0.054, -0.014), (-44, 1.466, -0.007), (-56, 1.412, 0.007), (-64, 1.352, 0.004), (-66, 1.285, -0.006), (-61, 1.215, -0.008), (-54, 1.150, -0.004), (-55, 1.090, 0.004)], 0.054, ridge=0.2, lean=0.002, hook=0.008, **S),
]
# fringe: parted over her left eye, three sweeps to her right, one to the left temple
P = dict(root=0.45, bulge=(0.002, 0.007, 0.005), rows=13, cols=5, strands=3, paint=0.8)
Q = dict(root=0.25, bulge=(0.000, 0.005, 0.004), rows=9, cols=3, strands=1, paint=0.6)
L += [
    lock([top(-0.004, -0.050, -0.014), (4, 1.484, -0.004), (24, 1.434, 0.004), (40, 1.394, 0.004), (52, 1.360, 0.000), (62, 1.318, -0.009)], 0.086, at=0.46, tip=1.5, ridge=0.2, lean=-0.004, hook=-0.012, **P),
    lock([top(-0.016, -0.052, -0.014), (-10, 1.480, -0.003), (4, 1.430, 0.005), (18, 1.394, 0.005), (28, 1.370, 0.002), (36, 1.350, -0.004)], 0.072, at=0.48, tip=1.45, ridge=0.1, lean=-0.004, hook=-0.012, **P),
    lock([(-13, 1.464, -0.012), (-8, 1.428, 0.001), (1, 1.398, 0.003), (9, 1.376, 0.001), (14, 1.358, -0.003)], 0.044, at=0.42, tip=1.4, hook=-0.010, **Q),
    lock([top(-0.030, -0.050, -0.014), (-26, 1.480, -0.004), (-39, 1.426, 0.003), (-51, 1.376, 0.003), (-61, 1.314, -0.008)], 0.086, at=0.46, tip=1.45, ridge=-0.2, lean=0.004, hook=0.011, **P),
]
# a short soft lock on each temple closes the corner between fringe and side
L += [temple(1), temple(-1)]


def low(a):
    a = abs(a)
    return float(np.interp(a, [0, 40, 60, 80, 100, 180], [1.43, 1.41, 1.36, 1.26, 1.18, 1.15]))


def hem(a):
    """lower edge of the lining: hidden by the shoulders at the side, 3 cm above the shortest tips behind"""
    return float(np.interp(abs(a), [50, 90, 115, 140, 180], [1.15, 1.14, 1.095, 1.070, 1.070]))


def weights(p):
    """the lower part lies on chest and back"""
    return 0.70 * soft(1.20, 1.02, p[:, 1])


BOW = np.array([0.0, 1.560, 0.148])  # the middle of the bow: on the root of the tail, above the crown
SIZE = 0.064


def halfbow(out):
    """a soft wide bow, 13 cm, that stands on the root of the tail and looks backwards; from the front both loops look over the crown. A band goes round the tie"""
    on = lambda q: {"tail": 1}
    b = ribbon(bow(BOW, (1, 0, 0), (0, 1, -0.22), (0, 0.22, 1), SIZE, 0, "bow", bones=on, line=1, round_=2.2))
    # from afar a loop has only a few corners and would lose half its size: there it is drawn larger round its own middle
    for k in b[:2]:
        u, v = np.meshgrid(np.linspace(0, 1, 13), np.linspace(0, 1, 13), indexing="ij")
        mid = k.f(u.ravel(), v.ravel()).mean(0)
        k.farf = lambda u, v, f=k.f, mid=mid: mid + (f(u, v) - mid) * (1.14, 1.34, 1.20) + (0, 0.004, 0)
    i = int(0.145 * (len(TAIL_.C) - 1))
    c, t, r = TAIL_.C[i], TAIL_.T[i], TAIL_.R[i]
    p = np.array([1.0, 0, 0])
    q = np.cross(t, p)
    ring = lambda u, v: c + (np.cos(u * TAU)[..., None] * p + np.sin(u * TAU)[..., None] * q) * (r + 0.001 + 0.006 * np.sin(v * math.pi) ** 0.6)[..., None] + t * ((v - 0.5) * 0.020)[..., None]
    save(out, "pin_halfbow", b + [Sheet(ring, (8, 2), None, shade=lambda q: 0.92 - 0.12 * np.abs(2 * q.v - 1), bones=on, name="band")], ["own", "acc", None], rest="acc", size=256)


if __name__ == "__main__":
    build("hair15", sh, L, sys.argv[1], low=low, weights=weights, ears=0, inside=dict(a0=63, top=1.40, hem=hem))
    f = os.path.join(sys.argv[1], "index", "hair15.json")
    x = json.load(open(f))
    # under a hat bow and tail slide down the back of the head (lower in js/people/look.js): place of the tie, how far the bow stands above it, how far back it goes at most
    x["tail"] = [0, round(float(TAIL_.tie[1]), 4), round(float(TAIL_.tie[2]), 4), 0.075, 0.080]
    json.dump(x, open(f, "w"))
    halfbow(sys.argv[1])
