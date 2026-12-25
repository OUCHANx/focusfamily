# ナイトキャップ: soft cap with small stars, a long tip that falls over one shoulder with a plush star at its end, a woolly edge.
from s_tools import *

EDGE = hat_edge(front=0.195, back=0.020)


def nightcap():
    n, d = EDGE
    # cap and tip are one cloth: round forms along a way, melted together
    way = [(0.004, 0.215, 0.036), (-0.004, 0.318, 0.054), (-0.080, 0.408, 0.072), (-0.190, 0.432, 0.092), (-0.305, 0.372, 0.108), (-0.390, 0.250, 0.112), (-0.424, 0.100, 0.102), (-0.430, -0.030, 0.090)]
    C, _ = path(way, 60)
    s = np.linspace(0, 1, 13)
    C = np.stack([np.interp(s, np.linspace(0, 1, 61), C[:, i]) for i in range(3)], 1)
    R = prof([(0, 0.205), (0.14, 0.188), (0.30, 0.124), (0.50, 0.082), (0.72, 0.056), (0.90, 0.036), (1, 0.026)], s) * (1 + 0.03 * np.sin(np.arange(13) * 2.4))
    tip = blend(*[stick(C[i], C[i + 1], R[i], R[i + 1]) for i in range(12)], k=0.02)
    S = cut(blend(grow(HATFORM, 0.028), tip, k=0.05), hat_cut(EDGE, 0.018), k=0.004)
    M = [piece(S, 0.014, 600, 0, 0, hide=grow(HATFORM, 0.012), smooth_n=0.014)]
    # stars sewn on, two sizes, turned each a little differently
    T = tree(M[0])
    k = 0
    for ring_, (th, num, a0) in enumerate(((58, 9, 10), (38, 7, 30), (17, 3, 60))):
        for j in range(num):
            f, t = math.radians(a0 + 360 * j / num), math.radians(th + 5 * ((j * 0.618) % 1))
            u = np.array([math.sin(f) * math.sin(t), math.cos(t), -math.cos(f) * math.sin(t)])
            h = T.ray_cast((C0 + u * 1.0).tolist(), (-u).tolist(), 1.0)
            if h[0] is None:
                continue
            k += 1
            M.append(sticker(star((0.027, 0.019)[k % 2], 0.50, 5, (0, 0), 90 + 23 * k), S, np.array(h[0]) + u * 0.02, -np.array(h[1]), 0.0035, zone=(13, 14)[k % 3 == 0], step=0.05))
    for i, q in ((6, -1), (8, 1), (9, -1), (7, 1)):
        k += 1
        o = nrm(np.array([-0.2, 0.25, q * 1.0]))
        M.append(sticker(star(0.018, 0.50, 5, (0, 0), 90 + 23 * k), S, C[i] + o * (R[i] + 0.01), -o, 0.0035, zone=13, step=0.05))
    # the star
    st = puffy(soft(np.array(star(0.080, 0.56, 5)), 0.016), 0.026, 150, 13, 5, cell=0.008)
    M += [put(st, T=rot(0, 24, 10), d=C[-1] + [-0.002, -0.040, 0.0])]
    # the woolly edge
    k = 40
    pr = [(-0.020, 0.012), (-0.026, 0.036), (0.006, 0.060), (0.044, 0.054), (0.056, 0.022)]
    puff = lambda A, i: (0.007 * np.sin(A * 9 + i * 2.1) * (0 < i < 4), 0.009 * np.sin(A * 11 + i * 1.7) * (0 < i < 4))
    m = band(EDGE, pr, n=k, zone=1, crease=300, wave=puff)
    M += [m]
    return M


if __name__ == "__main__":
    save_hat("hat_nightcap", nightcap(), EDGE)
