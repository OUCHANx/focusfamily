# Short hair that stands up: swept to the top and back.
from waves import *


def strands_():
    """The forehead is free: the front goes up and to one side in few large locks, the crown stands to the back, the sides lie close and point backwards. One lock has fallen over the brow."""
    L = []
    add = adder(L, 47)
    e = lambda p, t, o=0.0: s(p, t, o, E1)
    side = lambda phi: 1 if phi < 180 else -1
    L.append(cap(lambda p: 53 + 74 * smooth(40, 118, turned(p)), E1, -0.030, rings=9))
    for k, phi in enumerate((112, 131, 150, 170, 190, 210, 229, 248)):  # neck: close, ends in points
        q = side(phi)
        add(
            [e(phi, 64, -0.012), e(phi, 88, -0.012), cyl(phi, 0.270, -0.125), cyl(phi, 0.214, -0.198), cyl(phi + q * 5, 0.206, -0.236), cyl(phi + q * 11, 0.236, -0.276 + 0.030 * (k % 2))],
            blade(0.056, 0.8, 0.42, 2.0, 0.85),
            PUFF(0.026),
            n=10,
            under_from=0.3,
        )
    # sides: from the temple backwards
    for q in (-1, 1):
        for a, w in (
            ([(58, 50, -0.006), (76, 62, 0.004), (94, 78, 0.008), (110, 92, 0.034)], 0.062),
            ([(60, 62, -0.008), (76, 76, 0.002), (92, 90, 0.004), (106, 104, 0.024)], 0.054),
            ([(64, 78, -0.010), (74, 90, 0.000), (84, 102, 0.000), (92, 114, 0.006)], 0.040),
            ([(40, 60, -0.008), (54, 68, 0.004), (68, 84, 0.006), (74, 104, 0.000)], 0.050),
            ([(66, 40, 0.0), (88, 50, 0.012), (110, 64, 0.022), (128, 76, 0.060)], 0.070),
        ):
            add([e(q * p, t, o) for p, t, o in a], blade(w, 0.30, 0.42, 1.8, 0.9), PUFF(0.034), n=11, roll=q * 6)
    # behind: layers that look backwards and out
    for k, (phi, t0, t1, up, w, turn) in enumerate((
        (122, 58, 104, 0.050, 0.080, 9),
        (148, 56, 98, 0.058, 0.086, -6),
        (175, 58, 106, 0.050, 0.084, 7),
        (203, 56, 99, 0.060, 0.088, -7),
        (230, 58, 105, 0.050, 0.082, -9),
    )):
        add(
            [e(phi, t0 - 16, -0.008), e(phi, t0 + 4, 0.010), e(phi + turn * 0.4, (t0 + t1) / 2 + 4, 0.022), e(phi + turn, t1, up)],
            blade(w, 0.35, 0.42, 1.75, 0.95),
            PUFF(0.042),
            n=12,
            roll=side(phi) * -4,
        )
    # the crown: a smooth ground from the whirl, on it spikes that grow out of the head and all fly away from the face
    whirl = e(172, 12, -0.004)
    for k, phi in enumerate(range(0, 360, 40)):
        add([whirl, e(phi, 22, 0.0), e(phi + 5, 42, 0.004), e(phi + 9, 66, 0.004)], blade(0.115, 0.3, 0.55, 1.9, 0.9), PUFF(0.024), n=6, roll=-3, under_from=0.9)

    def spike(phi, th, length, w, up=0.55, turn=0.25):
        b = e(phi, th, -0.034)
        n = grad(E1, b[None])[0]
        f = np.array([turn, 0.20 - 0.75 * float(smooth(70, 150, turned(phi))), 1.0 - 0.75 * float(smooth(90, 170, turned(phi)))])
        f = nrm(f - (f @ n) * n)
        add(
            [b, b + f * length * 0.28 + n * 0.036, b + f * length * 0.62 + n * (0.030 + 0.20 * up * length), b + f * length + n * (0.022 + up * length)],
            blade(w, 0.62, 0.34, 1.45, 1.0),
            PUFF(0.040),
            n=10,
            roll=4,
            under_from=0.12,
        )

    for row in (
        [(-78, 48, 0.24, 0.062, 0.20), (-104, 58, 0.23, 0.062, 0.28), (78, 50, 0.23, 0.064, 0.32), (104, 58, 0.23, 0.062, 0.28)],
        [(134, 56, 0.24, 0.074, 0.24), (170, 57, 0.25, 0.078, 0.20, -0.2), (206, 55, 0.24, 0.076, 0.24, 0.3), (238, 57, 0.23, 0.070, 0.24)],
        [(118, 37, 0.24, 0.072, 0.34), (152, 34, 0.26, 0.078, 0.28), (190, 33, 0.25, 0.076, 0.30, 0.5), (228, 36, 0.25, 0.074, 0.32)],
        [(-62, 39, 0.23, 0.056, 0.20, 0.6), (-36, 42, 0.20, 0.050, 0.34, 1.8), (-6, 39, 0.27, 0.060, 0.32, 2.2), (24, 42, 0.20, 0.050, 0.32, 2.4), (52, 42, 0.26, 0.060, 0.28, 2.0)],
        [(-80, 27, 0.25, 0.060, 0.26, -0.1), (-20, 21, 0.24, 0.054, 0.38, 2.4), (60, 20, 0.27, 0.060, 0.30, 1.8), (176, 10, 0.24, 0.064, 0.34, 1.0)],
    ):
        for q in row:
            spike(*q)
    # the front: up from a parting at the side, over the forehead, out at the tips
    root = e(-22, 30, 0.004)
    for a, w, r in (
        ([(-46, 40, 0.004), (-60, 58, 0.018), (-68, 76, 0.018), (-72, 96, 0.020)], 0.060, -7),
        ([(-34, 42, 0.010), (-46, 58, 0.030), (-54, 74, 0.030), (-56, 91, 0.028)], 0.058, -6),
        ([(40, 38, 0.006), (62, 54, 0.016), (76, 70, 0.018), (86, 90, 0.030)], 0.062, 7),
        ([(22, 38, 0.010), (46, 54, 0.026), (62, 68, 0.030), (74, 84, 0.040)], 0.066, 7),
        ([(4, 40, 0.012), (26, 56, 0.034), (43, 69, 0.036), (57, 86, 0.032)], 0.068, 7),
        ([(-14, 42, 0.012), (4, 58, 0.038), (20, 72, 0.040), (34, 90, 0.022)], 0.066, 6),
        ([(-26, 44, 0.012), (-22, 60, 0.036), (-12, 75, 0.036), (2, 93, 0.008)], 0.056, 5),
    ):
        add([root, *[e(p, t, o) for p, t, o in a]], blade(w, 0.15, 0.48, 1.75, 0.95), PUFF(0.040), n=15, roll=r, dens=1.45)
    add([e(-34, 46, 0.010), e(-38, 62, 0.042), e(-36, 78, 0.040), e(-28, 95, 0.010)], blade(0.026, 0.4, 0.46, 1.7, 0.95), 0.015, n=11, under_from=0.2)
    return L


def open_air(m, L):
    """The inner sides of the spikes stand in the open air: in light hair they would be dull red corners."""
    a, q = m["c"][:, 0], (join(L)["in"] == 1) & (m["p"][:, 1] > 0.24)
    a[q] = np.maximum(a[q], 0.80)


if __name__ == "__main__":
    save_high("hair12", strands_(), after=open_air)
