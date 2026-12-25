# Chunky sweater: thick cable knit with one real plait in front, a loose rolled collar and a small label at the hem.
from w_tools import *


def top_sweater():
    B0 = blend(grow(BODY, 0.040), egg((0, 0.535, 0.002), (0.168, 0.090, 0.148)), k=0.09)
    M = [trunk(B0, 0.478, side=6, up=3, n=26, pat=2), trunk(RIB, 0.440, side=1, n=26, upto=0.496, pat=1)]
    base = M[0]
    # the plait: two soft cords that cross, laid on the front
    t = np.linspace(0, 1, 25)
    y = 0.508 + (0.800 - 0.508) * t
    L = grow(B0, 0.0035)
    for q in (0, math.pi):
        s = t * math.pi * 7 + q
        P = [(math.sin(a) * 0.0195, yy, -0.16) for a, yy in zip(s, y)]
        P = np.array(laid(L, P, 6))
        P[:, 2] -= np.cos(s) * 0.0045
        T = nrm(np.gradient(P, axis=0))
        N = grad(B0, P.astype(F)).astype(float)
        B = nrm(np.cross(T, N))
        c = grid(np.array([P + B * 0.0118 - N * 0.005, P + B * 0.0065 + N * 0.0085, P - B * 0.0065 + N * 0.0085, P - B * 0.0118 - N * 0.005]), 0)
        c = outward(c, np.tile(N, (4, 1)))
        c["n"] = nrm(np.concatenate([B * 1.6 + N, B * 0.35 + N, N - B * 0.35, N - B * 1.6]))
        e = grid(np.array([P + B * 0.0160 - N * 0.0010, P - B * 0.0160 - N * 0.0010]), 2)
        e = outward(e, np.tile(N, (2, 1)))
        e["n"] = np.tile(N, (2, 1))
        M += [e, c]
    # collar: a thick roll that slides a little to one side
    a = np.linspace(0, TAU, 19)[:-1]
    roll = lambda R, r_, yy, dz=0.0, tilt=0.26, n=6: grid(
        [
            [
                (math.sin(q) * (R + math.cos(p) * r_), yy + math.cos(q) * -(R * tilt) + math.sin(p) * r_ * 1.25 + math.sin(q) * 0.003, dz - math.cos(q) * (R + math.cos(p) * r_))
                for q in a
            ]
            for p in np.linspace(-0.5 * math.pi, 1.25 * math.pi, n)
        ],
        0,
        close=True,
        own=1 / 15,
    )
    c = roll(0.080, 0.026, 0.892, 0.008)
    k = np.repeat(np.linspace(-0.5 * math.pi, 1.25 * math.pi, 6), 18)
    q = np.tile(a, 6)
    c = outward(c, np.stack([np.sin(q) * np.cos(k), np.sin(k), -np.cos(q) * np.cos(k)], 1))
    M.append(c)
    # a woven label at the hem behind
    M += patch(soft(rect(0.070, 0.520, 0.040, 0.026), 0.004, 3), B0, 0.0045, 13, side=1, on=base)
    M += [onto(heart(0.0075, (0.070, 0.520), 10), B0, 0.0068, 1, side=1, on=base, step=0.02)]
    return M


def arm_sweater():
    S = blend(sleeve(0.066, 0.067, 0.066, -0.30, -0.030), ring((0, -0.262, -0.024), 0.044, 0.030), k=0.03)
    cuff = stick((0, -0.27, -0.024), (0, -0.36, -0.040), 0.056, 0.053)
    return [
        limb(cut(arm(S), above(-0.300), k=0.014), sleeve_axis(-0.30, -0.030), RINGS + (-0.254, -0.278, -0.298), pat=8),
        rings(cuff, sleeve_axis(-0.40, -0.046), (-0.284, -0.304, -0.326, -0.338), 14, 0, 1),
    ]


if __name__ == "__main__":
    save("top_sweater", top(top_sweater()), "body")
    save("arm_sweater", cloth(arm_sweater()), "limb")
