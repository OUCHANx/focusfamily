# Hoodie and its sleeve.
import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "common"))
from base import *


def top_hoodie():
    """Big soft hoodie: ribbed hem, pocket, hood with a coloured lining, cords, moon and stars on the back."""
    B0 = blend(grow(BODY, 0.036), egg((0, 0.530, 0.002), (0.162, 0.085, 0.142)), k=0.08)
    B = carve(cut(cut(B0, above(0.478), k=0.02), below(0.885), k=0.02), NECK, k=0.02)
    hem = cut(cut(grow(BODY, 0.030), above(0.446), k=0.008), below(0.486), k=0.008)
    M = [piece(B, 0.012, 336, 0, hide=grow(BODY, 0.012), smooth_n=0.010), piece(hem, 0.010, 110, 0, 1, hide=grow(BODY, 0.012))]
    M += [
        piece(
            cut(
                grow(B0, 0.012),
                flat([(-0.092, 0.506), (0.092, 0.506), (0.086, 0.548), (0.056, 0.606), (-0.056, 0.606), (-0.086, 0.548)], 0.008),
                k=0.006,
            ),
            0.009,
            110,
            0,
            hide=grow(B0, 0.002),
        )
    ]
    hood = blend(
        blend(ring((0, 0.884, 0.010), 0.096, 0.031, axis=(0, 1, -0.34), flat=1.15), egg((0, 0.842, 0.128), (0.110, 0.078, 0.052)), k=0.05),
        egg((0, 0.780, 0.142), (0.062, 0.060, 0.030)),
        k=0.04,
    )
    hood = carve(hood, prism([(-0.009, 0.80), (0.009, 0.80), (0.026, 0.95), (-0.026, 0.95)], 0.3, 0.006, c=(0, 0, -0.18)), k=0.012)
    hole = blend(stick((0, 0.84, 0.006), (0, 1.02, -0.02), 0.070), egg((0, 0.925, 0.080), (0.070, 0.040, 0.060)), k=0.03)
    M += [piece(carve(hood, hole, k=0.014), 0.010, 340, 0, hide=grow(B0, 0.003))]
    M += [inside(lambda a: (math.sin(a) * 0.088, 0.903 + math.cos(a) * 0.033, 0.008 + math.cos(a) * 0.086))]
    t = np.linspace(0.42, 2 * math.pi - 0.42, 15)
    M += [
        tube([(math.sin(a) * 0.094, 0.908 + math.cos(a) * 0.034, 0.006 - math.cos(a) * 0.092) for a in t], 0.0075, 5, 2, segs=14, up=(0, 1, 0))
    ]  # edge of the hood
    lie = grow(blend(B0, hood, k=0.01), 0.004)
    M += both(tube(laid(lie, [(0.030, 0.846, -0.128), (0.034, 0.806, -0.134), (0.038, 0.770, -0.132), (0.042, 0.738, -0.130)], 6), 0.0050, 5, 1, segs=4))
    M += both(tube(laid(lie, [(0.042, 0.741, -0.130), (0.0435, 0.712, -0.130)], 6), 0.0072, 5, 13, segs=2))
    moon = [(math.cos(t) * 0.046, math.sin(t) * 0.046) for t in np.radians(np.linspace(50, 310, 15))] + [
        (math.cos(t) * 0.036 + 0.021, math.sin(t) * 0.036) for t in np.radians(np.linspace(292, 68, 11))
    ]
    T = rot(0, 0, -24)[:2, :2]
    M += [
        onto((np.array(moon) @ T.T) + [0.0, 0.632], B0, 0.003, 1, side=1, step=0.02),
        onto(star(0.021, 0.46, 5, (0.036, 0.652), 80), B0, 0.003, 13, side=1, step=0.02),
        onto(star(0.012, 0.46, 5, (0.052, 0.604), 100), B0, 0.003, 1, side=1, step=0.02),
    ]
    return M


def arm_hoodie():
    S = cut(blend(sleeve(0.062, 0.062, 0.058, -0.285, -0.028), ring((0, -0.262, -0.022), 0.034, 0.030), k=0.03), above(-0.284), k=0.012)
    return [
        limb(S, sleeve_axis(-0.285, -0.028), RINGS + (-0.250, -0.270, -0.283), n=12),
        piece(cut(cut(stick((0, -0.26, -0.022), (0, -0.33, -0.036), 0.048, 0.045), above(-0.314), k=0.006), below(-0.27)), 0.008, 110, 0, 1, hide=S),
    ]


if __name__ == "__main__":
    save("top_hoodie", top(top_hoodie()), "body")
    save("arm_hoodie", cloth(arm_hoodie()), "limb")
