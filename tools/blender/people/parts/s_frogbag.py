# カエルのバッグ: a round frog as a rucksack. It looks at everybody who walks behind; one eye winks.
from s_tools import *
from s_oxygen import straps


def frog():
    M = straps(2)
    c = np.array([0, 0.660, 0.190])
    body = egg(c, (0.128, 0.116, 0.070))
    eyes = [ball(c + [q * 0.066, 0.098, 0.006], 0.040) for q in (1, -1)]
    B = blend(body, *eyes, k=0.020)
    m = piece(B, 0.009, 420, 0, smooth_n=0.008)
    M += [m]
    look = (0, 0, -1)
    # belly, cheeks
    M += [sticker(disc(0.074, (0, 0), 20, 0.62), B, c + [0, -0.050, 0.08], look, 0.0030, zone=3, step=0.028, on=m)]
    for q in (1, -1):
        M += [sticker(disc(0.0165, (0, 0), 12, 0.72), B, c + [q * 0.082, -0.004, 0.08], look, 0.0035, zone=9, step=0.03, on=m)]
    # the open eye (left for the viewer) and the one that winks
    e = c + [-0.066, 0.100, 0.09]
    M += [lit(sticker(disc(0.0275, (0, 0), 16), B, e, look, 0.0030, zone=1, step=0.03, on=m)), sticker(disc(0.0170, (0.002, -0.001), 12, 1.12), B, e, look, 0.0055, zone=8, step=0.03, on=m), lit(sticker(disc(0.0062, (0.008, 0.007), 7), B, e, look, 0.0078, zone=1, step=0.03, on=m))]
    e = c + [0.066, 0.100, 0.09]
    a = np.radians(np.linspace(20, 160, 7))
    arc = [(0.022 * math.cos(t), -0.010 + 0.020 * math.sin(t)) for t in a] + [(0.0165 * math.cos(t), -0.0105 + 0.0145 * math.sin(t)) for t in a[::-1]]
    M += [sticker(arc, B, e, look, 0.0035, zone=8, step=0.03, on=m)]
    # a wide mouth with a corner that goes up, a small tongue? no: only the line
    x = np.linspace(-0.062, 0.062, 11)
    up_ = [(v, 0.012 - 0.030 * (1 - (v / 0.062) ** 2)) for v in x]
    lo_ = [(v, 0.0065 - 0.030 * (1 - (v / 0.062) ** 2) - 0.0015) for v in x[::-1]]
    M += [sticker(up_ + lo_, B, c + [0, 0.012, 0.08], look, 0.0035, zone=8, step=0.03, on=m)]
    # handle, legs, a small leaf as the tag of the zip
    M += [tube([(-0.024, 0.772, 0.180), (-0.018, 0.806, 0.176), (0.018, 0.806, 0.176), (0.024, 0.772, 0.180)], 0.0075, 6, 2, segs=6)]
    for q in (1, -1):
        M += [put(piece(blend(egg((0, 0, 0), (0.032, 0.017, 0.026)), k=0.0), 0.008, 50, 0, hide=grow(B, -0.002)), T=rot(0, 0, q * 16), d=c + [q * 0.070, -0.106, 0.030])]
    return M


if __name__ == "__main__":
    save("back_frog", top(frog()), "body")
