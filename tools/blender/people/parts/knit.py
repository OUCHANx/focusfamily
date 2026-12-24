# School knit with a V over a shirt, and its sleeve.
import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "common"))
from base import *


def top_knit():
    """Oversized school knit with a V and coloured lines at neck, hem and cuffs, shirt collar on top."""
    B0 = blend(grow(BODY, 0.034), egg((0, 0.525, 0.002), (0.164, 0.095, 0.142)), k=0.08)
    V = [(-0.066, 0.96), (0.066, 0.96), (0.007, 0.722), (-0.007, 0.722)]
    B = carve(carve(cut(cut(B0, above(0.474), k=0.02), below(0.882), k=0.018), flat(V), k=0.008), NECK, k=0.014)
    hem = cut(cut(grow(BODY, 0.034), above(0.440), k=0.008), below(0.484), k=0.008)
    M = [
        piece(B, 0.011, 480, 0, 2, hide=grow(BODY, 0.014), smooth_n=0.009),
        piece(hem, 0.010, 160, 0, 4, hide=grow(BODY, 0.012), b=lambda P, N: (P[:, 1] - 0.440) / 0.044),
    ]
    W = 1.0
    rim = cut(grow(B0, 0.006), sym([(0.062, 0.892), (0.004, 0.716), (0.0, 0.690), (0.012, 0.690), (0.088, 0.880)]), k=0.004)
    M += [
        piece(
            rim,
            0.006,
            150,
            0,
            4,
            hide=grow(B0, 0.0),
            even=True,
            b=lambda P, N: np.clip((np.abs(P[:, 0]) - (0.004 + (P[:, 1] - 0.716) * 0.33)) / 0.024, 0, 1),
        )
    ]
    M += [
        piece(cut(grow(BODY, 0.014), flat([(-0.080, 0.90), (0.080, 0.90), (0.02, 0.70), (-0.02, 0.70)])), 0.010, 60, 1, hide=grow(BODY, 0.010)),
        piece(
            cut(grow(BODY, 0.046), sym([(0.002, 0.868), (0.052, 0.898), (0.074, 0.846), (0.034, 0.800)]), k=0.005),
            0.006,
            90,
            1,
            hide=grow(BODY, 0.034),
            even=True,
        ),
        piece(cut(ring((0, 0.876, 0.010), 0.060, 0.012, flat=1.7), half((0, 0, 1), 0.06)), 0.007, 60, 1),
    ]
    return M


def arm_knit():
    S = cut(blend(sleeve(0.062, 0.064, 0.064, -0.30, -0.030), ring((0, -0.272, -0.024), 0.040, 0.030), k=0.03), above(-0.300), k=0.012)
    return [
        limb(S, sleeve_axis(-0.30, -0.030), RINGS + (-0.258, -0.282, -0.299), pat=8),
        piece(
            cut(cut(stick((0, -0.27, -0.024), (0, -0.36, -0.040), 0.054, 0.052), above(-0.336), k=0.007), below(-0.285)),
            0.008,
            120,
            0,
            4,
            hide=S,
            b=lambda P, N: (P[:, 1] + 0.336) / 0.05,
        ),
    ]


def arm_shirt():
    """Sleeve of a shirt, for a knitted vest: a little full at the wrist, with a buttoned cuff."""
    s = cut(blend(sleeve(0.054, 0.053, 0.052, -0.294, -0.030), ring((0, -0.264, -0.024), 0.030, 0.026), k=0.03), above(-0.292), k=0.010)
    cuff = cut(cut(stick((0, -0.26, -0.022), (0, -0.36, -0.040), 0.0455, 0.0440), above(-0.330), k=0.005), below(-0.284), k=0.003)
    return [limb(s, sleeve_axis(-0.294, -0.030), RINGS + (-0.254, -0.276, -0.291)), piece(cuff, 0.008, 90, 1, hide=s)]


if __name__ == "__main__":
    save("top_knit", top(top_knit()), "body")
    save("arm_knit", cloth(arm_knit()), "limb")
    save("arm_shirt", cloth(arm_shirt()), "limb")
