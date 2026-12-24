# Two plaits over the shoulders, and the two small ties for them (pin_beads).
from waves import *

TIE6 = np.array([0.248, -0.186, 0.142])  # behind and below the ear


def rope(q):
    """The middle line of a plait: from behind the ear forward over the shoulder and down in front of it."""
    return [TIE6 * [q, 1, 1], (q * 0.284, -0.240, 0.064), (q * 0.286, -0.312, -0.050), (q * 0.262, -0.400, -0.118), (q * 0.250, -0.480, -0.140), (q * 0.250, -0.540, -0.142)]


def bead(c, axis, wide, r, L, d, rnd, lean, s0=0.08, s1=0.80, k=7, small=False):
    """One leaf of a plait: a fat drop, its thick end up and outside, its thin end tucked under the next one. axis: direction of the plait, wide: sideways, d: which side."""
    a = nrm(axis * math.cos(lean) - wide * d * math.sin(lean))  # the drop points down and to the middle
    b = nrm(wide - a * (wide @ a))
    n = np.cross(a, b)
    t = np.array([0, 0.10, 0.28, 0.48, 0.70, 0.88, 1])
    R = r * np.array([0.22, 0.74, 1.0, 0.98, 0.72, 0.40, 0.05])
    bend = 0.42 * r * np.sin(math.pi * t) * d
    if small:
        t, R, bend = t[[0, 2, 3, 5, 6]], R[[0, 2, 3, 5, 6]], bend[[0, 2, 3, 5, 6]]
    m_ = len(t)
    A = np.linspace(0, 2 * math.pi, k + 1)[:-1] + 0.2
    G = np.array([[c + a * L * (x - 0.42) + b * (o + math.cos(u) * y * 0.86) + n * math.sin(u) * y * 1.12 for u in A] for x, y, o in zip(t, R, bend)])
    m = grid(G, close=True)
    m = outward(m, m["p"] - np.repeat(G.mean(1), k, 0))
    m["n"] = nrm(m["n"] + 0.3 * nrm(m["p"] - c))
    m["c"] = np.stack([np.ones(k * m_), np.tile(0.5 + 0.48 * np.cos(A + 0.9), m_), np.repeat(s0 + (s1 - s0) * t, k), np.full(k * m_, rnd)], 1)
    m["in"] = np.zeros(k * m_)
    return m


def plait(q, n=9):
    D, _ = path(rope(q), 200)
    T = nrm(np.gradient(D, axis=0))
    M = []
    for i in range(n):
        x = 0.02 + 0.93 * (i + 0.5) / n
        k = int(x * 200)
        o = nrm(np.array([q * 0.35, 0.05, -1.0]))  # the pattern looks to the front and a little outward
        w = nrm(np.cross(T[k], o))
        r = 0.0420 * (1 - 0.24 * x) * (0.86 if i == 0 else 1)
        d = 1 if i % 2 else -1
        M.append(bead(D[k] + w * d * r * 0.50, T[k], w, r, 0.150 * (1 - 0.14 * x), d, (i * 0.37) % 1, 0.62))
    return M, D[-1], T[-1]


def strands_():
    L = []
    add = smart(L, 66)
    e = lambda p, t, o=0.0: s(p, t, o, E2)
    L.append(cap(lambda p: 50 + 74 * smooth(50, 140, turned(p)), E2, -0.026, spokes=24, rings=8, top=-0.026))
    PART = [(0, 26, -0.006, 0.0), (0, 4, -0.008, 0.004), (180, 18, -0.012, -0.010), (180, 40, -0.015, 0.012), (180, 62, -0.015, -0.010), (180, 84, -0.014, 0.010)]
    for q in (-1, 1):
        T = TIE6 * [q, 1, 1]
        line = [e(q * p, t, -0.012) for p, t in ((114, 104), (107, 92), (95, 84), (80, 78), (62, 67), (40, 51), (14, 37))] + [e(p, t, o) + np.array([x, 0, 0]) for p, t, o, x in PART]
        line += [cyl(q * p % 360, r, y) for p, r, y in ((179.0, 0.272, -0.130), (177, 0.212, -0.205), (164, 0.200, -0.238), (146, 0.206, -0.240), (132, 0.224, -0.222))]

        def way(a, t, T=T):
            u, v = nrm(a - C0), nrm(T - C0)
            g = max(math.acos(float(np.clip(u @ v, -1, 1))), 1e-3)
            ra, rt = np.linalg.norm(a - C0), np.linalg.norm(T - C0)
            out = []
            for x in t:
                d = nrm((math.sin((1 - x) * g) * u + math.sin(x * g) * v) / math.sin(g))
                r = 0.36
                for _ in range(8):
                    r -= float(E2.f((C0 + r * d)[None].astype(F))[0]) - (-0.004 + 0.012 * math.sin(math.pi * x))
                low = float(smooth(-0.02, -0.16, (C0 + r * d)[1]))
                r = r * (1 - low) + (ra + (rt - ra) * x) * low
                w = float(smooth(0, 0.30, x))
                r = (ra + (rt - ra) * x) * (1 - w) + r * w if ra < 0.345 else r
                out.append(C0 + r * d)
            out = np.array(out)
            out += grad(SK, out) * np.clip(0.014 - SK.f(out.astype(F)), 0, None)[:, None]
            d = out - T
            far = np.linalg.norm(d, axis=1, keepdims=True)
            return np.where(t[:, None] > 0.72, T + d / np.maximum(far, 1e-6) * np.maximum(far, 0.024), out)

        L += fan(line, T, way, 11, [(0, 0.004), (0.25, 0.030), (0.80, 0.026), (1, 0.010)], rows=12, cols=(-1, -0.35, 0.35, 1), proxy=big, keep=0.70, s0=0.30, tip=0.12)
        M, end, d = plait(q)
        L.extend(M)
        # below the tie: a small brush that turns up at the ends
        o = lambda P, end=end: nrm(np.asarray(P) - end + [0, 0.05, 0])
        for k, (a, far, lo, w) in enumerate(((0.3, 0.040, -0.118, 0.030), (1.5, 0.034, -0.100, 0.028), (2.7, 0.044, -0.126, 0.030), (3.9, 0.036, -0.096, 0.028), (5.1, 0.042, -0.112, 0.030))):
            c = np.array([math.cos(a), 0, math.sin(a)])
            P = [end + c * 0.010 + [0, 0.012, 0], end + c * 0.026 + [0, -0.030, 0], end + c * 0.030 + [0, -0.070, 0], end + c * (far * 0.8) + [q * 0.004, lo, 0]]
            add(hook(P, 0.026, 60, lean=0, k=4, out=o), blade(w, 0.45, 0.42, 1.9, 0.95), PUFF(0.020), n=8, out=o, proxy=o, avoid=None, under_from=0.3)
        # beside the cheek: one long thin lock, one short
        P = [e(q * 24, 24, -0.006), e(q * 52, 48, 0.004), e(q * 68, 74, 0.008), (q * 0.324, -0.050, -0.132), (q * 0.316, -0.150, -0.150), (q * 0.290, -0.240, -0.172), (q * 0.262, -0.300, -0.196)]
        add(sway(P, 0.010, 0.9, 0, start=0.5), blade(0.042, 0.35, 0.50, 1.9, 0.95), PUFF(0.032), n=16, roll=q * 6)
        add([e(q * 66, 60, 0.004), e(q * 78, 82, 0.012), (q * 0.334, -0.080, -0.090), (q * 0.340, -0.150, -0.106)], blade(0.022, 0.5, 0.5, 1.8, 0.9), 0.014, n=8, under_from=0.1, roll=q * 8)
    for p, turn, low, w in ((172, 10, 0.075, 0.009), (190, -12, 0.090, 0.010), (206, -8, 0.060, 0.008)):  # fine hairs in the neck
        add([cyl(p, 0.226, -0.195), cyl(p, 0.200, -0.232), cyl(p + turn * 0.5, 0.190, -0.232 - low * 0.6), cyl(p + turn * 1.7, 0.206, -0.232 - low)], blade(w, 0.7, 0.4, 1.6, 0.9), 0.007, n=6, avoid=None, under_from=0)
    add([e(180, 70, -0.034), cyl(180, 0.278, -0.090), cyl(180, 0.226, -0.160), cyl(180, 0.194, -0.215)], blade(0.075, 0.9, 0.5, 2.6, 0.6), 0.010, n=6)
    under(L[-1])
    # fringe: parted a little to one side, open over the brow
    top = e(6, 15, -0.008)
    for a, w, r, o in [
        ([(-28, 36), (-46, 60), (-56, 80), (-60, 103)], 0.062, -6, 0),
        ([(34, 36), (50, 60), (58, 80), (60, 103)], 0.060, 6, 0),
        ([(-16, 34), (-31, 58), (-41, 78), (-45, 99)], 0.062, -5, 0.004),
        ([(-5, 33), (-14, 57), (-23, 77), (-29, 96)], 0.060, -5, 0.007),
        ([(4, 33), (0, 57), (-6, 77), (-12, 95)], 0.056, -4, 0.010),
        ([(20, 34), (32, 58), (40, 78), (44, 98)], 0.058, 5, 0.006),
        ([(12, 33), (17, 57), (21, 76), (23, 93)], 0.036, 3, 0.010),
        ([(9, 33), (8, 57), (4, 75), (3, 89)], 0.020, 0, 0.026),
    ]:
        add([top, *[e(p, t, u + o * v) for (p, t), u, v in zip(a, (0.004, 0.014, 0.008, -0.026), (0, 0.75, 1.1, 1.1))]], blade(w, 0.15, 0.52, 2.0, 0.88), PUFF(0.034), n=16, roll=r, tip=0.8)
    return L


def beads():
    """The ties: a round bead and a smaller one, light, on each plait."""
    M = []
    for q in (-1, 1):
        D, _ = path(rope(q), 200)
        t = nrm(D[-1] - D[-8])
        u = nrm(np.cross(t, [0, 0, 1.0]))
        v = np.cross(t, u)
        ring_ = [D[-1] + (u * math.cos(a) + v * math.sin(a)) * 0.026 for a in np.linspace(0, 2 * math.pi, 11)]
        M.append(tube(ring_, 0.0125, 6, 0, 5, segs=10, ends=False, up=tuple(t)))
        o = nrm(np.array([q * 0.35, 0, -1.0]))
        M.append(put(piece(egg((0, 0, 0), (0.024, 0.024, 0.022)), 0.007, 90, 0, 5), d=D[-1] + o * 0.038 + u * 0.012))
        M.append(put(piece(egg((0, 0, 0), (0.017, 0.017, 0.016)), 0.006, 60, 13, 5), d=D[-1] + o * 0.036 - u * 0.024 - t * -0.010))
    return M


if __name__ == "__main__":
    save_hair("hair6", strands_())
    save("pin_beads", cloth(beads()), "head", ff_tie=1, ff_for="hair6")
