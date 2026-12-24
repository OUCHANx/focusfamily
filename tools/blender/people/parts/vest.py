# Knitted vest for school with a V and two lines, a small clover on the chest; its sleeves are those of a white shirt.
from w_tools import *


def top_vest():
    B0 = blend(grow(BODY, 0.027), egg((0, 0.510, 0.002), (0.148, 0.090, 0.128)), k=0.08)
    G = lambda y: 0.0 if y < 0.735 else 0.052 * smooth(0.735, 0.890, y) ** 0.75
    M = [trunk(B0, 0.478, side=6, up=3, n=24, gap=G, pat=8), trunk(RIB, 0.440, side=1, n=24, upto=0.494, pat=4, b=lambda P, a, t: np.clip((P[:, 1] - 0.440) / 0.050, 0, 1))]
    base = M[0]
    # the ribbed edge of the V with its two lines
    V = [(0.000, 0.722), (0.010, 0.752), (0.024, 0.790), (0.040, 0.830), (0.054, 0.864), (0.064, 0.893)]
    for q in (1, -1):
        c = lane(B0, [(x + 0.008, y, -0.12 if y < 0.88 else -0.05) for x, y in V], 0.0135, 0, 0.0055, 4)
        k = len(V)
        c["c"][:, 2] = np.repeat([1.0, 0.93, 0.07, 0.0], k)
        M.append(c if q > 0 else flipx(c))
    a = np.linspace(-0.95, 0.95, 10)
    c = tube([(math.sin(math.pi + q) * 0.066, 0.893 + 0.004 * math.cos(q), 0.012 - math.cos(math.pi + q) * 0.066) for q in a * 1.35], 0.0110, 5, 0, 1, segs=9, up=(0, 1, 0), ends=False)
    M.append(c)
    M += [lit(piece(cut(grow(BODY, 0.0125), flat([(-0.080, 0.885), (0.080, 0.885), (0.02, 0.70), (-0.02, 0.70)])), 0.010, 44, 1, hide=grow(BODY, 0.009)))]
    M += [fold_collar(grow(BODY, 0.0150), 0.10, edge=collar_edge(0.080, 0.080, 0.822, 0.862, 0.36, 0.022), n=12, off=0.004, zone=1, back=0.906)]
    M += [put(piece(egg((0, 0, 0), (0.0055, 0.0055, 0.004)), 0.0025, 10, 11, 5), d=laid(grow(BODY, 0.013), [(0, 0.785, -0.12)], 8)[0])]
    # four leaves of a clover
    c = (-0.070, 0.700)
    for i in range(4):
        b = math.radians(45 + 90 * i)
        h = np.array(heart(0.0118, (0, 0.0118), 10)) @ rot(0, 0, 45 + 90 * i)[:2, :2].T + c
        M += [onto(h, B0, 0.0030, 13, on=base, step=0.03)]
    M += [seam([(c[0], c[1] - 0.006), (c[0] + 0.010, c[1] - 0.032)], B0, 0.0040, 0.0028, 13, on=base, step=0.02)]
    M += [onto(heart(0.0165, (0, 0.660), 18), B0, 0.0030, 13, side=1, on=base, step=0.03)]
    return M


def arm_whiteshirt():
    """The shirt sleeve in fixed white, for vests whose own colour is not white."""
    from knit import arm_shirt

    M = arm_shirt()
    for m in M:
        m["c"][:, 1] = 1 / 15
    return M


if __name__ == "__main__":
    save("top_vest", top(top_vest()), "body", ff_arm="whiteshirt")
    save("arm_whiteshirt", cloth(arm_whiteshirt()), "limb")
