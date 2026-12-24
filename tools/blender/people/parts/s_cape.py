# ケープ: from a small stand-up collar down the back in deep folds, a night sky inside, a golden star as clasp. It ends above the seat, so nobody sits on it.
from s_tools import *


def cape():
    # rows from the neck to the hem, columns from the right front edge round the back to the left front edge
    m, n = 31, 8
    A = np.linspace(-1, 1, m)
    rows = []
    for j, t in enumerate(np.linspace(0, 1, n)):
        y = 0.888 - 0.470 * t
        open_ = math.radians(np.interp(t, [0, 0.12, 0.25, 0.55, 1], [172, 150, 124, 104, 98]))  # how far the cloth reaches to the front
        a = A * open_
        r = np.interp(t, [0, 0.10, 0.22, 0.5, 1], [0.078, 0.118, 0.176, 0.212, 0.262])
        w = smooth(0.12, 0.9, t)
        fold = 1 + w * 0.105 * np.cos(a * 7.0) * (0.75 + 0.25 * np.cos(a * 2))
        x = np.sin(a) * r * fold * np.interp(t, [0, 0.22, 1], [1.0, 1.05, 0.98])
        z = np.cos(a) * r * fold * np.interp(t, [0, 0.22, 1], [0.95, 0.76, 0.86]) + np.interp(t, [0, 0.22, 1], [0.012, 0.014, 0.022])
        yy = y + 0.018 * w * np.cos(a * 7.0 + 0.4) - 0.020 * np.abs(A) ** 6 * t + (0.012 * np.cos(a) if t < 0.2 else 0)
        rows.append(np.stack([x, yy, z], 1))
    G = np.array(rows)
    # nowhere under the cloth of the top and the round of the shoulders; the hood of a hoodie comes out over the cape
    S = grow(blend(HOODIE, mirror(stick((0.120, 0.832, 0.0), (0.140, 0.780, 0.004), 0.076, 0.070)), mirror(stick((0.140, 0.790, 0.006), (0.196, 0.610, 0.030), 0.072, 0.066)), k=0.03), 0.013)
    P = G.reshape(-1, 3)
    for _ in range(7):
        d = S.f(P.astype(F)).astype(float)
        P = P + grad(S, P) * np.clip(-d, 0, 0.05)[:, None]
    G = P.reshape(G.shape)
    for _ in range(3):  # calm the cloth where it was pushed, without the hem
        Q = G.copy()
        Q[1:-1, 1:-1] = (G[:-2, 1:-1] + G[2:, 1:-1] + G[1:-1, :-2] + G[1:-1, 2:]) / 4
        G[1:4] = Q[1:4]
    P = G.reshape(-1, 3)
    for _ in range(5):
        P = P + grad(S, P) * np.clip(-S.f(P.astype(F)).astype(float), 0, 0.05)[:, None]
    G = P.reshape(G.shape)
    o = (G - np.stack([np.zeros((n, m)), G[..., 1], np.full((n, m), 0.0)], -1)).reshape(-1, 3)
    outer = outward(grid(G, 0), o)
    I = G - outer["n"].reshape(G.shape) * 0.007
    inner = outward(grid(I, 14, own=14 / 15), -o)
    M = [outer, inner]
    # hem and front edges: a golden line
    border = np.vstack([G[1:, 0], G[-1, 1:-1], G[1:, -1][::-1]])
    bi = np.vstack([I[1:, 0], I[-1, 1:-1], I[1:, -1][::-1]])
    M += [outward(grid(np.stack([border + (border - bi) * 0.5, border * 1.0 + nrm(border - [0, 0.70, 0]) * 0.005, bi - (border - bi) * 0.5]), 13), np.tile(nrm(border - [0, 0.70, 0]), (3, 1)))]
    # behind: a star that falls, three small ones after it
    Tc = tree(outer)
    for x, y, r, z, a in ((0.0, 0.640, 0.044, 13, 12), (-0.052, 0.712, 0.020, 13, 30), (-0.086, 0.756, 0.014, 13, 5), (0.062, 0.560, 0.015, 13, 40)):
        q = star_on(Tc, (x, y, 0.24), (0, 0, -1), r, z, a, off=0.0045)
        if q:
            M.append(q)
    # collar
    t = np.radians(np.linspace(-150, 150, 13))
    col = []
    for h, r in ((0.006, 0.098), (0.034, 0.118), (0.056, 0.132)):
        col.append([(math.sin(a) * r, 0.880 + h * (0.72 + 0.28 * math.cos(a)), 0.012 + math.cos(a) * r) for a in t])
    col = np.array(col)
    oo = (col - [0, 0.9, 0.012]).reshape(-1, 3) * [1, 0, 1]
    c1 = outward(grid(col, 0), oo)
    c2 = outward(grid(col - c1["n"].reshape(col.shape) * 0.007, 13), -oo)
    e = np.stack([col[-1], col[-1] + [0, 0.003, 0] - c1["n"].reshape(col.shape)[-1] * 0.0035, col[-1] - c1["n"].reshape(col.shape)[-1] * 0.007])
    M += [c1, c2, outward(grid(e, 13), np.tile([0, 1.0, 0], (39, 1)))]
    # clasp: two cords and a star
    f = laid(grow(HOODIE, 0.030), [(0.0, 0.846, -0.14)], 6)[0]
    for q in (1, -1):
        M += [tube([G[1, 0 if q < 0 else -1], np.array([q * 0.036, 0.856, f[2] + 0.012]), f + [q * 0.004, 0, 0.004]], 0.0052, 5, 13, segs=4)]
    M += [put(puffy(soft(np.array(star(0.034, 0.56)), 0.007), 0.012, 80, 13, 5, cell=0.005), T=rot(-14, 0, 0), d=f + [0, 0, -0.004])]
    return M


if __name__ == "__main__":
    save("back_cape", top(cape()), "body")
