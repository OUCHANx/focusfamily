# Smock of a painter: gathers under a yoke, a round collar, spots of paint, a pocket with a brush in it, a bow behind.
from w_tools import *


def top_smock():
    B0 = blend(grow(BODY, 0.030), egg((0, 0.440, 0.002), (0.182, 0.120, 0.160)), k=0.12)
    waves = lambda P: (0.5 + 0.5 * np.cos(np.arctan2(P[:, 0], -P[:, 2]) * 12)) * smooth(0.770, 0.560, P[:, 1])
    W0 = bumpy(B0, waves, 0.010)
    yoke = 0.768
    M = [trunk(W0, 0.412, n=36, upto=yoke, spread=(0.412, 0.500, 0.600, 0.700, yoke), pat=13, smooth_n=0.006)]
    base = M[0]
    M += [trunk(grow(B0, 0.0045), yoke - 0.010, n=24, up=3, spread=(yoke - 0.010, 0.785), pat=0)]
    M += [fold_collar(grow(B0, 0.0045), 0.05, edge=lambda u: (0.30 + (math.pi - 0.30) * u, 0.092 + 0.020 * math.exp(-((u - 0.10) / 0.12) ** 2), 0.826 + 0.022 * smooth(0, 0.7, u)), n=22, off=0.0105, zone=13, back=0.892, front=0.868, puff=0.010)]
    M += button(grow(B0, 0.0045), 0, 0.806, 0.0110, 0.0055, 14, n=7)
    # a wide pocket and the brush in it
    p = (0.060, 0.560)
    P = laid(grow(B0, 0.0085), [(p[0] + 0.012, p[1] - 0.01, -0.17), (p[0] + 0.020, p[1] + 0.050, -0.17), (p[0] + 0.026, p[1] + 0.088, -0.17)], 8)
    M += [tube(P, 0.0052, 5, 12, segs=2), tube([P[-1] - (P[-1] - P[0]) * 0.03, P[-1] + (P[-1] - P[0]) * 0.13], 0.0068, 5, 11, segs=1), tube([P[-1] + (P[-1] - P[0]) * 0.12, P[-1] + (P[-1] - P[0]) * 0.26, P[-1] + (P[-1] - P[0]) * 0.46], [(0, 0.0072), (0.45, 0.0098), (1, 0.0015)], 5, 14, segs=3)]
    M += patch(soft(rect(p[0] - 0.060, p[1] - 0.012, 0.160, 0.072), 0.016, 3), grow(B0, 0.005), 0.0120, 13, step=0.034)
    # behind: the band of the yoke ends in a bow
    c = np.array(laid(grow(B0, 0.016), [(0, yoke - 0.004, 0.15)], 8)[0])
    loop = mirror(blend(prism([(0.004, 0.006), (0.046, 0.026), (0.058, 0.004), (0.048, -0.020), (0.004, -0.006)], 0.020, 0.008), egg((0.034, 0.002, 0), (0.021, 0.016, 0.012)), k=0.012))
    tails = mirror(prism([(0.002, -0.004), (0.014, -0.006), (0.036, -0.082), (0.022, -0.078), (0.010, -0.090)], 0.009, 0.0035, turn=rot(9, 0, 0)))
    M += [put(piece(loop, 0.007, 96, 13, even=True), d=c), put(piece(tails, 0.006, 40, 13, even=True), d=c + [0, 0, 0.004]), put(piece(egg((0, 0, 0.004), (0.011, 0.012, 0.012)), 0.005, 28, 13), d=c)]
    return M


def arm_smock():
    S = blend(sleeve(0.060, 0.066, 0.056, -0.30, -0.030), ring((0, -0.236, -0.014), 0.044, 0.028), k=0.04)
    S = cut(S, above(-0.300), k=0.030)
    cuff = stick((0, -0.27, -0.024), (0, -0.36, -0.040), 0.050, 0.050)
    return [
        limb(arm(S), sleeve_axis(-0.30, -0.030), RINGS + (-0.254, -0.278, -0.293), pat=13),
        rings(cuff, sleeve_axis(-0.40, -0.046), (-0.284, -0.289, -0.310, -0.316), 14, 13, t0=0.85),
    ]


if __name__ == "__main__":
    save("top_smock", top(top_smock()), "body", ff_over=1)
    save("arm_smock", cloth(arm_smock()), "limb")
