# 夜行列車ほしぞら号: a small station for a night train. The hall is a tall bell-shaped house whose whole front is one round window like a night sky (a golden crescent moon, stars, clouds);
# a little train runs round the window on its own ring of rails, once in half a minute. The navy roofs are the sky: golden stars are sprinkled over them and shine at night.
# At the left stands the water tank for the engines, at the back the roof of the platform with a sign, a clock and lanterns. The station master is a small penguin.
from bkit import *
_place = place
def place(M, *a, **k): return flatten(_place(M, *a, **k))      # always a list

CY, RW, RR = 5.06, 1.34, 1.66                  # middle and radius of the round window, radius of the ring of rails
F, B, W = 2.20, -1.55, 2.92                    # hall: front, back, half width
BELL = [(0, 7.86), (.78, 7.75), (1.50, 7.42), (2.10, 6.88), (2.52, 6.18), (2.74, 5.40), (2.84, 4.62), (3.00, 3.95), (3.30, 3.46), (3.68, 3.20)]; BELL = [(max(x, 0), y) for x, y, _ in curve([(x, y, 0) for x, y in BELL], 10)]; BELL = [(-x, y) for x, y in BELL[::-1]][:-1] + BELL
WZ, WF, WB = -.15, 1.30, -1.60                 # wings: middle, front wall, back wall
WL = [(-2.18, 2.72), (-1.62, 2.98), (-1.05, 3.56), (-.52, 4.30), (0, 4.86), (.52, 4.30), (1.05, 3.56), (1.62, 2.98), (2.18, 2.72)]
XR, XL = 6.18, -4.35                           # ends of the wings
TX, TZ = -5.42, .10                            # the water tank

def ring_train(s=1.30):
    """The little train on the ring, in the space of the window (z toward the viewer); it stands at the top and drives to the right."""
    M = []; R = RR + .05
    def car(a, M_): return place(M_, R*sin(rad(a)), R*cos(rad(a)), .24, lean=-a, s=s)
    L = [place(spin([(0, 0), (.13, .0), (.15, .02), (.15, .36), (.13, .40), (0, .42)], "navy", "shine", 9, crease=60), .0, .23, 0, lean=-90), cbox(.24, .36, .32, "navy", x=-.08, y=.08), cbox(.30, .05, .38, "coral", x=-.08, y=.44, bottom=True), cbox(.62, .07, .28, "coral", x=.10, y=.05, bottom=True), spin([(.045, 0), (.05, .10), (.08, .16), (.0, .17)], "gold", n=7, x=.30, y=.36), place(ball(.05, "lamp", "lamp", n=6, k=3), .43, .23), flat(rect(.13, .13, -.08, .25), .165, "yellow", "glow")]
    M += car(-1, L)
    for i, a in enumerate((-24, -45)):
        C = [board(soft(rect(.50, .30, 0, .08), .07, 2), -.15, .15, "navy", r=.02, back=True), cbox(.54, .05, .33, "gold", y=.05, bottom=True)] + [flat(rect(.10, .12, x, .19), .155, "yellow", "glow") for x in (-.16, 0, .16)]; M += car(a, C)
    for a in (-1, -24, -45): M += car(a, [place(spin([(.06, 0), (.06, .04), (0, .045)], "gold", n=6), x, .045, .12, tilt=90) for x in (-.16, .16)])
    return M
def on_line(P, u, side, lift=.02):
    """A place on a roof line: u metres down from its top on the right (side 1) or left (-1) half. -> x, y, slope in degrees"""
    P = np.asarray(P, float); i = int(np.argmax(P[:, 1])); H = P[i:] if side > 0 else P[:i + 1][::-1]; L = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(H, axis=0).T))]); f = lambda q: np.array([np.interp(q, L, H[:, 0]), np.interp(q, L, H[:, 1])]); a, b = f(max(u - .25, 0)), f(min(u + .25, L[-1])); d = (b - a)/np.linalg.norm(b - a); n = np.array([-d[1], d[0]])*side; p = f(u) + n*lift; return p[0], p[1], n
def star_low(r, col="gold"):
    """A small shining star with sharp points that lies on a surface: 30 triangles."""
    A = np.array(star(r, .5)); p = [(x, y, -.02) for x, y in A] + [(x*.84, y*.84, .04) for x, y in A] + [(0, 0, .055)]; e = nrm(A); return make(p, [(a, b, .3) for a, b in e] + [(a*.3, b*.3, 1) for a, b in e] + [(0, 0, 1)], [q for i in range(10) for j in [(i + 1) % 10] for q in ((i, j, 10 + j), (i, 10 + j, 10 + i), (10 + i, 10 + j, 20))], col, "glow")
def star_(r, col="gold"): return star_low(r, col)
def sticker(P, u, side, z, r, col="gold", a=0):
    """A shining star that lies on a roof whose line P runs along x and whose ridge runs along z."""
    x, y, n = on_line(P, u, side); t = math.degrees(math.acos(np.clip(n[1], -1, 1))); return place(place(star_(r, col), lean=a), x, y, z, turn=90*side, tilt=-(90 - t))
def night_window():
    """The round window: night sky with a moon, a shooting star, clouds at the foot."""
    n = 30; M = [place(spin([(RW + .15, -.02), (RW + .13, .12), (RW - .005, .12), (RW - .005, .0)], "white", n=n, crease=40), tilt=90), flat(circle(RW, n=n), .01, "navyD", "plain", 1.0), flat(circle(RW*.78, -.10, .10, n=22), .018, "navy", "plain", 1.0)]
    m = [(x, y) for x, y in moon(.86, -.18, .16, .55, n=12)]; M += [thin(soft(m, .05, 1), .03, .11, "gold", "glow")]
    M += [place(star_low(r), x, y, .035) for x, y, r in ((.44, .60, .22), (.18, .10, .15), (.86, .16, .13), (.02, 1.10, .10))]
    low = [(RW*1.03*cos(t), RW*1.03*sin(t)) for t in np.linspace(rad(200), rad(340), 12)]
    M += [flat(low + [(1.22, -.36), (1.02, -.22), (.80, -.28), (.62, -.50), (.34, -.62), (.10, -.52), (-.16, -.60), (-.36, -.74), (-.62, -.60), (-.90, -.66), (-1.12, -.56)], .045, "peri", "plain", 1.0)]
    low = [(RW*1.03*cos(t), RW*1.03*sin(t)) for t in np.linspace(rad(215), rad(325), 10)]
    M += [flat(low + [(.98, -.70), (.74, -.62), (.52, -.76), (.26, -.92), (0, -.80), (-.28, -.72), (-.52, -.86), (-.78, -.78), (-1.0, -.82)], .06, "white", "plain", 1.0)]
    ties = [place(strip(0, -.15, .10, .30, 0, "wood"), RR*sin(a), RR*cos(a), .03, lean=-math.degrees(a)) for a in np.linspace(0, 2*pi, 28, endpoint=False)]
    return M + ties + [tube([(r*sin(a), r*cos(a), .07) for a in np.linspace(0, 2*pi, 13)], .045, "gold", "shine", n=3, segs=28, close=True) for r in (RR - .0,)]
def wing(s, X):
    """One wing: s 1 right, -1 left; X its end."""
    a, b = (2.80, X) if s > 0 else (X, -2.80); M = []; e = .30
    r = roof_line(WL, a - (e if s < 0 else 0), b + (e if s > 0 else 0), "navy", thick=.14, edge=.11, ends=(1, 0) if s > 0 else (0, 1), rim="gold", ridge="gold", rr=.06, m=2, cuts=(X,))
    def sag(p):
        q = p.copy(); t = np.clip((s*p[:, 2] - 2.55)/(abs(X) + e - 2.55), 0, 1.1); w = np.clip((p[:, 1] - 2.7)/2.1, 0, 1); q[:, 1] += (-.20*np.sin(pi*np.clip(t, 0, 1)) + .14*t**4)*w; return q
    M += place(warp(r, sag), 0, 0, WZ, turn=90)
    w = np.array(WL); hw = (WF - WB)/2; E = place([face_net(WL, -hw, hw, .30, abs(X), "cream", d=.14)], 0, 0, WZ, turn=90*s); M += wall(E)
    for z, k in ((WF, 1), (WB, -1)): G = np.array([[(x, y, z) for x in np.linspace(a, b, 5)] for y in (.3, 1.15, 2.1, 2.62, 2.95)]); M += wall([sheet(G, "cream", "plaster", uv=G[:, :, :2].reshape(-1, 2), out=(0, 0, k))]) + [cbox(b - a, .66, .04, "brick", "brick", x=(a + b)/2, y=.30, z=z + .02*k), cbox(b - a, .08, .08, "white", x=(a + b)/2, y=.96, z=z + .035*k)]
    M += [cbox(.04, .66, WF - WB + .08, "brick", "brick", x=X + .02*s, y=.30, z=WZ), cbox(.08, .08, WF - WB + .14, "white", x=X + .035*s, y=.96, z=WZ)]
    return M
def bench(w=1.5, col="teal"):
    M = [cbox(w, .06, .16, col, y=.42, z=z, bottom=True) for z in (-.10, .10)] + [place(cbox(w, .15, .05, col, back=True), 0, .60 + .20*i, -.24, tilt=-8) for i in (0, 1)]
    for s in (-1, 1): M += [tube([(s*(w/2 - .15), 0, .20), (s*(w/2 - .15), .40, .14), (s*(w/2 - .15), .40, -.12), (s*(w/2 - .15), .94, -.27)], .035, "navy", n=4, segs=4, ends=False), rod((s*(w/2 - .15), .38, -.12), (s*(w/2 - .15), 0, -.26), .035, "navy", 3)]
    return M
def suitcase(w=.6, h=.42, d=.22, col="coral", strap="gold"):
    return [thin(soft(rect(w, h), .09, 2), -d/2, d/2, col, back=True), cbox(.05, h + .02, d + .03, strap, x=-w*.28), cbox(.05, h + .02, d + .03, strap, x=w*.28), tube([(-.09, h, 0), (-.07, h + .07, 0), (.07, h + .07, 0), (.09, h, 0)], .018, "woodD", n=4, segs=4, ends=False)]
def penguin():
    """The station master: a small penguin with a red cap, looking toward +z, feet at the origin, .95 high with the cap."""
    M = [place(ball(1, "navy", n=12, k=8), 0, .40, 0, s=(.27, .37, .235)), place(ball(1, "white", n=11, k=5), 0, .27, .060, s=(.215, .25, .215))]
    for s in (-1, 1):
        M += [place(ball(1, "white", n=8, k=4), s*.068, .555, .125, s=(.130, .135, .130)), place(ball(1, "ink", "shine", n=7, k=3), s*.090, .555, .250, s=(.030, .046, .014)), place(flat(circle(.030, 0, 0, 6), 0, "pink"), s*.150, .490, .236, turn=s*32, tilt=8)]
        M += [place(ball(1, "navy", n=6, k=3), s*.265, .34, .02, lean=s*24, s=(.045, .17, .09)), place(ball(1, "gold", n=6, k=2, low=0), s*.105, .0, .10, s=(.085, .06, .13))]
    M += [place(spin([(.045, 0), (0, .09)], "gold", n=6, sz=.65), 0, .515, .235, tilt=90)]
    cap = [spin([(.205, .0), (.215, .075)], "gold", "glow", 12), spin([(.215, .075), (.270, .150), (.20, .205), (0, .215)], "coral", n=12, crease=50), flat([(.20*cos(t), .20*sin(t) - .02) for t in np.linspace(pi, 2*pi, 7)], .0, "navyD")]
    cap[2] = place(cap[2], 0, .015, .115, tilt=-70)[0]; cap += place(star_low(.075), 0, .125, .246, tilt=-18)
    return M + place(cap, 0, .665, .01, tilt=-6)
def round_clock(r=.30):
    """A clock for one side, its middle at the origin, looking toward +z."""
    return place(spin([(r + .02, -.05), (r + .05, .04), (r - .01, .075)], "gold", "glow", 18, crease=60), tilt=90) + [flat(circle(r, n=18), .055, "cream", "lamp", .95)] + [q for i in range(12) for q in place([strip(0, r*.74, .040 if i % 3 == 0 else .024, r*.15, .062, "navy")], lean=30*i)] + place([strip(0, -.02, .045, r*.52, .068, "navy")], lean=60) + [strip(0, -.02, .035, r*.74, .072, "navy")]
def train_picture():
    """The sign of the platform: a little train, a moon and stars, 2.3 wide, its lower middle at the origin."""
    M = [thin(soft(rect(2.42, .80), .16, 3), 0, .05, "gold", "glow"), thin(soft(rect(2.28, .66, 0, .07), .12, 3), .04, .08, "navyD")]; z = .085; F_ = lambda P, c="cream", d=0: flat(P, z + d, c, "glow")
    M += [F_(soft(rect(.42, .17, .52, .24), .06, 2)), F_(rect(.23, .33, .26, .24)), F_([(.60, .40), (.70, .40), (.73, .50), (.57, .50)], "gold"), F_(rect(.12, .13, .26, .38), "navyD", .004), F_([(.74, .22), (.86, .22), (.74, .32)], "coral")]
    for x in (-.14, -.58): M += [F_(soft(rect(.38, .27, x, .24), .05, 1), "yellow"), *[F_(rect(.08, .10, x + d, .34), "navyD", .004) for d in (-.10, .05)]]
    M += [F_(circle(.055, x, .20, 7), "coral") for x in (.62, .34, -.04, -.24, -.48, -.68)] + [strip(0, .115, 1.9, .025, z, "gold", "glow")]
    return M + [F_(moon(.12, .93, .52, .55, 8), "gold"), F_(star(.07, .5, -.92, .56), "gold"), F_(star(.045, .5, -.80, .36), "gold")]
def back_window():
    """The window of the platform side: a night sky with one great star."""
    n = 24; r = 1.0; return place([spin([(r + .10, -.02), (r + .08, .10), (r - .005, .10), (r - .005, .0)], "white", n=n, crease=40), spin([(r + .19, -.02), (r + .17, .06), (r + .09, .06)], "gold", "glow", n, crease=40)], tilt=90) + [flat(circle(r, n=n), .01, "navyD", "plain", 1.0), flat(circle(r*.78, .06, -.08, n=18), .018, "navy", "plain", 1.0)] + place(star_on(.66, "gold", "glow", .10), 0, .0, .04, lean=8) + [q for x, y, k in ((.70, .42, .11), (-.70, .46, .09), (.62, -.56, .09), (-.62, -.50, .12)) for q in place(star_low(k, "yellow"), x, y, .03, lean=x*40)]
def shining(M, col="gold"):
    """Gold that only the blue light of the night meets turns olive: all of it shines a little by itself."""
    for q in flatten(M): q["c"][(q["c"][:, 1] == COL[col]) & np.isin(q["c"][:, 3], (PAT["plain"], PAT["shine"])), 3] = PAT["glow"]
    return flatten(M)
def cart():
    """A luggage cart, along x."""
    M = [cbox(1.35, .08, .66, "woodL", "planks", y=.26, bottom=True)] + [place(spin([(.17, 0), (.17, .06), (0, .08)], "navy", n=10), x, .17, s*.34 - (.0 if s > 0 else 0), tilt=90*s) for x in (-.42, .42) for s in (-1, 1)] + [tube([(-.64, .30, .24), (-.80, .95, .24), (-.80, .95, -.24), (-.64, .30, -.24)], .03, "gold", n=4, segs=7, ends=False)]
    return M + place(suitcase(.74, .44, .30, "coral"), .22, .34, .02, turn=4) + place(suitcase(.56, .36, .26, "teal", "white"), .18, .78, 0, turn=-8) + place(suitcase(.42, .30, .24, "yellow", "wood"), -.38, .34, .04, turn=12)
def signal(h=2.7):
    """A railway signal: two arms, two lamps."""
    M = [spin([(.13, 0), (.13, .12), (.05, .18), (.05, h)], "white", n=6, crease=50), ball(.09, "gold", "shine", y=h + .06, n=7, k=4)]
    for y, a, c in ((h - .28, 28, "coral"), (h - .85, 0, "teal")): M += place([thin(soft(rect(.68, .17, .42, -.085), .05, 1), .07, .11, c, back=True), flat(rect(.08, .17, .60, -.085), .115, "white"), place(spin([(.10, 0), (.095, .08), (0, .11)], "lamp" if c == "teal" else "gold", "lamp", 8), -.06, 0, .05, tilt=90)], 0, y, 0, lean=a)
    return M
def gate(w=1.86, h=2.10, col="teal"):
    """The two wings of the entrance: frame, boards, two round-headed windows, knobs (about 210 triangles)."""
    P = [(x, y if y > .01 else -.02) for x, y in low_arch(w, h, w*.16, n=8)]; M = [*hoop(grown(P, .11), P, -.03, .10, "white"), flat(P, .04, col, "planks", .95), strip(0, 0, .035, h - .03, .046, "white")]
    for s in (-1, 1): Q = arch(.50, .58, s*w/4, h*.52, 7); M += [*hoop(grown(Q, .055), Q, .03, .075, "white")[:2], pane(Q, .052), place(spin([(.036, 0), (.042, .05), (0, .08)], "gold", "glow", 6), s*.09, h*.42, .04, tilt=90)]
    return M
def tank():
    """The round water tank for the engines: wooden legs, a teal barrel with golden hoops, a navy hat with a star, a spout."""
    M = []; h = 2.45; r = .98
    for a in (45, 135, 225, 315): M.append(rod((1.02*sin(rad(a)), .0, 1.02*cos(rad(a))), (.70*sin(rad(a)), h + .05, .70*cos(rad(a))), .085, "wood", 4))
    for a in (0, 180, 270):
        c = lambda t, y: (lambda q: (q*sin(rad(t)), y, q*cos(rad(t))))(1.02 - .32*y/h); M += [tube([c(a - 45, .55), c(a + 45, 1.95)], .045, "woodL", n=3, segs=1, ends=False), tube([c(a + 45, .55), c(a - 45, 1.95)], .045, "woodL", n=3, segs=1, ends=False)]
    M += [spin([(.86, h - .02), (1.02, h), (1.02, h + .14), (.90, h + .16)], "wood", n=14, crease=50), spin([(r*.92, h + .14), (r*1.02, h + .70), (r*1.03, h + 1.15), (r*.95, h + 1.75)], "teal", "planks", 14, crease=180)] + [spin([(q, y - .05), (q + .05, y), (q, y + .05)], "gold", "shine", 14, crease=180) for q, y in ((r*.985, h + .42), (r*.99, h + 1.42))]
    M += [spin([(.80, h + 1.76), (1.24, h + 1.62), (1.24, h + 1.70)], "white", n=14, crease=50)] + [spin([(1.25, h + 1.70), (.92, h + 1.94), (.62, h + 2.36), (.30, h + 2.86), (.0, h + 3.12)], "navy", "tiles", 14, crease=180)] + place(puffy(.34, .13, .54, "gold", "glow", rows=((1, 0), (.72, .8))), 0, h + 3.42, 0)
    M += place(star_on(.30, "yellow", "glow", .06), 0, h + .92, r*1.03 + .01) + [rod((0, h + 3.05, 0), (0, h + 3.2, 0), .05, "gold", 6)]
    M += [tube([(.0, h + .20, .85), (.0, h + .22, 1.10), (.0, h + .02, 1.34), (0, h - .42, 1.38)], [.11, .11, .11, .15], "metal", "shine", 7, 5), rod((.42, 0, .98), (.42, h + .3, 1.02), .03, "white", 4), rod((.76, 0, .86), (.76, h + .3, .90), .03, "white", 4)] + [tube([(.42, y, .98), (.76, y, .87)], .024, "white", n=3, segs=1, ends=False) for y in np.arange(.35, h + .2, .42)]
    return M
def clock2(r=.34):
    """The station clock with two faces, hanging below its arm."""
    M = [place(spin([(r, -.10), (r + .05, -.08), (r + .05, .08), (r, .10)], "navy", "shine", 16, crease=60), tilt=90)]
    for s in (0, 180): M += place([flat(circle(r*.98, n=16), .095, "cream", "glow", .95)] + place([strip(0, r*.72, .035, r*.16, .10, "navy") for _ in (0,)], 0) + [q for i in range(1, 12) for q in place([strip(0, r*.74, .025 if i % 3 else .035, r*.14, .10, "navy")], lean=30*i)] + place([strip(0, -.03, .045, r*.52, .106, "navy")], lean=60) + [strip(0, -.03, .035, r*.74, .112, "navy")], turn=s)
    return M
def station():
    M = [*coarse(box(12.6, .30, 4.9, "stone", "stone", z=-.15, r=.05)), box(4.3, .15, .62, "stone", "stone", z=2.55, r=.04)]
    # hall
    r = roof_line(BELL, B, F + .30, "navy", thick=.17, edge=.13, out=.09, rim="gold", m=1, cuts=(F,)); M += r
    M += wall([face_net(BELL, -W, W, .30, F, "cream", d=.05, step=.7)] + [side_net(B, F, .3, 3.7, s*W, "cream", side=s) for s in (-1, 1)] + [face_net(BELL, -W, W, .30, B, "cream", d=.05, step=.8, side=-1)])
    for s in (-1, 1): M += [cbox(W - 1.12, .72, .05, "brick", "brick", x=s*(W + 1.12)/2, y=.30, z=F + .02), cbox(W - 1.12, .08, .09, "white", x=s*(W + 1.12)/2, y=1.02, z=F + .035), cbox(.05, .72, F - WF + .1, "brick", "brick", x=s*(W + .02), y=.30, z=(F + WF)/2 + .05), cbox(.09, .08, F - WF + .1, "white", x=s*(W + .03), y=1.02, z=(F + WF)/2 + .05)]
    M += on(0, F, night_window(), y=CY)
    M += wing(1, XR) + wing(-1, XL)
    # stars on the roofs
    for u, s, z, q in ((1.0, 1, 1.55, .26), (1.9, 1, .55, .17), (2.75, 1, 1.6, .20), (3.55, 1, .75, .15), (1.25, 1, -.75, .18), (.9, -1, .9, .20), (1.7, -1, 1.75, .17), (2.5, -1, .65, .26), (3.4, -1, 1.5, .18), (2.4, -1, -.7, .24)): M += sticker(BELL, u, s, z, q, a=u*77)
    for L, k in (((3.75, .75, .20), (4.55, 1.55, .15), (5.35, .85, .24), (5.75, 1.95, .16), (4.2, 2.35, .19)), 1), (((-3.55, 1.0, .20), (-4.05, 1.9, .16)), 1), (((3.9, 1.3, .22), (5.2, .8, .20)), -1):
        for x, u, q in L: a, y, n = on_line(WL, u, k); t = math.degrees(math.acos(n[1])); yy = y - .20*sin(pi*np.clip((abs(x) - 2.55)/(abs(XR if x > 0 else XL) + .3 - 2.55), 0, 1))*np.clip((y - 2.7)/2.1, 0, 1); M += place(place(star_(q), lean=x*50), x, yy + .03, WZ + a*1.0, turn=0 if k > 0 else 180, tilt=-(90 - t))
    # entrance: two wings of a door, striped awning, lanterns
    M += place(gate(), 0, .30, F) + place(awning(2.7, "navy", 2.62, .86, .30, 5), 0, 0, F) + [cbox(1.7, .03, .55, "coral", y=.15, z=2.60), cbox(1.5, .035, .36, "peach", y=.15, z=2.60)]
    for s in (-1, 1): M += place(wall_lamp("navy", s=1.15), s*2.12, 2.25, F)
    # windows of the wings
    M += place(win(2.3, 1.38, "low", (3, 1)), 4.52, 1.12, WF) + place(flowerbox(2.3, ("white", "yellow", "pink"), step=.29, green="leaf1"), 4.52, .80, WF + .05) + place(win(1.0, 1.38, "low", (1, 1)), -3.55, 1.12, WF)
    M += place(win(1.15, 1.4, "low", (1, 1)), XR, 1.12, WZ - .02, turn=90) + place(flowerbox(1.15, ("pink", "white", "yellow"), green="leaf1"), XR + .05, .80, WZ - .02, turn=90) + place(win(.62, .62, "round", sill=None), XR, 3.42, WZ, turn=90)
    # the tank
    M += place(tank(), TX, 0, TZ)
    # platform side: door, windows, roof on columns, bench, lamps
    M += place(small_door(1.05, 2.05), 0, .30, B, turn=180) + place(back_window(), 0, 5.62, B, turn=180) + place(train_picture(), 0, 3.42, B - .02, turn=180) + [cbox(2*W + .16, .30, .12, "white", y=2.96, z=B - .03), cbox(2*W + .24, .07, .18, "white", y=3.22, z=B - .04, bottom=True)]
    for q in (-1, 1): M += place(win(.62, .92, "arch", (1, 1)), q*2.02, 3.86, B, turn=180) + place(flowerbox(.72, ("yellow", "white", "pink"), green="leaf1", step=.24), q*2.02, 3.55, B - .03, turn=180)
    for x, w, k in ((-3.55, 1.0, 1), (-1.75, .9, 1), (1.75, .9, 1), (4.3, 1.9, 2)): M += place(win(w, 1.3, "low", (k, 1)), x, 1.12, B - .0 if abs(x) < 2.6 else WB, turn=180)
    R = curve([(2.98, 0, -1.35), (3.06, 0, -1.9), (2.94, 0, -2.5), (2.66, 0, -3.02)], 4); G = np.array([[(x, q[0], q[2]) for q in R] for x in np.linspace(-6.1, 6.25, 6)]); M += [sheet(G, "navy", "tiles", uv=np.array([[(x, q[2]) for q in R] for x in np.linspace(-6.1, 6.25, 6)]).reshape(-1, 2), out=(0, 1, -.2)), sheet(G - (0, .07, 0), "white", out=(0, -1, 0))]
    n = 16; vx = np.linspace(-6.1, 6.25, n*2 + 1); V = np.array([[(x, 2.68, -3.03) for x in vx], [(x, 2.52 - .08*(i % 2), -3.05) for i, x in enumerate(vx)]]); M += [sheet(V, "white", out=(0, 0, -1)), tube([(-6.12, 2.68, -3.03), (6.27, 2.68, -3.03)], .045, "gold", n=5, segs=1)]
    for x in (-5.7, -3.0, 0, 3.0, 5.8)[::1]:
        if x == 0: continue
        M += [spin([(.12, 0), (.11, .12), (.06, .20), (.055, 2.12), (.10, 2.3)], "white", n=6, x=x, y=.30, z=-2.42, crease=55)] + [tube([(x + s*.02, 2.2, -2.42), (x + s*.46, 2.80, -2.42)], .04, "gold", n=3, segs=1, ends=False) for s in (-1, 1)]
    M += place(bench(1.5, "coral"), 2.0, .30, -1.95, turn=180) + place(suitcase(.56, .40, .22, "teal", "gold"), .92, .30, -2.20, turn=196) + place(suitcase(.42, .30, .20, "yellow", "wood"), .90, .70, -2.20, turn=172)
    M += place(round_clock(.29), 0, 2.36, -3.10, turn=180)
    for x in (-1.75, 1.5, 4.4): M += place([tube([(0, .28, 0), (0, .80, 0)], .018, "gold", n=3, segs=1, ends=False), spin([(.19, 0), (.05, .14), (.0, .30)], "navy", n=8, crease=180), spin([(0, -.17), (.10, -.10), (.11, .02)], "lamp", "lamp", 8, crease=180)], x, 2.12, -2.45)
    # in front: clock on a post, cart with luggage, bench, signal, flowers
    M += place([spin([(.17, 0), (.17, .10), (.08, .20), (.055, 2.35), (.09, 2.42)], "navy", n=8, crease=55)] + place(clock2(.36), 0, 2.80, 0) + [ball(.07, "gold", "shine", y=3.25, n=7, k=4)], 2.78, 0, 3.72, turn=12)
    M += place(cart(), 4.7, 0, 2.55, turn=-8) + place(signal(), -3.0, 0, 3.0, turn=8) + place(bench(1.5, "coral"), -4.2, 0, 2.45, turn=6)
    M += place(penguin(), 1.52, .15, 2.62, turn=12, s=1.12) + place(vase("coral", "flowers", 1.1, "leaf1", ("white", "pink"), 9), -1.55, .15, 2.62)
    return shining(M), (0, CY, F)
if __name__ == "__main__":
    M, S = station(); print("raw", count(dense(join(M))), {"tank": count(tank()), "window": count(night_window()), "cart": count(cart())}); top = size(M); m = outside(M); tr = shining(ring_train()); print("train", count(tr))
    write(os.path.join(OUT, "station.glb"), {"station": shade(m), "station__train": shaded(tr, ground=False)}, {"station": {"lamps": [[S[0] - .1, S[1] + .1, S[2] + 1.6, .95], [2.12, 2.2, F + .4, .5], [-2.12, 2.2, F + .4, .5], [TX, 5.85, TZ, .6], [2.78, 2.80, 3.72, .45], [0, 2.3, -2.6, .9]], "top": float(top[1])}, "station__train": {"at": list(S), "spin": [0, 0, -.21]}})
