# 王冠: small and a little too far on one side. Five points with little balls, a star as the stone in front. The hair is only pressed under it, so it sits on every hair.
from s_tools import *

EDGE = hat_edge(front=0.352, back=0.280, side=0.070)
SIZE = 1.05


def crown():
    n, d = EDGE
    N, pts = 40, 5
    A = np.linspace(0, 2 * math.pi, N, endpoint=False)
    P, D = cross(size(HATFORM, SIZE, HATC), EDGE, 0.0, N, turn=0.0)
    q = P.mean(0)
    r0 = np.linalg.norm(P - q, axis=1).mean() + 0.010
    # behind is A = 0; a point stands in front
    peak = np.abs(np.cos((A - math.pi) * pts / 2)) ** 1.7
    ring_ = lambda h, r: q + D * np.asarray(r).reshape(-1, 1) + n * np.asarray(h).reshape(-1, 1)
    top_ = 0.066 + 0.082 * peak
    R = lambda h: r0 + 0.030 * (np.asarray(h) / 0.13) ** 1.4
    out = np.array([ring_(np.full(N, 0.004), np.full(N, r0 + 0.002)), *[ring_(top_ * t, R(top_ * t)) for t in (0.18, 0.55, 1.0)]])
    inn = np.array([ring_(top_ * t, R(top_ * t) - 0.011) for t in (1.0, 0.45, 0.15)] + [ring_(np.full(N, 0.000), np.full(N, r0 - 0.009))])
    M = [outward(grid(out, 0, close=True, own=5 / 15), np.tile(D, (4, 1)))]
    M += [outward(grid(inn, 2, close=True), np.tile(-D, (4, 1)))]
    M += [outward(grid(np.array([out[-1], inn[0]]), 3, close=True), np.tile(n, (2 * N, 1)))]
    # a thick rim below
    M += [band_(ring_, r0, N, D, n)]
    for k in range(pts):
        i = int(round((math.pi + 2 * math.pi * k / pts) / (2 * math.pi) * N)) % N
        c = out[-1][i] + n * 0.010 - D[i] * 0.005
        M += [put(piece(ball((0, 0, 0), 0.0175), 0.007, 44, 0, 5), d=c)]
        o = nrm(D[i] - n * 0.2)
        y = nrm(n - o * (n @ o))
        T = np.stack([np.cross(y, o), y, o], 1)
        at = ring_(np.full(N, 0.060), R(np.full(N, 0.060)))[i]
        if k == 0:
            M += [put(piece(prism(soft(np.array(star(0.033, 0.56)), 0.007), 0.016, 0.006), 0.006, 90, 13, 5), T=T, d=at + o * 0.004)]
        else:
            M += [put(piece(egg((0, 0, 0), (0.014, 0.018, 0.009)), 0.006, 30, 13 if k % 2 else 14, 5), T=T, d=at + o * 0.003)]
    return M


def band_(ring_, r0, N, D, n):
    pr = [(-0.004, 0.002), (-0.001, 0.014), (0.014, 0.018), (0.029, 0.015), (0.034, 0.006)]
    G = np.array([ring_(np.full(N, h), np.full(N, r0 + o)) for h, o in pr])
    m = grid(G, 3, close=True, own=5 / 15)
    return outward(m, (G - G.mean(0)).reshape(-1, 3) + np.tile(D, (len(pr), 1)) * 0.004)


if __name__ == "__main__":
    save_hat("hat_crown", crown(), EDGE, size=SIZE, far=None)
