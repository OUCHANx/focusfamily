"""スカートとしましま靴下: a flared skirt that falls in eleven soft waves, one line near the hem.
python skirt_plain.py <parts folder>"""
from common.below import *

HEM = 0.4535
# the waves: where each hill stands (degrees, 0 = front), uneven as cloth falls; how far it stands out
HILLS = np.array([-172, -138, -106, -76, -44, -12, 19, 50, 81, 112, 146], float)
HIGH = np.array([1.0, 0.85, 1.0, 0.8, 1.0, 0.82, 1.0, 0.86, 0.95, 0.85, 0.95])


ALL = np.concatenate([[HILLS[-1] - 360], HILLS, [HILLS[0] + 360]])


def number(t):
    """which wave"""
    return np.clip(np.searchsorted(ALL, t, side="right") - 1, 0, len(ALL) - 2)


def phase(t):
    """0 on a hill, .5 in the valley behind it, and how high that hill is"""
    i = number(t)
    f = (t - ALL[i]) / (ALL[i + 1] - ALL[i])
    g = np.concatenate([[HIGH[-1]], HIGH, [HIGH[0]]])
    return f, g[i] * (1 - f) + g[i + 1] * f


def wave(t, y):
    f, g = phase(np.asarray(t, float))
    # broad round hills, narrow valleys; nothing at the hips
    c = (1 + np.cos(f * TAU)) / 2
    # the hips are rounder than the lap of js/people/look.js
    return (0.0235 * (c**0.72 - 0.60) * g) * st(0.700, 0.470, y) ** 0.85 - 0.0125 * bell(y - 0.709, 0.030)


def low(t):
    """the hem swings up a little in the valleys"""
    f, g = phase(np.asarray(t, float))
    return 0.0042 * (1 - np.cos(f * TAU)) / 2 * g


S = Skirt([HEM, 0.468, 0.492, 0.522, 0.558, 0.598, 0.640, 0.676, 0.703, 0.731, 0.772, 0.845], wave, n=44, low=low)


def edge(q):
    """metres above the lower edge, along the cloth"""
    return (q.y - HEM - low(q.t) * st(0.56, HEM, q.y)) * 1.03


def color(q):
    h = edge(q)
    return amounts(1.0, (1, st(0.0200, 0.0210, h) * st(0.0310, 0.0300, h)))


def shade(q):
    f, g = phase(q.t)
    h = edge(q)
    deep = st(0.715, 0.500, q.y) ** 0.8
    # the valley: a long wedge that opens towards the hem, clean on one side and soft on the other; the hill beside it is brighter
    i = number(q.t)
    x = (f - 0.5) * np.radians(ALL[i + 1] - ALL[i]) * (0.1725 + (0.715 - q.y) * 0.229)
    top = 0.628 + 0.060 * ((i * 0.618) % 1)
    w = 0.0135 * g * np.clip((top - q.y) / (top - HEM), 0, 1) ** 0.75
    wedge = st(-w - 0.0010, -w + 0.0006, x) * st(1.9 * w + 0.001, 0.2 * w, x) * st(0.0008, 0.004, w)
    k = 1.02 - g * deep * 0.13 * bell(f - 0.53, 0.14) - 0.17 * wedge + g * deep * 0.05 * bell(np.minimum(f, 1 - f) - 0.05, 0.13)
    # on every third hill a short crease rises from the hem
    u = np.where(f > 0.5, f - 1, f) * np.radians(ALL[i + 1] - ALL[i]) * 0.22
    j = np.where(f > 0.5, i + 1, i)
    c = st(0.0035 * np.clip((0.555 - q.y) / 0.1, 0, 1), 0, np.abs(u - 0.006 + (q.y - HEM) * 0.05)) * st(0.555, 0.520, q.y)
    k = k - 0.09 * c * (j % 3 == 1)
    # the body of the skirt turns away at the sides
    k = k - 0.06 * st(50, 95, np.abs(q.t)) + 0.03 * bell(np.abs(q.t) - 20, 30)
    # the turned hem with its sewn line, the line lies on the cloth
    k = k - 0.10 * bell(h - 0.0006, 0.0020) - 0.09 * bell(h - 0.0088, 0.0011) - 0.12 * bell(h - 0.0194, 0.0012) - 0.12 * bell(h - 0.0317, 0.0012)
    # under the jacket
    k = k - 0.10 * st(0.660, 0.690, q.y)
    # side seams, hardly seen
    for s in (-93, 93):
        k = k + seam(np.radians(q.t - s) * 0.19, 0.12, 0.0012, 0.03, 0.005) * (h > 0.004)
    return k + brush(q, 0.016, seed=11)


def make(folder):
    # from afar: a hill and a valley each
    f, _ = phase(S.t)
    i = lambda t: np.interp(t, S.t, np.arange(S.n + 1))
    turns = [-180, -155, -122, -91, -60, -28, 3.5, 34.5, 65.5, 96.5, 129, 159, 180]
    far_i = i(turns)
    hills = np.sort(np.concatenate([[-180], HILLS[1:], [180]]))
    both = np.unique(np.concatenate([i(hills), i(turns[1:-1])]))
    sheets = [S.piece(color, shade, far=(both[::1] if len(both) < 16 else np.sort(both)[::2], [0, 1.6, 4, 7.5, 11])), S.lining(far=(np.linspace(0, S.n, 11), [0, 2]))]
    finish(folder, "skirt_plain", sheets, ["bottom", "bottomAcc", None], rest="#ffffff")


if __name__ == "__main__":
    run({"skirt_plain": make})
