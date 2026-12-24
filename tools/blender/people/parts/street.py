# Plain street jacket, half open over a white shirt: ribbed collar, hem and cuffs, zips of metal, a lining in another colour that shows only at the neck. No pictures.
from w_tools import *


def top_street():
    B0 = blend(grow(BODY, 0.037), egg((0, 0.535, 0.002), (0.166, 0.090, 0.144)), k=0.08)
    half_ = lambda y: 0.060 * smooth(0.600, 0.885, y) ** 0.75 if y > 0.600 else 0.0
    M = [trunk(B0, 0.482, side=6, up=3, n=24, gap=half_), trunk(RIB, 0.440, side=1, n=24, upto=0.496, pat=1)]
    base = M[0]
    # edges of the opening: metal teeth, below them the closed zip
    ys = np.linspace(0.605, 0.868, 7)
    M += both(lane(B0, [(half_(y) + 0.0035, y, -0.13) for y in ys], 0.0052, 11, 0.0035, deep=0.006))
    M += [seam([(0, 0.442), (0, 0.612)], B0, 0.0105, 0.0030, 11, on=base, step=0.03), seam([(0, 0.442), (0, 0.606)], B0, 0.0036, 0.0046, 8, on=base, step=0.03)]
    t = laid(grow(B0, 0.0080), [(0, 0.612, -0.16), (0, 0.594, -0.16), (0, 0.566, -0.16)], 8)
    M += [tube(t[:2], 0.0078, 4, 11, 5, segs=1, flat=0.6), tube(t[1:], [(0, 0.0045), (0.5, 0.0068), (1, 0.0055)], 4, 13, segs=2, flat=0.6)]
    # collar: ribs outside, the lining inside
    M += [stand_collar(0.62, 0.040, 0.071, 0.856, 0.36, 0.011, 14, 0, 1, flare=0.008, round_=0.5)]
    M += [stand_collar(0.62, 0.0365, 0.0665, 0.856, 0.36, 0.0045, 11, 13, 0, flare=0.0075, round_=0.5)]
    # the shirt
    M += [lit(piece(cut(grow(BODY, 0.0150), flat([(-0.085, 0.876), (0.085, 0.876), (0.030, 0.585), (-0.030, 0.585)])), 0.010, 64, 1, hide=grow(BODY, 0.011)))]
    a = np.linspace(-1.5, 1.5, 9)
    M += [tube([(math.sin(q) * 0.0655, 0.872 - 0.016 * math.cos(q), 0.012 - math.cos(q) * 0.0655) for q in a], 0.0075, 5, 1, segs=8, up=(0, 1, 0), ends=False)]
    for q in (-1, 1):  # pockets with a metal zip and a dark border
        A = [(q * 0.066, 0.592), (q * 0.100, 0.522)]
        M += [seam(A, B0, 0.0150, 0.0030, 2, on=base, step=0.022), seam([(q * 0.0675, 0.589), (q * 0.0985, 0.525)], B0, 0.0052, 0.0048, 11, on=base, step=0.022)]
    # behind: one seam over the shoulders and one down the middle, a loop to hang it up
    M += [seam([(-0.118, 0.770), (0, 0.752), (0.118, 0.770)], B0, 0.0050, 0.0030, 2, side=1, on=base, step=0.030)]
    M += [seam([(0, 0.750), (0, 0.500)], B0, 0.0050, 0.0030, 2, side=1, on=base, step=0.040)]
    M += patch(soft(rect(0, 0.758, 0.034, 0.012), 0.004, 2), B0, 0.0060, 13, side=1, on=base, step=0.03)
    return M


def arm_street():
    S = blend(sleeve(0.063, 0.064, 0.062, -0.30, -0.030), ring((0, -0.258, -0.022), 0.040, 0.030), ring((0, -0.120, 0.004), 0.050, 0.0145, axis=(0, 1, 0.15)), ring((0, -0.196, -0.004), 0.050, 0.0150, axis=(0, 1, -0.15)), k=0.022)
    cuff = stick((0, -0.27, -0.024), (0, -0.36, -0.040), 0.052, 0.049)
    return [
        limb(cut(arm(S), above(-0.294), k=0.014), sleeve_axis(-0.30, -0.030), RINGS + (-0.250, -0.274, -0.292)),
        rings(cuff, sleeve_axis(-0.40, -0.046), (-0.282, -0.306, -0.326, -0.332), 14, 0, 1, t0=0.85),
    ]


if __name__ == "__main__":
    save("top_street", top(top_street()), "body", ff_over=1)
    save("arm_street", cloth(arm_street()), "limb")
