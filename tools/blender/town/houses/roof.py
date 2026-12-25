# 屋上テラス: a slim yellow house of three floors that carries a garden. Its water tank is a sleeping white cat; a stair winds round the walls up to the striped parasol, the deck chairs and the washing.
from akit import *

SW, SD = 3.70, 3.40                  # the house
Y1, Y2, YD = 2.40, 4.08, 5.16       # floors, the deck
def cat_tank(r=1.0):
    """The round water tank as a sleeping calico cat, soft as a bun; looks toward +z; foot at the origin, 1.5 high without the ears."""
    way = [(r*.70, 0), (r*.93, .12), (r*1.05, .38), (r*1.07, .66), (r*.98, .95), (r*.79, 1.20), (r*.50, 1.39), (r*.22, 1.48), (0, 1.50)]; C = curve([(a, b, 0) for a, b in way], 48); M = [spin(way, "paper", "lamp", n=20, crease=180)]
    prof = lambda y: float(np.interp(y, C[:, 1], C[:, 0]))
    def on_(P, col, y0, a0=0, z=.012, pat="plain"):   # an outline laid on the belly of the tank
        P = np.asarray(P, float); rr = prof(y0); p = [((prof(y0 + y) + z)*sin(rad(a0) + x/rr), y0 + y, (prof(y0 + y) + z)*cos(rad(a0) + x/rr)) for x, y in P]; n = [(q[0], .1, q[2]) for q in p]; return make(p, n, tessellate_polygon([[Vector((x, y, 0)) for x, y in P]]), col, pat, step=99)
    def patch(size, col, tilt, a0, wob=0.0, n=12, rows=4):
        """A round patch of fur: tilt = how far down from the crown its middle lies (0..1 along the line of the body), a0 = where round the body."""
        L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]); at = lambda s_: (np.interp(np.abs(s_), L[-1] - L[::-1], C[::-1, 0]), np.interp(np.abs(s_), L[-1] - L[::-1], C[::-1, 1])); G = []; m0 = tilt*L[-1]
        R0, Y0 = at(m0); e = np.array((R0*sin(rad(a0)), Y0, R0*cos(rad(a0)))); mid = np.array((0, .72, 0)); f = nrm(e - mid); u = nrm(np.cross((0, 1., 0), f)); v = np.cross(f, u); P0 = C[:, 0]; ang = np.arctan2(C[:, 1] - .72, C[:, 0]); dist = np.hypot(C[:, 1] - .72, C[:, 0]); o = np.argsort(ang)
        for q in np.linspace(0, 1, rows):
            row = []
            for t in np.linspace(0, 2*pi, n + 1): w = size*q*(1 + .10*sin(3*t + wob)); d = nrm(f*cos(w) + (u*cos(t) + v*sin(t))*sin(w)); el = math.atan2(d[1], math.hypot(d[0], d[2])); row.append(mid + d*(np.interp(el, ang[o], dist[o]) + .014))
            G.append(row)
        G = np.array(G); return sheet(G, col, "glow", out=G - mid)
    def line(P, col, y0, a0=0, w=.022): rr = prof(y0); return tube([((prof(y0 + y) + .012)*sin(rad(a0) + x/rr), y0 + y, (prof(y0 + y) + .012)*cos(rad(a0) + x/rr)) for x, y in P], w, col, n=3, segs=(len(P) - 1)*2 if len(P) > 2 else 1, ends=False)
    for q, c in ((-1, "gold"), (1, "woodL")):
        ear = spin([(r*.36, 0), (r*.29, .20), (r*.15, .40), (r*.05, .50), (0, .52)], c, "glow", n=10, crease=180, sz=.55); M += place(ear, q*r*.56, 1.13, .02, lean=-q*24) + place(make([(-.17*r, .10, .185*r), (.17*r, .10, .185*r), (0, .40, .105*r)], [(0, .2, 1)]*3, [(0, 1, 2)], "pink", "glow"), q*r*.56, 1.13, .03, lean=-q*24)
        M += [line([(q*x, y) for x, y in ((.19, .02), (.30, -.06), (.44, -.06), (.55, .02))], "ink", .72, w=.028), on_([(q*.62 + x*1.3, y) for x, y in circle(.10, n=10)], "pink", .49, pat="glow")] + [line([(q*.74, y0), (q*1.02, y1)], "soil", .56, w=.015) for y0, y1 in ((.05, .10), (-.05, -.06))]
        M += [line([(0, -.02), (q*.05, -.085), (q*.12, -.085), (q*.16, -.03)], "ink", .54, w=.021)]
    M += [on_([(-.06, .035), (.06, .035), (0, -.035)], "rose", .56, z=.022, pat="glow"), patch(.44, "gold", .24, -58, 1), patch(.40, "woodL", .24, 62, 2), patch(.52, "gold", .36, 205, 0), patch(.42, "woodL", .62, -112, 1)]
    M += [spin([(r*.90, -.03), (r*1.02, .02), (r*1.03, .12), (r*.95, .17)], "tealD", n=20, crease=180), ball(.10, "gold", "glow", y=.07, z=r*1.07, n=8, k=4)]
    return M + [tube([(-.10, .22, -r*.90), (.20, .10, -r*1.24), (.66, .30, -r*1.36), (.70, .74, -r*1.28), (.46, 1.04, -r*1.22), (.30, .92, -r*1.26)], [.12, .14, .145, .14, .13, .10], "paper", "lamp", n=8, segs=12), tube([(.60, .90, -r*1.25), (.46, 1.04, -r*1.22), (.30, .92, -r*1.26), (.28, .87, -r*1.265)], [.139, .150, .12, .06], "woodL", "glow", n=8, segs=5)]
def lit(G, i, col, out, n0=0, white="white"):
    """One stripe of an awning: every second one lets the light through at night."""
    q = i % 2 == 0; m = sheet(G, col if q else white, "glow" if q else "plain", out=out); m["step"][:] = 99; return m
def parasol(r=1.3, h=2.1, col="gold", n=10):
    """A big striped parasol, foot at the origin; its coloured stripes shine at night."""
    way = [(0, h), (r*.35, h - .10), (r*.72, h - .30), (r, h - .56)]; A = np.linspace(0, 2*pi, n + 1); M = [spin([(.30, 0), (.30, .07), (.10, .12)], "white", n=10), rod((0, .05, 0), (0, h, 0), .042, "white", 6), ball(.08, "gold", "glow", y=h + .05, n=6, k=3)]
    G = np.array([[(q*sin(a), y, q*cos(a)) for a in A] for q, y in way]); M += [lit(G[:, i:i + 2], i, col, (0, 1, 0)) for i in range(n)] + [sheet(G - (0, .02, 0), "cream", out=(0, -1, 0))]
    e = lambda a: r*cos(pi/n)/cos((a % (2*pi/n)) - pi/n)
    for i in range(n): B = np.linspace(A[i] + 1e-6, A[i + 1] - 1e-6, 5); V = np.array([[(e(a)*1.004*sin(a), h - .56 - v*(.35 + .65*sin(pi*k/4)), e(a)*1.004*cos(a)) for k, a in enumerate(B)] for v in (0, .16)]); o = V*(1, 0, 1); M += [lit(V, i, col, o), sheet(V, "cream", out=-o)]
    return M
def lit_cloth(w, col="gold", y=0, out=.75, drop=.42, n=9, valance=.15):
    """cloth() whose coloured stripes let the light through at night."""
    A = (0, .35, .72, 1.0); G = np.array([[((i/n - .5)*w*(1 + .10*a), y - drop*(.20*a + .80*a**2.2), out*a) for i in range(n + 1)] for a in A]); M = [lit(G[:, i:i + 2], i, col, (0, .8, .7)) for i in range(n)] + [sheet(G - (0, .012, 0), "cream", out=(0, -1, -.4))]
    for i in range(n): V = np.array([[(((i + k/4)/n - .5)*w*1.10, y - drop - (v*(.30 + .70*sin(pi*k/4)) if v else 0), out + (.02 if v else 0)) for k in range(5)] for v in (0, valance)]); M.append(lit(V, i, col, (0, 0, 1)))
    for q in (-1, 1): E = G[:, 0 if q < 0 else n]; k = len(A); p = np.vstack([E, [(E[0][0], y - drop, 0)], [(E[-1][0], y - drop, out)]]); t = [(k, k + 1, 2), (k, 2, 1), (k, 1, 0), (2, 3, k + 1)]; M += [make(p + (q*.004*j, 0, 0), [(q*j, 0, 0)]*(k + 2), t, "white", step=99) for j in (1, -1)]
    return M
def deckchair(col="coral", col2=None):
    """A folding chair with striped cloth, looks toward +z, foot at the origin."""
    M = [rod((x, .02, .42), (x, .98, -.40), .022, "woodL", 4) for x in (-.27, .27)] + [rod((x*.9, .02, -.38), (x*.9, .50, .36), .022, "woodL", 4) for x in (-.27, .27)] + [rod((-.27, .98, -.40), (.27, .98, -.40), .022, "woodL", 4), rod((-.25, .50, .36), (.25, .50, .36), .022, "woodL", 4)]
    P = curve([(0, .97, -.39), (0, .52, -.18), (0, .27, .06), (0, .34, .24), (0, .50, .37)], 6); G = np.array([[p + (x, 0, 0) for x in (-.23, .23)] for p in P]); uv = np.array([[(x, i*.3) for x in (0, 5)] for i in range(7)]).reshape(-1, 2)
    return M + [sheet(G, col, "stripe", uv=uv, out=(0, 1, .4)), sheet(G - (0, .012, 0), col, "stripe", uv=uv, out=(0, -1, -.4))]
def washing(a, b, sag=.16):
    """A line with washing from a to b: shirt, towel, socks, a star cloth."""
    a, b = np.array(a, float), np.array(b, float); at = lambda t: a + (b - a)*t - np.array((0, sag*4*t*(1 - t), 0)); L = np.linalg.norm((b - a)*(1, 0, 1)); turn = -math.degrees(math.atan2(b[2] - a[2], b[0] - a[0])); M = [tube([at(t) for t in np.linspace(0, 1, 6)], .010, "white", n=3, segs=8, ends=False)]
    tee = [(-.13, -.44), (.13, -.44), (.13, -.18), (.22, -.22), (.27, -.10), (.13, 0), (-.13, 0), (-.27, -.10), (-.22, -.22), (-.13, -.18)]; sock = [(-.05, 0), (.05, 0), (.05, -.17), (.13, -.22), (.12, -.28), (-.03, -.28), (-.05, -.22)]
    for t, P, c, pat in ((.24, tee, "sky", "plain"), (.52, rect(.32, .42, 0, -.42), "coral", "stripe"), (.76, sock, "white", "plain"), (.87, sock, "white", "plain")):
        uv = [(x*14, y) for x, y in P] if pat == "stripe" else None; p = at(t); M += [m for f in (0, 1) for m in place(plate(P if not f else [(-x, y) for x, y in P], .004, c, pat, uv=uv), *p, turn=turn + 180*f)]
    return M
def shine(m): m["c"][:, 3] = PAT["glow"]; return m
def quad(a, b, c, d, n, col, pat="plain"): return make([a, b, c, d], [n]*4, [(0, 1, 2), (0, 2, 3)], col, pat, step=99)
def flight(x0, z0, x1, z1, y0, y1, side=1, w=.80, up=.46, down=.30, floor=False, col="white", tread="cream", cap="blue"):
    """A solid stair of plaster along a wall, from (x0, z0) at height y0 to (x1, z1) at y1: closed below, with a low thick wall on the outer side (side +1 = left when going up). floor: it stands on the ground."""
    A, B = np.array((x0, y0, z0), float), np.array((x1, y1, z1), float); d = B - A; L = math.hypot(d[0], d[2]); f = np.array((d[0]/L, 0, d[2]/L)); o = np.array((f[2], 0, -f[0]))*side; U = np.array((0, 1., 0)); n = max(3, round((y1 - y0)/.235)); M = []; h = w/2; t = .13
    for i in range(n): a, b = A + f*L*i/n + U*(y1 - y0)*(i + 1)/n, A + f*L*(i + 1)/n + U*(y1 - y0)*(i + 1)/n; q = U*(y1 - y0)/n; e = o*(h - t); g = o*h; M += [quad(a - g, a + e, b + e, b - g, U, tread), quad(a - g - q, a + e - q, a + e, a - g, -f, col)]
    lo = lambda P: P*(1, 0, 1) if floor else P - U*down; S = nrm(np.cross(f*L + U*(y1 - y0), o)); S = S*np.sign(S[1]); g, e = o*h, o*(h - t); T = U*up
    M += [quad(lo(A) + g, lo(B) + g, B + g + T, A + g + T, o, col, "plaster"), quad(A + e, B + e, B + e + T, A + e + T, -o, col), quad(A + e*.98 + T, B + e*.98 + T, B + g*1.05 + T, A + g*1.05 + T, S, cap), quad(A + g*1.05 + T - U*.10, B + g*1.05 + T - U*.10, B + g*1.05 + T, A + g*1.05 + T, o, cap), quad(lo(A) + g, A + g + T, A + e + T, lo(A) + e, -f, col)]
    if not floor: M += [quad(lo(A) + g, lo(B) + g, lo(B) - g, lo(A) - g, -S, col), quad(lo(A) - g, lo(B) - g, B - g, A - g, -o, col), quad(lo(A) - g, lo(A) + g, A + g, A - g, -f, col)]
    return M
def landing(x, z, y, walls_, w=.80, d=.80, up=.46, down=.30, floor=False, col="white", cap="blue"):
    """A floor where the stair turns, with low walls on the sides of walls_ (letters f k l r)."""
    M = cube(w, y - (0 if floor else y - down), d, col, "plaster", x=x, y=0 if floor else y - down, z=z, f="fklr" + ("" if floor else "b")) + cube(w, .001, d, "cream", x=x, y=y, z=z, f="t"); t = .13
    for k in walls_:
        a, b, c, e = {"f": (x, z + d/2 - t/2, w, t), "k": (x, z - d/2 + t/2, w, t), "l": (x - w/2 + t/2, z, t, d), "r": (x + w/2 - t/2, z, t, d)}[k]; M += cube(c, up, e, col, x=a, y=y, z=b, f="fklr") + cube(c + .04, .10, e + .04, cap, x=a, y=y + up - .09, z=b, f="fklrt")
    return M
def corbel(foot, top, r=.44, h=1.0, n=8, col="white"):
    """A round bracket that grows out of the wall at foot and carries the middle of a landing at top: (x, y, z)."""
    a, b = np.array(foot, float), np.array(top, float); G = []
    for t, q in ((0, .10), (.45, .30), (.80, .72), (1, 1.0)): c = a + (b - a)*np.array((t**1.3, t, t**1.3)); G.append([c + r*q*np.array((sin(u), 0, cos(u))) for u in np.linspace(0, 2*pi, n + 1)])
    G = np.array(G); return [sheet(G, col, out=(G - G.mean(1, keepdims=True)) - (0, .1, 0))]
def handrail(P, k=4, h=.60, col="white"):
    """A plain thick rail on few posts along points of the floor."""
    P = [np.asarray(p, float) for p in P]; M = []
    for a, b in zip(P[:-1], P[1:]): m = max(1, k if isinstance(k, int) else 2); M += [tube([a + (0, h, 0), b + (0, h, 0)], .055, col, n=6, segs=1, ends=False)] + [tube([a + (b - a)*i/m, a + (b - a)*i/m + (0, h, 0)], .045, col, n=4, segs=1, ends=False) for i in range(m)]
    return M

def kitten(col="stoneD", bow="gold"):
    """A small cat that sits; looks toward +z."""
    M = [ball(1, col, n=7, k=3, s=(.130, .200, .150), y=.19, z=-.05, low=-60), ball(1, "white", n=6, k=3, s=(.085, .14, .08), y=.19, z=.045), ball(1, col, n=10, k=4, s=(.165, .135, .140), y=.46, z=.03, low=-75), ball(1, "white", n=8, k=3, s=(.085, .055, .06), y=.425, z=.125)]
    for q in (-1, 1):
        M += place([spin([(.060, 0), (0, .115)], col, n=4, sz=.6)], q*.098, .55, .02, lean=-q*12) + place(make([(-.030, .008, .035), (.030, .008, .035), (0, .075, .018)], [(0, .1, 1)]*3, [(0, 1, 2)], "pink"), q*.098, .553, .02, lean=-q*12) + place(plate([(a*.75, b) for a, b in circle(.030, n=8)], 0, "ink"), q*.066, .475, .164, turn=q*22) + [ball(1, "white", n=6, k=2, s=(.045, .035, .06), x=q*.06, y=.03, z=.09, low=-30)]
    return M + [ball(1, "rose", n=5, k=2, s=(.016, .012, .010), y=.445, z=.185), spin([(.095, .335), (.125, .352), (.10, .375)], bow, n=8, crease=180), tube([(.05, .06, -.16), (.20, .06, -.14), (.25, .14, .0), (.20, .22, .02)], [.04, .04, .035, .025], col, n=5, segs=5)]
def roof_house():
    H = {}; X, Z = SW/2, SD/2; cz = -.10; at = lambda M: place(M, 0, 0, cz)
    P = lambda g, r=.26: round_plan(SW + 2*g, SD + 2*g, r + g, 2)
    H["house"] = at(bright([wall_ring(P(0), .22, Y1, "white", step=.95), wall_ring(P(.05), Y1, Y2, "peach", "boards", step=.95), wall_ring(P(.0), Y2, YD, "white", step=1.2)] + [block(P(.16), 0, .24, "stone", "stone", r=.05)] + [block(P(g), y, y + h, c, r=.04, under=True) for g, y, h, c in ((.10, Y1 - .10, .16, "white"), (.12, Y2 - .08, .16, "white"), (.14, YD - .10, .12, "white"))], .74)) + at([shine(block(P(.20), YD - .0, YD + .12, "gold", r=.03, under=True))])
    H["deck"] = at([place(plate([(x, -z) for x, z in P(.02)], 0, "woodL", "planks"), 0, YD + .125, 0, tilt=-90)[0]])
    # the stair winds round: left side up to the back, along the back, up the right side to the deck
    D = YD + .12; g = X + .43; b = -(Z + .43); h1, h2 = 2.05, 3.86; w = .40
    H["stair"] = at(flight(-g, 1.62, -g, b + w, 0, h1, 1, floor=True) + landing(-g, b, h1, "lk", floor=True) + flight(-g + w, b, g - w, b, h1, h2, 1) + landing(g, b, h2, "kr") + flight(g, b + w, g, .74, h2, D, 1) + landing(g, 1.14, D - .004, "rf") + corbel((X - .05, h2 - 1.35, -Z + .05), (g, h2 - .30, b), .40) + corbel((X - .05, D - 1.30, 1.14), (g, D - .30, 1.14), .40))
    # front
    f = lambda M, x=0, y=0: at(on(0, Z, M, x=x, y=y)); W = lambda k, d, M, x=0, y=0: at(on(k, d, M, x=x, y=y))
    H["door"] = f(gate(1.10, 2.02, "blue", "star", step=None) + [box(1.75, .16, .62, "warmstone", "stone", z=.26, y=-.02, r=.05)] + cube(.85, .02, .40, "gold", "stripe", z=.32, y=.14, f="flrt"), -.72, .22) + f(lit_cloth(3.5, "gold", y=2.36, out=.80, drop=.34, n=9), 0, .12) + f(walllamp("navy", s=.95), -1.52, 1.72)
    H["shop"] = f(win(1.35, 1.12, "low", (2, 1)) + flowerbox(1.45, ("coral", "white", "gold"), y=-.38, z=.20), .88, .98)
    H["balcony"] = W(0, Z + .055, [m for q in (-1, 1) for m in place(slab(rect(.34, 1.02), 0, .06, "blue", "planks"), q*.98, .0, .0)] + win(1.40, 1.05, "low", (3, 1), sill=None, n=6) + cube(2.3, .10, .50, "white", y=-.16, z=.25, f="flrtb") + flowerbox(2.1, ("rose", "white", "gold", "coral"), y=-.07, z=.34, box_="blue"), 0, Y1 + .52)
    H["front top"] = [m for x in (-1.05, 0, 1.05) for m in f(win(.56, .74, "arch", (1, 0), t=.08, n=6), x, Y2 + .26)]
    # the other sides
    # in the foot of the stair: a little store with a round-topped door, a star, flowers that climb
    H["left low"] = at(on(3, g + w + .035, rim(arch(.62, 1.10, n=7), .09, .07) + [plate(arch(.62, 1.10, n=7), .02, "blue", "planks")] + [m for m in place(spin([(.035, 0), (.04, .035), (0, .06)], "gold", "shine", 6, crease=180), .20, .50, .02, tilt=90)] + [plate(star(.13, .52), .034, "gold", "glow")][:0] + [place(plate(star(.13, .52), .030, "gold", "glow"), 0, .78, 0)], x=-1.42, y=.12) + on(3, g + w, climber([(.0, .16, .30), (.26, .12, .24), (.06, .52, .22)], "leaf1", 5, ("rose", "white"), 5, size=.09), x=-.62, y=.0)) + W(3, X, slab(circle(.24, n=12), 0, .05, "blue") + [plate(star(.15, .52), .055, "gold", "glow")], 1.15, 1.72)
    H["left"] = W(3, X + .04, win(.92, .98, "arch") + flowerbox(1.0, ("white", "rose"), y=-.33, z=.19), 0, Y1 + .56) + W(3, X, win(.56, .74, "arch", (1, 0), t=.08, n=6), -.8, Y2 + .26) + W(3, X, win(.56, .74, "arch", (1, 0), t=.08, n=6), .8, Y2 + .26)
    H["right"] = W(1, X, win(1.1, 1.02, "low", (2, 1)), .15, 1.0) + W(1, X, bench(1.6, "wood", ("gold", "sky")), .15, .0) + W(1, X + .04, win(.92, .92, "arch"), .55, Y1 + .42)
    H["back"] = W(2, Z, gate(.95, 1.86, "blue", "round", step=None) + [box(1.3, .14, .40, "warmstone", "stone", z=.2, y=-.02, r=.04)], -.75, .22) + W(2, Z + .02, win(.66, .66, "round", (1, 1), t=.09, n=12), .62, .98) + W(2, Z, win(.56, .74, "arch", (1, 0), t=.08, n=6), .95, Y2 + .26) + W(2, Z, win(.56, .74, "arch", (1, 0), t=.08, n=6), .0, Y2 + .26) + W(2, Z + .05, win(.62, .62, "round", (1, 1), t=.09, n=12), 1.10, Y1 + .98)
    # the garden on the roof
    # right in front: two deck chairs, a table with an open book, the parasol over them; the cat sleeps behind on the left; flowers stand low so that nothing hides
    e = X + .08; q = Z + .08; H["rail"] = at(handrail([(e, D, .74), (e, D, -q), (-e, D, -q), (-e, D, q), (e, D, q)], 3, .60) + handrail([(e, D, q), (e, D, 1.54)], 1, .60))
    H["hedge"] = at([fluffy([((x, D + .16, z), r) for x, z, r in ((-1.62, 1.56, (.30, .26, .26)), (-1.12, 1.60, (.34, .21, .24)), (-.58, 1.60, (.32, .23, .24)), (-1.66, 1.02, (.24, .24, .34)))], "leaf1", 5, 1, ground=D + .0)] + [place(small_bloom(c), x, D + y, z, tilt=t, turn=u, s=.115)[0] for x, y, z, c, t, u in ((-1.60, .34, 1.74, "rose", -40, -10), (-1.24, .26, 1.80, "white", -25, 0), (-.92, .30, 1.76, "gold", -35, 5), (-.56, .30, 1.78, "rose", -30, 0), (-1.86, .28, 1.0, "gold", -30, -90))])
    H["cat"] = at(bright(place([spin([(.80, 0), (.80, .54)], "white", "planks", n=14), spin([(.96, .48), (1.02, .55), (.96, .63), (.80, .64)], "gold", "glow", n=16, crease=180)] + place(cat_tank(1.0), 0, .61, 0, s=.88) + [ball(1, "paper", "lamp", x=q_*.36, y=.70, z=.92, n=7, k=4, s=(.17, .12, .20)) for q_ in (-1, 1)], -.96, D, -.66, turn=8), .86))
    H["parasol"] = at(place(parasol(1.22, 2.78, "gold", 10), 1.10, D, .22, tilt=3, lean=-3)); H["chairs"] = at(place(deckchair("coral"), .66, D, 1.06, turn=-6) + place(deckchair("teal"), 1.60, D, .98, turn=8))
    H["table"] = at(place([spin([(.15, 0), (.03, .05), (.03, .40)], "white", n=6, crease=80), spin([(.22, .38), (.27, .41), (.24, .45)], "coral", n=12, crease=60), disc(.245, .45, "white", n=12)] + place(open_book(.62, "white"), 0, .60, .02, tilt=-28) + place(small_cup("teal", .8), .13, .45, .12), 1.10, D, 1.42))
    H["tree"] = at(place([spin([(.16, 0), (.22, .28), (.27, .29), (.27, .39)], "terra", n=9), rod((0, .3, 0), (0, .8, 0), .035, "bark", 4), fluffy([((0, .98, 0), .34)], "leaf1", 3, 1.25, bump=.03)] + [ball(1, "yellow", "shine", x, y, z, n=5, k=3, s=(.055, .07, .055)) for x, y, z in ((.18, .95, .30), (-.20, 1.05, .28), (-.02, .82, .32), (-.32, .92, .02), (.30, 1.12, .10))], 1.40, D, -1.15, s=.90))
    px, pz = 1.74, 1.70; H["washing"] = at([rod((x, D, z), (x, D + y, z), .045, "white", 5) for x, z, y in ((px, pz, 2.0), (-px, pz, 2.0), (px, -1.62, 1.75), (.10, -1.62, 1.75))] + washing((px, D + 1.66, -1.62), (.10, D + 1.66, -1.62), .06))
    H["lights"] = at(string_of_lights((-px, D + 1.98, pz), (px, D + 1.98, pz), 8, .26, r=.070, segs=9) + string_of_lights((px, D + 1.98, pz), (px, D + 1.75, -1.62), 6, .26, r=.070) + [place(spin([(0, -.10), (.085, -.02), (0, .07)], "lamp", "lamp", 6, crease=180), x, YD - .19, Z + .20)[0] for x in (-1.6, -.8, 0, .8)])
    # on the ground: letter box, pots, a board with the parasol, a kitten; ivy that hangs down from the garden
    H["ivy"] = at(climber([(0, .0, .30), (.10, -.42, .26), (-.06, -.80, .22), (.08, -1.12, .17), (-.42, -.10, .26), (-.50, -.44, .17)], "leaf1", 3, ("white", "gold"), 6, size=.10)) if 0 else at(place(climber([(0, .0, .30), (.10, -.42, .26), (-.06, -.80, .22), (-.42, -.10, .26), (-.50, -.44, .17)], "leaf1", 3, ("white", "gold"), 4, size=.11), 1.62, YD - .02, Z + .03))
    H["ground"] = place([spin([(.16, 0), (.225, .28), (.27, .29), (.27, .39)], "blue", n=10)] + place(heap(("gold", "white", "rose"), .31, 3, 4, size=.11), 0, .52, 0), 2.08, 0, 2.02) + place(heap(("rose", "white"), .36, 7, 4, size=.10), 1.52, .20, 2.08) + place([rod((0, 0, 0), (0, .72, 0), .045, "white", 5)] + cube(.30, .10, .42, "gold", y=.70, f="flrb") + [tube([(0, .80, -.21), (0, .80, .21)], .15, "gold", n=8, segs=1), *place(plate(star(.075, .5), 0, "white"), 0, .80, .268), *cube(.02, .20, .05, "coral", x=.17, y=.80, z=-.08, f="flrkt")], -1.72, 0, 2.42)
    H["board"] = place(slab(soft(rect(.60, .86), .08, 1), -.03, .03, "wood", back=True) + [plate(rect(.48, .70, 0, .08), .034, "navyD"), plate([(-.17, .46), (.17, .46), (.13, .57), (0, .64), (-.13, .57)], .038, "gold"), plate([(-.055, .46), (.055, .46), (.03, .60), (0, .64), (-.03, .60)], .041, "white"), plate(rect(.024, .26, 0, .20), .038, "white")], .98, .04, 2.98, turn=8, tilt=-12)
    H["kitten"] = place(kitten(), .42, .0, 2.72, turn=-14, s=1.1)
    S = lambda y: 1 + .10*np.minimum(((np.minimum(y, D) - 2.75)/2.75)**2, 1.2); H = {k: warp(v, lambda p: np.stack([p[:, 0]*S(p[:, 1]), p[:, 1], p[:, 2]*S(p[:, 1])], 1)) if k not in ("ground", "board", "kitten") else v for k, v in H.items()}
    return H
if __name__ == "__main__":
    finish("roof", roof_house(), lamps=[(-.95, 6.6, .1, .75), (1.05, 7.2, 1.2, .45), (-1.65, 1.7, 2.1, .3), (.9, 1.7, 2.0, .45), (0, 3.4, 2.0, .35)], fast="fast" in sys.argv)
