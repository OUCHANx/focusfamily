# School jacket with a stand-up collar (no badge of any school): five gold buttons, a white line inside the collar, a pen in the pocket.
from w_tools import *


def top_gakuran():
    B0 = blend(grow(BODY, 0.024), egg((0, 0.480, 0), (0.148, 0.095, 0.126)), k=0.08)
    M = [trunk(B0, 0.424, side=6, up=3, n=25, gap=lambda y: 0.0 if y < 0.86 else 0.004)]
    base = M[0]
    M += [stand_collar(0.055, 0.044, 0.063, 0.850, 0.30, 0.010, 18, 0, 0, flare=0.004, round_=0.55)]
    M += [stand_collar(0.055, 0.0485, 0.0595, 0.850, 0.30, 0.0035, 16, 1, 0, flare=0.004, round_=0.45)]
    M += [seam([(-0.0135, 0.428), (-0.0135, 0.850)], B0, 0.0046, 0.0028, 2, on=base, step=0.040)]
    for y in (0.478, 0.562, 0.646, 0.730, 0.812):
        M += button(B0, 0.004, y, 0.0125, 0.0085, 6, n=8, hole=0)
    # chest pocket with a pen, flaps at the hips
    p = (-0.078, 0.690)
    P = laid(grow(B0, 0.0060), [(p[0] + 0.004, p[1] - 0.012, -0.13), (p[0] + 0.004, p[1] + 0.026, -0.13)], 8)
    M += [tube(P, 0.0068, 5, 13, segs=1), tube([P[1] - (P[1] - P[0]) * 0.02, P[1] + (P[1] - P[0]) * 0.18], 0.0070, 5, 6, 5, segs=1)]
    M += patch(soft([(p[0] - 0.027, p[1] + 0.004), (p[0] + 0.027, p[1] + 0.010), (p[0] + 0.027, p[1] - 0.006), (p[0] - 0.027, p[1] - 0.012)], 0.003, 2), B0, 0.0080, 0, on=base, step=0.05)
    for q in (-1, 1):
        M += patch(soft(rect(q * 0.084, 0.530, 0.066, 0.022), 0.005, 2), B0, 0.0050, 0, on=base, step=0.04)
    # behind: three seams, the middle one opens at the hem between two gold buttons
    M += [seam([(0, 0.850), (0, 0.428)], B0, 0.0046, 0.0028, 2, side=1, on=base, step=0.040)]
    M += both(seam([(0.092, 0.790), (0.064, 0.700), (0.058, 0.560), (0.070, 0.428)], B0, 0.0046, 0.0028, 2, side=1, on=base, step=0.040))
    for q in (-1, 1):
        M += button(B0, q * 0.059, 0.590, 0.0100, 0.007, 6, n=7, hole=0, side=1)
    return M


def arm_gakuran():
    S = cut(sleeve(0.056, 0.052, 0.052, -0.31, -0.034), above(-0.312), k=0.006)
    return [limb(arm(S), sleeve_axis(-0.33, -0.036), RINGS + (-0.262, -0.290, -0.311), end=0.42), rings(grow(S, 0.0022), sleeve_axis(-0.33, -0.036), (-0.268, -0.272), 14, 2, t0=0.97, t1=0.97)] + [
        put(piece(egg((0, 0, 0), (0.0045, 0.0070, 0.0070)), 0.003, 18, 6, 5), d=(q * 0.0525, y, -0.024)) for y in (-0.284, -0.300) for q in (-1, 1)
    ]


if __name__ == "__main__":
    save("top_gakuran", top(top_gakuran()), "body")
    save("arm_gakuran", cloth(arm_gakuran()), "limb")
