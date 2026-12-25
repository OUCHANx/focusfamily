# Parts that school.py, light.py and station.py share: cheap windows for long rows, roofs along any line, soft stars, animals, a bicycle.
# Everything is made of the pieces of common/town.py; one line of explanation at each part. (builder B)
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "common"))
from town import *
from town import _G, _ccw

OUT = os.environ.get("OUTDIR") or os.path.join(HERE, "..", "out")


# ---------------------------------------------------------------- flat things
def strip(x, y, w, h, z, col="white", pat="plain"):
    """A bar without sides (2 triangles), its lower middle at (x, y): bars of a window that lie on the glass."""
    return make([(x - w/2, y, z), (x + w/2, y, z), (x + w/2, y + h, z), (x - w/2, y + h, z)], [(0, 0, 1)]*4, [(0, 1, 2), (0, 2, 3)], col, pat)
def flat(P, z, col, pat="plain", hold=.9):
    """An outline without thickness that looks toward +z: pictures on signs."""
    A = _ccw(P); m = make(np.column_stack([A, np.full(len(A), z)]), [(0, 0, 1)]*len(A), tessellate_polygon([[Vector((x, y, 0)) for x, y in A]]), col, pat); m["hold"][:] = hold; return m

def thin(P, z0, z1, col, pat="plain", face=None, back=False):
    """Like board(), but with sharp edges and half the triangles: small signs, bars, stars that are seen from further away."""
    A = _ccw(P); n = len(A); e = np.roll(A, -1, 0) - A; e = e/np.maximum(np.linalg.norm(e, axis=1, keepdims=True), 1e-9); q = np.stack([e[:, 1], -e[:, 0]], 1); p, nn, t, c = [], [], [], []
    for i in range(n): j = (i + 1) % n; o = len(p); p += [(*A[i], z0), (*A[j], z0), (*A[i], z1), (*A[j], z1)]; nn += [(*q[i], .25)]*4; t += [(o, o + 1, o + 3), (o, o + 3, o + 2)]; c += [col]*4
    tri = tessellate_polygon([[Vector((x, y, 0)) for x, y in A]]); o = len(p); p += [(x, y, z1) for x, y in A]; nn += [(0, 0, 1)]*n; c += [face or col]*n; t += [(o + a, o + b, o + d) for a, b, d in tri]
    if back: o = len(p); p += [(x, y, z0) for x, y in A]; nn += [(0, 0, -1)]*n; c += [face or col]*n; t += [(o + a, o + b, o + d) for a, b, d in tri]
    return make(p, nn, t, c, pat)
def cbox(w, h, d, col, pat="plain", x=0, y=0, z=0, bottom=False, back=True):
    """A plain box (10 triangles), its lower middle at (x, y, z)."""
    a, b = w/2, d/2; F = [((0, 0, 1), [(-a, 0, b), (a, 0, b), (a, h, b), (-a, h, b)]), ((1, 0, 0), [(a, 0, b), (a, 0, -b), (a, h, -b), (a, h, b)]), ((-1, 0, 0), [(-a, 0, -b), (-a, 0, b), (-a, h, b), (-a, h, -b)]), ((0, 1, 0), [(-a, h, b), (a, h, b), (a, h, -b), (-a, h, -b)])]
    if back: F.append(((0, 0, -1), [(a, 0, -b), (-a, 0, -b), (-a, h, -b), (a, h, -b)]))
    if bottom: F.append(((0, -1, 0), [(-a, 0, -b), (a, 0, -b), (a, 0, b), (-a, 0, b)]))
    p, n, t = [], [], []
    for q, P in F: o = len(p); p += P; n += [q]*4; t += [(o, o + 1, o + 2), (o, o + 2, o + 3)]
    return place(make(p, n, t, col, pat), x, y, z)


# ---------------------------------------------------------------- windows for long rows
def hoop(P, Q, z0, z1, col):
    """A frame between the outline P (outside) and Q (the hole, the same number of points): face, outer side, inner side; 6 triangles for each corner."""
    P, Q = _ccw(P), _ccw(Q); n = len(P); o = np.arange(n); j = (o + 1) % n; M = []
    def side(A, s):
        e = np.roll(A, -1, 0) - A; e = e/np.maximum(np.linalg.norm(e, axis=1, keepdims=True), 1e-9)*s; q = np.stack([e[:, 1], -e[:, 0]], 1); p = np.concatenate([np.column_stack([A, np.full(n, z0)]), np.column_stack([np.roll(A, -1, 0), np.full(n, z0)]), np.column_stack([A, np.full(n, z1)]), np.column_stack([np.roll(A, -1, 0), np.full(n, z1)])]); return make(p, np.tile(np.column_stack([q, np.full(n, .3)]), (4, 1)), [t for i in range(n) for t in ((i, n + i, 3*n + i), (i, 3*n + i, 2*n + i))], col)
    face = make(np.vstack([np.column_stack([P, np.full(n, z1)]), np.column_stack([Q, np.full(n, z1)])]), [(0, 0, 1)]*(2*n), [t for i, k in zip(o, j) for t in ((i, k, n + k), (i, n + k, n + i))], col); return [face, side(P, 1), side(Q, -1)]
def outline(kind, w, h, n=5): return {"rect": lambda: rect(w, h), "arch": lambda: arch(w, h, n=n + 1), "low": lambda: low_arch(w, h, w*.17, n=n), "round": lambda: circle(w/2, n=n*3)}[kind]()
def win(w=.9, h=1.1, kind="rect", bars=(1, 1), col="white", sill="white", lit="glass", t=.09, deep=.08, back=.03, n=5, bw=.05, glass_z=.015):
    """A window for rows: frame, glass, flat bars, a sill. 50 to 90 triangles. back: how far the frame reaches into a bent wall."""
    P = outline(kind, w, h, n); M = [*hoop(grown(P, t), P, -back, deep, col), pane(P, glass_z, lit)]; nx, ny = bars; y0 = -w/2 if kind == "round" else 0; H = w if kind == "round" else h
    def top(x): c = math.sqrt(max((w/2)**2 - x*x, 0)); return c if kind == "round" else h - w/2 + c if kind == "arch" else h - w*.17*(1 - math.sqrt(max(1 - (2*x/w)**2, 0))) if kind == "low" else h
    for i in range(nx): x = w*((i + 1)/(nx + 1) - .5); a = -top(x) if kind == "round" else 0; M.append(strip(x, a, bw, top(x) - a, glass_z + .02, col))
    for i in range(ny): y = y0 + H*(i + 1)/(ny + 1) if kind != "arch" or ny > 1 else h - w/2 - .02; k = 2*math.sqrt(max((w/2)**2 - (y if kind == "round" else max(y - (h - w/2), 0))**2, 0)) if kind in ("round", "arch") else w; M.append(strip(0, y - bw/2, k, bw, glass_z + .02, col))
    if sill and kind != "round": M.append(cbox(w + 2*t + .12, .08, .17, sill, y=-.10, z=.075, bottom=True, back=False))
    return M
def wall_lamp(col="navy", out=.24, s=1.0):
    """A lantern on the wall (about 100 triangles)."""
    return place([thin(soft(rect(.10, .24, 0, -.03), .04, 1), 0, .03, col), tube([(0, .12, .02), (0, .19, out*.55), (0, .13, out)], .017, col, n=4, segs=3, ends=False), spin([(.125, 0), (.03, .10), (0, .11)], col, "plain", 7, 0, .01, out, crease=180), spin([(0, -.21), (.066, -.18), (.085, -.09), (.07, .02)], "lamp", "lamp", 7, 0, 0, out, crease=180)], s=s)


KEEP = 98.0                                    # step of a mesh that outside() never cuts: thin bodies whose shadow must have no slits
# ---------------------------------------------------------------- roofs along any line
def roof_line(P, z0, z1, col, pat="tiles", thick=.15, trim="white", edge=.13, out=.07, ridge=None, m=1, ends=(1, 1), under="white", rim=None, rr=.07, cuts=()):
    """A roof whose cut is the line P, [(x, y), ...] from the left eave over the top to the right eave, between z0 (back) and z1 (front). trim: boards along both ends, as high as thick + edge.
    ends: (front, back) trimmed or open; rim: colour of a thin round bar on the trim; ridge: colour of a bar along the top; m: cuts along z; cuts: more of them, always where a wall stands below (else outside() can lose the part of the underside that hangs over)."""
    P = np.asarray(P, float); T = np.gradient(P, axis=0); T = nrm(T); N = np.stack([-T[:, 1], T[:, 0]], 1); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]); top = int(np.argmax(P[:, 1])); Z = np.array(sorted({*np.round(np.linspace(z1, z0, m + 1), 4), *cuts}, reverse=True)); m = len(Z) - 1; M = []; k = len(P)
    V = np.abs(L - L[top]); G = np.array([[(x, y, z) for z in Z] for x, y in P]); n3 = np.repeat(np.column_stack([N, np.zeros(k)]), m + 1, 0); uv = np.array([[(z*(1 if i <= top else -1), V[i]) for z in Z] for i in range(k)]).reshape(-1, 2); t = [q for i in range(k - 1) for j in range(m) for a in [i*(m + 1) + j] for q in ((a, a + 1, a + m + 2), (a, a + m + 2, a + m + 1))]
    M.append(make(G.reshape(-1, 3), n3, t, col, pat, uv=uv, step=3.0)); D = P - N*thick; G = np.array([[(x, y, z) for z in Z] for x, y in D]).reshape(-1, 3); M.append(make(G, -n3, t, under, step=99))
    for i, s in ((0, -1), (k - 1, 1)): a, b = P[i], D[i]; o = T[i]*s; M.append(make([(*q, z) for z in Z for q in (a, b)], [(*o, 0)]*(2*m + 2), [q for j in range(m) for q in ((2*j, 2*j + 2, 2*j + 3), (2*j, 2*j + 3, 2*j + 1))], trim, step=99))
    A, B = P + N*.035, P - N*(thick + edge)
    for s, on_ in ((1, ends[0]), (-1, ends[1])):
        if not on_: continue
        z = z1 if s > 0 else z0; f, b = z + s*out, z - s*.03; p, nn, t = [], [], []
        for q, (Q, w) in enumerate(((A, 1), (B, -1))):
            for i in range(k): p += [(*Q[i], b), (*Q[i], f)]; nn += [(*(N[i]*w), 0), (*(N[i]*w), .35*s)]
        for q in (0, 1):
            o = q*2*k; t += [r for i in range(k - 1) for r in ((o + 2*i, o + 2*i + 1, o + 2*i + 3), (o + 2*i, o + 2*i + 3, o + 2*i + 2))]
        o = len(p)
        for i in range(k): p += [(*A[i], f), (*B[i], f), (*A[i], b), (*B[i], b)]; nn += [(0, 0, s)]*2 + [(0, 0, -s)]*2
        t += [r for i in range(k - 1) for a, c, d, e in ((o + 4*i, o + 4*i + 1, o + 4*i + 4, o + 4*i + 5), (o + 4*i + 2, o + 4*i + 3, o + 4*i + 6, o + 4*i + 7)) for r in ((a, c, e), (a, e, d))]
        for i in (0, k - 1): o = len(p); w = T[i]*(1 if i else -1); p += [(*A[i], b), (*A[i], f), (*B[i], b), (*B[i], f)]; nn += [(*w, 0)]*4; t += [(o, o + 1, o + 3), (o, o + 3, o + 2)]
        M.append(make(p, nn, t, trim, step=KEEP))
        if rim and s > 0: M.append(tube([(*q, f + .012*s) for q in (P - N*(thick + edge)*.42)], .032, rim, n=3, segs=k - 1, ends=False))
    if ridge: M.append(tube([(P[top, 0], P[top, 1] + rr*.4, z) for z in (z1 + out*.7, *Z[1:-1], z0 - out*.7)], rr, ridge, n=6, segs=m))
    return M
def swing_line(w, top, eave, n=7, swing=1.36, flat_=0.0):
    """Points of a storybook gable: w half width, steep at the top, swinging out at the eaves."""
    f = slope(w, top, eave, swing); x = w*np.linspace(0, 1, n + 1); y = f(x); L = [(-a, b) for a, b in zip(x[::-1], y[::-1])]; return L[:-1] + [(a, b) for a, b in zip(x, y)]
def under_line(P, y0, x0=None, x1=None, d=.0):
    """The wall below a roof line: an outline from y0 up to the line moved inward by d; x0, x1: where the wall ends."""
    P = np.asarray(P, float); x0 = P[0, 0] if x0 is None else x0; x1 = P[-1, 0] if x1 is None else x1; f = lambda x: float(np.interp(x, P[:, 0], P[:, 1])); return [(x0, y0), (x1, y0), (x1, f(x1) - d)] + [(x, y - d) for x, y in P[::-1] if x0 + .02 < x < x1 - .02] + [(x0, f(x0) - d)]


# ---------------------------------------------------------------- stars, bells, clock
def puffy(r=1.0, t=.36, k=.54, col="gold", pat="glow", soft_=.16, cuts=1, n=5, a0=90, rows=((1, 0), (.90, .55), (.52, .92))):
    """A soft, thick star around (0, 0, 0), the same in front and behind; t: how far its middle stands out."""
    A = np.array(soft(star(r, k, n=n, a0=a0), r*soft_, cuts)); e = np.roll(A, -1, 0) - np.roll(A, 1, 0); e = nrm(np.column_stack([e[:, 1], -e[:, 0]])); m = len(A); p, nn, tr = [], [], []
    for s in (1, -1):
        o = len(p)
        for q, z in rows: w = 1 - z; p += [(x*q, y*q, s*z*t) for x, y in A]; nn += [(a*(.25 + w), b*(.25 + w), s*(.05 + z*1.1)) for a, b in e]
        p.append((0, 0, s*t)); nn.append((0, 0, s))
        for i in range(m):
            j = (i + 1) % m
            for q in range(len(rows) - 1): a, b, c, d = o + q*m + i, o + q*m + j, o + (q + 1)*m + i, o + (q + 1)*m + j; tr += [(a, b, d), (a, d, c)]
            tr.append((o + (len(rows) - 1)*m + i, o + (len(rows) - 1)*m + j, o + len(rows)*m))
    return make(p, nn, tr, col, pat)
def star_on(r, col="gold", pat="glow", t=.05, k=.5, soft_=.14):
    """A small thick star that lies on a surface (z = 0) and looks toward +z: about 40 triangles."""
    A = _ccw(soft(star(r, k), r*soft_, 1)); m = len(A); e = np.roll(A, -1, 0) - np.roll(A, 1, 0); e = nrm(np.column_stack([e[:, 1], -e[:, 0]])); p = [(x, y, -.02) for x, y in A] + [(x*.86, y*.86, t) for x, y in A] + [(0, 0, t*1.3)]; nn = [(a, b, .3) for a, b in e] + [(a*.3, b*.3, 1) for a, b in e] + [(0, 0, 1)]
    return make(p, nn, [r_ for i in range(m) for j in [(i + 1) % m] for r_ in ((i, j, m + j), (i, m + j, m + i), (m + i, m + j, 2*m))], col, pat)
def bell(r=.5, col="gold", n=14, pat="shine", clap="woodD"):
    """A bell, its top at the origin."""
    return [spin([(r*.80, -r*1.50), (r*1.0, -r*1.52), (r*1.02, -r*1.40), (r*.78, -r*1.08), (r*.64, -r*.62), (r*.52, -r*.26), (r*.26, -r*.05), (0, 0)], col, pat, n, crease=75), ball(r*.20, clap, y=-r*1.52, n=7, k=4)] + ([tube([(-r*.14, -.02, 0), (0, r*.22, 0), (r*.14, -.02, 0)], r*.055, col, n=4, segs=4, ends=False)])


# ---------------------------------------------------------------- green things that cost less
def puff(balls, col="leaf1", seed=1, sub=1, whole=None, ground=None): return fluffy(balls, col, seed, sub, whole, ground=ground)
def shrub(r=.45, col="mint", flowers=None, seed=0, n=6, long=1.0):
    """A small bush of three balls (about 170 triangles) with a few flowers; long > 1: a low hedge along x."""
    R = np.random.RandomState(seed + 11); k = 3 if long < 1.3 else max(3, int(round(long*2.1))); B = [((r*long*.60*(2*i/(k - 1) - 1), r*(.40 + (.16 if i % 2 else 0) + R.uniform(-.03, .03)), r*R.uniform(-.10, .10)), r*np.array([.60 if long < 1.3 else .58, .58 + R.uniform(-.05, .05), .60])) for i in range(k)]
    m = fluffy(B, col, seed + 1, 1, ((0, r*.2, 0), (r*long, r, r)), ground=-.04); M = [m]
    if flowers:
        pick = []
        for i in R.permutation(len(m["p"])):
            if m["n"][i, 1] > .0 and m["p"][i, 1] > r*.35 and all(np.linalg.norm(m["p"][i] - m["p"][j]) > r*.40 for j in pick): pick.append(i)
            if len(pick) == int(n*max(1, long*.8)): break
        for q, i in enumerate(pick): v = m["n"][i]; M.append(place(small_bloom(flowers[q % len(flowers)]), *(m["p"][i] + v*.01), turn=math.degrees(math.atan2(v[0], v[2])), tilt=-math.degrees(math.asin(np.clip(v[1], -1, 1))), s=.07))
    return M
def flowerbox(w, colours=("pink", "white", "gold"), y=0, z=.15, box_="wood", green="mint", step=.17):
    """A window box with flowers for rows of windows (about 100 to 130 triangles)."""
    R = np.random.RandomState(int(w*90) + len(colours)); k = max(2, round(w/.55)); M = [cbox(w, .18, .22, box_, "boards", y=y, z=z, bottom=True, back=False)]; V, T = ico(1); up = V[:, 1] > -.55
    for i in range(k): B = ((w*((i + .5)/k - .5), y + .20, z), (w/k*.62, .13 + .02*(i % 2), .14)); P = V*np.array(B[1])*(1 + .05*np.sin(V[:, [0]]*7 + i*2)) + np.array(B[0]); t = T[up[T].all(1)]; M.append(make(P, V, t, green, "fluff", R.rand(), uv=np.zeros((len(V), 2)), step=99, hold=.2))
    n = max(3, round(w/step))
    for i in range(n): M.append(place(small_bloom(colours[i % len(colours)]), w*((i + .5)/n - .5)*.92, y + .30 + .05*(i % 2), z + .09, turn=R.uniform(-30, 30), tilt=-30, lean=R.uniform(0, 72), s=.066))
    return M
def vase(col="terra", kind="ball", s=1.0, green="mint", flowers=("white", "pink"), seed=1):
    """A pot with a round bush, flowers or a small ball tree (150 to 260 triangles)."""
    M = [spin([(.14, 0), (.19, .25), (.23, .26), (.23, .35), (.17, .35)], col, n=9, crease=60), disc(.18, .32, "soil", n=8)]
    if kind == "tree": M += [rod((0, .3, 0), (0, .95, 0), .032, "wood", 5), fluffy([((0, .62, 0), .25), ((0, .98, 0), .19), ((0, 1.24, 0), .12)], green, seed, 1, bump=.03)]
    else: M += place(shrub(.27, green, flowers if kind == "flowers" else None, seed, 5), 0, .28, 0)
    return place(M, s=s)
def rock(r=.4, col="stone", seed=1, s=(1, .7, 1)):
    """A soft boulder, its middle on the ground: 80 triangles."""
    R = np.random.RandomState(seed + 40); V, T = ico(1); f = 1 + .13*np.sin(V[:, 0]*3.1 + R.uniform(0, 6)) + .11*np.sin(V[:, 1]*3.7 + R.uniform(0, 6)) + .13*np.sin(V[:, 2]*3.3 + R.uniform(0, 6)); P = V*f[:, None]*r*np.array(s); t = T[(P[T][:, :, 1] > -r*.25).any(1)]; g = nrm(np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])); N = np.zeros_like(P)
    for k in range(3): np.add.at(N, T[:, k], g)
    q = P[t].reshape(-1, 3); fn = np.repeat(nrm(np.cross(P[t[:, 1]] - P[t[:, 0]], P[t[:, 2]] - P[t[:, 0]])), 3, 0); nn = nrm(nrm(N)[t].reshape(-1, 3)*.55 + fn*.45); return make(q, nn, np.arange(len(q)).reshape(-1, 3), col, step=99)


# ---------------------------------------------------------------- tools for finished meshes
def warp(M, f, e=1e-3):
    """Bends finished meshes: f takes points (n, 3) and gives the new ones; the normals follow."""
    out = []
    for m in flatten(M):
        q = dict(m); p, n = m["p"], m["n"]; a = np.where(np.abs(n[:, 1:2]) < .9, [[0, 1., 0]], [[1., 0, 0]]); t = nrm(np.cross(a, n)); b = np.cross(n, t); q["p"] = f(p); q["n"] = nrm(np.cross(f(p + t*e) - q["p"], f(p + b*e) - q["p"])); out.append(q)
    return out if not isinstance(M, dict) else out[0]
def take(m, ok):
    """Only the triangles ok, without the corners that nobody uses any more."""
    t = m["t"][ok]; use = np.unique(t); k = np.full(len(m["p"]), -1); k[use] = np.arange(len(use)); r = {q: m[q][use] for q in ("p", "n", "c", "uv", "open", "step", "hold")}; r["t"] = k[t]; return r
def clip(M, hidden):
    """Leaves out the triangles whose three corners all lie where hidden(points) is true (the half of a bush that stands in a wall)."""
    out = []
    for m in flatten(M):
        ok = ~hidden(m["p"])[m["t"]].all(1)
        if ok.any(): out.append(take(m, ok))
    return out
_DIR = np.array([(math.sqrt(1 - y*y)*sin(i*_G), y, math.sqrt(1 - y*y)*cos(i*_G)) for i in range(220) for y in [1 - 1.7*(i + .5)/220]])
def outside(M, eye=.8, skin=.004):
    """The last cleaning: leaves out every triangle that nobody outside can see (what stands in a wall, below a pot, inside the roof). A triangle stays when a straight line leads from one of its places to the sky or down to the eyes of somebody who walks by."""
    m = dense(join(M)); P, T = m["p"], m["t"]; tree = BVHTree.FromPolygons(P.tolist(), T.tolist(), all_triangles=True); A, B, C = P[T[:, 0]], P[T[:, 1]], P[T[:, 2]]; g = np.cross(B - A, C - A); S = np.linalg.norm(g, axis=1)/2; g = nrm(g); ok = np.zeros(len(T), bool); cast = tree.ray_cast
    for i in range(len(T)):
        if m["step"][T[i]].min() == KEEP and m["step"][T[i]].max() == KEEP: ok[i] = True; continue
        D = _DIR[(_DIR @ g[i]) > .04]; k = int(np.clip(S[i]/.02, 0, 32)); W = [(1/3, 1/3, 1/3), (.86, .07, .07), (.07, .86, .07), (.07, .07, .86)] + [(1 - math.sqrt(a), math.sqrt(a)*(1 - b), math.sqrt(a)*b) for a, b in (((j + .5)/max(k, 1), (j*.618034) % 1) for j in range(k))]
        for a, b, c in W:
            o = A[i]*a + B[i]*b + C[i]*c + g[i]*skin
            for d in D:
                far = 60. if d[1] >= 0 else (o[1] - eye)/-d[1]
                if far > .3 and cast(o.tolist(), d.tolist(), far)[0] is None: ok[i] = True; break
            if ok[i]: break
    return take(m, ok)
def size(M):
    """prints the box that holds all points"""
    m = join(M); a, b = m["p"].min(0), m["p"].max(0); print("   x %.2f %.2f   y %.2f %.2f   z back %.2f front %.2f" % (a[0], b[0], a[1], b[1], a[2], b[2])); return b
def face_net(line, x0, x1, y0, z, col, pat="plaster", d=.10, edge=.38, step=1.1, side=1, rows=None):
    """A wall below a roof line, flat at z, looking toward +z (side 1) or -z (side -1): a net whose last row is narrow, so that the shade of the eaves stays at the eaves."""
    line = np.asarray(line, float); f = lambda x: np.interp(x, line[:, 0], line[:, 1]) - d; k = max(2, round((x1 - x0)/step)); X = np.array(sorted(set(np.round(np.concatenate([np.linspace(x0, x1, k + 1), [x for x, y in line if x0 + .12 < x < x1 - .12 and (y > line[:, 1].max() - 1e-6)]]), 4)))); H = f(X); lo = H.min() - edge; m = rows or max(1, round((lo - y0)/step)); G = []
    for j in range(m + 1): G.append([(x, y0 + (min(h - edge, lo + (h - lo)*.55) - y0)*j/m, z) for x, h in zip(X, H)])
    G.append([(x, h - edge*.9, z) for x, h in zip(X, H)]); G.append([(x, h, z) for x, h in zip(X, H)]); G = np.array(G); r = sheet(G, col, pat, uv=G[:, :, :2].reshape(-1, 2)*(side, 1), out=(0, 0, side)); r["step"][:] = 77; return r
def side_net(z0, z1, y0, y1, x, col, pat="plaster", side=1, edge=.30, step=1.1):
    """A straight wall at x that looks to the right (side 1) or left (-1)."""
    k, m = max(1, round(abs(z1 - z0)/step)), max(1, round((y1 - edge - y0)/step)); Y = list(np.linspace(y0, y1 - edge, m + 1)) + [y1]; G = np.array([[(x, y, z) for z in np.linspace(z0, z1, k + 1)] for y in Y]); r = sheet(G, col, pat, uv=np.stack([-G[:, :, 2]*side, G[:, :, 1]], 2).reshape(-1, 2), out=(side, 0, 0)); r["step"][:] = 77; return r


# ---------------------------------------------------------------- shade
WALL = 77.0
def wall(M):
    """Marks big walls: their shade is measured .17 m in front of them, so that a window or a door that hangs on them does not throw a cloud over the whole face."""
    for m in flatten(M): m["step"][:] = WALL
    return M
def shade(M, reach=.9, rays=24, ground=True, dark=1.0, start=.012, lift=.17):
    """The same measure as shaded() in common/town.py, with walls (see wall()) measured from a little further out. -> one mesh"""
    m = dense(join(M)); P, N, T = m["p"], m["n"], m["t"]; tree = BVHTree.FromPolygons(P.tolist(), T.tolist(), all_triangles=True); k = np.arange(rays) + .5; z = np.sqrt(1 - .94*k/rays); r = np.sqrt(1 - z*z); D = np.stack([r*np.cos(k*_G), r*np.sin(k*_G), z], 1); a = np.where(np.abs(N[:, 1:2]) < .9, [[0, 1., 0]], [[1., 0, 0]]); X = nrm(np.cross(a, N)); Y = np.cross(N, X); out = np.ones(len(P)); cast = tree.ray_cast
    key = {}; ids = np.round(np.hstack([P*200, N*8, m["step"][:, None]])).astype(int)
    for i in range(len(P)):
        if m["open"][i]: continue
        q = tuple(ids[i])
        if q in key: out[i] = key[q]; continue
        o = P[i] + N[i]*(lift if m["step"][i] == WALL else start); W = D[:, :1]*X[i] + D[:, 1:2]*Y[i] + D[:, 2:]*N[i]; s = 0.0
        for d in W:
            h = cast(o.tolist(), d.tolist(), reach)[3]; g = -o[1]/d[1] if ground and d[1] < -1e-4 else 9e9; h = g if h is None or g < h else h
            if h < reach: s += 1 - h/reach
        out[i] = key[q] = 1 - s/rays*dark
    keep = m["open"]; m["c"][:, 0] = np.where(keep, m["c"][:, 0], np.clip(np.maximum(out*1.06, m["hold"]), .04, 1)); return m


# ---------------------------------------------------------------- towers with four soft corners
def loft(levels, col, pat="plaster", r=.25, k=2, sub=2, down=False, crease=40):
    """A body with round corners through levels [(half width, half depth, height), ...] from below to above: towers that swing, skirts, small roofs. down: the pattern runs down from the top (tiles)."""
    P = []
    for a, b, y in levels:
        q = round_plan(2*a, 2*b, min(r, a*.8, b*.8), k); n = len(q); L = []
        for i in range(n):
            L.append(q[i]); w = np.hypot(q[(i + 1) % n][0] - q[i][0], q[(i + 1) % n][1] - q[i][1])
            if i % (k + 1) == k: L += [tuple(np.array(q[i])*(1 - j/sub) + np.array(q[(i + 1) % n])*j/sub) for j in range(1, sub)]
        P.append(np.array(L))
    P = np.array(P); Y = np.array([l[2] for l in levels], float); n = P.shape[1]; Q = np.concatenate([P, P[:, :1]], 1); C = P.mean(1, keepdims=True); W = np.array([max(l[0], l[1]) for l in levels]); s = np.concatenate([[0], np.cumsum(np.hypot(np.diff(W), np.diff(Y)))]); v = s[-1] - s if down else Y; ref = P[int(np.argmax(W))]; per = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(np.vstack([ref, ref[:1]]), axis=0), axis=1))])
    e = np.roll(ref, -1, 0) - ref; e = e/np.linalg.norm(e, axis=1, keepdims=True); m = np.stack([-e[:, 1], e[:, 0]], 1); m = m*np.sign((m*(ref + np.roll(ref, -1, 0))).sum(1))[:, None]; va = nrm(m + np.roll(m, 1, 0)); va = np.vstack([va, va[:1]]); out = []
    d = np.degrees(np.arctan2(np.diff(Y), -np.diff(W))); i = 0
    for j in range(1, len(levels)):
        if j < len(levels) - 1 and abs((d[j] - d[j - 1] + 180) % 360 - 180) <= crease: continue
        I = range(i, j + 1); dy = np.gradient(Y[i:j + 1]) if j - i > 1 else np.repeat(Y[j] - Y[i], 2); dw = np.gradient(W[i:j + 1]) if j - i > 1 else np.repeat(W[j] - W[i], 2); G, N, U = [], [], []
        for t, c in enumerate(I):
            for x in range(n + 1): G.append((Q[c, x, 0], Y[c], Q[c, x, 1])); l = math.hypot(dy[t], dw[t]) or 1; N.append((va[x, 0]*dy[t]/l, -dw[t]/l, va[x, 1]*dy[t]/l)); U.append((per[x], v[c]))
        t = [q for a in range(j - i) for b in range(n) for o in [a*(n + 1) + b] for q in ((o, o + 1, o + n + 2), (o, o + n + 2, o + n + 1))]; out.append(make(G, N, t, col, pat, uv=U, step=WALL if pat in ("plaster", "brick", "planks") else 99)); i = j
    return out
def lid(a, b, y, col, pat="plain", r=.25, k=2, up=True):
    q = round_plan(2*a, 2*b, min(r, a*.8, b*.8), k); n = len(q); return make([(0, y, 0)] + [(x, y, z) for x, z in q], [(0, 1 if up else -1, 0)]*(n + 1), [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)], col, pat)


# ---------------------------------------------------------------- life
def cat(col="cream", ear="pinkL", patch=None):
    """A cat that sleeps rolled up, its belly on the ground, head to the right (+x), about .62 long: 230 triangles."""
    M = [place(ball(1, col, n=9, k=4, low=-20), 0, .13, 0, s=(.27, .19, .20)), place(ball(1, col, n=8, k=4), .22, .15, .07, s=(.135, .115, .12))]
    for s in (-1, 1): M.append(make([(.22 + s*.095, .20, .05), (.22 + s*.02, .245, .05), (.22 + s*.085, .33, .03), (.22 + s*.06, .20, -.01)], [(0, .3, 1), (0, .5, 1), (0, .8, .3), (0, .3, -1)], [(0, 1, 2), (1, 3, 2), (3, 0, 2)], col))
    M += [tube([(-.24, .08, .04), (-.20, .06, .18), (-.02, .055, .235), (.14, .06, .215)], [.05, .055, .05, .03], patch or col, n=5, segs=6)]
    for s in (-1, 1): M.append(place(strip(0, 0, .055, .014, 0, "ink"), .235 + s*.05, .150, .188 - .004, turn=s*12, tilt=-8))
    M.append(place(flat([(-.016, .012), (.016, .012), (0, -.008)], 0, "rose"), .235, .135, .195))
    if patch: M.append(place(ball(1, patch, n=8, k=3, low=20), -.06, .135, -.01, s=(.20, .195, .16)))
    return M
def bicycle(col="teal", basket="woodL"):
    """A town bicycle along x, its front to the right, the wheels on the ground: 430 triangles."""
    R = .33; M = []
    for x in (-.50, .50): M += [tube([(x + R*cos(a), R + .03 + R*sin(a), 0) for a in np.linspace(0, 2*pi, 13)], .042, "navy", n=3, segs=12, close=True)] + [place(strip(0, -R, .02, 2*R, 0, "stone"), x, R + .03, 0, lean=a, turn=0) for a in (0, 60, 120)] + [place(strip(0, -R, .02, 2*R, 0, "stone"), x, R + .03, 0, turn=180, lean=a) for a in (30, 120)]
    q = lambda a, b, r=.026, c=col: rod((*a, 0), (*b, 0), r, c, 5); w = R + .03
    M += [q((.50, w), (.36, .84), .028), q((.36, .84), (.33, .98), .024, "stone"), tube([(.385, .74, 0), (.12, .44, 0), (-.08, .34, 0)], .032, col, n=5, segs=5), q((-.08, .34), (-.20, .74)), q((-.20, .74), (-.50, w), .02), q((-.08, .34), (-.50, w), .02), q((-.20, .74), (-.22, .86), .02, "stone")]
    M += [place(ball(1, "wood", n=8, k=3, low=-10), -.24, .87, 0, s=(.15, .055, .09)), tube([(.24, 1.00, .24), (.33, 1.02, .16), (.34, .98, 0), (.33, 1.02, -.16), (.24, 1.00, -.24)], .022, "stone", n=5, segs=6)] + [rod((.24, 1.0, s*.17), (.18, 1.0, s*.26), .032, "wood", 5) for s in (-1, 1)]
    M += [loftbox(.52, .66, .30, .22, .20, basket), rod((-.08, .34, 0), (-.02, .05, .16), .018, "stone", 4), place(spin([(.09, 0), (.09, .02)], "stone", n=8), -.08, .34, .03, tilt=90), place(disc(.09, 0, "stone", n=8), -.08, .34, .05, tilt=90)]
    return M
def loftbox(x, y, w, d, h, col, pat="check", flare=1.25):
    """A small open basket."""
    a, b = w/2, d/2; f = flare; p = []; n = []; t = []
    for q in ((0, 1), (1, 0), (0, -1), (-1, 0)):
        u = (q[1], -q[0]); o = len(p); hw, hd = (a, b) if q[0] == 0 else (b, a)
        for s, e in ((-1, 0), (1, 0), (1, 1), (-1, 1)): k = f if e else 1; p.append(((u[0]*s*hw + q[0]*hd)*k + x, y + h*e, (u[1]*s*hw + q[1]*hd)*k))
        n += [(q[0], .1, q[1])]*4; t += [(o, o + 1, o + 2), (o, o + 2, o + 3)]
        o = len(p); p += p[o - 4:o]; n += [(-q[0], .3, -q[1])]*4; t += [(o, o + 1, o + 2), (o, o + 2, o + 3)]
    o = len(p); p += [(x + s*a, y + .01, r*b) for s, r in ((-1, 1), (1, 1), (1, -1), (-1, -1))]; n += [(0, 1, 0)]*4; t += [(o, o + 1, o + 2), (o, o + 2, o + 3)]; o = len(p); p += [(x + s*a, y, r*b) for s, r in ((-1, 1), (1, 1), (1, -1), (-1, -1))]; n += [(0, -1, 0)]*4; t += [(o, o + 1, o + 2), (o, o + 2, o + 3)]
    m = make(p, n, t, col, "boards", step=99); return m
def flags(a, b, n=9, sag=.4, colours=("coral", "yellow", "teal", "pink", "white"), s=.26, star_=None):
    """A line with little pointed flags from a to b, seen from both sides; every third one carries a star."""
    a, b = np.array(a, float), np.array(b, float); at = lambda t: a + (b - a)*t - np.array((0, sag*4*t*(1 - t), 0)); M = [tube([at(t) for t in np.linspace(0, 1, 5)], .014, "white", n=3, segs=10, ends=False)]; d = nrm((b - a)*(1, 0, 1)); up = np.array((0, 1, 0)); nn = np.cross(d, up); tu = math.degrees(math.atan2(nn[0], nn[2]))
    for i in range(n):
        p = at((i + .5)/n); q = [p - d*s*.5, p + d*s*.5, p + d*s*.5 - up*s*.75, p - up*s*1.25, p - d*s*.5 - up*s*.75]; c = colours[i % len(colours)]
        for k in (1, -1):
            M.append(make(q, [nn*k]*5, [(0, 1, 2), (0, 2, 3), (0, 3, 4)], c, open_=False))
            if star_ and i % 2 == 0: M.append(place(flat(star(s*.27), .012, star_), *(p - up*s*.52), turn=tu + (0 if k > 0 else 180)))
    return M
def dormer(w=1.0, h=1.15, deep=1.5, col="mint", wall_="cream", bars=(1, 1), trim="white", lit="glass", over=.13):
    """A little round-headed window in the roof; its front looks to +z, origin = lower middle of the front."""
    a = w/2 + over; L = [(-a - .04, h*.30), (-a*.97, h*.60), (-a*.68, h*.95), (0, h*1.12), (a*.68, h*.95), (a*.97, h*.60), (a + .04, h*.30)]; q = w - .30
    return roof_line(L, -deep, .12, col, thick=.08, edge=.05, out=.05, trim=trim, ends=(1, 0)) + [thin(under_line(L, -.35, -w/2, w/2, .06), -deep*.6, 0, wall_), *win(q, h*.72, "arch", bars, trim, sill=None, lit=lit, t=.07, deep=.06, n=5)]
def coarse(M):
    """Long simple things whose shade needs few corners."""
    for m in flatten(M): m["step"][:] = np.where(m["step"] < 9, 4.6, m["step"])
    return flatten(M)
def small_door(w=1.0, h=2.0, col="teal", trim="white"):
    """A door for places that are seen from further away: frame, boards, round window, knob (about 110 triangles)."""
    P = arch(w, h, n=6); W = circle(w*.17, 0, h*.66, 10); F = [(x, y if y > .01 else -.02) for x, y in P]
    return [*hoop(grown(F, .11), F, -.03, .10, trim), flat(P, .04, col, "planks", .95), *hoop(grown(W, .04), W, .04, .07, trim)[:2], place(pane(W, .055), 0, 0, 0), place(spin([(.036, 0), (.04, .05), (0, .08)], "gold", "shine", 5), w*.34, h*.44, .04, tilt=90)]
