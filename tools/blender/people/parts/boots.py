# Short laced boots, rain boots, and slippers with the face of a bear.
from w_tools import *
from shoes import slab, BIG


def around(y, r, z=0.016, n=12, k=1.0):
    return [(math.sin(t) * r, y, z - math.cos(t) * r * k) for t in np.linspace(0, TAU, n + 1)]


def shaft_(y1, r0=0.041, r1=0.0465):
    """Foot and shaft of a boot."""
    U = blend(egg((0, 0.043, -0.058), (0.0510, 0.050, 0.078)), egg((0, 0.044, 0.013), (0.0450, 0.046, 0.046)), k=0.03)
    return cut(cut(blend(U, stick((0, 0.06, 0.016), (0, y1 + 0.03, 0.005), r0, r1), k=0.034), above(0.020)), below(y1), k=0.006)


def shoe_boots():
    U = shaft_(0.130, 0.0395, 0.0550)
    sole = slab(0, 0.028, 0.007, 1.03)
    M = [piece(sole, 0.008, 140, 8, 11, smooth_n=0.004), piece(U, 0.008, 300, 0, hide=grow(sole, -0.002), smooth_n=0.008, drop=lambda c: c[:, 1] > 0.1275)]
    base = M[1]
    # welt: a line of light thread above the sole; padded collar; loop to pull
    M += [tube([(x * 1.045, 0.0305, -(-z + 0.0) * 1.0) for x, z in [(p[0], p[1]) for p in WELT]], 0.0030, 3, 6, segs=len(WELT) - 1, ends=False, up=(0, 1, 0))]
    M += [tube(around(0.128, 0.0490, 0.0085), 0.0078, 6, 2, segs=12, ends=False, up=(0, 1, 0))]
    M += [tube([(0, 0.100, 0.0565), (0, 0.114, 0.0615), (0, 0.134, 0.0595), (0, 0.131, 0.051)], 0.0050, 4, 13, segs=4, flat=0.5, up=(0, 0, 1))]
    # tongue and laces
    T = cut(cut(grow(U, 0.0045), prism([(-0.017, 0.074), (0.017, 0.074), (0.019, 0.156), (-0.019, 0.156)], 0.2, 0.006, c=(0, 0, -0.1)), k=0.004), below(0.142), k=0.006)
    M += [piece(T, 0.007, 36, 2, hide=grow(U, 0.001), drop=lambda c: c[:, 2] > 0.0)]
    L = grow(blend(egg((0, 0.043, -0.058), (0.0510, 0.050, 0.078)), egg((0, 0.044, 0.013), (0.0450, 0.046, 0.046)), stick((0, 0.06, 0.016), (0, 0.16, 0.005), 0.0395, 0.0550), k=0.034), 0.0065)
    for i, y in enumerate((0.076, 0.091, 0.106, 0.120)):
        P = laid(L, [(-0.025, y - 0.004, -0.06), (0.0, y + 0.004, -0.065), (0.025, y - 0.004, -0.06)], 8)
        M += [lit(tube(P, 0.0046, 4, 7, segs=2, up=(0, 0.4, -1)))]
    c = laid(L, [(0, 0.104, -0.05)], 8)[0]
    M += [lit(tube([c + [0.002, 0, -0.004], c + [q * 0.021, 0.010, -0.006], c + [q * 0.027, -0.004, -0.002], c + [q * 0.004, -0.002, -0.006]], 0.0038, 4, 7, segs=4)) for q in (-1, 1)]
    # toe cap
    M += [piece(cut(grow(U, 0.0030), half((0, 0.35, 1), -0.092)), 0.007, 60, 2, hide=grow(sole, 0.0), smooth_n=0.008)]
    return M


from shoes import FOOT as _F

WELT = [(x, z) for x, z in _F] + [_F[0]]


def shoe_rainboots():
    U = shaft_(0.142, 0.0420, 0.0620)
    sole = slab(0, 0.022, 0.007, 1.03)
    M = [piece(sole, 0.008, 140, 13, 11, smooth_n=0.004), piece(U, 0.008, 330, 0, 5, hide=grow(sole, -0.002), smooth_n=0.009, drop=lambda c: c[:, 1] > 0.1395)]
    M += [tube(around(0.140, 0.0555, 0.0075), 0.0062, 6, 13, segs=14, ends=False, up=(0, 1, 0))]
    L = grow(blend(egg((0, 0.043, -0.058), (0.0510, 0.050, 0.078)), egg((0, 0.044, 0.013), (0.0450, 0.046, 0.046)), stick((0, 0.06, 0.016), (0, 0.172, 0.005), 0.0420, 0.0620), k=0.034), 0.0)
    # a band with a clasp at the outer edge of the shaft
    a = np.linspace(0, TAU, 13)
    g = shoot(grow(L, 0.0012), np.tile([0, 0.114, 0.012], (13, 1)), level(a), 0.12)
    M += [tube(g, 0.0062, 4, 13, segs=12, ends=False, up=(0, 1, 0), flat=0.5)]
    return M


def shoe_slippers():
    """A bear that is awake: wide and soft, ears at the sides, a light nose with a mouth, small eyes. A white sock is seen behind."""
    B = blend(egg((0, 0.046, -0.062), (0.062, 0.050, 0.080)), egg((0, 0.030, 0.020), (0.052, 0.034, 0.056)), k=0.03)
    hole = blend(egg((0, 0.094, 0.030), (0.040, 0.050, 0.046)), stick((0, 0.080, 0.03), (0, 0.10, 0.10), 0.034, 0.034), k=0.02)
    U = carve(cut(B, above(0.010), k=0.006), hole, k=0.012)
    sole = slab(0, 0.016, 0.006, 1.10)
    M = [piece(sole, 0.008, 110, 2, 11), piece(U, 0.008, 300, 0, hide=grow(sole, -0.002), smooth_n=0.009)]
    foot = blend(egg((0, 0.040, 0.018), (0.038, 0.040, 0.040)), stick((0, 0.05, 0.016), (0, 0.105, 0.012), 0.034, 0.038), k=0.02)
    M += [piece(foot, 0.009, 90, 1, hide=grow(U, 0.0), drop=lambda c: c[:, 1] > 0.128)]
    for q in (-1, 1):
        M += [put(piece(egg((0, 0, 0), (0.0190, 0.0190, 0.0110)), 0.006, 60, 0), T=rot(-10, q * 10, 0), d=(q * 0.041, 0.092, -0.050))]
        M += [put(piece(cut(egg((0, 0, -0.0035), (0.0120, 0.0120, 0.0105)), half((0, 0, 1), -0.004)), 0.005, 24, 13), T=rot(-10, q * 10, 0), d=(q * 0.041, 0.092, -0.050))]
        M += [piece(egg((q * 0.0270, 0.062, -0.1290), (0.0062, 0.0076, 0.0052), rot(-20, q * 22, 0)), 0.003, 24, 8, 5)]
    M += [piece(egg((0, 0.040, -0.134), (0.0225, 0.0175, 0.0140)), 0.006, 60, 3), piece(egg((0, 0.047, -0.1465), (0.0085, 0.0062, 0.0050)), 0.003, 24, 8, 5)]
    M += [tube([(0, 0.044, -0.1492), (0, 0.036, -0.1492)], 0.0016, 3, 8, segs=1), tube([(-0.009, 0.0345, -0.1465), (-0.0045, 0.0315, -0.1482), (0, 0.0355, -0.1490), (0.0045, 0.0315, -0.1482), (0.009, 0.0345, -0.1465)], 0.0016, 3, 8, segs=6)]
    return M


if __name__ == "__main__":
    save("shoe_boots", cloth([put(m, s=BIG) for m in shoe_boots()], reach=0.05), "limb")
    save("shoe_rainboots", cloth([put(m, s=BIG) for m in shoe_rainboots()], reach=0.05), "limb")
    save("shoe_slippers", cloth([put(m, s=BIG) for m in shoe_slippers()], reach=0.05), "limb")
