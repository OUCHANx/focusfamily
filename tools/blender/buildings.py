# Focusfamily landmark buildings, modelled from scratch: every house has one large sign of what it is, its own roof, two tones on the walls, trims and flower boxes.
# Run: tools/build-assets.sh buildings   (or Blender -b -P tools/blender/buildings.py -- out.glb [preview.png])
# Blender Z-up; the front faces -Y (= three.js +Z). Origin at ground centre. Units = town metres.
# The opening view of the app looks at the ring of houses from the south and from above: the front ones show their back, those at the sides one end. So the sign
# stands on the roof and can be read from every side, and no wall is empty.
# Shapes are written directly as corners and faces: flat faces, one narrow bevel, and normals weighted by the size of the faces. That looks as soft as three bevel
# steps and costs a fifth of the triangles. All matt colours have the same roughness, so the app draws a house with one call for its walls and one for its windows.
import bpy, sys, os, math
from mathutils import Matrix, Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from common import material, nodes, picture, shade, SHADED
argv = sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []
OUT = argv[0] if argv else "/tmp/b.glb"; PNG = argv[1] if len(argv) > 1 else None
bpy.ops.wm.read_factory_settings(use_empty=True)
S, C, PI = math.sin, math.cos, math.pi

# ---------------- colours ----------------
COLOURS = dict(
    ivory="#f8efdc", cream="#f1deb9", stone="#d8c8ab", stoneD="#a99a80", gold="#e2ae4e", wood="#96603a", woodD="#5f3b28", deck="#c2905c", metal="#3d3643",
    mint="#9cd8c0", mintD="#5fae98", pink="#f09db6", pinkL="#fbd0da", rose="#d8708f", coral="#e27a5c", red="#cc5341", brick="#c8704f", brickD="#99503a", brickL="#e6a77c", tile="#74462f", tileL="#8d5a3d",
    navy="#41528a", navyD="#2f3c68", slate="#4c6f9e", peri="#8b97cf", lav="#d3d6ee", dusk="#6473ae", dome="#4d62b0", plaster="#f3e7cb", kawara="#4a586e", kawaraL="#61718a", indigo="#33477c",
    sun="#f6c65a", white="#fdf9f0", leaf="#57a04f", leafD="#3f8247", leafL="#86c05c", soil="#6b4a35", coffee="#5a3523", yellow="#f4c650")
SHINING = dict(glow=("#ffcf86", 1.1), shoji=("#fff0d2", .8), blueglow=("#c3d3ff", 1.1), bulb=("#ffdf9e", 2.0), lamp=("#ffe2a8", 3.0), neon=("#ffd873", 1.0))   # neon: a sign that keeps its colour by day and shines at night
MATS = {}
def mat(n):
    if n in MATS: return MATS[n]
    hexc, emit = SHINING.get(n) or (COLOURS.get(n, "#e4f5ec"), 0)
    c = tuple(int(hexc[i:i+2], 16)/255 for i in (1, 3, 5)); lin = tuple(((v+.055)/1.055)**2.4 if v > .04045 else v/12.92 for v in c)
    m = MATS[n] = material(n, lin, .8, emit); m.use_backface_culling = True
    if n == "glass": nodes(m).nodes["Principled BSDF"].inputs["Alpha"].default_value = .3; m.surface_render_method = "BLENDED"
    return m

# ---------------- pieces ----------------
PARTS = {}          # colour -> [corners, faces] of the house that is being built
AT = [Matrix()]     # where the next piece goes
class at:           # with at(x, y, z, turn): pieces are placed in this corner of the house
    def __init__(s, x=0, y=0, z=0, turn=0, tilt=0, lean=0): s.m = Matrix.Translation((x, y, z)) @ Matrix.Rotation(turn, 4, "Z") @ Matrix.Rotation(lean, 4, "Y") @ Matrix.Rotation(tilt, 4, "X")
    def __enter__(s): AT.append(AT[-1] @ s.m)
    def __exit__(s, *a): AT.pop()
def side(k, dist, x=0, z=0):   # on a wall: 0 front, 1 the right end (+X), 2 back, 3 the left end; x along the wall, outside is -Y
    t = k*PI/2; return at(S(t)*dist + C(t)*x, -C(t)*dist + S(t)*x, z, t)
def add(m, vs, fs):
    v, f = PARTS.setdefault(m, ([], [])); n = len(v); v.extend(tuple(AT[-1] @ Vector(p)) for p in vs); f.extend(tuple(n + i for i in q) for q in fs)
def box(m, w, d, h, x=0, y=0, z=0, b=.06, foot=False):
    """block with a narrow bevel, (x, y) its middle, z its lower side. foot: stands on something, no underside"""
    X, Y = w/2, d/2; b = min(b, X*.8, Y*.8, h*.4); vs = []; fs = []; Q = [(-1, -1), (1, -1), (1, 1), (-1, 1)]; lo = 0 if foot else b
    for zz, inner, z1 in ((0, not foot, lo), (h, True, h - b)):
        for sx, sy in Q:
            vs += [(x + sx*X, y + sy*(Y - b), z + z1), (x + sx*(X - b), y + sy*Y, z + z1)] + ([(x + sx*(X - b), y + sy*(Y - b), z + zz)] if inner else [])
    k = 2 if foot else 3; T = 4*k   # corner i: below i*k + (0 side x, 1 side y[, 2 under]), above T + i*3 + (0, 1, 2 on top)
    for i in range(4):
        j = (i + 1) % 4; a, c = (1, 1) if i % 2 == 0 else (0, 0)   # the wall between two corners uses their y side (front, back) or x side (ends)
        fs.append((i*k + a, j*k + c, T + j*3 + c, T + i*3 + a)); fs.append((T + i*3 + a, T + j*3 + c, T + j*3 + 2, T + i*3 + 2))
        e = (i*k + (0 if i % 2 == 0 else 1), i*k + (1 if i % 2 == 0 else 0)); fs.append((*e, T + i*3 + e[1] - i*k, T + i*3 + e[0] - i*k)); fs.append((T + i*3 + e[0] - i*k, T + i*3 + e[1] - i*k, T + i*3 + 2))
        if not foot: fs.append((j*k + c, i*k + a, i*k + 2, j*k + 2)); fs.append((e[1], e[0], i*k + 2))
    fs.append(tuple(T + i*3 + 2 for i in range(4)))
    if not foot: fs.append(tuple(i*k + 2 for i in (3, 2, 1, 0)))
    add(m, vs, fs)
def bar(m, w, h, x, z, d=.05, y=0):   # a flat strip on a wall or window: front and four edges
    X = w/2; add(m, [(x - X, y, z), (x + X, y, z), (x + X, y, z + h), (x - X, y, z + h), (x - X, y - d, z), (x + X, y - d, z), (x + X, y - d, z + h), (x - X, y - d, z + h)],
                 [(4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])
def walls(w, d, bands, b=.18, step=3.2):
    """the four walls of a house in bands from below: [height, colour] … ; rows and columns of corners let the soft shade follow the eaves and the ground"""
    X, Y = w/2, d/2; ring = []
    nx, ny = max(1, round(w/step)), max(1, round(d/step))
    for (x0, y0), (x1, y1), n in [((-X + b, -Y), (X - b, -Y), nx), ((X, -Y + b), (X, Y - b), ny), ((X - b, Y), (-X + b, Y), nx), ((-X, Y - b), (-X, -Y + b), ny)]:
        ring += [(x0 + (x1 - x0)*i/n, y0 + (y1 - y0)*i/n) for i in range(n + 1)]
    n = len(ring); z = bands[0][0]
    for z1, m in bands[1:]:
        k = max(1, math.ceil((z1 - z)/2.4)); zs = [z + (z1 - z)*i/k for i in range(k + 1)]
        add(m, [(x, y, q) for q in zs for x, y in ring], [(r*n + i, r*n + (i + 1) % n, (r + 1)*n + (i + 1) % n, (r + 1)*n + i) for r in range(k) for i in range(n)]); z = z1
def inset(o, c):   # outline (x, z), anticlockwise seen from the front, drawn in by c
    n = len(o); r = []
    for i in range(n):
        (ax, az), (px, pz), (bx, bz) = o[i - 1], o[i], o[(i + 1) % n]; u = Vector((px - ax, pz - az)).normalized(); v = Vector((bx - px, bz - pz)).normalized()
        k = Vector((-u.y - v.y, u.x + v.x)); q = max(.09, 1 + u.dot(v)); r.append((px + k.x*c/q, pz + k.y*c/q))
    return r
def fill(o):       # triangles of an outline that may be hollow (moon, star): cut off ears
    left = list(range(len(o))); out = []
    area = lambda a, b, c: (o[b][0] - o[a][0])*(o[c][1] - o[a][1]) - (o[b][1] - o[a][1])*(o[c][0] - o[a][0])
    while len(left) > 3:
        for i in range(len(left)):
            a, b, c = left[i - 1], left[i], left[(i + 1) % len(left)]
            if area(a, b, c) > 1e-9 and not any(area(a, b, p) >= 0 and area(b, c, p) >= 0 and area(c, a, p) >= 0 for p in left if p not in (a, b, c)): out.append((a, b, c)); left.pop(i); break
        else: break
    return out + [tuple(left)]
def plate(m, o, d, x=0, y=0, z=0, b=.05, back=False):
    """an outline (x, z) cut out of a board of thickness d; its front lies at y - d. back: seen from both sides (bevel on both)"""
    n = len(o); q = inset(o, b); P = lambda pts, yy: [(x + a, yy, z + c) for a, c in pts]; T = fill(q)
    vs = P(q, y - d) + P(o, y - d + b) + P(o, y - (b if back else 0)) + (P(q, y) if back else []); fs = list(T)
    for k in range(3 if back else 2): fs += [((k + 1)*n + i, (k + 1)*n + (i + 1) % n, k*n + (i + 1) % n, k*n + i) for i in range(n)]
    if back: fs += [tuple(3*n + i for i in reversed(t)) for t in T]
    add(m, vs, fs)
def turned(m, prof, x=0, y=0, z=0, n=16, sx=1, sy=1, b=.05, a0=0):
    """a profile [(radius, height) …] from below to the top, turned round: towers, domes, pots, balls. Sharp corners of the profile get a narrow bevel"""
    pr = [prof[0]]
    for i in range(1, len(prof) - 1):
        p, q, r = (Vector(prof[j]) for j in (i - 1, i, i + 1)); u, v = p - q, r - q; lu, lv = u.length, v.length
        if b and lu > 1e-4 and lv > 1e-4 and u.angle(v) < 2.5: pr += [tuple(q + u*min(.45, b/lu)), tuple(q + v*min(.45, b/lv))]
        else: pr.append(prof[i])
    pr.append(prof[-1]); vs = []; row = []
    for r, h in pr:
        row.append((len(vs), r < 1e-4)); vs += [(x, y, z + h)] if r < 1e-4 else [(x + S(a0 + k/n*2*PI)*r*sx, y - C(a0 + k/n*2*PI)*r*sy, z + h) for k in range(n)]
    fs = []
    for (a, ta), (c, tc) in zip(row, row[1:]):
        for k in range(n):
            j = (k + 1) % n
            if ta and tc: continue
            fs.append((a, c + j, c + k) if ta else (a + k, a + j, c) if tc else (a + k, a + j, c + j, c + k))
    add(m, vs, fs)
def ball(m, r, x, y, z, s=(1, 1, 1), n=9, k=5): turned(m, [(S(i/k*PI)*r, -C(i/k*PI)*r*s[2]) for i in range(k + 1)], x, y, z, n, s[0], s[1], 0)
def rod(m, r, h, x, y, z, n=6): turned(m, [(r, 0), (r, h)], x, y, z, n, b=0)
def line(m, r, p, q, n=5):   # a thin rod from p to q
    p, q = Vector(p), Vector(q); R = (q - p).to_track_quat("Z", "Y").to_matrix().to_4x4(); L = (q - p).length
    add(m, [tuple(p + R @ Vector((S(k/n*2*PI)*r, -C(k/n*2*PI)*r, h))) for h in (0, L) for k in range(n)], [(k, (k + 1) % n, n + (k + 1) % n, n + k) for k in range(n)])
def disc(m, r, d, x=0, y=0, z=0, n=20, b=.04): plate(m, [(C(k/n*2*PI)*r, S(k/n*2*PI)*r) for k in range(n)], d, x, y, z, b)
def pitched(m, w, d, h, z, over=.45, thick=.22, x=0, y=0, n=4):
    """gable roof, ridge along X, as one bent slab"""
    W, D = w/2 + over, d/2 + over; L = math.hypot(D, h); nz = Vector((0, -h/L, D/L)); X = [x - W + 2*W*i/n for i in range(n + 1)]
    lo = h/D*over; vs = []; t = thick
    for sx in X: vs += [(sx, y - D, z - lo), (sx, y - D, z - lo + t), (sx, y, z + h - 0 + t), (sx, y + D, z - lo + t), (sx, y + D, z - lo), (sx, y, z + h)]
    fs = []
    for i in range(n):
        a = i*6; c = a + 6; fs += [(a, c, c + 1, a + 1), (a + 1, c + 1, c + 2, a + 2), (a + 2, c + 2, c + 3, a + 3), (a + 3, c + 3, c + 4, a + 4), (a + 4, c + 4, c + 5, a + 5), (a + 5, c + 5, c, a)]
    e = n*6; fs += [(0, 1, 2, 5), (5, 2, 3, 4), (e + 5, e + 2, e + 1, e), (e + 4, e + 3, e + 2, e + 5)]; add(m, vs, fs)
def hipped(m, w, d, h, z, ridge=.5, over=.45, thick=.24, top=0, x=0, y=0, trim=None, flare=0):
    """roof that falls to four sides. ridge: its length as a share of w; top: depth of the flat part on top as a share of d; flare: the eaves swing outwards"""
    W, D = w/2 + over, d/2 + over; A, B = W*ridge, max(.02, D*top); rows = [(W, D, 0), (W, D, thick)]
    if flare: rows.append((W + (A - W)*.42, D + (B - D)*.42, thick + h*(.42 - flare)))
    rows.append((A, B, thick + h)); vs = []
    for X, Y, q in rows:
        nx = 4
        ring = [(-X + 2*X*i/nx, -Y) for i in range(nx)] + [(X, -Y), (X, 0)] + [(X - 2*X*i/nx, Y) for i in range(nx)] + [(-X, Y), (-X, 0)]; vs += [(x + a, y + b_, z + q) for a, b_ in ring]
    n = 12; fs = [(k*n + i, k*n + (i + 1) % n, (k + 1)*n + (i + 1) % n, (k + 1)*n + i) for k in range(1, len(rows) - 1) for i in range(n)]; t = (len(rows) - 1)*n
    fs.append(tuple(t + i for i in range(n))); add(m, vs, fs)
    add(trim or m, vs[:2*n], [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [tuple(reversed(range(n)))])

# ---------------- parts of a house ----------------
def arc(w, h, n=6, r=None):   # outline of an arched door or window, (0, 0) = middle of its lower edge
    X = w/2; r = X if r is None else r; return [(-X, 0), (X, 0)] + [(C(k/n*PI)*X, h - r + S(k/n*PI)*r) for k in range(n + 1)]
def rect(w, h): return [(-w/2, 0), (w/2, 0), (w/2, h), (-w/2, h)]
def ringed(frame, pane, o, x, z, t=.14, d=.17, b=.04):
    """frame with a pane that lies deeper"""
    n = len(o); out = inset(o, -t); mid = inset(o, -t + b); rows = [(out, 0), (out, -d + b), (mid, -d), (o, -d), (o, -.05)]; vs = [(x + a, y, z + c) for q, y in rows for a, c in q]
    add(frame, vs, [((k + 1)*n + i, k*n + i, k*n + (i + 1) % n, (k + 1)*n + (i + 1) % n) for k in range(4) for i in range(n)])
    add(pane, [(x + a, -.05, z + c) for a, c in o], fill(o))
def window(w, h, x, z, frame="ivory", pane="glow", kind="arch", bars=(1, 1), sill="stone", flowers=None, chest="wood", shut=None):
    """on the wall it is put on with side(): x its middle, z its lower edge"""
    o = arc(w, h) if kind == "arch" else arc(w, h, 6, w*.28) if kind == "low" else rect(w, h); ringed(frame, pane, o, x, z)
    top = h - (w*.12 if kind != "rect" else 0)
    for k in range(bars[0]): u = (k + 1)/(bars[0] + 1); bar(frame, .07, top if u == .5 or kind == "rect" else h - w*.3, x + w*(u - .5), z, .05, -.05)
    for k in range(bars[1]): bar(frame, w, .07, x, z + (h if kind == "rect" else h - w*.3)*(k + 1)/(bars[1] + 1), .04, -.05)
    if shut:
        for s in (-1, 1): bar(shut, w*.42, h*(.98 if kind == "rect" else .84), x + s*(w*.71 + .2), z, .08); [bar(frame, w*.3, .05, x + s*(w*.71 + .2), z + h*q, .1) for q in (.25, .45, .65)]
    if flowers: box(chest, w + .3, .36, .28, x, -.22, z - .34, .05); blooms(x, -.24, z - .1, w + .1, flowers)
    elif sill: box(sill, w + .5, .26, .12, x, -.12, z - .24, .04)
def blooms(x, y, z, w, petals):
    n = max(3, round(w/.36))
    for k in range(n): px = x - w/2 + w*(k + .5)/n; ball("leaf", .19, px, y, z + .02, (1, .85, .8), 6, 3); ball(petals[k % len(petals)], .115, px + .05*(-1)**k, y - .1, z + .16 + .03*(k % 2), n=5, k=3)
def door(w, h, m, x=0, z=0, frame="ivory", kind="arch", light=None, two=False, hood=None):
    o = arc(w, h) if kind == "arch" else arc(w, h, 6, w*.25) if kind == "low" else rect(w, h); ringed(frame, m, o, x, z, .17, .24)
    if two: bar(frame, .06, h*.95, x, z, .04, -.05)
    elif not light: [bar("woodD", .035, h*.78, x + w*q, z + .05, .03, -.05) for q in (-.22, 0, .22)]
    if light:
        for s in ((-1, 1) if two else (0,)): bar(light, w*(.3 if two else .5), h*.38, x + s*w*.24, z + h*.42, .03, -.06)
    for s in ((-1, 1) if two else (1,)): ball("gold", .09, x + (s*.11 if two else w*.33), -.16, z + h*.4, n=6, k=4)
    if hood: box(hood, w + 1.1, .85, .2, x, -.42, z + h + .25, .07); [box("stoneD" if hood == "stone" else hood, .16, .5, .3, x + s*(w/2 + .3), -.25, z + h - .02, .05) for s in (-1, 1)]
def steps(w, y, n=2, m="stone", h=.17):
    for k in range(n): box(m, w - k*.3, .42*(n - k), h, 0, y - .21*(n - k), k*h, .04, True)
def awning(a, b, w, x, z, d=1.0, h=.55, n=7, scallop=True):
    """striped cloth roof over a window or door, falling away from the wall"""
    for k in range(n):
        m = (a, b)[k % 2]; x0 = x - w/2 + w*k/n; x1 = x0 + w/n; c = (x0 + x1)/2; q = z - (.24 if scallop else .16); t = .05
        lip = [(x1, -d, z)] + ([(x1 - (x1 - x0)*.15, -d, q + .06), (c, -d, q), (x0 + (x1 - x0)*.15, -d, q + .06)] if scallop else [(x1, -d, q), (x0, -d, q)]) + [(x0, -d, z)]
        N = len(lip); vs = [(x0, 0, z + h), (x1, 0, z + h), (x0, -d*.55, z + h*.62), (x1, -d*.55, z + h*.62)] + lip + [(x0, 0, z + h - t - .1), (x1, 0, z + h - t - .1)] + [(p[0], p[1] + t, p[2]) for p in lip]
        L = 4; U = 4 + N; V = U + 2
        add(m, vs, [(2, 3, 1, 0), (L + N - 1, L, 3, 2), tuple(reversed(range(L, L + N))), tuple(range(V, V + N)), (V, V + N - 1, U, U + 1)] + ([(0, U, V + N - 1, L + N - 1, 2)] if k == 0 else []) + ([(U + 1, 1, 3, L, V)] if k == n - 1 else []))
def lantern(x, z, pane="bulb"): bar("metal", .08, .08, x, z + .62, .42); turned("metal", [(.17, 0), (.17, .07)], x, -.36, z, 6, b=0); turned(pane, [(.12, .06), (.16, .4)], x, -.36, z, 6, b=0); turned("metal", [(.24, .4), (.05, .58), (0, .6)], x, -.36, z, 6, b=0)
def bush(x, y, r, petals=None, m="leaf"):
    ball(m, r, x, y, r*.62, (1, .95, .85), 9, 5); ball("leafL" if m == "leaf" else "leaf", r*.62, x + r*.75, y - .1, r*.42, (1, .95, .85), 8, 4)
    for k, c in enumerate(petals or []): t = k*2.1; ball(c, .11, x + S(t)*r*.72, y - abs(C(t))*r*.62 - .06, r*(.75 + .25*C(k*1.7)), n=5, k=3)
def pot(x, y, m="brick", h=.55, leaf="leafD", petals=None):
    turned(m, [(.24, 0), (.36, h), (.27, h)], x, y, 0, 9, b=.03); ball(leaf, .43, x, y, h + .32, n=8, k=5)
    for k, c in enumerate(petals or []): ball(c, .11, x + S(k*2.2)*.36, y - abs(C(k*2.2))*.36, h + .32 + .2*C(k*1.3), n=5, k=3)
def corners(m, w, d, z, h, t=.42, cap=None):   # flat pillars at the four corners
    for sx in (-1, 1):
        for sy in (-1, 1):
            box(m, t, t, h, sx*(w/2 - t*.32), sy*(d/2 - t*.32), z, .05, True)
            if cap: box(cap, t + .14, t + .14, .16, sx*(w/2 - t*.32), sy*(d/2 - t*.32), z + h - .1, .04)
def clock(r, x, z):
    disc("gold", r + .13, .16, x, 0, z, 18); disc("white", r, .22, x, 0, z, 18, .03)
    for k in range(4): bar("metal", .08 if k % 2 == 0 else .16, .16 if k % 2 == 0 else .08, x + S(k*PI/2)*r*.76, z + C(k*PI/2)*r*.76 - (.08 if k % 2 == 0 else .04), .03, -.21)
    bar("metal", .1, r*.66, x, z - .05, .05, -.21)
    a = 2.09; u, v = S(a)*r*.46, C(a)*r*.46; add("metal", [(x - .05, -.27, z - .06), (x + u - .03, -.27, z + v - .06), (x + u + .03, -.27, z + v + .06), (x + .03, -.27, z + .07)], [(0, 1, 2, 3)])   # four o'clock, school is out
def star(m, r, d, x=0, y=0, z=0, back=False, turn=0): plate(m, [(S(-k*PI/5 + turn)*r*(1 if k % 2 == 0 else .48), C(k*PI/5 - turn)*r*(1 if k % 2 == 0 else .48)) for k in range(10)], d, x, y, z, min(.05, r*.14), back)

# ---------------- the houses ----------------
HOUSES = {}
def house(name):
    def run(f): PARTS.clear(); AT[:] = [Matrix()]; f(); HOUSES[name] = {k: (v[0][:], v[1][:]) for k, v in PARTS.items()}; return f
    return run

@house("school")   # 放課後の教室: two floors, clock tower with a bell roof, blue hipped roof with dormers
def _():
    box("stone", 18.3, 6.8, .4, b=.1, foot=True); walls(17.8, 6.3, [(.4, 0), (1.25, "brickL"), (5.7, "ivory"), (6.5, "ivory")]); box("stone", 18.05, 6.55, .22, 0, 0, 3.55, .07)
    corners("cream", 17.8, 6.3, .4, 6.0, .5); hipped("slate", 17.8, 6.3, 2.2, 6.45, .74, .55, .3, .0, trim="cream", flare=.1); box("cream", 13.2, .34, .2, 0, 0, 8.86, .08)
    P = [["pink", "white"], ["yellow", "coral"]]
    for fl in range(2):
        z = 1.5 + fl*2.75
        for k in range(4):
            for s in (-1, 1): x = s*(3.35 + k*1.66); f = P[k % 2] if fl == 0 and k % 2 else None; [side(q, 3.15).__enter__() or window(1.02, 1.45, x, z, kind="low", sill=None if f else "stone", flowers=f) or AT.pop() for q in (0, 2)]
        for q in (1, 3):
            with side(q, 8.9): [window(1.05, 1.45, x, z, kind="low", flowers=P[0] if fl else None) for x in (-1.5, 1.5)]
    with side(2, 3.15): [window(1.02, 1.45, x, 1.5 + fl*2.75, kind="low", flowers=P[1] if fl == 0 else None) for x in (-1.66, 0, 1.66) for fl in (0, 1)]
    for q in (0, 2):
        for x in (-5.6, 5.6):
            with side(q, 2.0, x, 6.95): walls(1.5, 1.6, [(0, 0), (1.0, "ivory")], .06, 9)
            with side(q, 1.6, x, 7.9), at(turn=PI/2): pitched("slate", 1.7, 1.5, .62, 0, .16, .13, n=1)
            with side(q, 2.8, x, 7.05): ringed("cream", "glow", [(C(k/8*2*PI)*.36, S(k/8*2*PI)*.36) for k in range(8)], 0, .5, .1, .1)
            with side(q, 2.79, x, 7.95): plate("ivory", [(-.75, 0), (.75, 0), (0, .55)], .02, b=.01)
    with at(0, -1.3):
        walls(4.1, 4.1, [(0, 0), (1.25, "brickL"), (6.6, "ivory"), (10.3, "ivory")], step=2.2); corners("cream", 4.1, 4.1, 0, 10.2, .46); box("stone", 4.5, 4.5, .26, 0, 0, 6.6, .08); box("cream", 4.9, 4.9, .34, 0, 0, 10.2, .12)
        for q in range(4):
            with side(q, 2.05): clock(1.25, 0, 8.45)
        hipped("slate", 4.1, 4.1, 2.9, 10.5, .03, .42, .14, .03, flare=.13); rod("gold", .07, .7, 0, 0, 13.4); ball("gold", .27, 0, 0, 14.15, n=8)
        with side(0, 2.05): door(2.1, 2.5, "wood", 0, .34, two=True, light="glow", kind="low"); awning("coral", "ivory", 3.3, 0, 3.15, 1.15, .5, 7); window(1.5, 1.7, 0, 4.4, bars=(2, 1), flowers=P[0]); [lantern(s*1.62, 2.0) for s in (-1, 1)]
    steps(3.4, -3.3, 2); [bush(x, -3.7, .62, ["pink", "white", "yellow"]) or bush(x*1.35, -3.6, .5, m="leafD") for x in (-4.2, 3.9)]; [pot(s*2.45, -3.7, petals=["coral", "yellow", "white"]) for s in (-1, 1)]
    with at(turn=PI): [bush(x, -3.6, .6, ["pink", "white"]) for x in (-6.6, -1.4, 4.6)]
    for s in (-1, 1): bush(s*8.75, -2.9, .5, m="leafD")

@house("bloom")   # カフェ・ブルーム: the roof is one large flower
def _():
    box("stone", 8.3, 6.3, .3, b=.1, foot=True); walls(7.5, 5.5, [(.3, 0), (1.15, "pink"), (3.4, "ivory"), (3.9, "ivory")]); box("rose", 7.62, 5.62, .1, 0, 0, 1.12, .04)
    for sx in (-1, 1):
        for sy in (-1, 1): turned("white", [(.3, 0), (.24, .3), (.24, 3.3), (.34, 3.6)], sx*3.72, sy*2.72, .3, 9); turned("gold", [(.3, 0), (.3, .14)], sx*3.72, sy*2.72, 3.0, 9, b=0)
    hipped("mint", 7.6, 5.6, .95, 3.85, .5, .5, .3, .5, trim="white")
    def petals(m, n, r0, L, wide, z0, up, drop, a0, ex=1.0):
        for k in range(n):
            a = a0 + k/n*2*PI; U, V = 6, 4; vs = []
            for lay in (0, 1):
                for i in range(U + 1):
                    u = i/U; r = r0 + L*u; wd = wide*(S(PI*min(1, .12 + u*.86)**.8))**.75*(1 if u < 1 else .55); zz = z0 + up*S(u*PI*.62) - drop*u**2.6
                    for j in range(V + 1): v = j/V*2 - 1; q = wd*v; vs.append(((S(a)*r + C(a)*q)*ex, -(C(a)*r - S(a)*q), zz - .16*v*v*(1 + u) + (.1*(1 - abs(v)*2) if abs(v) < .5 else 0)*(1 - u) - .13*lay))
            R = V + 1; N = R*(U + 1); fs = []
            for i in range(U):
                for j in range(V): q = i*R + j; fs += [(q, q + R, q + R + 1, q + 1), (N + q + 1, N + q + R + 1, N + q + R, N + q)]
            edge = [i*R for i in range(U + 1)] + [U*R + j for j in range(1, R)] + [i*R + V for i in range(U - 1, -1, -1)]
            fs += [(p, N + p, N + q, q) for p, q in zip(edge, edge[1:])]; add(m, vs, fs)
    petals("pink", 8, .5, 4.1, 1.62, 5.15, .75, 1.75, PI/8, 1.24); petals("pinkL", 7, .35, 2.5, 1.12, 5.62, .85, .75, 0, 1.18)
    turned("sun", [(1.22, 0), (1.2, .35), (.95, .72), (.5, .95), (0, 1.02)], 0, 0, 6.15, 16, b=0); [ball("gold", .13, S(k*2.4)*(.25 + .075*k), C(k*2.4)*(.25 + .075*k), 7.15 - .0075*k*k, n=5, k=3) for k in range(9)]
    F = ["pink", "white", "yellow"]
    with side(0, 2.75):
        door(1.45, 2.5, "rose", 0, .3, "white", light="glow"); [window(1.55, 2.0, x, .95, "white", flowers=F, chest="mintD") for x in (-2.35, 2.35)]; [awning("pink", "white", 2.3, x, 3.05, .8, .42, 6) for x in (-2.35, 2.35)]; awning("mint", "white", 2.0, 0, 3.12, .95, .42, 5); [lantern(s*1.12, 1.95) for s in (-1, 1)]
    with side(2, 2.75): [window(1.4, 1.9, x, 1.0, "white", flowers=F, chest="mintD") for x in (-2.4, 0, 2.4)]
    for q in (1, 3):
        with side(q, 3.75): [window(1.4, 1.9, x, 1.0, "white", flowers=F, chest="mintD") for x in (-1.3, 1.3)]; awning("pink", "white", 5.0, 0, 3.05, .7, .42, 10)
    steps(2.3, -2.9, 2); [pot(s*1.55, -3.55, "white", petals=["pink", "rose", "white"]) for s in (-1, 1)]; [bush(s*3.9, -3.2, .5, F) for s in (-1, 1)]; [bush(s*3.7, 3.15, .55, F) for s in (-1, 1)]

@house("cafe")   # カフェ・よあけ: brick house with a tiled roof and a large coffee cup on it
def _():
    box("stone", 8.4, 6.4, .35, b=.1, foot=True); walls(7.8, 5.8, [(.35, 0), (1.2, "brickD"), (3.3, "brickL"), (3.9, "brickL")]); box("cream", 7.92, 5.92, .12, 0, 0, 1.16, .04)
    for sx in (-1, 1):
        for sy in (-1, 1): [box("cream", (.62, .46)[k % 2], (.46, .62)[k % 2], .34, sx*3.8, sy*2.8, 1.4 + k*.5, .05) for k in range(5)]   # corner stones
    for q in (1, 3):
        with side(q, 3.86): plate("brickL", [(-2.9, 0), (2.9, 0), (0, 2.05)], .06, 0, 0, 3.88, .02); ringed("cream", "glow", [(C(k/10*2*PI)*.42, S(k/10*2*PI)*.42) for k in range(10)], 0, 4.75, .13); [bar("cream", .06, .84, 0, 4.33, .05, -.05), bar("cream", .84, .06, 0, 4.72, .05, -.05)]
    pitched("tile", 7.8, 5.8, 2.15, 3.92, .5, .16); ang = math.atan2(2.15, 3.4); L = math.hypot(3.4, 2.15); W = 8.8
    for s in (-1, 1):                                                                 # rows of tiles that lie on each other, some of them lighter
        for r in range(5):
            u = (r + .5)/5; cy = s*3.4*(1 - u); cz = 3.92 + 2.15*u - .3 + .33 + .015*r
            with at(0, cy, cz, tilt=-s*(ang - .06)): box("tile", W, L/5*1.18, .13, 0, 0, 0, .05)
            for k in range(8):
                if (k*7 + r*5 + (s > 0)*3) % 4 == 0:
                    with at(-W/2 + W*(k + .5 + .25*(r % 2))/8.5, cy, cz + .025, tilt=-s*(ang - .06)): box("tileL", W/8.5*.94, L/5*1.16, .14, 0, 0, 0, .05)
    with at(-4.45, 0, 6.42, lean=PI/2): turned("tileL", [(.21, 0), (.21, 8.9)], n=8, b=0)
    box("brick", .95, .95, 2.3, 2.4, 1.3, 4.3, .06); box("cream", 1.2, 1.2, .24, 2.4, 1.3, 6.5, .07); turned("brickD", [(.26, 0), (.2, .36), (.13, .36)], 2.4, 1.3, 6.74, 9)
    with at(-1.35, 0, 6.35):                                                           # the cup of the house
        box("cream", 1.7, 1.5, .32, 0, 0, 0, .1); turned("white", [(.9, 0), (1.85, .22), (1.8, .32), (.8, .16)], 0, 0, .3, 22)
        turned("white", [(.62, .3), (1.0, .55), (1.24, 1.2), (1.3, 1.95), (1.18, 1.95), (1.14, 1.72)], 0, 0, .15, 22); turned("coffee", [(1.16, 1.88), (0, 1.9)], 0, 0, .15, 22, b=0); turned("coral", [(1.16, .92), (1.28, 1.24)], 0, 0, .15, 22, 1.012, 1.012, 0)
        ring = [(math.cos(t)*.62, math.sin(t)*.62) for t in [k/8*2*PI for k in range(8)]]; vs = []
        for a, c in ring: vs += [(-1.42 + a*(1 + C(u)*.24), S(u)*.15, 1.28 + c*(1 + C(u)*.24)) for u in [i/6*2*PI for i in range(6)]]
        add("white", vs, [(k*6 + i, k*6 + (i + 1) % 6, ((k + 1) % 8)*6 + (i + 1) % 6, ((k + 1) % 8)*6 + i) for k in range(8) for i in range(6)])
    F = ["red", "white", "yellow"]
    with side(0, 2.9):
        door(1.4, 2.45, "wood", 0, .35, "cream", light="glow"); [window(1.6, 1.9, x, 1.05, "cream", flowers=F, bars=(2, 1)) for x in (-2.45, 2.45)]; awning("red", "white", 7.2, 0, 3.12, 1.0, .5, 12); [lantern(s*1.15, 1.75) for s in (-1, 1)]
    with side(2, 2.9): [window(1.5, 1.85, x, 1.05, "cream", flowers=F, bars=(2, 1)) for x in (-2.35, 0, 2.35)]; awning("red", "white", 7.2, 0, 3.12, .85, .5, 12)
    for q in (1, 3):
        with side(q, 3.9): [window(1.3, 1.8, x, 1.05, "cream", flowers=F, bars=(2, 1)) for x in (-1.45, 1.45)]
    steps(2.2, -3.1, 2); [pot(s*1.5, -3.75, petals=F) for s in (-1, 1)]; bush(-3.9, -3.3, .5, F); bush(3.7, -3.4, .45, m="leafD"); [bush(x, 3.4, .5, F) for x in (-3.7, 1.2, 3.5)]

@house("wa")   # 和の自習室: two roofs of grey tiles, shoji, a large noren
def _():
    box("stone", 9.6, 7.6, .28, b=.08, foot=True); box("deck", 8.9, 6.9, .3, 0, 0, .28, .06, True); walls(8.0, 5.8, [(.58, 0), (1.45, "wood"), (3.2, "plaster"), (3.6, "plaster")])
    hipped("kawara", 8.0, 5.8, 1.35, 3.35, .56, 1.05, .26, .5, trim="woodD", flare=.08); walls(4.9, 3.3, [(4.6, 0), (5.55, "plaster")], .08); hipped("kawara", 4.9, 3.3, .85, 5.35, .62, .85, .22, .42, trim="woodD", flare=.05)
    pitched("kawara", 3.5, 1.5, .85, 6.35, .35, .2, n=2); box("kawaraL", 4.6, .36, .34, 0, 0, 7.3, .1); [box("kawaraL", .34, .52, .62, s*2.3, 0, 7.2, .1) for s in (-1, 1)]
    for q in (0, 2):                                                                    # ribs of the tiles on the lower roof
        for k in range(11):
            x = -4.5 + k*.9; t = x/5.05; line("kawaraL", .09, (x, (-1 if q == 0 else 1)*3.9, 3.66), (x*.62, (-1 if q == 0 else 1)*2.05, 4.98), 5)
    for q in (1, 3):
        with side(q, 2.46, 0, 5.0): window(1.6, .4, 0, 0, "wood", "shoji", "rect", (3, 0), None)
    for q in (0, 2):
        with side(q, 1.66, 0, 4.98): window(3.4, .4, 0, 0, "wood", "shoji", "rect", (7, 0), None)
    with side(0, 2.92):
        for x in (-2.95, 2.95): window(1.75, 2.0, x, .75, "woodD", "shoji", "rect", (3, 4), None)
        ringed("woodD", "shoji", rect(3.0, 2.3), 0, .62, .16, .2); [bar("wood", .1, 2.3, x, .62, .05, -.05) for x in (-.75, 0, .75)]; bar("wood", 3.0, .7, 0, .62, .04, -.05)
        box("woodD", 3.9, .14, .14, 0, -.62, 3.02, .03)
        for k in range(3):                                                             # the curtain at the door with a white circle
            x = (k - 1)*1.18; plate("indigo", [(-.55, .06), (-.3, .0), (0, .05), (.3, 0), (.55, .06), (.55, 1.32), (-.55, 1.32)], .06, x, -.58, 1.72, .015, True); disc("white", .3, .02, x, -.64, 2.38, 12, .008)
    with side(2, 2.92): [window(1.8, 1.45, x, 1.35, "woodD", "shoji", "rect", (3, 3), None) for x in (-2.6, 0, 2.6)]
    for q in (1, 3):
        with side(q, 4.02): ringed("woodD", "shoji", [(C(k/16*2*PI)*.92, S(k/16*2*PI)*.92) for k in range(16)], 0, 2.2, .16, .2); [bar("woodD", .07, 1.75, x, 1.32, .05, -.05) for x in (-.3, .3)]; [bar("woodD", 1.75, .07, 0, z, .04, -.05) for z in (1.85, 2.5)]
    for sx in (-1, 1):
        for y in (-3.35, 3.35): box("woodD", .2, .2, 2.95, sx*4.3, y, .55, .03, True)
        turned("shoji", [(.16, 0), (.3, .12), (.33, .38), (.3, .64), (.16, .76)], sx*2.3, -3.65, 2.45, 10, b=0); turned("metal", [(.17, 0), (.17, .06)], sx*2.3, -3.65, 3.2, 8, b=0); turned("metal", [(.17, 0), (.17, .06)], sx*2.3, -3.65, 2.4, 8, b=0)
    box("stoneD", 2.6, .7, .2, 0, -3.75, 0, .05, True)
    with at(3.6, -4.0): turned("stoneD", [(.36, 0), (.36, .16), (.13, .22), (.13, .85), (.34, .95), (.34, 1.06), (.2, 1.1), (.2, 1.42), (.5, 1.46), (.12, 1.78), (.08, 1.95), (0, 1.98)], n=6, b=0)   # a stone lantern
    ball("leafD", .5, -3.5, -3.95, .75, (1.3, 1, .6)); ball("leafD", .38, -4.05, -3.9, 1.2, (1.3, 1, .6)); rod("woodD", .07, 1.1, -3.75, -3.95, 0, 5); [bush(x, 3.9, .5, m="leafD") for x in (-3.4, 3.2)]

@house("obs")   # 天文台: a night-blue dome with stars, the telescope looks out of it
def _():
    turned("stone", [(4.25, 0), (4.25, .35), (3.95, .35)], n=32, b=.08); turned("dusk", [(3.92, .35), (3.9, 1.3)], n=32, b=0); turned("cream", [(3.98, 1.26), (3.98, 1.4), (3.88, 1.4)], n=32, b=.03); turned("ivory", [(3.88, 1.4), (3.85, 2.8), (3.85, 3.35)], n=32, b=0)
    turned("cream", [(3.85, 3.2), (4.3, 3.35), (4.3, 3.62), (3.7, 3.62)], n=32, b=.06); R = 3.62; Z = 3.62
    turned("dome", [(C(t)*R, S(t)*R*.96) for t in [k/9*PI/2 for k in range(10)]], 0, 0, Z, 32, b=0); turned("gold", [(R + .05, .0), (R + .09, .2), (R - .02, .24)], 0, 0, Z, 32, b=0)
    on = lambda t, a, r=R: (S(a)*C(t)*r, -C(a)*C(t)*r, Z + S(t)*r*.96)
    # the opening goes from the foot of the dome behind over its top; the telescope looks out to the back, where the first view of the town comes from
    wide = .62; rows = [(.1 + k/9*1.75) for k in range(10)]; vs = []
    for t in rows:
        c = Vector((0, C(t)*(R + .05), Z + S(t)*(R + .05)*.96)); o = Vector((0, C(t), S(t)*.96)).normalized()
        for x, h in ((-wide - .28, 0), (-wide - .28, .2), (-wide, .2), (-wide, .02), (wide, .02), (wide, .2), (wide + .28, .2), (wide + .28, 0)): vs.append(tuple(c + o*h + Vector((x, 0, 0))))
    n = 8
    for m, js in (("ivory", (0, 1, 2, 4, 5, 6)), ("navyD", (3,))): add(m, vs, [(r*n + j + 1, r*n + j, (r + 1)*n + j, (r + 1)*n + j + 1) for r in range(9) for j in js])
    for r, f in ((0, 1), (9, -1)): add("ivory", vs, [tuple(r*n + i for i in q)[::f] for q in ((0, 1, 2, 3), (4, 5, 6, 7))])
    with at(0, 1.1, 5.7, tilt=-.86): turned("white", [(.62, 0), (.62, 1.9), (.5, 1.9), (.5, 3.5), (.62, 3.5), (.66, 4.1), (.55, 4.1), (.52, 3.9), (0, 3.9)], n=14); [turned("gold", [(r, z), (r, z + .2)], n=14, b=0) for r, z in ((.66, 1.0), (.56, 2.3), (.7, 3.75))]
    for t, a, r in ((.5, .55, .3), (.95, -.35, .36), (.35, -.75, .24), (.62, 1.45, .34), (1.05, 1.2, .2), (.3, 2.1, .26), (.72, 2.35, .22), (.55, -1.5, .32), (.9, -2.2, .28), (.3, -2.35, .24), (.25, -.05, .22), (1.15, .3, .22), (.28, 1.0, .18), (.75, -1.05, .18)):
        p = Vector(on(t, a, R + .015)); q = Vector((S(a)*C(t), -C(a)*C(t), S(t)/.96)).normalized(); AT.append(AT[-1] @ Matrix.Translation(p) @ q.to_track_quat("-Y", "Z").to_matrix().to_4x4()); star("sun", r, .05, y=.01); AT.pop()
    for k in range(8):
        a = k/8*2*PI
        if k == 0: continue
        with at(S(a)*3.84, -C(a)*3.84, 0, a): window(.95, 1.45, 0, 1.62, "cream", kind="arch", flowers=["white", "yellow"] if k % 2 else None, chest="dusk")
    with side(0, 3.8): door(1.45, 2.35, "navy", 0, .34, "cream", light="glow", hood="cream"); [lantern(s*1.35, 1.8) for s in (-1, 1)]
    with at(0, -4.05, 3.3): ball("sun", .5, 0, 0, .75, n=12, k=7)
    with at(0, -4.05, 4.05, 0, .45, .3): turned("coral", [(.66, -.04), (.95, 0), (.66, .04), (.66, -.04)], n=18, b=0)   # the ringed planet over the door
    steps(2.3, -4.0, 2); [bush(S(a)*4.45, -C(a)*4.45, .5, p) for a, p in ((.6, ["white", "yellow"]), (-.62, None), (2.6, ["white", "yellow"]), (-2.45, ["white", "yellow"]), (1.6, None))]

@house("green")   # 温室: a round glass dome between two glass wings, plants inside, a seedling on top
def _():
    box("stone", 9.0, 5.0, .25, b=.08, foot=True); walls(8.6, 4.5, [(.25, 0), (.85, "brickL")], .1); box("white", 8.75, 4.65, .14, 0, 0, .82, .05); turned("brickL", [(2.85, .25), (2.85, .85)], n=20, b=0); turned("white", [(2.8, .82), (2.95, .84), (2.95, .97), (2.7, .97)], n=20, b=.03)
    add("soil", [(-4.1, -2.05, .975), (4.1, -2.05, .975), (4.1, 2.05, .975), (-4.1, 2.05, .975)], [(0, 1, 2, 3)]); turned("soil", [(2.68, .985), (0, .985)], n=20, b=0)
    H = 1.35; pr = lambda t: (C(t)*2.2, .95 + H + S(t)*1.15)                               # the wings: straight glass below, round above
    ys = [(-2.2, .95), (-2.2, .95 + H)] + [(-pr(k/5*PI)[0], pr(k/5*PI)[1]) for k in range(1, 5)] + [(2.2, .95 + H), (2.2, .95)]
    for s in (-1, 1):
        X = [s*2.1, s*4.25]; n = len(ys); vs = [(x, y, z) for x in X for y, z in ys]; f = [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)] + [tuple(range(n, 2*n))]
        add("glass", vs, [tuple(reversed(q)) for q in f] if s > 0 else f)
        for x in (2.75, 3.5, 4.25): [line("white", .06, (s*x, *p), (s*x, *q), 4) for p, q in zip(ys, ys[1:])]
        for y, z in (ys[1], ys[3], ys[4], ys[6]): line("white", .05, (s*2.1, y, z), (s*4.25, y, z), 4)
        [line("white", .05, (s*4.25, y, .95), (s*4.25, y, 3.3), 4) for y in (-.75, .75)]; line("white", .05, (s*4.25, -2.2, 2.3), (s*4.25, 2.2, 2.3), 4)
    R = 2.75; D = [(R, .95), (R, 3.1)] + [(C(t)*R, 3.1 + S(t)*R*.86) for t in [k/6*PI/2 for k in range(1, 6)]] + [(.0, 3.1 + R*.86)]
    turned("glass", D, n=20, b=0); turned("white", [(R + .02, 3.02), (R + .12, 3.06), (R + .12, 3.2), (R, 3.24)], n=20, b=0)
    for k in range(10):
        a = k/10*2*PI + PI/10; q = [(S(a)*r*1.006, -C(a)*r*1.006, z) for r, z in D[:-1] + [(.3, D[-1][1])]]; [line("white", .055, u, v, 4) for u, v in zip(q, q[1:])]
    turned("white", [(1.52, 0), (1.52, .1)], 0, 0, 5.05, 20, 1, 1, 0); top = 3.1 + R*.86
    turned("gold", [(.55, 0), (.55, .16), (.3, .3), (.12, .34)], 0, 0, top - .06, 12); rod("leaf", .09, .95, 0, 0, top + .2)                     # the seedling
    for s in (-1, 1):
        vs = []; U = 6
        for lay in (0, 1):
            for i in range(U + 1):
                u = i/U; w = .55*S(PI*min(.985, .1 + u*.9))**.8; px = s*u*1.75; pz = top + 1.1 + .75*S(u*PI*.62) - .15*u; vs += [(px, -w, pz + .14 - .1*lay), (px, 0, pz - .1*lay), (px, w, pz + .14 - .1*lay)]
        fs = []; N = 3*(U + 1)
        for i in range(U):
            for j in range(2): q = i*3 + j; fs += [(q, q + 3, q + 4, q + 1), (N + q + 1, N + q + 4, N + q + 3, N + q)]
            fs += [(i*3, N + i*3, N + i*3 + 3, i*3 + 3), (i*3 + 2, i*3 + 5, N + i*3 + 5, N + i*3 + 2)]
        add("leafL", vs, fs if s < 0 else [tuple(reversed(q)) for q in fs])
    def palm(x, y, h, m="leaf"):
        turned("wood", [(.16, 0), (.1, h)], x, y, .9, 6, b=0)
        for k in range(7):
            a = k/7*2*PI; u = (S(a), -C(a)); q = [Vector((x + u[0]*r, y + u[1]*r, .9 + h + z)) for r, z in ((0, 0), (.5, .28), (1.0, .1), (1.35, -.35))]; w = Vector((-u[1], u[0], 0)); vs = []
            for p, ww in zip(q, (.06, .26, .22, .02)): vs += [tuple(p + w*ww), tuple(p - w*ww)]
            add(m, vs, [f for i in range(3) for f in ((i*2, i*2 + 1, i*2 + 3, i*2 + 2), (i*2 + 2, i*2 + 3, i*2 + 1, i*2))])
    palm(.1, .5, 2.5); palm(-1.3, -.6, 1.2, "leafL"); palm(1.3, -.5, 1.5, "leafL")
    for s in (-1, 1):
        for k, (x, y) in enumerate(((2.7, -1.3), (3.7, -1.3), (3.2, 1.2), (2.5, .7), (3.9, .9))): ball(("leaf", "leafD", "leafL")[k % 3], .55 + .1*(k % 2), s*x, y, 1.35, (1, 1, .95), 8, 4); ball(("pink", "yellow", "white", "coral", "pink")[k], .17, s*x - .15, y - .42, 1.72, n=5, k=3); ball(("white", "pink", "coral", "yellow", "white")[k], .15, s*x + .3, y - .2, 1.85, n=5, k=3)
        ball("bulb", .17, s*3.2, 0, 2.95, n=8, k=4)
    ball("bulb", .24, 0, -.2, 4.5, n=8, k=4)
    with side(0, 2.62):
        box("white", 2.0, .7, .2, 0, 0, 3.1, .06); [box("white", .22, .7, 3.0, s*.85, 0, .1, .05, True) for s in (-1, 1)]
        with at(0, -.12): door(1.35, 2.4, "mintD", 0, .3, "white", light="glow", two=True)
        plate("white", [(-1.15, 0), (1.15, 0), (0, .7)], .72, 0, .36, 3.28, .08)
    steps(2.0, -2.75, 1); [pot(s*1.45, -2.9, petals=["pink", "white", "yellow"]) for s in (-1, 1)]; [bush(s*3.6, -2.75, .45, ["pink", "yellow"]) for s in (-1, 1)]; [bush(x, 2.75, .5, ["white", "pink"]) for x in (-3.5, 3.4)]

@house("roof")   # 屋上テラス: a tall house with a garden on top: large parasols, hedges, lights
def _():
    box("stone", 6.5, 6.5, .35, b=.1, foot=True); walls(5.9, 5.9, [(.35, 0), (3.0, "coral"), (5.2, "cream"), (7.5, "cream")]); box("ivory", 6.15, 6.15, .24, 0, 0, 2.95, .07); corners("ivory", 5.9, 5.9, .35, 7.0, .4)
    box("ivory", 6.7, 6.7, .4, 0, 0, 7.35, .13); box("deck", 6.0, 6.0, .06, 0, 0, 7.73, .02, True)
    F = ["pink", "white", "yellow"]
    for q in range(4):
        with side(q, 2.95):
            if q: [window(1.15, 1.5, x, 1.15, kind="arch", flowers=F if q == 2 else None) for x in (-1.45, 1.45)]
            else: door(1.45, 2.3, "wood", 0, .35, light="glow"); awning("mint", "ivory", 2.4, 0, 2.95, .95, .42, 6); [window(.85, 1.3, x, 1.2, bars=(1, 1)) for x in (-2.0, 2.0)]
            [window(1.15, 1.5, x, 3.75, kind="low", flowers=F, chest="mintD", shut="mint") for x in (-1.45, 1.45)]; [window(1.05, .95, x, 6.05, kind="low", bars=(1, 0)) for x in (-1.45, 1.45)]
        with side(q, 3.02, 0, 7.75):
            for x in (-1.9, 0, 1.9) if q else (-1.9, 1.9): box("mintD", 1.75, .42, .42, x, 0, 0, .06, True); [ball(("leaf", "leafL")[(k + q) % 2], .3, x - .55 + k*.55, 0, .56, (1.05, .8, .85), 7, 4) for k in range(3)]; [ball(F[(k + q) % 3], .12, x - .5 + k*.5, -.2, .72, n=5, k=3) for k in range(3)]
    for (x, y, a, b_, r, h) in ((-1.35, .75, "coral", "white", 1.7, 2.75), (1.45, -1.05, "mintD", "white", 1.5, 2.35)):
        rod("wood", .08, h, x, y, 7.78); turned("white", [(.62, 0), (.62, .08), (0, .08)], x, y, 8.6, 12, b=0); ball("gold", .13, x, y, 7.78 + h + .1, n=6, k=4); n = 12
        for k in range(n):
            t0, t1 = k/n*2*PI, (k + 1)/n*2*PI; p = lambda t, r_, z: (x + S(t)*r_, y - C(t)*r_, 7.78 + z); m = (a, b_)[k % 2]; o = [p(t0, r, h - .62), p(t1, r, h - .62), p(t1, r*.55, h - .2), p(t0, r*.55, h - .2), p(0, 0, h + .05), p(t0, r, h - .85), p(t1, r, h - .85), p(0, 0, h - .1)]
            add(m, o, [(0, 1, 2, 3), (3, 2, 4), (5, 6, 1, 0), (6, 5, 7)])
        for s in (-1, 1): turned("coral" if a == "mintD" else "mintD", [(.24, 0), (.2, .42), (.3, .46), (0, .5)], x + s*.95, y - .15*s, 7.78, 8, b=0)
    P = [(-2.95, -2.95), (2.95, -2.95), (2.95, 2.95), (-2.95, 2.95)]
    for k, (x, y) in enumerate(P):
        rod("wood", .08, 2.3, x, y, 7.7); X, Y = P[(k + 1) % 4]; q = [(x + (X - x)*u, y + (Y - y)*u, 9.95 - .55*S(u*PI)) for u in [i/6 for i in range(7)]]; [line("metal", .03, a, b_, 3) for a, b_ in zip(q, q[1:])]; [ball("bulb", .13, *(Vector(p) - Vector((0, 0, .12))), n=6, k=4) for p in q[1:-1]]
    steps(2.3, -3.1, 2); [pot(s*1.35, -3.6, petals=F) for s in (-1, 1)]; [bush(s*3.0, 3.35, .5, F) for s in (-1, 1)]; bush(-3.35, -1.0, .45, F); bush(3.35, 1.2, .45, F)

@house("night")   # 深夜の自習室: a stepped night-blue house with bright windows on all sides and a large moon on the roof
def _():
    box("stone", 6.5, 5.6, .3, b=.1, foot=True); walls(6.0, 5.0, [(.3, 0), (1.05, "navyD"), (3.9, "dusk"), (4.6, "dusk")]); box("lav", 6.5, 5.5, .32, 0, 0, 4.5, .12); box("navy", 6.0, 5.0, .05, 0, 0, 4.8, .02, True)
    with at(0, .3): walls(4.5, 3.8, [(4.8, 0), (6.9, "lav"), (7.4, "lav")]); hipped("navy", 4.5, 3.8, .75, 7.3, .55, .42, .28, .5, trim="ivory")
    corners("lav", 6.0, 5.0, .3, 4.2, .36)
    with side(0, 2.5):
        window(2.2, 2.1, -1.55, 1.5, "ivory", "glow", "low", (2, 1), None, ["white", "yellow"], "navyD"); door(1.6, 2.5, "glow", 1.35, .3, "ivory", "low", two=True); awning("navy", "lav", 2.5, 1.35, 3.1, .95, .42, 6); lantern(-.1, 2.1); lantern(2.62, 2.1)
    with side(2, 2.5): [window(1.35, 1.9, x, 1.45, "ivory", kind="low", flowers=["white", "yellow"], chest="navyD", bars=(1, 1)) for x in (-1.9, 0, 1.9)]; [star("neon", .2, .05, x, 0, 3.95) for x in (-.95, .95)]
    for q in (1, 3):
        with side(q, 3.0): [window(1.45, 1.9, x, 1.45, "ivory", kind="low", flowers=["white", "yellow"], chest="navyD", bars=(1, 1)) for x in (-1.15, 1.15)]; star("neon", .24, .05, 0, 0, 3.95)
    with at(0, .3):
        for q in range(4):
            with side(q, 2.25 if q % 2 else 1.9): [window(.95, 1.35, x, 5.25, "ivory", kind="arch", bars=(1, 1)) for x in ((-1.35, 0, 1.35) if q % 2 == 0 else (-.95, .95))]
    # a moon that is hollow to the right, with two stars. It is turned towards the first view of the town, which sees this house from its left end
    n = 14; R = 1.75; out = [(C(t)*R, S(t)*R) for t in [PI*.28 + k/n*PI*1.44 for k in range(n + 1)]]; cx = 1.02; a = math.atan2(out[0][1], out[0][0] - cx); r = math.hypot(out[0][0] - cx, out[0][1]); inn = [(cx + C(t)*r, S(t)*r) for t in [2*PI - a - k/n*(2*PI - 2*a) for k in range(1, n)]]
    with at(0, .3, 10.15, -.95, 0, -.22): plate("neon", out + inn, .62, .25, .31, 0, .1, True); star("neon", .5, .3, 1.1, .15, .1, True, .2); star("neon", .28, .24, 1.95, .12, .95, True, -.15)
    [rod("metal", .06, 1.6, C(-.95)*x, .3 + S(-.95)*x, 7.7) for x in (-.5, .5)]; rod("metal", .035, 2.0, C(-.95)*1.3, .3 + S(-.95)*1.3, 7.75)
    box("ivory", .85, .6, 1.85, -2.65, -2.95, .0, .07, True); bar("blueglow", .62, 1.0, -2.65, .72, .02, -3.25); bar("coral", .85, .22, -2.65, 1.76, .02, -3.24)                                  # the drink machine
    with at(1.35): steps(2.3, -2.7, 2)
    [bush(x, 2.95, .5, ["white", "yellow"]) for x in (-2.6, 2.5)]; pot(2.75, -2.95, "navy", petals=["white", "yellow"]); bush(-.35, -2.95, .4, ["white", "yellow"])

@house("station")   # 夜行列車ほしぞら号: a brick hall under a round roof, clock and a large star over the entrance
def _():
    box("stone", 13.2, 6.0, .35, b=.1, foot=True); walls(12.4, 5.2, [(.35, 0), (1.15, "brickD"), (3.6, "brick"), (4.3, "brick")]); box("cream", 12.55, 5.35, .14, 0, 0, 1.1, .05); corners("cream", 12.4, 5.2, .35, 3.85, .5); box("cream", 12.9, 5.7, .28, 0, 0, 4.15, .09)
    n = 8; W = 6.45; D, H = 2.95, 2.05; q = [(-C(k/n*PI)*D, 4.4 + S(k/n*PI)*H) for k in range(n + 1)]; X = [-W + 2*W*i/6 for i in range(7)]; vs = [(x, y, z) for x in X for y, z in q]
    add("navy", vs, [(i*(n + 1) + k, (i + 1)*(n + 1) + k, (i + 1)*(n + 1) + k + 1, i*(n + 1) + k + 1) for i in range(6) for k in range(n)])
    for x in (-W, -W*.62, W*.62, W): [line("cream", .1, (x, *a), (x, *b_), 5) for a, b_ in zip(q, q[1:])]
    for k in (1, 3):
        with side(k, 6.38): o = [(-C(t)*2.9, S(t)*2.0) for t in [PI - i/10*PI for i in range(11)]]; plate("brick", [(-a, c) for a, c in o][::-1], .02, 0, 0, 4.4, .008); ringed("cream", "glow", arc(2.2, 1.3, 6, 1.1), 0, 4.65, .14); [bar("cream", .07, 1.2, x, 4.65, .05, -.05) for x in (-.4, .4)]
    F = ["yellow", "white", "coral"]
    for q_, d in ((0, 2.9), (2, 2.75)):                                                    # the middle with its round gable
        with side(q_, d):
            plate("brick", [(-2.7, 0), (2.7, 0), (2.7, 5.2)] + [(C(t)*2.7, 5.2 + S(t)*1.75) for t in [k/8*PI for k in range(1, 8)]] + [(-2.7, 5.2)], .55, 0, .3, .3, .05)
        with side(q_, d + .28):
            [line("cream", .15, (C(k/8*PI)*2.7, -.05, 5.5 + S(k/8*PI)*1.75), (C((k + 1)/8*PI)*2.7, -.05, 5.5 + S((k + 1)/8*PI)*1.75), 6) for k in range(8)]; [box("cream", .5, .36, 5.3, s*2.5, .0, .3, .06, True) for s in (-1, 1)]; clock(.82, 0, 5.85)
            if q_ == 0: ringed("cream", "glow", arc(3.4, 3.7, 8, 1.7), 0, .5, .2, .2); [bar("cream", .1, h, x, .5, .06, -.05) for x, h in ((-.85, 3.3), (0, 3.65), (.85, 3.3))]; bar("cream", 3.3, .12, 0, 2.55, .06, -.05); bar("navy", 1.6, 2.0, 0, .5, .07, -.05); [bar("glow", .55, .9, s*.38, 1.35, .02, -.13) for s in (-1, 1)]
            else: ringed("cream", "glow", arc(3.0, 3.0, 8, 1.5), 0, 1.0, .2, .2); [bar("cream", .1, h, x, 1.0, .06, -.05) for x, h in ((-.75, 2.6), (0, 2.95), (.75, 2.6))]; bar("cream", 2.9, .12, 0, 2.5, .06, -.05)
    for q_ in (0, 2):
        with side(q_, 2.6): [window(1.25, 1.9, x, 1.35, "cream", flowers=F, chest="navy") for x in (-4.9, -3.45, 3.45, 4.9)] if q_ == 0 else [window(1.25, 1.9, x, 1.35, "cream") for x in (-4.6, 4.6)]
    for q_ in (1, 3):
        with side(q_, 6.2): [window(1.2, 1.9, x, 1.35, "cream", flowers=F, chest="navy") for x in (-1.3, 1.3)]
    with at(0, 0, 7.05): box("cream", 1.3, 1.3, .5, 0, 0, -.35, .08); rod("gold", .1, .6, 0, 0, .1); star("sun", 1.25, .5, 0, .25, 1.65, True)
    steps(3.8, -3.2, 2); [pot(s*2.3, -3.8, petals=F) for s in (-1, 1)]; [bush(s*4.2, -3.1, .5, F) for s in (-1, 1)]; [bush(s*6.3, 2.6, .45, m="leafD") for s in (-1, 1)]

@house("light")   # 大灯台の展望室: striped tower, round balcony, the lamp under a red cap; a small porch with the door
def _():
    turned("stone", [(2.6, 0), (2.6, .35), (2.3, .35), (2.3, .75), (2.05, .75)], n=24, b=.07); r = lambda z: 2.02 - .062*z + .0011*z*z
    for k in range(5): z0, z1 = .75 + k*3.0, .75 + (k + 1)*3.0; turned(("white", "red")[k % 2], [(r(z0), z0), (r((z0 + z1)/2), (z0 + z1)/2), (r(z1), z1)], n=24, b=0)
    turned("cream", [(1.2, 15.3), (1.95, 15.75), (1.95, 16.0), (1.0, 16.0)], n=24, b=.05); turned("metal", [(1.86, 16.62), (1.9, 16.68), (1.86, 16.74), (1.82, 16.68), (1.86, 16.62)], n=24, b=0); [rod("metal", .045, .7, S(k/12*2*PI)*1.86, C(k/12*2*PI)*1.86, 15.95, 4) for k in range(12)]
    turned("ivory", [(1.05, 16), (1.05, 16.3)], n=12, b=0); turned("lamp", [(.95, 16.3), (.95, 18.0)], n=12, b=0); [rod("metal", .06, 1.75, S(k/8*2*PI)*.99, C(k/8*2*PI)*.99, 16.28, 4) for k in range(8)]
    turned("red", [(.9, 17.95), (1.42, 18.0), (1.42, 18.14), (1.05, 18.7), (.45, 19.15), (.14, 19.3), (.12, 19.55)], n=20, b=.04); ball("gold", .24, 0, 0, 19.7, n=8)
    for a, z in ((.0, 5.0), (2.2, 3.6), (PI*.95, 8.0), (-PI*.55, 6.4), (.75, 9.5), (-.35, 12.4), (PI*.6, 12.2), (-2.35, 11.0)):
        with at(S(a)*(r(z + .6) - .05), -C(a)*(r(z + .6) - .05), 0, a): window(.62, 1.15, 0, z, "cream", bars=(1, 1), sill="stone")
    with at(0, -1.7):
        walls(2.2, 1.7, [(.3, 0), (1.0, "red"), (2.6, "white")], .08); box("stone", 2.4, 1.9, .32, b=.06, foot=True)
        with at(turn=PI/2): pitched("red", 1.7, 2.2, .95, 2.62, .22, .16, n=1)
        with side(0, .85): plate("white", [(-1.05, 0), (1.05, 0), (0, .92)], .02, 0, 0, 2.58, .01); door(1.05, 1.95, "slate", 0, .32, "cream", light="glow")
        for q in (1, 3):
            with side(q, 1.1): window(.6, .9, 0, 1.2, "cream", kind="arch", bars=(1, 0))
    steps(1.5, -2.55, 1); bush(-1.9, -1.75, .45, ["white", "coral"]); bush(1.75, -1.85, .45, ["white", "yellow"]); [bush(S(a)*2.4, -C(a)*2.4, .45, p) for a, p in ((2.4, ["white", "coral"]), (-2.3, ["yellow", "white"]))]

# ---------------- into meshes: one per colour and house ----------------
def soft(me):   # normals weighted by the size of the faces: large faces stay flat, bevels round them off
    acc = [Vector() for _ in me.vertices]
    for p in me.polygons:
        n = p.normal*p.area
        for v in p.vertices: acc[v] += n
    for p in me.polygons: p.use_smooth = True
    me.normals_split_custom_set_from_vertices([(a.normalized() if a.length > 1e-12 else Vector((0, 0, 1))) for a in acc])
B = {}
for name, parts in HOUSES.items():
    e = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(e); B[name] = e
    for m, (vs, fs) in parts.items():
        used = sorted({i for f in fs for i in f}); k = {i: n for n, i in enumerate(used)}
        me = bpy.data.meshes.new(name + "_" + m); me.from_pydata([vs[i] for i in used], [], [tuple(k[i] for i in f) for f in fs]); me.validate(); me.update(); me.materials.append(mat(m)); soft(me)
        o = bpy.data.objects.new(name + "_" + m, me); bpy.context.collection.objects.link(o); o.parent = e
bpy.context.view_layer.update()
# soft shade, one building at a time (they all stand in the same place); what shines and the glass keep their plain colour
for e in B.values():
    kids = list(e.children); see = [o for o in kids if o.data.materials[0].name not in SHINING and o.data.materials[0].name != "glass"]
    shade(see, reach=1.8, ground=0, only=[o for o in kids if o.data.materials[0].name != "glass"])
# all matt colours of a house become one shape: red holds the shade, green the number of the colour in the list "pal" of the shape (loadGLB in index.html mixes both).
# One shape instead of fifteen: a quarter of the file was names and tables
for name, e in B.items():
    kids = [o for o in e.children if o.data.materials[0].name in COLOURS]; vs, ns, fs, cs = [], [], [], []
    for i, o in enumerate(kids):
        me = o.data; n = len(vs); N = [None]*len(me.vertices); ca = me.color_attributes.get("Shade")
        for l in me.loops: N[l.vertex_index] = tuple(me.corner_normals[l.index].vector)
        vs += [tuple(v.co) for v in me.vertices]; ns += N; fs += [tuple(n + k for k in p.vertices) for p in me.polygons]
        cs += [(ca.data[k].color[0] if ca else 1.0, i/255, 0, 1) for k in range(len(me.vertices))]
    me = bpy.data.meshes.new(name + "_matt"); me.from_pydata(vs, [], fs); me.update(); me.materials.append(MATS.get("matt") or material("matt", (1, 1, 1), .8)); MATS["matt"] = me.materials[0]; MATS["matt"].use_backface_culling = True
    for p in me.polygons: p.use_smooth = True
    me.normals_split_custom_set_from_vertices(ns); ca = me.color_attributes.new("Shade", "FLOAT_COLOR", "POINT"); ca.data.foreach_set("color", [v for c in cs for v in c]); me.color_attributes.active_color = ca
    q = bpy.data.objects.new(name + "_matt", me); bpy.context.collection.objects.link(q); q.parent = e; q["pal"] = " ".join(COLOURS[o.data.materials[0].name] for o in kids)
    for o in kids: bpy.data.objects.remove(o, do_unlink=True)
tris = {k: sum(len(p.vertices) - 2 for o in e.children for p in o.data.polygons) for k, e in B.items()}
for o in bpy.data.objects: o.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", use_selection=True, export_apply=True, export_texcoords=False, export_extras=True, **SHADED)
print("EXPORTED", OUT, tris, sum(tris.values()))
if PNG:   # two rows: the fronts, and the backs as the first view of the town sees them
    names = list(B); cam = bpy.data.cameras.new("c"); co = bpy.data.objects.new("c", cam); bpy.context.collection.objects.link(co)
    for i, k in enumerate(names):
        g = B[k]; g.location = ((i % 5 - 2)*15, (i//5)*20, 0); g.rotation_euler.z = -.35 if "--back" not in argv else PI - .35
    for e in B.values():
        for o in e.children:
            if "pal" not in o: continue
            pal = [tuple(((v/255 + .055)/1.055)**2.4 for v in bytes.fromhex(h[1:])) for h in o["pal"].split()]; ca = o.data.color_attributes["Shade"]
            for d in ca.data: c = pal[round(d.color[1]*255)]; k = d.color[0]; d.color = (c[0]*k, c[1]*k, c[2]*k, 1)
    m = MATS["matt"]; ca = nodes(m).nodes.new("ShaderNodeVertexColor"); ca.layer_name = "Shade"; nodes(m).links.new(ca.outputs[0], nodes(m).nodes["Principled BSDF"].inputs["Base Color"])
    bpy.ops.mesh.primitive_plane_add(size=300); bpy.context.object.data.materials.append(material("ground", (.09, .2, .06), 1))
    co.location = (0, -62, 40); co.rotation_euler = (math.radians(60), 0, 0); cam.lens = 32; bpy.context.scene.camera = co
    sun = bpy.data.lights.new("s", "SUN"); sun.energy = 3; so = bpy.data.objects.new("s", sun); so.rotation_euler = (math.radians(50), math.radians(-20), math.radians(-30)); bpy.context.collection.objects.link(so)
    picture(PNG, 1800, 1000, sky=(.6, .7, .85), strength=.6)
