# カフェ・ブルーム: a round flower café. Its roof is a flower: rings of laid petals, on top a big white bloom with a golden heart that shines at night; the little tower wears a bud that is still closed.
from akit import *

def leafy(way, half, a0=0.0, nu=6, nv=4, tip=.42, cols=("rose", "pink", "pinkL"), side=0, bulge=.12, curl=.0, notch=.0, thick=.05, edge="pinkL", base=.75, pat="plain", under=None, lift=0.0, rim_pat=None, low=True, flip=False):
    """A petal with a truly round tip (its end is half an ellipse) and a thin edge. cols: from the foot to the tip; side: how many steps further along cols the two sides are than the middle (petals stay apart even where they glow)."""
    C = curve([(r, y, 0) for r, y in way], 40)[:, :2]; s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]); s = s/s[-1]; T = nrm(np.gradient(C, axis=0)); Nn = np.stack([-T[:, 1], T[:, 0]], 1)*(-1 if flip else 1); ip = lambda A, t: np.stack([np.interp(t, s, A[:, 0]), np.interp(t, s, A[:, 1])], -1)
    U = np.sin(np.linspace(-1, 1, nu + 1)*pi/2); V = np.linspace(0, 1, nv + 1)**.85; end = 1 - tip*(1 - np.sqrt(np.maximum(1 - U**2, 0))) - notch*np.exp(-(U/.20)**2); G = np.zeros((nv + 1, nu + 1, 3)); D = np.zeros_like(G)
    for i, v in enumerate(V):
        t = v*end; w = base + (1 - base)*np.sin(np.clip(t*1.6, 0, 1)*pi/2); q, n = ip(C, t), ip(Nn, t); b = bulge*(1 - U**2)*np.sin(pi*np.clip(t*.8 + .12, 0, 1)) + lift + curl*U**2*t**2; r = q[:, 0] + n[:, 0]*b; y = q[:, 1] + n[:, 1]*b; a = rad(a0) + rad(half)*U*w; G[i] = np.stack([r*np.sin(a), y, r*np.cos(a)], -1); D[i] = np.stack([n[:, 0]*np.sin(a), n[:, 1], n[:, 0]*np.cos(a)], -1)
    K = [cols[int(np.clip(round(v*(len(cols) - 1) + side*abs(u)**2), 0, len(cols) - 1))] for v in V for u in U]; m = sheet(G, K, pat, out=D); N = m["n"].reshape(G.shape); L = G - N*thick; path = np.array([(i, 0) for i in range(nv + 1)] + [(nv, j) for j in range(1, nu)] + [(i, nu) for i in range(nv, -1, -1)]).T; e, l = G[path[0], path[1]], L[path[0], path[1]]; mid = G[nv//2, nu//2]
    M = [m, sheet(np.stack([e, l]), edge, rim_pat or pat, out=np.vstack([e - mid, l - mid]))]
    if low: h = nu//2; P = [L[0, 0], L[0, h], L[0, nu]] + [L[i, k] for i in range(1, nv) for k in (0, h, nu)] + [L[nv, j] for j in range(nu + 1)]; B = 3*nv; tr = [q for i in range(nv - 1) for k in (0, 1) for a in [3*i + k] for q in ((a, a + 1, a + 4), (a, a + 4, a + 3))] + [(B - 3 + (0 if j < h else 2), B + j, B + j + 1) for j in range(nu)] + [(B - 3, B - 2, B + h), (B - 1, B - 2, B + h)]; ln = [-D[0, 0], -D[0, h], -D[0, nu]] + [-D[i, k] for i in range(1, nv) for k in (0, h, nu)] + [-D[nv, j] for j in range(nu + 1)]; c = under or (cols[0], cols[-1]); M.append(make(P, ln, tr, [c[0]]*3 + [c[len(c)//2]]*(B - 3) + [c[-1]]*(nu + 1), pat))
    for q in M: q["step"][:] = 99
    return M
def crown_(n, way, over=1.18, a0=0.0, lift=0.0, **k): return [m for i in range(n) for m in leafy(way, 180/n*over, a0 + 360*i/n, lift=lift + (.05 if i % 2 else 0), **k)]
def flower(s=1.0, n=7):
    """The big bloom: looks up; its foot at the origin. Warm and light round the golden heart, clear pink toward the edges, so that it stands out from white clouds and does not burn out at night."""
    M = crown_(n, [(.18, .0), (.85, .16), (1.60, .44), (2.20, .60)], 1.16, cols=("rose", "pinkL", "pink", "pink", "rose"), side=1, nu=8, nv=3, tip=.44, bulge=.17, thick=.05, edge="rose", base=.62, pat="glow", under=("rose", "pink", "pink"), curl=.12)
    M += crown_(n - 2, [(.16, .12), (.62, .40), (1.05, .90), (1.24, 1.26)], 1.10, a0=22, cols=("gold", "yellow", "pinkL", "pink", "pink"), side=1, nu=6, nv=3, tip=.46, bulge=.09, thick=.04, edge="pink", base=.60, pat="glow", under=("rose", "pink", "pink"), curl=.05)
    M += [spin([(.50, .40), (.545, .58), (.48, .76), (.30, .88), (0, .93)], "gold", "glow", 16, crease=180)] + [ball(1, "yellow", "glow", *(np.array((sin(a)*q, h, cos(a)*q))), n=6, k=2, s=.075, low=0) for k, q, h in ((6, .42, .78), (1, 0, .91)) for a in np.linspace(0, 2*pi, k, endpoint=False)]
    return place(M, s=s)
def bud(r=.95, h=2.3):
    """A closed bud as the roof of the tower; foot at the origin."""
    way = [(r*1.02, 0), (r*1.30, .36*h/2.3), (r*1.12, 1.05*h/2.3), (r*.55, 1.72*h/2.3), (r*.10, h)]; M = [spin([(q*.83, y*.97) for q, y in way], "pink", n=10, crease=180)]
    M += [m for i in range(4) for m in leafy(way, 62, 90*i, nu=4, nv=5, tip=.16, cols=("rose", "pink", "pink", "pinkL"), bulge=.05, thick=.04, edge="pink", base=1.0, lift=.0 if i % 2 else .05, low=False, flip=True, pat="glow")]
    return M + [m for i in range(4) for m in leafy([(r*.95, -.10), (r*1.28, .10), (r*1.46, .50), (r*1.62, .72)], 42, 90*i + 45, nu=4, nv=3, tip=.62, notch=-.10, cols=("leaf3", "leaf1", "leaf2"), bulge=.05, thick=.03, edge="leaf2", base=1.0)]
def bay(r=1.35, h=2.35, n=5):
    """The round bay of glass, half a drum that looks toward +z, foot at the origin."""
    A = np.radians(np.linspace(-112, 112, n + 1)); M = []
    for i, (a, b) in enumerate(zip(A[:-1], A[1:])):
        m = (a + b)/2; w = 2*r*sin((b - a)/2); d = r*cos((b - a)/2)
        M += place(cube(w, .66, .06, "mint", "planks", f="f") + place(rim(low_arch(w - .16, h - .92, .20, n=5), .085, .07, "white", -.03) + [pane(low_arch(w - .16, h - .92, .20, n=5), .0)] + [bar(.045, h - .95, 0, 0, .05), bar(w - .16, .045, 0, (h - .92)*.60, .045)] + bay_life(i), 0, .80, 0) + [plate(rect(w, .30, 0, h - .14), -.01, "white")], sin(m)*d, 0, cos(m)*d, turn=math.degrees(m))
    M += [tube([(sin(a)*r, .0, cos(a)*r), (sin(a)*r, h + .1, cos(a)*r)], .065, "white", n=4, segs=1, ends=False) for a in A[0:]]
    return M + [spin([(r + .02, .64), (r + .13, .66), (r + .13, .74), (r + .0, .76)], "white", n=12), spin([(r + .18, 0), (r + .18, .16), (r, .18)], "stone", "stone", n=12)]
def butterfly(a="gold", b="yellow"):
    """A butterfly that flies toward +z."""
    M = [ball(1, "ink", n=4, k=2, s=(.03, .03, .14))]
    for q in (-1, 1):
        for l, w, t0, c in ((.34, .15, 58, a), (.24, .13, 118, b)):
            P = leaf(l, w, 4); M += [m for k in (0, 1) for m in place(place(plate(P, 0, c, "glow"), 0, 0, 0, turn=180*k), q*.02, .0, .02, turn=0, tilt=0)][:0]
            d = np.array((sin(rad(t0))*q, .55, cos(rad(t0)))); d = d/np.linalg.norm(d); e = np.cross(d, (0, 1, 0)); e = e/np.linalg.norm(e); G = [d*y + e*x*q for x, y in P]; n = np.cross(d, e); T = [(0, i, i + 1) for i in range(1, len(G) - 1)]; M += [make(G, [n*k]*len(G), T, c, "glow", step=99) for k in (1, -1)]
    return M
def rabbit(col="white", bow="rose"):
    """A small rabbit that sits; looks toward +z."""
    M = [ball(1, col, n=8, k=3, s=(.150, .180, .19), y=.17, z=-.06, low=-60), ball(1, col, n=10, k=5, s=(.150, .140, .145), y=.42, z=.05, low=-70), ball(1, col, n=5, k=3, s=(.065, .065, .06), y=.14, z=-.26)]
    for q in (-1, 1):
        M += [*place(plate([(a*.72, b) for a, b in circle(.032, n=8)], 0, "ink"), q*.062, .44, .189, turn=q*20), *place(plate([(a*1.5, b) for a, b in circle(.016, n=6)], 0, "pink"), q*.098, .395, .172, turn=q*32), ball(1, col, n=6, k=2, s=(.05, .035, .075), x=q*.07, y=.03, z=.11, low=-30)]
        M += place([ball(1, col, n=6, k=3, s=(.048, .175, .032), y=.15), ball(1, "pink", n=4, k=2, s=(.026, .125, .012), y=.15, z=.026)], q*.062, .50, .03, lean=-q*(10 if q < 0 else 26), tilt=-8)
    return M + [ball(1, "rose", n=5, k=2, s=(.016, .012, .010), y=.415, z=.196)] + [ball(1, bow, n=5, k=2, s=(.055, .035, .022), x=q*.05, y=.285, z=.135) for q in (-1, 1)]
def posy(cols, seed, r=.185, size=.115):
    """A ball of leaves with four flowers toward the viewer and up."""
    d = [(-.62, .52, .58), (.66, .40, .62), (.05, .90, .42), (.02, .18, .98)]; return [fluffy([((0, 0, 0), (r, r*.85, r))], "leaf1", seed, 1, ground=-r*.55)] + [place(small_bloom(cols[i % len(cols)]), a*r*1.04, b*r*.92, c*r*1.04, turn=math.degrees(math.atan2(a, c)), tilt=-math.degrees(math.asin(b)), lean=20*i + 9*seed, s=size)[0] for i, (a, b, c) in enumerate(d)]
def bucket(cols, seed, col="metal", s=1.0, r=.17): return place([spin([(r*.72, 0), (r, .26)], col, "shine", 7)] + place(posy(cols, seed), 0, .36, 0), s=s)
def watering(col="teal"):
    """A small watering can, foot at the origin, the spout toward +x."""
    return [spin([(.15, 0), (.13, .26), (.05, .30)], col, "shine", 9), tube([(.13, .06, 0), (.26, .18, 0), (.34, .34, 0)], [.035, .02], col, n=5, segs=3, ends=False), spin([(.02, 0), (.055, .05), (0, .055)], col, n=6, x=.335, y=.33), tube([(.05, .28, 0), (-.08, .42, 0), (-.21, .30, 0), (-.14, .10, 0)], .018, col, n=4, segs=6, ends=False)]
def sconce(s=1.0):
    """walllamp() with fewer triangles."""
    return place(cube(.10, .24, .04, "leafD", y=-.02, z=.02, f="flrt") + [tube([(0, .12, .03), (0, .23, .15), (0, .13, .27)], .018, "leafD", n=3, segs=3, ends=False), spin([(.14, .0), (.02, .13)], "leafD", "shine", 7, 0, .01, .27, crease=80), spin([(0, -.22), (.085, -.13), (.075, .01)], "lamp", "lamp", 7, 0, 0, .27, crease=180)], s=s)
def trefoil(s=1.0):
    """Three round leaves on one stem, a little roof over the middle of a door (space of the wall)."""
    M = []
    for a, k, l in ((-60, .90, .0), (60, .90, .0), (0, 1.0, .05)): M += leafy([(.05, .05), (.42*k, .20), (.86*k, .10), (1.16*k, -.16)], 37, a, nu=4, nv=3, tip=.42, notch=-.05, cols=("leaf3", "leaf1", "leaf2"), side=1, bulge=.07, thick=.04, edge="mintL", base=.45, under=("leafD", "leaf3"), lift=l)
    return place(M + [tube([(0, -.12, .02), (0, .10, .05), (.03, .26, .16), (.12, .33, .22)], [.05, .035], "leaf3", n=5, segs=4)], s=s)
def bay_life(i):
    """What stands behind the glass of the bay: vases, books, a reading lamp, a hanging lamp; flat shapes on the pane."""
    at = lambda P, x, y: [(a + x, b + y) for a, b in P]; z = .012; vase = [(-.07, 0), (.07, 0), (.10, .13), (.05, .24), (-.05, .24), (-.10, .13)]
    def bunch_(x, c, v="teal", y=.03, k=1.0): return [plate(at(vase, x, y), z, v), plate(at(circle(.21*k, n=7), x, y + .40), z, "leafD")] + [plate(at(circle(.082, n=5), x + a, y + .40 + b), z + .004, q) for a, b, q in ((-.10, .02, c[0]), (.09, -.05, c[1]), (.03, .13, c[0]))]
    def books_(x, C): return [plate(rect(.075, h, x + .085*k, .03), z, c) for k, (c, h) in enumerate(C)]
    def hang(x, y): return [plate(rect(.018, 1.36 - y, x, y), z, "navy"), plate(at([(-.13, 0), (.13, 0), (.07, .11), (-.07, .11)], x, y), z + .003, "rose"), plate(at(circle(.055, n=6), x, y - .02), z + .002, "yellow", "glow")]
    return [lambda: bunch_(.20, ("white", "pinkL"), "peri") + bunch_(-.24, ("gold", "white"), "rose", k=.8), lambda: books_(-.36, (("coral", .30), ("teal", .36), ("cream", .27), ("peri", .33))) + bunch_(.21, ("rose", "pinkL"), "sky") + hang(-.22, .98), lambda: bunch_(-.23, ("gold", "white"), "white") + hang(.22, .92) + books_(.10, (("rose", .28), ("gold", .34), ("teal", .30))), lambda: bunch_(.22, ("lilac", "white"), "teal") + books_(-.34, (("teal", .33), ("rose", .28), ("gold", .35))), lambda: bunch_(-.18, ("rose", "white"), "gold")][i]()
def cart():
    """A flower cart, foot at the origin; its long side looks toward +z."""
    M = cube(1.55, .26, .80, "woodL", "boards", y=.52, f="fklrb") + cube(1.66, .06, .90, "white", y=.76, f="fklrt")
    wheel = [spin([(.36, -.03), (.36, .03), (.28, .03)], "white", n=10), spin([(.28, -.03), (.36, -.03)], "white", n=11), *[plate(rect(.60, .045, 0, -.022), 0, "white")][:0], *[rod((-.30*cos(a), 0, -.30*sin(a)), (.30*cos(a), 0, .30*sin(a)), .024, "white", 3) for a in np.radians((10, 100))], spin([(.08, .05), (0, .07)], "gold", n=6)]
    M += place(wheel, -.36, .36, .47, tilt=90) + place(wheel, -.36, .36, -.47, tilt=90) + [rod((.62, 0, z), (.62, .54, z), .035, "wood", 4) for z in (-.3, .3)] + [tube([(.70, .64, z), (1.0, .70, z), (1.12, .84, z)], .03, "wood", n=4, segs=3) for z in (-.3, .3)] + [rod((1.12, .84, -.34), (1.12, .84, .34), .032, "rose", 5)]
    M += [rod((x, .78, z), (x, 1.92, z), .028, "white", 3) for x in (-.72, .72) for z in (-.36, .36)]; z = np.array((-.58, -.40, 0, .40, .58)); y = np.array((1.84, 2.02, 2.20, 2.02, 1.84)); X = np.linspace(-.86, .86, 8); G = np.array([[(x, b, a) for x in X] for a, b in zip(z, y)]); uv = np.stack([np.tile(np.arange(8.), (5, 1)), np.repeat(np.arange(5.)[:, None], 8, 1)], 2).reshape(-1, 2)
    M += [sheet(G, "rose", "stripe", uv=uv), sheet((G - (0, .02, 0))[:, [0, 7]], "pinkL", out=(0, -1, 0))]
    for q in (-1, 1): k = 14; V = np.array([[(-.86 + 1.72*i/k, 1.84 - v*(.3 + .7*(i % 2)), q*.585) for i in range(k + 1)] for v in (0, .13)]); M += [sheet(V, "rose", "stripe", uv=np.stack([np.tile(np.linspace(0, 7, k + 1), (2, 1)), np.repeat([[0.], [1.]], k + 1, 1)], 2).reshape(-1, 2), out=(0, 0, q))]
    M += [rod((0, 1.98, .20), (0, 1.72, .20), .014, "navy", 3), spin([(.10, 1.66), (.02, 1.75)], "navy", n=6, z=.20), spin([(0, 1.44), (.075, 1.50), (.085, 1.60), (.06, 1.67)], "lamp", "lamp", 6, z=.20, crease=180)]
    for i, (x, z, k) in enumerate(((-.50, .14, ("rose", "pinkL")), (.02, -.06, ("gold", "white")), (.52, .14, ("lilac", "white")))): M += place(bucket(k, i, ("sky", "white", "mintL")[i % 3], 1.5), x, .80, z)
    return M

def bloom_house():
    H = {}; cx, cz, r = -.40, -.12, 2.42; W = lambda deg, M, y=0, sink=.03: round_on(r, deg, M, y, cx, cz, sink); here = lambda M: place(M, cx, 0, cz); R24 = ring_plan(r, 20, 0)
    H["walls"] = here(bright([wall_ring(R24, .25, 3.55, "white", step=2.2)] + [spin([(r + .035, .28), (r + .035, 1.02)], "mint", "planks", n=20), spin([(r + .02, 1.0), (r + .10, 1.02), (r + .10, 1.10), (r - .02, 1.12)], "mint", n=20), spin([(r + .24, 0), (r + .24, .24), (r + .18, .30), (r - .05, .30)], "stone", "stone", n=20, crease=30)], .74))
    # the roof: a cone nobody sees between the petals, three rings of petals, the big bloom
    H["cone"] = here([spin([(r + .42, 2.98), (r + .1, 3.12), (1.7, 4.05), (.9, 4.95), (.0, 5.3)], "rose", n=12, crease=180), spin([(r - .1, 3.02), (r + .42, 2.98)], "pinkL", n=12)])
    H["petals"] = here(crown_(8, [(1.35, 4.45), (2.05, 3.84), (2.78, 3.14), (3.22, 2.93), (3.40, 2.98)], 1.24, cols=("coralD", "rose", "rose", "pink", "pinkL"), nu=6, nv=4, tip=.40, notch=.02, bulge=.17, thick=.05, edge="pink", under=("rose", "pink", "pinkL"), curl=.05, rim_pat="glow") + crown_(7, [(.62, 5.25), (1.20, 4.86), (1.90, 4.22), (2.32, 4.02), (2.50, 4.05)], 1.24, a0=25, cols=("coralD", "rose", "rose", "pink", "pinkL"), nu=6, nv=3, tip=.42, notch=.02, bulge=.16, thick=.05, edge="pinkL", under=("rose", "pink"), curl=.05))
    H["flower"] = bright(place(flower(1.02), cx + .16, 5.0, cz + .26, turn=30, tilt=34), .82)
    H["dew"] = here([place(spin([(0, -.17), (.075, -.09), (.055, 0), (0, .05)], "lamp", "lamp", 4, crease=180), 3.17*sin(rad(40*i)), 2.88 + .05*(i % 2), 3.17*cos(rad(40*i)))[0] for i in (1, 3, 4, 5, 6, 7, 8)])
    # front: the door under a leaf, the sign
    H["door"] = W(0, gate(1.15, 2.12, "rose", "heart", step=None) + [band(grown(arch(1.15, 2.12, n=8), .12), -.22, .0, "white"), box(1.9, .15, .62, "stone", "stone", z=.32, r=.05), *cube(1.3, .15, .3, "warmstone", "stone", z=.76, y=-.15), *cube(.9, .02, .42, "mint", "stripe", z=.32, y=.15, f="flrt")], .30, -.13) + W(0, trefoil(1.0), 2.62, 0)
    H["lamps"] = W(-22, sconce(1.1), 2.0) + W(22, sconce(1.1), 2.0)
    H["door roses"] = W(27, climber([(.02, .10, .10, .32), (.10, .52, .05, .25), (-.05, .88, .04, .23), (.08, 1.20, .03, .21)], "leaf1", 14, ("rose", "white", "pinkL"), 2, size=.10), .28)
    H["bay"] = place(bright(bay(), .74), cx + 2.25*sin(rad(66)), 0, cz + 2.25*cos(rad(66)), turn=66)
    H["bay roof"] = place([spin([(1.62, 2.38), (1.40, 2.62), (.9, 3.02), (0, 3.3)], "leaf3", n=12, crease=180)] + ring(8, [(.0, 3.36), (.75, 3.16), (1.35, 2.72), (1.82, 2.46)], 1.12, a0=0, cols=("leaf3", "leaf1", "leaf1", "leaf2"), nu=4, nv=3, bulge=.09, notch=-.06, round_=.5, thick=.07, edge="mintL", under=("leaf1", "leaf2")), cx + 2.25*sin(rad(66)), 0, cz + 2.25*cos(rad(66)), turn=66)
    # the tower with the bud
    tx, tz, tr = cx + 2.10*sin(rad(142)), cz + 2.10*cos(rad(142)), .92
    H["tower"] = place([wall_ring(ring_plan(tr, 12, 0), .0, 4.25, "cream", step=1.6), spin([(tr + .02, 4.05), (tr + .14, 4.15), (tr + .14, 4.25), (tr - .1, 4.29)], "white", n=12), spin([(tr + .15, 0), (tr + .15, .31), (tr, .34)], "stone", "stone", n=12)] + round_on(tr, 100, win(.52, .86, "arch", (0, 1), t=.08), 2.95, sink=.03) + round_on(tr, 190, win(.52, .86, "arch", (0, 1), t=.08), 2.75, sink=.03) + place(bud(tr, 2.0), 0, 4.25, 0), tx, 0, tz)
    # left: a big window with a box of flowers, climbing roses; the cart stands before it
    H["left"] = W(-62, win(1.05, 1.35, "arch") + flowerbox(1.25, ("rose", "white", "pinkL"), y=-.36, z=.20), 1.38) + W(-112, trellis(1.25, 2.3, ny=2) + climber([(-.32, .30, .46), (.24, .80, .40), (-.18, 1.38, .38), (.14, 1.94, .34)], "leaf1", 7, ("rose", "pinkL", "white"), 6, size=.13), .30)
    H["cart"] = place(cart(), -3.05, 0, 2.62, turn=26)
    # back: a round flower window, the garden door with its own leaf, the bench where the bouquets are tied
    H["back door"] = W(217, gate(.98, 1.95, "mint", "round", step=None) + [band(grown(arch(.98, 1.95, n=8), .12), -.22, .0, "white"), box(1.4, .16, .42, "stone", "stone", z=.22, r=.05)], .30, -.13) + W(217, leafsheet([(2.52, .02), (2.72, .40), (2.62, .76), (2.36, 1.0)], .72, fold=-.22, nv=5), 0, 0)
    H["back window"] = W(181, win(.92, .92, "round", (0, 0), t=.12, deep=.12, n=12) + [m for i in range(5) for m in place([plate(circle(.13, 0, .20, 9), .07, "pinkL")], lean=72*i)] + [place(ball(1, "gold", "glow", n=8, k=2, s=(.11, .11, .05), low=0), 0, 0, .05, tilt=0)], 2.12, -.02)
    H["bench"] = place(cube(1.5, .08, .56, "woodL", "boards", y=.72, f="fklrtb") + [m for x in (-.64, .64) for m in cube(.09, .72, .46, "wood", x=x, f="fklr")] + cube(1.3, .05, .44, "woodL", y=.26, f="fklrt") + place(bucket(("lilac", "white"), 11, "sky", 1.0), -.48, .80, .02) + [spin([(.11, 0), (.15, .2)], "terra", n=7, x=x, y=.31) for x in (-.36, .02, .38)], cx + 2.92*sin(rad(181)), 0, cz + 2.92*cos(rad(181)), turn=181)
    # right front: a table, the board with a flower, plants, the rabbit
    H["table"] = place(table("white", "rose", .62, .40), 3.42, 0, 2.62) + place(chair("mint"), 2.72, 0, 3.0, turn=118) + place(small_cup("pink", 1.0), 3.55, .65, 2.60) + place([spin([(.05, 0), (.075, .09), (.03, .17), (.045, .20)], "sky", "shine", 7)] + bush_([((0, .26, 0), (.10, .09, .10))], "leaf1", 5, ("rose", "white"), 1, ground=.1, size=.09), 3.32, .65, 2.68)
    H["board"] = place(slab(soft(rect(.62, .92), .16, 2), -.03, .03, "wood", back=True) + [plate(soft(rect(.50, .78, 0, .07), .12, 2), .034, "navyD"), plate(rect(.028, .30, 0, .16), .037, "mint"), place(plate(leaf(.17, .05, 4), 0, "mint"), 0, .20, .038, lean=-62), place(plate(leaf(.17, .05, 4), 0, "mint"), 0, .24, .038, lean=62), place(bloom("pinkL"), 0, .60, .045, s=.15)], 1.72, .05, 3.30, turn=16, tilt=-12)
    H["rabbit"] = place(rabbit(), .92, .0, 2.95, turn=-10, s=1.2)
    H["plants"] = place([spin([(.16, 0), (.225, .28), (.27, .29), (.27, .39), (.2, .39)], "white", n=11)] + place(heap(("rose", "pinkL", "white"), .32, 3, 5, size=.105), 0, .52, 0), cx - .88, .30, 2.72) + place(heap(("pink", "white"), .50, 6, 3, "leaf3", size=.12), 2.60, .26, -.95)
    return H
if __name__ == "__main__":
    B = place(butterfly(), 2.1, .25, 0, turn=180, s=1.25) + place(butterfly("sky", "white"), -1.8, -.35, 0, s=1.0)
    finish("bloom", bloom_house(), {"bloom__butterfly": B}, {"bloom__butterfly": {"at": [-.28, 6.0, .1], "spin": [0, .35, 0]}}, lamps=[(-.1, 5.9, .4, .45), (1.75, 1.6, 1.0, .6), (.52, 1.95, 2.3, .3), (-1.32, 1.95, 2.3, .3), (-3.0, 1.56, 2.75, .45)], fast="fast" in sys.argv)
