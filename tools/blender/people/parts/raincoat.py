# Raincoat like a small bell, shiny, with clear buttons, a hood that hangs down, a white stripe round the hem and some drops of rain on it.
from w_tools import *


def top_raincoat():
    B0 = blend(grow(BODY, 0.034), egg((0, 0.330, 0.002), (0.217, 0.240, 0.198)), k=0.16)
    M = [trunk(B0, 0.336, side=5, up=3, n=26, gap=lambda y: 0.0 if y < 0.82 else 0.020 * smooth(0.82, 0.885, y), pat=5, tuck=0.95, b=lambda P, a, t: a * 0 + 1)]
    base = M[0]
    M += [trunk(grow(B0, 0.0022), 0.362, side=1, n=26, upto=0.380, zone=1, tuck=0.985)]
    H, hood = hood_down(B0, 2, 0, 205)
    for i in (0, 2):
        H[i]["c"][:, 3] = 5 / 15
        H[i]["c"][:, 2] = 1
    M += H
    # a flap over the zip, clear buttons on it
    M += [lane(B0, [(0.006, y, -0.2) for y in np.linspace(0.338, 0.815, 9)], 0.0190, 0, 0.0050, 5)]
    M[-1]["c"][:, 2] = 1
    for y in (0.440, 0.545, 0.650, 0.755):
        M += button(B0, 0.006, y, 0.0135, 0.0070, 13, n=9, off=0.0045, hole=0)
    for q in (-1, 1):
        M += patch(soft(rect(q * 0.112, 0.468, 0.074, 0.030), 0.010, 2), B0, 0.0055, 0, 5, on=base, step=0.04)
    # drops that still roll down
    drop = lambda x, y, r: [(x + math.sin(t) * r * (1 - 0.0 * t), y + (math.cos(t) * r if math.cos(t) < 0.2 else math.cos(t) * r * 1.75)) for t in np.linspace(0, TAU, 10)[:-1]]
    for x, y, r, s_ in ((0.080, 0.700, 0.0085, -1), (0.060, 0.660, 0.0055, -1), (-0.090, 0.590, 0.0090, -1), (-0.070, 0.740, 0.0060, -1), (-0.060, 0.620, 0.0100, 1), (0.070, 0.560, 0.0080, 1), (0.020, 0.500, 0.0060, 1)):
        M += [onto(drop(x, y, r), B0, 0.0042, 14, 5, side=s_, on=base, step=0.05)]
    return M


def arm_raincoat():
    S = blend(sleeve(0.062, 0.062, 0.066, -0.31, -0.032), k=0.01)
    return [
        limb(cut(arm(S), above(-0.306), k=0.006), sleeve_axis(-0.33, -0.036), RINGS + (-0.256, -0.284, -0.304), pat=5, end=0.42, b=lambda p, n: 1.0),
        rings(grow(S, 0.0022), sleeve_axis(-0.36, -0.040), (-0.274, -0.289), 14, 1, t0=0.96, t1=0.96),
    ]


if __name__ == "__main__":
    save("top_raincoat", top(top_raincoat()), "body", ff_long=1, ff_over=1)
    save("arm_raincoat", cloth(arm_raincoat()), "limb")
