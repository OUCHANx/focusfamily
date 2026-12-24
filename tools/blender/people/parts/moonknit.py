# Soft knit with a large moon in front (a small star hangs on it) and small stars on the shoulders behind.
from w_tools import *


def crescent(r=1.0, c=(0, 0), turn_=-24, k=0.80, d=0.42, n=15):
    a = np.radians(np.linspace(52, 308, n))
    P = [(math.cos(t) * r, math.sin(t) * r) for t in a]
    e = np.array([P[-1], P[0]])
    b = np.radians(np.linspace(-63, 63, n - 4)[1:-1])
    x0 = e[0][0] - 0.0
    Q = [(d * r + (math.cos(math.pi - t) * k * r), math.sin(math.pi - t) * -1 * k * r * -1) for t in b]
    Q = [(d * r - math.cos(t) * k * r, math.sin(t) * k * r) for t in b]
    T = rot(0, 0, turn_)[:2, :2]
    return soft(np.array(P + Q) @ T.T, r * 0.06, 2) + np.array(c)


def top_moonknit():
    B0 = blend(grow(BODY, 0.034), egg((0, 0.532, 0.002), (0.160, 0.088, 0.140)), k=0.08)
    M = [trunk(B0, 0.480, side=7, up=3, n=26, pat=8), trunk(RIB, 0.440, side=1, n=26, upto=0.494, zone=13, pat=1)]
    base = M[0]
    M += [stand_collar(0, 0.034, 0.063, 0.860, 0.20, 0.011, 18, 13, 1, closed=True, flare=0.002)]
    c = (0.000, 0.668)
    M += patch(crescent(0.066, c), B0, 0.0050, 14, on=base, step=0.028)
    # a star on a thread from the tip of the moon
    M += [seam([(-0.036, 0.727), (-0.036, 0.690)] if False else [(0.030, 0.727), (0.030, 0.683)], B0, 0.0030, 0.0030, 14, on=base)]
    M += patch(soft(star(0.021, 0.52, 5, (0.030, 0.668), 90), 0.004, 2), B0, 0.0050, 14, on=base, step=0.03)
    # behind: a little sky
    for x, y, r, a in ((-0.052, 0.735, 0.021, 80), (0.018, 0.700, 0.014, 100), (0.060, 0.745, 0.012, 90), (-0.020, 0.650, 0.011, 84), (0.050, 0.640, 0.017, 96)):
        M += [onto(star(r, 0.50, 5, (x, y), a), B0, 0.0030, 14, side=1, on=base, step=0.03)]
    return M


def arm_moonknit():
    S = blend(sleeve(0.061, 0.063, 0.062, -0.30, -0.030), ring((0, -0.262, -0.023), 0.040, 0.029), k=0.03)
    cuff = stick((0, -0.27, -0.024), (0, -0.36, -0.040), 0.054, 0.052)
    return [
        limb(cut(arm(S), above(-0.298), k=0.012), sleeve_axis(-0.30, -0.030), RINGS + (-0.254, -0.278, -0.297), pat=8),
        rings(cuff, sleeve_axis(-0.40, -0.046), (-0.284, -0.306, -0.328, -0.334), 14, 13, 1, t0=0.85),
    ]


if __name__ == "__main__":
    save("top_moonknit", top(top_moonknit()), "body")
    save("arm_moonknit", cloth(arm_moonknit()), "limb")
