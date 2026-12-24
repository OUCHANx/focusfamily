# Short natural curls, lively outline, for anybody.
from waves import *


def strands_():
    L = []
    add = smart(L, 44)
    e = lambda p, t, o=0.0: s(p, t, o, E1)
    side = lambda phi: 1 if phi < 180 else -1
    whirl = e(150, 13, -0.006)
    L.append(cap(lambda p: 50 + 78 * smooth(45, 125, turned(p)), E1, -0.030, rings=9, top=-0.028))

    def lock(P, w, h, d, r=0.062, turn=125, amp=0.036, waves=1.3, n=17, start=0.22, ph=0.0, **o):
        """A lock that swings once over the head and ends in an open round curl to the side d (+1, -1)."""
        P = sway(P, amp * d, waves, ph, start=start, lift=0.6)
        add(hook(P, r, turn, lean=o.pop("lean", 52) * d, tight=o.pop("tight", 0.62), k=8), blade(w, o.pop("root", 0.24), o.pop("peak", 0.52), o.pop("sharp", 1.9), 0.95), PUFF(h), n=n, **{"keep": (0.35, 0.95), "under_from": 0.35, **o})

    # neck: short and close
    for k, phi in enumerate((112, 136, 160, 181, 203, 227, 250)):
        d = 1 if k % 2 else -1
        P = [e(phi, 64, -0.008), e(phi, 88, -0.008), cyl(phi, 0.290, -0.118), cyl(phi, 0.236, -0.190), cyl(phi + d * 2, 0.218, -0.236 - 0.018 * (k % 2))]
        lock(P, 0.076, 0.036, d, r=0.052, turn=125, amp=0.016, n=12, root=0.8)
    for phi in (66, 294):  # the temple
        add([whirl, e(phi * 0.9 if phi < 180 else 360 - (360 - phi) * 0.9, 34, -0.006), e(phi, 58, -0.004), e(phi, 78, -0.004), e(phi, 92, -0.004)], blade(0.085, 0.25, 0.5, 2.2, 0.9), PUFF(0.030), n=10)
    # round the back and over the ears
    for k, phi in enumerate((74, 100, 128, 156, 184, 212, 240, 266, 290)):
        d = 1 if k % 2 else -1
        lo = (-0.070, -0.110, -0.078, -0.126)[k % 4] * (0.5 if turned(phi) < 95 else 1)
        P = [whirl, e(150 + (phi - 150) * 0.72, 30, 0.000), e(phi, 56, 0.006), e(phi, 78, 0.014), cyl(phi, 0.342, lo)]
        lock(P, 0.100, 0.052, d, n=20, r=0.062, turn=125, lean=62, peak=0.47, sharp=1.8)
    # upper row: half a step on, shorter, its curls stand off the round
    for k, phi in enumerate((58, 88, 119, 150, 181, 212, 243, 274, 304)):
        d = -1 if k % 2 else 1
        P = [whirl, e(150 + (phi - 150) * 0.78, 24, 0.010), e(phi, 42, 0.022), e(phi, 60 + 6 * (k % 3), 0.034)]
        lock(P, 0.084, 0.046, d, r=0.058, turn=125, amp=0.030, waves=1.1, n=17, root=0.4, lean=76, peak=0.44, sharp=1.7)
    # crown: three that will not lie down
    for k, (phi, th, up) in enumerate(((36, 30, 0.034), (150, 34, 0.036), (268, 30, 0.036))):
        d = 1 if k % 2 else -1
        lock([whirl, e(phi, th * 0.45, 0.016), e(phi, th, up)], 0.058, 0.034, d, r=0.050, turn=130, amp=0.016, waves=0.8, n=13, root=0.5, lean=62, peak=0.42, sharp=1.7)
    # fringe: open curls that fall in different directions over the brow
    for a, w, d, r in (
        ([(-38, 34), (-54, 58), (-64, 78), (-66, 92)], 0.078, -1, 0.048),
        ([(18, 34), (44, 58), (60, 78), (64, 92)], 0.082, 1, 0.048),
        ([(-28, 32), (-36, 56), (-42, 75), (-40, 89)], 0.082, -1, 0.046),
        ([(4, 32), (24, 56), (38, 75), (42, 89)], 0.084, 1, 0.046),
        ([(-19, 31), (-14, 55), (-16, 73), (-21, 86)], 0.080, -1, 0.044),
        ([(-8, 31), (5, 55), (12, 73), (12, 87)], 0.080, 1, 0.044),
    ):
        P = [whirl, *[e(p, t, o) for (p, t), o in zip(a, (0.010, 0.026, 0.024, 0.006))]]
        lock(P, w, 0.044, d, r=r, turn=100, amp=0.026, waves=1.1, n=17, lean=84, tip=0.85, root=0.16, start=0.35)
    # one spring that fell on the brow
    P = [e(-10, 42, 0.012), e(-7, 60, 0.044), e(-3, 76, 0.038), e(-2, 88, 0.010)]
    add(hook(P, 0.027, 300, lean=-88, tight=0.5, k=10), blade(0.024, 0.5, 0.5, 2.4, 0.95), 0.014, n=17, under_from=0.1, tip=0.9)
    # before the ears
    for q in (-1, 1):
        P = [whirl, e(q * 70, 40, 0.0), e(q * 79, 64, 0.004), e(q * 82, 84, 0.006), (q * 0.328, -0.070, -0.066), (q * 0.314, -0.140, -0.092)]
        lock(P, 0.060, 0.034, -q, r=0.040, turn=130, amp=0.012, n=15, root=0.12)
    return L


def out_of_skin(m, L):
    """Inner sides of the curls that lie too deep in the head come up to just under the skin."""
    m["p"] += (grad(SK, m["p"]) * np.clip(-0.004 - SK.f(m["p"].astype(F)), 0, None)[:, None]).astype(F)


if __name__ == "__main__":
    save_high("hair4", strands_(), after=out_of_skin)
