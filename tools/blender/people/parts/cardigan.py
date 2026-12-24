# Cardigan over a white collar: big buttons (one of them has another colour), two pockets, a half belt behind.
from w_tools import *


def shirt_front(w=0.050, low=0.60, up=0.880, off=0.0125):
    """The shirt that is seen in an opening."""
    return lit(piece(cut(grow(BODY, off), flat([(-w - 0.03, up), (w + 0.03, up), (0.030, low), (-0.030, low)])), 0.010, 44, 1, hide=grow(BODY, off - 0.004)))


GAP = lambda y: 0.0 if y < 0.700 else 0.056 * smooth(0.700, 0.885, y) ** 0.8


def top_cardigan():
    B0 = blend(grow(BODY, 0.033), egg((0, 0.530, 0.002), (0.158, 0.088, 0.138)), k=0.08)
    M = [trunk(B0, 0.478, side=5, up=3, n=24, gap=GAP), trunk(RIB, 0.440, side=1, n=24, upto=0.492, pat=1)]
    base = M[0]
    # the band with the buttons: one lane down the middle, two lanes round the neck
    M.append(lane(B0, [(0, y, -0.13) for y in np.linspace(0.440, 0.722, 8)], 0.0135))
    V = [(0.004, 0.708), (0.012, 0.745), (0.026, 0.790), (0.042, 0.832), (0.056, 0.862)]
    M += both(lane(B0, [(x + 0.003, y, -0.12) for x, y in V], 0.0100))
    M += [shirt_front(0.050, 0.68)]
    M += [fold_collar(blend(grow(BODY, 0.018), B0, k=0.004), 0.14, edge=collar_edge(0.084, 0.086, 0.830, 0.858, 0.40, 0.022), n=14, off=0.004, zone=1)]
    M += [put(piece(egg((0, 0, 0), (0.0055, 0.0055, 0.004)), 0.0025, 10, 11, 5), d=(0, y, float(laid(grow(BODY, 0.013), [(0, y, -0.12)], 8)[0][2]))) for y in (0.800, 0.755)]
    for i, y in enumerate((0.462, 0.523, 0.584, 0.645, 0.700)):
        M += button(grow(B0, 0.004 if i else 0.001), 0, y, 0.0125, 0.0060, 14 if i == 1 else 13, n=7)
    for q in (-1, 1):
        M += patch(soft(rect(q * 0.082, 0.545, 0.056, 0.052), 0.012, 3), B0, 0.0045, 0, on=base, step=0.03)
        M += [seam([(q * 0.055, 0.565), (q * 0.109, 0.565)], B0, 0.013, 0.0068, 3, on=base, step=0.027)]
    # behind: a half belt with two buttons
    M += patch(soft(rect(0, 0.615, 0.110, 0.026), 0.011, 3), B0, 0.0050, 3, side=1, on=base, step=0.03)
    for q in (-1, 1):
        M += button(B0, q * 0.040, 0.615, 0.0090, 0.005, 13, n=6, side=1, hole=0, off=0.0045)
    return M


def arm_cardigan():
    S = blend(sleeve(0.060, 0.060, 0.059, -0.30, -0.030), ring((0, -0.258, -0.023), 0.036, 0.028), k=0.03)
    cuff = stick((0, -0.26, -0.022), (0, -0.36, -0.040), 0.055, 0.053)
    return [
        limb(cut(arm(S), above(-0.292), k=0.012), sleeve_axis(-0.30, -0.030), RINGS + (-0.252, -0.274, -0.291)),
        rings(cuff, sleeve_axis(-0.40, -0.046), (-0.270, -0.296, -0.320, -0.327), 14, 3, 1, t0=0.85),
    ]


if __name__ == "__main__":
    save("top_cardigan", top(top_cardigan()), "body")
    save("arm_cardigan", cloth(arm_cardigan()), "limb")
