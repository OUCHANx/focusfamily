# Track top: stand-up collar, a zip with a coloured tab, the chest in a second colour with a white line, two stripes along the sleeve.
from w_tools import *


def two(P, line, k=9.0):
    """Third channel for pattern 6 used as a border: above the line the first accent."""
    return np.clip(0.40 + (P[:, 1] - line) * k, 0.20, 0.51)


def top_track():
    B0 = blend(grow(BODY, 0.029), egg((0, 0.520, 0.002), (0.150, 0.088, 0.130)), k=0.08)
    line = lambda a: 0.742 - 0.030 * np.abs(np.sin(a))
    M = [trunk(B0, 0.470, n=26, up=3, shift=lambda a, y: (line(a) - 0.742) * math.exp(-(((y - 0.742) / 0.055) ** 2)), gap=lambda y: 0.0 if y < 0.835 else 0.018 * smooth(0.835, 0.885, y), pat=6, b=lambda P, a, t: two(P, line(a)), spread=(0.470, 0.500, 0.545, 0.600, 0.660, 0.706, 0.742, 0.785))]
    base = M[0]
    M += [trunk(RIB, 0.440, side=1, n=26, upto=0.484, pat=1)]
    a = np.linspace(0, TAU, 25)
    g = shoot(B0, np.stack([0 * a, line(a), 0 * a], 1), level(a))
    M += [tube(np.array(g) * [1.006, 1, 1.006], 0.0048, 3, 1, segs=24, ends=False, up=(0, 1, 0))]
    M += [stand_collar(0.16, 0.046, 0.062, 0.850, 0.30, 0.010, 16, 13, 0, flare=0.006, round_=0.35)]
    # zip: a light band with a dark middle, the tab hangs at the collar
    M += [seam([(0, 0.440), (0, 0.845)], B0, 0.0150, 0.0028, 11, on=base, step=0.040), seam([(0, 0.440), (0, 0.845)], B0, 0.0046, 0.0046, 8, on=base, step=0.040)]
    t = laid(grow(B0, 0.0085), [(0, 0.842, -0.12), (0, 0.824, -0.13), (0, 0.798, -0.13)], 8)
    M += [tube(t[:2], 0.0078, 4, 11, 5, segs=1, flat=0.6), tube(t[1:], [(0, 0.0045), (0.5, 0.0072), (1, 0.0062)], 4, 14, segs=2, flat=0.6)]
    for q in (-1, 1):  # slanted pockets
        M += [seam([(q * 0.082, 0.582), (q * 0.104, 0.512)], B0, 0.0075, 0.0032, 1, on=base, step=0.02)]
    M += [onto(soft(rect(0, 0.690, 0.110, 0.012), 0.005, 2), B0, 0.0025, 1, side=1, on=base, step=0.018), onto(soft(rect(0, 0.666, 0.074, 0.012), 0.005, 2), B0, 0.0025, 13, side=1, on=base, step=0.018)]
    return M


def arm_track():
    S = blend(sleeve(0.059, 0.057, 0.055, -0.30, -0.030), ring((0, -0.262, -0.022), 0.032, 0.026), k=0.03)
    cuff = stick((0, -0.27, -0.024), (0, -0.36, -0.040), 0.050, 0.048)
    # two stripes along the outer side (and the inner one, which nobody sees): the way round from the middle line
    ends = np.array([(0, 0, 0), (0, ELBOW, 0.006), (0, -0.31, -0.032)])[::-1]

    def b(P, N):
        z = P[:, 2] - np.interp(P[:, 1], ends[:, 1], ends[:, 2])
        return np.clip(np.abs(z) / 0.0235, 0, 1.0)

    return [
        limb(cut(arm(S), above(-0.296), k=0.012), sleeve_axis(-0.30, -0.030), RINGS + (-0.254, -0.278, -0.294), n=16, pat=6, b=b),
        rings(cuff, sleeve_axis(-0.40, -0.046), (-0.282, -0.306, -0.324, -0.330), 14, 0, 1, t0=0.85),
    ]


if __name__ == "__main__":
    save("top_track", top(top_track()), "body", ff_over=1)
    save("arm_track", cloth(arm_track()), "limb")
