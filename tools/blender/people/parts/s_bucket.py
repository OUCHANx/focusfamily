# バケットハット: firm crown, soft brim that comes down all round, three rows of stitching, a leaf badge with a ladybird on it.
from s_tools import *

EDGE = hat_edge(front=0.225, back=0.075)


def bucket():
    n, d = EDGE
    form = blend(grow(HATFORM, 0.020), Shape(lambda P: ((np.abs((P - [0, 0.12, 0.026]) / [0.330, 0.268, 0.344]) ** 3.0).sum(1) ** (1 / 3.0) - 1) * 0.268, (-0.34, -0.15, -0.34), (0.34, 0.40, 0.38)), k=0.03)
    M = [dome(form, EDGE, up=-0.002, n=34, rows=7, smooth_n=0.012)]
    P0, D = cross(form, EDGE, 0.0, 34)
    W = lambda A, i: ((0, 0.3, 1.0)[i] * 0.010 * np.cos(2 * A), (0, 0.4, 1.0)[i] * (0.006 * np.cos(3 * A + 0.5)))
    up_ = [(0.0, 0.002), (-0.036, 0.042), (-0.080, 0.078)]
    M += [band(EDGE, up_[::-1], n=34, zone=0, wave=lambda A, i: W(A, 2 - i), crease=300, form=form)]
    M += [band(EDGE, [(h - 0.010, o - 0.004) for h, o in up_], n=34, zone=3, wave=W, crease=300, form=form)]
    M += [band(EDGE, [(-0.090, 0.075), (-0.080, 0.079)], n=34, zone=2, wave=lambda A, i: W(A, 2), crease=300, form=form)]
    for h, o, t in ((-0.0160, 0.0215, 0.2), (-0.039, 0.0460, 0.45), (-0.059, 0.0625, 0.72)):
        w = lambda A, i, t=t: (t * 0.010 * np.cos(2 * A), t * 0.006 * np.cos(3 * A + 0.5))
        M += [band(EDGE, [(h - 0.0012, o + 0.0040), (h + 0.0020, o + 0.0005)], n=30, zone=2, wave=w, crease=300, form=form)]
    # seam round the top and down the sides
    M += [dome(grow(form, 0.0025), EDGE, up=0.138, low=0.005, n=30, rows=1, zone=2, tuck=0.999)]
    # leaf badge at the side of the forehead
    phi = math.radians(-27)
    o = nrm(np.array([math.sin(phi), 0.46, -math.cos(phi)]))
    c = C0 + o * 0.42
    for _ in range(8):
        c = c - o * form.f(c[None].astype(F))[0]
    c = c + [0, 0.006, 0]
    for _ in range(8):
        c = c - o * form.f(c[None].astype(F))[0]
    t = np.linspace(0, 1, 9)
    half_ = np.stack([0.038 * np.sin(math.pi * t**0.8) ** 0.9, -0.066 + 0.132 * t], 1)
    leaf = np.vstack([half_, half_[-2:0:-1] * [-1, 1]])
    T = np.stack([np.cross([0, 1.0, 0], o), nrm(np.array([0, 1.0, 0]) - o * o[1]), o], 1)
    T[:, 0] = np.cross(T[:, 1], T[:, 2])
    T = T @ rot(0, 0, -28)
    M += [put(piece(prism(leaf, 0.014, 0.005), 0.006, 74, 13), T=T, d=c + o * 0.003)]
    M += [lit(put(onto([(-0.0016, -0.060), (0.0016, -0.060), (0.0012, 0.046), (-0.0012, 0.046)], prism(leaf, 0.014, 0.002), 0.0015, 1, side=1, step=0.06), T=T, d=c + o * 0.003))]
    b = c + o * 0.013 + T[:, 1] * 0.006 + T[:, 0] * 0.010
    M += [put(piece(egg((0, 0, 0), (0.0125, 0.0150, 0.0085)), 0.0045, 46, 4, 5), T=T, d=b), put(piece(ball((0, 0.0145, -0.001), 0.0072), 0.004, 24, 8), T=T, d=b)]
    for x, y in ((-0.006, 0.003), (0.006, 0.003), (-0.005, -0.007), (0.005, -0.007)):
        M += [put(onto(disc(0.0026, (x, y), 5), egg((0, 0, 0), (0.0125, 0.0150, 0.0085)), 0.0008, 8, side=1, step=0.02, far=0.05), T=T, d=b)]
    return M


if __name__ == "__main__":
    save_hat("hat_bucket", bucket(), EDGE)
