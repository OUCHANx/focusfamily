# まほうの帽子: tall and tired, the tip bends over and carries a small moon; stars on the cloth, a band with a golden buckle, a wide soft brim.
from s_tools import *

EDGE = hat_edge(front=0.215, back=0.070)


def witch():
    n, d = EDGE
    base = grow(HATFORM, 0.022)
    # the cone: rings of the head form below, then along a bent way
    P, D = cross(base, EDGE, 0.0, 28)
    q = P.mean(0)
    r0 = np.linalg.norm(P - q, axis=1).mean() + 0.004
    way = [q, q + n * 0.090 + [0, 0, 0.004], q + n * 0.185 + [0.006, 0, 0.012], q + n * 0.290 + [0.010, 0, 0.026], q + n * 0.385 + [0.036, 0, 0.044], q + n * 0.440 + [0.100, 0, 0.066], q + n * 0.425 + [0.175, 0, 0.084], q + n * 0.365 + [0.222, 0, 0.092]]
    C, _ = path(way, 80)
    s = np.linspace(0, 1, 13) ** 0.92
    C = np.stack([np.interp(s, np.linspace(0, 1, 81), C[:, i]) for i in range(3)], 1)
    R = prof([(0, r0 + 0.006), (0.13, r0 * 0.93), (0.27, r0 * 0.735), (0.33, r0 * 0.70), (0.44, r0 * 0.47), (0.50, r0 * 0.46), (0.62, r0 * 0.27), (0.68, r0 * 0.27), (0.80, r0 * 0.155), (0.92, r0 * 0.085), (1, r0 * 0.05)], s)
    M = [sweep(C, R, 19, 0, 0, up=nrm(np.array([0, 0, 1.0])))]
    Tc = tree(M[0])
    for k, (deg, h, r) in enumerate(((180 - 34, 0.12, 0.024), (180 + 22, 0.155, 0.030), (180 + 66, 0.10, 0.020), (180 + 100, 0.17, 0.027), (180 + 140, 0.11, 0.022), (12, 0.16, 0.031), (52, 0.10, 0.021), (90, 0.17, 0.026), (180 - 14, 0.25, 0.020), (180 + 50, 0.27, 0.017), (30, 0.27, 0.019), (330, 0.33, 0.015), (190, 0.34, 0.014))):
        u = np.array([math.sin(math.radians(deg)), 0, math.cos(math.radians(deg))])
        cc = np.array([np.interp(h, [0, 0.09, 0.185, 0.29, 0.385], [w_[i] for w_ in way[:5]]) for i in range(3)])
        M.append(star_on(Tc, cc + u * 0.30, -u - n * 0.15, r, 13 if k % 3 else 1, 23 * k))
    # brim: wide, wavy, bent down behind
    W = lambda A, t: (t * (0.034 * np.cos(2 * A) - 0.016 * np.cos(A) + 0.016 * np.sin(3 * A + 0.8)), t * 0.012 * np.sin(4 * A))
    pr = [(0.0, 0.010), (-0.004, 0.100), (-0.030, 0.200)]
    M += [band(EDGE, pr[::-1], n=30, zone=0, wave=lambda A, i: W(A, (1, 0.4, 0)[i]), crease=300)]
    M += [band(EDGE, [(h - 0.011, o) for h, o in pr], n=30, zone=2, wave=lambda A, i: W(A, (0, 0.4, 1)[i]), crease=300)]
    M += [band(EDGE, [(-0.043, 0.199), (-0.036, 0.206), (-0.029, 0.199)], n=30, zone=13, wave=lambda A, i: W(A, 1), crease=300)]
    # band and buckle
    M += [band(EDGE, [(0.000, 0.017), (0.034, 0.013), (0.070, 0.004), (0.072, -0.006)], n=28, zone=14, crease=300, form=(q, r0))]
    P, D = cross((q, r0), EDGE, 0.036, 36)
    i = 18
    o = nrm(D[i] + n * 0.18)
    y = nrm(n - o * (n @ o))
    T = np.stack([np.cross(y, o), y, o], 1)
    hole = prism(rect(0, 0, 0.044, 0.038), 0.1, 0.002)
    M += [put(piece(carve(prism(soft(np.array(rect(0, 0, 0.086, 0.080)), 0.014), 0.018, 0.005), hole, k=0.004), 0.007, 120, 13, 5), T=T, d=P[i] + D[i] * 0.013)]
    M += [put(piece(block((0.012, 0, 0), (0.026, 0.0045, 0.005), 0.003), 0.006, 20, 13), T=T, d=P[i] + D[i] * 0.015)]
    # the moon at the tip
    a = np.radians(np.linspace(48, 312, 11))
    moon = np.vstack([np.stack([np.cos(a) * 0.048, np.sin(a) * 0.048], 1), [(math.cos(t) * 0.040 + 0.024, math.sin(t) * 0.040) for t in np.radians(np.linspace(290, 70, 8))]])
    M += [tube([C[-1], C[-1] + [0.002, -0.036, 0.0]], 0.0035, 4, 13, segs=1)]
    M += [put(piece(prism(moon, 0.020, 0.007), 0.007, 90, 13, 5), T=rot(0, 0, -20), d=C[-1] + [-0.004, -0.078, 0.0])]
    return M


if __name__ == "__main__":
    save_hat("hat_witch", witch(), EDGE)
