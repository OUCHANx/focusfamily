"""Bags on the back.   python tools/blender/folk/bags.py <parts folder> [back_bag …]
How they lie on every top: common/straps.py."""
import os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common.straps import *
from common.hat import star_line, soft_star, button


def seam(q, at, w=0.012, much=0.14):
    """a sewn line along v"""
    return much * bell(q.v - at, w)


def light(m, q):
    """the simple shape has few corners: they look up a little, so that it is as light as the lid of the real one"""
    return unit(m + np.array([0, 0.55, 0]) * st(0.1, 0.5, q.v)[..., None])


def star(lay, ro, thick, col=1, up=90, bones=trunk, far=None, name="star"):
    line_ = star_line(ro, ro * 0.54, cut=0.2, up=up)
    return Sheet(button(line_, thick, lay, 0.5), (len(line_), 3), far, col=col, steps=[0, 0.3, 0.45, 1], shade=lambda q: np.where(q.v < 0.3, 0.86, 1.02 + 0.06 * st(0.6, 1, q.v)), bones=bones, name=name)


def strap_way(k, top=(0.052, 0.920, 0.095), low=()):
    """where a strap runs, k = 1 the right one. top: its upper end on the back; low: more places at its lower end"""
    return [(k * x, y, z) for x, y, z in (top, (0.060, 1.02, 0.095), (0.078, 1.10, 0.060), (0.088, 1.125, 0.0), (0.096, 1.07, -0.065), (0.099, 0.995, -0.097), (0.105, 0.925, -0.092), (0.117, 0.866, -0.066), (0.129, 0.826, -0.020), (0.129, 0.810, 0.025), (0.113, 0.806, 0.060), (0.084, 0.804, 0.088), *low)]


# where a flat strap has its corners: close together where it bends over the shoulder and round the side
SPARE = [0, 0.08, 0.14, 0.19, 0.235, 0.275, 0.31, 0.345, 0.375, 0.405, 0.435, 0.47, 0.52, 0.58, 0.645, 0.70, 0.75, 0.81, 0.875, 0.94, 1]
MANY = [0, 0.063, 0.106, 0.144, 0.187, 0.23, 0.264, 0.297, 0.326, 0.355, 0.383, 0.414, 0.454, 0.5, 0.546, 0.599, 0.649, 0.698, 0.742, 0.782, 0.825, 0.868, 0.907, 0.95, 1]


def straps(col=0, slider=1, shade=0.95, thick=0.0055, far=AFAR, near=(4, 18), steps=None, lift=0.0026, **way):
    """the two straps of whatever is carried on the back: from its top over the shoulders, under the arms and back to its lower corners"""
    out = []
    for k in (1, -1):
        out.append(strap(strap_way(k, **way), 0.034, thick, near=near, far=far, steps=steps, fine=0.8, lift=lambda v: (lift + 0.0028 * st(0.02, 0.12, v) * st(0.27, 0.19, v)) * (0.5 + 0.5 * st(0.80, 0.66, v)), col=lambda q: np.where(np.abs(q.v - 0.675) < 0.013, slider, col), shade=lambda q: shade - 0.16 * bell(q.v - 0.655, 0.006) - 0.16 * bell(q.v - 0.695, 0.006)))
    return out


def back_rucksack(folder):
    """A round rucksack: a soft lid over the upper half with a star button, a pocket with a light edge in front, two straps with a slider, a loop on top."""
    bag = Bag(0.112, 0.143, 0.797, lambda b: 0.048 + 0.026 * st(0.140, 0.0, b), top=2.5, low=3.2, narrow=0.10, hard=2.7)
    edge = lambda x: -0.012 - 0.026 * (1 - x * x)
    pocket = Bag(0.076, 0.044, bag.y0 - 0.086, lambda b: 0.022, top=3.2, low=3.4, hard=3.2, start=0.008, base=lambda a, b: bag.high(a, b - 0.086))
    out = [
        Sheet(bag.f, None, (8, 3), bones=trunk, shade=lambda q: 1.02 - 0.2 * st(0.3, 0, q.v), name="far body", fine=0.3, bend=light),
        Sheet(bag.f, (20, 6), None, half=True, bones=trunk, steps=[0, 0.17, 0.34, 0.5, 0.68, 0.85, 1], shade=lambda q: 1.0 - 0.24 * st(0.30, 0, q.v) - 0.20 * st(0.15, 0.05, q.v) - 0.16 * st(-0.075, -0.045, q.y - bag.y0) * (q.v > 0.3) - 0.10 * st(0.70, 0.655, q.y), name="body"),
        Sheet(bag.lid(edge), (14, 6), None, half=True, bones=trunk, steps=[0, 0.16, 0.34, 0.55, 0.78, 0.93, 1], shade=lambda q: 1.05 - 0.20 * st(0.16, 0, q.v) - seam(q, 0.83, 0.014) - 0.2 * st(0.94, 1, q.v), name="lid"),
        Sheet(pocket.f, (14, 4), None, half=True, bones=trunk, steps=[0, 0.22, 0.42, 0.7, 1], col=lambda q: np.where((np.abs(q.v - 0.40) < 0.045) & (q.y > pocket.y0 + 0.012), 1, 0), shade=lambda q: 1.03 - 0.26 * st(0.24, 0, q.v) - 0.10 * bell(q.v - 0.52, 0.03) * (q.y > pocket.y0 + 0.008), name="pocket"),
        star(bag.spot(0, edge(0) + 0.012, 0.0055), 0.0165, 0.006, far=(5, 1)),
        arc([(-0.027, 0.925, 0.120), (-0.022, 0.946, 0.126), (0, 0.956, 0.129), (0.022, 0.946, 0.126), (0.027, 0.925, 0.120)], 0.016, 0.009, near=(4, 6), shade=0.9),
    ]
    out += straps(near=(3, 24), steps=MANY)
    save(folder, "back_rucksack", out, ["own", "acc", None])


def back_bag(folder):
    """A satchel behind the left hip: a flap with round corners, a light edge and a star on it; its strap goes over the right shoulder and across the breast."""
    a = math.radians(-62)
    bag = Bag(0.098, 0.072, 0.705, lambda b: 0.050 + 0 * b, top=4.2, low=4.0, hard=3.4, turn_=a, reach=0.03, tilt=4)
    edge = lambda x: -0.036 + 0.026 * (1 - np.sqrt(np.clip(1 - np.clip((np.abs(x) - 0.72) / 0.28, 0, 1) ** 2, 0, 1)))
    out = [
        Sheet(bag.f, None, (8, 3), bones=trunk, shade=lambda q: 1.0 - 0.2 * st(0.3, 0, q.v), name="far body", fine=0.3, bend=light),
        Sheet(bag.f, (18, 5), None, half=True, bones=trunk, steps=[0, 0.2, 0.4, 0.55, 0.75, 1], shade=lambda q: 0.96 - 0.22 * st(0.30, 0, q.v) - 0.14 * st(0.665, 0.69, q.y) * (q.v > 0.3), name="body"),
        Sheet(bag.lid(edge, thick=0.0060, side=0.90), (16, 6), None, half=True, bones=trunk, steps=[0, 0.16, 0.34, 0.55, 0.78, 0.93, 1], col=lambda q: np.where(q.v > 0.90, 1, 0), shade=lambda q: 1.04 - 0.18 * st(0.16, 0, q.v) - seam(q, 0.80, 0.012) - 0.12 * st(0.94, 1, q.v), name="flap"),
        star(bag.spot(0, edge(0) + 0.020, 0.0060), 0.0165, 0.006, far=(5, 1)),
    ]
    p = lambda x, b: bag.place(np.array(x), np.array(b), np.array(level(x, bag.y0 + b, a)))
    way = [p(0.058, 0.035), p(0.060, 0.085), (0.010, 0.905, 0.105), (0.050, 1.010, 0.100), (0.080, 1.095, 0.062), (0.090, 1.127, 0.0), (0.075, 1.075, -0.068), (0.030, 0.985, -0.115), (-0.040, 0.895, -0.112), (-0.110, 0.815, -0.070), (-0.145, 0.770, -0.005), p(-0.066, 0.035)]
    out.append(strap(way, 0.030, 0.005, near=(4, 26), far=np.linspace(0, 1, 13), fine=0.8, lift=0.0030, shade=lambda q: 0.94))
    save(folder, "back_bag", out, ["own", "acc", None])


def ball(at, rx, ry, rz, near, far=None, col=0, shade=1.0, name="ball", way=(0, 0, 1), fine=1.0):
    """a soft round body: v from its back to its front (way), u round it (0 below, .25 right, .5 top)"""
    n = unit(np.asarray(way, float))
    x = unit(np.cross([0, 1, 0], n))
    y = np.cross(n, x)

    def f(u, v):
        u, v = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float))
        a, b = (u - 0.25) * TAU, (v - 0.5) * math.pi
        r = np.maximum(np.cos(b), 0)
        return np.asarray(at, float) + (rx * r * np.cos(a))[..., None] * x + (ry * r * np.sin(a))[..., None] * y + (rz * np.sin(b))[..., None] * n

    return Sheet(f, near, far, col=col, shade=shade, bones=trunk, name=name, fine=fine)


def back_frog(folder):
    """A round frog as a rucksack: two eyes on top, one of them winks, rosy cheeks, a light belly; its wide smile is the zip; small feet."""
    bag = Bag(0.112, 0.098, 0.776, lambda b: 0.058 + 0.012 * st(0.06, -0.04, b), top=2.3, low=2.6, narrow=0.04, hard=2.3)
    y0 = bag.y0
    # the face in metres: x to the right for whoever looks at it from behind, y up from the middle of the bag
    smile = lambda x: -0.006 + 9.0 * x**2 * (1 - 14 * x**2)
    zip_ = lambda q: np.abs(q.y - y0 - smile(q.x)) - 0.0026
    ends = lambda q: np.hypot(np.abs(q.x) - 0.060, q.y - y0 - smile(0.060)) - 0.0046
    cheek = lambda q: np.hypot((np.abs(q.x) - 0.074) / 1.25, q.y - y0 - 0.001) - 0.0118
    belly = lambda q: (np.abs(q.x) / 0.066) ** 2.4 + (np.abs(q.y - y0 + 0.070) / 0.047) ** 2.4 - 1
    front = lambda q: q.v > 0.32
    nose = lambda q: np.hypot(np.abs(q.x) - 0.0085, q.y - y0 - 0.031) - 0.0024

    def col(q):
        dark = ((zip_(q) < 0) & (np.abs(q.x) < 0.060)) | (ends(q) < 0) | (nose(q) < 0)
        return np.where(front(q), np.where(dark, 3, np.where(cheek(q) < 0, 1, np.where((belly(q) < 0) & (q.y < y0 + smile(q.x) - 0.018), 2, 0))), 0)

    def shade(q):
        s = 1.02 - 0.24 * st(0.30, 0, q.v) + 0.03 * st(-0.05, 0.08, q.y - y0)
        return s - front(q) * (0.10 * bell(belly(q), 0.10) * (q.y < y0 - 0.02) + 0.10 * bell(zip_(q) - 0.0022, 0.0016) * (np.abs(q.x) < 0.062)) + 0.10 * front(q) * (np.mod(q.x, 0.0072) < 0.0036) * (zip_(q) < -0.0004)

    out = [Sheet(bag.f, (22, 7), (10, 2), half=True, bones=trunk, steps=[0, 0.15, 0.3, 0.46, 0.62, 0.78, 0.9, 1], col=col, shade=shade, name="body", fine=1.2)]
    # from afar: a mouth
    mouth = lambda u, v: bag.place((np.asarray(u, float) - 0.5) * 0.124, smile((np.asarray(u, float) - 0.5) * 0.124) + (np.asarray(v, float) - 0.5) * 0.013, bag.high((np.asarray(u, float) - 0.5) * 0.124, smile((np.asarray(u, float) - 0.5) * 0.124)) + 0.007)
    out.append(Sheet(mouth, None, (4, 1), col=3, out=0, bones=trunk, name="mouth", fine=0.2))
    for k in (1, -1):
        # k = 1: her right, for whoever stands behind her it is the right eye: it winks
        x, y, z = k * 0.058, y0 + 0.088, 0.137
        way = unit(np.array([k * 0.16, 0.22, 0.96]))
        out.append(ball((x, y, z), 0.035, 0.034, 0.034, None, (6, 2), col=lambda q: np.where(q.v > 0.72, 3, 0), name="far eye", way=way, fine=0.3))
        eye = ball((x, y, z), 0.034, 0.033, 0.031, (14, 6), None, name="eye", way=way, fine=1.55)
        n, sx = way, unit(np.cross([0, 1, 0], way))
        sy = np.cross(n, sx)

        def on(q, at=np.array([x, y, z]), sx=sx, sy=sy, n=n):
            p = q.P - at
            return p @ sx, p @ sy, p @ n

        if k < 0:

            def ec(q, on=on):
                a, b, c = on(q)
                white, pupil, light = np.hypot(a, b) < 0.0250, np.hypot(a - 0.0012, b - 0.0008) < 0.0172, np.hypot(a + 0.0052, b - 0.0070) < 0.0062
                return np.where((c > 0) & white, np.where(light, 2, np.where(pupil, 3, 2)), 0)

        else:

            def ec(q, on=on):
                a, b, c = on(q)
                arc = np.abs(np.hypot(a, b + 0.010) - 0.0170) < 0.0026
                return np.where((c > 0) & arc & (b > -0.004), 3, 0)

        eye.col = ec
        eye.shade = lambda q, on=on: 1.03 - 0.14 * st(0.012, -0.026, q.y - y) - 0.10 * bell(np.hypot(on(q)[0], on(q)[1]) - 0.0264, 0.0014) * (k < 0)
        out.append(eye)
        # little feet
        out.append(ball((k * 0.062, y0 - 0.092, 0.150), 0.027, 0.0155, 0.026, (7, 4), None, name="foot", way=(k * 0.25, -0.1, 1), shade=lambda q: 0.98 - 0.10 * st(y0 - 0.092, y0 - 0.104, q.y), fine=0.8))
    out += straps(slider=1, shade=0.92, near=(3, 20), steps=SPARE, lift=0.0030, top=(0.050, 0.846, 0.100))
    save(folder, "back_frog", out, ["own", "acc", "acc2"], rest="#3c5a44")


def back_oxygen(folder):
    """A pack for a walk among the stars: two round bottles with bands, a dial that smiles, a hose on the right strap, two straps."""
    y0, y1, z, r = 0.694, 0.935, 0.160, 0.0415
    # a bottle from below: how thick, how high
    p = np.array([(0.003, y0 - 0.025), (0.026, y0 - 0.018), (0.0385, y0 - 0.001), (r, y0 + 0.020), (r, y1 - 0.022), (0.0385, y1), (0.026, y1 + 0.016), (0.0135, y1 + 0.022), (0.0135, y1 + 0.039), (0.0003, y1 + 0.043)])
    w = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
    w /= w[-1]
    band = lambda y: np.minimum(np.abs(y - (y0 + 0.052)), np.abs(y - (y1 - 0.048))) - 0.0105

    def bottle(k):
        # its side towards the back is open: nobody sees it
        def f(u, v):
            u, v = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float))
            q, y = np.interp(v, w, p[:, 0]), np.interp(v, w, p[:, 1])
            a = (u - 0.5) * np.radians(286 + 74 * st(y1 - 0.004, y1 + 0.016, y))
            return np.stack([k * 0.0455 + q * np.sin(a), y, z + q * np.cos(a)], -1)

        def shade(q):
            e = band(q.y)
            s = 1.0 - 0.13 * bell(np.abs(e) - 0.0015, 0.0016) * (e > 0) - 0.14 * bell(q.y - (y1 + 0.020), 0.004) - 0.10 * st(y0 + 0.01, y0 - 0.02, q.y) - 0.16 * bell(q.x, 0.012)
            return s + 0.08 * bell(q.x - k * 0.0455 + 0.012, 0.0040) * (q.z > z) * st(y0 + 0.02, y0 + 0.04, q.y) * st(y1 - 0.002, y1 - 0.020, q.y)

        return Sheet(f, (9, 0), None, col=lambda q: np.where(q.y > y1 + 0.0215, 2, np.where(band(q.y) < 0, 1, 0)), shade=shade, bones=trunk, steps=w, name="bottle", fine=1.1)

    # from afar: a line of corners has one colour, so a band has two lines at each edge
    ys = [y0 - 0.014, 0.800, 0.800, 0.842, 0.842, y1 - 0.004, y1 + 0.036]
    rs = [0.030, r, r, r, r, 0.036, 0.009]

    def small(k):
        def f(u, v):
            u, v = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float) * 6)
            a, q = (u - 0.5) * math.radians(300), np.interp(v, range(7), rs)
            return np.stack([k * 0.0455 + q * np.sin(a), np.interp(v, range(7), ys), z + q * np.cos(a)], -1)

        return Sheet(f, None, (4, 6), half=True, col=lambda q: np.array([0, 0, 1, 1, 0, 0, 2])[np.round(q.v * 6).astype(int)], bones=trunk, name="far bottle", fine=0.5)

    out = [bottle(1), bottle(-1), small(1), small(-1)]
    # the plate that carries both
    plate = Bag(0.082, 0.112, 0.815, lambda b: 0.030, top=4.0, low=4.0, hard=5.0, start=0.004)
    out.append(Sheet(plate.f, (8, 2), None, half=True, steps=[0, 0.4, 1], shade=lambda q: 0.80 - 0.12 * st(0.3, 0, q.v), bones=trunk, name="plate", fine=0.4))
    # the dial between them: a rim and, laid out flat so that its face is not bent, the disc
    c, R = np.array([0.0, 0.815, z + 0.034]), 0.0258
    a = np.linspace(0, TAU, 11, endpoint=False)
    lay_ = lambda i, j, k: c + np.stack([np.asarray(i), np.asarray(j), np.asarray(k)], -1)

    def disc(u, v):
        y = R * np.sin((np.asarray(v, float) - 0.5) * math.pi)
        return lay_((np.asarray(u, float) - 0.5) * 2 * np.sqrt(np.maximum(R * R - y * y, 0)), y, 0.0148 + 0 * y)

    def face(q):
        x, y = q.x - c[0], q.y - c[1]
        eyes = np.hypot(np.abs(x) - 0.0092, (y - 0.0055) / 1.35) < 0.0031
        smile = (np.abs(np.hypot(x, y - 0.0015) - 0.0125) < 0.0017) & (y < -0.0040)
        return np.where(eyes | smile, 2, 3)

    out.append(Sheet(button(np.stack([0.031 * np.cos(a), 0.031 * np.sin(a)], 1), 0.015, lay_, 0.12), (11, 3), (6, 1), col=2, steps=[0, 0.3, 0.45, 0.6], shade=lambda q: np.where(q.v < 0.3, 0.84, 1.03), bones=trunk, name="rim", fine=0.7))
    out.append(Sheet(disc, (2, 8), None, out=0, col=face, shade=lambda q: 1.03 - 0.12 * bell(np.hypot(q.x - c[0], q.y - c[1]) - R, 0.0016), bones=trunk, name="dial", fine=1.9))
    # a pipe from bottle to bottle; the hose goes from the right one to its strap and into it on the shoulder: under a hood and under hair there is room for it
    out.append(arc([(-0.0455, y1 + 0.030, z + 0.004), (-0.022, y1 + 0.036, z + 0.020), (0.022, y1 + 0.036, z + 0.020), (0.0455, y1 + 0.030, z + 0.004)], 0.011, 0.011, near=(4, 4), col=1, up=(0, 1, 0), name="pipe"))
    # on the inner edge of the strap over the shoulder (nearer to the neck it would come out inside a hood), one width all the way, into a round clip on the strap in front
    at = line(strap_way(1, low=((0.056, 0.804, 0.108),)))

    def by(v, off, d):
        t, w_ = at(np.array(v))
        T = unit(lay(*at(np.array(v + 2e-3))) - lay(*at(np.array(v - 2e-3))))
        N = unit(np.cross(lay(t + 0.05, w_) - lay(t - 0.05, w_), lay(t, w_ + 0.15) - lay(t, w_ - 0.15)))
        t2, s2, _ = where(lay(t, w_) - np.cross(T, N) * off)
        return lay(t2, s2, d)

    on = [by(v, off, d) for v, off, d in ((0.17, 0.0160, 0.0080), (0.22, 0.0085, 0.0088), (0.27, 0.0070, 0.0085), (0.32, 0.0075, 0.0085), (0.37, 0.0090, 0.0095), (0.42, 0.0075, 0.0110), (0.475, 0.0020, 0.0130))]
    hose = arc([(0.0455, y1 + 0.036, z), (0.0470, 0.993, z - 0.004), (0.0500, 1.013, 0.139), *on], 0.0135, 0.0135, near=(4, 16), up=(1, 0, 0), name="hose", shade=lambda q: 1.0 - 0.18 * (np.mod(q.v * 26, 1) < 0.40))
    hose.col = 2
    out.append(hose)
    mid = by(0.482, 0.0, 0.0085)
    along = unit(by(0.462, 0.0, 0.0060) - by(0.502, 0.0, 0.0060))
    out_ = unit(by(0.482, 0.0, 0.03) - mid)
    out_ = unit(out_ - along * (out_ @ along))
    side = np.cross(along, out_)
    clip_ = lambda i, j, k: mid + np.asarray(i)[..., None] * side + np.asarray(j)[..., None] * along + np.asarray(k)[..., None] * out_
    a = np.linspace(0, TAU, 10, endpoint=False)
    out.append(Sheet(button(np.stack([0.0150 * np.cos(a), 0.0150 * np.sin(a)], 1), 0.0115, clip_, 0.35), (10, 3), None, col=1, steps=[0, 0.3, 0.45, 1], shade=lambda q: np.where(q.v < 0.3, 0.84, 1.03), bones=trunk, name="clip", fine=0.8))
    save(folder, "back_oxygen", out + straps(slider=1, shade=0.86, near=(3, 20), steps=SPARE, lift=0.0030, low=((0.056, 0.804, 0.108),)), ["own", "acc", "acc2"], rest="#fffdf6")


MAKE = {"back_bag": back_bag, "back_rucksack": back_rucksack, "back_frog": back_frog, "back_oxygen": back_oxygen}
if __name__ == "__main__":
    run(MAKE)
