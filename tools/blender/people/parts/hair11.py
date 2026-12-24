# High pony tail with a swing.
import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "common"))
from base import *
from strands import *

E11 = egg((0, 0.046, 0.022), (0.332, 0.338, 0.344))
TIE = np.array([0.0, 0.312, 0.262])  # where the tail is tied
TURN = nrm(np.array([0.10, 0.62, 0.78]))  # the way the hair leaves the tie


def strands_():
    """Combed up from all sides to a high tie; the tail springs up, swings to one side and thins out in long curved ends. A light fringe, a short and a long strand at each temple, a few fine hairs in the neck."""
    L = []
    add = adder(L, 61)
    e = lambda p, t, o=0.0: s(p, t, o, E11)
    L.append(cap(lambda p: 50 + 80 * smooth(58, 140, turned(p)), E11, -0.024, spokes=26, rings=8))
    T = TIE
    # line of the roots: over the forehead, behind the ears, round the neck
    line = [e(p, t, -0.010) for p, t in ((0, 24), (28, 34), (52, 50), (70, 68), (80, 88))]
    line += [cyl(p, r, y) for p, r, y in ((95, 0.318, -0.052), (108, 0.300, -0.104), (124, 0.236, -0.166), (146, 0.204, -0.216), (166, 0.200, -0.232), (180, 0.202, -0.236))]
    line += [cyl(360 - p, r, y) for p, r, y in ((166, 0.200, -0.232), (146, 0.204, -0.216), (124, 0.236, -0.166), (108, 0.300, -0.104), (95, 0.318, -0.052))]
    line += [e(-p, t, -0.010) for p, t in ((80, 88), (70, 68), (52, 50), (28, 34), (0, 24))]

    def way(a, t):
        u, v = nrm(a - C0), nrm(T - C0)
        g = max(math.acos(float(np.clip(u @ v, -1, 1))), 1e-3)
        ra, rt = np.linalg.norm(a - C0), np.linalg.norm(T - C0)
        out = []
        for x in t:
            d = nrm((math.sin((1 - x) * g) * u + math.sin(x * g) * v) / math.sin(g))
            r = 0.36
            for _ in range(8):
                r -= float(E11.f((C0 + r * d)[None].astype(F))[0]) - (-0.006 + 0.012 * math.sin(math.pi * x))
            w = float(smooth(0, 0.30, x))
            r = (ra + (rt - ra) * x) * (1 - w) + r * w if ra < 0.345 else r
            out.append(C0 + r * d)
        out = np.array(out)
        d = out - T
        far = np.linalg.norm(d, axis=1, keepdims=True)
        return np.where(t[:, None] > 0.70, T + d / np.maximum(far, 1e-6) * np.maximum(far, 0.024), out)

    L += fan(line, T, way, 21, [(0, 0.004), (0.25, 0.030), (0.80, 0.026), (1, 0.010)], rows=7, cols=(-1, -0.35, 0.35, 1), proxy=big, keep=0.70, s0=0.34)
    for m in L[1:]:  # the hairline lies on the skin, never in it
        m["p"] = m["p"] + grad(SKE, m["p"]) * np.clip(0.006 - SKE.f(m["p"].astype(F)), 0, None)[:, None]
    # the tail
    first = len(L)
    axis = [T - TURN * 0.010, T + [0.020, 0.080, 0.070], T + [0.092, 0.112, 0.130], T + [0.205, 0.044, 0.170], T + [0.284, -0.130, 0.165], T + [0.258, -0.340, 0.135], T + [0.250, -0.530, 0.135], T + [0.360, -0.670, 0.165]]
    bundle(
        add,
        axis,
        [(0, 0.016), (0.08, 0.042), (0.28, 0.100), (0.52, 0.094), (0.84, 0.056), (1, 0.024)],
        7,
        blade(0.084, 0.35, 0.34, 1.75, 0.86),
        [(0, 0.012), (0.3, 0.038), (0.75, 0.034), (1, 0.008)],
        phase=0.3,
        twist=85,
        ends=(1.0, 0.84, 0.95, 0.76, 1.0, 0.88, 0.80),
        flare=0.040,
        segs=14,
        keep=(0.35, 0.7),
        under_from=0.55,
        tip=1.05,
    )
    for pts, w in (
        ([(0.05, 0.09, 0.10), (0.28, 0.05, 0.16), (0.385, -0.14, 0.17), (0.345, -0.33, 0.18), (0.440, -0.44, 0.19)], 0.024),
        ([(0.03, 0.09, 0.08), (0.07, 0.06, 0.24), (0.100, -0.13, 0.285), (0.075, -0.30, 0.265), (-0.010, -0.44, 0.27)], 0.024),
        ([(0.00, 0.03, 0.03), (-0.045, 0.085, 0.07), (-0.100, 0.070, 0.13), (-0.125, 0.000, 0.17)], 0.018),
    ):  # locks that leave the tail
        add([T + np.array(p) for p in pts], blade(w, 0.4, 0.45, 1.6, 0.95), 0.013, n=11, avoid=None, under_from=0.2, tip=1.05)
    loose(L[first:-1])  # the last one is a short hair at the tie: under a hat it stays there and is not seen
    # temples
    for q in (-1, 1):
        add(
            [e(q * 30, 26, -0.008), e(q * 57, 48, 0.002), e(q * 73, 74, 0.004), (q * 0.326, -0.040, -0.112), (q * 0.316, -0.140, -0.138), (q * 0.296, -0.230, -0.154), (q * 0.318, -0.300, -0.164)],
            blade(0.056, 0.3, 0.54, 1.8, 0.9),
            PUFF(0.034),
            n=14,
            roll=q * 6,
        )
        add(
            [e(q * 64, 56, 0.006), e(q * 81, 80, 0.010), (q * 0.336, -0.080, -0.072), (q * 0.330, -0.150, -0.088), (q * 0.368, -0.206, -0.096)],
            blade(0.026, 0.5, 0.5, 1.6, 0.9),
            0.018,
            n=9,
            under_from=0,
            roll=q * 8,
        )
    for p, turn, low, w in ((168, 10, 0.090, 0.011), (187, -14, 0.115, 0.010), (147, 14, 0.080, 0.010), (214, -12, 0.085, 0.011)):  # neck
        add([cyl(p, 0.240, -0.170), cyl(p, 0.204, -0.215), cyl(p + turn * 0.4, 0.190, -0.215 - low * 0.55), cyl(p + turn * 1.6, 0.212, -0.215 - low)], blade(w, 0.7, 0.4, 1.5, 0.9), 0.007, n=6, avoid=None, under_from=0, soft=0)
    # fringe: light, from a parting at the side
    top = e(-12, 20, -0.008)
    for a, w, r, o in (
        ([(-34, 36), (-49, 60), (-57, 80), (-60, 104)], 0.056, -6, 0),
        ([(32, 34), (50, 58), (62, 79), (66, 104)], 0.058, 6, 0),
        ([(-24, 35), (-35, 59), (-42, 78), (-45, 99)], 0.058, -6, 0.003),
        ([(18, 32), (35, 56), (47, 77), (52, 99)], 0.062, 6, 0.003),
        ([(6, 32), (18, 56), (29, 76), (35, 95)], 0.062, 6, 0.005),
        ([(-7, 33), (-7, 57), (-2, 77), (8, 97)], 0.062, 5, 0.006),
        ([(-17, 34), (-24, 58), (-27, 77), (-24, 96)], 0.046, -4, 0.005),
        ([(-1, 34), (9, 58), (20, 74), (30, 88)], 0.020, 0, 0.030),
    ):
        add([top, *[e(p, t, u + o * v) for (p, t), u, v in zip(a, (0.004, 0.012, 0.006, -0.028), (0, 0.75, 1.1, 1.1))]], blade(w, 0.15, 0.52, 1.8, 0.9), PUFF(0.034), n=15, roll=r, tip=0.85, dens=1.5)
    return L


def scrunchie():
    """The tie: a soft ring of cloth with folds, with two small ends."""
    ax = TURN
    u = nrm(np.cross(ax, [1.0, 0, 0]))
    v = np.cross(ax, u)
    c = TIE + ax * 0.022
    n, m = 26, 7
    G = []
    for i in range(n):
        a = 2 * math.pi * i / n
        d = math.cos(a) * u + math.sin(a) * v
        r = 0.027 + 0.0065 * (1 if i % 2 else -1)
        G.append([c + d * (0.052 + r * math.cos(b)) + ax * (r * 1.15 * math.sin(b)) for b in np.linspace(0, 2 * math.pi, m, endpoint=False)])
    G = np.array(G)
    G = np.concatenate([G, G[:1]])
    M = grid(G, 0, close=True)
    M = outward(M, M["p"] - np.repeat([c + (g.mean(0) - c) for g in G], m, 0))
    return [M]


if __name__ == "__main__":
    save_hair("hair11", strands_(), tail=(0.0, -0.385, 0.080))
    save("pin_scrunchie", cloth(scrunchie()), "head", ff_tie=1, ff_for="hair11")
