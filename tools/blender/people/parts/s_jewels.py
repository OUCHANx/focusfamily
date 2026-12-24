# 金のイヤリング and リボン (a bow in the hair; it sits at the clip place of every hair, like the stars).
from s_tools import *
from ornaments import bow_loop, bow_tail


def earrings():
    """A small ring in the ear, a star and a drop that hang from it: they show below every bob."""
    M = []
    for q in (1, -1):
        c = np.array([q * 0.318, -0.122, 0.018])
        t = np.linspace(0, 2 * math.pi, 11)
        M += [tube([(c[0], c[1] - 0.014 + 0.017 * math.cos(a), c[2] + 0.017 * math.sin(a)) for a in t], 0.0045, 5, 0, 5, segs=10, ends=False, up=(1.0, 0, 0))]
        M += [tube([c + [0, -0.030, 0], c + [q * 0.002, -0.050, 0]], 0.0028, 4, 0, 5, segs=1)]
        M += [put(puffy(soft(np.array(star(0.029, 0.54)), 0.006), 0.011, 96, 0, 5, cell=0.004), T=rot(0, q * -52, 0), d=c + [q * 0.004, -0.074, -0.002])]
        M += [put(piece(blend(ball((0, 0, 0), 0.0105), ball((0, 0.012, 0), 0.0045), k=0.010), 0.004, 50, 13, 5), d=c + [q * 0.004, -0.114, -0.002])]
    return M


def ribbon():
    """A soft bow: two full loops, two ends, a knot, a thin light edge on the ends."""
    M = []
    for d in (1, -1):
        loop = bow_loop(8, 10) if d > 0 else flipx(bow_loop(8, 10))
        M.append(put(loop, T=rot(0, 0, 12 * d), d=(0, 0, -0.012), s=0.92))
    for a in (30, -24):
        M += [put(m, T=rot(8, 0, a), d=(0, -0.004, -0.004), s=0.95) for m in bow_tail(a * 0)]
    M.append(put(piece(egg((0, 0, 0), (0.0200, 0.0235, 0.026)), 0.006, 50, 2), d=(0, 0, -0.016)))
    M.append(put(piece(prism(soft(np.array(star(0.0125, 0.55)), 0.003), 0.010, 0.003), 0.004, 40, 13, 5), d=(0, 0, -0.043)))
    return M


if __name__ == "__main__":
    save("pin_earrings", cloth(earrings(), reach=0.02), "head")
    save("pin_ribbon", cloth(ribbon()), "head", ff_pin=1)
