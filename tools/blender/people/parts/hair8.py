# A big soft cloud of small curls.
from waves import *

E8 = blend(egg((0, 0.086, 0.036), (0.366, 0.330, 0.372)), egg((0, -0.050, 0.110), (0.330, 0.190, 0.250)), k=0.10)  # the cloud without its curls


def puff(c, n, r, h, phase, no, env=E8, seg=9, rings=((0.42, 0.93), (0.76, 0.66), (1.0, 0.02))):
    """A curl of the cloud: a round cushion on the point c, n = outwards. The channels are laid so that the material draws the turn of the curl on it (across = way from its middle, along = round it)."""
    up = np.array([0, 1.0, -0.25])
    t = nrm(up - (up @ n) * n)
    b = np.cross(n, t)
    A = np.linspace(0, 2 * math.pi, seg, endpoint=False) + phase
    P, U, S_ = [c + n * h], [0.50], [0.30]  # across: .5 in the middle, 1 at the rim, so the material makes a soft round of it
    for k, (q, z) in enumerate(rings):
        for a in A + k * math.pi / seg:
            w = 1 + 0.07 * math.cos(2 * a + phase)
            P.append(c + (t * math.cos(a) + b * math.sin(a)) * r * q * w + n * h * z)
            U.append(0.5 + 0.5 * q**1.5)
            S_.append(0.30 - 0.05 * q * math.cos(a - 0.35))
    T = [(0, 1 + i, 1 + (i + 1) % seg) for i in range(seg)]
    for k in range(len(rings) - 1):
        o, u = 1 + k * seg, 1 + (k + 1) * seg
        for i in range(seg):
            j = (i + 1) % seg
            T += [(o + i, u + i, o + j), (o + j, u + i, u + j)]
    P, T = np.array(P), np.array(T)
    P = P + grad(SK, P) * np.clip(-0.002 - SK.f(P.astype(F)), 0, None)[:, None]  # the rim stays out of the head
    m = {"p": P, "t": T, "c": np.stack([np.ones(len(P)), np.array(U), np.array(S_), np.full(len(P), no)], 1), "in": np.zeros(len(P))}
    m = outward(m, np.tile(n, (len(P), 1)))
    round_ = nrm(P - (c - n * r * 0.35))
    m["n"] = nrm(nrm(m["n"] * 0.15 + round_ * 0.85) * 0.68 + big(P) * 0.32)
    return m


def strands_():
    """Cushions of three sizes from the forehead to the neck, small ones at the edge of the face; between them little curls that break the outline, one of them on the forehead."""
    L = []
    add = adder(L, 8)
    R = rnds(88)
    low = lambda p: 64 + 62 * smooth(24, 120, turned(p))  # hairline, degrees from the top
    L.append(cap(lambda p: low(p) - 3, E8, -0.052, spokes=26, rings=8, top=-0.050))
    C, N = [], 3000
    for i in range(N):  # even places on a ball
        y = 1 - 2 * (i + 0.5) / N
        th, phi = math.degrees(math.acos(y)), math.degrees(i * math.pi * (3 - 5**0.5)) % 360
        if th < low(phi) + 2:
            C.append((phi, th))
    keep = []
    for most in (0.122, 0.088, 0.060):  # large ones first, smaller ones into what is left
        for phi, th in sorted(C, key=lambda q: R()):
            edge = low(phi) - th
            r = most
            if (r > 0.083 and edge < 16 and turned(phi) < 110) or (r > 0.10 and edge < 24):
                continue
            p = s(phi, th, 0, E8)
            if all(np.linalg.norm(p - q) > 0.67 * (r + rr) for q, rr, _ in keep):
                keep.append((p, r, edge))
    for i, (p, r, edge) in enumerate(keep):
        n = grad(E8, p[None])[0]
        L.append(puff(p - n * r * 0.40, n, r * 1.24, r * 0.98, R(0, 6.28), R(), seg=8 if r < 0.07 else 11 if r < 0.1 else 15, rings=((0.36, 0.95), (0.68, 0.75), (0.90, 0.36), (1.0, 0.0)) if r > 0.07 else ((0.42, 0.93), (0.76, 0.66), (1.0, 0.02))))
    # on the forehead
    for pts, w in (
        ([(8, 60, 0.036), (3, 73, 0.026), (8, 86, 0.012), (18, 88, 0.012), (19, 80, 0.020), (13, 78, 0.026)], 0.019),
        ([(-30, 62, 0.030), (-37, 75, 0.020), (-33, 86, 0.010), (-26, 84, 0.014), (-27, 78, 0.020)], 0.015),
    ):
        add([s(p, t, o + 0.012) for p, t, o in pts], blade(w, 0.6, 0.35, 1.7, 1.0), 0.013, n=13, under_from=0.1, soft=0.02, R=0.2)
    return L


def dark(m, L):
    """The ground between the curls takes no light."""
    m["c"][: len(L[0]["p"]), 0] = 0.30


if __name__ == "__main__":
    save_high("hair8", strands_(), -0.004, after=dark)
