# Long straight hair with a soft wave at the ends; it falls apart over the shoulders. A thin plait at one side of the face.
from waves import *
from hair6 import bead


def strands_():
    L = []
    add = smart(L, 21)
    e = lambda p, t, o=0.0: s(p, t, o, E1)
    whirl = e(178, 11, 0.000)
    side = lambda phi: 1 if phi < 180 else -1
    L.append(cap(lambda p: 50 + 76 * smooth(35, 105, turned(p)), E1, -0.028, rings=8, top=-0.012))
    # the ends: from here down every lock swings once, together with its neighbours
    W = dict(y0=-0.640, per=0.250, top=-0.300, full=-0.480)
    # ground layer
    for k, phi in enumerate(np.linspace(108, 252, 7)):
        q = side(phi)
        P = [e(phi, 60, -0.022), e(phi, 84, -0.018), cyl(phi, 0.286, -0.130), cyl(phi, 0.246, -0.260), cyl(phi, 0.230, -0.400), cyl(phi + q * 3, 0.232, -0.520), cyl(phi + q * 6, 0.246, -0.606 + 0.03 * (k % 2))]
        add(P, blade(0.088, 0.9, 0.46, 1.9, 0.9), PUFF(0.022), n=9, under_from=0.45)
        under(L[-1])
    # the long locks; in the middle of the back they part a little and go to both shoulders
    LONG = [
        (96, 0.086, -0.548, 0.306, 6),
        (118, 0.098, -0.640, 0.300, 8),
        (142, 0.084, -0.596, 0.290, 7),
        (166, 0.100, -0.690, 0.276, 6),
        (190, 0.088, -0.626, 0.272, -5),
        (214, 0.100, -0.676, 0.280, -7),
        (238, 0.084, -0.590, 0.292, -8),
        (261, 0.096, -0.630, 0.300, -7),
    ]
    for k, (phi, w, lo, far, tip) in enumerate(LONG):
        q, sw = side(phi), 2.5 * math.sin(k * 2.2 + 0.4)
        P = [whirl, e(178 + (phi - 178) * 0.72, 30, 0.006), e(phi + sw, 57, 0.008), e(phi + sw, 82, 0.010), cyl(phi, 0.322, -0.110), cyl(phi - sw, 0.288, -0.240), cyl(phi, 0.268, -0.380), cyl(phi + tip * 0.4, 0.264, (lo - 0.380) / 2), cyl(phi + tip, far, lo)]
        P = hook(crest(P, 0.026, 0.026 * q, turn=0.3 * math.sin(k * 1.7), **W), 0.070, 60, lean=62 * q, k=5)
        add(P, blade(w, 0.14, 0.44, 2.0, 0.95), PUFF(0.042), n=20, roll=q * 3, keep=(0.35, 0.9))
        if k % 2 == 0:
            f = phi + q * 11
            P = [cyl(f, 0.308, -0.130), cyl(f, 0.286, -0.270), cyl(f, 0.276, -0.420), cyl(f + tip, far + 0.010, lo + 0.040)]
            add(hook(crest(P, 0.024, 0.026 * q, turn=0.8, **W), 0.050, 70, lean=62 * q, k=5), blade(0.032, 0.3, 0.5, 1.8, 0.95), PUFF(0.020), n=13, under_from=0.35, roll=q * 6)
    # upper layer: breaks the long fall with three long points
    for phi, turn, lo, w in ((120, 5, -0.270, 0.070), (172, -5, -0.360, 0.078), (226, -6, -0.300, 0.072)):
        P = [whirl, e(178 + (phi - 178) * 0.72, 30, 0.012), e(phi, 58, 0.018), e(phi, 82, 0.022), cyl(phi + turn * 0.3, 0.334, -0.100), cyl(phi + turn, 0.306, lo * 0.62 - 0.03), cyl(phi + turn * 1.8, 0.306, lo)]
        add(hook(P, 0.080, 35, lean=60 * side(phi), k=4), blade(w, 0.14, 0.42, 1.8, 0.92), PUFF(0.034), n=14, roll=side(phi) * 3)
    # over the crown, where the front hands over to the back
    for q in (-1, 1):
        add([e(q * 4, 11, 0.004), e(q * 58, 15, 0.016), e(q * 98, 33, 0.020), e(q * 108, 55, 0.018), e(q * 111, 76, 0.012), cyl(q * 113, 0.324, -0.060)], blade(0.090, 0.45, 0.42, 2.0, 0.92), PUFF(0.030), n=12, roll=q * 4)
    # fringe: thin and thick by turns
    top = e(0, 15, 0.000)
    for a, w, r, o in [
        ([(-34, 36), (-49, 60), (-58, 80), (-58, 104)], 0.058, -6, 0),
        ([(34, 36), (49, 60), (58, 80), (58, 104)], 0.058, 6, 0),
        ([(-23, 34), (-34, 58), (-41, 78), (-42, 98)], 0.052, -5, 0.003),
        ([(23, 34), (34, 58), (41, 78), (43, 99)], 0.052, 5, 0.003),
        ([(-13, 34), (-20, 58), (-24, 77), (-26, 97)], 0.048, -4, 0.005),
        ([(13, 34), (20, 58), (24, 77), (23, 96)], 0.048, 4, 0.005),
        ([(-4, 34), (-7, 58), (-9, 77), (-7, 98)], 0.044, -3, 0.007),
        ([(4, 34), (6, 58), (8, 77), (11, 95)], 0.040, 3, 0.007),
        ([(-17, 34), (-28, 58), (-32, 76), (-34, 92)], 0.018, 0, 0.028),
        ([(9, 34), (13, 58), (15, 75), (17, 91)], 0.016, 0, 0.028),
    ]:
        P = [top, *[e(p, t, u + o * v) for (p, t), u, v in zip(a, (0.006, 0.014, 0.006, -0.032), (0, 0.75, 1.1, 1.1))]]
        add(P, blade(w, 0.15, 0.50, 1.9, 0.9), PUFF(0.030), n=14, roll=r, tip=0.8)
    # before the ears, down over the shoulders, light
    for q in (-1, 1):
        # a broad one that hides where fringe and back meet
        P = [whirl, e(q * 44, 17, 0.004), e(q * 63, 38, 0.008), e(q * 78, 62, 0.008), e(q * 83, 80, 0.006), (q * 0.336, -0.090, -0.030), (q * 0.310, -0.220, -0.016), (q * 0.282, -0.350, -0.010), (q * 0.284, -0.450, -0.004)]
        add(hook(P, 0.070, 50, lean=62 * q, k=4), blade(0.084, 0.6, 0.46, 1.9, 0.92), PUFF(0.034), n=16, roll=q * 5)
        if q < 0:
            P = [e(q * 28, 24, 0.000), e(q * 58, 50, 0.006), e(q * 74, 76, 0.008), (q * 0.334, -0.070, -0.108), (q * 0.322, -0.190, -0.134), (q * 0.288, -0.320, -0.150), (q * 0.268, -0.450, -0.160), (q * 0.282, -0.550, -0.166)]
            P = hook(crest(P, 0.022, 0.022, y0=-0.52, per=0.25, top=-0.25, full=-0.42), 0.055, 70, lean=60, k=5)
            add(P, blade(0.056, 0.25, 0.44, 1.9, 0.92), PUFF(0.034), n=18, roll=q * 7)
        else:
            # the thin plait: begins flat under the fringe, hangs before the shoulder, ends in a small brush
            P = [e(q * 30, 24, 0.002), e(q * 58, 50, 0.008), e(q * 72, 74, 0.010), (q * 0.330, -0.050, -0.120)]
            add(P, blade(0.042, 0.35, 0.60, 3.0, 0.7), PUFF(0.028), n=10, roll=q * 7)
            D, _ = path([e(q * 70, 70, 0.012), (q * 0.336, -0.040, -0.116), (q * 0.334, -0.150, -0.140), (q * 0.306, -0.290, -0.160), (q * 0.286, -0.420, -0.166)], 200)
            T = nrm(np.gradient(D, axis=0))
            for i in range(11):
                k, d = int((0.04 + 0.92 * i / 10) * 199), 1 if i % 2 else -1
                o = nrm(np.array([q * 0.75, 0.05, -0.9]))
                w = nrm(np.cross(T[k], o))
                r = 0.0195 * (0.82 if i in (0, 10) else 1)
                L.append(bead(D[k] + w * d * r * 0.5, T[k], w, r, 0.074, d, (i * 0.37) % 1, 0.6, 0.10, 0.75, k=6, small=True))
            end = D[-1]
            for a in (0.4, 2.5, 4.6):
                c = np.array([math.cos(a), 0, math.sin(a)])
                add([end + [0, 0.012, 0], end + c * 0.014 + [0, -0.026, 0], end + c * 0.017 + [0, -0.060, 0], end + c * 0.030 + [0.004, -0.098, 0]], blade(0.018, 0.5, 0.4, 1.8, 0.95), 0.012, n=6, avoid=None, under_from=0)
        P = [e(q * 66, 58, 0.008), e(q * 78, 80, 0.014), (q * 0.342, -0.080, -0.076), (q * 0.324, -0.200, -0.092), (q * 0.298, -0.330, -0.104), (q * 0.308, -0.440, -0.112)]
        add(hook(P, 0.05, 60, lean=60 * q, k=4), blade(0.026, 0.4, 0.5, 1.8, 0.92), PUFF(0.016), n=12, roll=q * 7, under_from=0.3)
    P = [whirl, whirl + [0.006, 0.026, -0.010], whirl + [0.030, 0.050, -0.022], whirl + [0.066, 0.044, -0.030]]
    add(P, blade(0.011, 0.8, 0.4, 1.6), 0.008, n=7, avoid=None, under_from=0)
    return L


if __name__ == "__main__":
    save_hair("hair2", strands_())
