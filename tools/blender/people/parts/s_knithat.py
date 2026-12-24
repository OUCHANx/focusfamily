# ニット帽: soft ribs, a thick turned-up cuff with two lines, a big woollen bobble that leans a little, a small sewn-on label with a star.
from s_tools import *

EDGE = hat_edge(front=0.190, back=0.010)


def knithat():
    n, d = EDGE
    form = blend(grow(HATFORM, 0.026), egg((0.0, 0.130, 0.050), (0.330, 0.300, 0.345)), k=0.05)
    M = [dome(form, EDGE, up=0.080, n=34, rows=7, pat=8, smooth_n=0.012)]
    cuff = [(0.000, 0.012), (-0.014, 0.024), (-0.013, 0.040), (0.006, 0.050), (0.048, 0.055), (0.090, 0.054), (0.110, 0.044), (0.110, 0.022)]
    M += [band(EDGE, cuff, n=34, pat=4, crease=200, b=[0, 0, 0.02, 0.10, 0.46, 0.84, 1.0, 1.0])]
    top_ = np.array([0.010, 0.432, 0.052])
    M += [fluff(0.098, 40, 300, 13, top_ + [0.010, 0.062, 0.004])]
    # the label on the cuff, at the left side of the forehead
    C, D = cross(HATFORM, EDGE, 0.040, 36)
    i = int(np.argmin(np.abs(np.arctan2(C[:, 0], -C[:, 2]) + 0.62)))
    o, c = D[i], C[i] + D[i] * 0.059
    look = -nrm(o)
    T = np.stack([nrm(np.cross(n, o)), n, o], 1)
    T = T if np.linalg.det(T) > 0 else T * [-1, 1, 1]
    M += [put(piece(prism(soft(np.array(rect(0, 0, 0.070, 0.046)), 0.008), 0.010, 0.003), 0.008, 44, 1), T=T, d=c)]
    M += [lit(put(onto(star(0.0165, 0.52), prism(rect(0, 0, 0.070, 0.046), 0.010, 0.002), 0.002, 6, side=1, step=0.05), T=T, d=c))]
    return M


if __name__ == "__main__":
    save_hat("hat_knit", knithat(), EDGE)
