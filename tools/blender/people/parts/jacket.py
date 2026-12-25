# Varsity jacket, open over a white hoodie, and its sleeve.
import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "common"))
from base import *


def top_jacket():
    """Varsity jacket, open over a white hoodie: striped ribs at neck, hem and cuffs, snaps, a star on the chest and a big one on the back."""
    B0 = blend(grow(BODY, 0.034), egg((0, 0.530, 0.002), (0.156, 0.085, 0.136)), k=0.08)
    gap = [(-0.050, 0.96), (0.050, 0.96), (0.020, 0.800), (0.022, 0.43), (-0.022, 0.43), (-0.020, 0.800)]
    B = carve(carve(cut(cut(B0, above(0.480), k=0.018), below(0.884), k=0.018), flat(gap), k=0.008), NECK, k=0.016)
    M = [piece(B, 0.011, 376, 0, hide=grow(BODY, 0.012), smooth_n=0.007)]
    base = M[0]
    M += [
        piece(
            carve(cut(cut(grow(BODY, 0.033), above(0.444), k=0.008), below(0.488), k=0.008), flat(gap), k=0.006),
            0.010,
            160,
            0,
            4,
            hide=grow(BODY, 0.012),
            b=lambda P, N: (P[:, 1] - 0.444) / 0.044,
        )
    ]
    M += [
        lit(
            piece(
                cut(cut(grow(BODY, 0.021), flat([(-0.062, 0.90), (0.062, 0.90), (0.036, 0.40), (-0.036, 0.40)])), above(0.452)),
                0.010,
                90,
                1,
                hide=grow(BODY, 0.016),
                smooth_n=0.012,
            )
        ),
        piece(cut(ring((0, 0.878, -0.002), 0.060, 0.009, flat=1.2, axis=(0, 1, -0.35)), half((0, 0, 1), 0.0)), 0.007, 50, 1),
    ]
    col = carve(
        blend(
            ring((0, 0.888, 0.012), 0.078, 0.017, axis=(0, 1, -0.40), flat=1.7),
            ring((0, 0.880, 0.012), 0.082, 0.014, axis=(0, 1, -0.40), flat=1.3),
            k=0.01,
        ),
        flat([(-0.030, 0.98), (0.030, 0.98), (0.022, 0.78), (-0.022, 0.78)]),
        k=0.008,
    )
    M += [piece(col, 0.008, 100, 0, 4, hide=grow(NECK, 0.004), b=lambda P, N: np.clip((P[:, 1] + (P[:, 2] - 0.012) * -0.40 - 0.858) / 0.058, 0, 1))]
    M += [
        piece(
            cut(
                grow(B0, 0.0085),
                prism(
                    [(-0.013, -0.052), (0.013, -0.040), (0.013, 0.052), (-0.013, 0.040)],
                    0.3,
                    0.004,
                    c=(q * 0.104, 0.560, -0.2),
                    turn=rot(0, 0, q * -16),
                ),
                k=0.003,
            ),
            0.006,
            34,
            1,
            hide=grow(B0, 0.001),
        )
        for q in (-1, 1)
    ]
    M += [
        put(piece(egg((0, 0, 0), (0.0085, 0.0085, 0.005)), 0.003, 20, 1, 5), d=laid(B0, [(0.033, y, -0.120)])[0])
        for y in (0.532, 0.606, 0.680, 0.754)
    ]
    # the white hoodie below: a hood that lies on the collar, cords, a pocket
    t = np.linspace(0.44, 2 * math.pi - 0.44, 13)
    roll = [(math.sin(a) * 0.098, 0.902 + math.cos(a) * 0.036 * (1 if math.cos(a) < 0 else 0.6) + 0.010, 0.022 - math.cos(a) * 0.092) for a in t]
    M += [tube(roll, [(0, 0.008), (0.10, 0.021), (0.5, 0.036), (0.90, 0.021), (1, 0.008)], 7, 1, segs=15, up=(0, 1, 0), flat=0.95)]
    M += [inside(lambda a: (math.sin(a) * 0.088, 0.904 + math.cos(a) * 0.024, 0.020 + math.cos(a) * 0.080), zone=1, n=12)]
    M += [piece(egg((0, 0.858, 0.118), (0.092, 0.070, 0.050)), 0.012, 50, 1, hide=grow(B0, 0.003))]
    for q in (-1, 1):
        M += [tube([(q * 0.017, 0.866, -0.106), (q * 0.0175, 0.828, -0.117), (q * 0.018, 0.794, -0.116)], 0.0042, 4, 11, segs=2), tube([(q * 0.018, 0.797, -0.116), (q * 0.018, 0.776, -0.1155)], 0.0062, 5, 13, segs=1)]
    T = rot(0, 0, 10)[:2, :2]
    A = np.array(star(0.030, 0.50, 5, (0, 0))) @ T.T + [-0.070, 0.748]
    M += [
        onto(A, B0, 0.0025, 13, step=0.02, on=base),
        onto(soft(np.array(star(0.066, 0.52, 5, (0, 0.690))), 0.010, 3), B0, 0.0028, 1, side=1, step=0.024, on=base),
        onto(soft(np.array(star(0.047, 0.52, 5, (0, 0.690))), 0.008, 3), B0, 0.0046, 13, side=1, step=0.024, on=base),
    ]
    return M


def arm_jacket():
    S = cut(blend(sleeve(0.060, 0.058, 0.056, -0.292, -0.028), ring((0, -0.268, -0.022), 0.036, 0.026), k=0.03), above(-0.292), k=0.010)
    return [
        limb(S, sleeve_axis(-0.292, -0.028), RINGS + (-0.254, -0.276, -0.291)),
        piece(
            cut(cut(stick((0, -0.26, -0.022), (0, -0.35, -0.038), 0.050, 0.047), above(-0.330), k=0.006), below(-0.278)),
            0.008,
            120,
            0,
            4,
            hide=S,
            b=lambda P, N: (P[:, 1] + 0.330) / 0.052,
        ),
    ]


if __name__ == "__main__":
    save("top_jacket", top(top_jacket()), "body", ff_over=1)
    save("arm_jacket", cloth(arm_jacket()), "limb")
