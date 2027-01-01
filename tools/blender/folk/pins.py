"""Pins for the hair.   python tools/blender/folk/pins.py <parts folder> [pin_stars …]
A pin is made round its own point 0: x to the right of whoever looks at it, y up, z out of the hair. It hangs on the bone "clip"; where that is on each hair, tools/pack-folk.mjs works out (PINS there); clip=[place without a hat, place with a hat]."""
import os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common.hat import *

CLIP = lambda q: {"clip": 1}


def raised_star(ro, ri, high, at, turn_=0, col=0, name="star"):
    """a star like a sweet: a soft edge, and from its middle a ridge into every point, one side of it lighter"""
    x0, y0, z0 = at
    line = soft_star(ro, ri, turn_)
    n = len(line)
    o = np.vstack([line, line[:1]])

    def f(u, v, o=o, n=n):
        u = np.mod(np.asarray(u, float), 1.0) * n
        i = np.minimum(u.astype(int), n - 1)
        k = (u - i)[..., None]
        p = o[i] * (1 - k) + o[i + 1] * k
        r = np.interp(v, [0, 0.35, 0.6, 1], [0.97, 1, 0.86, 0])
        z = np.interp(v, [0, 0.35, 0.6, 1], [-0.0035, high * 0.35, high * 0.75, high * 1.25])
        return np.stack([x0 + p[..., 0] * r, y0 + p[..., 1] * r, z0 + z], -1)

    def shade(q):
        p = f(q.u, q.v)  # as it lies before us, wherever it hangs later
        x, y = p[..., 0] - x0, p[..., 1] - y0
        a = np.mod(np.degrees(np.arctan2(y, x)) - 90 - turn_ + 36, 72) - 36
        l = np.hypot(x, y) / ro
        # light comes from above left: the side of a ridge that looks there is lighter
        way = np.degrees(np.arctan2(y, x)) + np.where(a > 0, 55, -55)
        k = 1.0 + 0.075 * np.cos(np.radians(way - 125)) * st(0.0, 0.10, l) * np.clip(np.abs(a) / 5, 0, 1)
        k = k + 0.07 * bell(np.hypot(x + 0.22 * ro, y - 0.24 * ro), 0.10 * ro)
        return np.where(q.v < 0.35, 0.80, k - 0.10 * bell(q.v - 0.36, 0.08))

    five = soft_star(ro * 1.02, ri, turn_)[np.arange(20) % 4 % 2 == 1]
    return Sheet(f, (n, 3), (10, 1), col=col, shade=shade, bones=CLIP, steps=[0, 0.35, 0.6, 1], farf=lambda u, v: f(u, v, np.vstack([five, five[:1]]), 10), cut=(0.35, 1), name=name)


def pin_stars(folder):
    """A big star and a small one in the second colour."""
    sheets = [
        raised_star(0.0270, 0.0140, 0.0062, (-0.006, 0.003, 0.0012), turn_=10),
        raised_star(0.0165, 0.0086, 0.0045, (0.0255, -0.0125, 0.0010), turn_=-14, col=1, name="small star"),
    ]
    save(folder, "pin_stars", sheets, ["own", "acc", None], rest="acc", size=128, clip=[0, 0])


def pin_ribbon(folder):
    """A soft bow like the one on the blouse, beside the parting at the left (with a hat: below its edge); a thin light line at its ends."""
    save(folder, "pin_ribbon", bow([0, 0.012, -0.004], [1, 0, 0], [0, 1, 0], [0, 0, 1], 0.055, 0, "bow", bones=CLIP, line=1, round_=3.2), ["own", "acc", None], rest="acc", size=128, clip=[1, 2])


def pin_earrings(folder):
    """A small ball at the ear and a star that hangs from it and looks to the front and to the side. On the side where hair covers the ear the star hangs a little deeper and before the locks: the bone "clip" moves it there (ears: 1; how far, tools/pack-folk.mjs works out for each side of each hair: lobe()). A short thread goes from the star up and inwards: between ball and star where the ear is free, into the hair where it is not."""
    sheets = []
    for side in (1, -1):
        ear = np.array([side * 0.1300, 1.2595, 0.0125])
        n = unit([side * 0.62, 0, -0.78])
        r = np.cross([0, 1, 0], n)
        ball = lambda u, v, ear=ear: ear + np.stack([np.sin(v * math.pi) * np.sin(u * TAU), np.cos(v * math.pi), np.sin(v * math.pi) * np.cos(u * TAU)], -1) * 0.0062
        sheets.append(Sheet(ball, (7, 4), None, shade=lambda q: 0.86 + 0.18 * st(0.9, 0.2, q.v), name="ball"))
        s = raised_star(0.0160, 0.0084, 0.0042, (0, 0, 0), name="star")
        lay = lambda g, ear=ear, n=n, r=r, side=side: lambda u, v: (lambda p: ear + np.array([side * 0.0035, -0.0225, -0.0005]) + p[..., :1] * r + p[..., 1:2] * np.array([0, 1.0, 0]) + p[..., 2:] * n)(g(u, v))
        # the thread: from the upper point of the star to the middle of the ball, its end a little inside of the head
        a, b = ear + np.array([side * 0.0035, -0.0105, -0.0005]), ear + np.array([side * -0.0075, 0.0015, 0.0030])
        thread = lambda u, v, a=a, b=b: a + (b - a) * v[..., None] + np.stack([np.cos(u * TAU), 0 * u, np.sin(u * TAU)], -1) * 0.0013
        sheets.append(Sheet(thread, (3, 1), None, shade=0.9, bones=CLIP, name="thread"))
        sheets.append(Sheet(lay(s.f), s.near, s.far, shade=s.shade, steps=s.steps, farf=lay(s.farf), cut=s.cut, bones=CLIP, name="star"))
    save(folder, "pin_earrings", sheets, ["own", "acc", None], rest="acc", size=128, ears=1)


MAKE = {"pin_stars": pin_stars, "pin_ribbon": pin_ribbon, "pin_earrings": pin_earrings}
if __name__ == "__main__":
    run(MAKE)
