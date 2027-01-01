"""Things in the hand.   python tools/blender/folk/inhand.py <parts folder> [hold_book …]
A thing is made round its own point 0 and hangs on the bone "hold" (held() in js/people/bones.js). Words in the index line:
    ff_level = [x, y, z, turns]  stands upright whatever the arm does; 0 = the middle of the closed fist, x to her right, y up, z to her back
    ff_grip                      lies in the hand: x to its back, y to the wrist, z to the little finger
    ff_pen                       between thumb and first finger: y along the stick, up from its tip; the fingers are at y = .04
    pose                         how somebody stands who holds it (js/people/poses.js), else "hold": the fist before the breast
    curl                         how far the right hand closes (0.32 loose … 1.3 a fist), when the pose closes it too much"""
import os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common.part import *

HOLD = lambda q: {"hold": 1}


def in_star(x, y, ro, ri=None, up=90):
    """how deep inside a star round 0 (more than 0: inside), metres"""
    ri = ri or ro * 0.5
    a = np.mod(np.degrees(np.arctan2(y, x)) - up + 36, 72) - 36
    t, e = np.radians(np.abs(a)), math.radians(36)
    return ro * ri * math.sin(e) / (ri * np.sin(e - t) + ro * np.sin(t)) - np.hypot(x, y)


def way(points):
    """places from 0 to 1 along a line of points, as long as the pieces are"""
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(np.asarray(points, float), axis=0), axis=1))])
    return s / s[-1]


def turned(profile, sides, at=(0, 0, 0), name="", col=0, shade=1.0, fine=1.0):
    """a turned thing: profile = [(radius, height) …] from below to the top (outside), a corner for each point; u = .5 is behind, col and shade are asked with q.u, q.y"""
    p = np.asarray(profile, float)
    w = way(p)

    def f(u, v):
        u, v = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float))
        r, y = np.interp(v, w, p[:, 0]), np.interp(v, w, p[:, 1])
        return np.stack([at[0] + r * np.sin(u * TAU), at[1] + y, at[2] - r * np.cos(u * TAU)], -1)

    return Sheet(f, (sides, 0), None, col=col, shade=shade, bones=HOLD, name=name, steps=w, fine=fine)


# ---------- books: a to the right for whoever looks at the cover, b up, c out of the cover ----------
def in_book(a, b, c):
    """place in the book -> place in the hand: the pose "book" holds it before the breast, the fingers on the cover, the thumb behind it"""
    a, b, c = np.broadcast_arrays(np.asarray(a, float), np.asarray(b, float), np.asarray(c, float))
    return np.stack([-0.064 - 0.69 * a + 0.724 * c, -0.061 - 0.724 * a - 0.69 * c, -b - 0.030], -1)


def book(w, h, front, back, board, col, shade, spine=0.0035, inside=0.005):
    """the sheets of a book: its cover in one piece round the back of the book (right), the rims, the inner sides and the paper. col, shade: rules (a, b, side), side 1 = front, 0 = back of the book, -1 = behind"""
    out = np.array([(-w, front), (w - 0.003, front), (w + spine * 0.7, front - 0.0045), (w + spine, (front + back) / 2), (w + spine * 0.7, back + 0.0045), (w - 0.003, back), (-w, back)])
    mid = (front + back) / 2
    inn = np.array([(-w, front - board), (w - 0.004, front - board), (w - 0.001, front - 0.0055), (w - 0.001, mid), (w - 0.001, back + 0.0055), (w - 0.004, back + board), (-w, back + board)])
    s = way(out)
    on = lambda p, v: (np.interp(v, s, p[:, 0]), np.interp(v, s, p[:, 1]))
    side = lambda q: np.where(q.v < s[1], 1, np.where(q.v > s[5], -1, 0))
    ask = lambda rule: lambda q: rule(on(out, q.v)[0], (q.u * 2 - 1) * h, side(q))
    cover = Sheet(lambda u, v: in_book(on(out, v)[0], (np.asarray(u, float) * 2 - 1) * h, on(out, v)[1]), (1, 0), None, col=ask(col), shade=ask(shade), bones=HOLD, steps=s, name="cover")
    rim = [Sheet(lambda u, v, k=k: in_book(*[on(out, v)[0] * (1 - u) + on(inn, v)[0] * u, k * h, on(out, v)[1] * (1 - u) + on(inn, v)[1] * u]), (1, 0), None, col=0, shade=0.9, bones=HOLD, steps=s, name="rim", out=k_, fine=0.5) for k, k_ in ((1, 1), (-1, -1))]
    flat = lambda c0, c1: lambda u, v: in_book(-w, (np.asarray(u, float) * 2 - 1) * h, c0 + (c1 - c0) * np.asarray(v, float))
    edge = [Sheet(flat(front - board, front), (1, 1), None, col=0, shade=0.92, bones=HOLD, name="edge", out=1, fine=0.5), Sheet(flat(back, back + board), (1, 1), None, col=0, shade=0.86, bones=HOLD, name="edge", out=1, fine=0.5)]
    x, y = w - inside, h - inside
    p = np.array([(w - 0.003, y), (-x, y), (-x, -y), (w - 0.003, -y)])
    pw = way(p)
    lines = lambda q: 1.0 - 0.09 * (np.mod(q.u * 7, 1) < 0.3) - 0.2 * (1 - st(0, 0.16, q.u) * st(1, 0.84, q.u))
    paper = Sheet(lambda u, v: in_book(np.interp(v, pw, p[:, 0]), np.interp(v, pw, p[:, 1]), front - board + (back - front + 2 * board) * np.asarray(u, float)), (1, 0), None, col=3, shade=lines, bones=HOLD, steps=pw, name="paper", fine=0.9)
    face = lambda c: lambda u, v: in_book(np.interp(v, [0, 1], [-w, w - 0.004]), (np.asarray(u, float) * 2 - 1) * h, c)
    lining = [Sheet(face(front - board), (1, 1), None, col=0, shade=0.72, bones=HOLD, name="lining", out=1, fine=0.12), Sheet(face(back + board), (1, 1), None, col=0, shade=0.72, bones=HOLD, name="lining", out=1, fine=0.12)]
    # which side is out: seen from the middle of the book
    m = in_book(0, 0, mid)
    for k in (cover, *rim, *edge, paper):
        k.out = facing(k, m)
    for k in lining:
        k.out = -facing(k, m)
    return [cover, *rim, *edge, paper, *lining]


def facing(sheet, m):
    """1 or -1: the side of a sheet that looks away from the place m"""
    sheet.out = 1
    u, v = np.meshgrid([0.25, 0.5, 0.75], [0.2, 0.5, 0.8])
    return 1 if ((sheet.f(u, v) - m) * sheet.normal(u, v, raw=True)).sum() > 0 else -1


def tape(points, wide, lift, col, shade=0.95):
    """a ribbon: points (a, b, c) in the book, seen from both sides"""
    f = curve(points)
    a = lambda u, v: in_book(*np.moveaxis(f(np.asarray(v, float)) + np.stack([(np.asarray(u, float) - 0.5) * wide, 0 * np.asarray(u, float), 0 * np.asarray(u, float)], -1), -1, 0))
    return [Sheet(a, (1, len(points) - 1), None, col=col, shade=shade, bones=HOLD, out=k, name="ribbon", fine=0.8) for k in (1, -1)]


def hold_book(folder):
    """A leather book: gold corners and a gold frame, a leaf on the cover, raised bands on its back, a ribbon between the pages."""
    w, h, front, back = 0.0765, 0.103, 0.0092, -0.0165

    def leaf(a, b):
        """how deep inside a leaf with its rib and a stalk, leaning to the right"""
        a, b, t = np.asarray(a, float) + 0.004, np.asarray(b, float) - 0.004, math.radians(-24)
        x, y = a * math.cos(t) + b * math.sin(t), b * math.cos(t) - a * math.sin(t)
        k = np.clip((y + 0.026) / 0.064, 0, 1)
        blade = np.where((y > -0.026) & (y < 0.038), 0.0245 * np.sin(k ** 0.75 * math.pi) ** 0.85 - np.abs(x), -0.01)
        ribs = np.minimum(np.abs(x), np.abs(np.mod(y - np.abs(x) * 0.8 + 0.004, 0.0135) - 0.0067) + 0.0004) - 0.0011
        stalk = np.where((y > -0.044) & (y < -0.022), 0.0017 - np.abs(x), -0.01)
        return np.maximum(np.where(y < 0.032, np.minimum(blade, ribs), blade), stalk)

    def col(a, b, side):
        x = np.abs(np.where(side == 0, 0, np.where(a > 0, a + 0.0, a)))
        corner = (w - x) + (h - np.abs(b)) < 0.026
        star = leaf(a, b) > 0
        frame = (np.abs(np.maximum(np.abs(a + 0.004) - 0.0605, np.abs(b) - 0.0905)) < 0.0009) & (np.abs(a + 0.004) + np.abs(b) < 0.142)
        bands = (side == 0) & (np.abs(np.abs(np.abs(b) - 0.035) - 0.022) < 0.0032)
        return np.where(((side != 0) & corner) | ((side == 1) & (star | frame)) | bands, 1, 0)

    def shade(a, b, side):
        joint = 0.17 * bell(a - (w - 0.013), 0.0025) * (side != 0)
        rim = 0.12 * bell(np.minimum(h - np.abs(b), a + w), 0.003)
        near = 0.13 * bell(leaf(a, b) + 0.0012, 0.0014) * (side == 1)
        gold = 0.12 * bell((w - np.abs(a)) + (h - np.abs(b)) - 0.028, 0.0022) * (side != 0)
        band = 0.16 * bell(np.abs(np.abs(np.abs(b) - 0.035) - 0.022) - 0.0045, 0.0016) * (side == 0)
        return np.where(side == 0, 0.95, 1.0) + 0.05 * st(-0.09, 0.09, b) - joint - rim - near - gold - band

    hold(folder, "hold_book", [*book(w, h, front, back, 0.0034, col, shade), *tape([(0.018, -h + 0.006, -0.004), (0.019, -h - 0.010, -0.003), (0.016, -h - 0.026, -0.001), (0.018, -h - 0.040, 0.001)], 0.0085, 0, 1)], ["own", "acc", None], rest="#fbf3e0", ff_grip=[0, 0, 0, 0, 0, 0], pose="book")


def hold_notebook(folder):
    """A notebook: a clean label with two lines, an elastic band, three little index tabs."""
    w, h, front, back = 0.0775, 0.104, 0.0088, -0.0035
    label = lambda a, b: np.maximum(np.abs(a - 0.010) - 0.043, np.abs(b - 0.040) - 0.026)
    band = lambda a: np.abs(a + 0.058) - 0.0045
    lines = lambda a, b: (np.minimum(np.abs(b - 0.046), np.abs(b - 0.032)) < 0.0013) & (np.abs(a - 0.010) < 0.031)
    cloth = lambda a, side: (side == 0) | (a > w - 0.017)

    def col(a, b, side):
        on = (side == 1) & (label(a, b) < 0)
        return np.where((side != 0) & (band(a) < 0), 1, np.where(on & ~lines(a, b), 3, np.where(on, 2, np.where((side == 1) & (in_star(a - 0.010, b + 0.036, 0.0215, 0.0112) > 0), 3, 0))))

    def shade(a, b, side):
        d = label(a, b)
        s = np.ones(np.broadcast(a, b).shape)
        s = s - 0.14 * bell(d - 0.0016, 0.0016) * (side == 1) * (d > 0) - 0.16 * bell(np.abs(band(a)) - 0.0008, 0.0012) * (side != 0) * (band(a) > 0)
        s = s - 0.13 * cloth(a, side) - 0.10 * bell(a - (w - 0.018), 0.0012) * (side != 0) - 0.10 * bell(np.minimum(h - np.abs(b), a + w), 0.0026)
        return s - 0.12 * bell(in_star(a - 0.010, b + 0.036, 0.0215, 0.0112) + 0.0012, 0.0015) * (side == 1) + 0.04 * st(-0.1, 0.1, b)

    tabs = []
    for k, (b, c) in enumerate(((0.062, 1), (0.038, 2), (0.014, 1))):
        for o in (1, -1):
            f = lambda u, v, b=b: in_book(-w + 0.004 - 0.0165 * np.asarray(v, float), b + (np.asarray(u, float) - 0.5) * 0.0165 * (1 - 0.25 * np.asarray(v, float) ** 3), 0.0050)
            tabs.append(Sheet(f, (1, 2), None, col=c, shade=1.1, bones=HOLD, out=o, name="tab", fine=0.5))
    hold(folder, "hold_notebook", [*book(w, h, front, back, 0.0018, col, shade, spine=0.0024, inside=0.0035), *tabs], ["own", "acc", "#8a93b8"], rest="#fffdf6", ff_grip=[0, 0, 0, 0, 0, 0], pose="book")


def hold_mug(folder):
    """A mug: a light band, a star, cocoa with a little star of milk; its handle goes through the fist."""
    at = np.array([-0.0655, 0.002, -0.0215])
    r, y0, y1 = 0.0385, -0.044, 0.047
    # u: 0 = to the front (-z); the star looks to the front, a little to her left
    p = [(0.0305, y0), (0.0355, y0 + 0.004), (r, y0 + 0.018), (r, y1 - 0.003), (r - 0.0005, y1), (r - 0.0040, y1), (r - 0.0046, y1 - 0.013)]
    face = lambda q: (np.mod(q.u + 0.5, 1) - 0.5) * TAU * r
    star = lambda q: in_star(face(q), q.y - at[1] - 0.011, 0.0225, 0.0118)
    inner = lambda q: q.v > way(p)[4]

    def col(q):
        y = q.y - at[1]
        band = (y > -0.036) & (y < -0.018)
        return np.where(~inner(q) & (band | (star(q) > 0)), 1, np.where(inner(q), 1, 0))

    def shade(q):
        y = q.y - at[1]
        s = 0.93 + 0.07 * st(y0, y1, y) - 0.12 * bell(star(q) + 0.0012, 0.0015) - 0.10 * bell(np.abs(y + 0.027) - 0.0098, 0.0012)
        return np.where(inner(q), 0.95 - 0.16 * st(y1 - 0.002, y1 - 0.012, y), s - 0.10 * bell(y - y0, 0.004))

    body = turned(p, 14, at, "body", col, shade)
    bottom = Sheet(lambda u, v: np.stack([at[0] + 0.0305 * np.asarray(v, float) * np.sin(np.asarray(u, float) * TAU), np.full(np.broadcast(u, v).shape, at[1] + y0), at[2] - 0.0305 * np.asarray(v, float) * np.cos(np.asarray(u, float) * TAU)], -1), (7, 1), None, col=0, shade=0.72, bones=HOLD, name="bottom", out=0, fine=0.3)
    bottom.out = facing(bottom, at)
    rc = r - 0.0046

    def level(u, v):
        """a flat round face whose picture lies on it as on paper"""
        x, z = np.broadcast_arrays(2 * np.asarray(u, float) - 1, 1 - 2 * np.asarray(v, float))
        return np.stack([at[0] + rc * x * np.sqrt(1 - z * z / 2), np.full(x.shape, at[1] + y1 - 0.013), at[2] + rc * z * np.sqrt(1 - x * x / 2)], -1)

    far_ = lambda q: np.hypot(q.x - at[0], q.z - at[2])
    milk = Sheet(level, (4, 4), None, col=lambda q: np.where(in_star(q.x - at[0], -(q.z - at[2]), 0.0195, 0.0104) > 0, 1, 2), shade=lambda q: 1.0 - 0.2 * st(rc * 0.78, rc, far_(q)), bones=HOLD, name="milk", fine=1.3)
    milk.out = facing(milk, at)
    # the handle: from the wall through the fist and back; the bar stands in the fist
    n = unit(np.array([-at[0], 0, -at[2]]))
    far = float(np.hypot(at[0], at[2]))
    pts = [(r - 0.003, 0.030), (r + 0.016, 0.034), (far - 0.002, 0.022), (far + 0.001, 0.000), (far - 0.004, -0.021), (r + 0.012, -0.030), (r - 0.003, -0.024)]
    line = curve([at + n * a + [0, b, 0] for a, b in pts])
    cross_ = np.cross(n, [0, 1, 0])

    def handle(u, v):
        u, v = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float))
        e = 1e-3
        t = unit(line(np.clip(v + e, 0, 1)) - line(np.clip(v - e, 0, 1)))
        s = np.cross(cross_, t)
        a = u * TAU
        foot = 1 + 0.55 * (st(0.13, 0.02, v) + st(0.87, 0.98, v))
        return line(v) + (0.0062 * foot * np.sin(a))[..., None] * cross_ + (0.0050 * foot * np.cos(a))[..., None] * s

    hold(folder, "hold_mug", [body, bottom, milk, Sheet(handle, (5, 9), None, col=0, shade=lambda q: 0.96 - 0.14 * (1 - st(0, 0.1, q.v) * st(1, 0.9, q.v)), bones=HOLD, name="handle", fine=0.7)], ["own", "acc", "#9c6b4a"], rest="#fffdf8", ff_level=[0, 0, 0, 0, 0, 0])


def hold_brush(folder):
    """A round paint brush: a wooden handle, a ring of metal, light hair with paint on its tip."""
    p = [(0.0004, -0.044), (0.0045, -0.034), (0.0088, -0.020), (0.0094, -0.010), (0.0066, 0.000), (0.0070, 0.0015), (0.0066, 0.022), (0.0060, 0.0235), (0.0066, 0.045), (0.0072, 0.064), (0.0052, 0.105), (0.0044, 0.142), (0.0050, 0.150), (0.0030, 0.1555), (0.0003, 0.1565)]

    def col(q):
        a = q.u * TAU
        wet = -0.0205 + 0.0040 * np.sin(a * 3) + 0.0018 * np.sin(a * 5 + 1)
        return np.where(q.y < wet, 1, np.where(q.y < 0.0004, 3, np.where((q.y < 0.0228), 2, np.where(q.y > 0.139, 1, 0))))

    def shade(q):
        a = q.u * TAU
        s = 1.0 - 0.14 * bell(q.y - 0.0, 0.004) * (q.y < 0) - 0.18 * bell(q.y - 0.006, 0.0011) - 0.18 * bell(q.y - 0.0165, 0.0011) - 0.14 * bell(q.y - 0.0245, 0.0018)
        hair = 0.10 * (np.sin(a * 7 + q.y * 60) > 0.55) * st(-0.030, -0.014, q.y) * (q.y < 0)
        return s - hair - 0.10 * bell(q.y - 0.138, 0.0015)

    hold(folder, "hold_brush", [turned(p, 8, name="brush", col=col, shade=shade)], ["own", "acc", "acc2"], rest="#fff3d6", ff_pen=1, pose="pencil")


def hold_sharp(folder):
    """A mechanical pencil: a soft dark grip with rings, a clip with a star, a cap to press."""
    r = 0.0086
    p = [(0.0004, -0.048), (0.0017, -0.047), (0.0019, -0.041), (0.0044, -0.037), (r - 0.0004, -0.019), (r, -0.0185), (r, 0.0135), (r - 0.0003, 0.0140), (r, 0.0150), (r, 0.127), (r - 0.0007, 0.1275), (0.0056, 0.128), (0.0056, 0.1405), (0.0044, 0.1430), (0.0003, 0.1435)]
    grip = lambda y: (y > -0.0188) & (y < 0.0138)
    col = lambda q: np.where((q.y < -0.0365) | grip(q.y), 2, np.where(q.y < -0.0188, 3, np.where((q.y > 0.0138) & (q.y < 0.0190) | (q.y > 0.1277), 1, 0)))
    shade = lambda q: np.where(grip(q.y), 0.86 + 0.26 * (np.mod((q.y + 0.0188) / 0.0064, 1) > 0.30), 1.0) - 0.16 * bell(q.y - 0.0190, 0.0012) - 0.16 * bell(q.y - 0.127, 0.0012) - 0.12 * bell(q.y + 0.0190, 0.0012)
    # the clip lies on the side that looks to the front, its star is large enough to be seen
    clip = lambda u, v: np.stack([(np.asarray(u, float) - 0.5) * 0.0062, 0.0835 + 0.040 * np.asarray(v, float), np.full(np.broadcast(u, v).shape, -r - 0.0034) + 0.0034 * np.asarray(v, float) ** 6], -1)
    from common.hat import star_line

    front = [*[Sheet(clip, (1, 2), None, col=1, shade=0.96 if o < 0 else 0.8, bones=HOLD, out=o, name="clip", fine=0.6) for o in (1, -1)], *plate([(x, y + 0.0815) for x, y in star_line(0.0125, 0.0067)], -r - 0.0046, 0.0026, 1)]
    hold(folder, "hold_sharp", [turned(p, 7, name="pencil", col=col, shade=shade), *[spun(k, 129) for k in front]], ["own", "acc", "#3a4064"], rest="#c3ccdc", ff_pen=1, pose="pencil")


def spun(sheet, deg):
    """a sheet turned round the stick (y): its front (-z) goes over to x"""
    f, c, d = sheet.f, math.cos(math.radians(deg)), math.sin(math.radians(deg))
    sheet.f = lambda u, v: np.stack([f(u, v)[..., 0] * c - f(u, v)[..., 2] * d, f(u, v)[..., 1], f(u, v)[..., 0] * d + f(u, v)[..., 2] * c], -1)
    return sheet


def plate(outline, z, thick, col, shade=1.0, back=True):
    """a flat piece with an edge: outline [(x, y) …], its front at z looks to -z"""
    o = np.array([*outline, outline[0]], float)
    w = way(o)
    m = np.mean(outline, axis=0)
    on = lambda v: (np.interp(v, w, o[:, 0]), np.interp(v, w, o[:, 1]))

    def face(z_):
        def f(u, v):
            u, v = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float))
            x, y = on(v)
            return np.stack([m[0] + (x - m[0]) * u, m[1] + (y - m[1]) * u, np.full(u.shape, z_)], -1)

        return f

    edge = lambda u, v: np.stack([*np.broadcast_arrays(*on(np.asarray(v, float)), z + thick * np.asarray(u, float))], -1)
    c = np.array([m[0], m[1], z + thick / 2])
    l = [Sheet(face(z), (1, 0), None, col=col, shade=shade, bones=HOLD, steps=w, out=1, name="plate", fine=0.6), Sheet(edge, (1, 0), None, col=col, shade=0.86, bones=HOLD, steps=w, out=1, name="edge", fine=0.4)]
    if back:
        l.append(Sheet(face(z + thick), (1, 0), None, col=col, shade=0.9, bones=HOLD, steps=w, out=1, name="back", fine=0.3))
    for s in l:
        s.out = facing(s, c)
    return l


def hold_cards(folder):
    """Cards for learning words on a ring, spread like a fan: lines, a moon, a star, a heart."""
    here = np.array([-0.029, 0.025, -0.004])
    # the hole is the place 0, 0: near the lower corner of every card
    long, wide, low, c, off = 0.088, 0.054, -0.010, 0.0085, 0.0165
    sheets = []

    def picture(what, x, y):
        y = y - 0.040
        if what == "star":
            return in_star(x, y, 0.0175, 0.0091)
        if what == "moon":
            return np.minimum(0.0155 - np.hypot(x, y), np.hypot(x - 0.0085, y - 0.004) - 0.0128)
        if what == "heart":
            top = 0.0088 - np.hypot(np.abs(x) - 0.0070, y - 0.0050)
            return np.maximum(top, np.minimum(0.0166 - np.abs(x) * 1.02 - np.abs(y - 0.0012) * 1.02 + 0.0012, 0.0035 - y))
        return np.where(np.abs(x) < 0.0160, 0.0014 - np.min([np.abs(y - 0.011), np.abs(y - 0.001), np.abs(y + 0.009)], axis=0), -1)

    for k, (a, what) in enumerate(zip((19, 6, -7, -20), ("lines", "moon", "star", "heart"))):
        t = math.radians(a)
        up, side = np.array([math.sin(-t), math.cos(t), 0.0]), np.array([math.cos(t), math.sin(t), 0.0])

        def put(x, y, d, up=up, side=side, z=0.0040 * k):
            x, y, d = np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float), np.asarray(d, float))
            return here + x[..., None] * side + y[..., None] * up + np.stack([0 * x, 0 * x, z + d], -1)

        rows = np.array([0, 0.293 * c, c, long - c, long - 0.293 * c, long]) / long
        x_ = lambda u, v: off + (np.asarray(u, float) - 0.5) * (wide - 2 * c * np.interp(v, rows, [1, 0.293, 0, 0, 0.293, 1]))
        y_ = lambda v: low + long * np.asarray(v, float)
        mark = [1, 2, 1, 1][k]

        def col(q, what=what, mark=mark, x_=x_, y_=y_, band=[2, 1, 2, 2][k]):
            x, y = x_(q.u, q.v), y_(q.v)
            return np.where(y > low + long - 0.0135, band, np.where(picture(what, x - off, y + 0.004) > 0, mark, np.where(np.hypot(x, y) < 0.0045, 2, 0)))

        shade = lambda q, x_=x_, y_=y_: 1.0 - 0.10 * st(0.022, -0.008, y_(q.v)) - 0.08 * bell(np.minimum(wide / 2 - np.abs(x_(q.u, q.v) - off), y_(q.v) - low), 0.0016)
        front = Sheet(lambda u, v, put=put, x_=x_, y_=y_: put(x_(u, v), y_(v), 0), (1, 0), None, col=col, shade=shade, bones=HOLD, steps=rows, out=1, name="card", fine=1.2)
        behind = Sheet(lambda u, v, put=put, x_=x_, y_=y_: put(x_(u, v), y_(v), 0.0020), (1, 0), None, col=0, shade=0.93, bones=HOLD, steps=rows, out=1, name="behind", fine=0.3)
        h_ = wide / 2
        half = [(h_ - c, 0), (h_ - 0.293 * c, 0.293 * c), (h_, c), (h_, long - c), (h_ - 0.293 * c, long - 0.293 * c), (h_ - c, long)]
        o = np.array([(off + x, low + y) for x, y in half] + [(off - x, low + y) for x, y in reversed(half)] + [(off + half[0][0], low)])
        w = way(o)
        rim = Sheet(lambda u, v, w=w, o=o, put=put: put(np.interp(v, w, o[:, 0]), np.interp(v, w, o[:, 1]), 0.0020 * np.asarray(u, float)), (1, 0), None, col=0, shade=0.88, bones=HOLD, steps=w, out=1, name="rim", fine=0.3)
        for s in (front, behind, rim):
            s.out = facing(s, put(off, 0.030, 0.0010))
        sheets += [front, behind, rim]

    # the ring goes through the holes and hangs down before the cards
    R, thin = 0.0150, 0.0017
    d, e = unit(np.array([-0.45, -0.72, -0.50])), np.array([0.75, -0.25, -0.62])
    e = unit(e - d * (e @ d))
    n = np.cross(d, e)

    def ring(u, v):
        u, v = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float))
        a, b = v * TAU, u * TAU
        r = R + thin * np.cos(b)
        return here + np.array([0, 0, 0.004]) + d * R - (r * np.cos(a))[..., None] * d + (r * np.sin(a))[..., None] * e + (thin * np.sin(b))[..., None] * n

    sheets.append(Sheet(ring, (4, 12), None, col=2, shade=1.0, bones=HOLD, name="ring", fine=0.6))
    hold(folder, "hold_cards", sheets, ["own", "acc", "acc2"], rest="#fffdf8", ff_level=[0, 0, 0, 0, 0, 0])


def hold(folder, name, sheets, *a, **more):
    """what is in the hand is only drawn near; its far form is a few triangles that carry the words"""
    sheets[0].far = (3, 1)
    save(folder, name, sheets, *a, **more)


MAKE = {"hold_book": hold_book, "hold_notebook": hold_notebook, "hold_mug": hold_mug, "hold_brush": hold_brush, "hold_sharp": hold_sharp, "hold_cards": hold_cards}
if __name__ == "__main__":
    run(MAKE)
