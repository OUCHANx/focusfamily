# Parted in the middle: short behind, the front falls to both sides like two commas.
from waves import *


def strands_():
    L = []
    add = smart(L, 33)
    e = lambda p, t, o=0.0: s(p, t, o, E1)
    whirl = e(172, 12, 0.000)
    side = lambda phi: 1 if phi < 180 else -1
    L.append(cap(lambda p: 28 + 98 * smooth(26, 125, turned(p)), E1, -0.030, rings=9, top=-0.014))
    for k, phi in enumerate((114, 136, 158, 180, 202, 224, 246)):  # neck, close and short
        q = side(phi)
        P = [e(phi, 64, -0.010), e(phi, 90, -0.012), cyl(phi, 0.268, -0.130), cyl(phi, 0.212, -0.205), cyl(phi + q * 3, 0.198, -0.244), cyl(phi + q * 8, 0.220, -0.290 + 0.030 * (k % 2))]
        add(P, blade(0.066, 0.8, 0.42, 1.9, 0.85), PUFF(0.026), n=10, under_from=0.3)
    # behind: full layers with a soft swing, ends turn in and out by turns
    for k, (phi, w) in enumerate(((92, 0.088), (117, 0.096), (143, 0.084), (168, 0.098), (194, 0.084), (219, 0.098), (244, 0.084), (268, 0.088))):
        q = side(phi)
        d = 1 if k % 2 else -1
        lo = (-0.086, -0.160, -0.112, -0.178)[k % 4]
        P = [whirl, e(172 + (phi - 172) * 0.7, 30, 0.012), e(phi, 57, 0.014), e(phi, 80, 0.016), cyl(phi + d * 3, 0.332, lo * 0.5), cyl(phi + d * 6, 0.340, lo)]
        add(hook(sway(P, 0.018 * d, 1.1, 0, start=0.35, lift=0.5), 0.050, 55, lean=60 * d, k=5), blade(w, 0.16, 0.46, 1.9, 0.9), PUFF(0.046), n=16, roll=q * 3, keep=(0.35, 0.9))
        if k % 3 == 1:
            P = [e(phi + 12, 64, 0.006), e(phi + 12, 84, 0.018), cyl(phi + 13, 0.334, lo * 0.6 - 0.03), cyl(phi + 14, 0.348, lo - 0.060)]
            add(hook(P, 0.034, 70, lean=60 * d, k=5), blade(0.028, 0.4, 0.5, 1.7, 0.95), 0.015, n=10, under_from=0.2)
    # upper layer: lies over the back in three broad steps
    for phi, b, up, w, d in ((104, 66, 0.030, 0.070, 1), (148, 72, 0.034, 0.078, -1), (194, 70, 0.036, 0.078, 1), (238, 70, 0.032, 0.076, -1)):
        P = [whirl, e(172 + (phi - 172) * 0.72, 28, 0.020), e(phi, 50, 0.028), e(phi + d * 6, b, up)]
        add(hook(P, 0.060, 60, lean=66 * d, k=5), blade(w, 0.3, 0.5, 1.9, 0.92), PUFF(0.034), n=13, under_from=0.35, keep=(0.35, 0.9))
    # the two halves of the front. They stand up at the parting, swing over the brow and close again under the eye, like two commas
    for q in (-1, 1):
        g = lambda p, t, o: e(2 + q * p, t, o)
        add([g(4, 11, 0.004), g(58, 15, 0.018), g(98, 34, 0.022), g(108, 56, 0.020), g(110, 76, 0.016), cyl(2 + q * 112, 0.330, -0.060)], blade(0.090, 0.45, 0.42, 2.0, 0.92), PUFF(0.030), n=13, roll=q * 4)
        for (root, a, w, r, tr) in (
            (14, [(34, 26, 0.018), (64, 44, 0.018), (78, 68, 0.016), (82, 92, 0.014)], 0.090, 5, 45),
            (19, [(24, 34, 0.024), (47, 53, 0.026), (61, 75, 0.022), (67, 99, 0.010)], 0.080, 6, 60),
            (24, [(17, 40, 0.030), (34, 58, 0.034), (47, 78, 0.028), (53, 98, 0.008)], 0.074, 6, 70),
            (28, [(9, 42, 0.030), (21, 60, 0.038), (32, 79, 0.030), (39, 97, 0.002)] if q > 0 else [(10, 42, 0.030), (24, 60, 0.038), (37, 79, 0.030), (43, 95, 0.004)], 0.066, 6, 70),
        ):
            P = [g(0, root, 0.004), *[g(*x) for x in a]]
            add(hook(P, 0.050, tr, lean=q * 78, tight=0.6, k=6), blade(w, 0.42, 0.44, 1.9, 0.92), PUFF(0.040), n=18, roll=q * r, keep=(0.35, 0.85))
        # a thin one that has fallen out of the swing
        a = [(5, 46, 0.036), (12, 62, 0.042), (19, 77, 0.030), (22, 90, 0.004)] if q > 0 else [(5, 46, 0.034), (12, 61, 0.038), (18, 74, 0.026), (19, 84, 0.004)]
        add(hook([g(2, 31, 0.008), *[g(*x) for x in a]], 0.040, 60, lean=q * 80, k=5), blade(0.022, 0.5, 0.45, 1.8, 0.95), 0.014, n=14, under_from=0.2)
        P = [e(q * 80, 58, 0.004), e(q * 85, 82, 0.004), (q * 0.324, -0.075, -0.058), (q * 0.306, -0.140, -0.084)]
        add(P, blade(0.044, 0.3, 0.5, 1.9, 0.95), PUFF(0.026), n=9, roll=q * 6)
    return L


if __name__ == "__main__":
    save_hair("hair13", strands_())
