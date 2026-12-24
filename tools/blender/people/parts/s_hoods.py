# ねこみみフード and レインフード: hoods that are up. The hair behind the edge disappears, fringe and side locks stay outside.
from s_tools import *

# a plane behind the fringe: over the forehead at z -.20, under the ears at z -.01
SLOPE = 3.1
_at = lambda z: 0.375 - SLOPE * (z + 0.205)
EDGE = hat_edge(front=_at(HATC[2] - HATR[2]), back=_at(HATC[2] + HATR[2]))


def form(fat=0.034, neck=0.150):
    """Head of the hood and the part that goes down to the shoulders; at the sides it lies outside of the locks."""
    a = grow(HATFORM, fat)
    b = egg((0, -0.090, 0.060), (0.338, 0.270, 0.292))
    c = stick((0, -0.200, 0.085), (0, -0.330, 0.070), neck * 1.05, neck)
    return blend(blend(a, b, k=0.08), c, k=0.05)


def rim_(R, r, zone=0, pat=0, n=6, pull=0.0):
    q = R.mean(0)
    P = R + nrm(q - R) * pull
    return tube([*P, P[0]], r, n, zone, pat, segs=len(P), ends=False, up=lambda C: C - q)


def ear(q, zone_in=13, turn=0.0):
    """A cat's ear: rounded triangle, thick below, with a hollow of another colour."""
    out = [(-0.082, -0.050), (0.082, -0.050), (0.070, 0.030), (0.016, 0.118), (-0.016, 0.118), (-0.070, 0.030)]
    B = prism(soft(np.array(out), 0.030), 0.052, 0.024)
    a = piece(B, 0.010, 110, 0, smooth_n=0.010, drop=lambda P: P[:, 1] < -0.040)
    inn = [(-0.050, -0.030), (0.050, -0.030), (0.042, 0.026), (0.009, 0.082), (-0.009, 0.082), (-0.042, 0.026)]
    b = onto(soft(np.array(inn), 0.018, 3), B, 0.003, zone_in, side=-1, step=0.03, on=a)
    return [a, b]


def cat():
    S = form()
    m, R = shell(S, EDGE, n=28, rows=8, end=2.45, power=0.9)
    M = [m, rim_(R, 0.0165, 2, 0, 5), lining(S, EDGE, zone=13)]
    T0 = tree(m)
    for q in (1, -1):
        d = nrm(np.array([q * 0.62, 0.80, -0.06]))
        h = np.array(T0.ray_cast((C0 + d * 0.9).tolist(), (-d).tolist(), 0.9)[0])
        T = rot(-6, q * -10, q * -30)
        for p in ear(q):
            M.append(put(p, T=T, d=h + d * 0.026))
    # seam from the forehead to the neck, a paw print behind
    P = [C0 + nrm(np.array([0, math.cos(a), math.sin(a)])) * 0.4 for a in np.radians(np.linspace(-18, 118, 13))]
    M += [strip(S, P, 0.0030, 2, 0.002)]
    c = np.array([0, 0.015, 0.41])
    paw = [(disc(0.034, (0, -0.016), 12, 0.82), 0.0)] + [(disc(0.0135, (x, y), 9, 1.15), 0) for x, y in ((-0.040, 0.020), (-0.0145, 0.038), (0.0145, 0.038), (0.040, 0.020))]
    for p, _ in paw:
        M += [sticker(p + [0.0, 0.0], S, c, (0, 0, -1), 0.003, zone=1, step=0.02, on=m)]
    return M


def rain():
    S = form(0.036, 0.155)
    m, R = shell(S, EDGE, n=28, rows=8, end=2.45, power=0.9)
    M = [m, rim_(R, 0.013, 2, 0, 5), lining(S, EDGE, zone=2)]
    # a peak against the rain, over the forehead
    A = np.arctan2(R[:, 0], R[:, 1] - 0.05)
    o = np.argsort(A)
    A, Q = A[o], R[o]
    t = np.radians(np.linspace(-62, 62, 13))
    P = np.stack([np.interp(t, A, Q[:, i]) for i in range(3)], 1)
    G = []
    for r in np.linspace(0, 1, 4):
        out = 0.125 * r * np.clip(np.cos(t * 90 / 64), 0, 1) ** 0.6
        G.append(P + np.stack([P[:, 0] * 0.06 * r, -0.020 * r + 0.018 * np.sin(math.pi * r) - out * 0.10, -out - 0.004], 1))
    G = np.array(G)
    up = np.stack([np.sin(t), np.cos(t), 0 * t - 0.3], 1)
    M += [outward(grid(G + up * 0.006, 0), np.tile(up, (4, 1))), outward(grid(G - up * 0.006, 2), np.tile(-up, (4, 1)))]
    M += [outward(grid(np.stack([G[-1] + up * 0.006, G[-1] + [0, 0, -0.007], G[-1] - up * 0.006]), 3), np.tile([0, 0, -1.0], (39, 1)))]
    # two buttons at the sides, a cloud with drops behind
    P = [C0 + nrm(np.array([0, math.cos(a), math.sin(a)])) * 0.4 for a in np.radians(np.linspace(-14, 40, 7))]
    M += [strip(S, P, 0.0030, 2, 0.002)]
    c = np.array([0, 0.060, 0.41])
    t = np.radians
    cloud = []
    for (x, y, r, a0, a1) in ((-0.052, -0.004, 0.026, 268, 118), (-0.018, 0.022, 0.036, 172, 48), (0.030, 0.012, 0.030, 120, 10), (0.058, -0.008, 0.022, 70, -88)):
        cloud += [(x + r * math.cos(t(a)), y + r * math.sin(t(a))) for a in np.linspace(a0, a1, 6)]
    M += [sticker(np.array(cloud) * 1.35, S, c, (0, 0, -1), 0.003, zone=1, step=0.025, on=m)]
    for x, y, z in ((-0.038, -0.062, 13), (0.004, -0.076, 14), (0.044, -0.060, 13)):
        drop = [(x + 0.0115 * math.sin(a) * (1 if math.cos(a) < 0.2 else 0.72), y + 0.014 * math.cos(a) + (0.012 if abs(a) < 0.01 else 0)) for a in np.linspace(0, 2 * math.pi, 9, endpoint=False)]
        M += [sticker(np.array(drop) * 1.35, S, c, (0, 0, -1), 0.003, zone=z, step=0.03, on=m)]
    return M


if __name__ == "__main__":
    save_hat("hat_cathood", cat(), EDGE)
    save_hat("hat_rainhood", rain(), EDGE)
