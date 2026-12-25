# ななめがけバッグ: a round-cornered satchel behind the left hip, one strap over the right shoulder, a tag with a star that swings.
from s_tools import *


def satchel():
    T = rot(0, -26, 0)
    c = np.array([-0.092, 0.520, 0.170])
    B = prism(soft(np.array(rect(0, 0, 0.176, 0.136)), 0.036), 0.076, 0.022)
    lid_ = prism(soft(np.array([(-0.092, 0.074), (0.092, 0.074), (0.092, -0.010), (0.060, -0.032), (-0.060, -0.032), (-0.092, -0.010)]), 0.022), 0.092, 0.024)
    M = [put(piece(B, 0.010, 110, 2, smooth_n=0.007), T=T, d=c)]
    lid = piece(lid_, 0.010, 120, 0, hide=grow(B, 0.001), smooth_n=0.006, drop=lambda P: P[:, 2] < -0.040)
    M += [put(lid, T=T, d=c)]
    # stitching along the lid, buckle
    edge = [(-0.080, 0.040), (-0.080, -0.006), (-0.054, -0.022), (0.054, -0.022), (0.080, -0.006), (0.080, 0.040)]
    f = grow(lid_, 0.0)
    L = [[x, y, 0.06] for x, y in soft(np.array(edge), 0.02, 3)[1:-1]]
    M += [put(strip(f, L, 0.0020, 2, 0.002), T=T, d=c)]
    M += [put(piece(prism(soft(np.array(rect(0, -0.030, 0.034, 0.040)), 0.010), 0.014, 0.005, c=(0, 0, 0.049)), 0.006, 54, 13, 5), T=T, d=c)]
    # tag on a cord
    M += [put(tube([(0.074, 0.030, 0.052), (0.082, 0.000, 0.060), (0.080, -0.030, 0.058)], 0.0028, 4, 2, segs=3), T=T, d=c)]
    M += [put(puffy(soft(np.array(star(0.026, 0.56)), 0.006), 0.010, 70, 13, 5, cell=0.004), T=T @ rot(0, 0, 10), d=c + T @ np.array([0.080, -0.050, 0.058]))]
    # strap: from the bag over the back, the right shoulder, across the chest, round the left side to the bag
    S = grow(HOODIE, 0.005)
    way = laid(S, [(0.000, 0.640, 0.150), (0.060, 0.760, 0.120), (0.086, 0.862, 0.066), (0.078, 0.900, 0.002), (0.060, 0.850, -0.092), (0.018, 0.760, -0.130), (-0.040, 0.670, -0.130), (-0.100, 0.596, -0.110), (-0.150, 0.552, -0.030), (-0.158, 0.548, 0.060)], 6)
    P = [c + T @ np.array([0.082, 0.050, -0.010]), *way, c + T @ np.array([-0.086, 0.048, 0.000])]
    M += [tube(P, 0.0150, 6, 2, segs=26, up=lambda C: grad(S, C), flat=0.30)]
    # slider on the strap in front
    i = way[5]
    N = grad(S, np.array([i]))[0]
    d = nrm(np.array(way[6]) - np.array(way[4]))
    y = nrm(d - N * (d @ N))
    M += [put(piece(prism(soft(np.array(rect(0, 0, 0.040, 0.024)), 0.006), 0.012, 0.004), 0.006, 40, 13, 5), T=np.stack([np.cross(y, N), y, N], 1), d=np.array(i) + N * 0.002)]
    return M


if __name__ == "__main__":
    save("back_bag", top(satchel()), "body")
