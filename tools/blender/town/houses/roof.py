# 屋上テラス: a slim yellow house of three floors that carries a garden. Its water tank is a sleeping white cat; a stair winds round the walls up to the striped parasol, the deck chairs and the washing.
from akit import *

SW, SD = 3.70, 3.40                  # the house
Y1, Y2, YD = 2.40, 4.08, 5.16       # floors, the deck
def cat_tank(r=1.0):
    """The round water tank with the face of a sleeping cat; looks toward +z; foot at the origin."""
    way = [(r*.90, 0), (r*1.0, .10), (r*1.05, .55), (r*1.02, 1.05), (r*.86, 1.38), (r*.50, 1.58), (0, 1.66)]; M = [spin(way, "paper", "lamp", n=18, crease=180)]
    prof = lambda y: float(np.interp(y, [h for _, h in way], [q for q, _ in way]))
    def on_(P, col, y0, a0=0, z=.012, pat="plain"):   # an outline laid on the belly of the tank
        P = np.asarray(P, float); rr = prof(y0); p = [((prof(y0 + y) + z)*sin(rad(a0) + x/rr), y0 + y, (prof(y0 + y) + z)*cos(rad(a0) + x/rr)) for x, y in P]; n = [(q[0], .1, q[2]) for q in p]; return make(p, n, tessellate_polygon([[Vector((x, y, 0)) for x, y in P]]), col, pat, step=99)
    def patch(rad_, col, y0, a0, sx_=1.15):
        rr = prof(y0); G = []
        for q in (0, .5, 1):
            row = []
            for t in np.linspace(0, 2*pi, 11): w = rad_*q*(1 + .10*sin(3*t + a0)); x, y = w*cos(t)*sx_, w*sin(t); R_ = prof(y0 + y) + .010; row.append((R_*sin(rad(a0) + x/rr), y0 + y, R_*cos(rad(a0) + x/rr)))
            G.append(row)
        G = np.array(G); return sheet(G, col, "lamp", out=G*(1, 0, 1) + (0, .05, 0))
    def line(P, col, y0, a0=0, w=.022): rr = prof(y0); return tube([((prof(y0 + y) + .012)*sin(rad(a0) + x/rr), y0 + y, (prof(y0 + y) + .012)*cos(rad(a0) + x/rr)) for x, y in P], w, col, n=3, segs=(len(P) - 1)*2 if len(P) > 2 else 1, ends=False)
    for q in (-1, 1):
        ear = spin([(r*.36, 0), (r*.27, .24), (r*.10, .50), (0, .56)], "paper", "lamp", n=9, crease=180, sz=.55); M += place(ear, q*r*.60, 1.18, .02, lean=-q*20) + place(make([(-.17*r, .10, .172*r), (.17*r, .10, .172*r), (0, .42, .085*r)], [(0, .2, 1)]*3, [(0, 1, 2)], "pink"), q*r*.60, 1.18, .03, lean=-q*20)
        M += [line([(q*x, y) for x, y in ((.20, .02), (.31, -.055), (.44, -.055), (.55, .02))], "ink", .72, w=.026), on_([(q*.60 + x*1.25, y) for x, y in circle(.095, n=10)], "pink", .50)] + [line([(q*.70, y0), (q*.98, y1)], "stoneD", .56, w=.014) for y0, y1 in ((.04, .09), (-.05, -.06))]
        M += [line([(0, -.02), (q*.05, -.085), (q*.12, -.085), (q*.16, -.03)], "ink", .55, w=.020)]
    M += [on_([(-.055, .03), (.055, .03), (0, -.035)], "rose", .56, z=.022), patch(.30, "gold", 1.10, 44), patch(.38, "gold", .80, 145), patch(.27, "gold", .60, 238)]
    M += [spin([(r*1.03, .0), (r*1.10, .03), (r*1.08, .13), (r*.99, .15)], "tealD", n=18, crease=180), place(spin([(0, -.10), (.09, -.05), (.09, .05), (0, .10)], "gold", "glow", 8, crease=180), 0, .06, r*1.12)[0]]
    return M + [tube([(0, .20, -r*.98), (.10, .12, -r*1.25), (.42, .22, -r*1.32), (.60, .55, -r*1.12), (.52, .86, -r*1.06)], [.11, .12, .12, .11, .07], "paper", "lamp", n=7, segs=8), tube([(.60, .55, -r*1.12), (.585, .70, -r*1.08), (.52, .88, -r*1.05)], [.122, .112, .07], "gold", "lamp", n=7, segs=3)]
def parasol(r=1.3, h=2.1, col="gold", n=10):
    """A big striped parasol, foot at the origin."""
    way = [(0, h), (r*.35, h - .10), (r*.72, h - .30), (r, h - .56)]; A = np.linspace(0, 2*pi, n + 1); M = [spin([(.30, 0), (.30, .07), (.10, .12)], "white", n=10), rod((0, .05, 0), (0, h, 0), .035, "white", 5), ball(.07, "gold", "shine", y=h + .05, n=6, k=3)]
    G = np.array([[(q*(1 if q == 0 else 1)*sin(a), y - (0 if i % 1 else 0), q*cos(a)) for i, a in enumerate(A)] for q, y in way]); u = np.stack([np.tile(np.arange(n + 1.), (4, 1)), np.repeat(np.arange(4.)[:, None], n + 1, 1)], 2).reshape(-1, 2); M += [sheet(G, col, "stripe", uv=u + (.5, 0), out=(0, 1, 0)), sheet(G - (0, .02, 0), "cream", out=(0, -1, 0))]
    k = n*3; B = np.linspace(0, 2*pi, k + 1); e = lambda a: r*cos(pi/n)/cos((a % (2*pi/n)) - pi/n); V = np.array([[(e(a)*1.004*sin(a), h - .56 - v*(.35 + .65*abs(sin(a*n/2))), e(a)*1.004*cos(a)) for a in B] for v in (0, .15)]); o = V*(1, 0, 1)
    uv = np.stack([np.tile(np.linspace(0, n, k + 1) + .5, (2, 1)), np.repeat([[0.], [1.]], k + 1, 1)], 2).reshape(-1, 2); return M + [sheet(V, col, "stripe", uv=uv, out=o), sheet(V, "cream", out=-o)]
def deckchair(col="coral", col2=None):
    """A folding chair with striped cloth, looks toward +z, foot at the origin."""
    M = [rod((x, .02, .42), (x, .98, -.40), .022, "woodL", 4) for x in (-.27, .27)] + [rod((x*.9, .02, -.38), (x*.9, .50, .36), .022, "woodL", 4) for x in (-.27, .27)] + [rod((-.27, .98, -.40), (.27, .98, -.40), .022, "woodL", 4), rod((-.25, .50, .36), (.25, .50, .36), .022, "woodL", 4)]
    P = curve([(0, .97, -.39), (0, .52, -.18), (0, .27, .06), (0, .34, .24), (0, .50, .37)], 6); G = np.array([[p + (x, 0, 0) for x in (-.23, .23)] for p in P]); uv = np.array([[(x, i*.3) for x in (0, 5)] for i in range(7)]).reshape(-1, 2)
    return M + [sheet(G, col, "stripe", uv=uv, out=(0, 1, .4)), sheet(G - (0, .012, 0), col, "stripe", uv=uv, out=(0, -1, -.4))]
def washing(a, b, sag=.16):
    """A line with washing from a to b: shirt, towel, socks, a star cloth."""
    a, b = np.array(a, float), np.array(b, float); at = lambda t: a + (b - a)*t - np.array((0, sag*4*t*(1 - t), 0)); L = np.linalg.norm((b - a)*(1, 0, 1)); turn = -math.degrees(math.atan2(b[2] - a[2], b[0] - a[0])); M = [tube([at(t) for t in np.linspace(0, 1, 6)], .010, "white", n=3, segs=8, ends=False)]
    tee = [(-.13, -.44), (.13, -.44), (.13, -.18), (.22, -.22), (.27, -.10), (.13, 0), (-.13, 0), (-.27, -.10), (-.22, -.22), (-.13, -.18)]; sock = [(-.05, 0), (.05, 0), (.05, -.17), (.13, -.22), (.12, -.28), (-.03, -.28), (-.05, -.22)]
    for t, P, c, pat in ((.17, tee, "sky", "plain"), (.45, rect(.34, .46, 0, -.46), "coral", "stripe"), (.64, sock, "white", "plain"), (.71, sock, "white", "plain"), (.88, tee, "gold", "plain")):
        uv = [(x*14, y) for x, y in P] if pat == "stripe" else None; p = at(t); M += [m for f in (0, 1) for m in place(plate(P if not f else [(-x, y) for x, y in P], .004, c, pat, uv=uv), *p, turn=turn + 180*f)]
    return M
def flight(x0, z0, x1, z1, y0, y1, w=.78, col="white", side=1, n=None, tread="gold"):
    """Steps from (x0, z0) at height y0 to (x1, z1) at y1: thin treads on two beams. side: on which side (+1 = left when going up) the rail stands."""
    n = n or max(3, round((y1 - y0)/.225)); d = np.array((x1 - x0, z1 - z0)); L = np.linalg.norm(d); d = d/L; turn = math.degrees(math.atan2(d[0], d[1])); M = []
    for i in range(n): f = (i + .5)/n; M += place(cube(w - .06, .07, L/n + .05, tread, f="fktb"), x0 + d[0]*L*f, y0 + (y1 - y0)*(i + 1)/n - .07, z0 + d[1]*L*f, turn=turn)
    nx = np.array((d[1], -d[0])); a, b = np.array((x0, y0, z0)), np.array((x1, y1, z1))
    for q in (-1, 1):
        o = np.array((nx[0], 0, nx[1]))*q*(w/2 - .03); G = [a + o + (0, .02, 0), b + o + (0, .02, 0), b + o - (0, .24, 0), a + o - (0, .24, 0)]; k = np.array((nx[0], 0, nx[1])); M += [make(np.array(G) + k*s*.025, [k*s]*4, [(0, 1, 2), (0, 2, 3)], col, step=99) for s in (-1, 1)] + [make([G[2] + k*.025, G[3] + k*.025, G[2] - k*.025, G[3] - k*.025], [(0, -1, 0)]*4, [(0, 1, 3), (0, 3, 2)], col, step=99), make([G[0] + k*.025, G[1] + k*.025, G[0] - k*.025, G[1] - k*.025], [(0, 1, 0)]*4, [(0, 1, 3), (0, 3, 2)], col, step=99)]
    o = np.array((nx[0], 0, nx[1]))*side*(w/2 - .03); return M + handrail([a + o, b + o], max(2, round(L/.62)))
def handrail(P, k=4, h=.78, col="white", first=True):
    """Posts and a round rail along points of the floor."""
    P = [np.asarray(p, float) for p in P]; M = []
    for a, b in zip(P[:-1], P[1:]):
        M += [tube([a + (0, h, 0), b + (0, h, 0)], .036, col, n=5, segs=1, ends=False), tube([a + (0, h*.5, 0), b + (0, h*.5, 0)], .018, col, n=3, segs=1, ends=False)] + [tube([a + (b - a)*i/k, a + (b - a)*i/k + (0, h, 0)], .026, col, n=3, segs=1, ends=False) for i in range(k + 1)]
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
    H["house"] = at(bright([wall_ring(P(0), .22, Y1, "white", step=.95), wall_ring(P(.05), Y1, Y2, "yellow", "boards", step=.95), wall_ring(P(.0), Y2, YD, "white", step=1.2)] + [block(P(.16), 0, .24, "stone", "stone", r=.05)] + [block(P(g), y, y + h, c, r=.04, under=True) for g, y, h, c in ((.10, Y1 - .10, .16, "gold"), (.12, Y2 - .08, .16, "gold"), (.20, YD - .10, .22, "gold"))], .74))
    H["deck"] = at([place(plate([(x, -z) for x, z in P(.02)], 0, "woodL", "planks"), 0, YD + .125, 0, tilt=-90)[0]])
    # the stair winds round: left side up to the back, along the back, up the right side to the deck
    D = YD + .12; g = X + .50; b = -(Z + .50); h1, h2 = 2.10, 3.92; land = lambda x, z, y, w=.90, d=.90: cube(w, .10, d, "gold", x=x, y=y - .10, z=z, f="flkrtb")
    H["stair"] = at(flight(-g, 1.70, -g, b + .44, 0, h1) + land(-g, b, h1) + handrail([(-g - .41, h1, b + .44), (-g - .41, h1, b - .41), (-g + .44, h1, b - .41)], 1) + flight(-g + .44, b, g - .44, b, h1, h2) + land(g, b, h2) + handrail([(g - .44, h2, b - .41), (g + .41, h2, b - .41), (g + .41, h2, b + .44)], 1) + flight(g, b + .44, g, .72, h2, D) + land(g + .02, 1.14, D - .012, .86, .86) + handrail([(g + .41, D, .72), (g + .41, D, 1.54), (g - .40, D, 1.54)], 1) + [rod((x, 0, z), (x, y, z), .055, "white", 6) for x, z, y in ((-g - .35, b - .35, h1), (g + .35, b - .35, h2), (0, b - .35, 2.85))] + [rod((X, D - .85, z), (g + .3, D - .10, z), .045, "white", 5) for z in (.82, 1.46)])
    # front
    f = lambda M, x=0, y=0: at(on(0, Z, M, x=x, y=y)); W = lambda k, d, M, x=0, y=0: at(on(k, d, M, x=x, y=y))
    H["door"] = f(gate(1.10, 2.02, "blue", "star", step=None) + [box(1.75, .16, .62, "warmstone", "stone", z=.26, y=-.02, r=.05)] + cube(.85, .02, .40, "gold", "stripe", z=.32, y=.14, f="flrt"), -.72, .22) + f(cloth(3.5, "gold", y=2.36, out=.80, drop=.34, n=9), 0, .12) + f(walllamp("navy", s=.95), -1.52, 1.72)
    H["shop"] = f(win(1.35, 1.12, "low", (2, 1)) + flowerbox(1.45, ("coral", "white", "gold"), y=-.38, z=.20), .88, .98)
    H["balcony"] = W(0, Z + .055, [m for q in (-1, 1) for m in place(slab(rect(.34, 1.02), 0, .06, "blue", "planks"), q*.98, .0, .0)] + win(1.40, 1.05, "low", (3, 1), sill=None, n=6) + cube(2.3, .10, .50, "white", y=-.16, z=.25, f="flrtb") + flowerbox(2.1, ("rose", "white", "gold", "coral"), y=-.07, z=.34, box_="gold"), 0, Y1 + .52)
    H["front top"] = [m for x in (-1.05, 0, 1.05) for m in f(win(.56, .74, "arch", (1, 0), t=.08, n=6), x, Y2 + .26)]
    # the other sides
    H["left low"] = W(3, X, slab(circle(.24, n=12), 0, .05, "blue") + [plate(star(.15, .52), .055, "gold", "glow")], .95, 1.72) + W(3, X, win(.80, .80, "round", (1, 1), t=.11, n=12), -.72, 1.18) + W(3, X, cube(1.0, .07, .34, "woodL", y=.62, z=.17, f="fltrb") + cube(1.0, .07, .34, "woodL", y=.30, z=.17, f="fltr") + [spin([(.09, 0), (.13, .17)], c, n=7, x=x, y=y, z=.18) for x, y, c in ((-.3, .37, "terra"), (.05, .37, "blue"), (-.02, .69, "terra"))] + place(heap(("rose", "white"), .15, 3, 3, size=.08), -.32, .80, .18) , -.55, -.0)
    H["left"] = W(3, X + .04, win(.92, .98, "arch") + flowerbox(1.0, ("white", "rose"), y=-.33, z=.19), 0, Y1 + .56) + W(3, X, win(.56, .74, "arch", (1, 0), t=.08, n=6), -.8, Y2 + .26) + W(3, X, win(.56, .74, "arch", (1, 0), t=.08, n=6), .8, Y2 + .26)
    H["right"] = W(1, X, win(1.1, 1.02, "low", (2, 1)), .15, 1.0) + W(1, X, bench(1.6, "wood", ("gold", "sky")), .15, .0) + W(1, X + .04, win(.92, .92, "arch"), .55, Y1 + .42)
    H["back"] = W(2, Z, gate(.95, 1.86, "blue", "round", step=None) + [box(1.3, .14, .40, "warmstone", "stone", z=.2, y=-.02, r=.04)], -.75, .22) + W(2, Z, win(.92, .92, "arch"), .95, .95) + W(2, Z, win(.56, .74, "arch", (1, 0), t=.08, n=6), .95, Y2 + .26) + W(2, Z, win(.56, .74, "arch", (1, 0), t=.08, n=6), .05, Y2 + .26) + W(2, Z, climber([(.0, .32, .40), (.24, .78, .30), (.02, 1.20, .30), (.20, 1.62, .24)], "leaf1", 9, ("gold", "white", "rose"), 2, size=.12), 1.62, .1)
    # the garden on the roof
    e = X + .10; q = Z + .10; H["rail"] = at(handrail([(e, D, .70), (e, D, -q), (-e, D, -q), (-e, D, q), (e, D, q), (e, D, 1.55)], 3, .72))
    H["hedge"] = at([fluffy([((x, D + .30, z), r) for x, z, r in ((-1.72, 1.62, (.30, .34, .30)), (-1.25, 1.66, (.36, .30, .26)), (-.70, 1.66, (.36, .34, .26)), (-.15, 1.66, (.36, .29, .26)), (.40, 1.66, (.36, .33, .26)), (.95, 1.66, (.34, .28, .26)), (-1.76, 1.10, (.26, .31, .36)))], "leaf1", 5, 1, ground=D + .02)] + cube(3.05, .20, .40, "white", x=-.42, y=D, z=1.62, f="fk") + [place(small_bloom(c), x, D + .52, z, tilt=-50 if z > 1.5 else -40, turn=0 if z > 1.5 else -90, s=.105)[0] for x, z, c in ((-1.5, 1.80, "rose"), (-1.02, 1.82, "white"), (-.62, 1.86, "gold"), (-.12, 1.82, "rose"), (.38, 1.84, "white"), (.92, 1.82, "coral"), (-1.92, 1.2, "gold"))])
    H["cat"] = at(bright(place([spin([(.93, 0), (.93, .74)], "white", "planks", n=12), spin([(1.10, .70), (1.14, .76), (1.12, .84), (.90, .86)], "gold", n=16)] + place(plate(low_arch(.52, .60, .10, n=5), 0, "gold", "planks"), 0, .0, .935) + place(cat_tank(1.0), 0, .84, 0, s=1.10) + [ball(1, "paper", "lamp", x=q*.42, y=.92, z=1.08, n=8, k=3, s=(.19, .13, .22)) for q in (-1, 1)], -.70, D, -.40, turn=-14), .86))
    H["parasol"] = at(place(parasol(1.30, 2.70, "gold", 10), .92, D, -.62, tilt=5, lean=-4)); H["chairs"] = at(place(deckchair("coral"), .56, D, -.10, turn=-10) + place(deckchair("teal"), 1.30, D, -.16, turn=12))
    H["tree"] = at(place([spin([(.16, 0), (.22, .28), (.27, .29), (.27, .39)], "terra", n=9), rod((0, .3, 0), (0, .8, 0), .035, "bark", 4), fluffy([((0, .98, 0), .34)], "leaf1", 3, 1.25, bump=.03)] + [ball(1, "yellow", "shine", x, y, z, n=5, k=3, s=(.055, .07, .055)) for x, y, z in ((.18, .95, .30), (-.20, 1.05, .28), (-.02, .82, .32), (-.32, .92, .02), (.30, 1.12, .10))], -1.42, D, 1.12, s=.80))
    px, pz = 1.70, -1.52; H["washing"] = at([rod((px, D, pz), (px, D + 1.75, pz), .035, "white", 5), rod((1.72, D, 1.48), (1.72, D + 1.70, 1.48), .035, "white", 5)] + washing((px, D + 1.62, pz), (-.30, D + 1.72, -1.30)))
    H["lights"] = at(string_of_lights((-.18, D + 2.62, -.40), (1.72, D + 1.66, 1.48), 6, .34, r=.062) + string_of_lights((1.72, D + 1.66, 1.48), (px, D + 1.70, pz), 5, .30, r=.062) + [place(spin([(0, -.10), (.085, -.02), (0, .07)], "lamp", "lamp", 6, crease=180), x, YD - .19, Z + .20)[0] for x in (-1.6, -.8, 0, .8)])
    # on the ground: letter box, pots, a board with the parasol, a kitten; ivy that hangs down from the garden
    H["ivy"] = at(climber([(0, .0, .30), (.10, -.42, .26), (-.06, -.80, .22), (.08, -1.12, .17), (-.42, -.10, .26), (-.50, -.44, .17)], "leaf1", 3, ("white", "gold"), 6, size=.10)) if 0 else at(place(climber([(0, .0, .30), (.10, -.42, .26), (-.06, -.80, .22), (-.42, -.10, .26), (-.50, -.44, .17)], "leaf1", 3, ("white", "gold"), 4, size=.11), 1.62, YD - .02, Z + .03))
    H["ground"] = place([spin([(.16, 0), (.225, .28), (.27, .29), (.27, .39)], "blue", n=10)] + place(heap(("gold", "white", "rose"), .31, 3, 6, size=.11), 0, .52, 0), 2.08, 0, 2.02) + place(heap(("rose", "white"), .36, 7, 4, size=.10), 1.52, .20, 2.08) + place([rod((0, 0, 0), (0, .72, 0), .045, "white", 5)] + cube(.30, .10, .42, "gold", y=.70, f="flrb") + [tube([(0, .80, -.21), (0, .80, .21)], .15, "gold", n=8, segs=1), *place(plate(star(.075, .5), 0, "white"), 0, .80, .268), *cube(.02, .20, .05, "coral", x=.17, y=.80, z=-.08, f="flrkt")], -1.72, 0, 2.42)
    H["board"] = place(slab(soft(rect(.60, .86), .08, 1), -.03, .03, "wood", back=True) + [plate(rect(.48, .70, 0, .08), .034, "navyD"), plate([(-.17, .46), (.17, .46), (.13, .57), (0, .64), (-.13, .57)], .038, "gold"), plate([(-.055, .46), (.055, .46), (.03, .60), (0, .64), (-.03, .60)], .041, "white"), plate(rect(.024, .26, 0, .20), .038, "white")], .98, .04, 2.98, turn=8, tilt=-12)
    H["kitten"] = place(kitten(), .42, .0, 2.72, turn=-14, s=1.1)
    S = lambda y: 1 + .10*np.minimum(((np.minimum(y, D) - 2.75)/2.75)**2, 1.2); H = {k: warp(v, lambda p: np.stack([p[:, 0]*S(p[:, 1]), p[:, 1], p[:, 2]*S(p[:, 1])], 1)) if k not in ("ground", "board", "kitten") else v for k, v in H.items()}
    return H
if __name__ == "__main__":
    finish("roof", roof_house(), lamps=[(-.75, 7.0, .3, 1.0), (1.2, 6.9, .8, .35), (-1.65, 1.7, 2.1, .3)], fast="fast" in sys.argv)
