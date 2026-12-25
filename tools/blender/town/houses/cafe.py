# カフェ・よあけ: a storybook house with a swinging coral roof. Its brick bread oven is a tower that carries a giant cup; the steam of the cup draws a heart.
# The first part of this file holds shapes that the houses bloom, green and roof use too (from cafe import *).
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "common")); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from town import *
import town as _t
def place(M, *a, **k): return flatten(_t.place(M, *a, **k))   # always a list, so that parts can be added with +
OUT = os.path.join(HERE, "..", "out")

# ---------------------------------------------------------------- tools
def warp(M, f, e=1e-3):
    """Bends finished meshes: f takes points (n, 3) and gives the new ones; the normals follow."""
    out = []
    for m in flatten(M):
        q = dict(m); p, n = m["p"], m["n"]; a = np.where(np.abs(n[:, 1:2]) < .9, [[0, 1., 0]], [[1., 0, 0]]); t = nrm(np.cross(a, n)); b = np.cross(n, t); q["p"] = f(p); q["n"] = nrm(np.cross(f(p + t*e) - q["p"], f(p + b*e) - q["p"])); out.append(q)
    return out if not isinstance(M, dict) else out[0]
def keep_only(m, ok):
    """The mesh with only the triangles ok, without the corners nobody uses."""
    t = m["t"][ok]; use = np.unique(t); k = np.full(len(m["p"]), -1); k[use] = np.arange(len(use)); r = {q: m[q][use] for q in ("p", "n", "c", "uv", "open", "step", "hold")}; r["t"] = k[t]; return r
def cut(M, hidden):
    """Leaves out the triangles whose three corners all lie where hidden(points) is true: the half of a bush that stands in a wall."""
    out = []
    for m in flatten(M):
        ok = ~hidden(m["p"])[m["t"]].all(1)
        if ok.any(): out.append(keep_only(m, ok))
    return out
_D = [(math.sqrt(1 - y*y)*sin(i*2.39996), y, math.sqrt(1 - y*y)*cos(i*2.39996)) for i in range(260) for y in [1 - 1.75*(i + .5)/260]]
def seen(M, skin=.004, eye=.9):
    """Leaves out every triangle that nobody can see from outside: what stands in a wall, under a pot, inside a roof. A place counts as seen when a straight line leads from it into the open."""
    m = dense(join(M)); P, T = m["p"], m["t"]; tree = BVHTree.FromPolygons(P.tolist(), T.tolist(), all_triangles=True); A, B, C = P[T[:, 0]], P[T[:, 1]], P[T[:, 2]]; G = np.cross(B - A, C - A); S = np.linalg.norm(G, axis=1)/2; G = nrm(G); D = np.array(_D); cast = tree.ray_cast; ok = np.zeros(len(T), bool); last = 0
    for i in range(len(T)):
        g = G[i]; use = D[(D @ g) > .03]; k = int(np.clip(S[i]/.02, 4, 36)); W = [(1/3, 1/3, 1/3), (.84, .08, .08), (.08, .84, .08), (.08, .08, .84)]
        if k > 4: r1 = np.sqrt((np.arange(k) + .5)/k); r2 = (np.arange(k)*.618034) % 1; W += [(1 - a, a*(1 - b), a*b) for a, b in zip(r1, r2)]
        for a, b, c in W:
            o = A[i]*a + B[i]*b + C[i]*c + g*skin; ol = o.tolist()
            for d in use:
                if d[1] < 0: far = (o[1] - eye)/-d[1]; far = far if far > .3 else 0
                else: far = 60.
                if far and cast(ol, d.tolist(), far)[0] is None: ok[i] = True; break
            if ok[i]: break
    return keep_only(m, ok)
def facets(levels, col, pat="plain", n=4, a0=45, sx=1.0, sz=1.0):
    """A tower with n flat sides: [(half width, height), ...] from below to above. Edges stay sharp."""
    M = []; q = 1/cos(pi/n)
    for i in range(n):
        a, b = rad(a0 + 360*i/n), rad(a0 + 360*(i + 1)/n); m = (a + b)/2; G = [[(r*q*sin(t)*sx, y, r*q*cos(t)*sz) for t in (a, b)] for r, y in levels]; s = [r*q*sin(pi/n) for r, _ in levels]
        for j in range(len(levels) - 1): d = levels[j][0] - levels[j + 1][0]; h = levels[j + 1][1] - levels[j][1]; k = (sin(m)*abs(h)/sx, d, cos(m)*abs(h)/sz); M.append(make(G[j] + G[j + 1], [k]*4, [(0, 1, 3), (0, 3, 2)], col, pat, uv=[(-s[j], levels[j][1]), (s[j], levels[j][1]), (-s[j + 1], levels[j + 1][1]), (s[j + 1], levels[j + 1][1])]))
    return M
def body(P, y0, hi, col, pat="plaster", edge=.42, foot=.0, step=1.3):
    """A wall along a ground plan whose upper edge follows a roof (hi(x, z)); a narrow row under the roof keeps the shade of the eaves at the eaves."""
    A = np.asarray(P, float); A = A if np.sum(A[:, 0]*np.roll(A[:, 1], -1) - np.roll(A[:, 0], -1)*A[:, 1]) < 0 else A[::-1]; e = np.roll(A, -1, 0) - A; L = np.linalg.norm(e, axis=1); n = np.stack([-e[:, 1], e[:, 0]], 1)/L[:, None]; q = np.roll(n, 1, 0); sm = (n*q).sum(1) > cos(rad(50)); av = nrm(n + q); p, nn, t, uv = [], [], [], []; s0 = 0.0
    for i in range(len(A)):
        j = (i + 1) % len(A); k = max(1, math.ceil(L[i]/step - .3)); k += (k % 2) if k > 1 else 0; na, nb = (av[i] if sm[i] else n[i]), (av[j] if sm[j] else n[i]); o = len(p); rows = 0
        for a in range(k + 1):
            f = a/k; x, z = A[i] + e[i]*f; c = na*(1 - f) + nb*f if k == 1 else (na if a == 0 else nb if a == k else n[i]); h = float(hi(x, z)); Y = [y0] + ([y0 + foot] if foot else []) + [(y0 + foot + h - edge)/2, h - edge, h]; rows = len(Y)
            for y in Y: p.append((x, y, z)); nn.append((c[0], 0, c[1])); uv.append((s0 + L[i]*f, y))
        t += [r for a in range(k) for b in range(rows - 1) for u in [o + a*rows + b] for r in ((u, u + rows, u + rows + 1), (u, u + rows + 1, u + 1))]; s0 += L[i]
    return make(p, nn, t, col, pat, uv=uv, step=99)

# ---------------------------------------------------------------- the storybook roof
def storybook(w, d, y, h, col, over=.5, front=.35, swing=1.42, sag=.22, prow=.25, kick=.16, lift=.14, thick=.16, trim="white", band=.30, nu=8, nv=6, pat="tiles", ridge=None, under=None):
    """Roof with a gable to the front like gable(), but alive: the ridge hangs through (sag), the gables lean out at the top (prow), the eaves lift at the corners (kick). -> (height(x, z), meshes)"""
    W, D = w/2 + over, d/2 + front; vw = (d/2)/(D + prow*.6); top = lambda v: y + h + sag*(v*v - vw*vw); low = lambda v: y - lift + kick*np.abs(v)**2.5
    def at(q, a, v): a, v = np.broadcast_arrays(np.asarray(a, float), np.asarray(v, float)); t = top(v); return np.stack([q*a*W, t - (t - low(v))*(1 - (1 - a)**swing), v*(D + prow*(1 - a)**1.3)], -1)
    def height(x, z): a = np.clip(np.abs(x)/W, 0, 1); return at(1, a, np.clip(z/(D + prow*(1 - a)**1.3), -1, 1))[..., 1]
    A = 1 - (1 - np.linspace(0, 1, nu + 1))**1.35; V = np.linspace(-1, 1, nv + 1); M = []
    for q in (-1, 1):
        G = at(q, A[:, None], V[None]); m = sheet(G, col, pat, out=(q*.6, 1, 0)); m["step"][:] = 2.6; N = m["n"].reshape(G.shape); U = G - N*thick; U[0, :, 0] = 0; M += [m, sheet(U, under or col, out=-N), sheet(np.stack([G[-1], U[-1]]), trim, out=(q, -.4, 0))]
        for s in (1, -1):
            E = at(q, A, s); T = np.gradient(E[:, :2], axis=0); T = nrm(T); n = np.stack([-T[:, 1], T[:, 0]], 1)*(1 if q > 0 else -1); n[n[:, 1] < 0] *= -1; e = np.array([.05, -band]); L = [E[:, :2] + n*k for k in e]
            for l, k in zip(L, e): l[0] = (0, E[0, 1] + k/max(n[0, 1], .3))
            z1, z0 = E[:, 2] + s*.09, E[:, 2] - s*.03; f = lambda l, z: np.column_stack([l, z]); nz = np.column_stack([n, 0*z1])
            M += [sheet(np.stack([f(L[0], z1), f(L[1], z1)]), trim, out=(0, 0, s)), sheet(np.stack([f(L[1], z1), f(L[1], z0)]), trim, out=-np.vstack([nz, nz])), sheet(np.stack([f(L[0], z0), f(L[0], z1)]), trim, out=np.vstack([nz, nz])), sheet([[f(L[0], z1)[-1], f(L[1], z1)[-1]], [f(L[0], z0)[-1], f(L[1], z0)[-1]]], trim, out=(q, 0, 0))]
    M.append(tube([at(1, 0, v) + (0, .04, 0) for v in np.linspace(-1.02, 1.02, nv + 1)], .10, ridge or col, n=7, segs=nv)); return height, M
def barge_back(w, d, y, h, over=.5, front=.35, swing=1.42, sag=.22, prow=.25, lift=.14, kick=.16, band=.30, nu=8, **_):
    """Hidden backs of the gable boards. The sun draws its shadows from the faces that look away from it: without these backs a slit of light falls through the board onto the wall. Add them after seen()."""
    W, D = w/2 + over, d/2 + front; vw = (d/2)/(D + prow*.6); t1 = y + h + sag*(1 - vw*vw); lo = y - lift + kick; a = 1 - (1 - np.linspace(0, 1, nu + 1))**1.35; Y = t1 - (t1 - lo)*(1 - (1 - a)**swing); z = D + prow*(1 - a)**1.3 + .05; X = a*W; T = nrm(np.gradient(np.column_stack([X, Y]), axis=0)); low = Y - band*1.02/np.maximum(T[:, 0], .3)
    return [sheet(np.stack([np.column_stack([q*X, Y + .02, z*s]), np.column_stack([q*X, low, z*s])]), "white", out=(0, 0, -s)) for q in (-1, 1) for s in (-1, 1)]

# ---------------------------------------------------------------- light parts: the same look as in the library with fewer triangles
def geo(f):
    """A ball of 20*f*f triangles."""
    if f == 1: return _ico(0)
    V, T = _ico(0); P, key, out = [], {}, []
    def at(p):
        p = p/np.linalg.norm(p); k = tuple(np.round(p*1e5).astype(int))
        if k not in key: key[k] = len(P); P.append(p)
        return key[k]
    for a, b, c in T:
        q = [[at(V[a]*(f - i - j) + V[b]*i + V[c]*j) for j in range(f - i + 1)] for i in range(f + 1)]
        for i in range(f):
            for j in range(f - i): out.append((q[i][j], q[i + 1][j], q[i][j + 1])); out += [(q[i + 1][j], q[i + 1][j + 1], q[i][j + 1])] if j < f - i - 1 else []
    return np.array(P), np.array(out)
_ico = _t.ico; _t.ico = lambda n: geo(max(1, round(n*2)))   # fluffy(sub=1.5): 180 triangles for a ball, between 80 and 320
def band(P, z0, z1, col, side=1, pat="plain"):
    """The edge of an outline from z0 to z1, seen from outside (side 1) or from inside (-1)."""
    A = _t._ccw(P); k = len(A); e = np.roll(A, -1, 0) - A; e = e/np.maximum(np.linalg.norm(e, axis=1, keepdims=True), 1e-9); nn = np.stack([e[:, 1], -e[:, 0]], 1)*side; q = np.roll(nn, 1, 0); sm = (nn*q).sum(1) > cos(rad(48)); av = nrm(nn + q); p, n, t = [], [], []
    for i in range(k): j = (i + 1) % k; a = av[i] if sm[i] else nn[i]; b = av[j] if sm[j] else nn[i]; o = len(p); p += [(*A[i], z0), (*A[j], z0), (*A[i], z1), (*A[j], z1)]; n += [(*a, 0), (*b, 0), (*a, 0), (*b, 0)]; t += [(o, o + 1, o + 3), (o, o + 3, o + 2)]
    return make(p, n, t, col, pat, step=99)
def plate(P, z, col, pat="plain", holes=(), uv=None):
    """A flat outline that looks toward +z."""
    L = [np.asarray(P, float)] + [np.asarray(h, float) for h in holes]; A = np.vstack(L); return make(np.column_stack([A, np.full(len(A), z)]), [(0, 0, 1)]*len(A), tessellate_polygon([[Vector((x, y, 0)) for x, y in l] for l in L]), col, pat, uv=uv, step=99)
def slab(P, z0, z1, col, pat="plain", holes=(), back=False): return [plate(P, z1, col, pat, holes), band(P, z0, z1, col, 1, pat)] + ([place(plate([(-x, y) for x, y in P], -z0, col, pat), turn=180)] if back else [])
def rim(P, t=.09, z=.08, col="white", z0=-.01):
    """A frame round an outline."""
    A = _t._ccw(P); B = np.array(grown(A, t)); k = len(A); p = np.column_stack([np.vstack([A, B]), np.full(2*k, z)]); return [make(p, [(0, 0, 1)]*(2*k), [q for i in range(k) for j in [(i + 1) % k] for q in ((i, k + i, k + j), (i, k + j, j))], col, step=99), band(A, z0, z, col, -1), band(B, z0, z, col, 1)]
def cube(w, h, d, col, pat="plain", x=0, y=0, z=0, f="fltr"):
    """A plain box, its lower middle at (x, y, z). f: which faces: f front, k back, l left, r right, t top, b bottom."""
    q = {"f": (0, 0, 1), "k": (0, 0, -1), "l": (-1, 0, 0), "r": (1, 0, 0), "t": (0, 1, 0), "b": (0, -1, 0)}; M = []; s = np.array((w, h, d))/2; c = np.array((x, y + h/2, z))
    for k in f: n = np.array(q[k], float); u = np.array((0, 1., 0)) if k not in "tb" else np.array((0, 0, 1.)); v = np.cross(u, n); M.append(make([c + s*(n + a*u + b*v) for a, b in ((-1, -1), (-1, 1), (1, 1), (1, -1))], [n]*4, [(0, 1, 2), (0, 2, 3)], col, pat, step=99))
    return M
def bar(w, h, x=0, y=0, z=.05, col="white"): return cube(w, h, z, col, x=x, y=y, z=z/2, f="flr" if h > w else "ftb")
def win(w=.9, h=1.1, kind="arch", bars=(1, 1), col="white", lit="glass", t=.09, sill="white", deep=.08, n=None):
    """window() with half the triangles; its lower middle at (0, 0), a round one its middle."""
    P = {"arch": lambda: arch(w, h, n=n or 7), "rect": lambda: rect(w, h), "low": lambda: low_arch(w, h, w*.16, n=n or 5), "round": lambda: circle(w/2, n=n or 16)}[kind](); M = [rim(P, t, deep, col), pane(P, lit=lit)]; r = w/2
    top = lambda x: h - r + math.sqrt(max(r*r - x*x, 0)) if kind == "arch" else math.sqrt(max(r*r - x*x, 0)) if kind == "round" else h - (w*.16*(1 - math.sqrt(max(1 - (x/r)**2, 0))) if kind == "low" else 0)
    for i in range(bars[0]): x = w*((i + 1)/(bars[0] + 1) - .5); a = -top(x) if kind == "round" else 0; M.append(bar(.05, top(x) - a, x, a, .05, col))
    for i in range(bars[1]): y = (-r if kind == "round" else 0) + (w if kind == "round" else h)*(i + 1)/(bars[1] + 1); lim = 2*math.sqrt(max(r*r - (y if kind == "round" else max(y - (h - r), 0))**2, 0)) if kind in ("round", "arch") else w; M.append(bar(lim, .05, 0, y - .025, .045, col))
    return M + (cube(w + 2*t + .14, .08, .17, sill, y=-.11, z=.085, f="fltrb") if sill and kind != "round" else [])
def flowerbox(w, colours=("rose", "white", "gold"), y=0, z=.15, box_="wood", green="leaf1", s=.088, full=1.0, seed=0):
    """A box full of flowers, its lower middle at (0, y)."""
    R = np.random.RandomState(int(w*100) + seed); k = max(2, round(w/.45)); B = [((w*((i + .5)/k - .5), y + .20 + .03*(i % 2), z), (w/k*.60, (.15 + .025*(i % 2))*full, .16)) for i in range(k)]; M = cube(w, .18, .24, box_, "boards", y=y, z=z, f="flrb") + [fluffy(B, green, int(w*10) + seed, 1, ground=y + .13)]; n = max(4, round(w/.17))
    for i in range(n): M.append(place(small_bloom(colours[i % len(colours)]), w*((i + .5)/n - .5)*.96, y + .24 + .10*(i % 2)*full + R.uniform(-.015, .02), z + .13 - .05*(i % 2), turn=R.uniform(-25, 25), tilt=-24 - 14*(i % 2), lean=R.uniform(0, 72), s=s))
    return M
def cloth(w, col="coral", y=0, out=.75, drop=.42, n=7, valance=.14, side_="white", under="cream"):
    """awning() with fewer triangles and an underside, for people who stand below it."""
    f = lambda a: -drop*(.18*min(a, .35)/.35 + .82*max(a - .35, 0)/.65) if a < 1 else -drop; A = (0, .35, .72, 1.0); G = np.array([[((i/n - .5)*w*(1 + .10*a), y - drop*(.20*a + .80*a**2.2), out*a) for i in range(n + 1)] for a in A]); U = np.stack([np.tile(np.linspace(0, n, n + 1), (len(A), 1)), np.repeat(np.linspace(0, 1, len(A))[:, None], n + 1, 1)], 2).reshape(-1, 2)
    m = sheet(G, col, "stripe", uv=U, out=(0, .8, .7)); k = n*4; V = np.array([[((i/k - .5)*w*1.10, y - drop - v*(1 if not v else .30 + .70*abs(sin(pi*i/4))), out + (.02 if v else 0)) for i in range(k + 1)] for v in (0, valance)]); uv = np.stack([np.tile(np.linspace(0, n, k + 1), (2, 1)), np.repeat([[0.], [1.]], k + 1, 1)], 2).reshape(-1, 2)
    M = [m, sheet(V, col, "stripe", uv=uv, out=(0, 0, 1)), sheet(G - (0, .012, 0), under, out=(0, -1, -.4))]
    for q in (-1, 1):
        E = G[:, 0 if q < 0 else n]; k = len(A); p = np.vstack([E, [(E[0][0], y - drop, 0)], [(E[-1][0], y - drop, out)]]); t = [(k, k + 1, 2), (k, 2, 1), (k, 1, 0), (2, 3, k + 1)]; M += [make(p + (q*.004*j, 0, 0), [(q*j, 0, 0)]*(k + 2), t, side_, step=99) for j in (1, -1)]
    return M
def gate(w=1.0, h=1.95, col="teal", window_="round", frame_="white", kind="arch", step="stone", knob="gold", pat="planks", n=8):
    """door() with fewer triangles; its lower middle at (0, 0)."""
    P = {"arch": lambda: arch(w, h, n=n), "rect": lambda: rect(w, h), "low": lambda: low_arch(w, h, w*.16, n=6)}[kind](); wy = h*.66; W = {"round": lambda: circle(w*.18, 0, wy, 12), "arch": lambda: arch(w*.36, h*.27, 0, wy - h*.13, 6), "star": lambda: star(w*.22, .55, 0, wy), "heart": lambda: heart(w*.20, 0, wy, 14), "rect": lambda: rect(w*.5, h*.26, 0, wy - h*.12)}[window_]() if window_ else None
    M = rim(P, .12, .11, frame_, -.02) + bright([plate(P, .045, col, pat, [W] if window_ else [])]) + ((rim(W, .04, .075, frame_, .0) + [pane(W, .02)]) if window_ else []) + [place(spin([(.040, .0), (.045, .045), (.0, .075)], knob, "shine", 6, crease=180), w*.34, h*.44, .045, tilt=90)]
    return M + (box(w + .5, .12, .50, step, "stone", z=.28, r=.04) and [box(w + .5, .12, .50, step, "stone", z=.28, r=.04)] if step else [])
def walllamp(col="navy", y=0, s=1.0):
    """A small lamp that hangs from an arm on the wall."""
    return place(cube(.11, .28, .04, col, y=-.02, z=.02, f="flrtb") + [tube([(0, .14, .03), (0, .235, .15), (0, .15, .27)], .018, col, n=4, segs=4, ends=False), spin([(.14, .0), (.02, .12)], col, "shine", 8, 0, .02, .27, crease=80), spin([(0, -.22), (.068, -.18), (.092, -.09), (.075, .01)], "lamp", "lamp", 8, 0, 0, .27, crease=180)], 0, y, 0, s=s)
def tub(col="terra", plant="flowers", s=1.0, flowers=("rose", "white", "pinkL"), seed=1, green="leafD", blooms=6, size=.10):
    """A flower pot, foot at the origin: "flowers", "bush" or a clipped tree of three balls ("tree")."""
    M = [spin([(.14, 0), (.195, .25), (.235, .26), (.235, .35), (.18, .35)], col, n=11), disc(.19, .33, "soil", n=8)]
    if plant == "tree": return place(M + [fluffy([((0, .60, 0), .29)], green, seed, 1.5, bump=.03), fluffy([((0, 1.00, 0), .215)], green, seed + 1, 1, bump=.03), fluffy([((0, 1.29, 0), .14)], green, seed + 2, 1, bump=.03)], s=s)
    return place(M + bush_([((-.10, .46, .03), (.17, .16, .17)), ((.11, .45, .05), (.16, .15, .16)), ((.01, .53, -.05), (.18, .17, .17))], green, seed, flowers if plant == "flowers" else None, blooms, ground=.32, size=size), s=s)
def hump(r=.45, col="leaf1", flowers=None, seed=0, n=5, sub=1, long=1.0, size=.09):
    """A soft bush, its foot at the origin; long > 1: along x."""
    R = np.random.RandomState(seed + 3); k = 2 if long < 1.35 else int(round(long*1.7)); B = [((r*long*.55*(2*i/(k - 1) - 1), r*(.40 + .10*((i + seed) % 2)), r*R.uniform(-.10, .10)), r*np.array([.66, .60 + .12*((i + seed) % 2), .66])) for i in range(k)] + [((r*R.uniform(-.2, .2), r*.34, r*.44), r*np.array([.52, .42, .40]))]
    return bush_(B, col, seed + 1, flowers, n, ground=-.02, sub=sub, whole=((0, r*.2, 0), (r*long, r, r)), size=size)

# ---------------------------------------------------------------- small things
def table(top="white", edge="coral", h=.62, r=.42): return [spin([(.17, 0), (.03, .06), (.03, h - .03)], "navy", n=6, crease=80), spin([(r - .03, h - .04), (r, h - .01), (r - .02, h + .03)], edge, n=14, crease=60), disc(r - .02, h + .03, top, n=14)]
def chair(col="teal", h=.36):
    """A round café chair that looks toward +z."""
    return [rod((x*.13, h, z*.13), (x*.19, 0, z*.19), .020, "navy", 3) for x in (-1, 1) for z in (-1, 1)] + [spin([(.19, h - .02), (.205, h + .01), (.18, h + .045)], col, n=9, crease=60), disc(.18, h + .045, col, n=9), tube([(-.18, h, -.10), (-.19, h + .32, -.17), (0, h + .49, -.21), (.19, h + .32, -.17), (.18, h, -.10)], .022, "navy", n=4, segs=7, ends=False), sheet([[(x, h + y, z + .02) for x, z in ((-.17, -.16), (0, -.205), (.17, -.16))] for y in (.24, .36)], col, out=(0, 0, 1)), sheet([[(x, h + y, z + .018) for x, z in ((-.17, -.16), (0, -.205), (.17, -.16))] for y in (.24, .36)], col, out=(0, 0, -1))]
def small_cup(col="white", s=1.0): return place([spin([(.05, .0), (.13, .02)], col, n=8, crease=180), spin([(.045, .015), (.085, .11)], col, "shine", 8, crease=60), disc(.083, .10, "wood", n=8), tube([(.07, .09, 0), (.125, .075, 0), (.06, .035, 0)], .013, col, n=3, segs=3, ends=False)], s=s)
def loaf(l=.30, col="woodL", s=1.0): return place(ball(1, col, n=8, k=4, s=(l/2, .085, .09), low=-20), 0, .02, 0, s=s)
def sack(col="paper", s=1.0, band_="coral"):
    """A sack of flour, tied, with a heart."""
    return place([spin([(.17, 0), (.235, .10), (.215, .28), (.075, .43), (.115, .55), (.03, .52)], col, n=9, crease=110), spin([(.080, .405), (.090, .43), (.078, .455)], band_, n=8, crease=180), place(plate(heart(.085, n=10), 0, band_), 0, .22, .232, tilt=-2)], s=s)
def bush_(balls, col="mint", seed=1, flowers=None, n=0, ground=0.0, sub=1, whole=None, size=.062):
    """A bush from its own list of balls, with flowers on the upper side."""
    m = fluffy(balls, col, seed, sub, whole, ground=ground); M = [m]; R = np.random.RandomState(seed + 9); pick = []
    if flowers:
        for i in R.permutation(len(m["p"])):
            if m["n"][i, 1] > -.05 and m["p"][i, 1] > ground + .08 and all(np.linalg.norm(m["p"][i] - m["p"][j]) > size*2.2 for j in pick): pick.append(i)
            if len(pick) >= n: break
        for q, i in enumerate(pick): n0 = m["n"][i]; M.append(place(small_bloom(flowers[q % len(flowers)]), *(m["p"][i] + n0*size*.12), turn=math.degrees(math.atan2(n0[0], n0[2])), tilt=-math.degrees(math.asin(np.clip(n0[1], -1, 1))), lean=R.uniform(0, 72), s=size))
    return M
def climber(way, col="leaf1", seed=1, flowers=("white", "pink"), n=10, depth=.6, size=.07, hidden=lambda p: p[:, 2] < 0):
    """A climbing plant on a wall (space of the wall): balls (x, y, size) or (x, y, z, size); the half in the wall is left out."""
    return cut(bush_([((x, y, q[0] if len(q) > 1 else q[-1]*.12), (q[-1], q[-1]*.92, q[-1]*depth)) for x, y, *q in way], col, seed, flowers, n, ground=-9, size=size), hidden)
def trellis(w=1.2, h=2.0, col="white", nx=3, ny=3): return [m for i in range(nx) for m in cube(.05, h, .04, col, x=w*(i/(nx - 1) - .5), z=.07, f="flr")] + [m for j in range(ny) for m in cube(w + .12, .05, .04, col, y=h*(j + .75)/ny, z=.10, f="ftb")]
def bench(w=1.8, col="wood", cushions=("coral", "cream")):
    """A bench along a wall, foot at the origin."""
    M = cube(w, .07, .36, col, "boards", y=.36, z=.20, f="fltrb") + [m for q in (-1, 1) for m in cube(.09, .36, .28, col, x=q*(w/2 - .20), z=.20, f="flr")]
    return M + [place(box(.32, .10, .28, c, r=.045), w*(.5 - .16) - .40*i if i % 2 else -w*(.5 - .14) + .40*i, .43, .20, turn=6 - 12*i) for i, c in enumerate(cushions)]
def dog(col="woodL", scarf="teal"):
    """A small dog that sits and waits; it looks toward +z."""
    M = [ball(1, col, n=9, k=5, s=(.150, .215, .165), y=.215, z=-.05, low=-60), ball(1, "cream", n=7, k=4, s=(.105, .165, .10), y=.225, z=.045), ball(1, col, n=11, k=6, s=(.190, .158, .165), y=.535, z=.03, low=-70), ball(1, "cream", n=9, k=4, s=(.140, .085, .105), y=.490, z=.118)]
    M += [ball(1, "ink", n=6, k=2, s=(.021, .028, .014), x=q*.072, y=.560, z=.176, low=-90) for q in (-1, 1)] + [ball(1, "ink", n=5, k=2, s=(.026, .019, .016), y=.523, z=.216)]
    for q in (-1, 1):
        M += [place([spin([(.062, 0), (.045, .06), (0, .125)], col, n=5, crease=180, sz=.6)], q*.112, .635, .0, lean=-q*14), place(make([(-.030, .008, .040), (.030, .008, .040), (0, .085, .022)], [(0, .1, 1)]*3, [(0, 1, 2)], "peach"), q*.112, .637, .0, lean=-q*14)]
        M += [tube([(q*.068, .24, .06), (q*.072, .03, .115)], .042, col, n=5, segs=1, ends=False), ball(1, "cream", n=6, k=2, s=(.050, .040, .062), x=q*.072, y=.034, z=.130, low=-40), ball(1, col, n=6, k=2, s=(.070, .060, .105), x=q*.128, y=.045, z=.035, low=-30)]
    return M + [tube([(0, .09, -.19), (.02, .24, -.29), (.03, .38, -.25), (.02, .40, -.16), (0, .33, -.13)], [.045, .062, .062, .052, .03], col, n=5, segs=6), spin([(.118, .375), (.150, .398), (.125, .432)], scarf, n=10, crease=180), place(make([(-.085, .0, .0), (.085, .0, .0), (0, -.13, .02)], [(0, -.1, 1)]*3, [(0, 1, 2)], scarf), 0, .405, .150)]
def bunch(stem="sage", head_="lilac"):
    """A bunch of herbs that hangs head down from a beam."""
    return [spin([(.032, -.17), (.012, -.03), (.030, .05)], stem, n=4, crease=180), spin([(.012, -.36), (.068, -.27), (.040, -.16)], head_, n=5, crease=180)]
def logs(n=4, rows=3, r=.12, l=.42):
    """Firewood against a wall."""
    return [m for k in range(rows) for i in range(n - k) for m in place([tube([(0, 0, 0), (0, 0, l)], r*.97, "wood", n=6, segs=1, ends=False), plate(circle(r*.93, n=6), l, "woodL"), plate(circle(r*.45, n=5), l + .004, "peach")], (i - (n - 1 - k)/2)*2*r, r + k*r*1.76, 0, lean=17*(i + k))]
def string_of_lights(a, b, n=6, sag=.3, r=.055, cord="navy", segs=7):
    """Light bulbs on a cord from a to b."""
    a, b = np.array(a, float), np.array(b, float); at = lambda t: a + (b - a)*t - np.array((0, sag*4*t*(1 - t), 0)); return [tube([at(t) for t in np.linspace(0, 1, 7)], .012, cord, n=3, segs=segs, ends=False)] + [spin([(0, -2.5*r), (r, -1.4*r), (.35*r, 0)], "lamp", "lamp", 5, *at((i + .5)/n), crease=180) for i in range(n)]
def leanto(w, out, y1, y0, col, trim="white", pat="tiles", thick=.10, n=4, swing=1.35, kick=.06, m_=4):
    """A small roof along a wall (space of the wall): from y1 at the wall down to y0 at the distance out."""
    t = np.linspace(0, 1, n + 1); X = np.linspace(-1, 1, m_ + 1); G = np.array([[(x*(w/2 + .05*a), y1 - (y1 - y0)*(1 - (1 - a)**swing) + kick*a*x**4, out*a) for x in X] for a in t]); m = sheet(G, col, pat, out=(0, 1, .5)); N = m["n"].reshape(G.shape); U = G - N*thick; M = [m, sheet(U, trim, out=-N), sheet([G[-1] + (0, .015, .012), U[-1] + (0, -.03, .012)], trim, out=(0, 0, 1))]
    return M + [sheet(np.stack([G[:, k] + (q*.03, .03, 0), U[:, k] + (q*.03, -.03, 0)]), trim, out=(q, 0, 0)) for q, k in ((-1, 0), (1, m_))] + [sheet(np.stack([G[:, k] + (q*.03, .03, 0), G[:, k] + (-q*.09, .03, 0)]), trim, out=(0, 1, .4)) for q, k in ((-1, 0), (1, m_))]
def star_on(r=.30, col="gold", pat="glow", d=.09, n=2):
    """A thick star, its middle at the origin, seen from both sides."""
    P = soft(star(r, .54), r*.16, n - 1); f = lambda z, s: make([(0, 0, z + s*r*.12)] + [(x, y, z) for x, y in P], [(0, 0, s)] + [(x*1.1/r, y*1.1/r, s) for x, y in P], [(0, i + 1, (i + 1) % len(P) + 1) for i in range(len(P))], col, pat, open_=False); return [f(d/2, 1), f(-d/2, -1), band(P, -d/2, d/2, col, 1, pat)]

# ---------------------------------------------------------------- the house
def cup(s=1.0, body_="white", lit="shine", ring_="shine"):
    """Cup on a saucer, coffee with a star of milk."""
    M = [spin([(.62, .0), (1.05, .11), (1.10, .16), (1.03, .19), (.45, .10)], "white", "shine", 18, crease=60), spin([(.36, .10), (.48, .17), (.73, .41), (.86, .80), (.905, 1.20), (.83, 1.20), (.78, 1.0)], body_, lit, 20, crease=80), spin([(.870, .76), (.908, 1.03)], "coral", ring_, 20), disc(.80, 1.07, "wood", n=18), plate(soft(star(.46, .55), .05, 1), 0, "cream")]
    M[-1] = place(M[-1], 0, 1.076, 0, tilt=-90); return place(M + [tube([(.84, 1.04, 0), (1.18, 1.07, 0), (1.33, .79, 0), (1.12, .50, 0), (.70, .46, 0)], .09, body_, lit, n=6, segs=8, ends=False)], s=s)
def steam(s=1.0, col="paper", pat="glow"):
    """Two curls of steam that draw a heart; they look toward +z."""
    c = [(.02, 0), (.10, .14), (-.02, .30), (.10, .48), (.42, .74), (.50, 1.04), (.30, 1.22), (.08, 1.10), (.06, .94)]; r = [.03, .075, .085, .095, .10, .10, .085, .06, .02]; return place([tube([(q*x, y, 0) for x, y in c], r, col, pat, n=5, segs=13) for q in (1, -1)], s=s)

def cafe():
    H = {}; w, d, y, h = 5.4, 4.6, 2.75, 3.45; cx, cz = -.85, .2; zf = d/2; tx, tz = 2.62, -.2; tf = .98; here = lambda M: place(flatten(M), cx, 0, cz); R = {}
    roof = dict(over=.55, front=.42, nu=7); top, R["roof"] = storybook(w, d, y, h, "coral", nv=4, **roof); H_ = here(barge_back(w, d, y, h, **roof))
    R["walls"] = bright(body(round_plan(w, d, .16, 1), .25, lambda x, z: top(x, z) - .10, "cream"), .72), *cube(w + .04, .72, d + .04, "wood", "planks", y=.28, f="fklr"), *cube(w + .07, .09, d + .07, "white", y=.99, f="fklrtb"), box(w + .44, .30, d + .44, "stone", "stone", r=.06)
    # front: the round window with the star, flowers, a sign with an open book, the shop window under its awning, a bench, the door
    R["star window"] = on(0, zf, win(1.0, 1.0, "round", (0, 0), t=.13, deep=.11, n=18) + [plate(star(.29, .5), .07, "white"), band(star(.29, .5), .0, .07, "white")] + [m for i in range(5) for m in place(bar(.05, .24, 0, .26, .06), lean=72*i)], y=4.42) + on(0, zf, flowerbox(1.35, ("rose", "white", "gold")), y=3.46)
    mug = [(-.115, .085), (-.10, -.01), (-.055, -.075), (.055, -.075), (.10, -.01), (.115, .085)]; f = lambda P, x: [(x + a, b + .185) for a, b in P]
    R["sign"] = on(0, zf, bright(slab(soft(rect(1.9, .36), .10, 2), 0, .09, "navy")) + [m for q in (-1, 1) for m in slab([(x + q*.76, v + .18) for x, v in star(.095, .5)], .09, .115, "gold", "glow")] + slab(f(mug, -.33), .09, .115, "coral", "glow") + [plate(f(rect(.25, .024, 0, -.115), -.33), .115, "white"), tube([(-.225, .245, .105), (-.150, .225, .105), (-.165, .165, .105), (-.245, .15, .105)], .013, "coral", n=3, segs=3, ends=False)]
        + [m for q in (-1, 1) for m in slab([(.22 + q*x, v + .175) for x, v in ((.015, -.075), (.09, -.10), (.26, -.075), (.26, .10), (.09, .075), (.015, .095))], .09, .115, "white")], y=3.01)
    R["shop window"] = on(0, zf, win(2.2, 1.25, "low", (2, 1), lit="books") + cloth(2.65, "teal", y=1.62, out=.92, drop=.46, n=9), x=-1.25, y=1.20) + on(0, zf, bench(1.9), x=-1.25, y=.0)
    R["door"] = on(0, zf, gate(1.15, 2.12, "teal"), x=1.32, y=.30) + on(0, zf, walllamp(s=1.15), x=.40, y=2.12) + on(0, zf, walllamp(s=1.15), x=2.24, y=2.12) + on(0, zf + .75, cube(1.0, .025, .5, "coral", "stripe", f="flrt"), x=1.32, y=.01)
    # left side: two windows with flowers, firewood
    R["left"] = [m for x, f in ((-1.15, ("white", "rose")), (1.15, ("gold", "white"))) for m in on(3, w/2, win(.92, 1.2, "arch") + flowerbox(1.0, f, y=-.34, z=.19), x=x, y=1.30)] + on(3, w/2 + .02, logs(4, 2), x=0, y=.0)
    # back: half round window like a sunrise, a kitchen porch with drying herbs, the kitchen door, bread on the sill
    fan = [(.82*cos(t), .82*sin(t)) for t in np.linspace(0, pi, 11)]; sun = [(.28*cos(t), .28*sin(t)) for t in np.linspace(0, pi, 8)]
    R["sunrise"] = on(2, zf, rim(fan, .12, .10) + [pane(fan)] + slab(sun, 0, .075, "gold", "glow") + [m for a in (-60, -30, 0, 30, 60) for m in place(bar(.05, .54, 0, .27, .06), lean=a)], y=3.68)
    lean = on(2, zf, leanto(3.9, 1.2, 3.10, 2.42, "teal"), x=.78)
    for m in lean: m["p"] = m["p"].copy(); m["p"][:, 1] = np.where(m["p"][:, 2] > -d/2 - .75, np.minimum(m["p"][:, 1], top(m["p"][:, 0], m["p"][:, 2]) - .26), m["p"][:, 1])
    R["porch"] = lean + on(2, zf, cube(3.7, .16, 1.22, "woodL", "planks", z=.60, f="flrt") + [rod((x, .1, 1.05), (x, 2.42, 1.05), .07, "white", 6) for x in (-1.75, 0, 1.75)] + cube(3.66, .10, .10, "white", y=2.30, z=1.05, f="fkb") + [m for i, (a, b) in enumerate((("sage", "lilac"), ("mint", "leaf2"), ("sage", "rose"), ("mint", "leaf2"), ("sage", "lilac"))) for m in place(bunch(a, b), .32 + .28*i, 2.26, 1.05)], x=.78)
    R["kitchen"] = on(2, zf, gate(1.0, 2.0, "coral", "arch", step=None) + walllamp(y=2.05, s=1.0)[:0], x=-.15, y=.16) + on(2, zf, win(1.25, .95, "low", (1, 1), sill=None) + cube(1.6, .07, .34, "woodL", y=-.12, z=.17, f="flrtb") + [m for x, c in ((-.38, "coralD"), (.22, "gold")) for m in place([spin([(.13, 0), (.18, .08)], "woodL", n=9), disc(.175, .08, c, n=9)], x, -.05, .19)], x=1.72, y=1.32) + on(2, zf, place(sack(), .95, .16, .62, turn=-12) + place(sack("cream", .9, "teal"), 1.45, .16, .50, turn=16) + place([spin([(.13, 0), (.16, .04), (.16, .34), (.08, .44), (.10, .54), (.03, .56)], "metal", "shine", 8)], 2.25, .16, .50))
    H.update({k: here(v) for k, v in R.items()})
    H["door roses"] = here(on(0, zf, climber([(-.02, .16, .14, .38), (.16, .58, .10, .34), (-.10, .74, .05, .27), (.14, 1.04, .06, .32), (-.06, 1.30, .04, .24), (.16, 1.52, .04, .26)], "leaf1", 6, ("rose", "white", "pinkL"), 7, size=.095, hidden=lambda p: (p[:, 2] < 0) & (p[:, 0] < .16)), x=2.52, y=.30))
    H["ridge star"] = place(star_on(.36), cx, float(top(0, 3.0)) + .58, cz + 3.0) + [rod((cx, float(top(0, 3.0)), cz + 3.0), (cx, float(top(0, 3.0)) + .34, cz + 3.0), .035, "gold", 5)]
    # the tower: bread oven behind, window for take-away in front, the giant cup on top
    ct = 4.85   # the tower ends in a round cap, on it a neck, then the saucer: three clean shapes
    H["tower"] = place(facets([(1.02, 0), (tf, 2.5), (.76, 3.15), (.74, ct)], "brick", "brick") + [spin([(.70, ct - .02), (1.03, ct - .05), (1.13, ct + .03), (1.13, ct + .15), (1.04, ct + .20), (.55, ct + .21)], "cream", n=18, crease=60), spin([(.66, ct + .12), (.54, ct + .30), (.60, ct + .40)], "coralD", n=12, crease=180)] + on(0, 1.0, win(.92, .88, "low", (1, 0), sill=None) + cube(1.35, .08, .36, "woodL", y=-.10, z=.17, f="flrtb") + cloth(1.35, "coral", y=1.02, out=.55, drop=.32, n=5, valance=.12) + place(small_cup("teal", 1.1), -.28, -.02, .20, turn=30), y=1.12) + on(0, .755, win(.46, .80, "arch", (0, 1), t=.08), y=3.48), tx, 0, tz)
    H["oven"] = place(on(2, tf, cut([ball(1, "brick", "brick", y=.50, n=14, k=5, s=(.96, .92, .78), low=0), wall_ring([(.96*sin(a), .78*cos(a)) for a in np.linspace(-pi/2, pi/2, 9)] + [(.5, -.2), (-.5, -.2)], 0, .50, "brick", "brick")], lambda p: p[:, 2] < -.01) + place(rim(arch(.56, .50, n=7), .12, .10, "warmstone") + [plate(arch(.56, .50, n=7), .02, "gold", "glow")] + [rod((x, .0, .06), (x, .46, .06), .016, "navyD", 4) for x in (-.12, .0, .12)], 0, .56, .66, tilt=-7) + [box(1.35, .10, .36, "warmstone", y=.42, z=.80, r=.03, under=True)] + place(loaf(.40), .44, .52, .82, turn=-30) + place(logs(3, 2, .10, .30), 0, 0, .72)), tx, 0, tz)
    cy = ct + .38; H["cup"] = place(cup(1.12, lit="lamp", ring_="glow"), tx, cy, tz, turn=-35); H["steam"] = place(steam(1.0), tx, cy + 1.2, tz, turn=45); H["_"] = H_
    # roses on a white trellis at the tower, the small terrace with lights
    H["roses"] = place(on(1, 1.0, trellis(1.35, 2.35) + climber([(.62, .28, .48), (.10, .22, .36), (.52, .92, .36), (.20, 1.38, .33), (.44, 1.86, .40), (-.16, 1.86, .27), (-.42, 2.22, .22), (.16, 2.36, .27)], "leaf1", 4, ("rose", "pinkL", "rose", "white"), 11, size=.115)), tx, 0, tz)
    H["terrace"] = [block(soft([(1.75, 3.30), (4.25, 3.30), (4.25, .72), (1.75, .72)], .35, 1), 0, .06, "warmstone", "flag", r=.02)] + place(table(), 3.05, .06, 2.35) + place(small_cup("coral", 1.0), 2.95, .71, 2.45) + place(chair("teal"), 2.38, .06, 2.75, turn=120) + place(chair("teal"), 3.75, .06, 2.30, turn=-85)
    H["lights"] = [rod((4.15, 0, 3.15), (4.15, 2.75, 3.15), .05, "white", 6)] + place(star_on(.17, d=.05), 4.15, 2.92, 3.15) + string_of_lights((4.15, 2.68, 3.15), (2.42, 2.84, 3.05), 5) + string_of_lights((4.15, 2.68, 3.15), (3.45, 3.05, .55), 4)
    H["plants"] = place(tub("terra", "tree", 1.15), -.55, .30, 2.98) + place(hump(.50, "leaf1", ("rose", "white"), 3), -3.90, 0, 2.95)
    H["board"] = place(slab(soft(rect(.62, .92), .06, 1), -.03, .03, "wood", back=True) + [plate(rect(.50, .74, 0, .10), .034, "navyD"), plate(heart(.12, 0, .62, 12), .038, "pinkL"), plate(rect(.32, .03, 0, .38), .038, "white"), plate(rect(.24, .03, 0, .28), .038, "white")], 2.25, .05, 3.72, turn=14, tilt=-12)
    H["dog"] = place(dog(), 1.55, 0, 3.55, turn=-18, s=1.05)
    return H

def report(name, H):
    """Prints what every part costs and how much room the house takes."""
    n = {k: count(dense(join(v))) for k, v in H.items()}; m = join(list(H.values())); print(name, "before", sum(n.values()), n); print("   x", m["p"][:, 0].min().round(2), m["p"][:, 0].max().round(2), " z", m["p"][:, 2].min().round(2), m["p"][:, 2].max().round(2), " top", m["p"][:, 1].max().round(2)); return m
if __name__ == "__main__": H = cafe(); back = H.pop("_"); m = report("cafe", H); m = join(seen(m), back); write(os.path.join(OUT, "cafe.glb"), {"cafe": shaded(m)}, {"cafe": {"lamps": [[-.45, 2.05, 2.8, .32], [1.39, 2.05, 2.8, .32], [2.62, 6.3, -.2, 1.0], [4.15, 2.92, 3.15, .4], [.0, 4.4, 2.6, .4], [-2.1, 1.8, 2.7, .5]], "smoke": [2.62, 7.55, -.2], "top": float(m["p"][:, 1].max())}})
