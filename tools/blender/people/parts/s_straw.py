# むぎわら帽子: braided rings, a wide brim with a soft wave, a ribbon whose ends hang down behind, a small sunflower.
from s_tools import *
from ornaments import bow_loop, bow_tail

EDGE = hat_edge(front=0.205, back=0.075)


def straw():
    n, d = EDGE
    form = blend(grow(HATFORM, 0.020), egg((0, 0.215, 0.026), (0.300, 0.185, 0.312)), k=0.03)
    M = [dome(form, EDGE, up=0.050, n=30, rows=5, smooth_n=0.010)]
    # brim: wave = lower at the sides, a little up in front and behind
    prof_ = [(0.0, 0.016), (-0.006, 0.090), (-0.020, 0.165)]
    w = lambda A, i: ((0, 0.35, 1.0)[i] * (0.016 * np.cos(2 * A) + 0.007 * np.sin(5 * A + 0.6)), (0, 0.4, 1)[i] * 0.008 * np.cos(3 * A))
    M += [band(EDGE, prof_[::-1], n=32, zone=0, wave=lambda A, i: w(A, 2 - i), crease=200)]
    low = [(h - 0.012, o) for h, o in prof_]
    M += [band(EDGE, low, n=32, zone=2, wave=w, crease=200)]
    M += [band(EDGE, [(-0.032, 0.165), (-0.020, 0.1665)], n=32, zone=3, wave=lambda A, i: w(A, 2), crease=200)]
    # the braid: lines round brim and crown
    for h, o in ((-0.003, 0.066), (-0.012, 0.118)):
        t = (o - 0.016) / 0.149
        f = lambda A, i, t=t: ((0.35 * t / 0.5 if t < 0.5 else 0.35 + 0.65 * (t - 0.5) / 0.5) * (0.016 * np.cos(2 * A) + 0.007 * np.sin(5 * A + 0.6)), 0)
        M += [band(EDGE, [(h + 0.0025, o + 0.0035), (h + 0.0025, o - 0.0035)], n=28, zone=2, wave=f, crease=200)]
    for h in (0.130,):
        M += [dome(grow(form, 0.0025), EDGE, up=h, low=0.007, n=24, rows=1, zone=2, tuck=0.999)]
    # ribbon with a bow behind
    M += [band(EDGE, [(0.002, 0.026), (0.030, 0.0285), (0.062, 0.021)], n=26, zone=13, crease=200, form=grow(HATFORM, 0.004))]
    P, D = cross(grow(HATFORM, 0.032), EDGE, 0.034, 36)
    c, o = P[0], D[0]
    T = np.stack([-np.cross(n, o), n, -o], 1)
    T = T if np.linalg.det(T) > 0 else T * [-1, 1, 1]
    for s in (1, -1):
        L = bow_loop(5, 7) if s > 0 else flipx(bow_loop(5, 7))
        L["c"][:, 1] = 13 / 15
        M.append(put(L, T=T, d=c + o * 0.004, s=0.86))
    for a in (24, -18):
        for m in bow_tail(a):
            m["c"][:, 1] = 13 / 15
            M.append(put(m, T=T @ rot(38, 0, 0), d=c + o * 0.014, s=1.45))
    M.append(put(piece(egg((0, 0, 0), (0.017, 0.020, 0.018)), 0.007, 28, 13), T=T, d=c + o * 0.006))
    # sunflower at the side of the forehead
    i = int(np.argmin(np.abs(np.arctan2(P[:, 0], -P[:, 2]) + 0.62)))
    c, o = P[i] + n * 0.026 + D[i] * 0.010, nrm(D[i] + n * 0.25)
    y = nrm(n - o * (n @ o))
    T = np.stack([np.cross(y, o), y, o], 1)
    q = 9
    pet = []
    for k in range(q):
        a = 2 * math.pi * k / q
        u, v = np.array([math.cos(a), math.sin(a), 0]), np.array([-math.sin(a), math.cos(a), 0])
        G = np.array([[u * 0.016], [u * 0.046 + v * 0.0185 + [0, 0, 0.008]], [u * 0.074 + [0, 0, 0.002]], [u * 0.046 - v * 0.0185 + [0, 0, 0.008]]]).reshape(4, 3)
        pet.append({"p": G, "n": np.tile([0, 0, 1.0], (4, 1)), "t": np.array([[0, 1, 2], [0, 2, 3]]), "c": np.tile([1, 6 / 15, 0, 0], (4, 1))})
    for m in pet:
        m = outward(m, np.tile([0, 0, 1.0], (4, 1)))
        M.append(lit(put(m, T=T, d=c + o * 0.004)))
    M.append(put(spin([(0.0265, -0.004), (0.026, 0.006), (0.016, 0.015), (0.0, 0.018)], 10, 12), T=T @ rot(90, 0, 0), d=c + o * 0.004))
    return M


if __name__ == "__main__":
    save_hat("hat_straw", straw(), EDGE)
