# Big loose curls to the shoulder, airy, widest at the ends.
from waves import *


def strands_():
    L = []
    add = smart(L, 57)
    e = lambda p, t, o=0.0: s(p, t, o, E0)
    side = lambda phi: 1 if phi < 180 else -1
    whirl = e(168, 11, -0.008)
    L.append(cap(lambda p: 50 + 74 * smooth(32, 100, turned(p)), E0, -0.032, rings=8, top=-0.030))
    W = dict(per=0.235, top=0.14, full=-0.04)
    # ground: dark, close to the neck
    for k, phi in enumerate(np.linspace(100, 260, 6)):
        q = side(phi)
        P = [e(phi, 60, -0.026), e(phi, 84, -0.024), cyl(phi, 0.276, -0.120), cyl(phi, 0.244, -0.230), cyl(phi, 0.246, -0.320), cyl(phi + 5 * q, 0.262, -0.392 + 0.03 * (k % 2))]
        add(P, blade(0.090, 0.9, 0.5, 2.0, 0.9), PUFF(0.024), n=8, under_from=0.45)
        under(L[-1])
    # long locks: two soft bellies, the end rolls up; neighbours lie half a belly higher or lower
    LONG = [
        (82, 0.094, -0.372, 0.338),
        (108, 0.104, -0.420, 0.336),
        (136, 0.096, -0.376, 0.326),
        (165, 0.108, -0.436, 0.318),
        (195, 0.098, -0.384, 0.318),
        (224, 0.108, -0.428, 0.328),
        (252, 0.096, -0.372, 0.336),
        (278, 0.100, -0.410, 0.338),
    ]
    for k, (phi, w, lo, far) in enumerate(LONG):
        q = side(phi)
        near = 168 + (phi - 168) * 0.68
        P = [whirl, e(near, 28, -0.002), e(168 + (phi - 168) * 0.94, 55, 0.002), e(phi, 80, 0.004), cyl(phi, 0.334, -0.090), cyl(phi, 0.324, -0.190), cyl(phi, far - 0.010, -0.290), cyl(phi, far, lo)]
        d = 1 if k % 2 else -1
        P = crest(P, 0.034, 0.040 * d, y0=-0.110 - 0.050 * (k % 2), **W)
        add(hook(P, 0.064, 210, lean=48 * d, tight=0.6, k=9), blade(w, 0.24, 0.55, 2.8, 0.95), PUFF(0.050), n=24, roll=q * 3, keep=(0.35, 0.9))
        if k % 2:  # a thinner curl between them
            f = phi + 14
            P = [cyl(f, 0.330, -0.040), cyl(f, 0.336, -0.130), cyl(f, 0.334, -0.230), cyl(f, far + 0.012, lo + 0.070)]
            add(hook(crest(P, 0.024, -0.030 * d, y0=-0.09, per=0.2, top=0.0, full=-0.1), 0.042, 260, lean=-50 * d, tight=0.6, k=9), blade(0.034, 0.3, 0.5, 2.2, 0.95), PUFF(0.024), n=17, under_from=0.2)
    # over the ears and behind the whirl: no ground to be seen
    for q in (-1, 1):
        P = [whirl, e(q * 46, 17, 0.004), e(q * 62, 40, 0.008), e(q * 70, 68, 0.002), cyl(q * 78, 0.322, -0.070), cyl(q * 80, 0.310, -0.180), cyl(q * 82, 0.300, -0.270)]
        add(crest(P, 0.020, 0.0, y0=-0.110, **W), blade(0.120, 0.55, 0.42, 2.0, 0.95), PUFF(0.034), n=14, roll=q * 3)
    # upper curls
    for k, (phi, w, lo) in enumerate(((98, 0.074, -0.150), (139, 0.080, -0.196), (181, 0.084, -0.170), (223, 0.080, -0.200), (264, 0.076, -0.156))):
        d = -1 if k % 2 else 1
        P = [whirl, e(168 + (phi - 168) * 0.68, 30, 0.006), e(phi, 57, 0.014), e(phi, 80, 0.020), cyl(phi, 0.348, -0.080), cyl(phi, 0.352, lo)]
        P = crest(P, 0.024, 0.034 * d, y0=-0.060, **W)
        add(hook(P, 0.056, 220, lean=50 * d, tight=0.6, k=9), blade(w, 0.10, 0.54, 2.6, 0.95), PUFF(0.040), n=20, roll=side(phi) * 3, keep=(0.35, 0.9))
    # before the ears
    for q in (-1, 1):
        P = [whirl, e(q * 40, 34, -0.002), e(q * 58, 57, 0.004), e(q * 73, 80, 0.012), (q * 0.342, -0.080, -0.108), (q * 0.334, -0.180, -0.130), (q * 0.316, -0.280, -0.150), (q * 0.310, -0.345, -0.160)]
        P = crest(P, 0.024, 0.026 * q, y0=-0.130, **W)
        add(hook(P, 0.052, 230, lean=-40 * q, tight=0.6, k=9), blade(0.070, 0.16, 0.52, 2.4, 0.95), PUFF(0.040), n=23, roll=q * 6, keep=(0.35, 0.9))
    # over the crown, where the front hands over to the back
    for q in (-1, 1):
        add([e(q * 4, 11, 0.004), e(q * 58, 15, 0.016), e(q * 98, 33, 0.020), e(q * 108, 55, 0.018), e(q * 111, 76, 0.012), cyl(q * 113, 0.326, -0.050)], blade(0.090, 0.45, 0.42, 2.0, 0.92), PUFF(0.030), n=12, roll=q * 4)
    # fringe: light, with gaps, every end turns out
    for a, w, r, o, tr in [
        ([(-30, 34), (-46, 59), (-57, 80), (-62, 101)], 0.070, -6, 0, -1),
        ([(18, 34), (43, 59), (57, 80), (62, 101)], 0.076, 6, 0, 1),
        ([(-24, 32), (-32, 57), (-40, 78), (-44, 97)], 0.068, -5, 0.005, -1),
        ([(8, 32), (27, 57), (40, 78), (45, 97)], 0.072, 5, 0.005, 1),
        ([(-19, 31), (-18, 56), (-21, 76), (-24, 94)], 0.066, -4, 0.008, -1),
        ([(-6, 31), (9, 56), (18, 76), (23, 93)], 0.066, 4, 0.008, 1),
        ([(-13, 31), (-6, 56), (-1, 75), (-5, 89)], 0.036, 0, 0.018, -1),
    ]:
        P = [whirl, *[e(p, t, u + o * v) for (p, t), u, v in zip(a, (0.014, 0.026, 0.018, -0.004), (0, 0.75, 1.1, 1.1))]]
        add(hook(P, 0.044, 75, lean=100 * tr), blade(w, 0.12, 0.56, 2.4, 0.92), PUFF(0.040), n=18, roll=r, tip=0.8)
    # the whirl: one curl that will not lie down
    up = lambda P: np.tile([-0.55, 0.8, 0.2], (len(P), 1))
    add(hook([whirl, whirl + [0.004, 0.022, -0.008], whirl + [0.020, 0.044, -0.018]], 0.030, 250, tight=0.5, k=8, out=up), blade(0.013, 0.8, 0.4, 1.8), 0.010, n=12, avoid=None, under_from=0, soft=0)
    return L


if __name__ == "__main__":
    save_hair("hair5", strands_())
