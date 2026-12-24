# Long hair, the upper half tied behind with a ribbon.
import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "common"))
from base import *
from strands import *

E15 = egg((0, 0.048, 0.024), (0.332, 0.342, 0.346))
TIE = np.array([0.0, 0.196, 0.360])


def strands_():
    """The upper hair is combed back to a tie, a twisted lock runs to it from each temple; below, long hair falls in a soft wave to the middle of the back. Fringe with a gap, long strands before the shoulders."""
    L = []
    add = adder(L, 151)
    e = lambda p, t, o=0.0: s(p, t, o, E15)
    side = lambda phi: 1 if phi < 180 else -1
    L.append(cap(lambda p: 50 + 76 * smooth(35, 105, turned(p)), E15, -0.028, rings=8))
    # ground layer
    for k, phi in enumerate(np.linspace(106, 254, 7)):
        q = side(phi)
        add([e(phi, 62, -0.022), e(phi, 86, -0.018), cyl(phi, 0.286, -0.130), cyl(phi, 0.244, -0.260), cyl(phi, 0.226, -0.400), cyl(phi + q * 3, 0.240, -0.540 + 0.03 * (k % 2))], blade(0.086, 0.9, 0.44, 1.9, 0.9), PUFF(0.022), n=9, under_from=0.45)
        under(L[-1])
    # the long hair: comes out from under the tied part, one soft wave, tips to both sides
    for k, (phi, w, lo, far, tip) in enumerate(((100, 0.080, -0.520, 0.316, 8), (116, 0.090, -0.630, 0.306, 9), (134, 0.080, -0.570, 0.300, -5), (156, 0.092, -0.668, 0.286, 8), (180, 0.082, -0.610, 0.282, -8), (204, 0.092, -0.672, 0.286, -8), (226, 0.080, -0.580, 0.300, 6), (244, 0.090, -0.634, 0.306, -9), (260, 0.080, -0.516, 0.316, -8))):
        q, sw = side(phi), 3.0 * math.sin(k * 2.2 + 0.4)
        add(
            [
                e(phi, 50, -0.014),
                e(phi + sw, 70, 0.000),
                e(phi + sw, 88, 0.006),
                cyl(phi, 0.318, -0.120),
                cyl(phi - sw, 0.270, -0.225),
                cyl(phi - tip * 1.0, 0.304, -0.345),
                cyl(phi - tip * 0.2, 0.252, (lo - 0.360) / 2 - 0.02),
                cyl(phi + tip * 1.9, far + 0.016, lo),
            ],
            blade(w, 0.60, 0.38, 1.75, 1.0),
            PUFF(0.040),
            n=15,
            roll=q * 3,
        )
        if k % 2 == 0:
            add(
                [cyl(phi + q * 10, 0.300, -0.140), cyl(phi + q * 10, 0.284, -0.260), cyl(phi + q * 9 - tip * 0.3, 0.292, -0.380), cyl(phi + q * 9 + tip * 1.7, 0.316, lo + 0.070)],
                blade(0.028, 0.3, 0.5, 1.7, 0.92),
                PUFF(0.018),
                n=9,
                under_from=0.35,
                roll=q * 6,
            )
    # the upper half, combed to the tie
    T = TIE
    line = [e(p, t, -0.008) for p, t in ((0, 16), (26, 32), (48, 48), (68, 60), (90, 68), (114, 74), (140, 80), (164, 84), (180, 85), (196, 84), (220, 80), (246, 74), (270, 68), (292, 60), (312, 48), (334, 32), (360, 16))]

    def way(a, t):
        W = np.array(over(E15, a, T, 0.004, 0.006, len(t), bow=0.0))
        d = W - T
        far = np.linalg.norm(d, axis=1, keepdims=True)
        return np.where(t[:, None] > 0.66, T + d / np.maximum(far, 1e-6) * np.maximum(far, 0.022), W)

    L += fan(line, T, way, 17, [(0, 0.003), (0.3, 0.009), (0.75, 0.022), (1, 0.010)], rows=7, proxy=big, keep=0.62, s0=0.30, tip=0.16)
    # twisted locks from the temples: two strands round one line
    for q in (-1, 1):
        A, _ = path([e(q * 50, 54, 0.006), e(q * 63, 60, 0.008), e(q * 88, 65, 0.004), e(q * 116, 67, 0.010), e(q * 146, 66, 0.024), e(q * 166, 63, 0.028), T + [q * 0.016, 0.004, 0.004]])
        t = np.linspace(0, 1, 23)
        C = np.stack([np.interp(t, np.linspace(0, 1, len(A)), A[:, j]) for j in range(3)], 1)
        N = grad(E15, C)
        B = nrm(np.cross(nrm(np.gradient(C, axis=0)), N))
        for k in (0, 1):
            a = q * 2 * math.pi * 3.1 * t + k * math.pi
            r = 0.0200 * (0.55 * np.clip(t / 0.10, 0, 1) + 0.45 * smooth(0.2, 0.6, t))
            P = C + (np.cos(a) * r)[:, None] * B + (np.sin(a) * r * 0.75)[:, None] * N
            mid = lambda X: nrm(np.asarray(X) - C[np.argmin(((np.asarray(X)[:, None] - C[None]) ** 2).sum(2), 1)] + grad(E15, np.asarray(X)) * 0.010)
            add(P, [(0, 0.010), (0.15, 0.022), (0.5, 0.030), (0.85, 0.027), (1, 0.010)], [(0, 0.006), (0.15, 0.016), (0.5, 0.023), (0.85, 0.020), (1, 0.006)], n=22, out=mid, proxy=mid, avoid=None, under_from=0.98, soft=0, keep=(0.7, 0.7), tip=0.45, dens=1.0, cols=(-1, -0.1, 1), R=0.1)
    # what hangs from the tie: two locks over the long hair
    first = len(L)
    for dx, w, lo, turn in ((0.030, 0.052, -0.250, 9), (-0.034, 0.050, -0.330, -8), (0.004, 0.056, -0.400, 3)):
        add(
            [T + [dx * 0.2, 0.004, 0.0], T + [dx * 0.8, -0.050, 0.030], cyl(180 - dx * 260, 0.366, -0.020), cyl(180 - dx * 280, 0.344, -0.140), cyl(180 - dx * 260 + turn * 0.3, 0.322, lo * 0.72 - 0.03), cyl(180 - dx * 260 + turn * 1.3, 0.336, lo)],
            blade(w, 0.25, 0.42, 1.7, 0.95),
            PUFF(0.030),
            n=13,
            roll=4 if dx > 0 else -4,
            avoid=None,
        )
    loose(L[first:])
    # fringe: airy, one gap
    top = e(4, 16, -0.008)
    for a, w, r, o in (
        ([(-34, 36), (-49, 60), (-58, 80), (-59, 105)], 0.058, -6, 0),
        ([(34, 36), (49, 60), (58, 80), (59, 105)], 0.058, 6, 0),
        ([(-23, 34), (-35, 58), (-43, 78), (-45, 100)], 0.058, -5, 0.003),
        ([(23, 34), (36, 58), (43, 78), (44, 99)], 0.056, 5, 0.003),
        ([(-12, 34), (-19, 58), (-25, 77), (-30, 97)], 0.058, -5, 0.005),
        ([(12, 34), (22, 58), (28, 77), (28, 97)], 0.056, 5, 0.005),
        ([(0, 34), (3, 58), (10, 77), (14, 95)], 0.052, 5, 0.007),
        ([(-4, 34), (-6, 57), (-9, 74), (-15, 90)], 0.020, 0, 0.028),
    ):
        add([top, *[e(p, t, u + o * v) for (p, t), u, v in zip(a, (0.002, 0.010, 0.004, -0.030), (0, 0.75, 1.1, 1.1))]], blade(w, 0.15, 0.50, 1.8, 0.90), PUFF(0.032), n=14, roll=r, tip=0.85, dens=1.5)
    # before the ears, over the shoulders to the front
    for q in (-1, 1):
        add(
            [e(q * 30, 26, -0.006), e(q * 58, 50, 0.002), e(q * 74, 76, 0.006), (q * 0.334, -0.070, -0.108), (q * 0.316, -0.190, -0.136), (q * 0.296, -0.310, -0.150), (q * 0.262, -0.420, -0.160), (q * 0.292, -0.540, -0.172)],
            blade(0.054, 0.25, 0.44, 1.65, 0.95),
            PUFF(0.034),
            n=15,
            roll=q * 7,
        )
        add(
            [e(q * 80, 56, 0.0), e(q * 86, 80, 0.006), (q * 0.334, -0.090, -0.020), (q * 0.300, -0.220, 0.000), (q * 0.288, -0.340, 0.010), (q * 0.262, -0.440, 0.018), (q * 0.300, -0.540, 0.020)],
            blade(0.062, 0.5, 0.44, 1.7, 0.95),
            PUFF(0.032),
            n=12,
            roll=q * 6,
        )
    return L


def halfbow():
    """The ribbon at the tie: two loops that stand off to the sides so they are seen from the front corner too, two long ends with a cut."""
    import ornaments as o

    c = TIE + [0, 0.004, 0.030]
    back = np.diag([-1.0, 1.0, -1.0])  # the bow looks to the back of the head
    M = []
    for d in (1, -1):
        loop = o.bow_loop() if d > 0 else flipx(o.bow_loop())
        M.append(put(loop, T=rot(-20, d * -16, 0) @ back @ rot(0, 0, 12 * d), d=c, s=1.12))
    for a in (20, -20):
        M += [put(m, T=rot(-4, 0, 0) @ back @ rot(0, 0, a), d=c + [0, -0.004, 0.004], s=1.45) for m in o.bow_tail(0)]
    M.append(put(piece(egg((0, 0, -0.006), (0.024, 0.027, 0.030)), 0.006, 44, 2), T=rot(-20, 0, 0) @ back, d=c))
    return M


if __name__ == "__main__":
    save_hair("hair15", strands_(), tail=(0.0, -0.185, 0.022))
    save("pin_halfbow", cloth(halfbow()), "head", ff_tie=1, ff_for="hair15")
