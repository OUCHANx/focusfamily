"""制服ブレザー (`top_blazer`, `top_blazer_tie` in the catalogue): a slim school jacket. One collar runs round the nape and down into two lapels with one white line along its whole edge, a real shirt lies in the opening (a hand's breadth deeper than the jacket: neck_ribbon and neck_tie lie on it), a gold star at the left lapel, two gold buttons, two flaps, white cuffs.
python top_blazer.py <parts folder>"""
from common.sewn import *
from common import knit
from common.hoods import star_edge

mm = 1e-3
HEM = 0.7020
LOW = 0.9645  # the point of the V
BUTTONS = [(0.0, 0.929), (0.0, 0.853)]
FX, FY, FW, FH = 0.083, 0.812, 0.066, 0.024  # the flaps
SMALL = (0.340, 0.355)  # buttons behind at the wrist
SHOW = (0.366, 0.3895)  # the shirt cuff
STAR = (-0.0600, 1.0345, 0.0135)

# the edge of the front, from the V down (the left side lies on the right one)
FRONT = [(0.0010, LOW - 0.004), (0.0095, 0.948), (0.0140, 0.925), (0.0150, 0.880), (0.0145, 0.765), (0.0110, 0.724), (0.0010, HEM + 0.003)]

# ---- the collar, from the point of the V over the right shoulder to the middle of the back: where it folds over, where it ends ----
IN = np.array([(0, 0.9645, -0.135), (0.0085, 0.977, -0.131), (0.0170, 0.990, -0.127), (0.0255, 1.004, -0.121), (0.0335, 1.0185, -0.115), (0.0405, 1.033, -0.107), (0.0455, 1.045, -0.100), (0.0495, 1.056, -0.094), (0.0530, 1.068, -0.086), (0.0565, 1.084, -0.073), (0.0590, 1.106, -0.050), (0.0600, 1.129, -0.018), (0.0600, 1.150, 0.014), (0.0585, 1.1600, 0.031), (0.0540, 1.1680, 0.053), (0.0445, 1.1735, 0.069), (0.0270, 1.1765, 0.0835), (0, 1.1775, 0.0885)])
OUT = np.array([(0.0040, 0.9590, -0.135), (0.0215, 0.9715, -0.131), (0.0395, 0.9865, -0.124), (0.0570, 1.0050, -0.114), (0.0730, 1.0270, -0.101), (0.0865, 1.0540, -0.083), (0.0645, 1.0660, -0.090), (0.0660, 1.0710, -0.087), (0.0815, 1.0860, -0.070), (0.0850, 1.1010, -0.052), (0.0875, 1.1190, -0.030), (0.0885, 1.1330, -0.004), (0.0880, 1.1350, 0.026), (0.0850, 1.1318, 0.044), (0.0765, 1.1290, 0.064), (0.0570, 1.1275, 0.0855), (0.0310, 1.1275, 0.098), (0, 1.1275, 0.1015)])
ROLL = st(9.0, 12.0, np.arange(len(IN)))
# the round part behind in twice as many steps
AT = np.concatenate([np.arange(10), np.arange(10, len(IN) - 0.9, 0.5)])
ROLL = np.interp(AT, np.arange(len(IN)), ROLL)
IN, OUT = soft(IN)(AT), np.concatenate([OUT[:10], soft(OUT[7:])(AT[10:] - 7)])
IN[-1, 0] = OUT[-1, 0] = IN[0, 0] = 0
TUCK = ([32, 40, 50, 65, 90, 130, 180], [91, 83, 74, 65, 61, 58.5, 57.5], [1.0995, 1.1100, 1.1220, 1.1335, 1.1475, 1.1575, 1.1610])  # the edge of the shirt collar stays below the jacket
LINE = 3.0 * mm  # the white line along the edge


def straight(th, y):
    """as the measured jacket, the hem a breath closer and even"""
    return np.interp(y, [HEM - 0.0005, HEM + 0.0005, HEM + 0.0010], np.array([-1.0, -1.0, 0]) * mm) - 3 * mm * st(0.80, 0.73, y) * st(60, 130, np.abs(th))


def neck(a):
    r, R = np.radians(a), np.interp(a, [0, 60, 90, 180], [0.068, 0.068, 0.0635, 0.060])
    return np.stack([np.sin(r) * R, np.interp(a, [0, 90, 180], [1.118, 1.1460, 1.1520]), 0.0284 - np.cos(r) * R], 1)


def shirt_neck(a):
    r = np.interp(a, [0, 45, 90, 180], [68, 62, 53, 50]) * mm
    return np.stack([np.sin(np.radians(a)) * r, np.interp(a, [0, 30, 60, 90, 180], [1.118, 1.122, 1.136, 1.152, 1.157]), 0.0284 - np.cos(np.radians(a)) * r], 1)


def make(folder):
    ys = [HEM + 0.0025, HEM, HEM + 0.0080, 0.748, 0.797, 0.838, 0.880, 0.922, LOW - 0.002]
    ts = [0.014, 0.034, 0.062, 0.100, 0.140, 0.172, 0.188, 0.2003, 0.213, 0.234, 0.275, 0.325, 0.374, 0.379, 0.3745]
    longer = lambda a, t: np.interp(t, [0.35, 0.372, 0.3745, 0.379], np.array([0, 2.4, 3.0, 4.2]) * mm) + 2.0 * mm * bell(t - 0.02, 0.05) * st(100, 40, np.abs(a))
    top = Top(0.0, ys, ts, neck, out=straight, arm=longer, lift=(0.0, 0.003), light=1.0, hand=0.022)
    G, n = top.G, top.n
    G[:, 0] = np.stack([G[:, 0, 0] * 0.975, G[:, 0, 1], 0.004 + (G[:, 0, 2] - 0.004) * 0.975], -1)  # the edge turned in
    G[14, :2, 1] += 0.0075  # the two halves are cut round where they meet
    S = top.S
    m = S[:-1, -1].mean(0)
    S[:, -1] = m + (S[:, -1] - m) * 0.86
    ease_front(top)
    skin = Skin(top)

    # ---- the shirt: a cloth of its own, deeper than the jacket ----
    inner_ = Top(0.0, [0.86, 0.90, 0.935, LOW - 0.006], ts, shirt_neck, out=lambda th, y: 0 * y - 5.0 * mm, yoke=3, light=0.7, hand=0.012)
    ease_front(inner_)
    inner_.G[..., 2] += 0.0
    below = knit.Skin(inner_)
    fold_ = curve(IN)(np.linspace(0, 1, 60))
    half = lambda y: np.interp(y, fold_[:40, 1], fold_[:40, 0], left=0.0)

    # ---- the opening: columns 13 and 15 of the trunk run along the fold of the lapels ----
    p, i_, J = Patch(G, loop=True), np.linspace(14, 18.6, 460), np.arange(top.rows)
    P_ = p.on(i_, J)
    for j in J[n - 1 :]:
        d = P_[:, j, 0] - half(P_[:, j, 1])
        k = max(1, int(np.argmax(d >= 0))) if d.max() > 0 else len(d) - 1  # on the ring of the neck it stands beside the shoulder
        at = np.interp(0, [d[k - 1], d[k]], [i_[k - 1], i_[k]])
        q = p.on(at + np.arange(4) * (19 - at) / 4, [j])[:, 0]
        G[15:19, j], G[10:14, j] = q, q[::-1] * [-1, 1, 1]
    top.front = None
    top.hole = top.hole + [(13, 15, n - 1, 99)]
    top.off = near_line(G * np.where(G[..., :1] < 0, [-1, 1, 1], [1, 1, 1]), top.edge, 200)
    for i in (19, 5):
        top.off[[i, i + 4], n : n + 7] = 0
        top.off[i : i + 5, [n, n + 6]] = 0

    v = np.array([0.22, 0.48, 0.76, 1.0])
    h = np.array([4.6, 4.2, 3.8, 3.4]) * mm + ROLL[:, None] * np.array([4.6, 2.8, 2.2, 2.4]) * mm

    def color(q):
        return np.where((q.edge < LINE) & (q.edge > -1) & (q.j > 2.2), 3, 0)

    def light(q):
        x = np.abs(q.x)
        # the seam between collar and lapel, a soft roll along the fold, the fine dark side of the white line
        d, t = way(x, q.y, [(0.0655, 1.0690), (0.0500, 1.0560)])
        k = np.where((q.z < 0) & (t < 1) & (t > 0) & (q.edge > LINE), seam(d, 0.30, 0.0011, 0.04, 0.004), 0)
        k = k - 0.26 * bell(q.edge - LINE - 0.0008, 0.0008) + np.where(q.edge < LINE, 0.12, 0)
        return k + 0.05 * bell(q.inner - 0.006, 0.004)

    far = ([0, 3, 5, 6, 8, 12, 18, len(AT) - 1], [2, 4, 7])
    collar_ = flat_collar(skin, IN, OUT, ROLL, v, h, HEM, top.low, col=color, shade=light, far=far, fine=1.5, stand=0.0)
    # the fold goes down to the shirt: no gap is seen between them
    w = (1 - ROLL)[:, None]
    deep = skin.lay(IN, 0, both=True)
    collar_.G[:, 0] = collar_.G[:, 0] * (1 - w) + (deep[0] - deep[1] * np.interp(IN[:, 1], [1.045, 1.085], [9.5 * mm, 1.5 * mm])[:, None] + unit(IN - OUT) * 0.0012) * w
    collar_.G[[0, -1], 0, 0] = 0

    def close(q):
        """the seam round the armhole, the hollow under the arm"""
        k = 1 + seam(q.off, 0.28, 0.0013, 0.08, 0.006)
        return k - 0.16 * np.exp(-np.linalg.norm((np.stack([np.abs(q.x), q.y, q.z], -1) - [0.131, 0.968, 0.020]) * [1, 0.7, 0.6], axis=-1) / 0.022)

    def body(q):
        k = close(q) + under(q, collar_, 0.20, 0.006, 0)
        front, back = q.z < 0, q.z > 0.02
        d, t = way(q.x, q.y, FRONT)
        k = k - np.where(front & (q.y < LOW), 0.34 * bell(d, 0.0012) + np.where(d > 0, 0.13 * np.exp(-np.maximum(d, 0) / 0.005), 0), 0)
        k = k + ring(q, BUTTONS)
        for s in (-1, 1):
            o, a, b = frame(q.x, q.y, s * FX, FY - FH / 2, FW, FH, 0)
            k = k - np.where(front & (o > 0), 0.20 * np.exp(-np.maximum(o, 0) / 0.004) * np.where(b > FH / 2, 0.45, 1), 0)
            # a sewn line that gives the body its form
            e, t = way(q.x, q.y, [(s * 0.071, 0.935), (s * 0.066, 0.880), (s * 0.069, 0.822)])
            k = k + np.where(front & (t > 0) & (t < 1), seam(e, 0.12, 0.0012, 0.03, 0.006) * st(0, 0.15, t) * st(1, 0.85, t), 0)
            e, t = way(q.x, q.y, [(s * 0.124, 0.990), (s * 0.092, 0.945), (s * 0.075, 0.880), (s * 0.078, HEM + 0.006)])
            k = k + np.where(back & (t > 0) & (t < 1), seam(e, 0.12, 0.0012, 0.03, 0.006), 0)
        # behind: one seam down the middle, open below
        k = k + np.where(back, seam(q.x, 0.24 + 0.16 * st(0.790, 0.775, q.y), 0.0012 + 0.0007 * st(0.790, 0.775, q.y), 0.06, 0.007), 0)
        for s, b, pts, w_, deep_ in (
            (1, False, [(0.022, 0.926), (0.056, 0.914), (0.104, 0.926)], 0.006, 0.08),
            (-1, False, [(-0.022, 0.846), (-0.054, 0.862), (-0.106, 0.862)], 0.006, 0.07),
            (1, True, [(0.128, 0.880), (0.092, 0.862), (0.030, 0.866)], 0.007, 0.08),
            (-1, True, [(-0.128, 0.866), (-0.090, 0.846), (-0.026, 0.852)], 0.007, 0.08),
            (1, False, [(0.124, 0.990), (0.106, 0.950), (0.099, 0.892)], 0.006, 0.08),
            (-1, False, [(-0.124, 0.990), (-0.106, 0.950), (-0.099, 0.892)], 0.006, 0.08),
        ):
            k = k + np.where(back == b, fold(q.x, q.y, pts, w_, deep_, light=0.5 * s, ends=(0.12, 0.75)), 0)
        return k - 0.22 * (q.j < 0.6) - 0.05 * bell(q.y - HEM - 0.0025, 0.002)

    def arm(q):
        k = close(q) - 0.10 * st(115, 170, np.abs(q.a)) - 0.25 * (q.j > len(ts) - 0.5)
        k = k + arm_folds(q, "firm", 0.9)
        for t in SMALL:
            d = np.hypot((q.a + 62) / 360 * 0.27, along(q.P) - t)
            k = k - 0.30 * np.exp(-np.maximum(d - 0.0050, 0) / 0.0022) * (d > 0.0050) - 0.16 * bell(d - 0.0048, 0.0012) * (d <= 0.0050)
        return k

    def gold(q):
        m = np.zeros(q.x.shape, int)
        for t in SMALL:
            m = np.where(np.hypot((q.a + 62) / 360 * 0.27, along(q.P) - t) < 0.0050, 1, m)
        return m

    def cotton(q):
        d = half(q.y) - np.abs(q.x)
        return knit.shirt(q, d - 0.001, buttons=(1.062, 1.030, 0.998))

    # ---- the star ----
    sx, sy, size = STAR
    c, cm = skin.lay(np.array([[sx, sy, -0.09]]), 0.0, both=True)
    c, cm = c[0] + cm[0] * 0.0040, unit(cm[0])
    up = unit(np.array([0.10, 1.0, 0]) - cm * (cm @ np.array([0.10, 1.0, 0])))
    right = np.cross(up, cm)
    o = star_edge(size, size * 0.56, 90, soft=False)
    o = np.vstack([o, o[:1]])

    def star(u, v_):
        u, v_ = np.asarray(u, float) * (len(o) - 1), np.asarray(v_, float)
        i = np.minimum(u.astype(int), len(o) - 2)
        e = o[i] * (1 - (u - i))[..., None] + o[i + 1] * (u - i)[..., None]
        r = np.interp(v_, [0, 0.4, 1], [1, 0.94, 0])
        return c + (e[..., 0] * r)[..., None] * right + (e[..., 1] * r)[..., None] * up + cm * (np.interp(v_, [0, 0.4, 1], [-0.0012, 0.0020, 0.0032]))[..., None]

    pin = Sheet(star, (len(o) - 1, 2), None, col=1, shade=lambda q: 1.02 - 0.24 * st(0.42, 0.0, q.v) + 0.05 * st(0.4, 0.8, q.v), steps=[0, 0.4, 1], bones=lambda q: trunk(Under(np.broadcast_to(skin.lay(c[None])[0], q.P.shape)), HEM, arms=top.low), bend=lambda m_, q: unit(m_ * 0.35 + cm * 0.65), fine=1.4, name="star")
    if pin.normal(np.array([0.05]), np.array([0.7]), raw=True)[0] @ cm < 0:
        pin.out = -pin.out

    flap = plate(top, lambda u: (FX + (u - 0.5) * FW, FY + 0.002 * u), lambda u: FH + 0.0015 * np.sin(np.pi * u), FW, FH, pair=True, name="flap", hem=HEM)
    net = lambda rows_: np.stack([np.concatenate([[-half(y) - 0.008, -half(y) * 0.5, 0, half(y) * 0.5, half(y) + 0.008]]) for y in rows_], 1)
    yy = np.array([LOW - 0.006, 0.975, 0.992, 1.010, 1.030, 1.050, 1.072, 1.094, 1.112, 1.1325])
    X = net(yy)
    front = below.P[(below.P[..., 2] < 0.0) & (np.abs(below.P[..., 0]) < 0.11)]
    F = np.zeros((5, len(yy), 3))
    for a in range(5):
        for b in range(len(yy)):
            e = ((front[:, :2] - [X[a, b], yy[b]]) ** 2).sum(1)
            k = np.argsort(e)[:6]
            F[a, b] = [X[a, b], yy[b], np.average(front[k, 2], weights=1 / (e[k] + 1e-7))]
    # its upper edge goes in behind the collar, up to where this closes: no skin is seen below the button
    F[:, -1, 0] = np.array([-0.018, -0.009, 0, 0.009, 0.018])
    F[:, -1, 2] = 0.0284 - np.sqrt(0.0510**2 - F[:, -1, 0] ** 2)
    on_chest = lambda q: trunk(Under(skin.lay(q.P)), HEM, arms=top.low)
    linen = Patch(F, col=3, shade=lambda q: cotton(q), bones=on_chest, far=([0, 2, 4], [0, 4, 9]), weld=False, fine=1.1, name="shirt", out=0)
    linen.out = 1 if np.cross(F[3, 4] - F[1, 4], F[2, 5] - F[2, 3])[2] < 0 else -1

    far_i = [0, 2.5, 5, 7, 9, 11.5, 13, 14, 15, 16.5, 19, 21, 23, 25.5, 28]
    cuff = wrist(0, *SHOW)
    cuff.near = (np.linspace(0, 20, 12), np.arange(5))
    sheets = [
        top.trunk(HEM, col=0, shade=body, far=(far_i, [1, 4, n - 1, n, n + 2, n + 4, n + 6, n + 9]), name="trunk"),
        top.sleeve(col=gold, shade=arm, far=(np.arange(0, 21, 2), [0, 4, 8, 14]), name="sleeve"),
        collar_,
        linen,
        knit.shirt_collar(below, tip=(0.0400, 1.0820), leaf=TUCK, lift=2.4 * mm),
        cuff,
        flap,
        pin,
    ] + [button(top, x, y, r=0.0112, n=12, hem=HEM) for x, y in BUTTONS]
    for s in sheets[-2:]:
        s.fine = 1.7
    save(folder, "top_blazer", sheets, ["cloth", "#e3b65c", None], rest="#fdfaf4", hem=dict(y=HEM + 0.002, rx=0.134, rz=0.113, cz=0.000), stand=1)


if __name__ == "__main__":
    run({"top_blazer": make})
