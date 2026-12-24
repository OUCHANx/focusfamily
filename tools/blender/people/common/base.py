# What all parts share: the measures of the figure, the head and the body that everything is measured from, the baking of the shade, and save().
#
# Every part is modelled at one figure that stands: feet on y 0, hip .40, shoulder .838, middle of the head 1.24, face to -z, +x = the right hand of the figure.
# Heads, hair and what sits on them are modelled round the middle of the head, arms round the shoulder, legs round the hip, shoes on the ground under the ankle.
# save() turns that into the metres of the app (SPACES). Change a measure here and nowhere else, then build everything again: sh build.sh all
import json, os, pickle, struct, sys, time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "out")

# ---------- measures of the figure (as modelled) ----------
HEAD = (0, 1.24, -0.015)  # middle of the head
SHOULDER = (0.122, 0.838, 0.0)
ELBOW = -0.165  # below the shoulder
HAND = (0, -0.335, -0.040)
HIP = (0.066, 0.40, 0.0)
KNEE = -0.176  # below the hip
# ---------- and in the app ----------
K = 0.89  # figure -> metres: with hair 1.5 m tall
KH = K * 1.05  # the head is a little larger than in the first design
SEAT = 0.505  # top of the seat
DROP = SEAT - K * 0.385  # parts of the body are stored as they sit: the lowest place of the hips lies on the seat
SPACES = {"head": (KH, 0.0), "body": (K, DROP), "limb": (K, 0.0)}
app = lambda p, y=0.0: [round(float(v), 4) for v in (np.array(p, float) * K + [0, y, 0])]
MEASURES = dict(
    ff_k=K,
    ff_kh=round(KH, 5),
    ff_drop=round(DROP, 4),
    ff_seat=SEAT,
    ff_head=app(HEAD, DROP),
    ff_shoulder=app(SHOULDER, DROP),
    ff_elbow=round(ELBOW * K, 4),
    ff_hand=app(HAND),
    ff_hip=round(HIP[0] * K, 4),
    ff_leg=round(HIP[1] * K, 4),
    ff_knee=round(KNEE * K, 4),
)

# ---------- the head ----------
# drawn by its lines: half width, front and back for every height, and how square the slice is (cheeks)
# (chosen from four: fullest just below the eyes, then narrowing to a small round chin)
FORM = dict(w=0.314, bot=-0.298, top=0.334, pd=2.36, qd=0.695, sq=0.22, sy=-0.120)


def outline(y, w, bot, top, pd, qd, sq, sy, **_):
    d, u = np.clip(y / bot, 0, 0.9999), np.clip(y / top, 0, 0.9999)
    up = y > 0
    W = w * np.where(up, np.sqrt(1 - u**2.15), (1 - d**pd) ** qd)
    front = np.where(up, 0.022 - 0.322 * np.sqrt(1 - u**2.2), -0.135 - 0.165 * np.sqrt(1 - d**3.2))
    back = np.where(up, 0.022 + 0.312 * np.sqrt(1 - u**2.2), -0.135 + 0.469 * (1 - d**1.9) ** 0.62)
    front = front + 0.007 * np.exp(-(((y + 0.035) / 0.045) ** 2)) - 0.004 * np.exp(-(((y - 0.085) / 0.06) ** 2))
    # the line of the profile: a dent under the lips, a small chin
    front = front - 0.003 * np.exp(-(((y + 0.205) / 0.012) ** 2)) + 0.003 * np.exp(-(((y + 0.232) / 0.011) ** 2)) - 0.008 * np.exp(-(((y + 0.266) / 0.020) ** 2))
    return W, front, back, 2.0 + sq * np.exp(-(((y - sy) / 0.055) ** 2))


def skull(**form):
    v = {**FORM, **form}

    def g0(P):
        P = np.asarray(P, float)
        y = np.clip(P[:, 1], v["bot"] * 0.9995, v["top"] * 0.9995)
        w, fr, ba, p = outline(y, **v)
        c, d = (fr + ba) / 2, (ba - fr) / 2
        w, d = np.maximum(w, 2e-3), np.maximum(d, 2e-3)
        g = (np.abs(P[:, 0] / w) ** p + np.abs((P[:, 2] - c) / d) ** p) ** (1 / p)
        return ((g - 1) * np.minimum(w, d) + np.abs(P[:, 1] - y)).astype(F)

    def true(P):  # as a true distance: divided by its own slope
        d, g = g0(P), np.zeros(len(P))
        for i in range(3):
            e = np.zeros(3)
            e[i] = 0.004
            g += ((g0(P + e) - g0(P - e)) / 0.008) ** 2
        return (d / np.clip(np.sqrt(g), 0.5, 6)).astype(F)

    return Shape(true, (-v["w"] - 0.01, v["bot"] - 0.013, -0.32), (v["w"] + 0.01, v["top"] + 0.011, 0.345))


SK = skull()
EAR = mirror(egg((0.312, -0.062, 0.035), (0.030, 0.060, 0.044), rot(0, -28, 8)))
EARIN = mirror(egg((0.342, -0.055, 0.012), (0.020, 0.036, 0.026), rot(0, -28, 8)))
SKE = blend(SK, EAR, k=0.03)  # the shape no strand may enter

# ---------- hats ----------
# Every hat is modelled over one common form, so every hat fits every hair: look.js presses the hair above the edge of the hat into this form (ffPress, CAP).
HATC, HATR = (0, 0.05, 0.024), (0.332, 0.322, 0.346)
HATFORM = egg(HATC, HATR)


def hat_edge(front, back, side=0.0):
    """The edge of a hat as a plane: height at the forehead and at the back of the head, side = how much higher it stands at +x than at -x.
    -> (n, d): p . n = d on the edge; the hat is what lies above."""
    z0, z1, x = HATC[2] - HATR[2], HATC[2] + HATR[2], HATR[0]
    n = np.array([-side / (2 * x), 1.0, (front - back) / (z1 - z0)])
    p = np.array([0, front + side * 0.0, z0])
    k = np.linalg.norm(n)
    return n / k, float(n @ p) / k


def hat_cut(edge, up=0.0):
    """Everything above the edge (moved by `up`): cut(shape, hat_cut(edge))."""
    n, d = edge
    return half(tuple(-n), -(d + up))


def dome(shape, edge, up=0.0, n=30, rows=8, zone=0, pat=0, tuck=0.93, low=None, smooth_n=0.006):
    """The part of a hat above its edge as even rings: a clean edge, a round outline, few triangles (n * rows * 2). shape = the form of the cloth (every ray from the middle of the head meets it once);
    up = how far above the edge it begins; tuck < 1 = the lowest ring goes inside, so the edge looks thick; low = an upper end (a band: low = .03 ends .03 above the edge)."""
    c = np.array(HATC)
    nn, dd = edge

    def surf(A, th):
        D = np.stack([np.sin(A) * np.sin(th), np.cos(th), -np.cos(A) * np.sin(th)], 1)
        r = np.full(len(A), 0.50)
        for _ in range(60):
            r -= np.clip(shape.f((c + D * r[:, None]).astype(F)).astype(float), -0.03, 0.03) * 0.8
            r = np.maximum(r, 0.06)
        return c + D * r[:, None]

    def rim(A, h):  # angle from the top where the surface meets the plane h above the edge
        a, b = np.full(len(A), 0.02), np.full(len(A), 2.6)
        for _ in range(26):
            m = (a + b) / 2
            over = surf(A, m) @ nn - dd > h
            a, b = np.where(over, m, a), np.where(over, b, m)
        return (a + b) / 2

    A = np.linspace(0, 2 * math.pi, n, endpoint=False)
    t1 = rim(A, up)
    t0 = np.full(n, 0.0) if low is None else rim(A, up + low)
    G = [surf(A, t1 + (t0 - t1) * t) for t in np.linspace(0, 1, rows + 1)]
    q = c + nn * (dd + up - c @ nn)
    first = q + (G[0] - q) * tuck
    G = np.array([first, *G] + ([q + nn * low + (G[-1] - q - nn * low) * tuck] if low else []))
    m = grid(G, zone, close=True, own=pat / 15)
    m = outward(m, m["p"] - np.repeat(np.linspace(0, 1, len(G))[:, None] * 0 + 1, n, 0) * c)
    m["n"] = normals(shape, m["p"].astype(F), smooth_n).astype(float)
    m["n"][:n] = nrm(-nn + 0.6 * nrm(G[1] - q))  # the turned edge looks down
    return m


def save_hat(name, pieces, edge, size=1.0, **more):
    """edge: hat_edge(...) the hat was made with; size > 1: a hat with room inside (helmet), hair is pressed less."""
    n, d = edge
    h = [n[0] / n[1], n[2] / n[1], d - float(n @ np.array(HATC)), size]
    save(name, cloth(pieces), "head", ff_hat=[round(float(v), 4) for v in h], **more)


# ---------- the body: never seen, every piece of cloth is measured from it ----------
CHEST = egg((0, 0.745, 0), (0.110, 0.130, 0.084))
HIPS = egg((0, 0.500, 0), (0.114, 0.120, 0.096))
YOKE = stick((-0.080, 0.826, 0.004), (0.080, 0.826, 0.004), 0.046)
BODY = blend(blend(CHEST, HIPS, k=0.10), YOKE, k=0.06)
HOODIE = blend(grow(BODY, 0.036), egg((0, 0.530, 0.002), (0.162, 0.085, 0.142)), k=0.08)  # the widest top: straps lie on it
NECK = stick((0, 0.80, 0.012), (0, 1.0, 0.012), 0.060)
LEG = blend(
    stick((0, 0.02, 0), (0, KNEE, -0.003), 0.057, 0.046),
    stick((0, KNEE, -0.003), (0, -0.345, 0.006), 0.046, 0.036),
    egg((0, -0.235, 0.012), (0.044, 0.066, 0.041)),
    k=0.02,
)


def below(y):
    """Everything below the height y: cut(shape, below(.6)) takes the top off."""
    return half((0, 1, 0), y)


def above(y):
    return half((0, -1, 0), -y)


def flat(poly, r=0.004, z=-0.2):
    """An outline (x, y) as a deep block through the front (z = -.2) or the back (+.2): for necks, collars, pockets."""
    return prism(poly, 0.4, r, c=(0, 0, z))


def sym(poly):
    return mirror(prism(poly, 0.4, 0.003, c=(0, 0, -0.2)))


def rect(x, y, w, h):
    return [(x - w / 2, y - h / 2), (x + w / 2, y - h / 2), (x + w / 2, y + h / 2), (x - w / 2, y + h / 2)]


def inside(outer, zone=13, r=0.056, y=0.858, n=16):
    """The inner side of a hood or a wide collar: a sheet from its edge (outer(a) -> point, a = 0 at the back .. 2 pi) down to the neck, so nobody looks through."""
    A = np.linspace(0, 2 * math.pi, n, endpoint=False)
    G = np.array([[outer(a) for a in A], [(math.sin(a) * r, y, 0.012 + math.cos(a) * r) for a in A]])
    c = np.array([0, 1.10, 0.012])
    return outward(grid(G, zone, close=True), c - G.reshape(-1, 3))


def laid(shape, points, times=4):
    """Way points pulled onto a surface: straps, cords, scarves."""
    P = np.array(points, F)
    for _ in range(times):
        P = P - grad(shape, P).astype(F) * shape.f(P)[:, None]
    return [p for p in P.astype(float)]


# ---------- arms ----------
RINGS = (-0.010, -0.050, -0.090, -0.124, -0.150, -0.172, -0.196, -0.226)  # rings of a sleeve: closer together at the elbow


def sleeve(r0, r1, r2, end=-0.305, bend=-0.034):
    return blend(stick((0, 0, 0), (0, ELBOW, 0.006), r0, r1), stick((0, ELBOW, 0.006), (0, end, bend), r1, r2), k=0.03)


def sleeve_axis(end, z):
    return [(0, 0, 0), (0, ELBOW, 0.006), (0, end, z)]


# ---------- files ----------
def read_glb(path):
    """A plain file of save() -> {name: mesh} in metres of the app."""
    b = open(path, "rb").read()
    n = struct.unpack("<I", b[12:16])[0]
    j, d = json.loads(b[20 : 20 + n]), b[28 + n :]

    def get(i):
        a = j["accessors"][i]
        t = {5126: "<f4", 5121: "u1", 5125: "<u4"}[a["componentType"]]
        k = {"SCALAR": 1, "VEC3": 3, "VEC4": 4}[a["type"]]
        return np.frombuffer(d, t, a["count"] * k, j["bufferViews"][a["bufferView"]]["byteOffset"]).reshape(-1, k)

    out = {}
    for nd in j["nodes"]:
        q = j["meshes"][nd["mesh"]]["primitives"][0]
        at = q["attributes"]
        out[nd["name"]] = {
            "p": get(at["POSITION"]).astype(float),
            "n": get(at["NORMAL"]).astype(float),
            "c": get(at["COLOR_0"]) / 255.0,
            "t": get(q["indices"]).reshape(-1, 3).astype(np.int64),
            "extras": nd.get("extras", {}),
        }
    return out


def part(name):
    """A part that is built already, as it was modelled."""
    m = read_glb(os.path.join(OUT, name + ".glb"))[name]
    k, y = SPACES[m["extras"]["ff_space"]]
    m["p"] = (m["p"] - [0, y, 0]) / k
    return m


def head_there():
    """The finished head on its neck, in the space of the body: for the shade on collars."""
    return put(part("head"), d=HEAD, s=KH / K)


def save(name, mesh, space, **extras):
    """Write out/<name>.glb in metres of the app and say what the part costs."""
    os.makedirs(OUT, exist_ok=True)
    k, y = SPACES[space]
    m = {**mesh, "p": (mesh["p"].astype(float) * k + [0, y, 0]).astype(F)}
    if name == "head":
        extras = {**MEASURES, **extras}
    n = write_glb(os.path.join(OUT, name + ".glb"), {name: m}, {name: {"ff_space": space, **extras}})
    print(f"{name}: {n[name]} triangles", flush=True)


# ---------- baking ----------
def cloth(pieces, near=(), reach=0.09, dark=1.0):
    """Join the pieces of a part and bake the soft shade between them and what stands near (space of the part)."""
    m = join(pieces)
    a = relax(m, occlude(m["p"], facing(m["p"], m["t"]), tree([m, *near]), reach, 26), 2)
    k = 0
    for q in pieces:
        n = len(q["p"])
        a[k : k + n] = 0.25 if "dark" in q else np.maximum(a[k : k + n], 0.92) if "lit" in q else a[k : k + n]
        k += n
    m["c"][:, 0] = np.clip(1 - (1 - a) * dark, 0, 1)
    return done(m)


def top(pieces, **k):
    """A part of the upper body: shaded together with the head above it."""
    return cloth(pieces, [head_there()], **k)


def hair(strands):
    """Join the strands and bake the shade: layers below and inner sides are deeper, but never a black gap.
    Fourth channel: number of the strand 0 to .5, for tails .5 to 1."""
    m = join(strands)
    a = relax(m, occlude(m["p"], facing(m["p"], m["t"]), tree([m, part("head")]), 0.11, 30), 4)
    i = m["in"]
    a = np.where(i == 1, 0.18 + a * 0.45, np.where(i == 0.5, 0.36, np.where(i == 0.25, a * 0.86, a * 1.12)))
    m["c"][:, 0] = np.clip(a, 0.16, 1)
    m["c"][:, 3] = np.clip(m["c"][:, 3], 0, 1) * 0.488 + 0.004 + 0.5 * (m["tail"] > 0)
    return done(m)


def fringe(hair, light=(-0.10, 0.50, -0.86)):
    """Where a hair throws its shade on the face: outlines in measures of the head, drawn into the last strip of the face picture."""
    import cv2

    hd, hr = tree(part("head")), tree(hair)
    d = nrm(np.array(light))
    xs, ys = np.linspace(-0.35, 0.35, 176), np.linspace(-0.16, 0.30, 116)
    G = np.zeros((len(ys), len(xs)), np.float32)
    for j, y in enumerate(ys):
        for i, x in enumerate(xs):
            p, n, _, _ = hd.ray_cast((x, y, -1), (0, 0, 1), 2)
            if p is None:
                G[j, i] = G[j, i - 1] if i and x > 0 else 0
                continue
            o = np.array(p) + np.array(n) * 0.004
            G[j, i] = hr.ray_cast(o.tolist(), d.tolist(), 0.30)[0] is not None
    U = 4
    B = cv2.GaussianBlur(cv2.resize(G, None, fx=U, fy=U, interpolation=cv2.INTER_CUBIC), (0, 0), 3.2)
    B = np.pad((B > 0.5).astype(np.uint8), 24)
    el = lambda n: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (n, n))
    B = cv2.morphologyEx(cv2.morphologyEx(B, cv2.MORPH_CLOSE, el(23)), cv2.MORPH_OPEN, el(17))
    C, _ = cv2.findContours(B, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    out = []
    for c in C:
        if cv2.contourArea(c) < 90:
            continue
        q = cv2.approxPolyDP(c, 1.2, True)[:, 0].astype(float) - 24
        out.append([[round(float(-0.35 + a / U * (0.70 / 175)), 3), round(float(-0.16 + b / U * (0.46 / 115)), 3)] for a, b in q])
    return out


def save_hair(name, strands, tail=None):
    """tail: how far the tie of the tails goes (x is 0, both sides alike) so that it lies below the edge of a hat; only for hair with loose() strands."""
    m = hair(strands)
    # where a clip sits on this hair: a place on its side and the direction it looks to
    c, d = np.array([0, 0.02, 0.02]), nrm(np.array([math.sin(math.radians(-50)) * 0.94, 0.34, -math.cos(math.radians(-50)) * 0.94]))
    p = tree(m).ray_cast((c + d * 0.9).tolist(), (-d).tolist(), 0.9)[0]
    more = {"ff_tail": [float(v) for v in tail]} if tail else {}
    save(name, m, "head", ff_fringe=fringe(m), ff_clip=[round(float(v), 4) for v in (*(np.array(p) + d * 0.004) * KH, *d)], **more)
