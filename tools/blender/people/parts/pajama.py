# Pyjamas with stars: a large soft collar with piping, big buttons, a pocket with a moon that sleeps in it; the trousers are wide with a turned hem.
from w_tools import *

GAP = lambda y: 0.0 if y < 0.745 else 0.050 * smooth(0.745, 0.885, y) ** 0.8


def top_pajama():
    B0 = blend(grow(BODY, 0.030), egg((0, 0.470, 0.002), (0.160, 0.100, 0.140)), k=0.09)
    M = [trunk(B0, 0.424, side=7, up=3, n=25, gap=GAP, pat=14, tuck=0.95)]
    base = M[0]
    # piping at the hem and the opening
    a = np.linspace(0, TAU, 23)
    hem = shoot(B0, np.tile([0, 0.430, 0], (23, 1)), level(a))
    M += [tube(hem, 0.0050, 3, 14, segs=22, ends=False, up=(0, 1, 0))]
    M += [seam([(0.012, 0.430), (0.012, 0.735)], B0, 0.0045, 0.0025, 14, on=base, step=0.06)]
    edge = collar_edge(0.094, 0.108, 0.806, 0.826, 0.44, 0.030)
    M += [fold_collar(B0, 0.16, edge=edge, n=14, off=0.0050, zone=0, back=0.892, front=0.866, line=14)]
    M += [piece(cut(grow(BODY, 0.012), flat([(-0.07, 0.89), (0.07, 0.89), (0.02, 0.72), (-0.02, 0.72)])), 0.010, 40, 14, hide=grow(BODY, 0.008))]
    for y in (0.470, 0.550, 0.630, 0.710):
        M += button(B0, 0, y, 0.0115, 0.0058, 14, n=7, off=0.0010)
    # the pocket: a round moon looks out of it, asleep
    p = (-0.074, 0.655)
    M += [onto([(p[0] + math.cos(t) * 0.021, p[1] + 0.030 + math.sin(t) * 0.021) for t in np.linspace(-0.25, math.pi + 0.25, 9)], B0, 0.0045, 6, on=base, step=0.03)]
    M += [seam(arc((p[0] + q * 0.0075, p[1] + 0.0395), 0.0044, 200, 340, 4), B0, 0.0022, 0.0062, 12, on=base, step=0.01) for q in (-1, 1)]
    M += patch(soft([(p[0] - 0.026, p[1] + 0.028), (p[0] + 0.026, p[1] + 0.028), (p[0] + 0.026, p[1] - 0.028), (p[0] - 0.026, p[1] - 0.028)], 0.010, 3), B0, 0.0070, 0, on=base, step=0.03)
    M += [seam([(p[0] - 0.026, p[1] + 0.024), (p[0] + 0.026, p[1] + 0.024)], B0, 0.0050, 0.0092, 14, on=base, step=0.03)]
    return M


def arm_pajama():
    S = blend(sleeve(0.059, 0.060, 0.062, -0.31, -0.032), ring((0, -0.300, -0.032), 0.034, 0.028), k=0.03)
    return [
        limb(cut(arm(S), above(-0.312), k=0.006), sleeve_axis(-0.33, -0.036), RINGS + (-0.256, -0.284, -0.306), pat=14),
        rings(grow(S, 0.0035), sleeve_axis(-0.36, -0.040), (-0.288, -0.292, -0.310, -0.315), 14, 0, t0=0.93, t1=0.42),
        rings(grow(S, 0.0060), sleeve_axis(-0.36, -0.040), (-0.286, -0.291), 14, 14, t0=0.93, t1=0.93),
    ]


def leg_pajama():
    from trousers import AXIS

    s = blend(stick((0, 0.02, 0), (0, KNEE, -0.002), 0.064, 0.062), stick((0, KNEE, -0.002), (0, -0.40, 0.012), 0.062, 0.072), k=0.02)
    s = blend(s, ring((0, -0.296, 0.008), 0.056, 0.014, axis=(0, 1, 0.14)), k=0.012)
    A = [(0, 0, 0), (0, KNEE, -0.002), (0, -0.36, 0.010)]
    return [
        limb(cut(s, above(-0.326), k=0.004), A, (0.0, -0.050, -0.096, -0.130, -0.156, -0.180, -0.206, -0.236, -0.264, -0.288, -0.306, -0.322), n=12, pat=14, cap=(1, 45), smooth_n=0.006, end=0),
        rings(grow(s, 0.003), A, (-0.300, -0.304, -0.328, -0.332), 12, 14, t0=0.93, t1=0.42),
    ]


def hips_pajama():
    from trousers import hips

    m = hips()[0]
    m["c"][:, 3] = 14 / 15
    return [m]


if __name__ == "__main__":
    save("top_pajama", top(top_pajama()), "body")
    save("arm_pajama", cloth(arm_pajama()), "limb")
    save("leg_pajama", cloth(leg_pajama()), "limb")
    save("hips_pajama", cloth(hips_pajama()), "body")
