# Hands, modelled as the right hand (+x) hanging down, the thumb inside. The left one is the same, mirrored.
import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "common"))
from base import *

FINGERS = (-0.0195, -0.0066, 0.0066, 0.0190)


def hand():
    """Half closed: four short fingers side by side, a thumb that is always seen."""
    palm = egg((0, -0.010, 0), (0.0275, 0.034, 0.0215))
    four = [stick((x, -0.026, -0.002), (x * 1.06, -0.052 - 0.006 * (i in (1, 2)), -0.011), 0.0108, 0.0092) for i, x in enumerate(FINGERS)]
    thumb = blend(
        stick((-0.018, 0.002, -0.010), (-0.033, -0.020, -0.022), 0.0118, 0.0112),
        stick((-0.033, -0.020, -0.022), (-0.031, -0.036, -0.027), 0.0112, 0.0095),
        k=0.004,
    )
    return blend(blend(palm, union(*four), k=0.009), thumb, k=0.010)


def hand_open():
    """Flat: it waves or lies on a page. Palm to the front (-z), four soft fingers clearly apart, the thumb to the side. A little larger, because it is seen from far away."""
    four = [
        stick((x * 0.62, -0.022, 0), (x * 0.75 + math.sin(math.radians(a)) * n, -0.024 - math.cos(math.radians(a)) * n, -0.004), 0.0118, 0.0108)
        for x, a, n in ((-0.034, -21, 0.044), (-0.012, -7, 0.054), (0.012, 7, 0.052), (0.034, 21, 0.042))
    ]
    thumb = stick((0.022, 0.004, -0.002), (0.058, -0.016, -0.008), 0.0135, 0.0118)
    return blend(egg((0, -0.008, 0), (0.0355, 0.0330, 0.0180)), stick((0, 0.024, 0), (0, 0.004, 0), 0.018, 0.022), *four, thumb, k=0.0045)


def hand_grip():
    """A fist round something that runs along x: a strap, a cup, a pen. The thumb lies over the fingers."""
    palm = egg((0, -0.012, 0.001), (0.0290, 0.0330, 0.0200))
    four = []
    for i, x in enumerate(FINGERS):
        a, b, c = (x, -0.028, -0.002), (x * 1.08, -0.047, -0.020), (x * 1.04, -0.028, -0.034)
        four += [blend(stick(a, b, 0.0112, 0.0108), stick(b, c, 0.0108, 0.0098), k=0.003)]
    thumb = blend(stick((-0.022, 0.000, -0.008), (-0.032, -0.012, -0.030), 0.0120, 0.0115), stick((-0.032, -0.012, -0.030), (-0.010, -0.016, -0.046), 0.0115, 0.0100), k=0.004)
    return blend(blend(palm, union(*four), k=0.006), thumb, k=0.004)


def hand_peace():
    """Two fingers up, the others under the thumb."""
    palm = egg((0, -0.012, 0.000), (0.0300, 0.0330, 0.0190))
    up = [
        stick((-0.015, -0.026, 0), (-0.032, -0.088, -0.004), 0.0118, 0.0105),
        stick((0.001, -0.026, 0), (0.008, -0.092, -0.004), 0.0118, 0.0105),
    ]
    down = [blend(stick((x, -0.028, -0.002), (x * 1.05, -0.044, -0.018), 0.0108, 0.0105), stick((x * 1.05, -0.044, -0.018), (x, -0.024, -0.030), 0.0105, 0.0095), k=0.003) for x in (0.0165, 0.0290)]
    thumb = blend(stick((-0.022, 0.002, -0.008), (-0.018, -0.016, -0.028), 0.0120, 0.0112), stick((-0.018, -0.016, -0.028), (0.010, -0.024, -0.034), 0.0112, 0.0100), k=0.004)
    return blend(blend(palm, *up, *down, k=0.005), thumb, k=0.005)


if __name__ == "__main__":
    save("hand", cloth([piece(hand(), 0.0050, 280, 0, smooth_n=0.004)], reach=0.03), "limb")
    side = lambda P, N: smooth(0.15, 0.6, -N[:, 2]) * smooth(0.030, 0.012, P[:, 1])  # the lighter palm
    save("hand_open", cloth([piece(hand_open(), 0.0045, 400, 0, smooth_n=0.004, b=side)], reach=0.025), "limb")
    save("hand_grip", cloth([piece(hand_grip(), 0.0045, 380, 0, smooth_n=0.004)], reach=0.025), "limb")
    save("hand_peace", flipx(cloth([piece(hand_peace(), 0.0045, 380, 0, smooth_n=0.004)], reach=0.025)), "limb")  # held up, palm to the front: the thumb is inside
