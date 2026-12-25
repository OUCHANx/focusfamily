# ともる: the little star that came down to the town, .40 m high. It stands on y 0 (the app lifts it: it floats), looks to -z, x 0 is its middle. Metres of the app.
# tomoru = body, boots, scarf. Its face is a second small part, one for each mood (tomoru_happy, _cheer, _sleepy, _think): flat drawings on the star, sharp at every size, no picture.
from s_tools import *

U = 0.40 / 116  # one unit of the drawing in js/tomoru.js


def pillow(poly2, r, d):
    from clay import poly

    g, lo, hi = poly(poly2, d)
    return Shape(lambda P: np.sqrt(np.maximum(g(P[:, :2]) + r, 0) ** 2 + (P[:, 2] * 1.0) ** 2) - r, (lo[0], lo[1], -r), (hi[0], hi[1], r))


STAR = pillow([(math.cos(math.radians(90 + 36 * i)) * 39 * U * (0.63 if i % 2 else 1), 61 * U + math.sin(math.radians(90 + 36 * i)) * 39 * U * (0.63 if i % 2 else 1)) for i in range(10)], 0.078, 12.5 * U)
STAR = blend(STAR, egg((0, 59 * U, 0), (0.106, 0.098, 0.092)), k=0.04)


def body():
    M = [piece(STAR, 0.011, 470, 0, smooth_n=0.012)]
    base_ = M[0]
    # light on the upper point, a sewn-on moon behind
    M += [lit(strip(STAR, [(-0.030, 0.352, -0.05), (-0.044, 0.330, -0.06), (-0.052, 0.306, -0.07)], [0.004, 0.009, 0.004], 1, 0.003, segs=5))]
    a = np.radians(np.linspace(48, 312, 12))
    moon = np.vstack([np.stack([np.cos(a) * 0.036, np.sin(a) * 0.036], 1), [(math.cos(t) * 0.029 + 0.017, math.sin(t) * 0.029) for t in np.radians(np.linspace(292, 68, 9))]])
    M += [onto(moon @ rot(0, 0, -20)[:2, :2].T + [0, 0.225], STAR, 0.003, 3, side=1, step=0.03, on=base_)]
    # boots
    for q in (1, -1):
        S = cut(blend(stick((q * 16.5 * U, 0.052, 0.004), (q * 16.5 * U, 0.030, 0.002), 0.026, 0.030), egg((q * 17 * U, 0.024, -0.014), (0.033, 0.027, 0.045)), k=0.02), above(0.0), k=0.006)
        M += [piece(S, 0.008, 100, 13, 0, smooth_n=0.006)]
        M += [put(spin([(0.026, -0.006), (0.0315, -0.002), (0.0315, 0.006), (0.026, 0.010)], 10, 1, crease=300), d=(q * 16.5 * U, 0.052, 0.004))]
    # scarf: a thick band round the lower half, knot at the side, one end that blows away
    y = 0.117
    t = np.linspace(0, 2 * math.pi, 20, endpoint=False)
    P = np.array([(math.sin(a) * 0.2, y - 0.013 * math.cos(a) + 0.004 * math.cos(3 * a), -math.cos(a) * 0.16) for a in t])
    for _ in range(40):
        d_ = P.copy()
        d_[:, 1] = 0
        P -= nrm(d_) * np.clip(STAR.f(P.astype(F)).astype(float) - 0.006, -0.02, 0.02)[:, None] * 0.8
    k = 8
    N = nrm(P * [1, 0, 1])
    G = np.array([[p + n * (0.0165 * math.cos(b)) + np.array([0, 0.0200 * math.sin(b), 0]) for b in np.linspace(0, 2 * math.pi, k, endpoint=False)] for p, n in zip(P, N)])
    m = grid(np.concatenate([G, G[:1]]), 13, close=True)
    M += [outward(m, m["p"] - np.repeat(np.vstack([P, P[:1]]), k, 0))]
    i = int(np.argmin(np.abs(np.arctan2(P[:, 0], -P[:, 2]) - 0.62)))
    kn = P[i] + N[i] * 0.012
    M += [put(piece(egg((0, 0, 0), (0.022, 0.020, 0.017)), 0.007, 44, 13), d=kn)]
    way = [kn + [0.002, -0.010, 0], kn + [0.020, -0.038, -0.010], kn + [0.052, -0.058, -0.006], kn + [0.090, -0.056, 0.006]]
    M += [tube(way, [0.013, 0.020, 0.024, 0.021], 6, 13, segs=5, up=(0, 0.35, -1.0), flat=0.34)]
    return M


def draw(L):
    """L: [(outline, colour number, layer)] in units of the drawing -> a thin mask on the star."""
    M = []
    for p, z, k in L:
        q = np.asarray(p, float) * U * [-1, 1]  # the viewer's right is -x
        M.append(lit(onto(q, STAR, 0.0022 + 0.0014 * k, z, side=-1, step=0.022)))
    return M


def oval_(x, y, a, b, n=16):
    return disc(1.0, (0, 0), n) * [a, b] + [x, y]


def bow_(x, y, w, h, t):
    """An arc of the thickness t: h > 0 opens downwards (a laughing eye), h < 0 upwards (a closed one)."""
    u = np.linspace(-1, 1, 9)
    f = lambda k: np.stack([x + u * w, y + h * (1 - u * u) + k * t * np.sqrt(np.maximum(1 - (u * 0.94) ** 2, 0)) * 0.5], 1)
    return np.vstack([f(1), f(-1)[::-1]])


Y = 65
CHEEK = [(oval_(s * 28, Y - 11, 7.5, 4.8, 12), 14, 0) for s in (-1, 1)]
Y = 65


def mouth_(w, h, y=Y - 9.5):
    a = np.radians(np.linspace(0, -180, 11))
    p = np.vstack([[(-w, y + 0.6)], np.stack([w * np.cos(a), y + h * np.sin(a)], 1)[::-1], [(w, y + 0.6)]])
    return [(p, 4, 1), (oval_(0, y - h * 0.70, w * 0.52, h * 0.26, 10), 9, 2)]


def eye_(x, dx=0.0, dy=0.0):
    return [(oval_(x, Y, 6.6, 8.8, 18), 8, 1), (oval_(x - 2 + dx, Y + 3.6 + dy, 2.9, 3.4, 10), 1, 2), (oval_(x + 2.4 - dx * 0.8, Y - 3.8 + dy, 1.5, 1.7, 7), 1, 2)]


FACES = {
    "happy": [*eye_(-15), *eye_(15), *mouth_(7.8, 9.2)],
    "cheer": [(bow_(-15.5, Y - 3.5, 7.6, 9.0, 4.0), 8, 1), (bow_(15.5, Y - 3.5, 7.6, 9.0, 4.0), 8, 1), *mouth_(9.6, 11.0, Y - 8.5)],
    "sleepy": [(bow_(-15, Y + 1, 7.4, -5.4, 3.8), 8, 1), (bow_(15, Y + 1, 7.4, -5.4, 3.8), 8, 1), (oval_(0, Y - 13.5, 2.9, 3.3, 10), 4, 1)],
    "think": [*eye_(-15, 4.0, 1.2), *eye_(15, 4.0, 1.2), (bow_(-15, Y + 12.5, 5.2, 1.6, 2.8), 8, 1), (bow_(16, Y + 15.5, 5.4, 2.6, 2.8), 8, 1), (bow_(4.0, Y - 11.5, 4.4, -2.0, 3.2), 4, 1)],
}

if __name__ == "__main__":
    def out(name, m):
        save(name, {**m, "p": m["p"] / K}, "limb", ff_face=[f"tomoru_{k}" for k in FACES]) if name == "tomoru" else save(name, {**m, "p": m["p"] / K}, "limb")

    out("tomoru", cloth(body(), reach=0.05))
    for k, L in FACES.items():
        out("tomoru_" + k, cloth(draw(L + CHEEK), reach=0.004))
