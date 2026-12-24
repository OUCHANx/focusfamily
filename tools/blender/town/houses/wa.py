# 和の自習室: a deep tile roof that hangs through a little under its load: on a small storey of paper windows sits a giant daruma with the headband of somebody who studies for an exam.
# One eye is painted, the other one waits for the day the wish comes true. Below: a veranda with paper doors (one is open: books), an entrance under a waving roof with a star curtain,
# a round window behind a pine, a stone lantern, bamboo, a bench under a red paper parasol; behind the house persimmons dry under the eaves beside the wood for the bath.
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "common"))
from town import *


# ---------------------------------------------------------------- tools of this house
def still(M, step=99):
    """No more points for the shade than there are."""
    out = []
    for m in flatten(M): q = dict(m); q["step"] = np.full(len(m["p"]), float(step)); out.append(q)
    return out
def _ccw2(P): P = np.asarray(P, float); return P if np.sum(P[:, 0]*np.roll(P[:, 1], -1) - np.roll(P[:, 0], -1)*P[:, 1]) > 0 else P[::-1]
def sweep(C, prof, col, pat="plain", ends=True, skip=()):
    """An outline [(across, up), ...] pulled along the points C; the edges of the outline stay sharp. skip: edges that nobody sees."""
    C = np.asarray(C, float); T = nrm(np.gradient(C, axis=0)); S = nrm(np.cross(T, (0, 1, 0))); U = np.cross(S, T); P = _ccw2(prof); k, m = len(P), len(C); M = []; L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]); e = np.roll(P, -1, 0) - P; ln = np.linalg.norm(e, axis=1); n = np.stack([e[:, 1], -e[:, 0]], 1)/ln[:, None]; at = lambda q: C[:, None] + S[:, None]*q[None, :, :1] + U[:, None]*q[None, :, 1:]
    for i in range(k):
        if i in skip: continue
        q = at(np.array([P[i], P[(i + 1) % k]])).reshape(-1, 3); nn = np.repeat(S*n[i, 0] + U*n[i, 1], 2, 0); uv = np.array([[(l, 0), (l, ln[i])] for l in L]).reshape(-1, 2); M.append(make(q, nn, [r for s in range(m - 1) for r in ((2*s, 2*s + 1, 2*s + 3), (2*s, 2*s + 3, 2*s + 2))], col, pat, uv=uv))
    if ends:
        A = at(P)
        for i, s in ((0, -1), (-1, 1)): M.append(make(A[i], [T[i]*s]*k, [(0, a, a + 1) for a in range(1, k - 1)], col, "plain"))
    return still(M)
def quad(a, b, c, d, n, col, pat="plain", nx=1, ny=1, uv=None):
    """A flat piece with the corners a b c d (round about), cut into nx by ny."""
    a, b, c, d = (np.array(q, float) for q in (a, b, c, d)); G = np.array([[(a*(1 - u) + b*u)*(1 - v) + (d*(1 - u) + c*u)*v for u in np.linspace(0, 1, nx + 1)] for v in np.linspace(0, 1, ny + 1)]); m = sheet(G, col, pat, out=n); m["uv"] = _uv(m["p"], m["n"]); return still([m])[0]
def _uv(p, n): h = np.stack([n[:, 2], -n[:, 0]], 1); h = h/np.maximum(np.linalg.norm(h, axis=1, keepdims=True), 1e-9); f = np.abs(n[:, 1]) > .85; return np.stack([np.where(f, p[:, 0], p[:, 0]*h[:, 0] + p[:, 2]*h[:, 1]), np.where(f, p[:, 2], p[:, 1])], 1)
def pole(x, z, y0, y1, t=.17, col="woodD"):
    """A square post without the ends nobody sees: eight triangles."""
    h = t/2; C = [(x - h, z + h), (x + h, z + h), (x + h, z - h), (x - h, z - h)]; return [quad((*C[i][:1], y0, C[i][1]), (*C[(i + 1) % 4][:1], y0, C[(i + 1) % 4][1]), (*C[(i + 1) % 4][:1], y1, C[(i + 1) % 4][1]), (*C[i][:1], y1, C[i][1]), n, col) for i, n in enumerate(((0, 0, 1), (1, 0, 0), (0, 0, -1), (-1, 0, 0)))]
def beam(a, b, h=.14, t=.14, col="woodD", under=True):
    """A lying beam between two points (its middle line), without ends."""
    a, b = np.array(a, float), np.array(b, float); d = nrm(b - a); s = nrm(np.cross(d, (0, 1, 0)))*t/2; u = np.array((0, h/2, 0)); return [quad(a + s - u, b + s - u, b + s + u, a + s + u, s, col), quad(a - s - u, b - s - u, b - s + u, a - s + u, -s, col), quad(a - s + u, b - s + u, b + s + u, a + s + u, u, col)] + ([quad(a - s - u, b - s - u, b + s - u, a + s - u, -u, col)] if under else [])
def flat_star(r, col="gold", k=.5, pat="plain", z=.0, a0=90): S = star(r, k, a0=a0); return make([(x, y, z) for x, y in S] + [(0, 0, z)], [(0, 0, 1)]*11, [(i, (i + 1) % 10, 10) for i in range(10)], col, pat)
def puffy(r, d, col="gold", pat="plain", k=.52, n=5, a0=90, round_=.16, both_=True):
    """A plump star (n points), its middle at (0, 0, 0), looking toward +z; d: half its thickness."""
    O = np.array(soft(star(r, k, n=n, a0=a0), r*round_, 1)); m = len(O); M = []
    for s in ((1, -1) if both_ else (1,)):
        p = [(x*f, y*f, s*d*h) for f, h in ((1.0, 0), (.80, .62)) for x, y in O] + [(0, 0, s*d)]; u = nrm(np.column_stack([O, np.zeros(m)])); nn = [tuple(q*.9 + np.array((0, 0, s*.45))) for q in u] + [tuple(q*.45 + np.array((0, 0, s*.9))) for q in u] + [(0, 0, s)]
        M.append(make(p, nn, [r_ for i in range(m) for j in [(i + 1) % m] for r_ in ((i, j, m + j), (i, m + j, m + i), (m + i, m + j, 2*m))], col, pat))
    return M
def pea(c, r, col, sub=1, pat="plain", ground=None):
    """A small round thing: 20, 80 or 320 triangles."""
    V, T = ico(sub); r = np.ones(3)*np.asarray(r, float); p = V*r + np.asarray(c, float)
    if ground is not None: T = T[~(p[:, 1] < ground)[T].all(1)]; p[:, 1] = np.maximum(p[:, 1], ground - .03)
    return make(p, nrm(V/r), T, col, pat)
def clump(B, col, seed=1, ground=None, sub=1): return fluffy(B, col, seed, sub, bump=.04, ground=ground)
def dome_bush(x, z, r, h, col="leaf1", seed=1): return clump([((x, h*.30, z), (r, h*.70, r))], col, seed, -.02)    # a shrub that somebody cuts round every week


# ---------------------------------------------------------------- the great roof
def great_roof(A, B, X0, zg, H, E, wall, lift=.42, rise=.34, swing=1.5, thick=.18, col="kawara", trim="white", under="wood", nx=10, nz=8):
    """Hip roof with a small gable at both ends: concave slopes, eaves that rise toward the corners, a ridge that hangs through. Middle at (0, 0); A, B half width and depth at the eaves,
    X0 half length of the ridge, zg: how deep the gable is, H and E heights of ridge and eaves, wall: half width and depth of the house below. -> meshes, function (x, z) -> height"""
    f = lambda z: H - (H - E)*(1 - np.maximum(1 - np.abs(z)/B, 0)**swing); tt = lambda z: np.clip((np.abs(z) - zg)/(B - zg), 0, 1); half = lambda z: X0 + (A - X0)*tt(z)
    def yf(x, z): return f(z) + rise*np.abs(x/X0)**2.2*(1 - np.clip(np.abs(z)/zg, 0, 1))**1.2*(np.abs(z) < zg) + lift*tt(z)**2*np.abs(x/half(z))**4
    zq = lambda x: zg + (np.abs(x) - X0)/(A - X0)*(B - zg)
    def ys(x, z): q = zq(x); return f(q) + lift*tt(q)**2*np.abs(z/q)**4
    Z = np.concatenate([np.linspace(0, zg, 4), zg + (B - zg)*np.linspace(0, 1, nz - 2)[1:]]); U = np.linspace(-1, 1, nx + 1); U = np.sign(U)*np.abs(U)**.82; M = []; rim = []
    for s in (1, -1):
        G = np.array([[(u*half(z), float(yf(u*half(z), z)), s*z) for u in U] for z in Z]); d = np.concatenate([[0], np.cumsum(np.hypot(np.diff(Z), np.diff(f(Z))))]); M.append(sheet(G, col, "kawara", uv=np.array([[(p[0], q) for p in r] for r, q in zip(G, d)]).reshape(-1, 2), out=(0, 1, s*.2)))
        X = np.concatenate([[X0 - .42], np.linspace(X0, A, nz - 2)]); W = np.linspace(-1, 1, nx - 1); W = np.sign(W)*np.abs(W)**.82; G2 = np.array([[(s*x, float(ys(x, w*zq(x))), w*float(zq(x))) for w in W] for x in X]); d = np.concatenate([[0], np.cumsum(np.hypot(np.diff(X), np.diff(f(zq(X)))))]); M.append(sheet(G2, col, "kawara", uv=np.array([[(p[2], q) for p in r] for r, q in zip(G2, d)]).reshape(-1, 2), out=(s*.2, 1, 0)))
        rim.append((G[-1], G2[-1]))
    # the rim: a row of round tile ends, a pale board under it, the ceiling of the eaves
    loop = np.vstack([rim[0][0][:-1], rim[0][1][::-1][:-1], rim[1][0][::-1][:-1], rim[1][1][:-1]]); loop = np.vstack([loop, loop[:1]]); k = len(loop); s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(loop, axis=0), axis=1))]); dirs = np.where(np.abs(np.abs(loop[:, 2:3]) - B) < 1e-6, np.sign(loop)*(0, 0, 1), np.sign(loop)*(1, 0, 0)).astype(float); down = np.tile((0, -1., 0), (k, 1))
    def strip(a, b, colour, pat, nn, v0=0.0, v1=1.0): return make(np.vstack([a, b]), np.vstack([nn, nn]), [r for i in range(k - 1) for r in ((i, i + 1, k + i + 1), (i, k + i + 1, k + i))], colour, pat, uv=np.vstack([np.column_stack([s, np.full(k, v1)]), np.column_stack([s, np.full(k, v0)])]))
    a = loop*np.array(((A - .06)/A, 1, (B - .06)/B)); w = loop*(wall[0]/A, 0, wall[1]/B) + (0, E - .02, 0); y = lambda q: np.array((0, q, 0))
    M += [strip(loop, loop - y(thick), col, "dots", dirs, .13 - thick/2, .13 + thick/2), strip(a - y(thick - .01), a - y(thick + .09), trim, "plain", dirs), strip(loop - y(thick), a - y(thick), col, "plain", down), strip(a - y(thick + .09), w, under, "planks", down)]
    return still(M), yf, ys
RIDGE = [(-.17, -.10), (.17, -.10), (.15, .13), (.08, .21), (-.08, .21), (-.15, .13)]; WHITE = [(-.20, -.12), (.20, -.12), (.20, .0), (-.20, .0)]
def barge(P, t, z0, z1, col, back=True):
    """A board of the thickness t that hangs under the line P [(x, y), ...] of a gable: its front, its lower edge, its back."""
    P = np.asarray(P, float); g = nrm(np.column_stack([np.gradient(P, axis=0), 0*P[:, 0]]))[:, :2]; n = np.column_stack([g[:, 1], -g[:, 0]]); n = n*np.where(n[:, 1:] > 0, -1, 1); Q = P + n*np.minimum(t/np.maximum(np.abs(n[:, 1:]), .55), t*1.7)*np.abs(n[:, 1:])**0; k = len(P); M = []; tri = [r for i in range(k - 1) for r in ((i, i + 1, k + i + 1), (i, k + i + 1, k + i))]
    for z, s in ((z1, 1), (z0, -1))[:2 if back else 1]: M.append(make([(x, y, z) for x, y in np.vstack([P, Q])], [(0, 0, s)]*(2*k), tri, col))
    M.append(make([(x, y, z) for z in (z1, z0) for x, y in Q], np.vstack([np.column_stack([n, 0*n[:, 0]])]*2), tri, col)); M.append(make([(x, y, z) for z in (z1, z0) for x, y in P], np.vstack([np.column_stack([-n, 0*n[:, 0]])]*2), tri, col))
    for i in (0, -1): M.append(make([(*P[i], z0), (*P[i], z1), (*Q[i], z0), (*Q[i], z1)], [(-1 if i == 0 else 1, -.3, 0)]*4, [(0, 1, 3), (0, 3, 2)], col))
    return still(M)
def wave_roof(W, z0, z1, top, eave, thick=.15, col="kawara", n=12, tip=.07):
    """A small roof whose gable runs like a wave: round in the middle, swinging out at both ends. -> meshes, function x -> height"""
    k = lambda x: eave + (top - eave)*(.5 + .5*np.cos(pi*np.clip(np.abs(x)/W, 0, 1))) + tip*np.abs(x/W)**6; X = np.linspace(-W, W, n + 1); Y = k(X); s = np.concatenate([[0], np.cumsum(np.hypot(np.diff(X), np.diff(Y)))]); s = np.abs(s - s[-1]/2); g = np.gradient(Y, X); N = nrm(np.stack([-g, 1 + 0*g, 0*g], 1)); tri = [r for i in range(n) for r in ((2*i, 2*i + 2, 2*i + 3), (2*i, 2*i + 3, 2*i + 1))]
    M = [make(np.array([[(x, y + off, z) for z in (z0, z1)] for x, y in zip(X, Y)]).reshape(-1, 3), np.repeat(N*q, 2, 0), tri, c, p, uv=np.array([[(z, l) for z in (z0, z1)] for l in s]).reshape(-1, 2)) for q, off, c, p in ((1, 0, col, "kawara"), (-1, -thick, "wood", "planks"))]
    M += place(barge(np.column_stack([X, Y + .03]), .20, -.04, .06, "white"), 0, 0, z1) + place(barge(np.column_stack([X*.95, k(X*.95) - .17]), .15, -.16, -.03, "woodD"), 0, 0, z1)
    return still(M) + [quad((q*W, Y[-1] - thick, z0), (q*W, Y[-1] - thick, z1), (q*W, Y[-1], z1), (q*W, Y[-1], z0), (q, 0, 0), "white") for q in (1, -1)], k


# ---------------------------------------------------------------- the daruma
class Round:
    """A turned body that lets flat pictures lie on it: (a, b) = metres to the right and up from a place on its front."""
    def __init__(s, prof, k=22): c = curve([(r, y, 0) for r, y in prof], k); s.r, s.y = np.maximum(c[:, 0], 0), np.maximum.accumulate(c[:, 1] + np.arange(k + 1)*1e-6); s.R = s.r.max()
    def at(s, a, b, lift=0.0):
        a, b = np.asarray(a, float), np.asarray(b, float); r = np.interp(b, s.y, s.r); g = (np.interp(b + .02, s.y, s.r) - np.interp(b - .02, s.y, s.r))/.04; t = a/s.R; n = nrm(np.stack([np.sin(t), -g, np.cos(t)], -1)); return np.stack([r*np.sin(t), b, r*np.cos(t)], -1) + n*np.asarray(lift, float)[..., None], n
    def patch(s, P, col, lift=.03, rings=1, thick=.05, pat="plain"):
        """A filled outline that lies on the body."""
        P = np.asarray(P, float); c = P.mean(0); m = len(P); F = np.linspace(1, 0, rings + 1)[:-1]; Q = np.vstack([c + (P - c)*f for f in F] + [c[None]]); p, n = s.at(Q[:, 0], Q[:, 1], np.full(len(Q), lift)); t = [r for k in range(rings - 1) for i in range(m) for j in [(i + 1) % m] for r in ((k*m + i, k*m + j, k*m + m + j), (k*m + i, k*m + m + j, k*m + m + i))] + [((rings - 1)*m + i, (rings - 1)*m + (i + 1) % m, rings*m) for i in range(m)]; M = [make(p, n, t, col, pat)]
        if thick: e = nrm(np.column_stack([P - c, np.zeros(m)])); q0, n0 = s.at(P[:, 0], P[:, 1], lift); q1, _ = s.at(P[:, 0], P[:, 1], lift - thick); o = np.stack([n0[:, 2], 0*n0[:, 0], -n0[:, 0]], 1)*e[:, :1] + np.array((0, 1, 0))*e[:, 1:2]; M.append(make(np.vstack([q0, q1]), np.vstack([o, o]), [r for i in range(m) for j in [(i + 1) % m] for r in ((i, j, m + j), (i, m + j, m + i))], col, pat))
        return bright(still(M), .84)
    def stroke(s, P, w, col, lift=.05, segs=8, close=False, pat="plain", deep=.06):
        """A brush stroke: w one width or one per point; three edges, soft light."""
        c = curve([(x, y, 0) for x, y in P], segs, close)[:, :2]; w = np.interp(np.linspace(0, 1, segs + 1), np.linspace(0, 1, np.size(w) if np.size(w) > 1 else 2), w if np.size(w) > 1 else (w, w))/2; t = nrm(np.gradient(c, axis=0))
        if close: t[0] = t[-1] = nrm(t[0] + t[-1])
        o = np.stack([-t[:, 1], t[:, 0]], 1); G, N = [], []
        for k, h, q in ((-1, lift - deep, .8), (0, lift, 0), (1, lift - deep, .8)): p, n = s.at(c[:, 0] + o[:, 0]*w*k, c[:, 1] + o[:, 1]*w*k, h); side = np.stack([n[:, 2]*o[:, 0], o[:, 1], -n[:, 0]*o[:, 0]], 1); G.append(p); N.append(nrm(n*(1 - q*.6) + side*np.sign(k)*q))
        k = segs + 1; return bright(still([make(np.vstack(G), np.vstack(N), [r for a in range(2) for i in range(segs) for r in ((a*k + i, a*k + i + 1, a*k + k + i + 1), (a*k + i, a*k + k + i + 1, a*k + k + i))], col, pat)]), .84)
    def on(s, M, a, b, lift=0.0, **k): p, n = s.at(a, b, lift); return place(M, *p, turn=math.degrees(math.atan2(n[0], n[2])), tilt=-math.degrees(math.asin(np.clip(n[1], -1, 1))), **k)
def oval(w, h, x=0, y=0, n=20, sq=2.3): return [(x + w*math.copysign(abs(cos(t))**(2/sq), cos(t)), y + h*math.copysign(abs(sin(t))**(2/sq), sin(t))) for t in np.linspace(0, 2*pi, n, endpoint=False)]
def daruma(n=20):
    """2.6 wide, 2.5 high, its foot at the origin, looking toward +z. All of it shines at night, like a paper lantern."""
    b = Round([(.66, 0), (1.12, .15), (1.31, .60), (1.33, 1.02), (1.23, 1.50), (.98, 1.98), (.58, 2.36), (0, 2.52)], 24); i = [0, 3, 5, 8, 11, 14, 17, 20, 22, 24]; M = [spin([(b.r[k], b.y[k]) for k in i], "red", "glow", n, crease=180)]; f = 1.26
    M += b.patch(oval(.88, .55, 0, f, 22), "peach", .035, 2, 0, "glow") + b.stroke([(x, y) for x, y in oval(.92, .59, 0, f, 12)] + [oval(.92, .59, 0, f, 12)[0]], .13, "gold", .085, 24, True, "glow")
    for s in (-1, 1): M += b.patch(circle(.225, s*.37, f + .02, 16), "woodD", .060, 1, 0) + b.patch(circle(.197, s*.37, f + .02, 16), "white", .078, 1, 0, "glow")
    M += b.patch(circle(.150, .36, f + .015, 14), "ink", .092, 1, 0) + b.patch(circle(.055, .31, f + .075, 7), "white", .104, 1, 0, "glow") + b.patch(circle(.028, .415, f - .045, 5), "white", .104, 1, 0, "glow")
    M += b.stroke([(-.37 + .105*cos(t), f + .02 + .105*sin(t)) for t in np.linspace(0, 2*pi, 9)], .026, "stoneD", .092, 11, True, deep=.01)    # the empty eye: only a faint ring where the wish will be painted
    for s in (-1, 1): M += b.stroke([(s*.17, f + .315), (s*.36, f + .385), (s*.55, f + .335), (s*.64, f + .24)], (.04, .085, .07, .02), "ink", .085, 6) + b.patch(oval(.155, .10, s*.63, f - .20, 10, 2), "pink", .05, 1, 0, "glow") + b.stroke([(s*.05, f - .215), (s*.15, f - .255), (s*.26, f - .24), (s*.32, f - .17)], (.035, .06, .05, .015), "ink", .075, 5)
    M += b.patch([(-.135, f - .315), (-.06, f - .335), (.06, f - .335), (.135, f - .315), (.095, f - .405), (.0, f - .445), (-.095, f - .405)], "coralD", .068, 1, 0) + b.on(puffy(.29, .09, "gold", "glow", both_=False), 0, .37, .01)
    for s in (-1, 1): M += b.stroke([(s*.44, .20), (s*.68, .42), (s*1.00, .54), (s*1.22, .84)], (.03, .11, .11, .03), "gold", .05, 5, pat="glow") + b.stroke([(s*.72, .16), (s*.98, .30), (s*1.30, .38)], (.03, .09, .03), "gold", .05, 3, pat="glow")
    # a painted gleam on the lacquer
    M += b.stroke([(1.30, 1.80), (1.62, 1.62), (1.86, 1.28)], (.04, .20, .05), "pink", .012, 5, deep=.02) + b.stroke([(1.98, 1.08), (2.02, .96)], (.12, .10), "pink", .012, 2, deep=.02)
    # headband with a star, knot and two tails behind
    y0, y1 = 1.86, 2.10; r0, r1 = np.interp([y0, y1], b.y, b.r); M += bright(still([spin([(r0 + .02, y0 - .03), (r0 + .10, y0 + .01), (r1 + .085, y1), (r1 - .02, y1 + .02)], "white", "glow", n, crease=100)]), .8) + bright(b.on(puffy(.24, .08, "gold", "glow", both_=False), 0, 1.975, .09), .9)
    for s in (-1, 1): M += bright([sheet([[(s*(.04 + q*.38*t), 1.98 + .10*t + (.5 - w)*(.10 + .20*t), -r0 - .13 - .05*sin(pi*t)) for w in (0, 1)] for t, q in ((0, 1), (.5, 1), (1, 1))], "white", "glow", out=(0, .1, -1)), sheet([[(s*(.05 + .20*t + (w - .5)*.20), 1.95 - .72*t, -r0 - .13 - .20*sin(t*2.4)) for w in (0, 1)] for t in np.linspace(0, 1, 5)], "white", "glow", out=(0, .2, -1))], .8)
    return M + [pea((0, 1.98, -r0 - .13), (.11, .12, .08), "white", 0, "glow")]


# ---------------------------------------------------------------- little things
def shoji(w, h, low=.40, col="wood"):
    """A sliding door of wood and paper, its lower middle at (0, 0)."""
    P = rect(w - .13, h - low - .12, 0, low + .05); return still([board(rect(w, h), 0, .06, col, r=.008, holes=[P]), pane(P, .025, "shoji")] + ([quad((-w/2 + .08, .07, .083), (w/2 - .08, .07, .083), (w/2 - .08, low - .03, .083), (-w/2 + .08, low - .03, .083), (0, 0, 1), "woodL")] if low > .2 else []))
def paper_window(w, h, n=1, col="woodD", t=.07, bars=0):
    """n paper panes in one frame, the lower middle at (0, 0)."""
    k = (w + t)/n; H = [rect(k - t, h, (i + .5)*k - (w + t)/2) for i in range(n)]; return still([board(grown(rect(w, h), t), -.02, .07, col, r=.012, holes=H)] + [pane(q, .03, "shoji") for q in H] + [board(rect(.045, h, q), .03, .06, col, r=.004) for q in np.linspace(-w/2, w/2, bars + 2)[1:-1]])
def potted_pine(seed=1):
    """A small old pine in a blue pot: a bent trunk and three flat cushions of needles."""
    return still([spin([(.17, 0), (.25, .05), (.27, .24), (.31, .25), (.31, .33), (.26, .33), (.25, .29), (0, .30)], "blue", n=12), tube([(0, .28, 0), (.09, .52, .02), (-.05, .78, 0), (.03, 1.02, 0)], (.055, .045, .035, .02), "bark", n=6, segs=5),
        fluffy([((.16, .66, .04), (.21, .10, .18)), ((-.17, .86, .0), (.23, .11, .19)), ((.04, 1.08, .0), (.20, .12, .18))], "leaf3", seed, 1, ((0, .5, 0), (.4, .7, .4)), bump=.04)])
def stone_lantern():
    """A fat stone lantern with a hat; warm light behind its windows."""
    return still([spin([(.38, 0), (.36, .14), (.20, .17), (.13, .34), (.15, .74), (.30, .84), (.32, .95), (.10, .95)], "stone", n=6, crease=35), spin([(.19, .95), (.19, 1.24)], "lamp", "lamp", n=6)]) + [m for i in range(3) for m in pole(.215*sin(2*pi*i/3), .215*cos(2*pi*i/3), .94, 1.24, .09, "stone")] + still([spin([(.05, 1.21), (.50, 1.22), (.52, 1.28), (.33, 1.37), (.13, 1.52), (.07, 1.57), (.11, 1.65), (0, 1.76)], "stone", n=6, crease=60)])
def pine():
    """An old garden pine that leans before the round window."""
    M = still([tube([(0, -.02, 0), (.16, .45, .10), (-.06, .95, -.04), (.12, 1.45, -.16), (.02, 1.85, -.20)], (.14, .11, .085, .06, .03), "bark", n=6, segs=7), tube([(-.02, .85, .0), (.10, 1.00, .34), (.06, 1.06, .62)], (.06, .035), "bark", n=4, segs=2)])
    return M + [clump(B, "leaf3", 3 + i) for i, B in enumerate(([((.0, 2.02, -.22), (.36, .24, .40)), ((.06, 1.98, .08), (.30, .17, .28))], [((.02, 1.60, -.56), (.38, .20, .40))], [((.03, 1.19, .68), (.42, .23, .50))]))]
def bamboo(h, lean_, seed, r=.075):
    """One thick cane with its knots and bunches of leaves."""
    R = np.random.RandomState(seed); a, b = lean_; P = lambda t: np.array((a*t*t, h*t, b*t*t)); M = still([tube([P(t) for t in (0, .33, .66, 1)], (r, r*.85, r*.6, .015), "leaf2", n=5, segs=4, ends=False)] + [spin([(r*1.12*(1 - .45*t), 0), (r*1.12*(1 - .45*t), .05)], "leaf1", n=5, x=P(t)[0], y=P(t)[1], z=P(t)[2]) for t in (.16, .36)]); V, N, T = [], [], []
    for t, k in ((.52, 4), (.70, 4), (.85, 4), (.98, 5)):
        w0 = R.uniform(0, 6)
        for q in range(k): w = w0 + 2*pi*q/k + R.uniform(-.3, .3); d = np.array((min(cos(w), .52), R.uniform(-.35, .25), sin(w))); L = R.uniform(.46, .60); x = nrm(np.cross(d, (0, 1, 0)))*L*.19; p = P(t); o = len(V); V += [p, p + d*L*.45 + x + (0, .02, 0), p + d*L - (0, .20*L, 0), p + d*L*.45 - x + (0, .02, 0)]; N += [(d[0]*.3, 1, d[2]*.3)]*4; T += [(o, o + 1, o + 2), (o, o + 2, o + 3)]
    for s in (1, -1): V2 = np.array(V) - (0, .006*(s < 0), 0); M.append(make(V2, np.array(N, float)*s, T, ["leaf1" if (i//4) % 3 else "leaf2" for i in range(len(V))], open_=True))
    return M
def parasol():
    """The big red paper parasol of a tea garden."""
    n, R, y = 12, .92, 2.26; A = np.linspace(0, 2*pi, n + 1); M = [rod((0, 0, 0), (0, y + .10, 0), .035, "woodD", 5), pea((0, y + .11, 0), .06, "gold", 0)]; ringc = lambda r, h: [(r*sin(a), h, r*cos(a)) for a in A]; o = [(sin(a)*.35, 1, cos(a)*.35) for _ in (0, 1) for a in A]
    for r0, h0, r1, h1, c in ((0, y + .06, .34, y - .05, "red"), (.34, y - .05, .46, y - .09, "white"), (.46, y - .09, R, y - .32, "red")): M += [sheet([ringc(r0, h0), ringc(r1, h1)], c, out=o)]
    return still(M + [sheet([ringc(R, y - .32), ringc(.03, y - .02)], "coral", out=(0, -1, 0))])
def tea_bench(): return still([box(1.24, .07, .50, "red", y=.40, r=.02), quad((-.62, .25, .252), (.62, .25, .252), (.62, .40, .252), (-.62, .40, .252), (0, 0, 1), "red"), quad((-.62, .25, -.252), (.62, .25, -.252), (.62, .40, -.252), (-.62, .40, -.252), (0, 0, -1), "red"), *[m for a in (1, -1) for c in (1, -1) for m in pole(a*.48, c*.17, 0, .41, .09)], *place(open_book(.42), -.28, .475, .02, tilt=-90, turn=12), spin([(.05, 0), (.075, .05), (.07, .12)], "mintL", n=7, x=.30, y=.47, z=.05), disc(.068, .57, "leafD", n=7, x=.30, z=.05)])
def shiba():
    """The dog of the house, sitting, looking at whoever comes."""
    c, w = "woodL", "paper"; M = [ball(1, c, n=8, k=4, y=.19, z=-.05, s=(.155, .19, .18)), pea((0, .19, .055), (.105, .150, .10), w, 0), pea((0, .49, .02), (.195, .165, .165), c), ball(1, w, n=8, k=3, y=.445, z=.105, s=(.135, .090, .115)), pea((0, .480, .222), (.030, .022, .02), "ink", 0)]
    M += [pea((s*.085, .525, .160), (.024, .032, .018), "ink", 0) for s in (1, -1)] + [m for s in (1, -1) for m in pole(s*.075, .10, .0, .18, .07, w)] + [tube([(0, .12, -.20), (.02, .32, -.29), (.05, .42, -.20), (.03, .33, -.12)], (.045, .075, .055, .02), c, n=5, segs=4)]
    for s in (1, -1): M.append(make([(s*.055, .615, .05), (s*.165, .565, .04), (s*.135, .735, .02), (s*.115, .585, -.05)], [(0, .2, 1), (s, .2, .6), (s*.4, 1, .3), (0, .2, -1)], [(0, 1, 2), (1, 3, 2), (3, 0, 2)], c))
    return still(M + [spin([(.135, .325), (.140, .375)], "teal", n=9, z=.01)])
def noren():
    """Short curtain of four cloths in the entrance; its rod is the origin."""
    M = [tube([(-1.02, 0, 0), (1.02, 0, 0)], .028, "woodL", n=5, segs=1)]; w = .465
    for i in range(4): x = (i - 1.5)*(w + .012); G = [[(x + (u - .5)*w, .02 - .60*v - .012*(i % 2), .034 + .030*sin(u*6.3 + i)*v) for u in (0, .33, .67, 1)] for v in (0, 1)]; M += [sheet(G, "navy", out=(0, 0, 1)), sheet(np.array(G) - (0, 0, .012), "navy", out=(0, 0, -1))]
    return bright(still(M + [place(flat_star(.24, "white", .52, "glow"), 0, -.30, .072)] + [place(flat_star(.105, "gold", .5, "glow"), s*.70, -.30, .072) for s in (1, -1)]), .7)
def chime():
    """Wind chime: a glass bell, a clapper and a strip of paper; it hangs from the origin."""
    return still([rod((0, 0, 0), (0, -.10, 0), .008, "ink", 3), spin([(.115, -.27), (.125, -.20), (.09, -.12), (0, -.09)], "sky", "shine", 9, crease=180), rod((0, -.26, 0), (0, -.44, 0), .007, "ink", 3)] + [quad((-.05, -.74, s*.002), (.05, -.74, s*.002), (.05, -.44, s*.002), (-.05, -.44, s*.002), (0, 0, s), "pinkL") for s in (1, -1)] + [place(flat_star(.036, "red"), 0, -.60, .005)])


# ---------------------------------------------------------------- the house
CX, CZ, WX, WZ = -.30, -.75, 3.3, 2.1    # middle of the great roof and of the walls; half width and depth of the walls
EX = 1.75    # middle of the entrance
def wa():
    M = []; A, B, X0, zg = 4.60, 3.25, 2.55, 1.35; roof, yf, ys = great_roof(A, B, X0, zg, 5.02, 2.80, (WX, WZ)); at = lambda m, **k: place(m, CX, 0, CZ, **k); M += at(roof)
    # ridges with white lines: the long one, four on the corners; the ends of the long one carry a star
    x = np.linspace(-X0 - .10, X0 + .10, 9); C = np.column_stack([x, yf(np.clip(x, -X0, X0), 0*x) + .07, 0*x]); M += at(sweep(C, RIDGE, "kawara", skip=(0,)) + sweep(C, WHITE, "white", ends=False, skip=(0,)))
    for s in (1, -1): M += at(place([board(circle(.27, n=10), -.04, .07, "kawara", r=.03), place(flat_star(.19, "gold", pat="glow"), 0, 0, .075)], s*(X0 + .10), float(C[-1, 1]) + .05, 0, turn=s*90))
    t = np.linspace(0, 1, 7); X, Z = X0 + (A - X0)*t, zg + (B - zg)*t; Y = yf(X, Z) + .05
    for a in (1, -1):
        for b in (1, -1): M += at(sweep(np.column_stack([a*(X + .06*t), Y, b*(Z + .06*t)]), [(q*.70, w*.74) for q, w in RIDGE], "kawara", skip=(0,)) + [place(board(circle(.165, n=9), -.03, .06, "kawara", r=.025), a*(A + .06), float(Y[-1]) + .03, b*(B + .045), turn=math.degrees(math.atan2(a, b)))])
    # gables: plaster, a star of light, a swinging board
    for k in (1, 3):
        z = np.linspace(-zg, zg, 9); P = [(q, float(yf(X0, q)) - .06) for q in z]; low = P[0][1] - .55; P2 = [(q, float(yf(X0 - .38, q)) - .07) for q in z]; M += at(on(k, X0 - .38, [still([board([(z[0], low), (z[-1], low)] + P2[::-1], -.02, .02, "white", "plaster", .004)])[0], *place([board(grown(star(.33, .56), .06), .0, .06, "gold", "glow", r=.015), pane(star(.33, .56), .068)], 0, P[4][1] - 1.02)])) + at(on(k, X0, barge(P, .15, -.10, .04, "white")))
    # walls: plaster, boards at the foot, dark beams and posts
    x0, x1, z0, z1 = CX - WX, CX + WX, CZ - WZ, CZ + WZ; M += still([box(2*WX + .3, .18, 2*WZ + .3, "stone", "stone", CX, 0, CZ, r=.05)])
    for a, b, n, k in (((x0, z0), (x0, z1), (-1, 0, 0), 4), ((x1, z1), (x1, z0), (1, 0, 0), 4), ((x1, z0), (x0, z0), (0, 0, -1), 6)):
        o = np.array((n[0], n[2]))*1.0; q = lambda y0, y1, d, c, p="plain", kx=1, ky=1: quad((a[0] + o[0]*d, y0, a[1] + o[1]*d), (b[0] + o[0]*d, y0, b[1] + o[1]*d), (b[0] + o[0]*d, y1, b[1] + o[1]*d), (a[0] + o[0]*d, y1, a[1] + o[1]*d), n, c, p, kx, ky); led = lambda y, d, c: quad((a[0], y, a[1]), (b[0], y, b[1]), (b[0] + o[0]*d, y, b[1] + o[1]*d), (a[0] + o[0]*d, y, a[1] + o[1]*d), (0, 1, 0), c)
        M += [q(.16, .52, -.10, "woodD", "planks"), q(1.05, 2.98, 0, "white", "plaster", k, 2), q(.48, 1.06, .045, "wood", "planks", k), q(1.06, 1.14, .07, "woodD"), led(1.14, .07, "woodD"), q(2.42, 2.56, .06, "woodD")]
    # front: opening for four paper doors (one is open and shows the books), opening for the entrance
    o0, o1, e0, e1 = x0 + .10, .42, .84, 2.66; f = lambda a, b, y0, y1, k=1: quad((a, y0, z1), (b, y0, z1), (b, y1, z1), (a, y1, z1), (0, 0, 1), "white", "plaster", k); M += [f(x0, o0, .5, 2.44), f(o1, e0, .5, 2.44), f(e1, x1, .5, 2.44), f(x0, x1, 2.44, 2.98, 4), quad((x0, .16, z1 - .10), (x1, .16, z1 - .10), (x1, .52, z1 - .10), (x0, .52, z1 - .10), (0, 0, 1), "woodD", "planks")] + beam((x0, 2.49, z1 + .02), (x1, 2.49, z1 + .02), .14, .13)
    for q, z in [(x0 + .02, z1 - .02), (o1 + .10, z1), (e0 - .08, z1), (e1 + .08, z1), (x1 - .02, z1 - .02), (x0 + .02, z0 + .02), (x1 - .02, z0 + .02)]: M += pole(q, z, .16, 2.98)
    M += pole(.55, z0, .5, 2.98, .13)
    b = (o1 - o0)/4; d = lambda i, z: place(shoji(b + .05, 1.90), o0 + b*(i + .5), .52, z1 + z); M += d(0, -.07) + d(1, -.14) + d(3, -.07); m = o0 + b*2.5
    M += [quad((m - b, .52, z1 - 1), (m + b, .52, z1 - 1), (m + b, 2.46, z1 - 1), (m - b, 2.46, z1 - 1), (0, 0, 1), "sand"), place(pane(rect(b*1.8, 1.72, 0, .58), .02, "books"), m, 0, z1 - 1.0), quad((m - b, .53, z1), (m + b, .53, z1), (m + b, .53, z1 - 1), (m - b, .53, z1 - 1), (0, 1, 0), "mintL", "planks"), pea((m, 2.10, z1 - .55), (.17, .13, .17), "lamp", 0, "lamp")]
    # veranda round the corner, a stone to step up, shoes on it, posts and beam under the eaves
    V = [(-4.62, .22), (x0, .22), (x0, z1), (.44, z1), (.44, 2.32), (-4.62, 2.32)]; M += still([block(V, .38, .52, "woodL", "boards", .03)], 2.0) + beam((-4.60, .34, 2.27), (.44, .34, 2.27), .12, .06, "wood") + beam((-4.57, .34, .24), (-4.57, .34, 2.27), .12, .06, "wood")
    for q in (-4.45, -2.85, -1.25, .28): M += pole(q, 2.14, 0, .40, .15)
    for q, z in ((-4.45, 2.16), (-1.98, 2.16), (.28, 2.16), (-4.45, .36)): M += pole(q, z, 0 if z < 1 else .52, 2.45, .15)
    M += beam((-4.62, 2.46, 2.16), (.46, 2.46, 2.16)) + beam((-4.45, 2.46, .2), (-4.45, 2.46, 2.3)); M += place(still([block(round_plan(1.10, .44, .16, 2), 0, .24, "stoneD", r=.05), *[box(.10, .05, .22, "coral", x=q, y=.24, r=.02) for q in (-.12, .02)]]), m, 0, 2.62)
    # low table with a book and tea, two cushions, the dog
    M += place(still([box(.95, .06, .55, "wood", y=.26, r=.02), *[t_ for a in (1, -1) for c in (1, -1) for t_ in pole(a*.38, c*.19, 0, .27, .07)], *place(open_book(.42), .10, .325, .0, tilt=-90, turn=-8), spin([(.045, 0), (.07, .05), (.062, .11)], "white", n=7, x=-.30, y=.32, z=.06), disc(.06, .42, "leafD", n=7, x=-.30, z=.06), box(.42, .09, .40, "teal", x=-.72, r=.04), box(.42, .09, .40, "gold", x=.74, r=.04)]), -3.02, .52, 1.86) + place(shiba(), -.62, .52, 1.88, turn=-14, s=1.12)
    # entrance: stone, sliding doors, two posts, the waving roof with a star, a small pine in a pot on each side
    M += still([box(2.30, .20, 1.90, "stone", "stone", EX, 0, 2.20, r=.05), box(1.95, .20, .55, "stoneD", "stone", EX, .20, 1.62, r=.04)]); dw = (e1 - e0)/2
    for i, s in ((0, -1), (1, 1)): P = rect(dw - .12, 1.42, 0, .52); M += place(still([board(rect(dw + .03, 2.02), 0, .06, "wood", r=.008, holes=[P]), pane(P, .02, "books" if i else "glass"), *[quad((q*dw*.24 - .018, .52, .045), (q*dw*.24 + .018, .52, .045), (q*dw*.24 + .018, 1.94, .045), (q*dw*.24 - .018, 1.94, .045), (0, 0, 1), "wood") for q in (-1, 0, 1)]]), EX + s*dw/2, .42, z1 - (.06 if i else .13))
    wr, kf = wave_roof(1.72, 1.1, 3.22, 3.72, 2.72); M += place(wr, EX) + [m_ for s in (1, -1) for m_ in pole(EX + s*1.12, 2.80, .19, 2.80, .19)] + beam((EX - 1.33, 2.70, 2.80), (EX + 1.33, 2.70, 2.80), .17, .17); X = np.linspace(-1.24, 1.24, 9); M += place(bright(still([board([(-1.24, 2.74), (1.24, 2.74)] + [(q, float(kf(q)) - .16) for q in X[::-1]], -.02, .02, "white", "plaster", .004)] + place(puffy(.27, .08, "gold", "glow", both_=False), 0, 3.12, .02) + [place(board(leaf(.36, .085, 5), 0, .05, "mint", r=.015), s*.32, 3.02, .02, lean=-s*72) for s in (1, -1)]), .72), EX, 0, 2.90)
    z = np.linspace(1.10, 3.28, 4); M += place(sweep(np.column_stack([0*z, 0*z + 3.72 + .05, z]), [(q*.72, w*.72) for q, w in RIDGE], "kawara", skip=(0,)) + [place(board(circle(.17, n=9), 0, .07, "kawara", r=.02), 0, 3.82, 3.27), place(flat_star(.12, "gold", pat="glow"), 0, 3.82, 3.345)], EX) + place(potted_pine(1), EX - 1.52, 0, 3.12, turn=20) + place(potted_pine(4), EX + 1.52, 0, 3.12, turn=-150)
    # left: round window with paper, the pine before it
    M += place(on(3, -x0, still([frame(circle(.72, n=16), .12, .10, "woodD", .02), pane(circle(.72, n=16), .03, "shoji"), *[place(board(rect(.05, 1.40, 0, -.70), .04, .075, "woodD", r=.004), lean=a) for a in (32, -32)]])), 0, 1.72, -1.42) + place(pine(), -4.72, 0, -1.70)
    # right: a long window with bars; bamboo; parasol and bench
    M += place(on(1, x1, paper_window(1.9, .80, 1, bars=6)), 0, 1.32, -.60)
    for i, (a, c, h, l) in enumerate(((4.64, -3.35, 2.95, (.02, -.10)), (4.76, -2.65, 3.5, (.08, .0)), (4.68, -1.95, 2.8, (.08, .16)))): M += place(bamboo(h, l, i + 4), a, 0, c)
    M += place(parasol(), 4.14, 0, 2.50, tilt=4, lean=-2) + place(tea_bench(), 4.08, 0, 2.98, turn=-14)
    # behind: a paper window, a small door, persimmons on their strings, wood for the bath, a barrel, a chimney
    bk = lambda m, x, y=0: place(on(2, -z0, m), x, y, 0); M += bk(paper_window(1.9, .95, 2), -1.85, 1.24) + bk(shoji(.98, 1.92, .9, "woodD"), 1.72, .50) + bk(still([box(1.3, .30, .5, "stoneD", "stone", z=.27, r=.04)]), 1.72) + [rod((.05, 2.58, z0 - .42), (1.05, 2.58, z0 - .42), .025, "woodL", 4)]
    for i in range(3): q = .22 + i*.30; M.append(rod((q, 2.58, z0 - .42), (q, 1.50 + .08*(i % 2), z0 - .42), .010, "paper", 3)); M += [pea((q + .01*(j % 2), 2.32 - .27*j, z0 - .42), (.098, .090, .098), "coral" if (i + j) % 3 else "gold", 0) for j in range(3)]
    logs = [(.02 + .21*i + .105*(j % 2), .11 + .185*j) for j in range(3) for i in range(5 - (j % 2))]; M += place(on(2, 0, still([spin([(.10, -.42), (.10, 0), (0, 0)], "wood" if k % 3 else "bark", n=6) if False else place(spin([(.10, -.42), (.10, 0)], "bark", n=6), 0, 0, 0, tilt=90) for k in range(0)])), 0, 0, 0) if False else []
    for k, (a, c) in enumerate(logs): M += still([place(spin([(.102, 0), (.102, .44)], "bark", n=6), -.55 - a, c, z0 - .62, tilt=90) if c > .6 or a < .1 else None, make([(-.55 - a + .102*sin(q), c + .102*cos(q), z0 - .625) for q in np.linspace(0, 2*pi, 7)[:-1]], [(0, 0, -1)]*6, [(0, i, i + 1) for i in range(1, 5)], "woodL" if k % 3 else "peach")])
    M += still([spin([(.24, 0), (.30, .20), (.30, .46), (.25, .66), (.21, .66), (.21, .60)], "wood", "planks", n=9, x=2.72, z=z0 - .36, crease=60), disc(.22, .60, "water", "water", n=9, x=2.72, z=z0 - .36), spin([(.292, .14), (.312, .17), (.312, .21)], "gold", n=9, x=2.72, z=z0 - .36), spin([(.312, .45), (.300, .49)], "gold", n=9, x=2.72, z=z0 - .36)])
    M += place(still([box(.62, 1.0, .62, "white", "plaster", r=.02), box(.78, .12, .78, "kawara", y=1.0, r=.03, under=True), *pole(0, 0, 1.1, 1.36, .40), box(.66, .09, .66, "kawara", y=1.34, r=.03, under=True)]), 1.75, 3.55, -2.30)
    # small storey on the ridge, its paper windows shine at night; the cushion; the daruma
    sx = CX - .45; M += [quad((sx + a*1.12, 3.85, CZ + c*.72), (sx + b_*1.12, 3.85, CZ + d_*.72), (sx + b_*1.12, 5.26, CZ + d_*.72), (sx + a*1.12, 5.26, CZ + c*.72), n, "white", "plaster") for a, c, b_, d_, n in ((-1, 1, 1, 1, (0, 0, 1)), (1, 1, 1, -1, (1, 0, 0)), (1, -1, -1, -1, (0, 0, -1)), (-1, -1, -1, 1, (-1, 0, 0)))] + still([box(2.72, .13, 1.92, "woodD", x=sx, y=5.24, z=CZ, r=.02, under=True), box(2.86, .10, 2.06, "wood", x=sx, y=5.36, z=CZ, r=.03, under=True)])
    for a in (1, -1):
        for c in (1, -1): M += pole(sx + a*1.09, CZ + c*.69, 4.1, 5.26, .15)
    for k in (0, 2): M += place(on(k, .72, paper_window(1.74, .62, 3)), sx, 4.52, CZ)
    for k in (1, 3): M += place(on(k, 1.12, paper_window(.80, .62, 1)), sx, 4.52, CZ)
    M += place(still([spin([(.95, 0), (1.16, .07), (1.14, .19), (.80, .26)], "plum", n=17, crease=180)]), sx, 5.45, CZ, s=(1.10, 1, .86)) + place(daruma(), sx, 5.62, CZ, turn=-10, lean=2)
    # garden before the veranda, stones from the path to both doors
    M += place(stone_lantern(), -4.42, 0, 3.42, turn=20) + [dome_bush(-3.62, 3.62, .42, .60, "leaf3", 2), dome_bush(-3.02, 3.84, .30, .42, "blossom", 5), dome_bush(-4.80, 2.78, .28, .42, "leaf1", 7)] + still([place(block(ring_plan(r, 7), 0, .06, "stone", r=.03), q, 0, w, turn=a) for q, w, r, a in ((-1.05, 3.30, .30, 10), (-.55, 3.80, .28, 40), (.30, 3.72, .32, 0), (1.05, 3.50, .27, 25))])
    return M

def together(main, move):
    """Shades the house and its moving parts in one light, then takes them apart again. move: {name: (meshes, place)} -> {name: mesh}"""
    P = [dense(join(main))] + [dense(join(place(m, *p))) for m, p in move.values()]; a = shaded(P); out, o = {}, 0
    for name, p in zip(["main", *move], P):
        k = len(p["p"]); t = a["t"]; t = t[(t[:, 0] >= o) & (t[:, 0] < o + k)] - o; m = {q: a[q][o:o + k].copy() for q in ("p", "n", "c", "uv", "open", "step", "hold")}; m["t"] = t; o += k
        if name in move: m["p"] = m["p"] - np.array(move[name][1])
        out[name] = m
    return out
if __name__ == "__main__":
    move = {"wa__noren": (noren(), (EX, 2.52, 2.98)), "wa__chime": (chime(), (-3.2, 2.42, 2.30))}; m = together(wa(), move); main = m.pop("main"); m = {"wa": main, **m}
    write(os.path.join(HERE, "..", "out", "wa.glb"), m, {"wa": {"lamps": [[-.75, 6.9, -1.6, 1.35], [-2.3, 1.6, 2.1, .9], [-4.42, 1.1, 3.42, .45], [-3.7, 1.7, -1.42, .6]], "smoke": [1.75, 5.1, -2.30], "top": round(float(main["p"][:, 1].max()), 2)},
        "wa__noren": {"at": list(move["wa__noren"][1]), "sway": ["x", 5, 3.6]}, "wa__chime": {"at": list(move["wa__chime"][1]), "sway": ["z", 9, 2.4]}})
