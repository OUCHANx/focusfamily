# かわの本, えふで, シャーペン, マグカップ, たんごカード. They stand upright in the hand (ff_level) whatever the arm does; made for the poses hold and stand.
from s_tools import *


def leather():
    """A thick leather book: raised spine, golden corners, a star pressed into the cover, a ribbon between the pages that looks out below."""
    B = prism(soft(np.array(rect(0, 0, 0.124, 0.160)), 0.007), 0.040, 0.006)
    pages = block((0.004, 0, 0), (0.0585, 0.0735, 0.0215), 0.002)
    cov = [prism(soft(np.array(rect(0, 0, 0.126, 0.162)), 0.007), 0.0085, 0.003, c=(0, 0, q * 0.0205)) for q in (1, -1)]
    sp = cut(egg((-0.060, 0, 0), (0.0135, 0.40, 0.0245)), block((0, 0, 0), (0.2, 0.081, 0.2), 0.003))
    M = [piece(union(*cov, sp), 0.008, 230, 0, smooth_n=0.003), piece(pages, 0.012, 24, 7, smooth_n=0.001)]
    f = prism(rect(0, 0, 0.126, 0.162), 0.0495, 0.001)
    for side in (-1, 1):
        M += [onto(star(0.030, 0.55, 5, (0.006, 0.024)), f, 0.0016, 13, side=side, step=0.06)]
        M += [tube([(0.006 + 0.043 * math.cos(a), 0.024 + 0.043 * math.sin(a), side * 0.0252) for a in np.linspace(0, 2 * math.pi, 17)], 0.0018, 4, 13, segs=16, ends=False)]
        for x, y in ((0.063, 0.081), (0.063, -0.081)):
            M += [onto([(x + 0.0008, y), (x - 0.026, y), (x + 0.0008, y - 0.026 * np.sign(y))], f, 0.0018, 13, side=side, step=0.06)]
    for y in (-0.046, 0.0, 0.046):  # the raised ribs of the back: rounded bars over the spine
        th = np.radians(np.linspace(-100, 100, 9))
        q = [[(-0.0585 - r * math.cos(a) * 0.62, y + h, r * math.sin(a) * 1.0) for a in th] for r, h in ((0.0235, -0.0062), (0.0272, -0.0034), (0.0272, 0.0034), (0.0235, 0.0062))]
        M += [outward(grid(q, 3), np.array(q).reshape(-1, 3) - [-0.050, y, 0])]
    M += [grid2([[(0.020, -0.070, 0.002), (0.034, -0.070, 0.002)], [(0.022, -0.100, 0.000), (0.036, -0.100, 0.000)], [(0.030, -0.122, 0.006), (0.044, -0.118, 0.006)]], 4)]
    return M


def grid2(G, zone):
    """A thin sheet that is seen from both sides."""
    a = np.array(G, float)
    k = len(a) * len(a[0])
    n = nrm(np.cross(a[1, 0] - a[0, 0], a[0, 1] - a[0, 0]))
    return join([outward(grid(a + n * 0.0008, zone), np.tile(n, (k, 1))), outward(grid(a - n * 0.0008, zone), np.tile(-n, (k, 1)))])


def brush():
    """A big round brush: long handle that swells once, golden collar, soft hair with colour in it, one drop on the way down."""
    M = [spin([(0.0, -0.190), (0.0055, -0.186), (0.0080, -0.150), (0.0125, -0.060), (0.0145, 0.000), (0.0110, 0.058)], 10, 0, crease=200)]
    M += [spin([(0.0072, -0.176), (0.0088, -0.150)], 10, 13)]
    M += [spin([(0.0135, 0.052), (0.0150, 0.056), (0.0150, 0.064), (0.0140, 0.068), (0.0150, 0.072), (0.0190, 0.098), (0.0190, 0.104)], 12, 11, pat=5)]
    M += [spin([(0.0180, 0.102), (0.0250, 0.122), (0.0262, 0.140)], 12, 7, crease=200)]
    tip_ = []
    for r, y, x in ((0.0270, 0.137, 0), (0.0272, 0.152, 0.000), (0.0225, 0.176, 0.003), (0.0130, 0.200, 0.009), (0.0040, 0.216, 0.017)):
        tip_.append((r, y, x))
    M += [sweep([(x, y, 0) for r, y, x in tip_], [r for r, _, _ in tip_], 12, 13, 5)]
    # where the colour begins: small waves
    w = [[((0.0272 + 0.0006) * math.cos(a), y + (0.007 * math.cos(4 * a) if k else 0), (0.0272 + 0.0006) * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 24, endpoint=False)] for k, y in ((0, 0.146), (1, 0.134))]
    M += [outward(grid(w, 13, close=True, own=5 / 15), np.array(w).reshape(-1, 3) - [0, 0.14, 0])]
    M += [put(piece(blend(ball((0, 0, 0), 0.0085), ball((0, 0.012, 0), 0.0030), k=0.010), 0.0035, 60, 13, 5), d=(-0.0262, 0.112, -0.006))]
    return M


def pencil_():
    """A mechanical pencil as long as a forearm: soft dark grip, clip with a star, a button to press."""
    r = 0.0165
    M = [spin([(0.0018, -0.196), (0.0018, -0.180)], 6, 8), spin([(0.0045, -0.180), (0.0050, -0.166), (0.0140, -0.132), (r, -0.124)], 12, 11, pat=5)]
    for k in range(4):
        y = -0.122 + 0.0175 * k
        M += [spin([(r * 0.94, y), (r * 1.06, y + 0.004), (r * 1.06, y + 0.0125), (r * 0.94, y + 0.0165)], 12, 8, crease=200)]
    M += [spin([(r, -0.052), (r, 0.118)], 12, 0)]
    M += [spin([(r * 1.04, 0.036), (r * 1.04, 0.046)], 12, 1), spin([(r * 1.04, 0.052), (r * 1.04, 0.056)], 12, 1)]
    M += [spin([(r, 0.118), (r * 1.08, 0.120), (r * 1.08, 0.134), (r * 0.80, 0.138)], 12, 13, pat=5), spin([(r * 0.66, 0.136), (r * 0.66, 0.158), (r * 0.50, 0.164), (0.0, 0.166)], 10, 9, crease=60)]
    M += [tube([(0, 0.128, -r * 0.9), (0, 0.128, -r - 0.010), (0, 0.108, -r - 0.011), (0, 0.062, -r - 0.004)], [0.0052, 0.0052, 0.0050, 0.0042], 6, 13, segs=5, up=(0, 0.3, -1.0), flat=0.7)]
    M += [put(piece(prism(soft(np.array(star(0.0225, 0.56)), 0.005), 0.010, 0.004), 0.004, 70, 13, 5), d=(0, 0.104, -r - 0.015))]
    return M


def mug():
    """A round mug with a stripe; on the milk swims a star of cocoa, over it a curl of steam."""
    R = 0.046
    M = [spin([(0.0, -0.046), (0.030, -0.046), (0.040, -0.040), (0.0455, -0.022), (R, 0.010), (R, 0.044), (0.0445, 0.048), (0.0415, 0.0455), (0.0405, 0.034)], 18, 0, crease=200)]
    M += [spin([(0.0408, 0.0355), (0.030, 0.0385), (0.0, 0.0400)], 18, 7, crease=200)]
    M += [spin([(R + 0.0006, 0.006), (R + 0.0010, 0.010), (R + 0.0010, 0.022), (R + 0.0006, 0.026)], 18, 13, crease=200)]
    top_ = block((0, 0, 0), (0.05, 0.05, 0.0390), 0.0005)
    st = onto(soft(np.array(star(0.0225, 0.55)), 0.003, 3), top_, 0.0022, 12, side=1, step=0.03)
    M += [lit(put(st, T=rot(-90, 0, 0)))]
    # handle at +x: the fingers go through it
    M += [tube([(R - 0.004, 0.030, 0), (R + 0.024, 0.030, 0), (R + 0.034, 0.004, 0), (R + 0.022, -0.022, 0), (R - 0.006, -0.026, 0)], 0.0078, 7, 0, segs=10, up=(0, 0, 1.0))]
    # steam
    C = [(-0.004 + 0.013 * math.sin(t * 5.4), 0.052 + 0.085 * t, 0.006 * math.cos(t * 4)) for t in np.linspace(0, 1, 9)]
    M += [lit(tube(C, [0.0030, 0.0085, 0.0100, 0.0070, 0.0015], 6, 1, segs=10, flat=0.6))]
    return M


def cards():
    """Words to learn on a ring: seven small cards, fanned; the first shows a word with a line under it and a tick."""
    M = [tube([(0.017 * math.sin(a), -0.012 + 0.017 * math.cos(a), 0) for a in np.linspace(0, 2 * math.pi, 15)], 0.0026, 5, 11, 5, segs=14, ends=False, up=(0, 0, 1.0))]
    tilt = (-46, -30, -14, 2, 15, 28, 40)
    zones = (13, 14, 3, 13, 14, 3, 1)
    for i, (a, z) in enumerate(zip(tilt, zones)):
        T = rot(0, 0, a)
        d = np.array([0, -0.018, 0.012 - 0.0040 * i])
        P = soft(np.array(rect(0, -0.050, 0.058, 0.094)), 0.009, 3)
        f = lambda q, zz: outward(join([{"p": np.vstack([[(0, -0.050, 0)], np.column_stack([P, np.zeros(len(P))])]) + [0, 0, q * 0.0013], "n": np.tile([0, 0, q * 1.0], (len(P) + 1, 1)), "t": np.array([[0, k + 1, (k + 1) % len(P) + 1] for k in range(len(P))]), "c": np.tile([1, zz / 15, 0, 0], (len(P) + 1, 1))}]), np.tile([0, 0, q * 1.0], (len(P) + 1, 1)))
        M += [put(m, T=T, d=d) for m in (f(-1, z), f(1, 1 if z != 1 else 7))]
    T, d = rot(0, 0, tilt[-1]), np.array([0, -0.018, 0.012 - 0.0040 * 6])
    f = block((0, -0.05, 0), (0.05, 0.06, 0.0013), 0.0003)
    draw = [rect(0.000, -0.026, 0.034, 0.0075), rect(0.000, -0.040, 0.040, 0.0030), rect(-0.006, -0.050, 0.026, 0.0030)]
    M += [lit(put(onto(np.array(q) * [-1, 1], f, 0.0012, z, side=-1, step=0.05), T=T, d=d)) for q, z in zip(draw, (8, 11, 11))]
    tick = [(-0.016, -0.074), (-0.011, -0.069), (-0.003, -0.077), (0.014, -0.058), (0.019, -0.063), (-0.003, -0.087)]
    M += [lit(put(onto(np.array(tick) * [-1, 1], f, 0.0012, 4, side=-1, step=0.05), T=T, d=d))]
    return M


if __name__ == "__main__":
    save("hold_book", cloth(leather(), reach=0.03), "limb", ff_level=[-0.036, 0.034, 0.000, -0.06, 0.10, 0.16])
    save("hold_brush", cloth(brush(), reach=0.03), "limb", ff_level=[-0.006, 0.014, -0.022, -0.10, 0.0, 0.32])
    save("hold_sharp", cloth(pencil_(), reach=0.03), "limb", ff_level=[-0.006, 0.030, -0.024, -0.10, 0.0, 0.34])
    save("hold_mug", cloth([put(m, s=1.18) for m in mug()], reach=0.03), "limb", ff_level=[-0.074, 0.012, -0.022, 0.0, 0.25, 0.0])
    save("hold_cards", cloth(cards(), reach=0.02), "limb", ff_level=[-0.006, -0.004, -0.034, 0.0, 0.0, 0.0])
