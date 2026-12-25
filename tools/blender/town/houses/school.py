# 放課後の教室: a small, round schoolhouse under a soft mint roof. In the middle stands a giant alarm clock with two golden bells right over the door: it is four o'clock, lessons are over;
# only the coral second hand runs. Two giant pencils carry the roof of the porch, coloured pencils are the fence, a cat waits beside a satchel. At the right end a round room with the
# basket of the ball club on its roof, at the left end a cherry tree; behind the house the school garden with sunflowers.
from bkit import *
_place = place
def place(M, *a, **k): return flatten(_place(M, *a, **k))      # always a list

R, D = 1.55, .66                               # the clock: radius, half its depth
CY, CZ = 5.30, .92                             # its middle
W, F, B = 5.0, 1.9, -2.6; MID, HD = (F + B)/2, (F - B)/2         # house: half width, front, back
TF = 2.15; FL = .42                            # front of the tower, floor of the porch
ROOF = [(5.55, 2.80, 2.86), (5.22, 2.47, 3.03), (4.68, 1.92, 3.44), (4.14, 1.34, 3.95), (3.62, .76, 4.38), (3.22, .30, 4.56)]
def lift(p):
    """The eaves rise a little toward the round corners, the ridge hangs through."""
    w = np.clip((p[:, 1] - 2.86)/1.7, 0, 1); q = p.copy(); x = np.abs(p[:, 0])/5.55; q[:, 1] += .20*np.clip(x, 0, 1.02)**4*(1 - w)**2 + .16*w*np.clip(x/.58, 0, 1)**2 - .08*w; return q
def roof_y(z, x=0.0): d = abs(z - MID); y = float(np.interp(-d, [-b for _, b, _ in ROOF], [y for _, _, y in ROOF])); return float(lift(np.array([[x, y, z]]))[0, 1])
def shining(M, *cols):
    """These colours shine a little by themselves at night: gold and coral that only the blue light of the night meets turn brown."""
    for q in flatten(M):
        for c in cols: q["c"][(q["c"][:, 1] == COL[c]) & np.isin(q["c"][:, 3], (PAT["plain"], PAT["shine"], PAT["planks"])), 3] = PAT["glow"]
    return flatten(M)
def star_low(r, col="gold", pat="glow"):
    """A small star with sharp points that lies on a surface: 30 triangles."""
    A = np.array(star(r, .52)); p = [(x, y, -.03) for x, y in A] + [(x*.86, y*.86, .045) for x, y in A] + [(0, 0, .065)]; e = nrm(A); return make(p, [(a, b, .3) for a, b in e] + [(a*.3, b*.3, 1) for a, b in e] + [(0, 0, 1)], [q for i in range(10) for j in [(i + 1) % 10] for q in ((i, j, 10 + j), (i, 10 + j, 10 + i), (10 + i, 10 + j, 20))], col, pat)

def clock(col="coral"):
    """The alarm clock, its middle at the origin, faces to the front and to the back."""
    n = 24; M = [place(spin([(R*1.0, -D + .10), (R*1.055, -D*.4), (R*1.055, D*.4), (R*1.0, D - .10)], col, "shine", n, crease=90), tilt=90)]
    for s in (0, 180):
        F_ = [place(spin([(R*1.0, D - .16), (R*1.06, D - .02), (R*.97, D + .08), (R*.86, D - .02)], "white", "shine", n, crease=60), tilt=90), flat(circle(R*.87, n=n), D - .01, "cream", "lamp", .95)]
        for i in range(12): b = i % 3 == 0; F_.append(place([strip(0, R*(.60 if b else .66), .11 if b else .06, R*(.18 if b else .10), D, "navy")], lean=-30*i))
        F_ += [place(thin([(-.07, -.14), (.07, -.14), (.06, R*.40), (0, R*.50), (-.06, R*.40)], D, D + .035, "navy"), lean=-120), place(thin([(-.055, -.16), (.055, -.16), (.045, R*.64), (0, R*.74), (-.045, R*.64)], D + .035, D + .06, "navy"))]
        if s == 0: F_ += place([flat(circle(.085, q*R*.44, -R*.36, 10), D + .004, "pink", "glow") for q in (-1, 1)] + [tube([(-.13, -R*.33, D), (-.07, -R*.385, D), (0, -R*.40, D), (.07, -R*.385, D), (.13, -R*.33, D)], .022, "navy", n=3, segs=6, ends=False)])
        M += place(F_, turn=s)
    for s in (-1, 1): M += place([rod((0, R*.98, 0), (0, R*1.20, 0), .08, "gold", 6), spin([(.70, .0), (.72, .08), (.62, .34), (.36, .55), (0, .61)], "gold", "shine", 14, 0, R*1.11, crease=90), ball(.12, "gold", "shine", 0, R*1.11 + .64, 0, 7, 3), spin([(.0, .0), (.70, 0)], "wood", n=14, y=R*1.11)], lean=-36*s)
    M += [rod((0, R*.98, 0), (0, R*1.32, 0), .055, "gold", 6), place(puffy(.31, .13, .54, "yellow", "glow", rows=((1, 0), (.72, .8))), 0, R*1.48, 0)]
    for s in (-1, 1): M += place([spin([(.19, -R*1.30), (.24, -R*1.24), (.17, -R*1.05), (.13, -R*.95)], "gold", "shine", 9, crease=90)], lean=36*s)
    return M
def hand():
    """The second hand of one face, a small star at its tip; it looks toward +z and rests at forty seconds."""
    return shining(place([thin([(-.026, -.36), (.026, -.36), (.020, R*.54), (-.020, R*.54)], 0, .03, "coralD"), place(thin(star(.16, .5), .0, .03, "coralD"), 0, R*.60, .01), place(spin([(.10, 0), (.0, .08)], "coralD", n=9), tilt=90)], lean=-240), "coralD")
def pencil(col, h, r=.07, up=True, n=6, rubber=False):
    """A coloured pencil that stands: point up, or down with a rubber on its other end."""
    k = r*2.5; P = [(r, 0), (r, h - k)]; M = [spin(P, col, "planks", n), spin([(r, h - k), (r*.34, h - k*.34)], "peach", n=n), spin([(r*.34, h - k*.34), (0, h)], col if up else "navy", n=n)]
    if rubber: M += [spin([(r*1.05, 0), (r*1.12, .05), (r*1.05, .16)], "gold", n=n, crease=180), spin([(r*.96, -.14), (r*.96, 0)], "rose", n=n)]
    if not up:
        for q in M: q["p"][:, 1] = h - q["p"][:, 1]; q["n"][:, 1] *= -1; q["t"] = q["t"][:, ::-1]
    return M
def tree():
    """The cherry tree at the left end, its foot at the origin: a big soft cloud of blossoms that leans over the roof a little."""
    b = [((.05, 3.75, -.10), (1.22, 1.05, 1.25)), ((-.72, 3.05, .62), (.74, .62, .80)), ((.66, 3.10, .78), (.78, .62, .74)), ((-.45, 2.95, -.90), (.92, .68, .86)), ((-.30, 4.62, -.25), (.86, .68, .82)), ((.62, 4.30, .35), (.72, .60, .74)), ((-.05, 2.90, 1.35), (.70, .54, .60)), ((.50, 3.40, -1.20), (.80, .66, .72)), ((-.78, 3.85, .15), (.60, .60, .75))]
    m = fluffy(b, "blossom", 7, 1, ((0, 3.4, 0), (1.6, 1.9, 1.9)), bump=.04); return [spin([(.40, 0), (.25, .28), (.18, 1.0), (.15, 2.5)], "bark", n=8, crease=180), rod((.02, 1.2, 0), (.62, 2.6, .55), .085, "bark", 5), rod((-.02, 1.1, 0), (-.50, 2.5, .40), .08, "bark", 5), m, dabs(m, 8, .18, "white")]

def house():
    M = []; sq = lambda a, b, y0, y1, col, pat, r: loft([(a, b, y0), (a, b, y1)], col, pat, r=r, k=4, sub=1)
    body = loft([(W, HD, .3), (W, HD, 1.2), (W, HD, 2.35), (W, HD, 2.98)], "cream", r=.9, k=4, sub=5)
    foot = loft([(W + .26, HD + .26, -.03), (W + .26, HD + .26, .28), (W + .18, HD + .18, .33), (W - .05, HD - .05, .33)], "stone", "stone", r=1.1, k=4, sub=3)
    M += place(body + foot + sq(W + .035, HD + .035, .32, .92, "woodL", "planks", .92) + loft([(W + .03, HD + .03, .90), (W + .08, HD + .08, .92), (W + .08, HD + .08, .99), (W, HD, 1.0)], "white", r=.94, k=4, sub=1, crease=30), 0, 0, MID)
    r = loft(ROOF, "mint", "tiles", r=1.35, k=4, sub=4, down=True, crease=90) + [lid(3.24, .32, 4.56, "leafD", r=.3, k=4)] + loft([(W - .1, HD - .1, 2.90), (5.50, 2.75, 2.76)], "white", r=1.2, k=4, sub=4) + loft([(5.50, 2.75, 2.76), (5.62, 2.87, 2.74), (5.64, 2.89, 2.90), (5.50, 2.75, 2.93)], "white", r=1.38, k=4, sub=4, crease=30)
    M += warp(place(r, 0, 0, MID), lift) + [tube([(x, roof_y(MID, x) + .03, MID) for x in np.linspace(-3.3, 3.3, 7)], .13, "leafD", n=6, segs=8)]
    for s in (-1, 1):
        M += place(win(1.72, 1.42, "low", (2, 1)), s*3.10, 1.16, F) + place(flowerbox(1.75, ("pink", "white", "yellow"), green="leaf1", step=.30), s*3.10, .84, F + .03) + place(win(2.0, 1.40, "low", (2, 1)), s*2.62, 1.16, B, turn=180)
        z = F - .22; M += place(dormer(1.06, 1.14, 1.5, "mint"), s*3.42, roof_y(z, 3.42) - .06, z)
    for x in (-3.0, 0, 3.0): z = B + .22; M += place(dormer(1.06, 1.14, 1.5, "mint"), x, roof_y(z, x) - .06, z, turn=180)
    return M + place(win(1.7, 1.40, "low", (2, 1), lit="books"), -W, 1.16, MID, turn=-90)
def tower():
    """The middle of the front: a round bay, on it the white plate for the clock."""
    a, b = 1.88, 1.30; z = TF - b; T = 3.42
    w = loft([(a + .06, b + .06, .0), (a, b, .5), (a - .04, b - .04, 2.0), (a - .04, b - .04, T)], "cream", r=.45, k=3)
    w += loft([(a - .06, b - .06, T - .06), (a + .06, b + .06, T + .02), (a + .06, b + .06, T + .12), (a + .20, b + .20, T + .20), (a + .20, b + .20, T + .33)], "white", r=.55, k=3, crease=30) + [lid(a + .20, b + .20, T + .33, "white", r=.55, k=3)]
    return place(w, 0, 0, z)
def glass_door(w=1.96, h=1.92):
    """The entrance: two wings of glass, behind them the shoe lockers; a low bow of glass above."""
    P = low_arch(w, h + .36, .30, n=9); M = [*hoop(grown(P, .13), P, -.10, .12, "white"), pane(rect(w, h), .0, "books"), pane([(x, y) for x, y in low_arch(w, h + .36, .30, n=9) if y > h - .02] + [(-w/2, h), (w/2, h)], .0)]
    for s in (-1, 1): M += [bright(hoop(rect(w/2 - .02, h, s*w/4), rect(w/2 - .28, h - .66, s*w/4, .52), .02, .08, "teal")), rod((s*.13, .75, .13), (s*.13, 1.30, .13), .028, "gold", 5), strip(s*w/4, h*.62, w/2 - .28, .045, .05, "teal")]
    return M + [cbox(w, .09, .10, "white", y=h, z=.05, bottom=True)]
def porch():
    M = []; L = swing_line(2.02, 3.62, 2.66, 7); z1 = TF + 1.12; zp = TF + .92
    M += roof_line(L, TF - .30, z1, "mint", thick=.13, edge=.12, ridge="leafD", rr=.075, cuts=(zp,)) + [face_net(L, -1.62, 1.62, 2.52, zp, "cream", d=.08, edge=.2), cbox(3.5, .16, .20, "white", y=2.46, z=zp - .02, bottom=True)]
    M += place(sign(1.16, .50, "navy", 0, r=.14) + place(open_book(.84, "white"), 0, .20, .07) + place(star_low(.13), 0, .40, .10), 0, 2.66, zp); q = place(strip(0, 2.54, 1.7, .72, 0, "cream"), 0, 0, zp - .03, turn=180); q[0]["step"][:] = KEEP; M += q      # a back for the gable: without it the sun shines through the sign
    M += coarse([box(3.9, .21, 1.52, "stone", "stone", y=.21, z=TF + .64, r=.04), box(4.3, .22, 1.95, "stone", "stone", y=0, z=TF + .82, r=.04)])
    for s, c in ((-1, "coral"), (1, "teal")): M += place(pencil(c, 2.04, .15, False, 8, True)[:3] + [spin([(.16, 0), (.168, .06), (.16, .14)], "gold", n=8, y=2.0 - .15, crease=180), spin([(.145, 0), (.145, .16)], "rose", n=8, y=1.98)] , s*1.52, FL + .03, zp)
    for s in (-1, 1): M += [spin([(.17, 0), (.14, .06), (.06, .10)], "stoneD", n=8, x=s*1.52, y=FL - .01, z=zp)] + place([tube([(0, .10, 0), (0, .20, 0)], .018, "navy", n=3, segs=1, ends=False), spin([(.135, 0), (.03, .11), (0, .12)], "navy", n=8, crease=180), spin([(0, -.20), (.072, -.17), (.09, -.08), (.07, .02)], "lamp", "lamp", 8, crease=180)], s*1.92, 2.34, TF + .72)
    return M + place(glass_door(), 0, FL, TF + .0) + place([cbox(1.6, .03, .55, "coral"), cbox(1.4, .035, .37, "peach")], 0, FL, TF + .52)
def round_room():
    """The round room at the right end, on its roof the ball club."""
    r, y1, cx = 1.95, 3.0, 5.55; M = [spin([(r + .22, 0), (r + .22, .28), (r + .14, .33), (r, .33)], "stone", "stone", 24, crease=50)]; b = spin([(r, .3), (r, 1.2), (r, 2.4), (r, y1)], "cream", "plaster", 24, crease=180); b["step"][:] = WALL; M += [b, spin([(r + .03, .32), (r + .03, .92)], "woodL", "planks", 24), spin([(r + .03, .90), (r + .08, .92), (r + .08, .99), (r, 1.0)], "white", n=24, crease=30)]
    M += [spin([(r - .02, y1 - .12), (r + .20, y1 - .02), (r + .20, y1 + .16), (r + .02, y1 + .18)], "white", n=24, crease=40), disc(r + .04, y1 + .16, "warmstone", n=24)]; q = r + .08
    for a in np.linspace(2, 178, 7): M.append(cbox(.075, .52, .075, "white", x=q*sin(rad(a)), y=y1 + .15, z=q*cos(rad(a))))
    M += [tube([(q*sin(rad(a)), y1 + .70, q*cos(rad(a))) for a in np.linspace(-5, 185, 9)], .06, "coral", n=5, segs=16)]
    for a, lit in ((14, "books"), (66, "glass"), (118, "books"), (170, "glass")): M += place(win(.86, 1.42, "arch", (1, 1), back=.10, lit=lit), r*sin(rad(a)), 1.16, r*cos(rad(a)), turn=a)
    y = y1 + .16
    M += place([rod((0, 0, 0), (0, 1.75, 0), .06, "navy", 6), thin(soft(rect(1.16, .80, 0, 1.25), .10, 2), .02, .10, "white", back=True), flat(rect(.44, .34, 0, 1.38), .105, "coral"), flat(rect(.32, .23, 0, 1.435), .11, "white"), tube([(.20*sin(a), 1.38, .33 + .20*cos(a)) for a in np.linspace(0, 2*pi, 9)], .028, "coral", n=3, segs=12, close=True), spin([(.12, 1.08), (.195, 1.37)], "white", "check", 9, z=.33)], .25, y, -.95, turn=-14) + place(ball(.17, "terra", n=10, k=5), .75, y + .17, .55)
    return place(M, cx, 0, MID)
def cat_up(col="cream", patch="woodL", tie="teal"):
    """A cat that sits and waits, looking toward +z, .85 high."""
    M = [place(ball(1, col, n=10, k=5, low=-50), 0, .24, -.01, s=(.195, .26, .185)), place(ball(1, col, n=12, k=6), 0, .58, .04, s=(.235, .195, .195)), place(ball(1, patch, n=12, k=2, low=36), 0, .588, .034, s=(.243, .203, .202))]
    for s in (-1, 1):
        M += [make([(s*.215, .665, .03), (s*.055, .755, .05), (s*.185, .875, .02), (s*.13, .70, -.07)], [(0, .3, 1), (0, .5, 1), (0, .8, .4), (0, .3, -1)], [(0, 1, 2), (1, 3, 2), (3, 0, 2)], patch), make([(s*.190, .685, .042), (s*.090, .742, .054), (s*.175, .838, .030)], [(0, .2, 1)]*3, [(0, 1, 2)], "pink")]
        M += [place(ball(1, "ink", "shine", n=8, k=4), s*.088, .580, .220, s=(.030, .040, .016)), place(flat(circle(.032, 0, 0, 6), 0, "pink"), s*.158, .525, .186, turn=s*36, tilt=6), tube([(s*.075, .26, .13), (s*.080, .03, .175)], .058, col, n=6, segs=1), place(ball(1, col, n=6, k=2, low=0), s*.165, .0, .04, s=(.085, .12, .15))]
    M += [place(ball(1, "white", n=7, k=3), s*.032, .525, .222, s=(.045, .034, .030)) for s in (-1, 1)] + [place(flat([(-.022, .014), (.022, .014), (0, -.012)], 0, "rose"), 0, .548, .254)]
    return M + [tube([(.10, .055, -.14), (.29, .055, -.06), (.33, .055, .12), (.20, .05, .27), (.06, .045, .29)], [.055, .055, .055, .05, .035], patch, n=5, segs=7), spin([(.155, .395), (.185, .420), (.155, .445)], tie, n=10, crease=180), place(ball(.035, "gold", "glow", n=6, k=3), 0, .395, .180)]
def satchel(col="coralD"):
    """A school bag that stands on the ground, .72 high, its flap toward +z, a ruler and a pencil look out."""
    w = .62; M = [thin(soft(rect(w, .60), .10, 2), -.17, .13, col, back=True), thin(soft([(-w/2 - .02, .20), (w/2 + .02, .20), (w/2 + .02, .62), (-w/2 - .02, .62)], .12, 3), .13, .165, "coral"), cbox(w + .04, .05, .335, "coral", y=.60, z=-.005), cbox(.44, .20, .07, col, y=.0, z=.16)]
    M += [thin(soft(rect(.12, .15, 0, .12), .03, 1), .16, .218, "gold", "glow"), tube([(-.12, .64, -.02), (-.10, .74, -.02), (.10, .74, -.02), (.12, .64, -.02)], .026, "woodD", n=4, segs=6, ends=False)] + place(star_low(.10, "yellow"), 0, .43, .165)
    return M + place(pencil("teal", .52, .042), .20, .46, -.06, lean=-12) + [place(cbox(.09, .50, .02, "yellow"), -.21, .44, -.06, lean=9)[0]]
def blackboard():
    """A board on wooden legs with a drawing in chalk: sun, house, heart and star; it looks toward +z."""
    b = [thin(soft(rect(1.02, .78, 0, .46), .05, 1), 0, .05, "wood", face="woodL"), flat(rect(.88, .64, 0, .53), .056, "leafD"), cbox(.92, .04, .10, "wood", y=.44, z=.07)]; z = .062
    b += [flat([(-.34, .60), (-.04, .60), (-.04, .78), (-.19, .93), (-.34, .78)], z, "cream"), flat(rect(.08, .11, -.19, .60), z + .004, "leafD"), flat(circle(.065, .23, 1.02, 8), z, "yellow"), flat(heart(.075, .30, .70, 10), z, "pink"), flat(star(.075, .5, .10, .76), z, "yellow")] + [place(strip(0, .085, .016, .045, z, "yellow"), .23, 1.02, 0, lean=a)[0] for a in range(0, 360, 60)]
    b += [strip(.02, .575, .72, .014, z, "white")]
    return place(b, tilt=-9) + [rod((s*.44, 0, .10), (s*.36, 1.28, -.17), .032, "wood", 4) for s in (-1, 1)] + [rod((0, 0, -.52), (0, 1.22, -.17), .032, "wood", 4)]
def fence(x0, x1, z, cols, n):
    M = []
    for i in range(n): x = x0 + (x1 - x0)*i/(n - 1); M += place(pencil(cols[i % len(cols)], .80 + .10*(i % 2), .085), x, 0, z, turn=i*23)
    return M + [cbox(abs(x1 - x0) + .16, .06, .04, "white", x=(x0 + x1)/2, y=y, z=z - .09, bottom=True) for y in (.22, .48)]
def washstand():
    """At the back: the long basin with two taps where the clubs wash their hands and drink."""
    M = [cbox(1.9, .62, .50, "sky", "check", y=.0, z=.28), cbox(2.02, .10, .62, "white", y=.62, z=.28, bottom=True), cbox(1.7, .02, .36, "water", y=.715, z=.30), cbox(2.02, .62, .10, "white", y=.62, z=.03)]
    for x in (-.45, .45): M += place([tube([(0, 1.02, .08), (0, 1.03, .24), (0, .92, .26)], .028, "gold", n=5, segs=3), rod((0, 1.03, .16), (0, 1.12, .16), .02, "gold", 4), place(cbox(.12, .03, .04, "coral" if x < 0 else "blue", bottom=True), 0, 1.11, .16)], x)
    return M
def sunflower(h, a=0, s=1.0):
    return place([tube([(0, 0, 0), (.03, h*.5, .02), (0, h, .05)], .025, "leafD", n=4, segs=3, ends=False), place(bloom("yellow", 7, "woodD"), 0, h + .05, .08, tilt=-6, s=.20*s)] + [place(flat(leaf(.26, .08, 4), 0, "leaf1"), 0, h*k, .03, turn=0, lean=q) for k, q in ((.42, 62), (.60, -62))], turn=a)
def garden():
    """The school garden along the back wall: two beds of boards with sunflowers and lettuce."""
    M = []
    for x, w, k in ((3.35, 2.1, 0), (-1.35, 1.5, 1)):
        M += [cbox(w, .30, .62, "wood", "boards", x=x, z=B - .72), cbox(w - .12, .03, .50, "soil", x=x, y=.29, z=B - .72)]
        for i in range(3 if k == 0 else 2): M += place(sunflower(1.28 - .22*(i % 2), 180 + 10*(i - 1)), x + (i - (1 if k == 0 else .5))*.62, .28, B - .60)
        for i in range(4 if k == 0 else 3): M.append(place(ball(1, "leaf2", "fluff", n=7, k=2, low=0), x + (i - (1.5 if k == 0 else 1))*.46, .30, B - .86, turn=i*31, s=(.20, .19, .17)))
    return M
def back():
    M = place(small_door(1.02, 1.96), 0, .32, B - .075, turn=180) + place(awning(1.75, "coral", 2.62, .66, .30, 3), 0, 0, B, turn=180) + [box(1.5, .16, .62, "stone", "stone", x=0, z=B - .55, r=.03)]
    return M + place(washstand(), -3.35, 0, B - .26, turn=180) + garden()
def vane():
    """A star and an arrow that show the wind, foot at the origin."""
    return [rod((0, 0, 0), (0, .95, 0), .035, "gold", 5), thin([(x, y + 1.16) for x, y in soft(star(.25, .54), .04, 1)], -.05, .05, "gold", "glow", back=True)] + place([rod((-.42, 0, 0), (.36, 0, 0), .025, "gold", 4), thin([(.34, -.11), (.58, 0), (.34, .11)], -.02, .02, "gold", back=True), thin([(-.42, 0), (-.56, .11), (-.40, .11), (-.28, 0), (-.40, -.11), (-.56, -.11)], -.02, .02, "coral", back=True)], 0, .62, 0, turn=25)
def school():
    C = (0, CY, CZ); M = house() + tower() + porch() + round_room() + place(tree(), -6.72, 0, .15, s=.97) + place(clock(), *C) + back()
    M += place(vane(), -2.9, roof_y(MID, 2.9) + .10, MID) + [cbox(.56, 1.25, .56, "brick", "brick", x=2.25, y=3.75, z=MID - .35), cbox(.72, .16, .72, "white", x=2.25, y=4.98, z=MID - .35, bottom=True), cbox(.34, .18, .34, "terra", x=2.25, y=5.14, z=MID - .35)]
    M += fence(-2.55, -4.65, 3.42, ("yellow", "teal", "rose", "leaf1", "peri", "coral"), 6) + fence(2.55, 4.65, 3.42, ("yellow", "rose", "teal", "coral", "leaf1", "peri"), 6)
    M += place(cat_up(), -1.60, .22, TF + 1.625, turn=16, s=1.0) + place(satchel(), -2.34, .0, TF + 1.62, turn=22, s=1.1) + place(blackboard(), 2.50, 0, TF + 1.72, turn=14, s=1.05)
    M += place(shrub(.40, "leaf1", ("white", "yellow", "pink"), 12, 5, long=1.2), 3.7, 0, F + .74) + place(shrub(.40, "leaf2", ("pink", "white", "yellow"), 14, 5, long=1.2), -3.8, 0, F + .74)
    M += place(bicycle(), 6.0, 0, 2.75, turn=-9)
    return shining(M, "gold", "coral", "yellow"), C
if __name__ == "__main__":
    M, C = school(); print("raw", count(dense(join(M))), {k: count(v) for k, v in {"clock": clock(), "tree": tree(), "house": house(), "tower": tower(), "porch": porch(), "round": round_room(), "back": back(), "cat": cat_up(), "satchel": satchel(), "board": blackboard(), "fence": fence(0, 2, 0, ("teal",), 7)}.items()}); top = size(M); m = outside(M); h = hand()
    write(os.path.join(OUT, "school.glb"), {"school": shade(m), "school__hand": shaded(h, ground=False), "school__hand2": shaded(place(h, turn=180), ground=False)}, {"school": {"lamps": [[0, CY, CZ + 1.7, .75], [0, CY + .3, CZ - 1.5, .7], [1.92, 2.26, TF + .85, .42], [-1.92, 2.26, TF + .85, .42]], "top": float(top[1])}, "school__hand": {"at": [C[0], C[1], C[2] + D + .065], "spin": [0, 0, -.1047]}, "school__hand2": {"at": [C[0], C[1], C[2] - D - .065], "spin": [0, 0, .1047]}})
