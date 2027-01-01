"""ショートパンツ: roomy shorts to just above the knee, a little wider at the hem, open at the side with a small round slit; one white line runs along the whole edge.
python pants_shorts.py <parts folder>"""
from common.below import *

HEM = 0.437
SLIT = 0.030  # how high the slit goes


def out(a, y):
    """falls straight down from the hips and stands off a little at the hem, most at the outer side; in front it stays near the thigh, on which it lies on a chair"""
    t = st(0.60, 0.440, y)
    return (9.5 * t + 3.0 * t * bell(a - 0.42, 0.20) - 9.0 * st(0.535, 0.445, y) * bell(a - 0.24, 0.10)) * mm


def cut(a):
    """the slit at the outer side: both corners round"""
    return SLIT * np.clip(1 - (np.abs(np.asarray(a, float) - 0.5) / 0.052) ** 1.7, 0, 1)


A = [0, 0.075, 0.15, 0.225, 0.30, 0.375, 0.437, 0.470, 0.5, 0.530, 0.563, 0.625, 0.70, 0.775, 0.85, 0.925, 1]
LEG_ = Leg([HEM, 0.447, 0.462, 0.484, 0.515, 0.552, 0.582], out=out, wave=0.0, a=A, cut=cut)
# folds: pressed pleats in front from the waist, soft ones behind and at the side
PLEATS = [
    (0, [(0.004, 0.735), (0.004, 0.650), (0.008, 0.585)], 0.0062, 0.11),
    (0, [(0.044, 0.735), (0.050, 0.655), (0.060, 0.575)], 0.0062, 0.10),
    (0, [(-0.070, 0.600), (-0.052, 0.572), (-0.030, 0.560)], 0.0064, 0.06),
    (0, [(0.070, 0.462), (0.066, 0.500), (0.054, 0.540)], 0.0070, 0.09),
    (0, [(-0.050, 0.456), (-0.046, 0.485), (-0.034, 0.515)], 0.0064, 0.08),
    (1, [(-0.070, 0.604), (-0.030, 0.572), (0.022, 0.566)], 0.0078, 0.09),
    (1, [(0.034, 0.462), (0.040, 0.505), (0.032, 0.555)], 0.0072, 0.10),
    (1, [(-0.040, 0.458), (-0.038, 0.492), (-0.026, 0.525)], 0.0066, 0.08),
]


def above(q):
    """metres above the lower edge; round the slit the shortest way to it"""
    a = np.linspace(0.40, 0.60, 161)
    e = np.stack([a * 0.46, HEM + cut(a)], 1)
    h = q.y - HEM - cut(q.a)
    near = (np.abs(q.a - 0.5) < 0.09) & (h < 0.05)
    p = np.stack([q.a[near] * 0.46, q.y[near]], 1)
    h[near] = np.min([np.hypot(*(p - x).T) for x in e], axis=0)
    return h


def color(q):
    h = above(q)
    line = st(0.0085, 0.0095, h) * st(0.0165, 0.0155, h)
    return amounts(1.0 - line)


def shade(q):
    h, side = above(q), (q.a - 0.5) * 0.46
    k = 1.0 + leg_folds(q, PLEATS, 1.45)
    # the turned edge, the shade beside the white line
    k = k - 0.10 * bell(h - 0.0003, 0.0022) - 0.13 * bell(h - 0.0080, 0.0013) - 0.13 * bell(h - 0.0171, 0.0013)
    k = k + seam(side, 0.24, 0.0013, 0.05, 0.006) * (q.y > HEM + SLIT - 0.004)
    # the slanting mouth of the pocket, the shade that its edge throws
    d = mouth(q, [0.20, 0.25, 0.31, 0.38, 0.44, 0.50], [0.732, 0.690, 0.655, 0.626, 0.610, 0.604])
    k = k + np.where((q.a < 0.5) & (q.a > 0.2) & (q.y < 0.74), -0.30 * bell(d, 0.0013) + 0.05 * bell(d + 0.0035, 0.002) - np.where(d > 0, 0.12 * np.exp(-np.maximum(d, 0) / 0.006), 0), 0)
    # behind: one straight pocket edge
    o, x, y = frame(q.x, q.y, 0.071, 0.668, 0.060, 0.0085, -4)
    k = k + np.where(q.a > 0.5, -0.26 * bell(o, 0.0012) - np.where(y < -0.004, 0.10 * np.exp(-np.maximum(o, 0) / 0.004), 0) * (o > 0), 0)
    k = k + np.where(q.y > 0.604, seam(q.x - 0.0004, 0.22, 0.0012, 0.05, 0.006), 0)
    return k


def make(folder):
    G = LEG_.G
    far_i = np.interp(FAR_A, LEG_.a, np.arange(LEG_.n + 1))
    # the inner side: the same rows a little closer, dark
    m = G[:-1, 0].mean(0)
    low = G[:, 0].copy()
    d = unit((low - m) * [1, 0, 1])
    ins = np.stack([low, low - d * 0.0028 + [0, 0.0006, 0], low - d * 0.0050 + [0, 0.016, 0], low - d * 0.0110 + [0, 0.055, 0]], 1)
    inside = Cloth(ins[::-1], col=0, shade=lambda q: 0.80 - 0.30 * st(0.0, 0.024, q.s), bones=thigh_bones, pair=True, far=False, weld=False, fine=0.35, name="inside", out=0, more={"a": np.broadcast_to(np.array(LEG_.a)[::-1, None], ins.shape[:2]).copy()})
    # it looks to the leg
    inside.out = -inside.side()
    sheets = [LEG_.piece(color, shade, bones=thigh_bones, far=(far_i, [0, 2, 4.5, 7, 8, 9.5, 11])), inside]
    finish(folder, "pants_shorts", sheets, ["bottom", None, None], rest="#fdfbf6")


if __name__ == "__main__":
    run({"pants_shorts": make})
