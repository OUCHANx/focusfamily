# 天文台: a round white house under a big blue dome. The dome is open: a slice of warm light, and a fat white and gold telescope looks out of it at the sky. Gold constellations of this town
# (a cat, an open book, a sprig, a kite) are drawn on the dome. A stair winds round the wall up to the gallery; over the door turns a mobile of planets; on the lawn a rabbit looks at the moon.
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "common")); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from town import *
from wa import clump, still, pea, quad, pole, together
from night import hoop, pip, star5, flowers, books, mug

RW, RG, RD = 2.72, 3.42, 2.62; YG, YD = 3.0, 3.72    # wall, gallery, dome; height of the gallery and of the foot of the dome
AZ, EL = -50, 38                                    # where the telescope looks


def at(az, M, y=0, r=RW, x=0): a = rad(az); return place(flatten(M), sin(a)*r + cos(a)*x, y, cos(a)*r - sin(a)*x, turn=az)
def dot5(r, d=.05, col="gold", pat="glow"):
    """A star of ten triangles that lies on something."""
    P = star(r, .54); return [make([(x, y, 0) for x, y in P] + [(0, 0, d)], [(x*2, y*2, .8) for x, y in P] + [(0, 0, 1)], [(i, (i + 1) % 10, 10) for i in range(10)], col, pat)]
def sector(a0, a1, r0, r1, k): A = np.radians(np.linspace(a0, a1, k + 1)); return [(r1*sin(a), r1*cos(a)) for a in A] + [(r0*sin(a), r0*cos(a)) for a in A[::-1]]
def arc(r, y, a0, a1, k): return [(r*sin(rad(a)), y, r*cos(rad(a))) for a in np.linspace(a0, a1, k + 1)]


# ---------------------------------------------------------------- the dome
W = .74                                             # half the width of the open slice
def _dome(R):
    a = rad(AZ); d = np.array((sin(a), 0, cos(a))); s = np.array((cos(a), 0, -sin(a))); up = np.array((0, 1., 0)); return lambda th, ph: R*(sin(ph)*s + cos(ph)*(cos(th)*d + sin(th)*up))
def dome_():
    f0 = math.asin(W/RD); end = rad(118); f = _dome(RD); M = []; T = np.linspace(0, pi, 17); c = np.array((0, YD, 0)); uv = lambda G: None
    for q in (1, -1): G = np.array([[f(t, q*p) for p in np.linspace(f0, pi/2 - .001, 6)] for t in T]); M.append(sheet(G + c, "blue", out=G)); M[-1]["n"] = nrm(G.reshape(-1, 3))
    G = np.array([[f(t, p) for p in np.linspace(-f0, f0, 4)] for t in np.linspace(end, pi, 7)]); M.append(sheet(G + c, "blue", out=G)); M[-1]["n"] = nrm(G.reshape(-1, 3))
    # the warm room behind glass, its cheeks, the raised pale edge
    g = _dome(RD - .30); f1 = math.asin(W/(RD - .30)); T = np.linspace(0, end, 12); G = np.array([[g(t, p) for p in np.linspace(-f1, f1, 4)] for t in T]); m = sheet(G + c, "sky", "glass", b=np.tile(np.linspace(0, 1, 4), (12, 1)), out=G); m["c"][:, 0] = np.repeat(np.linspace(.62, 1, 12), 4); m["open"][:] = True; M.append(m)
    for q in (1, -1):
        M.append(bright(sheet(np.array([[f(t, q*f0), g(t, q*f1)] for t in T]) + c, "gold", out=-q*np.array((cos(rad(AZ)), 0, -sin(rad(AZ))))), .6))
        e = lambda R, ph: np.array([_dome(R)(t, q*ph) for t in T]); r0, r1 = RD - .03, RD + .11; rows = [e(r0, f0 - .005), e(r1, f0 - .005), e(r1, f0 + .085), e(r0, f0 + .095)]; side = q*np.array((cos(rad(AZ)), 0, -sin(rad(AZ)))); rad_ = nrm(e(1, f0))
        for i, o in ((0, -np.tile(side, (12, 1))), (1, rad_), (2, np.tile(side, (12, 1)))): M.append(sheet(np.array([rows[i], rows[i + 1]]) + c, "white", out=np.vstack([o, o])))
    e = lambda R, t: np.array([_dome(R)(t, p) for p in np.linspace(-f0 - .09, f0 + .09, 5)]); r0, r1 = RD - .30, RD + .13; A, B, C, D = e(r0, end), e(r1, end), e(r1, end + .10), e(RD - .02, end + .11); tn = _dome(1)(end + pi/2, 0)
    for P, Q, o in ((A, B, -tn), (B, C, nrm(_dome(1)(end, 0))), (C, D, tn)): M.append(sheet(np.array([P, Q]) + c, "white", out=o))
    return still(M) + [spin([(RD + .02, YD - .16), (RD + .16, YD - .12), (RD + .16, YD + .02), (RD - .02, YD + .06)], "gold", n=24, crease=60)]
FIG = {"cat": ([(-.66, -.08), (-.64, .66), (-.26, .30), (.26, .30), (.64, .66), (.66, -.08), (.32, -.56), (-.32, -.56), (-.24, -.08), (.24, -.08)], [(0, 1), (1, 2), (2, 3), (3, 4), (4, 5), (5, 6), (6, 7), (7, 0)]),
    "book": ([(0, -.42), (0, .20), (-.80, .42), (-.80, -.22), (.80, .42), (.80, -.22)], [(0, 1), (1, 2), (2, 3), (3, 0), (1, 4), (4, 5), (5, 0)]),
    "sprig": ([(-.1, -.70), (0, -.15), (.05, .35), (.0, .80), (.50, .30), (-.48, .10), (-.45, .62)], [(0, 1), (1, 2), (2, 3), (1, 4), (1, 5), (2, 6)]),
    "kite": ([(0, .62), (.46, .12), (0, -.42), (-.46, .12), (.14, -.74), (-.10, -1.0)], [(0, 1), (1, 2), (2, 3), (3, 0), (2, 4), (4, 5)])}
def constellation(name, az, el, s=1.0, R=RD, lean=0):
    """Stars and lines that lie on the dome round the place (az, el)."""
    T = turn_matrix(az, -el, lean); P, L = FIG[name]; on_ = lambda x, y, h: nrm(T @ np.array((x*s/R, y*s/R, math.sqrt(max(1 - (x*x + y*y)*(s/R)**2, .1)))))*(R + h) + (0, YD, 0); M = []
    for a, b in L: a, b = np.array(P[a]), np.array(P[b]); o = nrm(np.array((b[1] - a[1], a[0] - b[0])))*.036; G = np.array([[on_(*(a + (b - a)*t + o*q/s), .035 if q == 0 else .006) for t in np.linspace(0, 1, 4)] for q in (-1, 0, 1)]); M.append(sheet(G, "gold", "glow", out=G - (0, YD, 0)))
    for i, (x, y) in enumerate(P): p = on_(x, y, .038); n = nrm(p - (0, YD, 0)); M += place(dot5(.20 - .04*(i % 2), .06), *p, turn=math.degrees(math.atan2(n[0], n[2])), tilt=-math.degrees(math.asin(np.clip(n[1], -1, 1))))
    return bright(still(M), .8)
def telescope():
    """Along +z, its middle in the middle of the dome."""
    B = lambda P, col, pat="plain", n=13: place(spin(P, col, pat, n), tilt=90); M = [B([(.44, 1.9), (.46, 2.75)], "white"), B([(.46, 2.70), (.56, 2.72), (.58, 2.80), (.58, 2.92), (.52, 2.96)], "gold", "glow"), B([(.52, 2.9), (.60, 3.72)], "white"), B([(.60, 3.66), (.76, 3.70), (.80, 3.80), (.80, 4.10), (.74, 4.16), (.64, 4.16)], "gold", "glow"), B([(.64, 4.16), (.60, 3.98)], "navy"), B([(.62, 3.98), (.40, 4.05), (0, 4.08)], "sky", "glow")]
    M[-2] = bright(M[-2], .5); return [m for m in M] + place([B([(.09, 0), (.09, .9), (.13, .92), (.13, 1.06), (0, 1.07)], "gold", "shine", 8), *pole(0, .25, -.2, .02, .07, "navy"), *pole(0, .7, -.2, .02, .07, "navy")], 0, .70, 2.62)


# ---------------------------------------------------------------- things
def small_scope(col="gold"):
    """A telescope on three legs, foot at the origin, it looks up toward +z."""
    P = np.array((0, .80, 0)); return [rod((.30*sin(a), 0, .30*cos(a)), P, .028, "wood", 4) for a in (0, 2.1, 4.2)] + place([place(spin([(.06, -.40), (.06, -.05), (.085, -.04), (.085, .36), (.12, .37), (.12, .50), (0, .47)], "white", n=9), tilt=90), place(spin([(.09, .02), (.105, .03), (.105, .10), (.09, .11)], col, "shine", 9), tilt=90), place(spin([(.045, -.48), (.045, -.38)], col, n=7), tilt=90)], 0, .86, 0, tilt=-38)
def rabbit():
    """White, standing on its toes; it looks toward +z and up."""
    w = "white"; M = [ball(.16, w, y=.20, n=8, k=4, s=(1, 1.2, .95)), ball(.155, w, y=.50, z=.02, n=9, k=4, s=(1.05, .92, .95)), pea((0, .16, -.16), .06, w, 0)] + [pea((s*.07, .02, .05), (.05, .03, .09), w, 0) for s in (1, -1)]
    for s in (1, -1): M += [place([ball(.05, w, n=6, k=4, y=.13, s=(1, 2.9, .6)), place(ball(.03, "pink", n=5, k=2, y=.13, z=.030, s=(1, 3.2, .4)))], s*.06, .60, -.02, lean=-s*12, tilt=-10), pea((s*.066, .53, .152), (.018, .028, .012), "ink", 0), tube([(s*.13, .32, .04), (s*.15, .36, .14), (s*.08, .42, .22)], .035, w, n=5, segs=2)]
    return still(M + [pea((0, .485, .17), (.02, .014, .012), "rose", 0), spin([(.135, .345), (.15, .37), (.13, .395)], "coral", n=9)])
def sphere():
    """Gold rings round a small blue earth on a white foot."""
    c = [(cos(t), sin(t), 0) for t in np.linspace(0, 2*pi, 9)[:-1]]; ring = lambda r, **k: place(tube([(x*r, y*r, 0) for x, y, _ in c], .036, "gold", "shine", n=3, segs=14, close=True), **k); return [spin([(.32, 0), (.32, .10), (.17, .18), (.11, .42), (.13, .58), (.24, .66), (.24, .72), (0, .72)], "white", n=10)] + place([ring(.50, turn=20), ring(.46, tilt=90, lean=24), ring(.42, turn=110, tilt=14), ball(.18, "peri", "shine", n=9, k=5), rod((-.24, -.50, 0), (.24, .50, 0), .018, "gold", 4)], 0, 1.24, 0)
def planets():
    """Planets on arms round a sun; it stands on a post (the origin is the middle of the sun) and turns round y."""
    M = [ball(.25, "gold", "glow", n=10, k=5), rod((0, -.34, 0), (0, -.2, 0), .05, "gold", 6)]
    for a, r, y, s, col in ((0, .70, .02, .125, "coral"), (72, .56, .20, .095, "mint"), (146, .72, -.06, .15, "peri"), (222, .58, .16, .10, "pink"), (290, .70, .04, .13, "sky")):
        d = np.array((sin(rad(a))*r, y, cos(rad(a))*r)); M += [tube([(0, -.30, 0), d*(.62, 0, .62) + (0, -.30, 0), d], .016, "gold", n=3, segs=3, ends=False), ball(s, col, "glow", *d, n=8, k=4)]
        if col == "peri": M += place([sheet([[(r_*sin(t), 0, r_*cos(t)) for t in np.linspace(0, 2*pi, 13)] for r_ in (s*1.35, s*1.95)], "gold", "glow", out=(0, q, 0)) for q in (1, -1)], *d, tilt=20, lean=16)
    return bright(still(M), .75)


# ---------------------------------------------------------------- the house
def parts():
    M = []; add = lambda n, *m: M.append((n, flatten(m))); gap = dict(a0=16.6, a1=343.4)
    add("wall", spin([(RW + .20, 0), (RW + .20, .20), (RW + .12, .28), (RW - .1, .28)], "stone", "stone", 24), still([spin([(RW + .03, .25), (RW + .03, .92)], "peri", "planks", 22, **gap), spin([(RW + .03, .90), (RW + .10, .92), (RW + .10, 1.0), (RW, 1.03)], "white", n=22, crease=180, **gap), spin([(RW, 1.0), (RW, 1.76)], "paper", "plaster", 22, **gap), spin([(RW, 1.76), (RW, 2.45)], "paper", "plaster", 24), spin([(RW + .04, 2.42), (RW + .04, 2.80)], "navy", n=24)]))
    add("frieze", [at(a, dot5(.14, .04), 2.61, RW + .055) for a in range(0, 360, 24)])
    add("gallery", spin([(RW, 2.76), (RG - .08, 2.82), (RG, 2.86), (RG, 2.97), (RG - .05, YG), (RD - .1, YG)], "white", n=28, crease=50), spin([(RD - .06, YG - .02), (RD - .06, YD - .1)], "paper", "plaster", 24))
    st = (-34, -138); up = -152     # the stair: from here to there; the rail begins again behind it
    add("rail", [tube(arc(RG - .10, YG + h, up + 14, up - 318, 22), w, "gold", n=n, segs=22) for h, w, n in ((.62, .048, 4), (.32, .03, 3))], [pole(sin(rad(a))*(RG - .10), cos(rad(a))*(RG - .10), YG - .02, YG + .62, .07, "white") for a in np.linspace(up + 14, up - 318, 14)])
    k = 13; A = np.linspace(st[0], st[1], k + 1); steps = []
    for i in range(k): y = YG*(i + 1)/(k + 1); m = block(sector(A[i], A[i + 1], RW - .02, RW + .72, 1), .0, y, "paper", "plaster", .02, "woodL"); steps.append(m)
    add("stair", still(steps), tube([((RW + .66)*sin(rad(a)), .62 + YG*(q + .4)/(k + 1), (RW + .66)*cos(rad(a))) for q, a in zip(np.linspace(0, k, 8), np.linspace(*st, 8))], .042, "gold", n=4, segs=10), [pole(sin(rad(a))*(RW + .66), cos(rad(a))*(RW + .66), YG*(q)/(k + 1), .62 + YG*(q + .4)/(k + 1), .07, "white") for q, a in zip(np.linspace(.5, k - .5, 6), np.linspace(st[0] - 4, st[1] + 4, 6))])
    ro = RW + .72; e = np.array((sin(rad(-138)), 0, cos(rad(-138)))); f = np.array((-cos(rad(-138)), 0, sin(rad(-138)))); w_ = lambda q, y, o: e*q + (0, y, 0) + f*o
    END = [quad(w_(RW, 0, .03), w_(ro + .03, 0, .03), w_(ro + .03, .92, .03), w_(RW, .92, .03), f, "peri", "planks"), quad(w_(RW, .91, .09), w_(ro + .09, .91, .09), w_(ro + .09, 1.0, .09), w_(RW, 1.0, .09), f, "white"), quad(w_(RW, 1.0, .09), w_(ro + .09, 1.0, .09), w_(ro, 1.03, -.01), w_(RW, 1.03, -.01), f*.2 + (0, 1, 0), "white")]
    low = 360 - 138; hi_ = 360 - 66; add("stair foot", still([spin([(ro + .03, 0), (ro + .03, .92)], "peri", "planks", 9, a0=low, a1=hi_), spin([(ro + .02, .90), (ro + .09, .92), (ro + .09, 1.0), (ro, 1.03)], "white", n=9, crease=180, a0=low, a1=hi_), END]), at(-114, [hoop(circle(.27, n=12), .09, -.06, .08), pane(circle(.27, n=12), .02), board(rect(.045, .54, 0, -.27), 0, .05, "white", r=.01), board(rect(.54, .045, 0, -.022), 0, .045, "white", r=.01)], 1.72, ro))
    add("dome", bright(dome_(), .6)); add("telescope", place(telescope(), 0, YD + .20, 0, turn=AZ, tilt=-EL, s=1.16))
    add("figures", constellation("cat", 22, 36, 1.0), constellation("book", -118, 36, 1.0, lean=6), constellation("sprig", 92, 38, 1.0, lean=-8))
    tiny = [(-160, 22), (-155, 58), (170, 30), (-85, 18), (-150, 38), (-92, 62), (58, 58), (62, 20), (4, 14), (0, 62), (120, 24), (112, 64)]
    add("tiny stars", [place(dot5(.085 + .03*(i % 3 == 0), .03, "white"), *(np.array((sin(rad(a))*cos(rad(e)), sin(rad(e)), cos(rad(a))*cos(rad(e))))*(RD + .012) + (0, YD, 0)), turn=a, tilt=-e) for i, (a, e) in enumerate(tiny)])
    # the tower with the small dome
    a = 146; tx, tz = sin(rad(a))*3.05, cos(rad(a))*3.05; P = circle(.26, n=12); win = [hoop(P, .08, -.08, .08), pane(P, .02), board(rect(.045, .52, 0, -.26), 0, .05, "white", r=.01)]
    add("tower", place([spin([(1.02, 0), (1.02, .20), (.94, .28)], "stone", "stone", 14), still([spin([(.92, .26), (.92, .92)], "peri", "planks", 14), spin([(.92, .92), (.88, 4.9)], "paper", "plaster", 14)]), spin([(.90, 4.62), (1.06, 4.80), (1.06, 4.94), (.92, 5.0)], "gold", n=14, crease=60), spin([(.96, 4.96), (.98, 5.25), (.88, 5.62), (.62, 5.94), (.30, 6.10), (0, 6.14)], "blue", n=14, crease=180), spin([(.10, 6.10), (.05, 6.22), (.04, 6.45)], "gold", n=6), *place(star5(.34, .12, "gold", "glow"), 0, 6.74, 0, turn=-20), *[place(win, sin(rad(b))*.90, y, cos(rad(b))*.90, turn=b) for b, y in ((40, 4.05), (120, 2.2), (215, 3.3))]], tx, 0, tz))
    # the entrance: a short porch with a half round roof
    P = arch(1.24, 2.10, n=11); q = moon(.27, 0, 1.42, .62, 9)
    add("door", place([hoop(P, .20, RW - .35, RW + .46, "white", deep=.40), *bright(board(P, RW - .06, RW + .06, "blue", "planks", .02, holes=[circle(.335, 0, 1.42, 16)])), pane(circle(.345, 0, 1.42, 16), RW + .012), hoop(circle(.30, 0, 1.42, 16), .07, RW, RW + .11, "gold", deep=.12), board(moon(.24, .02, 1.42, .55, 8), RW + .02, RW + .085, "gold", "glow", r=.01), spin([(0, 0), (.05, .015), (.06, .06), (.04, .10), (0, .11)], "gold", "shine", 7, .44, .98, RW + .06)], 0, .30, 0))
    G = [[((.86 + .10*j)*cos(t), 1.52 + .30 + (.86 + .10*j)*sin(t), RW + z) for t in np.linspace(-.12, pi + .12, 13)] for j, z in ((0, -.3), (0, .74))]; G2 = [[(x*1.13, 1.82 + (y - 1.82)*1.13, z) for x, y, z in r_] for r_ in G]
    add("porch", still([sheet(G2, "blue", "tiles", out=nrm(np.array(G2).reshape(-1, 3) - (0, 1.8, RW))*(1, 1, 0)), sheet(G, "white", out=-nrm(np.array(G).reshape(-1, 3) - (0, 1.8, RW))*(1, 1, 0)), sheet([G[1], G2[1]], "white", out=(0, 0, 1)), *[quad((s*.853, 1.71, RW - .3), (s*.853, 1.71, RW + .74), (s*.965, 1.70, RW + .74), (s*.965, 1.70, RW - .3), (0, -1, 0), "white") for s in (1, -1)]]), [spin([(.13, 0), (.13, .10), (.085, .16), (.085, 1.32), (.13, 1.38), (.13, 1.48)], "white", n=9, x=s*.91, y=.26, z=RW + .58) for s in (1, -1)], place(star5(.20, .07, "gold", "glow"), 0, 2.56, RW + .76))
    add("steps", still([block([(-1.25, RW - .3), (1.25, RW - .3), (1.25, RW + .82), (-1.25, RW + .82)][::-1], 0, .315, "stone", "stone"), block([(-1.0, RW + .7), (1.0, RW + .7), (1.0, RW + 1.12), (-1.0, RW + 1.12)][::-1], 0, .155, "stone", "stone"), place(sheet([[(-.5, 0, 0), (.5, 0, 0)], [(-.5, 0, .4), (.5, 0, .4)]], "navy", out=(0, 1, 0)), 0, .323, RW + .28)]))
    # windows with books and flowers
    P = arch(.86, 1.30, n=7); w = [hoop(P, .11, -.24, .09), pane(P, .02, "books"), board(rect(.045, 1.28), 0, .055, "white", r=.01), board(rect(.84, .045, 0, .62), 0, .05, "white", r=.01)]
    add("windows", [at(a, [*w, *(flowers(1.02, c, -.20, .13, 5, "white", i + 2) if c else [box(1.16, .07, .22, "white", y=-.11, z=.07, r=.02, under=True)])], 1.10) for i, (a, c) in enumerate(((44, ("gold", "white")), (92, None), (-162, ("gold", "pinkL", "white"))))])
    add("portholes", [at(a, [hoop(circle(.18, n=8), .065, -.06, .07, "gold"), pane(circle(.18, n=8), .02)], 3.32, RD - .06) for a in (32, 74, 196, 238)])
    add("scope", place(small_scope(), 2.42, 0, 3.02, turn=-58), place(rabbit(), 2.86, .14, 2.72, turn=-50, s=1.15), place(box(.42, .15, .36, "wood", "boards", r=.03), 2.87, 0, 2.70, turn=-50)); add("sphere", place(sphere(), -2.05, 0, 3.35))
    add("green", clump([((1.55, .20, 3.10), (.30, .30, .28)), ((1.86, .14, 2.95), (.24, .24, .22))], "mint", 3, -.03), clump([((-1.52, .18, 3.0), (.27, .28, .26))], "sage", 5, -.03), clump([((-1.10, .22, -3.02), (.36, .34, .30)), ((-1.62, .18, -3.10), (.34, .28, .28)), ((-2.02, .14, -2.98), (.26, .22, .24))], "mint", 6, -.03), clump([((-3.42, .18, 1.42), (.24, .30, .26))], "mint", 8, -.03))
    return M
def obs(): return [m for _, m in parts()]
MOB = (0, 4.12, 3.47)
if __name__ == "__main__":
    M = obs() + [spin([(.11, 2.74), (.11, 2.90), (.05, 2.98), (.045, 3.74), (.09, 3.78), (.07, 3.84), (0, 3.86)], "gold", n=7, z=3.47)]
    m = together(M, {"obs__planets": (planets(), MOB)}); main = m.pop("main"); P = np.vstack([main["p"], m["obs__planets"]["p"] + MOB]); print("min", P.min(0).round(2), "max", P.max(0).round(2))
    write(os.path.join(HERE, "..", "out", "obs.glb"), {"obs": main, **m}, {"obs": {"lamps": [[-1.6, 5.4, 1.4, 1.3], [0, 4.12, 3.6, .8], [0, 1.6, 3.4, .5]], "top": round(float(P[:, 1].max()), 2)}, "obs__planets": {"at": list(MOB), "spin": [0, .35, 0]}})
