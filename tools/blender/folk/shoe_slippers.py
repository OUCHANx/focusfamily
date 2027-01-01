"""くまスリッパ: big soft slippers, each a bear: round ears, two eyes, a light muzzle with a nose, a small round tail behind.
python shoe_slippers.py <parts folder>"""
from common.below import *

HALF = [0, 0.085, 0.175, 0.26, 0.335, 0.397, 0.452, 0.5]
ROUND = HALF + [1 - x for x in HALF[-2::-1]]
SLIPPER = Shoe(
    [
        (-125, 45, 1, 1, 1, 6),
        (-154, 76, 1, 1, 1, 50),
        (-167, 87, 9, 8, 8, 58),
        (-168, 87, 20, 18, 18, 59),
        (-174, 89, 40, 38, 36, 63.5),
        (-168, 88, 65, 60, 54, 63),
        (-146, 85, 87, 76, 67, 58),
        (-110, 79, 99, 84, 74, 50),
        (-73, 73, 95, 85, 77, 42),
        (-63, 63, 86, 77, 69, 34.5),
        (-58, 59, 73, 68, 62, 31),
        (-26, 46, 90, 84, 77, 20),
    ],
    a=ROUND,
    square=0.82,
)
TILT = np.radians(40)  # the face is drawn as one sees it from in front and above


def face(q):
    """right and up on the face, metres"""
    return q.x - np.interp(q.z, *np.array(Shoe.AXIS).T), q.y * np.cos(TILT) + q.z * np.sin(TILT)


oval = lambda x, y, cx, cy, rx, ry: np.hypot((x - cx) / rx, (y - cy) / ry)
MUZZLE = (0, -0.0545, 0.0265, 0.0195)
NOSE = (0, -0.0445, 0.0092, 0.0066)
EYES = [(s * 0.0268, -0.0245, 0.0056, 0.0068) for s in (-1, 1)]


def color(q):
    x, y = face(q)
    toe = (q.a > 0.25) & (q.a < 0.75) & (q.k < 8) & (q.k > 3.4)
    in_ = lambda e, w=0.05: np.where(toe, st(1 + w, 1 - w, oval(x, y, *e)), 0)
    dark = np.maximum(in_(NOSE, 0.08), np.maximum(in_(EYES[0], 0.08), in_(EYES[1], 0.08)))
    # the mouth: a short line and two little bows
    m = st(0.0018, 0.0008, np.abs(x)) * (y < -0.049) * (y > -0.0550)
    for s in (-1, 1):
        r = np.hypot(x - s * 0.0054, y + 0.0540)
        m = np.maximum(m, st(0.0019, 0.0009, np.abs(r - 0.0054)) * (y < -0.0540))
    dark = np.maximum(dark, np.where(toe, m, 0))
    light = np.maximum(in_(MUZZLE), st(3.25, 3.15, q.k))
    for e in EYES:
        light = np.maximum(light, in_((e[0] - 0.0018, e[1] + 0.0024, 0.0019, 0.0019), 0.2))
    glint = np.maximum(*[in_((e[0] - 0.0018, e[1] + 0.0024, 0.0019, 0.0019), 0.2) for e in EYES])
    glint = np.maximum(glint, in_((-0.0026, -0.0425, 0.0026, 0.0014), 0.2))
    dark = dark * (1 - glint)
    light = np.maximum(light, glint)
    c = np.zeros((*q.a.shape, 3))
    c[..., 0] = (1 - light) * (1 - dark)
    c[..., 1] = light * (1 - dark)
    # the foot in its sock closes the opening
    foot = q.k > 9.72
    c[foot] = [0, 0, 1]
    return c


def shade(q):
    x, y = face(q)
    k = np.ones(q.a.shape)
    toe = (q.a > 0.25) & (q.a < 0.75) & (q.k < 8) & (q.k > 3.4)
    k = k + np.where(toe, -0.12 * bell(oval(x, y, *MUZZLE) - 1.05, 0.05) - 0.10 * bell(oval(x, y, *NOSE) - 1.3, 0.25) + 0.04 * bell(oval(x, y, *MUZZLE), 0.6), 0)
    # the sole: a seam above it; the soft roll round the opening
    k = k - 0.20 * bell((q.k - 3.2) * 0.02, 0.0012) - 0.10 * bell((q.k - 3.5) * 0.02, 0.005) - 0.10 * st(2.2, 1.2, q.k)
    k = k - 0.17 * bell((q.k - 7.62) * 0.030, 0.0013) + 0.05 * bell((q.k - 7.95) * 0.030, 0.004)
    # fur: short strokes that run back from the nose and down the sides
    rng = np.random.RandomState(5)
    f = np.zeros(q.a.shape)
    X, Y = q.a * 0.30, q.k * 0.021
    for _ in range(64):
        a0, k0 = rng.uniform(0.03, 0.97), rng.uniform(3.8, 7.3)
        if 0.36 < a0 < 0.64 and k0 < 6.6:
            continue
        d = np.array([(0.5 - a0) * -0.35, -1.0])
        d /= np.hypot(*d)
        p = np.stack([X - a0 * 0.30, Y - k0 * 0.021], -1)
        t = np.clip(p @ d / 0.0085, 0, 1)
        e = np.linalg.norm(p - (t * 0.0085)[..., None] * d, axis=-1)
        f = np.maximum(f, st(0.0012 - 0.0007 * t, 0.0002, e))
    k = k - 0.13 * f
    # soft light on the forehead, the sides turn away
    k = k + 0.05 * bell(x, 0.022) * bell(y + 0.012, 0.022) * toe - 0.05 * bell(np.abs(q.a - 0.5) - 0.25, 0.08)
    return np.where(q.k > 9.72, 0.70 + 0.24 * st(9.8, 10.6, q.k), np.where(q.k > 9.02, 0.66, np.where(q.k < 1, 0.72, k)))


def ears():
    out = []
    for s in (-1, 1):
        at = np.array([np.interp(-0.100, *np.array(Shoe.AXIS).T) + s * 0.0385, 0.0850, -0.1000])
        up = unit(np.array([s * 0.52, 0.85, 0.10]))
        front = np.array([s * 0.06, 0.30, -0.95])
        front = unit(front - up * (front @ up))
        side = np.cross(up, front)
        inner = lambda q: st(1.06, 0.94, np.hypot(np.cos(q.th) * np.cos(q.up) / 0.58, (np.sin(q.up) - 0.40) / 0.36)) * (np.sin(q.th) > 0)
        rim = lambda q: bell(np.hypot(np.cos(q.th) * np.cos(q.up) / 0.58, (np.sin(q.up) - 0.40) / 0.36) - 1, 0.09) * (np.sin(q.th) > 0)
        out.append(lump(at, (0.0225, 0.0120, 0.0275), (side, front, up), n=8, m=3, far=([0, 2.7, 5.3, 8], [0, 1.7, 2.8]), col=lambda q, f=inner: amounts(1.0, (1, f(q))), shade=lambda q, f=inner, r=rim: 1.0 - 0.20 * st(0.30, 0.0, q.up) - 0.07 * f(q) - 0.14 * r(q), name="ear", fine=1.0))
    return out


def tail():
    # low enough for the hem of long trousers
    at = np.array([0.0833, 0.0355, 0.0845])
    return lump(at, (0.0170, 0.0160, 0.0175), ((1, 0, 0), (0, 0.99, 0.12), (0, -0.12, 0.99)), n=8, m=3, col=1, shade=lambda q: 1.0 - 0.24 * st(0.32, 0.0, q.up) - 0.08 * bell(np.sin(q.th * 4 + 5 * q.up), 0.35), name="tail", fine=0.7)


def make(folder):
    far = [0, 3, 5.7, 8.3, 11, 14]
    base = SLIPPER.piece(col=color, shade=shade, far=(far, [1, 3.1, 5.5, 11]), name="slipper", weld=False)
    sock = bare_leg([0.056, 0.096, 0.135], [-0.006] * 3, n=8, far=False, col=2, shade=0.94, name="sock", weld=False, fine=0.3)
    finish(folder, "shoe_slippers", [base, *ears(), tail(), sock], ["shoe", "shoeAcc", "sock"], rest="#43332f", size=256)


if __name__ == "__main__":
    run({"shoe_slippers": make})
