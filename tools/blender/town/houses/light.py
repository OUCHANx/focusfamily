# 大灯台の展望室: a short, plump lighthouse. Its room of light is a giant bright lens between white posts, a golden star turns on the coral cap; the coral stripe climbs round the tower like a ribbon,
# brass windows climb with it, a stair winds round the back to a small balcony, and a tiny house with a teal door leans against its foot. A young seal waits at the door, a gull sits on the ridge.
from bkit import *
_place = place
def place(M, *a, **k): return flatten(_place(M, *a, **k))      # always a list

CX, CZ, Y0, Y1 = -.02, -.32, .20, 4.72        # middle of the tower, its foot and the place where the gallery begins
_P = np.array(curve([(1.98, 0, 0), (1.77, .95, 0), (1.62, 2.3, 0), (1.53, 3.7, 0), (1.50, 5.0, 0)], 24)); radius = lambda y: float(np.interp(y, _P[:, 1], _P[:, 0]))
CLIMB = 2.40                                  # metres that the ribbon climbs in one turn
def round_(a, r, y, M, tilt=0): return place(flatten(M), CX + r*sin(rad(a)), y, CZ + r*cos(rad(a)), turn=a, tilt=tilt)
def on_tower(a, y, M, out=0.0):
    """Things on the round wall: a = degrees from the front toward the right, y = height of their origin."""
    e = .05; s = math.degrees(math.atan2(radius(y - e) - radius(y + e), 2*e)); r = radius(y) + out; return place(flatten(M), CX + r*sin(rad(a)), y, CZ + r*cos(rad(a)), turn=a, tilt=-s)
def ribbon(y, u=.5):
    """The angle where the ribbon stands at the height y; u .5: middle of the coral part, 1.5: middle of the white one. It climbs to the right."""
    return ((y - Y0)*2/CLIMB - u)*180.0
RIB = os.environ.get("RIB", "coral:glow").split(":")
def bands(n=28):
    M = []
    for u0, col, pat in ((0, *RIB), (1, "white", "plaster")):
        i0, i1 = math.floor(-(u0 + 1)*n/2), math.ceil(((Y1 - Y0)*2/CLIMB - u0)*n/2); G, N, U = [], [], []
        for i in range(i0, i1 + 1):
            a = 2*pi*i/n
            for u in (u0, u0 + .5, u0 + 1): y = min(max(Y0 + (u + 2*i/n)*CLIMB/2, Y0), Y1); r = radius(y); s = (radius(y - .05) - radius(y + .05))/.1; G.append((CX + r*sin(a), y, CZ + r*cos(a))); N.append((sin(a), s, cos(a))); U.append((a*1.6, y))
        t = [q for i in range(i1 - i0) for j in (0, 1) for k in [3*i + j] for q in ((k, k + 3, k + 4), (k, k + 4, k + 1))]; M.append(make(G, N, t, col, pat, uv=U, step=99))
    return M
def star_low(r, col="gold", pat="glow"):
    """A small star with sharp points that lies on a surface: 30 triangles."""
    A = np.array(star(r, .52)); p = [(x, y, -.03) for x, y in A] + [(x*.86, y*.86, .045) for x, y in A] + [(0, 0, .065)]; e = nrm(A); return make(p, [(a, b, .3) for a, b in e] + [(a*.3, b*.3, 1) for a, b in e] + [(0, 0, 1)], [q for i in range(10) for j in [(i + 1) % 10] for q in ((i, j, 10 + j), (i, 10 + j, 10 + i), (10 + i, 10 + j, 20))], col, pat)
def ring_buoy(r=.27):
    """A life ring, coral and white, its middle at the origin, looking toward +z."""
    M = []; n = 16
    for q in range(8):
        a0, a1 = 2*pi*q/8, 2*pi*(q + 1)/8; M.append(tube([(r*cos(a), r*sin(a), .05) for a in np.linspace(a0, a1, 3)], r*.30, "coral" if q % 2 else "white", n=5, segs=2, ends=False))
    return M
def gull():
    """A gull that sits, looking to +x, its feet at the origin: about 190 triangles."""
    M = [place(ball(1, "white", n=8, k=4), 0, .20, 0, lean=12, s=(.23, .135, .13)), place(ball(1, "white", n=8, k=4), .19, .37, 0, s=(.105, .10, .095)), tube([(.10, .24, 0), (.18, .33, 0)], [.10, .08], "white", n=7, segs=1, ends=False), place(spin([(.035, 0), (.0, .13)], "gold", n=5), .28, .355, 0, lean=-96), tube([(-.16, .17, 0), (-.36, .12, 0)], [.08, .035], "metal", n=5, segs=1, flat=.5)]
    for s in (-1, 1): M += [place(ball(1, "stoneD", n=6, k=3), -.05, .215, s*.095, turn=s*6, lean=12, s=(.20, .10, .045)), place(ball(.016, "ink", n=5, k=3), .25, .39, s*.075), rod((.02, 0, s*.05), (.01, .10, s*.05), .014, "gold", 4)]
    return M
def seal():
    """A young seal that looks up to whoever comes, toward +z; its belly on the ground, about .75 high: 400 triangles."""
    M = [place(ball(1, "white", n=10, k=5, low=-50), 0, .20, -.14, s=(.27, .215, .40), tilt=-8), place(ball(1, "white", n=10, k=5), 0, .34, .10, s=(.215, .30, .215)), place(ball(1, "white", n=13, k=7), 0, .60, .14, s=(.215, .19, .20))]
    for s in (-1, 1):
        M += [place(ball(1, "cream", n=7, k=3), s*.055, .555, .315, s=(.070, .055, .052)), place(ball(1, "ink", "shine", n=8, k=4), s*.095, .635, .305, s=(.036, .046, .026)), place(flat(circle(.034, 0, 0, 6), 0, "pink"), s*.150, .553, .275, turn=s*35, tilt=12)]
        M += [place(ball(1, "stone", n=6, k=3), s*.22, .065, .17, turn=s*38, s=(.19, .05, .11)), place(ball(1, "stone", n=6, k=3), s*.10, .10, -.58, turn=-s*28, tilt=14, s=(.075, .035, .17))]
    return M + [place(ball(1, "ink", n=6, k=2), 0, .592, .355, s=(.034, .024, .022)), spin([(.205, .40), (.245, .435), (.205, .475)], "coral", n=10, z=.115, crease=180), place(thin([(-.05, 0), (.05, 0), (.07, -.19), (-.05, -.17)], 0, .03, "coral"), .10, .43, .315, lean=10)]
def boat(col="teal"):
    """A rowing boat that stands on its stern against the wall like a little cupboard: its open side looks to +z, foot at the origin, 1.75 high."""
    H, W, D = 1.75, .44, .40; ys = np.linspace(0, 1, 6); w = lambda t: W*max(1 - max(t - .12, 0)**2.4*1.34, .012)*(.82 + .18*min(t/.25, 1)); As = np.linspace(-pi/2, pi/2, 6); M = []
    G = np.array([[(w(t)*sin(a), t*H, -D*cos(a)*(w(t)/W)**.7) for a in As] for t in ys]); o = nrm(G - np.array([(0, y*H, .3) for y in ys])[:, None]); M += [sheet(G, col, "boards", out=o), sheet(G*(.93, .985, .90) + (0, .012, 0), "woodL", "boards", out=-o)]
    P = [(-w(t), t*H, 0) for t in ys] + [(w(t), t*H, 0) for t in ys[::-1][1:]]; M += [tube(P, .042, "white", n=4, segs=14), cbox(w(0)*2, .05, D*.8, "white", y=-.02, z=-D*.36, bottom=True)]
    for t in (.28, .60): q = w(t); M.append(cbox(q*1.84, .05, D*.62, "wood", y=t*H, z=-D*.33, bottom=True))
    return M + place(vase("coral", "ball", .62, "leaf1", seed=3), .04, .28*H + .05, -.13) + place(star_on(.10, "coral", "plain", .03), 0, .60*H + .15, -.12) + [ball(.10, "gold", "shine", x=-.14, y=.13, z=-.10, n=8, k=5)]
def stair(a0=93, a1=163, y1=2.42):
    """The steps that wind round the tower to the balcony, with a rail outside."""
    n = 10; M = []; rail = []
    for i in range(n):
        f = (i + .5)/n; a = a0 + (a1 - a0)*f; y = .10 + (y1 - .16)*(i + .6)/n; r = radius(y); M += round_(a, r + .22, y, [cbox(.36, .09, .58, "white", bottom=True)]); q = r + .46
        M += round_(a, q, y + .09, [cbox(.045, .50, .045, "white")]) if i % 2 == 0 else []; rail.append((CX + q*sin(rad(a)), y + .62, CZ + q*cos(rad(a))))
    return M + [tube([(rail[0][0], rail[0][1] - .06, rail[0][2]), *rail[1::2], (rail[-1][0], rail[-1][1] + .06, rail[-1][2])], .045, "coral", n=5, segs=14)]
def shining(M, col="gold"):
    """All parts of this colour shine by themselves at night: gold and coral that only the blue light of the night meets turn brown."""
    for q in flatten(M): q["c"][(q["c"][:, 1] == COL[col]) & (q["c"][:, 3] < 10), 3] = PAT["glow"]
    return flatten(M)
def light():
    M = bands()
    # shell sand, rocks and green round the foot
    M += [block(soft([(-2.50, 2.10), (-1.6, 2.52), (.2, 2.50), (2.0, 2.50), (2.50, 1.5), (2.50, -1.4), (1.6, -2.42), (-1.2, -2.50), (-2.44, -1.7), (-2.50, .4)], .8, 3), -.03, .045, "sand", r=.03), spin([(2.10, .02), (2.10, .17), (2.02, .23), (1.9, .23)], "stone", "stone", 28, CX, 0, CZ, crease=50)]
    for x, z, r, k in ((2.12, -1.62, .32, 3), (1.80, -2.06, .22, 4), (-2.16, -1.66, .27, 5)): M.append(place(rock(r, "stone" if k % 2 else "stoneD", k), x, r*.22, z, turn=k*50))
    M += place(shrub(.34, "leaf1", ("white", "pink", "yellow"), 4, 5), -2.18, 0, .06) + place(shrub(.33, "leaf2", ("white", "gold"), 6, 5), 2.12, 0, .30)
    # gallery on a round shoulder
    Y = Y1; Q = [spin([(1.51, Y - .30), (1.60, Y - .205), (1.51, Y - .11)], "gold", "glow", 28, crease=50)]
    Q += [spin([(1.50, Y - .02), (1.64, Y + .05), (1.68, Y + .19), (1.84, Y + .40), (2.18, Y + .56), (2.18, Y + .78)], "white", n=28, crease=50), disc(2.18, Y + .78, "warmstone", n=28, r0=1.2)]
    G = Y + .78; n = 12; Q += [cbox(.075, .50, .075, "white", x=2.06*sin(a), y=G, z=2.06*cos(a)) for a in np.linspace(0, 2*pi, n, endpoint=False)] + [tube([(2.06*sin(a), G + .53, 2.06*cos(a)) for a in np.linspace(0, 2*pi, n + 1)], .065, "coral", "glow", n=4, segs=28, close=True)]
    # the room of light: no glass, white posts round a giant lens that shines like the sun at night
    r8, H0, H1 = 1.40, G + .40, G + 1.86; c8 = r8; Q += [spin([(c8 + .02, G), (c8 + .02, H0 - .08), (c8 + .10, H0 + .02), (c8 - .14, H0 + .02)], "coral", "planks", 24, crease=30), disc(c8 - .1, H0, "yellow", "glow", 16), place(disc(c8 + .02, 0, "yellow", "glow", 16), 0, H1 + .03, 0, tilt=180)[0]]
    for b in np.arange(22.5, 360, 45): Q.append(rod((c8*sin(rad(b)), H0, c8*cos(rad(b))), (c8*sin(rad(b)), H1 + .05, c8*cos(rad(b))), .07, "white", 6))
    h = H1 - H0; L = [(.46, .0), (.62, .12), (.86, .22), (1.0, .36), (1.06, .5), (1.0, .64), (.86, .78), (.62, .88), (.46, 1.0)]; Q += [spin([(r, H0 + h*t) for r, t in L], "yellow", "glow", 20, crease=180)] + [spin([(r - .02, H0 + h*t - .035), (r + .05, H0 + h*t), (r - .02, H0 + h*t + .035)], "gold", "glow", 18, crease=180) for r, t in ((.88, .22), (1.07, .5), (.88, .78))]; hot = Q[-4]; hot["c"][:, 1] = np.where(np.abs(hot["p"][:, 1] - (H0 + H1)/2) < h*.2, COL["white"], np.where(np.abs(hot["p"][:, 1] - (H0 + H1)/2) < h*.33, COL["cream"], COL["yellow"]))
    for q in Q[-10:]: q["hold"][:] = np.maximum(q["hold"], .85) if q["c"][0, 3] == PAT["glow"] else q["hold"]
    T = H1; cap = [(2.06, T - .02), (1.80, T + .17), (1.50, T + .50), (1.12, T + .94), (.70, T + 1.25), (.32, T + 1.42)]
    Q += [spin(cap, "coral", "tiles", 28, crease=180), spin([(1.38, T - .0), (1.95, T - .15), (2.08, T - .15), (2.08, T - .0)], "white", n=28, crease=50), tube([(2.09*sin(a), T - .02, 2.09*cos(a)) for a in np.linspace(0, 2*pi, 15)], .035, "yellow", "glow", n=3, segs=28, close=True)]
    Q += [spin([(.40, T + 1.32), (.49, T + 1.44), (.30, T + 1.58), (.17, T + 1.66), (.17, T + 1.80), (0, T + 1.86)], "gold", "glow", 12, crease=50)]
    for a in np.arange(0, 360, 45): Q += place(star_low(.18), 1.775*sin(rad(a)), Y + .315, 1.775*cos(rad(a)), turn=a, tilt=38)
    M += place(Q, CX, 0, CZ)
    # little house at the foot
    c, f, w = .55, 2.02, 2.5; L = swing_line(w/2 + .30, 3.62, 2.12, 7)
    M += place(roof_line(L, .2, f + .28, "coral", thick=.13, edge=.10, ridge="coral", rr=.055, cuts=(f,)), c) + place([*wall([face_net(L, -w/2, w/2, .16, f, "cream"), side_net(-.2, f, .16, 2.2, w/2, "cream"), side_net(-.2, f, .16, 2.2, -w/2, "cream", side=-1)]), cbox(w + .07, .46, f + .035, "brick", "brick", y=.16, z=f/2 + .018), cbox(.115, .08, .06, "white", x=-w/2 + .06, y=.62, z=f + .01), cbox(w - 1.44, .08, .06, "white", x=.72, y=.62, z=f + .01), cbox(.06, .08, f, "white", x=w/2 + .01, y=.62, z=f/2), cbox(.06, .08, f, "white", x=-w/2 - .01, y=.62, z=f/2)], c)
    M += place(door(1.0, 1.92, "teal", step=None), c - .44, .18, f) + place(win(.54, .66, "arch"), c + .66, 1.10, f) + place(flowerbox(.70, ("pink", "white", "yellow"), green="leaf1"), c + .66, .80, f + .04) + [box(1.6, .13, .42, "stone", "stone", x=c - .44, z=f + .22, r=.04)]
    M += place(ring_buoy(.25), c, 2.80, f + .02) + place(wall_lamp("navy"), c + .20, 2.02, f) + [place([cbox(.86, .025, .34, "coralD"), cbox(.70, .03, .22, "peach")], c - .44, .13, f + .25)]
    M += place(win(.56, .66, "arch"), c + w/2, 1.10, 1.10, turn=90) + place(gull(), c, 3.66, f - .15, turn=-125, s=1.35)
    # at the door: the seal, floats of glass, a starfish and shells in the sand, a small ball tree
    M += place(seal(), -1.52, .05, 1.92, turn=20, s=1.18) + place(ball(.18, "teal", "shine", n=10, k=5), -2.14, .20, 1.36) + place(ball(.13, "gold", "shine", n=8, k=4), -1.90, .15, 1.06)
    for x, z, r, col, k in ((-1.02, 2.30, .13, "coral", 10), (2.12, 2.12, .12, "rose", 40), (-2.2, -.62, .12, "coral", 70)): M += place(star_low(r, col, "plain"), x, .055, z, tilt=-90, lean=k)
    M += [place(ball(1, col, n=7, k=3, low=0), x, .04, z, s=(.09, .06, .075))[0] for x, z, col in ((-.72, 2.40, "white"), (1.62, 2.38, "white"))]
    M += place(vase("terra", "tree", .95, "leaf1", seed=3), 2.14, .04, 1.66)
    # brass windows that climb with the ribbon, one with flowers; at the back the balcony with its door, the stair, at the left the boat
    for y in (1.72, 2.62, 3.24, 3.94):
        a = (ribbon(y + .02, 1.5) + 180) % 360 - 180
        if abs(a - 25) < 62 and y < 3.7 or abs(a) > 150 and y < 3.5: continue
        M += on_tower(a, y + .02, shining(win(.60, .60, "round", col="gold", back=.12, sill=None, n=5)))
    y = 2.85; B = [place([spin([(.06, -.62), (.28, -.40), (.62, -.14), (.70, -.12), (.70, .02)], "white", n=16, crease=45), disc(.70, .02, "warmstone", n=16)], 0, 0, -.05)]
    for q in np.linspace(-84, 40, 6): B.append(cbox(.06, .52, .06, "white", x=.63*sin(rad(q)), y=.0, z=.63*cos(rad(q)) - .05))
    B += [tube([(.63*sin(q), .54, .63*cos(q) - .05) for q in np.linspace(-pi/2, rad(42), 7)], .05, "coral", n=5, segs=9)] + place(small_door(.72, 1.42), 0, .02, .07)
    M += on_tower(180, y - .4, place(B, 0, 0, 0), .0) + stair()
    M += round_(-108, 2.08, .08, boat(), tilt=-9)
    return M, (CX, T + 2.56, CZ), (H0 + H1)/2, G
if __name__ == "__main__":
    M, S, HL, G = light(); print("raw", count(dense(join(M)))); top = size(M); m = outside(M); st = [puffy(1.10, .40, .55, "gold", "glow", cuts=2)]; size(place(st, *S))
    # "beams": light that the app draws at night with transparent cones (see B/beam.js): middle, two directions, metres long, width at the lamp and at the end, slope in degrees, turn in radians per second
    write(os.path.join(OUT, "light.glb"), {"light": shade(m), "light__star": shaded(st, ground=False)}, {"light": {"lamps": [[CX, HL, CZ, 2.5], [*S, 1.0], [.75, 2.0, 2.45, .45], [CX, 3.9, CZ + 3.0, .8], [CX, 3.0, CZ - 2.9, .5]], "beams": [[CX, round(HL, 2), CZ, 2, 15, .8, 2.5, -5, .25]], "top": float(S[1] + 1.08)}, "light__star": {"at": list(S), "spin": [0, .5, 0]}})
