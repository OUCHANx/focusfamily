# 温室: a bell of glass full of leaves. A palm has grown out of the top, a giant dotted watering can on the brick shed waters the garden. The leaves lie as shapes on the panes: by day they stand behind the glass,
# at night they are dark against the warm light.
from akit import *

# ---------------------------------------------------------------- glass forms: a line (how far out, how high) goes round a middle or along the ground
class Bell:
    def __init__(s, way, cx=0, cz=0): s.c = curve(way, 60); s.l = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(s.c, axis=0), axis=1))]); s.cx, s.cz = cx, cz; s.long = s.l[-1]
    def ro(s, t): return np.interp(t, s.l, s.c[:, 0]), np.interp(t, s.l, s.c[:, 1])
    def out(s, t): (a, b), (c, d) = s.ro(np.maximum(t - .03, 0)), s.ro(np.minimum(t + .03, s.long)); x, y = c - a, d - b; q = np.hypot(x, y); return y/q, -x/q
    def at(s, u, t, off=0.0):
        """u in degrees round the middle, t in metres along the line"""
        u, t = np.broadcast_arrays(np.asarray(u, float), np.asarray(t, float)); r, y = s.ro(t); nr, ny = s.out(t); a = np.radians(u); r = r + nr*off; return np.stack([s.cx + r*np.sin(a), y + ny*off, s.cz + r*np.cos(a)], -1)
    def n(s, u, t): return nrm(s.at(u, t, 1.0) - s.at(u, t, 0.0))
    def flat(s, u0, t0, x, y): r = np.maximum(s.ro(t0 + np.asarray(y))[0], .7); return u0 + np.degrees(np.asarray(x)/r), t0 + np.asarray(y)
class Vault(Bell):
    """The same along x: the line goes up in front and over to the back; u in metres along x."""
    def at(s, u, t, off=0.0): u, t = np.broadcast_arrays(np.asarray(u, float), np.asarray(t, float)); r, y = s.ro(t); nr, ny = s.out(t); return np.stack([s.cx + u, y + ny*off, s.cz + r + nr*off], -1)
    def flat(s, u0, t0, x, y): return u0 + np.asarray(x), t0 + np.asarray(y)
def glazing(F, U, T, nu=1, nt=2, lit="glass", dark=None):
    """Panes between the lines U and T, each with its own mirror of the sky."""
    M = []
    for u0, u1 in zip(U[:-1], U[1:]):
        for t0, t1, k in zip(T[:-1], T[1:], nt if isinstance(nt, (list, tuple)) else [nt]*9):
            u, t = np.meshgrid(np.linspace(u0, u1, nu + 1), np.linspace(t0, t1, k + 1)); G = F.at(u, t); m = sheet(G, "sky", lit, out=F.n(u, t), b=(u - u0)/(u1 - u0), uv=np.stack([(u - u0)/(u1 - u0)*.9, t], -1).reshape(-1, 2)); m["c"][:, 0] = ((t - t0)/(t1 - t0)).reshape(-1) if dark is None else np.clip(dark(t), 0, 1).reshape(-1); m["open"][:] = True; m["step"][:] = 99; M.append(m)
    return M
def rib(F, u, t0, t1, r=.055, n=6, col="white", k=3, off=.02): return tube([F.at(u, t, off) for t in np.linspace(t0, t1, n + 1)], r, col, n=k, segs=n, ends=False)
def inside(F, u, t, l, w, lean=0, cols=("leafD", "leaf1", "leaf3"), rows=5, off=.035, bend=.18, cut_=0.0):
    """A leaf behind the glass: its foot at (u, t), length l, half width w, leaning by degrees."""
    V = np.linspace(0, 1, rows + 1); W = w*np.sin(pi*V**.85)**.8; W[0] = .025; W[-1] = 0; P, C, Tt = [], [], []; a = rad(lean)
    for i, v in enumerate(V):
        th = a + bend*v*(1 if lean >= 0 else -1); cx, cy = l*v*sin(th), l*v*cos(th); nx, ny = cos(th), -sin(th)
        for q in (-1, 0, 1): P.append((cx + q*W[i]*nx - 0*ny, cy + q*W[i]*ny - abs(q)*W[i]*.25)); C.append(cols[q + 1] if q else cols[1])
    for i in range(rows):
        o = 3*i
        for q in (0, 1): Tt += [(o + q, o + q + 1, o + q + 4), (o + q, o + q + 4, o + q + 3)]
    P = np.array(P); uu, tt = F.flat(u, t, P[:, 0], P[:, 1]); tt = np.clip(tt, .02, F.long - .02); return make(F.at(uu, tt, off), F.n(uu, tt), Tt, C, open_=True, step=99)

def thicket(F, u0, u1, low, high, col, seed, off, step=5.0, size=(.34, .62), pat="plain", foot=.03, close=False):
    """A whole row of round bushes behind the glass: one band whose upper edge is a chain of soft bows between the heights low and high. pat "glass": only their shadow, deeper blue by day and deeper orange at night."""
    R = np.random.RandomState(seed); n = max(2, round((u1 - u0)/step)); U = np.linspace(u0, u1, n + 1); X = np.radians(U)*2.15 if type(F) is Bell else U; L = X[-1] - X[0]; B = []; x = X[0]
    while x < X[-1]: r = R.uniform(*size); B.append((x + r*.6, R.uniform(low, high), r)); x += r*1.25
    H = np.array([max([h + math.sqrt(r*r - d*d) - r for c, h, r in B for d in [min(abs(q - c), abs(abs(q - c) - L)) if close else abs(q - c)] if d < r] + [low*.8]) for q in X]); T = np.stack([0*H + foot, (H + foot)/2, H] if foot > .1 else [0*H + foot, H]); uu = np.repeat(U[None], len(T), 0); G = F.at(uu, T, off); m = sheet(G, "sky" if pat == "glass" else [c for c in col for _ in U], pat, b=np.full(G.shape[:2], .95), out=F.n(uu, T)); m["open"][:] = True; m["step"][:] = 99; m["c"][:, 0] = 1; return m
def spray(F, u, t, l, col=("leaf3", "leaf1"), n=5, w=.10, lean=0, bend=.5, off=.034, hang=False, flowers=None):
    """A sprig on the glass: a bent stem with round leaves on both sides; hang: it grows downward."""
    M = []; q = -1 if hang else 1; a = rad(lean); P, C, T = [], [], []
    def at(v): b = a + bend*v; return l*v*sin(b), q*l*v*cos(b), b
    for i in range(n):
        v = (i + 1)/n; x, y, b = at(v); g = b + ((.95 if i % 2 else -.95) if i < n - 1 else 0); L = w*2.1*(1.1 - .35*v); o = len(P); d = np.array((sin(g), q*cos(g))); e = np.array((d[1], -d[0])); c = np.array((x, y)); k = [c - d*.02, c + d*L*.30 + e*w*.62, c + d*L*.70 + e*w*.62, c + d*L, c + d*L*.70 - e*w*.62, c + d*L*.30 - e*w*.62]; P += k; C += [col[0], col[0], col[1], col[1], col[1], col[0]]; T += [(o, o + j, o + j + 1) for j in range(1, 5)]
    o = len(P); S = [at(v) for v in (0, .5, 1)]
    for x, y, _ in S: P += [np.array((x - .014, y)), np.array((x + .014, y))]; C += [col[0]]*2
    T += [(o, o + 1, o + 3), (o, o + 3, o + 2), (o + 2, o + 3, o + 5), (o + 2, o + 5, o + 4)]; P = np.array(P); uu, tt = F.flat(u, t, P[:, 0], P[:, 1]); tt = np.clip(tt, .02, F.long - .02); return make(F.at(uu, tt, off), F.n(uu, tt), T, C, open_=True, step=99)
def flat_on(F, u, t, P, col, off=.045, pat="plain"):
    """An outline laid on the glass, its zero at (u, t)."""
    A = np.asarray(P, float); uu, tt = F.flat(u, t, A[:, 0], A[:, 1]); return make(F.at(uu, tt, off), F.n(uu, tt), tessellate_polygon([[Vector((x, y, 0)) for x, y in A]]), col, pat, open_=True, step=99)
def hanging_pot(F, u, t, drop, col="coral", bloom_=None):
    """A pot that hangs from the dome on a cord, with trailing leaves."""
    top = min(t + drop, F.long - .02); M = [flat_on(F, u, t, rect(.022, top - t, 0, 0), "wood", .028)] + [flat_on(F, u, t, [(-.16, -.02), (.16, -.02), (.115, -.24), (-.115, -.24)], col, .042), flat_on(F, u, t, [(x*1.0, y*.62 + .04) for x, y in circle(.21, n=8)], "leaf1", .036)]
    M += [spray(F, u + q*3.2, t - .02, .52 + .10*(q > 0), ("leaf3", "leaf2"), 4, .085, q*34, -q*.5, .046, hang=True) for q in (-1, 1)]
    return M + ([flat_on(F, u, t, circle(.055, x, y, 5), bloom_, .050) for x, y in ((-.10, .08), (.03, .13), (.13, .06))] if bloom_ else [])
def glow_drop(F, u, t, r=.12):
    """A small lamp that hangs inside: a cord and a warm ball."""
    return [flat_on(F, u, t, rect(.020, .62, 0, 0), "navy", .055), flat_on(F, u, t, circle(r, 0, -r*.8, 8), "lamp", .060, "glow")]
def monstera(F, u, t, stem, size, lean=0, cols=("leaf1", "leaf2"), off=.050):
    """A round leaf with deep cuts on a long stem, behind the glass."""
    a = rad(lean); hx, hy = stem*sin(a), stem*cos(a); P, C, T = [(hx, hy)], ["leaf3"], []; K = [(0, -.42), (24, -.0)]
    h = [(0, 1.20), (20, 1.08), (40, 1.0), (46, .50), (54, .98), (70, 1.0), (82, .95), (88, .48), (97, .95), (122, 1.0), (145, .98), (165, .62)]; A = [-a for a, _ in h[:0:-1]] + [a for a, _ in h]; Rr = [q for _, q in h[:0:-1]] + [q for _, q in h]
    for b, q in zip(A, Rr): b = rad(b); P.append((hx + size*q*.86*sin(b + a), hy + size*q*cos(b + a))); C.append(cols[1] if q > .9 else "leaf3")
    T = [(0, i, i + 1) for i in range(1, len(A))]; o = len(P); P += [(-.022, 0), (.022, 0), (hx + .02, hy), (hx - .02, hy)]; C += ["leaf3"]*4; T += [(o, o + 1, o + 2), (o, o + 2, o + 3)]
    P = np.array(P); uu, tt = F.flat(u, t, P[:, 0], P[:, 1]); tt = np.clip(tt, .02, F.long - .02); return make(F.at(uu, tt, off), F.n(uu, tt), T, C, open_=True, step=99)

# ---------------------------------------------------------------- things
def can(col="gold", other="coral"):
    """The giant watering can; foot at the origin, the spout toward +x."""
    M = [spin([(.70, 0), (.76, .06), (.72, 1.10), (.76, 1.16), (.70, 1.20)], col, "dots", 14, crease=50), spin([(.72, .02), (.80, .07), (.74, .14)], "white", n=14, crease=180), spin([(.72, 1.05), (.80, 1.12), (.70, 1.22)], "white", n=14, crease=180)]
    M += [spin([(.74, 1.18), (.55, 1.36), (.12, 1.42)], col, "shine", 12, a0=180, a1=360, crease=180), disc(.72, 1.13, "water", "water", n=16), *place(disc(.72, 0, col, n=12), 0, .02, 0, tilt=180)]
    M += [tube([(.60, .28, 0), (1.00, .52, 0), (1.26, 1.02, 0), (1.42, 1.46, 0)], [.21, .15, .11, .09], col, n=8, segs=7, ends=False)] + place([spin([(.08, -.06), (.30, .14), (.33, .20), (.30, .24)], other, "shine", 12, crease=70), spin([(.30, .24), (0, .30)], "white", n=12)] + [disc(.032, .30 - .05*q/.22, "ink", n=5, x=q*sin(a), z=q*cos(a)) for q, k in ((0, 1), (.12, 4), (.22, 7)) for a in np.linspace(0, 6.28, k, endpoint=False)][:0] + [place(disc(.034, 0, "navy", n=5), q*sin(a), .305 - .2*q, q*cos(a))[0] for q, k in ((0, 1), (.13, 5), (.225, 8)) for a in np.linspace(0, 6.28, k, endpoint=False)], 1.44, 1.50, 0, lean=-48)
    M += [tube([(-.62, 1.05, 0), (-1.18, 1.22, 0), (-1.34, .72, 0), (-1.05, .28, 0), (-.70, .30, 0)], .075, "white", n=5, segs=8, ends=False), tube([(-.42, 1.28, 0), (-.20, 1.78, 0), (.34, 1.74, 0), (.62, 1.16, 0)], .06, "white", n=5, segs=7, ends=False)]
    return M
def palm():
    """The palm: foot at the origin, about 2.9 high; its round leaves hang in bows."""
    T = [(0, -.55, 0), (.05, .3, .02), (.20, .95, .06), (.28, 1.55, .08)]; M = [tube(T, [.27, .21, .16, .16], "woodL", "boards", n=7, segs=5, ends=False)]; top = T[-1]
    for i in range(9):
        a = 40*i + (8 if i % 2 else 0); L = 1.62 if i % 2 else 1.40; up = .62 if i % 2 else .34; way = [(0, 0), (up*.80, L*.30), (up*.70, L*.66), (-.16 - .14*(i % 2), L)]; n = 6; P = curve([(0, y, z) for y, z in way], n); Tn = nrm(np.gradient(P, axis=0)); N = nrm(np.cross(Tn, (1., 0, 0))); N *= np.sign(N[:, 1:2] + 1e-6); V = np.linspace(0, 1, n + 1); W = np.array([.07, .25, .37, .41, .38, .27, .0])*(1.0 if i % 2 else .94)
        G = np.array([[p + np.array((u*w, 0, 0)) - nn*abs(u)*w*.42 for u in (-1, 0, 1)] for p, nn, w in zip(P, N, W)]); c = [q for v in V for q in (("leaf2", "yellow", "leaf2") if v > .8 else ("leaf1", "leaf2", "leaf1") if v > .3 else ("leaf3", "leaf1", "leaf3"))]; D = np.repeat(N[:, None], 3, 1); m = sheet(G, c, out=D); m["open"][:] = True; k = sheet(G - D*.012, "leaf3", out=-D); M += place([m, k], *top, turn=a)
    return M + [ball(1, "wood", n=6, k=3, x=top[0] + .18*sin(a), y=top[1] - .10, z=top[2] + .18*cos(a), s=.125) for a in (.4, 2.5, 4.6)]
def open_roof(n=6, r0=.70, y0=5.24, cz=0.0):
    """The panes round the top of the dome stand open like the petals of a flower, so that the palm can look out."""
    M = []
    P = [(-.27, 0), (.27, 0), (.41, .36), (.34, .60), (.12, .72), (-.12, .72), (-.34, .60), (-.41, .36)]; Q = [(-.21, .03), (.21, .03), (.335, .36), (.275, .56), (.09, .65), (-.09, .65), (-.275, .56), (-.335, .36)]
    for i in range(n): a = 360*i/n + 15; M += place(place(plate(P, .012, "white"), 0, 0, 0) + place(plate(P, .012, "white"), turn=180) + [pane(Q, .024), place(pane(Q, .024), turn=180), band(P, -.012, .012, "white")], r0*sin(rad(a)), y0, cz + r0*cos(rad(a)), turn=a, tilt=40)
    return M
def orange_tree(s=1.0):
    M = [spin([(.23, 0), (.30, .40), (.34, .41), (.34, .50), (.27, .50)], "white", "plain", 12), disc(.28, .46, "soil", n=8), tube([(0, .4, 0), (.03, .95, .02), (0, 1.35, 0)], .055, "bark", n=5, segs=3, ends=False)]
    m = fluffy([((0, 1.62, 0), .46), ((.26, 1.45, .10), .32), ((-.27, 1.50, -.04), .33)], "leaf3", 4, 1.0, ((0, 1.5, 0), (.6, .55, .55)), bump=.03); M.append(m); pick = [(.30, 1.62, .34), (-.10, 1.45, .44), (-.42, 1.62, .22), (.05, 1.86, .36), (.50, 1.38, .16), (-.30, 1.34, .28), (.22, 1.70, -.40), (-.26, 1.58, -.36)]
    return place(M + [ball(1, "coral", "shine", x, y, z, n=6, k=3, s=.09) for x, y, z in pick], s=s)
def tortoise():
    """A small tortoise that looks toward +z."""
    M = [ball(1, "leafD", "plain", n=9, k=3, s=(.22, .19, .26), y=.09, low=0), spin([(.225, .05), (.245, .08), (.22, .11)], "mintL", n=10, sz=1.17, crease=180), ball(1, "leaf2", n=8, k=5, s=(.095, .09, .10), y=.20, z=.33), tube([(0, .10, .20), (0, .16, .29)], .055, "leaf2", n=5, segs=1, ends=False)]
    M += [ball(1, "leaf2", n=6, k=2, s=(.065, .05, .075), x=q*.18, y=.03, z=z, low=-40) for q in (-1, 1) for z in (-.17, .18)] + [m for q in (-1, 1) for m in place(plate(circle(.017, n=6), 0, "ink"), q*.045, .225, .417, turn=q*24)]
    return M + [m for a, t in ((0, 0), (0, 52), (120, 52), (240, 52), (60, 52), (300, 52)) for m in place(place(plate(circle(.055 if t else .07, n=6), 0, "mint"), 0, 0, .0), .20*sin(rad(t))*sin(rad(a))*1.0, .09 + .193*cos(rad(t)) + .004, .237*sin(rad(t))*cos(rad(a)), turn=a, tilt=t - 90)]
def seedlings(w=1.6, d=.8, rows=3, n=5, kinds=("leaf1", "leaf2", "coral")):
    """A raised bed with young plants in rows, foot at the origin."""
    M = cube(w, .28, d, "woodL", "boards", f="fklr") + [plate([(a, b) for a, b in rect(w - .06, d - .06, 0, -(d - .06)/2)], 0, "soil")]; M[-1] = place(M[-1], 0, .25, 0, tilt=-90); q = []
    for j in range(rows):
        for i in range(n):
            x, z = w*((i + .5)/n - .5)*.92, d*((j + .5)/rows - .5)*.84; k = kinds[j % len(kinds)]
            for a in (0, 90): q.append(make([(-.15, .24, 0), (0, .0, 0), (.15, .24, 0), (0, .09, 0)] , [(0, 1, .2)]*4, [(0, 1, 3), (1, 2, 3)], "leaf2" if j % 2 else "leaf1", open_=True)); q[-1] = place(q[-1] , x, .25, z, turn=a + 30*i); q.append(place(make([(-.15, .24, 0), (0, .0, 0), (.15, .24, 0), (0, .09, 0)], [(0, 1, -.2)]*4, [(0, 3, 1), (1, 3, 2)], "leaf2" if j % 2 else "leaf1", open_=True), x, .25, z, turn=a + 30*i))
            if k == "coral": q.append(ball(1, "red", n=5, k=2, x=x, y=.31, z=z, s=.085))
    return M + q
def spade(col="teal"): return [rod((0, .30, 0), (0, 1.15, 0), .022, "woodL", 5), rod((-.10, 1.15, 0), (.10, 1.15, 0), .025, col, 5)] + slab([(-.10, .34), (-.11, .10), (0, 0), (.11, .10), (.10, .34)], -.012, .012, "metal", "shine", back=True)
def rake(col="coral"): return [rod((0, .1, 0), (0, 1.25, 0), .022, "woodL", 5), rod((-.20, .1, 0), (.20, .1, 0), .022, col, 5)] + [rod((x, .1, 0), (x, 0, .03), .014, col, 3) for x in (-.18, -.06, .06, .18)]

def green_house():
    H = {}; R = 2.10; cz = -.30; F = Bell([(R, .78), (R + .04, 1.65), (R + .16, 2.60), (R + .10, 3.42), (R - .32, 4.22), (1.20, 4.82), (.62, 5.12)], 0, cz); L = F.long; U = np.arange(-15, 346, 30); t1, t2 = 1.62, 3.02
    H["foot"] = place(bright([spin([(R + .05, .10), (R + .05, .74)], "brick", "brick", n=24), spin([(R + .04, .70), (R + .16, .72), (R + .16, .80), (R - .02, .84)], "white", n=24), spin([(R + .24, 0), (R + .24, .10), (R + .04, .13)], "warmstone", "stone", n=24)], .7), 0, 0, cz)
    H["glass"] = glazing(F, U, [0, t1, t2, L], nu=2, nt=[1, 2, 3], dark=lambda t: .04 + .96*(t/L)**1.3)
    H["ribs"] = [rib(F, u, 0, L, .06, 6, off=.075) for u in U[:-1]] + [tube([F.at(u, t, .075) for u in np.linspace(0, 360, 25)], .055, "white", n=3, segs=24, close=False, ends=False) for t in (t1, t2)] + [place(spin([(.60, 5.04), (.76, 5.08), (.76, 5.28), (.60, 5.32), (.56, 5.14)], "white", n=16), 0, 0, cz)[0]]
    # behind the glass: soft shadows far away, then big leaves below, sprigs and hanging pots above, small lamps; the panes are light below and darker above
    A = [thicket(F, -15, 345, 1.9, 3.0, None, 4, .062, 7.5, (.6, 1.0), "glass", foot=.95, close=True), thicket(F, -15, 345, 1.0, 1.75, ("leafD", "leafD", "leaf3"), 9, .076, 7.5, (.40, .62), foot=.28, close=True), thicket(F, -15, 345, .42, .85, ("leaf3", "leaf1"), 12, .090, 7.5, (.30, .46), close=True)]
    A += [monstera(F, u, .02, st, si, le, off=.118) for u, st, si, le in ((14, 1.05, .40, 6), (-20, 1.55, .34, -5), (46, 1.85, .36, 6), (84, 1.05, .38, 6), (118, 1.7, .36, -8), (162, 1.15, .40, 6), (198, 1.8, .36, -4), (238, 1.0, .40, 8), (290, 1.6, .36, -6))]
    A += [spray(F, u, .02, l, c, n, w, le, b, off=.102 + .005*(k % 3)) for k, (u, l, c, n, w, le, b) in enumerate(((2, 1.5, ("leafD", "leaf3"), 6, .15, -10, -.3), (30, 1.25, ("leaf3", "leaf1"), 5, .15, 8, .5), (58, 1.6, ("leafD", "leaf3"), 6, .15, -4, -.4), (-34, 1.1, ("leaf3", "leaf2"), 5, .14, -14, -.4), (134, 1.2, ("leafD", "leaf3"), 5, .15, -8, -.4), (150, 1.7, ("leaf3", "leaf1"), 6, .15, 4, .3), (184, 1.1, ("leaf3", "leaf2"), 5, .14, -10, -.5), (216, 1.4, ("leafD", "leaf3"), 6, .15, 8, .4), (318, 1.5, ("leafD", "leaf3"), 5, .15, 6, .3)))]
    for k, (u, t, d, c, b) in enumerate(((0, 3.42, .9, "coral", "rose"), (60, 3.30, 1.2, "white", "gold"), (120, 3.45, .9, "teal", "pinkL"), (180, 3.35, 1.1, "coral", "white"), (240, 3.45, .9, "white", "rose"), (300, 3.35, 1.1, "teal", "gold"))): A += hanging_pot(F, u, t, d + .6, c, b)
    for u, t in ((30, 3.55), (-30, 3.72), (90, 3.62), (150, 3.75), (210, 3.55), (270, 3.70)): A += glow_drop(F, u, t)
    H["leaves"] = A; H["fruit"] = [place(small_bloom(c), .58*sin(a), 5.46, cz + .58*cos(a), turn=math.degrees(a), tilt=-45, s=.13) for a, c in ((.2, "rose"), (2.6, "white"), (4.4, "gold"))] + [place(small_bloom(("pink", "gold", "coral")[k % 3]), *F.at(u, t, .06), turn=u, s=.12) for k, (u, t) in enumerate(((20, 1.0), (52, 1.8), (75, .7), (-22, 1.75), (-48, .9), (100, 1.5), (150, 1.0), (195, 1.7), (222, .8), (262, 1.3), (300, 1.9)))]
    H["crown"] = [fluffy([((.40*sin(a), 5.26 + .05*(i % 2), cz + .40*cos(a)), (.33, .25, .33)) for i, a in enumerate(np.linspace(0, 2*pi, 5, endpoint=False))], "leaf1", 8, 1, ground=5.16)] + open_roof(cz=cz)
    H["bulbs"] = [place(spin([(0, -.10), (.07, 0), (0, .07)], "lamp", "lamp", 4, crease=180), *F.at(u, t2, .13))[0] for u in U[:-1]]
    # the wing on the left: a vault of glass
    V = Vault([(1.0, .78), (1.02, 1.45), (.86, 2.10), (.42, 2.52), (0, 2.62), (-.42, 2.52), (-.86, 2.10), (-1.02, 1.45), (-1.0, .78)], -3.0, cz); x0, x1 = -1.12, 1.25; X = [x0, -.36, .40, x1]; vl = V.long
    H["wing"] = bright(cube(2.40, .64, 2.08, "brick", "brick", x=-2.93, y=.10, z=cz, f="fkl") + cube(2.52, .10, 2.26, "white", x=-2.95, y=.72, z=cz, f="fkltb") + cube(2.6, .12, 2.30, "warmstone", "stone", x=-2.95, z=cz, f="fklt"), .7) + glazing(V, X, np.array([0, .30, .5, .70, 1.0])*vl, 1, [2, 1, 1, 2]) + [rib(V, x, 0, vl, .055, 9) for x in X[:3]] + [rod(V.at(x0, t, .02), V.at(x1, t, .02), .045, "white", 4) for t in (.30*vl, .5*vl, .70*vl)]
    H["wing leaves"] = [inside(V, u, .0, l, .24, le, c, 4, .03) for u, l, le, c in ((-.85, 1.5, 8, ("leafD", "leaf3", "leaf1")), (-.55, 1.0, -22, ("leaf3", "leaf1", "leaf2")), (-.05, 1.7, -6, ("leafD", "leaf3", "leaf1")), (.28, 1.1, 24, ("leaf3", "mint", "leaf2")), (.70, 1.5, 4, ("leaf3", "leaf1", "leaf2")))] + [inside(V, u, vl, -l, .24, le, c, 4, .03) for u, l, le, c in ((-.8, 1.3, 8, ("leafD", "leaf3", "leaf1")), (-.1, 1.6, -10, ("leaf3", "leaf1", "leaf2")), (.6, 1.2, 14, ("leaf3", "mint", "leaf2")))]
    E = [(z, y) for z, y in V.c[::5]]; end = [(z, y - .78) for z, y in E]; H["wing end"] = on(3, 3.0 - x0 - .0, [pane(end, .0)] + [m for m in rim(grown(end, -.06), .10, .08)] + [bar(.05, 1.80, x, 0, .06) for x in (-.42, .42)] + [bar(1.9, .05, 0, .72, .06)] + [make([(cx + l*(x*cos(rad(a)) + y*sin(rad(a))), l*(y*cos(rad(a)) - x*sin(rad(a))), .02 + .004*k) for x, y in leaf(1, .17, 5)], [(0, 0, 1)]*10, [(0, i, i + 1) for i in range(1, 9)], [c]*5 + ["leaf2"]*5, open_=True) for k, (cx, l, a, c) in enumerate(((-.62, 1.05, 4, "leaf3"), (-.30, 1.45, -6, "leaf1"), (.12, 1.15, 10, "leaf3"), (.55, 1.30, -4, "leaf1"), (.72, .7, 12, "leaf3")))], x=-0.0, y=.78)
    H["wing end"] = place(H["wing end"], 0, 0, cz)
    # the brick shed on the right with the can on its roof; it waters the barrel with the water lilies
    sx, sz, sw, sd = 2.95, -.36, 2.1, 2.5; zf = sd/2; H["shed"] = place(bright([body(round_plan(sw, sd, .1, 1), .10, lambda x, z: 2.12, "brick", "brick")] + cube(sw + .14, .12, sd + .14, "warmstone", "stone", f="fkrt"), .7) + [block(round_plan(sw + .34, sd + .34, .16, 2), 2.10, 2.34, "white", r=.05, under=True)], sx, 0, sz)
    H["shed window"] = place(on(0, zf, win(1.0, .95, "low", (1, 1)) + flowerbox(1.10, ("rose", "gold", "white"), y=-.36, z=.19), x=-.18, y=1.02) + on(1, sw/2, win(.80, .95, "arch", (1, 1)), x=-.42, y=1.02) + on(1, sw/2, place(spade(), .50, .0, .26, tilt=-11) + place(rake("rose"), .86, .0, .30, tilt=-12)), sx, 0, sz)
    # the can stands on the front corner of the shed and pours to the front left: from the path one sees it from the side, spout and all
    k = 1.10; d = np.array((-sin(rad(36)), 0, cos(rad(36)))); mid = np.array((3.38, 2.62, -.20)); at = lambda M: place(place(M, 0, 0, 0, lean=-24, s=k), *mid, turn=-126); H["can"] = bright(at(can()), .74) + place(cube(.9, .32, .24, "woodL", "boards", f="fkrlt"), *(mid*(1, 0, 1) - d*.66 + (0, 2.34, 0)), turn=-36)
    rose = at([ball(.01, "sky", x=1.66, y=1.70)])[0]["p"].mean(0); bx, bz = (rose + d*.42)[[0, 2]]; w = np.array((cos(rad(36)), 0, sin(rad(36)))); f = np.array((0, .12, .32, .55, .78, 1.0)); half = np.array((.20, .30, .27, .23, .24, .31)); U = np.linspace(-1, 1, 6)
    line = np.stack([rose + (np.array((bx, .62, bz)) - rose)*((1 - (1 - t)**2.2)*np.array((1, 0, 1))) + np.array((0, (.62 - rose[1])*t**1.45 + .05*sin(pi*t), 0)) for t in f]); H["water"] = []
    for q in (1, -1): H["water"].append(sheet(np.array([[c + w*u*h + d*q*.13*math.sqrt(1 - u*u)*(1 + .30*cos(u*7.5)) for u in U] for c, h in zip(line, half)]), [(("white", "water", "white", "mintL", "water", "white") if (i + (0 if q > 0 else 1)) % 2 else ("sky", "white", "sky", "water", "white", "white"))[k_] for k_ in range(6) for i in range(6)], "water", uv=np.array([[(u*1.5, t*1.1) for u in U] for t in f]).reshape(-1, 2), out=d*q))
    H["water"] += [ball(1, "white", n=6, k=2, x=bx + .24*sin(a), y=.58, z=bz + .24*cos(a), s=(.13, .10, .13), low=0) for a in (.3, 1.5, 2.8, 4.0, 5.2)]
    H["barrel"] = place([spin([(.36, 0), (.45, .30), (.44, .58), (.38, .60), (.38, .52)], "woodL", "planks", 14), spin([(.425, .12), (.45, .20)], "metal", "shine", 14), spin([(.462, .40), (.460, .48)], "metal", "shine", 14), disc(.385, .54, "water", "water", n=14)] + [disc(.11, .556, "leaf1", n=7, x=x, z=z) for x, z in ((-.22, .14), (.20, .20), (.02, -.25))] + place(small_bloom("pinkL"), -.20, .60, .14, tilt=-60, s=.09), bx, 0, bz)
    H["roof green"] = [fluffy([((sx - 1.02, 2.36, sz + 1.20), (.30, .24, .26)), ((sx - .62, 2.38, sz + 1.26), (.34, .27, .24)), ((sx - .74, 2.10, sz + 1.40), (.22, .30, .14)), ((sx - 1.05, 1.86, sz + 1.38), (.15, .26, .10))], "leaf1", 12, 1)] + [place(small_bloom(c), sx + x, y, sz + z, tilt=-20, s=.10) for x, y, z, c in ((-1.0, 2.48, 1.42, "rose"), (-.6, 2.50, 1.48, "white"), (-.72, 2.12, 1.55, "pinkL"), (-1.04, 1.84, 1.49, "rose"))]
    # the way in: a small glass porch with a wooden door
    zp = 2.36; H["porch"] = bright([m for q in (-1, 1) for m in cube(.10, .66, .86, "brick", "brick", x=q*.86, y=.10, z=zp - .43, f="lr" if 0 else ("r" if q > 0 else "l"))] + [m for q, k in ((-1, 3), (1, 1)) for m in place(on(k, .91, [pane(rect(.72, 1.42), .0)] + rim(rect(.72, 1.42), .07, .05) + [bar(.72, .05, 0, .68, .04)], y=.84), 0, 0, zp - .43)] + [plate([(-.92, .0), (.92, .0), (.92, 2.34), (0, 3.02), (-.92, 2.34)], 0, "white", "planks", [])], .74); H["porch"][-1:] = place(H["porch"][-1:], 0, .10, zp)
    H["door"] = place(gate(1.12, 2.02, "woodL", None, step=None) + [bar(.035, 2.0, 0, .0, .07, "wood")] + [m for q in (-1, 1) for m in place(rim(arch(.30, .72, n=5), .035, .075, "white", .0) + [pane(arch(.30, .72, n=5), .055)], q*.27, 1.02, 0)] + place(spin([(.040, .0), (.045, .045), (.0, .075)], "gold", "shine", 6, crease=180), -.10, .88, .045, tilt=90) + [box(1.5, .16, .54, "warmstone", "stone", z=.27, y=-.16, r=.04)], 0, .17, zp + .01)
    H["porch roof"] = place(gable(1.72, .92, 2.42, .86, "copper", over=.26, front=.16, thick=.09, n=4, lift=.06), 0, .04, zp - .43); H["sprig"] = place(slab(circle(.20, n=14), 0, .05, "white") + [plate(rect(.026, .26, 0, -.14), .056, "leaf3")] + [m for y, a in ((-.06, 58), (-.06, -58), (.03, 40), (.03, -40), (.08, 0)) for m in place(plate(leaf(.13, .042, 4), 0, "leaf1"), 0, y, .058, lean=a)], 0, 2.62, zp + .02) + place(walllamp("copper", s=.9), .0, 9, 0)[:0]
    # around: orange tree, beds with young plants, a tortoise, pots; behind: back door, bench, tomatoes
    H["orange"] = place(orange_tree(1.08), -1.62, 0, 2.16); H["bed"] = place(seedlings(1.75, .85, 3, 5), -3.25, 0, 1.72, turn=0) + place(seedlings(1.9, .62, 2, 5, ("coral", "leaf1")), -2.95, 0, -2.10)
    H["tortoise"] = place(tortoise(), 2.62, 0, 2.25, turn=-34, s=1.15); H["pots"] = place([spin([(.15, 0), (.21, .27), (.25, .28), (.25, .37)], "terra", n=10)] + place(heap(("coral", "gold"), .27, 4, 6, size=.10), 0, .48, 0), 2.62, .0, 1.42) + place(heap(("white", "gold"), .42, 9, 4, size=.10), 3.62, .22, 1.32)
    H["back"] = place(on(2, zf, gate(.95, 1.85, "copper", "round", step=None) + [box(1.3, .14, .42, "warmstone", "stone", z=.24, y=-.12, r=.04)], x=-.30, y=.14) + on(2, zf, climber([(.62, .38, .44), (.74, 1.08, .38), (.60, 1.72, .34)], "leaf1", 5, ("gold", "white"), 4, size=.12)), sx, 0, sz) + place(bench(1.5, "wood", ("mint", "cream")), 0, 0, -2.44, turn=180)
    return H
if __name__ == "__main__":
    P = place(palm(), s=1.10); finish("green", green_house(), {"green__palm": P}, {"green__palm": {"at": [0, 5.28, -.30], "sway": ["z", 2.5, 5.0]}}, lamps=[(0, 2.4, 1.2, .9), (-3.0, 1.7, .6, .5), (2.8, 1.5, 1.1, .3), (3.38, 3.4, .75, .35)], fast="fast" in sys.argv)
