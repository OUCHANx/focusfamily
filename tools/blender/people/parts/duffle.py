# Duffle coat: three toggles with cords, large pockets with flaps, a hood behind with a checked lining. A little longer than the other tops.
from w_tools import *


def top_duffle():
    B0 = blend(grow(BODY, 0.036), egg((0, 0.440, 0.002), (0.182, 0.150, 0.158)), k=0.10)
    M = [trunk(B0, 0.392, side=6, up=3, n=24, gap=lambda y: 0.0 if y < 0.80 else 0.016 * smooth(0.80, 0.88, y), tuck=0.95)]
    base = M[0]
    M += [piece(cut(grow(BODY, 0.020), flat([(-0.045, 0.876), (0.045, 0.876), (0.02, 0.77), (-0.02, 0.77)])), 0.010, 24, 7, 1, hide=grow(BODY, 0.016))]
    H, hood = hood_down(B0, 14, 0, 215)
    for m in H[1:2]:
        m["c"][:, 3] = 15 / 15
    M += H
    M += [seam([(0.026, 0.396), (0.026, 0.600), (0.024, 0.800)], B0, 0.0046, 0.0028, 2, on=base, step=0.045)]
    # toggles: a leather patch on each side, a cord that runs across, a horn button on it
    for y in (0.520, 0.630, 0.740):
        for q in (-1, 1):
            M += patch([(q * 0.030, y + 0.0165), (q * 0.030, y - 0.0165), (q * 0.070, y)], B0, 0.0040, 12, on=base, step=0.05)
        M += [tube(laid(grow(B0, 0.0078), [(-0.052, y, -0.15), (-0.020, y + 0.0045, -0.16), (0.012, y + 0.0045, -0.16), (0.052, y, -0.15)], 8), 0.0048, 4, 7, segs=3)]
        t = laid(grow(B0, 0.0150), [(-0.021, y - 0.004, -0.16), (0.021, y + 0.004, -0.16)], 8)
        M += [tube([t[0], (t[0] * 3 + t[1]) / 4, (t[0] + t[1] * 3) / 4, t[1]], [(0, 0.0060), (0.3, 0.0100), (0.7, 0.0100), (1, 0.0060)], 5, 6, 5, segs=3)]
    # pockets
    for q in (-1, 1):
        M += patch(soft(rect(q * 0.095, 0.462, 0.070, 0.066), 0.012, 3), B0, 0.0075, 0, on=base, step=0.03)
        M += patch(soft(rect(q * 0.095, 0.496, 0.078, 0.024), 0.006, 2), B0, 0.0125, 0, on=base, step=0.03)
    # behind: the seam of the shoulder piece and a slit with a button bar
    M += [seam([(-0.112, 0.735), (0, 0.722), (0.112, 0.735)], B0, 0.0046, 0.0028, 2, side=1, on=base, step=0.045)]
    M += patch(soft(rect(0, 0.505, 0.086, 0.024), 0.006, 2), B0, 0.0045, 12, side=1, on=base, step=0.05)
    M += [seam([(0, 0.490), (0, 0.396)], B0, 0.0046, 0.0028, 2, side=1, on=base, step=0.05)]
    return M


def arm_duffle():
    S = blend(sleeve(0.064, 0.064, 0.064, -0.31, -0.032), k=0.01)
    return [
        limb(cut(arm(S), above(-0.312), k=0.008), sleeve_axis(-0.33, -0.036), RINGS + (-0.256, -0.284, -0.308), end=0.42),
        rings(cut(grow(S, 0.0045), above(-0.30)), sleeve_axis(-0.36, -0.040), (-0.262, -0.264, -0.281, -0.283), 14, 12, t0=0.92, t1=0.92),
    ]


if __name__ == "__main__":
    save("top_duffle", top(top_duffle()), "body", ff_over=1)
    save("arm_duffle", cloth(arm_duffle()), "limb")
