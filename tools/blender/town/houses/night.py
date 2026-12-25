# 深夜の自習室: a plump little house that goes to bed late. It wears a night cap whose tip hangs over with a big gold star; the brim of the cap is a ring of clouds, and in the clouds sits
# a crescent moon with a sleeping owl. Two round windows with half closed lids look sleepily over flower boxes that are its rosy cheeks; between them a round door with a star.
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "common")); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from town import *
from wa import clump, still, puffy, pea, flat_star, quad, pole, beam, together


# ---------------------------------------------------------------- the round wall
WALL = [(1.99, .24), (2.08, .60), (2.12, 1.00), (2.12, 1.70), (2.07, 2.30), (1.97, 3.0)]
def R(y): return float(np.interp(y, [q[1] for q in WALL], [q[0] for q in WALL]))
def at(az, M, y=0, r=None, x=0, tilt=0):
    """Put things on the round wall: az = degrees from the front to the right."""
    a = rad(az); r = R(y) if r is None else r; return place(flatten(M), sin(a)*r + cos(a)*x, y, cos(a)*r - sin(a)*x, turn=az, tilt=tilt)
def hoop(P, t=.11, z0=-.22, z=.10, col="white", pat="plain", deep=.10):
    """A plump frame round an outline: six triangles for every point of it."""
    O = [np.array(q) for q in (grown(P, t), grown(P, t*.86), grown(P, t*.14), grown(P, 0))]; Z = (z0, z - .015, z, z - deep); G = np.array([[(x, y, h) for x, y in q] for q, h in zip(O, Z)]); m = np.array(O[3]); e = nrm(m - m.mean(0)); f = lambda a, b: np.column_stack([e*a, np.full(len(e), b)]); return bright([sheet(G, col, pat, out=np.vstack([f(1, .05), f(.6, .8), f(-.3, .95), f(-.9, .4)]), close=True)], .5)
def deep_frame(P, t=.11, z0=-.22, z=.10, col="white"): return hoop(P, t, z0, z, col)
def flowers(w, cols, y=0, z=.13, n=5, box_="white", seed=1):
    """A small flower box: a third of the triangles of planter()."""
    Q = np.random.RandomState(seed); return [box(w, .18, .22, box_, y=y, z=z, r=.03, under=True), fluffy([((q*w*.32, y + .20 + .03*(q == 0), z), (w*.24, .13, .14)) for q in (-1, 0, 1)], "mint", seed, 1, ground=y + .12)] + [place(small_bloom(cols[i % len(cols)]), w*((i + .5)/n - .5)*.9, y + .28 + .05*(i % 2), z + .13, turn=Q.uniform(-20, 20), tilt=-22, lean=Q.uniform(0, 72), s=.075) for i in range(n)]
def bars(P, w, h, col="white"): return [board(rect(.05, h, 0, -h/2), .0, .05, col, r=.01), board(rect(w, .05, 0, -.025), .0, .055, col, r=.01)]
def lid(r, out=.34, drop=.10, col="plum"):
    """The half closed lid over a round window (its middle at (0, 0)): a quarter of a ball with a pale seam."""
    G = []; A = np.linspace(0, pi, 11)
    for f in np.linspace(0, 1, 5): t = f*pi/2; G.append([(r*cos(a)*1.0, drop + (r - drop)*sin(a)*cos(t)*1.0, .05 + (sin(t)*out)*sin(a)**.55) for a in A])
    G = np.array(G); e = G[-1]; M = [sheet(G, col, "plain", out=(0, .6, 1)), sheet([e, e*(1, 1, .0) + (0, 0, .03)], col, out=(0, -1, 0)), tube(e[1:-1:1], .038, "white", n=4, segs=8)]; return bright(M, .6)


# ---------------------------------------------------------------- the night cap
TO = 62; D = np.array((sin(rad(TO)), 0, cos(rad(TO))))
SPINE = [(0, 2.92), (-.06, 3.9), (-.10, 4.9), (.02, 5.85), (.42, 6.70), (1.10, 7.10), (1.80, 6.86), (2.22, 6.22), (2.34, 5.72)]; WIDE = [2.30, 1.90, 1.46, 1.08, .77, .53, .34, .19, .08]
def cap(n=18, segs=22):
    C = curve([D*a + (0, b, 0) for a, b in SPINE], segs); u = np.linspace(0, 1, segs + 1); r = curve([(w, 0, 0) for w in WIDE], segs)[:, 0]; T = nrm(np.gradient(C, axis=0)); side = np.array((D[2], 0, -D[0])); U = nrm(np.cross(np.tile(side, (len(C), 1)), T)); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]); A = np.linspace(0, 2*pi, n + 1); G = []; NN = []
    for i in range(len(C)):
        fold = .018*np.sin(A*5 + L[i]*2.0)*smooth(.02, .3, u[i]) + (.05*sin(L[i]*7)*smooth(3.0, 4.2, L[i])*(1 - smooth(5.8, 6.6, L[i]))); q = r[i]*(1 + fold); d = np.outer(np.cos(A), side) + np.outer(np.sin(A), U[i]); G.append(C[i] + d*q[:, None]); NN.append(d)
    G, NN = np.array(G), np.array(NN); full = sheet(G, "plum", "tiles", out=NN); N = full["n"].reshape(G.shape); N[:, 0] = N[:, -1] = nrm(N[:, 0] + N[:, -1]); UV = np.stack([np.tile(np.linspace(0, .31*round(2*pi*2.0/.31), n + 1), (len(C), 1)), np.repeat(L[:, None], n + 1, 1)], 2); M = []; band = [0, 1, 6, 8, 12, 14, 17, 19, segs]
    for k, (a, b) in enumerate(zip(band[:-1], band[1:])): m = sheet(G[a:b + 1], "white" if k == 0 else "navy" if k % 2 == 0 else "plum", "tiles", uv=UV[a:b + 1].reshape(-1, 2), out=NN[a:b + 1]); m["n"] = N[a:b + 1].reshape(-1, 3); M.append(m)
    return M, (C, r, U, side, L)
def on_cap(S, l, az, M, lift=0.0, spin_=0):
    """Put a thing on the cap: l = way from the brim along the cap, az = degrees seen from the front to the right."""
    C, r, U, side, L = S; i = np.array([np.interp(l, L, C[:, k]) for k in range(3)]); q = np.interp(l, L, r); h = np.array((sin(rad(az)), 0, cos(rad(az)))); u = nrm(np.array([np.interp(l, L, U[:, k]) for k in range(3)])); t = nrm(np.cross(u, side)); d = nrm(h - t*(h @ t)); g = (np.interp(l + .1, L, r) - np.interp(l - .1, L, r))/.2; n = nrm(d - t*g); p = i + d*(q + lift)
    return place(flatten(M), *p, turn=math.degrees(math.atan2(n[0], n[2])), tilt=-math.degrees(math.asin(np.clip(n[1], -1, 1))))
def flat_pip(r, d=.05): P = star(r, .54); return [make([(x, y, 0) for x, y in P] + [(0, 0, d)], [(x*2, y*2, .8) for x, y in P] + [(0, 0, 1)], [(i, (i + 1) % 10, 10) for i in range(10)], "gold", "glow")]    # ten triangles, for a thing that lies flat on something
def pip(r, d=.05, col="gold", pat="glow"):
    """A small raised star: 30 triangles."""
    P = star(r, .54); u = [nrm(np.array((x, y, 0.))) for x, y in P]; return [make([(x, y, d*.3) for x, y in P] + [(0, 0, d)] + [(x, y, -.05) for x, y in P], [tuple(q*.55 + (0, 0, .8)) for q in u] + [(0, 0, 1)] + [tuple(q) for q in u], [r_ for i in range(10) for j in [(i + 1) % 10] for r_ in ((i, j, 10), (i, j, 11 + j), (i, 11 + j, 11 + i))], col, pat)]
def puffs(B, col="white", n=12, k=5, hide=None, whole=None, seed=1):
    """Round clouds that lie in each other; what is hidden inside is left out."""
    Q = np.random.RandomState(seed); M = []; B = [(np.array(c, float), np.ones(3)*np.asarray(r, float)) for c, r in B]
    for i, (c, r) in enumerate(B):
        m = ball(1.0, col, "fluff", n=n, k=k); u = m["p"]; T = turn_matrix(Q.uniform(0, 360), Q.uniform(-25, 25), Q.uniform(-25, 25)); u = u @ T.T; P = c + u*r; gone = np.zeros(len(P), bool)
        for j, (d, q) in enumerate(B):
            if j != i: gone |= (((P - d)/(q*.97))**2).sum(1) < 1
        if hide is not None: gone |= hide(P)
        t = m["t"][~gone[m["t"]].all(1)]; use = np.unique(t); ix = np.full(len(P), -1); ix[use] = np.arange(len(use)); nn = nrm(u/r); nn = nrm(nn*.8 + nrm((P - np.array(whole[0]))/np.array(whole[1]))*.2) if whole else nn
        if len(use): M.append(make(P[use], nn[use], ix[t], col, "plain", Q.rand(), uv=np.zeros((len(use), 2)), step=99, hold=.8))
    return M
def brim(B, core, phi=(-116, 94), rows=8):
    """Clouds that melt into each other: one skin over a ring of balls [(way round in degrees, out, up, size, height), ...]; no cut edges, and the light runs softly from one puff to the next."""
    rc, yc = core; A = [b[0] for b in B]; k = len(B); cut = [A[i] + ((A[(i + 1) % k] - A[i]) % 360)*B[i][3]/(B[i][3] + B[(i + 1) % k][3]) for i in range(k)]; th = []
    for i in range(k): a, b = cut[i - 1], cut[i]; b = a + (b - a) % 360; m = max(4, round((b - a)/3.9)); th += [a + (b - a)*q/m for q in range(m)]
    C = np.array([(sin(rad(a))*(rc + o), yc + u, cos(rad(a))*(rc + o)) for a, o, u, _, _ in B]); S = np.array([(q, h, q) for *_, q, h in B])
    def far(t, p):
        t, p = np.broadcast_arrays(np.radians(t), np.radians(p)); O = np.stack([np.sin(t)*rc, 0*t + yc, np.cos(t)*rc], -1); D = np.stack([np.sin(t)*np.cos(p), np.sin(p), np.cos(t)*np.cos(p)], -1); a = (O[..., None, :] - C)/S; d = D[..., None, :]/S; qa, qb, qc = (d*d).sum(-1), (a*d).sum(-1), (a*a).sum(-1) - 1; w = qb*qb - qa*qc; r = np.where(w > 0, (-qb + np.sqrt(np.maximum(w, 0)))/qa, 0); K = 16.0; return O + D*(np.log(np.exp(K*np.maximum(r, 0)).sum(-1))/K)[..., None]
    T, F = np.meshgrid(np.array(th + th[:1]), np.linspace(*phi, rows)); P = far(T, F); e = .6; n = nrm(np.cross(far(T, F + e) - far(T, F - e), far(T + e, F) - far(T - e, F))); out = np.stack([np.sin(np.radians(T))*np.cos(np.radians(F)), np.sin(np.radians(F)), np.cos(np.radians(T))*np.cos(np.radians(F))], -1); n = np.where((n*out).sum(-1, keepdims=True) < 0, -n, n); m = sheet(P, "white", out=n); m["n"] = nrm(n*.86 + out*.14).reshape(-1, 3); return still(bright([m], .66))
def clouds():
    """The brim: big and small puffs in turn, no two alike."""
    B = []; a = 0
    for w, o, u, r, h in ((34, .06, .06, .62, .55), (24, -.02, -.08, .43, .38), (31, .05, .03, .56, .50), (36, .03, .10, .64, .58), (22, .02, -.10, .42, .36), (33, .06, .02, .60, .52), (26, -.02, .06, .47, .44), (36, .05, .04, .64, .54), (23, .0, -.08, .43, .37), (35, .05, .08, .62, .57), (30, .02, -.02, .52, .46), (30, .04, .05, .56, .52)): B.append((a + w/2 - 12, o, u, r, h)); a += w
    return brim(B, (2.08, 2.98))


# ---------------------------------------------------------------- moon and owl
def crescent(r=1.0, w=.42, a0=-215, a1=35, thick=.62, n=9, segs=16):
    """A plump crescent moon, its middle at the origin, looking toward +z; a0 .. a1 the way of the horns in degrees."""
    s = np.linspace(0, 1, segs + 1); a = np.radians(a0 + (a1 - a0)*s); h = np.maximum(w*np.sin(pi*s)**.85, .025); c = np.column_stack([np.cos(a)*(r - h), np.sin(a)*(r - h), 0*s]); T = nrm(np.gradient(c, axis=0)); e = np.column_stack([np.cos(a), np.sin(a), 0*a]); A = np.linspace(0, 2*pi, n + 1); G = np.array([[c[i] + e[i]*h[i]*cos(q) + np.array((0, 0, h[i]*thick*sin(q))) for q in A] for i in range(segs + 1)]); out = np.array([[e[i]*cos(q)*thick + np.array((0, 0, sin(q))) for q in A] for i in range(segs + 1)]); m = sheet(G, "yellow", "glow", out=out); m["n"] = nrm(out.reshape(-1, 3)); return m
def owl():
    """Asleep, with a night cap of its own; its foot at the origin."""
    c = "peri"; g = "glow"; o = lambda r, x, y, z, sc, col, n=9, k=5, pat="plain": ball(r, col, pat, x=x, y=y, z=z, n=n, k=k, s=sc); M = [o(.25, 0, .27, 0, (1, 1.16, .9), c, 10, 5, g), o(.17, 0, .25, .115, (1.02, 1.2, .90), "paper", 10, 4, "glow"), o(.225, 0, .56, .01, (1.02, .86, .88), c, 10, 5, g)]
    M += [o(.1, s*.095, .555, .13, (1.05, 1.05, .85), "paper", 7, 3, "glow") for s in (1, -1)] + [tube([(s*.095 + q*.06, .565 - .036*(1 - q*q), .222 - .014*q*q) for q in (-1, 0, 1)], .015, "ink", n=3, segs=3, ends=False) for s in (1, -1)] + [pea((0, .505, .215), (.036, .050, .045), "gold", 0, "glow")]
    M += [place(o(.17, 0, 0, 0, (.42, 1.1, .85), "grape", 6, 3), s*.235, .28, -.01, lean=s*12) for s in (1, -1)] + [pea((s*.08, .0, .16), (.065, .04, .075), "gold", 0, "glow") for s in (1, -1)]
    M += [place([spin([(.185, 0), (.15, .11), (.10, .20), (.05, .27)], "navy", n=8, crease=180), spin([(.19, -.03), (.215, .0), (.18, .05)], "white", n=9, crease=180)], .02, .665, .0, lean=-14), tube([(.075, .91, 0), (.13, .97, .0), (.22, .93, .02), (.26, .84, .03)], (.055, .04, .025, .015), "navy", n=5, segs=4), pea((.262, .80, .03), .06, "gold", 0, "glow")]
    return still(M)


# ---------------------------------------------------------------- the house
MOON = (-.92, 4.60, 2.12)
def slipper(): return [ball(.075, "rose", n=7, k=3, y=.03, s=(1, .5, 2.0)), ball(.08, "white", n=7, k=3, y=.05, z=.06, s=(1, .85, 1.15))]
def books(seed=1, n=4):
    Q = np.random.RandomState(seed); y = 0; M = []
    for i in range(n): h = .065 + .02*(i % 2); c = ("teal", "gold", "rose", "peri", "mint")[(i + seed) % 5]; M += place([box(.34, h, .25, c, r=.012), box(.32, h*.66, .012, "paper", y=h*.17, z=.124, r=.003)], 0, y, 0, turn=Q.uniform(-16, 16)); y += h
    return M
def mug(col="rose"): return [spin([(.055, 0), (.068, .02), (.072, .13), (.058, .13), (.055, .09), (0, .09)], col, n=7), tube([(.065, .105, 0), (.115, .095, 0), (.11, .045, 0), (.062, .035, 0)], .013, col, n=4, segs=5, ends=False)]
def moonflower(s=1.0, h=.42, col="paper"):
    """A white flower that opens at night and shines a little."""
    P = star(.15, .62, a0=90); return place([tube([(0, 0, 0), (.02, h*.5, .01), (0, h, .03)], .012, "leafD", n=3, segs=2, ends=False), place(make([(x, y, .05) for x, y in P] + [(0, 0, -.05)], [(x*.5, y*.5, 1) for x, y in P] + [(0, 0, 1)], [(i, (i + 1) % 10, 10) for i in range(10)], [col]*10 + ["gold"], "glow", open_=True), 0, h + .01, .04, tilt=-34), pea((0, .06, .02), (.10, .05, .07), "leafD", 0)], s=s)
def horn(C, r, bands, n=11, pat="tiles"):
    """A bent cone in bands of colour [(first ring, last ring, colour), ...] without gaps between them."""
    k = len(C) - 1; m = tube(C, r, "plum", pat, n=n, segs=k, ends=False); I = np.arange((k + 1)*(n + 1)).reshape(k + 1, -1); out = []
    for a, b, col in bands: g = I[a:b + 1]; ids = g.ravel(); q = {x: m[x][ids].copy() for x in ("p", "n", "c", "uv", "open", "step", "hold")}; J = np.arange(len(ids)).reshape(g.shape); w, x, y, z = J[:-1, :-1].ravel(), J[:-1, 1:].ravel(), J[1:, :-1].ravel(), J[1:, 1:].ravel(); out.append(make(q["p"], q["n"], np.vstack([np.stack([w, x, z], 1), np.stack([w, z, y], 1)]), col, pat, uv=q["uv"]))
    return out
def star5(r=.21, d=.09, col="lamp", pat="lamp", k=.56):
    """A plump star with few points, 60 triangles; it looks toward +z."""
    P = star(r, k); u = [nrm(np.array((x, y, 0.))) for x, y in P]; return [make([(x, y, 0) for x, y in P] + [(x*.62, y*.62, s*d*.85) for x, y in P] + [(0, 0, s*d)], [tuple(q*.9 + (0, 0, s*.4)) for q in u] + [tuple(q*.4 + (0, 0, s)) for q in u] + [(0, 0, s)], [t for i in range(10) for j in [(i + 1) % 10] for t in ((i, j, 10 + j), (i, 10 + j, 10 + i), (10 + i, 10 + j, 20))], col, pat) for s in (1, -1)]
def little():
    """The small round house beside the big one, with a little cap of its own; its foot at the origin, it leans to +x."""
    P = [(0, 1.62, 0), (.02, 2.0, 0), (.12, 2.38, 0), (.32, 2.62, 0), (.52, 2.52, 0)]; w = np.array([(.86, 0, 0), (.60, 0, 0), (.34, 0, 0), (.17, 0, 0), (.06, 0, 0)]); C = curve(P, 10); r = curve(w, 10)[:, 0]; c = horn(C, r, ((0, 4, "plum"), (4, 6, "navy"), (6, 10, "plum")))
    W = [hoop(circle(.25, n=12), .08, -.06, .07), pane(circle(.25, n=12), .02), board(rect(.045, .5, 0, -.25), 0, .05, "white", r=.01)]
    return [spin([(.80, 0), (.80, .18), (.70, .22)], "stone", "stone", 14), spin([(.69, .2), (.72, .7), (.68, 1.66)], "pinkL", "plaster", 14, crease=180), spin([(.84, 1.60), (.89, 1.66), (.80, 1.72)], "white", n=14, crease=180), disc(.84, 1.605, "white", n=14)][:3] + c + [ball(.13, "white", "fluff", x=.55, y=2.42, n=8, k=4), *place(W, sin(rad(38))*.69, 1.05, cos(rad(38))*.69, turn=38), *place(W, sin(rad(142))*.69, 1.05, cos(rad(142))*.69, turn=142)]
def chimney():
    """A crooked chimney of round stones; its foot at the origin."""
    C = [(0, 0, 0), (-.12, 1.2, 0), (.05, 2.4, 0), (.24, 3.4, 0), (.08, 4.35, 0), (.30, 5.05, 0)]; return [tube(C, (.50, .44, .40, .38, .35, .34), "pinkL", "brick", n=11, segs=9, ends=False), *place([spin([(.32, -.08), (.46, .0), (.48, .09), (.42, .17), (.27, .18), (.26, -.05)], "white", n=11), spin([(.23, .1), (.25, .36), (.18, .38), (.16, .2)], "rose", n=9)], .30, 5.02, 0, lean=-12)]
def star_lamp(h=.78):
    """A shining star on a short post beside the path."""
    return [spin([(.10, 0), (.09, .05), (.035, .10), (.03, h - .12), (.075, h - .10), (.06, h - .04), (0, h - .03)], "gold", "glow", n=7, crease=60), *place(star5(.24, .10), 0, h + .13, 0)]
def bench():
    """A bench with a pillow, a blanket, a mug and books: somebody only went in to fetch the next book. Foot at the origin, it looks toward +z."""
    M = [box(1.30, .08, .42, "white", "boards", y=.38, r=.03, under=True), *(m for s in (-1, 1) for m in pole(s*.52, 0, 0, .39, .10, "white")), box(1.30, .30, .06, "white", "boards", y=.58, z=-.20, r=.025), *(m for s in (-1, 1) for m in pole(s*.55, -.21, .4, .9, .06, "white"))]
    return M + [place(ball(.2, "pinkL", "plain", n=8, k=4, s=(1.0, .82, .36)), -.42, .62, -.05, tilt=-16, lean=8), *place(books(2, 3), .40, .46, .02), *place(mug("navy"), .10, .46, .06), sheet([[(-.05 + u*.34 - .30, y, z) for u in (0, .5, 1)] for y, z in ((.475, -.1), (.478, .22), (.30, .245), (.16, .235))], "peri", "dots", out=(0, .5, 1))]
def parts():
    M = []; add = lambda n, *m: M.append((n, flatten(m))); gap = dict(a0=22, a1=338)    # the wall is open behind the door
    add("wall", spin([(2.34, 0), (2.34, .16), (2.28, .24), (2.02, .24)], "stone", "stone", 24), still([spin([q for q in WALL if q[1] <= 1.0], "grape", "planks", 24, crease=180, **gap), spin([(2.12, 1.05), (2.12, 1.70)], "lilac", "plaster", 24, crease=180, **gap), spin([(2.12, 1.70), (2.12, 1.98), (2.07, 2.40), (1.97, 3.0)], "lilac", "plaster", 26, crease=180)]), spin([(2.13, .96), (2.19, .98), (2.19, 1.07), (2.12, 1.10)], "white", n=24, crease=180, **gap))
    c, S = cap(); add("cap", c); add("clouds", clouds())
    add("pips", [on_cap(S, l, a, flat_pip(s*1.08), .016) for l, a, s in ((1.02, 86, .23), (1.15, 122, .19), (1.2, 170, .23), (1.05, -150, .21), (2.55, 8, .20), (2.6, 100, .21), (2.7, -125, .21), (2.75, -60, .22), (3.55, 10, .17), (3.7, -90, .19), (4.5, -30, .14), (5.0, -100, .13))])
    P = soft(star(.54, .60), .06, 1); Q = star(.50, .62); add("star windows", on_cap(S, 1.50, 38, [hoop(P, .12, -.24, .13), pane(P, .03)]), on_cap(S, 1.78, 150, [hoop(Q, .12, -.24, .13), pane(Q, .03)]))
    for s in (-1, 1): P = circle(.54, n=18); add("eye", at(s*42, [deep_frame(P, .12), pane(P, .02), *bars(P, 1.08, 1.08), *lid(.68, .38, .13)], 1.84), at(s*42, flowers(.98, ("pink", "rose", "pinkL"), 0, .12, 5, "white", 3 + s), 1.02))
    # the round door in its short tunnel
    P = [(x, max(y, -.80)) for x, y in circle(.84, n=30)]; q = star(.33, .60); g = grown(P, .055); add("door", place([hoop(P, .20, 1.70, 2.50, "white", deep=.30), hoop(grown(P, .19), .07, 2.30, 2.47, "gold", "glow", deep=.06), *bright(board(P, 2.14, 2.24, "navy", "planks", .02, holes=[grown(q, .03)])), pane(star(.38, .6), 2.17), hoop(q, .075, 2.20, 2.30, deep=.10), spin([(.0, 0), (.05, .015), (.06, .06), (.04, .10), (0, .11)], "gold", "glow", 7, .58, -.08, 2.24)], 0, 1.06, 0))
    half = lambda r, z: [(r*sin(t), z + r*.52*cos(t)) for t in np.linspace(-pi/2, pi/2, 9)]; add("steps", still([block(half(1.32, 2.28), 0, .12, "stone", "stone"), block(half(1.02, 2.26), .10, .225, "stone", "stone"), place(make([(x, .0, y) for x, y in soft(rect(1.0, .21), .10, 2)], [(0, 1, 0)]*12, [(0, i, i + 1) for i in range(1, 11)], "rose", open_=True), 0, .243, 2.51)]), place(slipper(), .24, .243, 2.64, turn=172), place(slipper(), .42, .243, 2.61, turn=188))
    add("little", place(little(), 2.24, 0, -.78, turn=20)); add("chimney", place(chimney(), sin(rad(-137))*2.30, 0, cos(rad(-137))*2.30, turn=-133))
    # the side toward the town: a high window full of books; behind the house another one under an awning
    P = arch(.90, 1.40, n=7); add("book windows", [at(a, [deep_frame(P, .11, -.20, .09), pane(P, .02, "books"), board(rect(.045, 1.38), 0, .055, "white", r=.01), board(rect(.88, .045, 0, .62), 0, .05, "white", r=.01), box(1.2, .07, .22, "white", y=-.11, z=.07, r=.02, under=True)], 1.14) for a in (-98, 176)], at(176, awning(1.24, "navy", 1.62, .50, .30, 4), 1.14))
    add("bench", at(-100, place(bench(), 0, 0, .24), 0, 2.36)); add("lamp", [place(star_lamp(), q*1.42, 0, 2.70, turn=q*8) for q in (-1, 1)])
    add("flowers", [place(moonflower(1.45, h), x, 0, z, turn=t) for x, z, h, t in ((2.02, 1.80, .34, 40), (-2.70, .72, .34, -60), (.98, -2.36, .42, 160))])
    add("bushes", clump([((2.36, .16, 1.16), (.30, .28, .28)), ((2.62, .12, .86), (.22, .22, .22))], "sage", 3, -.03), clump([((.56, .18, -2.38), (.32, .30, .25))], "mint", 5, -.03))
    add("moon", place([crescent(1.26, .46, -228, 22, segs=17), *place(owl(), .06, -.47, .16, lean=3, turn=9, s=1.52)], *MOON, turn=-7, tilt=-10)); night.S = S
    return M
def night(): return [m for _, m in parts()]
if __name__ == "__main__":
    M = night(); T = tuple(night.S[0][-1]); m = [*place(puffy(.66, .20, "gold", "glow"), 0, -.86, 0, turn=-18), tube([(0, .05, 0), (0, -.24, 0)], .035, "gold", "glow", n=5, segs=1)]
    m = together(M, {"night__star": (m, T)}); main = m.pop("main"); P = np.vstack([main["p"], m["night__star"]["p"] + T]); print("min", P.min(0).round(2), "max", P.max(0).round(2))
    write(os.path.join(HERE, "..", "out", "night.glb"), {"night": main, **m}, {"night": {"lamps": [[T[0], T[1] - .86, T[2], 1.1], [MOON[0], MOON[1], MOON[2] + .2, 1.3], [-1.42, .92, 2.75, .45], [1.42, .92, 2.75, .45], [sin(rad(-98))*2.4, 1.8, cos(rad(-98))*2.4, .7], [0, 1.2, 2.7, .6]], "smoke": [-1.53, 5.6, -1.76], "top": round(float(P[:, 1].max()), 2)}, "night__star": {"at": [round(float(v), 3) for v in T], "sway": ["z", 6, 3.4]}})
