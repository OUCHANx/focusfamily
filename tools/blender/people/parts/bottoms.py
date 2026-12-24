# Trousers: cargo, denim, shorts to the knee, overall with a bib; socks with stripes. (Cotton trousers: trousers.py; pyjama trousers: pajama.py)
from w_tools import *
from trousers import hips
from skirt import skirt

AX = [(0, 0, 0), (0, KNEE, -0.002), (0, -0.36, 0.012)]


def hips_with(back=None, wide=0.0):
    m = hips()[0]
    if wide:
        w = smooth(0.40, 0.44, m["p"][:, 1])[:, None]
        m["p"] = m["p"] + nrm(m["p"] * [1, 0, 1]) * wide * w
    return [m]


SEAT = blend(grow(BODY, 0.0105), stick((-HIP[0], 0.44, 0), (-HIP[0], 0.30, 0), 0.0645), stick((HIP[0], 0.44, 0), (HIP[0], 0.30, 0), 0.0645), k=0.03)


# ---------- cargo ----------
def leg_cargo():
    """Wide, with a pocket in front of the thigh (flap, button) and a hem that is pulled together with a cord."""
    s = blend(stick((0, 0.02, 0), (0, KNEE, -0.002), 0.0655, 0.0625), stick((0, KNEE, -0.002), (0, -0.40, 0.014), 0.0625, 0.0670), k=0.02)
    s = blend(s, ring((0, -0.278, 0.006), 0.050, 0.0185, axis=(0, 1, 0.16)), ring((0, KNEE - 0.008, 0.004), 0.047, 0.0175, axis=(0, 1, -0.25)), k=0.016)
    base = limb(cut(s, above(-0.306), k=0.020), AX, (0.0, -0.045, -0.090, -0.126, -0.154, -0.176, -0.198, -0.224, -0.252, -0.276, -0.294, -0.304), n=12, cap=(1, 45), smooth_n=0.006)
    M = [base, rings(stick((0, -0.25, 0.006), (0, -0.40, 0.014), 0.0610, 0.0620), AX, (-0.292, -0.298, -0.318, -0.324), 12, 2, t0=0.85)]
    M += patch(soft(rect(0, -0.105, 0.060, 0.066), 0.010, 2), s, 0.0085, 0, on=base, step=0.030)
    M += patch(soft([(-0.034, -0.070), (0.034, -0.070), (0.034, -0.090), (0, -0.099), (-0.034, -0.090)], 0.004, 2), s, 0.0130, 2, on=base, step=0.034)
    M += button(s, 0, -0.086, 0.0070, 0.0045, 6, n=6, off=0.0120, hole=0)
    # ends of the cord
    for q in (-1, 1):
        P = laid(grow(s, -0.001), [(q * 0.006, -0.303, -0.08), (q * 0.013, -0.322, -0.08)], 6)
        P = [np.array([q * 0.005, -0.304, -0.0525]), np.array([q * 0.013, -0.330, -0.0555])]
        M += [tube(P, 0.0036, 4, 13, segs=1)]
    return M


# ---------- denim ----------
def leg_denim():
    """Straight, seams with golden thread, the hem turned up so that the light inner side shows."""
    s = blend(stick((0, 0.02, 0), (0, KNEE, -0.004), 0.0635, 0.0565), stick((0, KNEE, -0.004), (0, -0.40, 0.016), 0.0565, 0.0660), k=0.02)
    s = blend(s, ring((0, KNEE - 0.004, 0.008), 0.040, 0.0165, axis=(0, 1, -0.28)), k=0.014)
    base = limb(cut(s, above(-0.312), k=0.004), AX, (0.0, -0.050, -0.096, -0.128, -0.154, -0.176, -0.198, -0.224, -0.254, -0.284, -0.306), n=12, cap=(1, 45), smooth_n=0.006, end=0)
    cuff = grow(s, 0.0058)
    M = [base, rings(cuff, AX, (-0.278, -0.282, -0.322, -0.327), 12, 3, t0=0.90, t1=0.55)]
    a = np.arange(13) / 12 * TAU + math.pi / 2
    for y in (-0.288, -0.317):
        mid = np.array([0, y, np.interp(-y, [0, -KNEE, 0.36], [0, -0.002, 0.012])])
        g = shoot(grow(cuff, -0.0002), np.tile(mid, (13, 1)), level(a), 0.14)
        M += [tube(g, 0.0016, 3, 6, segs=12, ends=False, up=(0, 1, 0))]
    # the outer seams (one is seen at each side)
    for q in (-1, 1):
        P = [(q * 0.07, y, 0.004) for y in (-0.030, -0.080, -0.125, -0.154, -0.176, -0.198, -0.240, -0.276)]
        M += [lane(s, P, 0.0020, 2, 0.0010, deep=0.003)]
    return M


def hips_denim():
    M = hips_with()
    for q in (-1, 1):  # pockets behind with a line of thread
        c = (q * 0.062, 0.398)
        p = [(c[0] - 0.029, c[1] + 0.024), (c[0] + 0.029, c[1] + 0.024), (c[0] + 0.029, c[1] - 0.014), (c[0], c[1] - 0.030), (c[0] - 0.029, c[1] - 0.014)]
        M += patch(p, SEAT, 0.0050, 0, side=1, on=M[0], step=0.035)
        M += [seam([(c[0] - 0.026, c[1] + 0.012), (c[0], c[1] - 0.001), (c[0] + 0.026, c[1] + 0.012)], SEAT, 0.0034, 0.0075, 6, side=1, on=M[0], step=0.03)]
    M += patch(rect(0.074, 0.440, 0.040, 0.020), SEAT, 0.0050, 12, side=1, on=M[0], step=0.05)
    return M


# ---------- shorts ----------
def leg_shorts():
    """Bare shin (colour 0 = skin), a plain short sock (first accent), the leg of the shorts to the knee (second accent = cloth): ff_bare, ff_short."""
    SK_ = [(0, 0, 0), (0, KNEE, -0.003), (0, -0.345, 0.006)]
    top_ = -0.268
    skin_ = limb(cut(LEG, above(top_ - 0.012), k=0.002), SK_, (-0.110, -0.140, -0.160, -0.180, -0.202, -0.230, top_ - 0.010), n=12, cap=(), end=0)
    sock = limb(cut(grow(LEG, 0.0050), above(-0.356)), SK_, (top_, -0.290, -0.316, -0.338, -0.352), n=12, zone=13, cap=(), end=0)
    band = rings(grow(LEG, 0.0085), SK_, (top_ + 0.004, top_, top_ - 0.018, top_ - 0.022), 12, 13, 1, t0=0.90, t1=0.93)
    s = blend(stick((0, 0.02, 0), (0, -0.20, 0.002), 0.0650, 0.0720), k=0.01)
    A = [(0, 0, 0), (0, -0.20, 0.002)]
    leg = limb(cut(s, above(-0.148), k=0.005), A, (0.0, -0.045, -0.085, -0.115, -0.135, -0.144), n=14, zone=14, cap=(1, 45), smooth_n=0.006, end=0.70)
    line = rings(grow(s, 0.0022), A, (-0.122, -0.126, -0.136, -0.140), 14, 1, t0=0.965, t1=0.965)
    return [skin_, sock, band, leg, line]


# ---------- socks with stripes ----------
def leg_stripe():
    """Socks with stripes up to under the knee: white and the colour of the sock."""
    from socks import AXIS as SA, TOP

    skin_ = limb(cut(LEG, above(TOP - 0.012), k=0.002), SA, (0.0, -0.060, -0.105, -0.132, -0.156, -0.180, -0.202, TOP - 0.010), n=12, cap=(1, 45), end=0)
    sock = limb(cut(grow(LEG, 0.0050), above(-0.356)), SA, (TOP, -0.224, -0.244, -0.270, -0.300, -0.328, -0.352), n=12, zone=1, pat=12, cap=(), end=0)
    band = rings(grow(LEG, 0.0080), SA, (TOP + 0.004, TOP, TOP - 0.018, TOP - 0.022), 12, 13, 1, t0=0.90, t1=0.93)
    return [skin_, sock, band]


# ---------- overall ----------
WAIST = blend(grow(HOODIE, 0.009), egg((0, 0.455, 0.002), (0.158, 0.075, 0.144)), egg((0, 0.525, -0.098), (0.108, 0.070, 0.062)), k=0.05)


def leg_overall():
    s = blend(stick((0, 0.02, 0), (0, KNEE, -0.002), 0.0740, 0.0665), stick((0, KNEE, -0.002), (0, -0.40, 0.012), 0.0665, 0.0680), k=0.02)
    s = blend(s, ring((0, KNEE - 0.004, 0.006), 0.050, 0.0175, axis=(0, 1, -0.24)), k=0.014)
    cuff = grow(s, 0.0058)
    base = limb(cut(s, above(-0.310), k=0.004), AX, (0.0, -0.050, -0.096, -0.128, -0.154, -0.176, -0.198, -0.224, -0.254, -0.284, -0.304), n=12, cap=(1, 45), smooth_n=0.006, end=0)
    M = [base, rings(cuff, AX, (-0.274, -0.279, -0.318, -0.324), 12, 3, t0=0.90, t1=0.55)]
    # a patch on the knee
    M += [onto(soft(rect(0.004, -0.170, 0.044, 0.040), 0.010, 2), s, 0.0060, 13, on=base, step=0.016)]
    return M


def hips_overall():
    return hips_with()


def bib():
    """The upper part of the overall: it goes with the chest. Wide enough for the thickest pullover."""
    W = WAIST
    M = [trunk(W, 0.368, side=7, n=26, upto=0.548, tuck=0.97, smooth_n=0.007, spread=(0.368, 0.384, 0.404, 0.430, 0.462, 0.500, 0.548))]
    # it runs down into the wide legs in one long line, without a step
    y = M[0]["p"][:, 1]
    w = smooth(0.352, 0.446, y)[:, None]
    a = np.arctan2(M[0]["p"][:, 0], M[0]["p"][:, 2])
    low_ = np.stack([np.sin(a) * 0.150, y, np.cos(a) * 0.050], 1)
    M[0]["p"] = low_ * (1 - w) + M[0]["p"] * w
    M[0]["n"] = nrm(M[0]["n"] * w + nrm(M[0]["p"] * [1, 0, 1.5]) * (1 - w))
    M[0] = lit(M[0])
    base = M[0]
    top_, low = 0.712, 0.520
    P = soft([(-0.074, top_), (0.074, top_), (0.080, 0.640), (0.104, low), (-0.104, low), (-0.080, 0.640)], 0.010, 2)
    # the bib as an even sheet: rows from the waist upwards
    ys = np.linspace(0.540, top_, 6)
    w = np.interp(ys, [0.520, 0.560, 0.640, top_], [0.112, 0.092, 0.080, 0.075])
    u = np.array([-1.0, -1.0, -0.96, -0.6, -0.2, 0.2, 0.6, 0.96, 1.0, 1.0])
    G = []
    L = blend(grow(HOODIE, 0.0150), egg((0, 0.525, -0.100), (0.108, 0.070, 0.068)), k=0.04)
    for y, ww in zip(ys, w):
        q = shoot(L, np.stack([u * 0, u * 0 + y, u * 0], 1), nrm(np.stack([u * ww, u * 0, -np.sqrt(np.maximum(0.150**2 - (u * ww) ** 2, 1e-4))], 1)))
        q[0] = q[1] - nrm(q[1] * [1, 0, 1]) * 0.012
        q[-1] = q[-2] - nrm(q[-2] * [1, 0, 1]) * 0.012
        G.append(q)
    G.append(G[-1] - nrm(G[-1] * [1, 0, 1]) * 0.010)
    G = np.array(G)
    b = outward(grid(G, 0), (G * [1, 0, 1]).reshape(-1, 3))
    b["n"] = nrm(b["n"] * 0.35 + normals(L, G.reshape(-1, 3).astype(F), 0.008).astype(float))
    M.append(b)
    # a pocket on the bib with a small star, the line at the upper edge
    M += patch(soft([(-0.038, 0.650), (0.038, 0.650), (0.038, 0.596), (0.026, 0.584), (-0.026, 0.584), (-0.038, 0.596)], 0.006, 2), L, 0.0050, 0, on=b, step=0.035)
    M += [seam([(-0.036, 0.641), (0.036, 0.641)], L, 0.0040, 0.0078, 3, on=b, step=0.02)]
    M += [seam([(-0.070, 0.700), (0.070, 0.700)], L, 0.0036, 0.0028, 3, on=b, step=0.02)]
    # straps: over the shoulders, crossed behind
    Lk = cut(grow(HOODIE, 0.0050), below(0.900), k=0.03)
    for q in (1, -1):
        way = [(q * 0.060, 0.690, -0.16), (q * 0.064, 0.760, -0.15), (q * 0.070, 0.830, -0.11), (q * 0.074, 0.875, -0.05), (q * 0.074, 0.890, 0.01), (q * 0.066, 0.865, 0.08), (q * 0.046, 0.800, 0.13), (q * 0.018, 0.730, 0.15), (q * -0.012, 0.655, 0.16), (q * -0.042, 0.580, 0.17), (q * -0.056, 0.535, 0.18)]
        M += [lane(Lk, way, 0.0135, 0, 0.0075 if q > 0 else 0.0050, deep=0.0045)]
        M += button(L, q * 0.060, 0.692, 0.0130, 0.0070, 6, n=8, off=0.0050, hole=0)
        M += button(W, q * -0.056, 0.538, 0.0105, 0.0060, 6, n=7, off=0.0060, hole=0, side=1)
    # pockets at the sides
    for q in (-1, 1):
        M += [seam([(q * 0.070, 0.528), (q * 0.098, 0.505), (q * 0.122, 0.500)], W, 0.0040, 0.0030, 3, on=base, step=0.016)]
    return M


if __name__ == "__main__":
    m = skirt()  # the plain pleats of a school uniform
    m[0]["c"][:, 3] = 0
    save("skirt_plain", cloth(m), "body")
    for n, h in (("cargo", hips_with()), ("denim", hips_denim()), ("shorts", hips_with()), ("overall", hips_overall())):
        save("hips_" + n, cloth(h), "body", **({"ff_with": "neck_bib"} if n == "overall" else {}))
    save("leg_cargo", cloth(leg_cargo()), "limb")
    save("leg_denim", cloth(leg_denim()), "limb")
    save("leg_shorts", cloth(leg_shorts()), "limb", ff_bare=1, ff_short=1)
    save("leg_stripe", cloth(leg_stripe()), "limb", ff_bare=1)
    save("leg_overall", cloth(leg_overall()), "limb")
    # a pullover goes INTO an overall: figure.js pulls the lower part of the top in (tucked), the bib by the same measure
    B = bib()
    for m in B:
        m["p"] = m["p"] * [1, 1, 1] * np.stack([(s := 1 - 0.24 * (1 - smooth(0.54, 0.70, m["p"][:, 1]))), s * 0 + 1, s], 1)
    save("neck_bib", top(B), "body")
