# Half-long waves, parted at the side; one side falls over the cheek, the other is tucked behind the ear.
from waves import *


def strands_():
    L = []
    add = smart(L, 41)
    e = lambda p, t, o=0.0: s(p, t, o, E3)
    side = lambda phi: 1 if phi < 180 else -1
    crown = e(24, 7, 0.002)
    W = dict(y0=-0.075, per=0.215, top=0.17, full=-0.02)
    L.append(cap(lambda p: 46 + 78 * smooth(40, 105, turned(p)), E3, -0.030, rings=8, top=-0.010))
    # ground, dark and close
    for k, phi in enumerate(np.linspace(112, 262, 7)):
        q = side(phi)
        P = [e(phi, 62, -0.022), e(phi, 86, -0.018), cyl(phi, 0.276, -0.130), cyl(phi, 0.236, -0.230), cyl(phi, 0.222, -0.330), cyl(phi + 4 * q, 0.250, -0.400 + 0.03 * (k % 2))]
        add(crest(P, 0.012, 0.0, **W), blade(0.082, 0.9, 0.5, 2.0, 0.9), PUFF(0.024), n=11, under_from=0.4, soft=0.02)
        under(L[-1])
    # the long locks
    LONG = [
        (114, 0.090, -0.410, 0.318, 7),
        (138, 0.100, -0.462, 0.316, 9),
        (163, 0.084, -0.418, 0.308, 7),
        (187, 0.100, -0.474, 0.304, -6),
        (212, 0.086, -0.424, 0.312, -9),
        (237, 0.100, -0.462, 0.322, -10),
        (263, 0.090, -0.408, 0.336, -10),
    ]
    for k, (phi, w, lo, far, tip) in enumerate(LONG):
        q = side(phi)
        near = 150 + (phi - 150) * 0.68
        P = [crown, e(near, 30, 0.006), e(phi, 57, 0.004), e(phi, 82, 0.004), cyl(phi, 0.318, -0.110), cyl(phi, 0.302, -0.220), cyl(phi, 0.298, -0.330), cyl(phi + tip * 0.6, far + 0.010, lo)]
        P = hook(crest(P, 0.022, 0.036, turn=0.25 * math.sin(k * 2.1), **W), 0.060, 65, lean=-55)
        add(P, blade(w, 0.10, 0.50, 2.2, 0.95), PUFF(0.044), n=22, roll=q * 3, soft=0.015, keep=(0.35, 0.95))
        if k % 2 == 0:
            P = [cyl(phi + 13, 0.312, -0.080), cyl(phi + 13, 0.300, -0.180), cyl(phi + 12, 0.284, -0.290), cyl(phi + 12 + tip * 1.4, far + 0.004, lo + 0.030)]
            add(hook(crest(P, 0.022, 0.034, turn=0.5, **W), 0.045, 80, lean=-55), blade(0.032, 0.3, 0.46, 1.8, 0.95), PUFF(0.020), n=14, under_from=0.3, roll=q * 5, soft=0.02)
    # upper layer
    for k, (phi, w, lo) in enumerate(((124, 0.076, -0.222), (172, 0.086, -0.262), (222, 0.078, -0.232))):
        q = side(phi)
        P = [crown, e(150 + (phi - 150) * 0.68, 30, 0.008), e(phi, 58, 0.016), e(phi, 82, 0.018), cyl(phi, 0.332, -0.100), cyl(phi + q * 6, 0.336, lo)]
        add(hook(crest(P, 0.022, 0.034, turn=0.5 - 0.5 * k, **W), 0.055, 75, lean=-55), blade(w, 0.10, 0.48, 1.9, 0.95), PUFF(0.034), n=17, roll=q * 3, soft=0.015, keep=(0.35, 0.95))
    # the parting stands at +22 degrees; from it everything goes up, over and down
    pt = lambda t, o=0.0: e(22, t, o)
    for q, a in ((-1, ((-70, 26), (-90, 52), (-96, 80))), (1, ((56, 26), (84, 46), (100, 68)))):  # fills the place between parting and back
        add([pt(9, 0.002), *[e(p, t, o) for (p, t), o in zip(a, (0.000, 0.002, -0.004))], cyl(a[-1][0], 0.305, -0.110)], blade(0.112, 0.35, 0.5, 2.0, 0.9), PUFF(0.024), n=11, roll=q * 4)
    # the full side: over the brow, along the cheek, out at the end
    for k, (root, a, w, r, am) in enumerate(
        (
            (13, [(-30, 32, 0.002), (-64, 54, 0.006), (-82, 78, 0.008)], 0.090, -6, [(-0.326, -0.090, -0.040), (-0.312, -0.190, -0.060), (-0.296, -0.300, -0.080), (-0.320, -0.420, -0.100)]),
            (19, [(-16, 36, 0.008), (-48, 56, 0.014), (-68, 79, 0.016)], 0.090, -6, [(-0.328, -0.080, -0.110), (-0.314, -0.180, -0.130), (-0.288, -0.280, -0.150), (-0.290, -0.370, -0.180)]),
            (26, [(-2, 42, 0.014), (-30, 62, 0.024), (-51, 84, 0.018)], 0.094, -6, [(-0.296, -0.066, -0.196), (-0.300, -0.140, -0.204), (-0.284, -0.230, -0.206)]),
            (33, [(8, 50, 0.016), (-12, 68, 0.024), (-30, 85, 0.006)], 0.072, -5, [e(-43, 99, -0.018), e(-53, 108, -0.002)]),
        )
    ):
        P = [pt(root, -0.002), *[e(*x) for x in a], *am]
        P = crest(P, 0.022, 0.026, turn=-0.3 * k, **{**W, "top": 0.04, "full": -0.10}) if k < 3 else P
        add(hook(P, 0.050, 60, lean=-35) if k < 3 else P, blade(w, 0.30, 0.48, 2.0, 0.92), PUFF(0.042), n=21, roll=r, soft=0.02, keep=(0.35, 0.9))
    add([pt(36, 0.004), e(10, 58, 0.032), e(-1, 76, 0.026), e(-3, 94, -0.012)], blade(0.036, 0.4, 0.5, 1.8, 0.95), 0.018, n=13, under_from=0.3, soft=0.03)
    # the other side: over the temple, then back and behind the ear
    for k, (root, a, w) in enumerate(
        (
            (35, [(30, 58, 0.010), (46, 79, 0.006), (68, 92, 0.004), (96, 91, 0.014)], 0.060),
            (28, [(37, 50, 0.014), (60, 71, 0.012), (86, 82, 0.014), (110, 90, 0.018)], 0.094),
            (18, [(48, 36, 0.010), (78, 55, 0.012), (102, 72, 0.012), (122, 90, 0.014)], 0.100),
        )
    ):
        lo = (-0.310, -0.405, -0.372)[k]
        ph = (108, 114, 126)[k]
        P = [pt(root, -0.002), *[e(*x) for x in a], cyl(ph, 0.312, -0.120), cyl(ph, 0.284, -0.215), cyl(ph - 3, 0.276, -0.300), cyl(ph - 9, 0.310, lo)]
        P = crest(P, 0.022, 0.034, turn=0.3 * k, **{**W, "top": -0.04, "full": -0.16})
        add(hook(P, 0.050, 60, lean=35), blade(w, 0.35, 0.44, 2.0, 0.92), PUFF(0.036), n=21, roll=6, soft=0.015, keep=(0.35, 0.9))
    # a wisp before the free ear
    add(hook(sway([e(50, 72, 0.000), e(64, 86, 0.010), (0.318, -0.080, -0.112), (0.304, -0.160, -0.130)], 0.008, 0.8, 0), 0.030, 110), blade(0.022, 0.5, 0.4, 1.7, 0.95), 0.013, n=13, under_from=0.2, soft=0.02)
    return L


if __name__ == "__main__":
    save_high("hair7", strands_(), 0.002)
