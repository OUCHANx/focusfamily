# Space suit: soft thick rolls, a metal ring at the neck, the wrists and the ankles, a panel with a star and three lamps, a planet on the back.
from w_tools import *


def rolls(S, ys, d=0.007, w=0.020):
    """Soft seams that tie the suit: the cloth goes in at the heights ys."""
    return bumpy(S, lambda P: -sum(np.exp(-(((P[:, 1] - y) / w) ** 2)) for y in ys), d)


def ring_(R, r, y, n=20, zone=11, m=8, c=(0, 0), flat=1.5, tilt=0.0):
    a = np.linspace(0, TAU, n + 1)
    return tube([(c[0] + math.sin(q) * R, y - math.cos(q) * R * tilt, c[1] - math.cos(q) * R) for q in a], r, m, zone, 5, up=lambda P: np.stack([P[:, 0] - c[0], 0 * P[:, 0], P[:, 2] - c[1]], 1), flat=1.0 / flat, segs=n, ends=False)


def top_space():
    B0 = blend(grow(BODY, 0.042), egg((0, 0.545, 0.002), (0.172, 0.100, 0.152)), k=0.10)
    B0 = rolls(B0, (0.500, 0.620), 0.010, 0.016)
    M = [trunk(B0, 0.432, n=22, up=3, neck=0.070, spread=(0.432, 0.462, 0.486, 0.500, 0.514, 0.548, 0.588, 0.608, 0.620, 0.634, 0.680, 0.735, 0.785), smooth_n=0.005)]
    base = M[0]
    M += [ring_(0.079, 0.0170, 0.884, 20, 11, 6, (0, 0.010), 1.3, 0.16), ring_(0.0715, 0.0100, 0.901, 16, 8, 4, (0, 0.010), 1.0, 0.16)]
    # the panel on the chest
    c = (0.0, 0.708)
    M += patch(soft(rect(*c, 0.112, 0.074), 0.012, 3), B0, 0.0110, 3, on=base, step=0.035)
    M += patch(soft(rect(c[0] + 0.022, c[1] + 0.006, 0.050, 0.044), 0.007, 2), B0, 0.0140, 14, on=base, step=0.04)
    M += [onto(star(0.0170, 0.52, 5, (c[0] + 0.022, c[1] + 0.006)), B0, 0.0172, 13, on=base, step=0.04)]
    for i, (y, z) in enumerate(((0.020, 4), (0.002, 6), (-0.016, 10))):
        M += button(B0, c[0] - 0.034, c[1] + y, 0.0072, 0.0055, z, n=6, off=0.0100, hole=0)
    for q in (-1, 1):  # stripes of colour at the sides of the hips
        M += patch(soft(rect(q * 0.095, 0.560, 0.044, 0.026), 0.008, 2), B0, 0.0050, 13, on=base, step=0.04)
    # a planet with its ring on the back
    P = [(math.cos(t) * 0.040, 0.695 + math.sin(t) * 0.040) for t in np.linspace(0, TAU, 17)[:-1]]
    M += [onto(P, B0, 0.0035, 14, side=1, on=base, step=0.04)]
    T = rot(0, 0, -20)[:2, :2]
    o = np.array([(math.cos(t) * 0.068, math.sin(t) * 0.019) for t in np.radians(np.linspace(140, 400, 13))] + [(math.cos(t) * 0.054, math.sin(t) * 0.009) for t in np.radians(np.linspace(400, 140, 13))])
    M += [onto(o @ T.T + [0, 0.695], B0, 0.0060, 13, side=1, on=base, step=0.05)]
    return M


def arm_space():
    S = rolls(sleeve(0.066, 0.066, 0.062, -0.31, -0.032), (-0.100, -0.232), 0.0085, 0.014)
    A = sleeve_axis(-0.33, -0.036)
    return [
        limb(cut(arm(S), above(-0.300), k=0.014), A, (-0.010, -0.050, -0.086, -0.100, -0.114, -0.140, -0.165, -0.192, -0.218, -0.232, -0.246, -0.274, -0.294), pat=0),
        rings(grow(S, 0.0010), A, (-0.040, -0.044, -0.064, -0.068), 14, 13, t0=0.97, t1=0.97),
        rings(stick((0, -0.27, -0.024), (0, -0.36, -0.040), 0.057, 0.054), sleeve_axis(-0.40, -0.046), (-0.288, -0.293, -0.312, -0.318), 14, 11, 5, t0=0.85),
    ]


def leg_space():
    s = stick((0, 0.02, 0), (0, -0.40, 0.012), 0.067, 0.070)
    s = rolls(s, (-0.085, -0.232), 0.0085, 0.014)
    A = [(0, 0, 0), (0, KNEE, -0.002), (0, -0.36, 0.010)]
    return [
        limb(cut(s, above(-0.312), k=0.016), A, (0.0, -0.040, -0.070, -0.085, -0.100, -0.130, -0.155, -0.180, -0.205, -0.220, -0.232, -0.245, -0.275, -0.306), n=12, cap=(1, 45), smooth_n=0.005),
        rings(stick((0, -0.20, 0.002), (0, -0.40, 0.012), 0.062, 0.062), A, (-0.300, -0.305, -0.322, -0.327), 12, 11, 5, t0=0.85),
        rings(grow(s, 0.0010), A, (-0.186, -0.190, -0.206, -0.210), 12, 13, t0=0.97, t1=0.97),
    ]


def hips_space():
    from trousers import hips

    return hips()


if __name__ == "__main__":
    save("top_space", top(top_space()), "body", ff_over=1)
    save("arm_space", cloth(arm_space()), "limb")
    save("leg_space", cloth(leg_space()), "limb")
    save("hips_space", cloth(hips_space()), "body")
