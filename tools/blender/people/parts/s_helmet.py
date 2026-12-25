# うちゅうヘルメット: a rim round the neck, two round ear pieces, a small antenna with a star that seems to glow, light on the glass. The clear glass itself is a second part (hat_helmet_glass, worn with it).
from s_tools import *

GC, GR = (0, 0.030, 0.006), (0.452, 0.440, 0.452)
GLASS = egg(GC, GR)
EDGE = hat_edge(front=-0.335, back=-0.275)
SIZE = 1.17


def rim_and_antenna():
    n, d = EDGE
    M = [band(EDGE, [(-0.030, -0.020), (-0.036, 0.006), (-0.022, 0.024), (0.004, 0.028), (0.026, 0.020), (0.032, 0.000)], n=32, zone=0, crease=300, form=GLASS)]
    M += [band(EDGE, [(-0.008, 0.0290), (0.012, 0.0285)], n=32, zone=13, crease=300, form=GLASS)]
    for q in (1, -1):
        T = rot(0, 0, q * -90)
        c = np.array([q * 0.438, -0.040, 0.020])
        M += [put(spin([(0.078, -0.010), (0.080, 0.012), (0.066, 0.030), (0.050, 0.032)], 16, 0), T=T, d=c)]
        M += [put(spin([(0.050, 0.032), (0.046, 0.026), (0.0, 0.030)], 12, 13), T=T, d=c)]
    # antenna on the right ear piece
    way = [(0.462, 0.010, 0.020), (0.478, 0.120, 0.024), (0.470, 0.300, 0.030)]
    M += [tube(way, [0.013, 0.0085, 0.0075], 6, 11, segs=4)]
    M += [put(puffy(soft(np.array(star(0.052, 0.56)), 0.010), 0.018, 110, 13, 5, cell=0.006), T=rot(0, 20, 8), d=(0.468, 0.352, 0.032))]
    # the light on the glass
    G = grow(GLASS, 0.004)

    def arc(phi, th, w, seg=9):
        P = [np.array(GC) + np.array([math.sin(math.radians(f)) * math.sin(math.radians(t)), math.cos(math.radians(t)), -math.cos(math.radians(f)) * math.sin(math.radians(t))]) * 0.45 for f, t in zip(np.linspace(*phi, seg), np.linspace(*th, seg))]
        return lit(strip(G, P, w, 1, 0.0, segs=14))

    M += [arc((-62, -30), (76, 36), [0.002, 0.012, 0.018, 0.019, 0.012, 0.002]), arc((-70, -66), (92, 82), [0.004, 0.012, 0.004], 4), arc((52, 60), (58, 74), [0.003, 0.009, 0.003], 4)]
    return M


def glass():
    n, d = EDGE
    return [dome(GLASS, EDGE, n=28, rows=12, zone=0, pat=5, tuck=0.999)]


if __name__ == "__main__":
    save_hat("hat_helmet", rim_and_antenna(), EDGE, size=SIZE, far=None)
    m = cloth(glass())
    m["c"][:, 0] = 1
    save("hat_helmet_glass", m, "head", ff_clear=0.84)
