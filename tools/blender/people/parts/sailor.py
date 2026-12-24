# Sailor blouse (no badge of any school): a wide collar with two lines, square behind, a soft scarf tied in front, lines at the cuffs.
# Colours: the piece = blouse, first accent = scarf, second accent = collar and cuffs.
from w_tools import *

#        inner edge (neck)              outer edge
WAY = [
    ((0.005, 0.688, -0.13), (0.008, 0.668, -0.13)),
    ((0.018, 0.735, -0.12), (0.052, 0.712, -0.12)),
    ((0.034, 0.785, -0.11), (0.088, 0.755, -0.10)),
    ((0.050, 0.835, -0.09), (0.112, 0.800, -0.06)),
    ((0.0605, 0.874, -0.03), (0.122, 0.835, -0.01)),
    ((0.0605, 0.882, 0.03), (0.124, 0.815, 0.05)),
    ((0.050, 0.882, 0.06), (0.122, 0.750, 0.10)),
    ((0.040, 0.881, 0.072), (0.114, 0.690, 0.12)),
    ((0.020, 0.886, 0.080), (0.060, 0.686, 0.13)),
    ((0.0, 0.886, 0.082), (0.0, 0.685, 0.13)),
]


def top_sailor():
    B0 = blend(grow(BODY, 0.028), egg((0, 0.490, 0.002), (0.163, 0.105, 0.148)), k=0.08)
    gap = lambda y: 0.0 if y < 0.690 else 0.052 * smooth(0.690, 0.890, y) ** 0.75
    M = [trunk(B0, 0.434, tuck=0.97, side=7, up=3, n=24, gap=gap)]
    base = M[0]
    # collar
    I, O = np.array([w[0] for w in WAY], float), np.array([w[1] for w in WAY], float)
    u = np.linspace(0, 1, 15)
    k = np.linspace(0, 1, len(WAY))
    line = lambda A: np.stack([np.interp(u, k, A[:, i]) for i in range(3)], 1)
    I, O = line(I), line(O)
    full = lambda A: np.vstack([A, A[-2::-1] * [-1, 1, 1]])

    def row(v, h):
        P = full(I + (O - I) * v)
        inner = np.hypot(P[:, 0], P[:, 2] - 0.012) < 0.066
        Q = np.array(laid(grow(B0, h), P, 8))
        return np.where(inner[:, None] & (P[:, 1:2] > 0.86), P, Q)

    N = lambda P: grad(B0, P.reshape(-1, 3).astype(F)).astype(float)
    G = np.array([row(0, 0.004), row(0.33, 0.0075), row(0.66, 0.0075), row(1.0, 0.0070), row(1.0, 0.0)])
    c = outward(grid(G, 14), N(G))
    c["n"] = nrm(c["n"] * 0.4 + N(G))
    M.append(c)
    for v in (0.74, 0.86):
        G = np.array([row(v - 0.026, 0.0100), row(v + 0.026, 0.0100)])
        q = outward(grid(G, 1), N(G))
        q["n"] = nrm(N(G))
        M.append(q)
    # the small piece of cloth in the opening
    M += [piece(cut(grow(BODY, 0.013), flat([(-0.075, 0.875), (0.075, 0.875), (0.02, 0.66), (-0.02, 0.66)])), 0.010, 40, 0, hide=grow(BODY, 0.009))]
    M += [seam([(-0.060, 0.846), (0, 0.838), (0.060, 0.846)], grow(BODY, 0.013), 0.0070, 0.0028, 14, step=0.022)]
    # scarf: a knot, two full loops and two ends
    k_ = np.array(laid(grow(B0, 0.012), [(0, 0.690, -0.14)], 8)[0])
    loop = mirror(blend(prism([(0.004, 0.008), (0.040, 0.030), (0.060, 0.012), (0.052, -0.022), (0.004, -0.008)], 0.024, 0.010), egg((0.036, 0.002, 0), (0.023, 0.020, 0.016)), k=0.014))
    ends = mirror(prism([(0.000, -0.004), (0.014, -0.004), (0.046, -0.078), (0.018, -0.094)], 0.013, 0.005, turn=rot(-7, 0, 0)))
    M += [put(piece(loop, 0.006, 130, 13, even=True), d=k_), put(piece(ends, 0.006, 50, 13, even=True), d=k_), put(piece(egg((0, 0, -0.008), (0.013, 0.015, 0.012)), 0.005, 36, 13), d=k_)]
    # a pocket at the side of the chest
    p = (-0.082, 0.610)
    M += patch(soft([(p[0] - 0.025, p[1] + 0.024), (p[0] + 0.025, p[1] + 0.026), (p[0] + 0.024, p[1] - 0.026), (p[0] - 0.024, p[1] - 0.026)], 0.008, 2), B0, 0.0070, 0, on=base, step=0.03)
    M += [seam([(p[0] - 0.025, p[1] + 0.019), (p[0] + 0.025, p[1] + 0.021)], B0, 0.0070, 0.0092, 14, on=base, step=0.02)]
    return M


def arm_sailor():
    S = blend(sleeve(0.059, 0.058, 0.056, -0.30, -0.030), ring((0, -0.254, -0.022), 0.036, 0.027), k=0.03)
    cuff = stick((0, -0.27, -0.024), (0, -0.36, -0.040), 0.050, 0.050)
    A = sleeve_axis(-0.40, -0.046)
    return [
        limb(cut(arm(S), above(-0.284), k=0.014), sleeve_axis(-0.30, -0.030), RINGS + (-0.250, -0.270, -0.282)),
        rings(cuff, A, (-0.272, -0.300, -0.326, -0.331), 14, 14, t0=0.85),
        rings(grow(cuff, 0.0022), A, (-0.288, -0.294), 14, 1, t0=0.95, t1=0.95),
        rings(grow(cuff, 0.0022), A, (-0.306, -0.312), 14, 1, t0=0.95, t1=0.95),
    ]


if __name__ == "__main__":
    save("top_sailor", top(top_sailor()), "body")
    save("arm_sailor", cloth(arm_sailor()), "limb")
