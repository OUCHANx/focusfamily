# Half-long hair with a small bun.
import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "common"))
from base import *
from strands import *


def strands_():
    """Layered cut, half tied up: curtain fringe from a middle parting, ends that stand out over the ears, long thin neck, a small bun with loose ends."""
    L = []
    add = adder(L, 8)
    e = lambda p, t, o=0.0: s(p, t, o, E3)
    side = lambda phi: 1 if phi < 180 else -1
    L.append(cap(lambda p: 44 + 84 * smooth(28, 115, turned(p)), E3, -0.028, spokes=28, rings=9))
    # neck: long, thin, tips to both sides
    for k, (phi, turn) in enumerate(((112, 14), (131, 16), (149, -6), (166, 12), (182, -12), (199, 8), (217, -18), (236, -12), (250, -14))):
        q = side(phi)
        low = (-0.424, -0.372, -0.440, -0.392)[k % 4]
        add(
            [
                e(phi, 66, -0.012),
                e(phi, 90, -0.010),
                cyl(phi, 0.276, -0.130),
                cyl(phi, 0.212, -0.225),
                cyl(phi, 0.198, -0.300),
                cyl(phi + turn * 0.4, 0.226, low + 0.054),
                cyl(phi + turn, 0.290, low),
            ],
            blade((0.060, 0.044)[k % 2], 0.8, 0.46, 1.9, 0.86),
            PUFF(0.028),
            n=12,
            under_from=0.3,
        )
    # ends over the ears and round the back
    for k, phi in enumerate((80, 101, 124, 148, 172, 197, 222, 246, 268, 284)):
        q, sw = side(phi), 6 * math.sin(k * 2.3)
        lo = (-0.200, -0.146, -0.226, -0.160)[k % 4]
        m = math.exp(-(((phi - 180) / 45) ** 2))
        add(
            [
                e(phi, 46, -0.016),
                e(phi, 66, -0.002),
                e(phi + sw, 86, 0.012),
                cyl(phi + sw, 0.334, -0.060),
                cyl(phi + q * 4, 0.342, -0.120),
                cyl(phi + q * (10 - 11 * m), 0.388 - 0.01 * m, lo - 0.020),
            ],
            blade((0.086, 0.068)[k % 2], 0.6, 0.40, 1.85, 0.86),
            PUFF(0.038),
            n=13,
            roll=q * 6,
        )
    for phi, turn, lo in ((84, 9, -0.250), (134, 15, -0.262), (184, -16, -0.262), (236, -15, -0.256), (281, -9, -0.240)):  # thin ones between
        add(
            [e(phi, 78, 0.006), cyl(phi, 0.330, -0.070), cyl(phi + turn * 0.4, 0.318, -0.160), cyl(phi + turn * 0.7, 0.360, lo)],
            blade(0.024, 0.4, 0.5, 1.6, 0.9),
            0.014,
            n=8,
            under_from=0.2,
        )
    # everything above the ears is combed up to the knot
    T = KNOT
    line = [
        e(p, t, -0.010)
        for p, t in (
            (0, 14),
            (24, 30),
            (46, 46),
            (66, 58),
            (90, 66),
            (118, 70),
            (150, 72),
            (180, 73),
            (210, 72),
            (242, 70),
            (270, 66),
            (294, 58),
            (314, 46),
            (336, 30),
            (360, 14),
        )
    ]

    def way(a, t):
        W = np.array(over(E3, a, T, 0.0, 0.0, len(t)))
        d = W - T
        far = np.linalg.norm(d, axis=1, keepdims=True)
        return np.where(t[:, None] > 0.6, T + d / np.maximum(far, 1e-6) * np.maximum(far, 0.022), W)

    L += fan(line, T, way, 17, [(0, 0.004), (0.3, 0.026), (0.8, 0.022), (1, 0.010)], rows=7, proxy=big, keep=0.6, s0=0.30, tip=0.16)
    # the bun: locks wound round a ball that leans back, and three ends that slipped out
    c = KNOT + [0, 0.058, 0.016]
    ax = nrm(np.array([0, 0.90, 0.43]))
    u = nrm(np.cross(ax, [1.0, 0, 0]))
    v = np.cross(ax, u)
    ball = lambda P: nrm(np.asarray(P) - c)
    for k in range(6):
        a0 = 2 * math.pi * k / 6
        W = [
            c + 0.078 * (math.sin(th) * (math.cos(a0 + th * 1.35) * u + math.sin(a0 + th * 1.35) * v) - math.cos(th) * ax * 0.78)
            for th in np.linspace(0.45, 3.25, 8)
        ]
        add(
            W,
            [(0, 0.034), (0.5, 0.056), (0.9, 0.030), (1, 0.014)],
            [(0, 0.012), (0.5, 0.022), (1, 0.008)],
            n=9,
            out=ball,
            proxy=ball,
            avoid=None,
            keep=(0.55, 0.55),
            tip=0.55,
            under_from=0.95,
            soft=0.02,
            R=0.08,
        )
    for a, far, up, w in ((76, 0.150, 0.026, 0.024), (112, 0.128, -0.020, 0.018), (200, 0.140, 0.034, 0.022), (282, 0.146, 0.000, 0.022)):
        d = math.cos(math.radians(a)) * u + math.sin(math.radians(a)) * v
        add(
            [
                c + d * 0.045 - ax * 0.02,
                c + d * 0.085 + ax * (up * 0.5 + 0.012),
                c + d * far * 0.86 + ax * up,
                c + d * far * 1.12 + ax * (up - 0.034),
            ],
            blade(w, 0.7, 0.42, 1.6, 0.9),
            0.012,
            n=8,
            avoid=None,
            under_from=0,
            soft=0,
        )
    # curtain: up from the parting, over the brow, out at the cheekbone
    for q in (-1, 1):
        for a, w, r in [
            ([(9, 22, -0.004), (36, 44, 0.010), (60, 66, 0.012), (77, 88, 0.008), (88, 107, 0.026)], 0.066, 7),
            ([(6, 26, 0.0), (22, 48, 0.018), (42, 70, 0.020), (59, 90, 0.008), (70, 111, 0.024)], 0.064, 7),
            ([(3, 28, 0.002), (10, 52, 0.022), (23, 74, 0.024), (38, 91, 0.008), (50, 107, 0.006)], 0.060, 6),
            *([([(1, 28, 0.004), (5, 53, 0.026), (12, 75, 0.028), (22, 97, 0.000)], 0.046, 5)] if q > 0 else []),
        ]:
            add([e(q * p, t, o) for p, t, o in a], blade(w, 0.30, 0.48, 1.85, 0.86), PUFF(0.036), n=16, roll=q * r)
        add(
            [e(q * 58, 56, -0.004), e(q * 75, 80, 0.006), (q * 0.330, -0.08, -0.105), (q * 0.314, -0.17, -0.132), (q * 0.340, -0.262, -0.146)],
            blade(0.032, 0.4, 0.5, 1.8, 0.9),
            PUFF(0.022),
            n=11,
            roll=q * 6,
            under_from=0.3,
        )
    add(
        [e(p, t, o) for p, t, o in ((-3, 30, 0.006), (-9, 54, 0.040), (-14, 75, 0.044), (-9, 96, 0.012))],
        blade(0.020, 0.5, 0.5, 1.7, 0.9),
        0.014,
        n=11,
        under_from=0.2,
    )
    add(
        [e(p, t, o) for p, t, o in ((4, 32, 0.010), (15, 56, 0.046), (31, 76, 0.052), (38, 92, 0.030))],
        blade(0.014, 0.5, 0.5, 1.6, 0.9),
        0.010,
        n=9,
        under_from=0.2,
    )
    return L


if __name__ == "__main__":
    save_hair("hair3", strands_())
