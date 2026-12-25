# さんそパック: two round tanks on a frame, a hose to the shoulder, a dial that smiles, two small nozzles.
from s_tools import *
from backpack import backpack


def straps(zone=2):
    """The same straps as the rucksack: hands find them."""
    S = grow(HOODIE, 0.005)
    M = []
    for q in (-1, 1):
        way = laid(S, [(q * 0.078, 0.868, 0.070), (q * 0.080, 0.900, 0.004), (q * 0.082, 0.850, -0.090), (q * 0.088, 0.760, -0.120), (q * 0.104, 0.670, -0.110), (q * 0.140, 0.600, -0.050), (q * 0.150, 0.575, 0.040), (q * 0.120, 0.570, 0.110)], 6)
        M += [tube([(q * 0.072, 0.790, 0.150), *way, (q * 0.080, 0.572, 0.165)], 0.0165, 6, zone, segs=13, up=lambda C: grad(S, C), flat=0.30)]
    return M


def oxygen():
    M = straps(2)
    y0 = 0.655
    for q in (1, -1):
        c = np.array([q * 0.058, y0, 0.205])
        M += [put(spin([(0.0, -0.128), (0.030, -0.124), (0.049, -0.108), (0.054, -0.088), (0.054, 0.072), (0.048, 0.096), (0.030, 0.112), (0.014, 0.116)], 12, 0, crease=70), d=c)]
        M += [put(spin([(0.0555, -0.070), (0.0565, -0.066), (0.0565, -0.040), (0.0555, -0.036)], 12, 13, crease=200), d=c)]
        M += [put(spin([(0.014, 0.112), (0.018, 0.120), (0.018, 0.138), (0.010, 0.144), (0.0, 0.145)], 8, 11), d=c)]
        M += [put(spin([(0.018, -0.122), (0.030, -0.150), (0.024, -0.150), (0.0, -0.135)], 8, 11), d=c)]
    b = prism(soft(np.array(rect(0, y0 + 0.010, 0.120, 0.120)), 0.02), 0.090, 0.012, c=(0, 0, 0.178))
    M += [piece(b, 0.012, 60, 2)]
    # the dial between the tanks: a face that smiles
    T, c = rot(90, 0, 0), np.array([0, y0 + 0.020, 0.250])
    M += [put(spin([(0.040, -0.016), (0.043, 0.004), (0.038, 0.012), (0.033, 0.012)], 18, 13), T=T, d=c), lit(put(spin([(0.033, 0.010), (0.0, 0.011)], 14, 1), T=T, d=c))]
    face = block((0, 0, 0), (0.05, 0.05, 0.0115), 0.0005)
    for q in (1, -1):
        M += [put(onto(disc(0.0042, (q * 0.012, 0.008), 8, 1.3), face, 0.0018, 8, side=1, step=0.03), d=c)]
    a = np.linspace(-150, -30, 7)
    arc = [(0.017 * math.cos(math.radians(t)), 0.002 + 0.015 * math.sin(math.radians(t))) for t in a] + [(0.0135 * math.cos(math.radians(t)), 0.002 + 0.0115 * math.sin(math.radians(t))) for t in a[::-1]]
    M += [put(onto(arc, face, 0.0018, 4, side=1, step=0.03), d=c)]
    # hose from the right tank over the shoulder to the front
    S = grow(HOODIE, 0.018)
    M += [tube([(0.058, y0 + 0.140, 0.205), (0.076, y0 + 0.200, 0.196), *laid(S, [(0.108, 0.872, 0.100), (0.118, 0.880, 0.010), (0.112, 0.820, -0.080)], 5)], 0.0095, 5, 13, segs=10)]
    p = laid(grow(HOODIE, 0.012), [(0.110, 0.806, -0.092)], 5)[0]
    M += [put(piece(ball((0, 0, 0), 0.0155), 0.006, 36, 11, 5), d=p)]
    return M


if __name__ == "__main__":
    save("back_oxygen", top(oxygen()), "body")
