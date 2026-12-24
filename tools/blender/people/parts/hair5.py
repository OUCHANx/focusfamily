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
    # long locks: all swing together like one wave, each ends in a loop that turns to its own side
    LONG = [
        (84, 0.086, -0.300, 0.334, 1),
        (106, 0.090, -0.352, 0.334, 1),
        (131, 0.092, -0.318, 0.326, -1),
        (157, 0.094, -0.384, 0.318, 1),
        (183, 0.092, -0.330, 0.316, -1),
        (208, 0.094, -0.380, 0.320, 1),
        (234, 0.092, -0.322, 0.328, -1),
        (258, 0.090, -0.356, 0.334, -1),
        (280, 0.086, -0.300, 0.334, -1),
    ]
    for k, (phi, w, lo, far, d) in enumerate(LONG):
        q = side(phi)
        near = 168 + (phi - 168) * 0.68
        P = [whirl, e(near, 28, -0.002), e(168 + (phi - 168) * 0.94, 55, 0.002), e(phi, 80, 0.004), cyl(phi, 0.330, -0.090), cyl(phi, 0.318, -0.190), cyl(phi, far, lo)]
        P = sway(P, 0.032, waves=1.5, phase=0.5, start=0.42, lift=0.75, k=24)
        add(hook(P, 0.068, 260, lean=78 * d, tight=0.42, k=10), blade(w, 0.24, 0.50, 1.55, 0.85), PUFF(0.052), n=25, roll=q * 3, keep=(0.35, 0.85), R=0.24)
    # over the ears and behind the whirl: no ground to be seen
    for q in (-1, 1):
        P = [whirl, e(q * 46, 17, 0.004), e(q * 62, 40, 0.008), e(q * 70, 68, 0.002), cyl(q * 78, 0.322, -0.070), cyl(q * 80, 0.310, -0.180), cyl(q * 82, 0.300, -0.270)]
        add(crest(P, 0.020, 0.0, y0=-0.110, **W), blade(0.120, 0.55, 0.42, 2.0, 0.95), PUFF(0.034), n=14, roll=q * 3)
    # upper curls
    for k, (phi, w, lo, d) in enumerate(((97, 0.066, -0.120, 1), (124, 0.070, -0.176, 1), (154, 0.072, -0.130, -1), (184, 0.074, -0.186, 1), (213, 0.072, -0.136, 1), (240, 0.070, -0.180, -1), (266, 0.066, -0.122, -1))):
        P = [whirl, e(168 + (phi - 168) * 0.68, 30, 0.006), e(phi, 57, 0.014), e(phi, 80, 0.022), cyl(phi, 0.352, lo)]
        P = sway(P, 0.026, waves=1.0, phase=0.5, start=0.42, lift=0.9, k=18)
        add(hook(P, 0.060, 260, lean=72 * d, tight=0.42, k=9), blade(w, 0.10, 0.52, 1.55, 0.88), PUFF(0.042), n=19, roll=side(phi) * 3, keep=(0.35, 0.85), R=0.22)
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
