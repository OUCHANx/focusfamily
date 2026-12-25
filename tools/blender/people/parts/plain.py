# For people who do not want pictures: a plain hoodie with good seams (sleeves: hoodie) and a plain T-shirt with short sleeves.
from w_tools import *


def top_plain():
    B0 = blend(grow(BODY, 0.037), egg((0, 0.532, 0.002), (0.164, 0.090, 0.143)), k=0.08)
    M = [trunk(B0, 0.480, side=6, up=3, n=24), trunk(RIB, 0.440, side=1, n=24, upto=0.492, pat=1)]
    base = M[0]
    H, hood = hood_down(B0, 2, 0, 215)
    M += H + cords(B0, hood, zone=3, tip=11, end=0.720)
    P = soft([(-0.094, 0.496), (0.094, 0.496), (0.094, 0.530), (0.058, 0.606), (-0.058, 0.606), (-0.094, 0.530)], 0.008, 2)
    M += patch(P, B0, 0.0070, 0, on=base, step=0.032)
    for q in (-1, 1):  # the double line at the slanted openings
        M += [seam([(q * 0.084, 0.527), (q * 0.0535, 0.592)], B0, 0.0042, 0.0092, 2, on=base, step=0.02)]
    M += [seam([(-0.116, 0.762), (0, 0.742), (0.116, 0.762)], B0, 0.0048, 0.0030, 2, side=1, on=base, step=0.030)]
    M += patch(soft(rect(0.088, 0.512, 0.020, 0.026), 0.003, 2), B0, 0.0045, 3, side=1, on=base, step=0.03)
    return M


def top_tee():
    B0 = blend(grow(BODY, 0.027), egg((0, 0.500, 0.002), (0.156, 0.100, 0.138)), k=0.09)
    M = [trunk(B0, 0.434, side=8, up=4, n=26, neck=0.070, tuck=0.95, roof=0.880)]
    base = M[0]
    a = np.linspace(0, TAU, 19)
    M += [tube([(math.sin(q) * 0.0690, 0.869 - 0.012 * math.cos(q), 0.012 - math.cos(q) * 0.0690) for q in a], 0.0095, 6, 0, 1, segs=18, up=(0, 1, 0), ends=False)]
    # one chest pocket, a line above the hem all round, a seam behind
    p = (-0.070, 0.672)
    M += patch(soft([(p[0] - 0.028, p[1] + 0.028), (p[0] + 0.028, p[1] + 0.028), (p[0] + 0.028, p[1] - 0.020), (p[0], p[1] - 0.034), (p[0] - 0.028, p[1] - 0.020)], 0.004, 2), B0, 0.0075, 0, on=base, step=0.03)
    M += [seam([(p[0] - 0.028, p[1] + 0.020), (p[0] + 0.028, p[1] + 0.020)], B0, 0.0036, 0.0098, 2, on=base, step=0.02)]
    a = np.linspace(0, TAU, 27)
    g = shoot(grow(B0, 0.0010), np.tile([0, 0.449, 0], (27, 1)), level(a))
    M += [tube(g, 0.0019, 3, 2, segs=26, ends=False, up=(0, 1, 0))]
    M += [seam([(-0.112, 0.800), (0, 0.782), (0.112, 0.800)], B0, 0.0046, 0.0030, 2, side=1, on=base, step=0.030)]
    M += patch(soft(rect(0.075, 0.468, 0.018, 0.024), 0.003, 2), B0, 0.0045, 3, side=1, on=base, step=0.03)
    return M


def arm_tee():
    """Bare arm (colour 0 = skin) in a wide short sleeve (first accent = the cloth): ff_bare."""
    skin_ = blend(stick((0, 0, 0), (0, ELBOW, 0.006), 0.041, 0.037), stick((0, ELBOW, 0.006), (0, -0.322, -0.036), 0.037, 0.027), k=0.02)
    S = blend(stick((0, 0, 0), (0.004, -0.20, 0.002), 0.057, 0.066), k=0.01)
    A = sleeve_axis(-0.322, -0.036)
    B = [(0, 0, 0), (0, -0.20, 0.004)]
    s = limb(cut(arm(S), above(-0.128), k=0.006), B, (-0.010, -0.045, -0.080, -0.108, -0.123), n=14, zone=13, end=0.70)
    return [limb(skin_, A, (-0.105, -0.130, -0.150, -0.168, -0.186, -0.210, -0.245, -0.285, -0.318), n=12, cap=(), end=0.60), s, rings(grow(S, 0.0022), B, (-0.106, -0.1095), 14, 13, t0=0.965, t1=0.965)]


if __name__ == "__main__":
    save("top_plain", top(top_plain()), "body", ff_arm="hoodie")
    save("top_tee", top(top_tee()), "body")
    save("arm_tee", cloth(arm_tee()), "limb", ff_bare=1)
