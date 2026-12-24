# Hoodie with cat ears on its hood and a pocket in the form of a paw. Sleeves: those of the hoodie.
from w_tools import *


def top_cathoodie():
    B0 = blend(grow(BODY, 0.036), egg((0, 0.530, 0.002), (0.162, 0.085, 0.142)), k=0.08)
    M = [trunk(B0, 0.478, side=5, up=3, n=23), trunk(RIB, 0.440, side=1, n=23, upto=0.490, pat=1)]
    base = M[0]
    H, hood = hood_down(B0, 13, 0, 215)
    M += H + cords(B0, hood, tip=13)
    # the paw: one large pad as pocket, four toes above it
    pad = soft([(-0.060, 0.500), (0.060, 0.500), (0.070, 0.535), (0.046, 0.572), (0.022, 0.590), (0, 0.596), (-0.022, 0.590), (-0.046, 0.572), (-0.070, 0.535)], 0.02, 3)
    M += patch(pad, B0, 0.006, 13, on=base, step=0.030)
    toe = lambda x, y, a, b, t: [(x + math.cos(s) * a * math.cos(t) - math.sin(s) * b * math.sin(t), y + math.cos(s) * a * math.sin(t) + math.sin(s) * b * math.cos(t)) for s in np.linspace(0, TAU, 9)[:-1]]
    for q in (-1, 1):
        M += [onto(toe(q * 0.072, 0.606, 0.0150, 0.0195, q * -0.5), B0, 0.0035, 13, on=base, step=0.03), onto(toe(q * 0.027, 0.632, 0.0160, 0.0215, q * -0.12), B0, 0.0035, 13, on=base, step=0.03)]
    # two ears at the hood, they stand off to the sides, the light inner side looks back
    for q in (-1, 1):
        ear = blend(egg((0, 0.016, 0), (0.036, 0.034, 0.014)), stick((0, 0.010, 0), (0, 0.058, 0), 0.026, 0.007), k=0.02)
        T = rot(16, 0, q * -58)
        d = (q * 0.092, 0.838, 0.150)
        M += [put(piece(ear, 0.008, 48, 0, even=True), T=T, d=d)]
        tri = [(-0.021, 0.004), (0.021, 0.004), (0.014, 0.030), (0.0, 0.052), (-0.014, 0.030)]
        i = onto(tri, ear, 0.0040, 13, side=1, step=0.02)
        M += [put(i, T=T, d=d)]
    # and the tail as a print, curled at the back of the hem
    c = [(0.100, 0.496), (0.062, 0.500), (0.028, 0.516), (0.012, 0.548), (0.022, 0.584), (0.052, 0.594), (0.066, 0.574)]
    N = lambda P: grad(B0, P.astype(F)).astype(float)
    M += [tube(laid(grow(B0, 0.003), [(x, y, 0.15) for x, y in c], 6), [(0, 0.007), (0.7, 0.0100), (1, 0.0075)], 4, 13, segs=9, up=N, flat=0.6)]
    return M


if __name__ == "__main__":
    save("top_cathoodie", top(top_cathoodie()), "body", ff_arm="hoodie")
