# 放課後の教室: a long low schoolhouse with a swinging mint roof and rows of white windows. Over the entrance stands a tower, and on the tower a giant alarm clock with two golden bells:
# it is four o'clock, lessons are over; only the coral second hand runs. At the right end the roof is flat: the place on the roof where the clubs meet; at the left end stands a cherry tree.
from bkit import *
_place = place
def place(M, *a, **k): return flatten(_place(M, *a, **k))      # always a list

R, D = 1.42, .66                               # the clock: radius, half its depth
F, B = 2.0, -2.9; MID, DP = (F + B)/2, F - B    # front and back wall of the long house
EAVE, TOP, OVER = 2.95, 5.65, .48
X0, X1 = -6.6, 6.0                             # ends of the long house
LINE = swing_line(DP/2 + OVER, TOP, EAVE - .12, 8)
hang = lambda x: np.where(x < 0, 1 - np.clip((x - (X0 - .3))/(-X0 + .3)*2 - 1, -1, 1)**2, 1 - np.clip(x/(X1 + .3)*2 - 1, -1, 1)**2)
def sag(p):
    """The ridge hangs through between the tower and the ends, the eaves lift a little at the ends."""
    w = np.clip((p[:, 1] - EAVE)/(TOP - EAVE), 0, 1.1); q = p.copy(); e = np.clip((np.abs(p[:, 0] - (X0 + X1)/2)/((X1 - X0)/2 + .3)), 0, 1)**5; q[:, 1] = p[:, 1] - .26*hang(p[:, 0])*w + .16*e*(1 - np.clip(w, 0, 1)); return q
def roof_y(z, x=0.0): y = float(np.interp(z - MID, [a for a, _ in LINE], [b for _, b in LINE])); return float(sag(np.array([[x, y, z]]))[0, 1])

def clock(col="coral"):
    """The alarm clock, its middle at the origin, faces to the front and to the back."""
    n = 20; M = [place(spin([(R*1.0, -D + .10), (R*1.055, -D*.3), (R*1.055, D*.3), (R*1.0, D - .10)], col, "shine", n, crease=90), tilt=90)]
    for s in (0, 180):
        F_ = [place(spin([(R*1.0, D - .16), (R*1.055, D - .02), (R*.97, D + .07), (R*.86, D - .02)], "white", "shine", n, crease=60), tilt=90), flat(circle(R*.87, n=n), D - .01, "cream", "glow", .95)]
        for i in range(12): b = i % 3 == 0; F_.append(place([strip(0, R*(.60 if b else .66), .10 if b else .055, R*(.18 if b else .10), D, "navy")], lean=-30*i))
        F_ += [place(thin([(-.065, -.14), (.065, -.14), (.055, R*.40), (0, R*.50), (-.055, R*.40)], D, D + .035, "navy"), lean=-120), place(thin([(-.05, -.16), (.05, -.16), (.04, R*.64), (0, R*.74), (-.04, R*.64)], D + .035, D + .06, "navy"))]
        M += place(F_, turn=s)
    for s in (-1, 1): M += place([rod((0, R*.98, 0), (0, R*1.20, 0), .08, "gold", 6), spin([(.70, .0), (.72, .08), (.62, .34), (.36, .55), (0, .61)], "gold", "shine", 11, 0, R*1.13, crease=90), ball(.12, "gold", "shine", 0, R*1.13 + .64, 0, 6, 3), spin([(.0, .0), (.70, 0)], "wood", n=11, y=R*1.13)], lean=-36*s)
    M += [rod((0, R*.98, 0), (0, R*1.32, 0), .055, "gold", 6), place(puffy(.30, .12, .54, "yellow", "glow", rows=((1, 0), (.72, .8))), 0, R*1.50, 0)]
    for s in (-1, 1): M += place([spin([(.16, -R*1.25), (.22, -R*1.22), (.17, -R*1.04), (.13, -R*.95)], "gold", "shine", 8, crease=90)], lean=31*s)
    return M
def hand():
    """The second hand of one face, a small star at its tip; it looks toward +z and rests at forty seconds."""
    return place([thin([(-.024, -.36), (.024, -.36), (.018, R*.54), (-.018, R*.54)], 0, .03, "coralD"), place(place(star_on(.14, "coralD", "plain", .04, soft_=.0) if False else thin(star(.15, .5), .0, .03, "coralD")), 0, R*.60, .01), place(spin([(.09, 0), (.0, .08)], "coralD", n=7), tilt=90)], lean=-240)

def tree():
    """The cherry tree at the left end, its foot at the origin: a big soft cloud of blossoms that leans over the roof a little."""
    b = [((.05, 3.75, -.10), (1.22, 1.05, 1.25)), ((-.72, 3.05, .62), (.74, .62, .80)), ((.66, 3.10, .78), (.78, .62, .74)), ((-.45, 2.95, -.90), (.92, .68, .86)), ((-.30, 4.62, -.25), (.86, .68, .82)), ((.62, 4.30, .35), (.72, .60, .74)), ((-.05, 2.90, 1.35), (.70, .54, .60)), ((.50, 3.40, -1.20), (.80, .66, .72)), ((-.78, 3.85, .15), (.60, .60, .75))]
    m = fluffy(b, "blossom", 7, 1, ((0, 3.4, 0), (1.6, 1.9, 1.9)), bump=.04); return [spin([(.40, 0), (.25, .28), (.18, 1.0), (.15, 2.5)], "bark", n=8, crease=180), rod((.02, 1.2, 0), (.62, 2.6, .55), .085, "bark", 5), rod((-.02, 1.1, 0), (-.50, 2.5, .40), .08, "bark", 5), m, dabs(m, 8, .18, "white")]

def keep(M):
    for q in flatten(M): q["step"][:] = KEEP
    return flatten(M)
def house():
    M = coarse(cbox(X1 - X0 + .5, .34, DP + .5, "stone", "stone", x=(X0 + X1)/2, z=MID))
    r = roof_line(LINE, X0 - .32, X1 + .32, "mint", thick=.15, edge=.14, ridge="leafD", m=5, rr=.085, cuts=(X0, X1)); M += warp(place(r, 0, 0, MID, turn=90), sag)
    M += place([face_net(LINE, -DP/2, DP/2, .3, X1, "cream", d=.06)], 0, 0, MID, turn=90) + place([face_net(LINE, -DP/2, DP/2, .3, -X0, "cream", d=.06)], 0, 0, MID, turn=-90)
    for z, k in ((F, 1), (B, -1)):
        G = np.array([[(x, y, z) for x in np.linspace(X0, X1, 13)] for y in (.3, 1.15, 2.0, 2.65, 2.98)]); m = sheet(G, "cream", "plaster", uv=G[:, :, :2].reshape(-1, 2), out=(0, 0, k)); M += wall([m]) + [cbox(X1 - X0 + .04, .62, .03, "woodL", "planks", x=(X0 + X1)/2, y=.32, z=z + .012*k), cbox(X1 - X0 + .06, .07, .06, "white", x=(X0 + X1)/2, y=.94, z=z + .02*k)]
    # rows of windows
    for x in (-5.72, -4.22, -2.72, 2.72, 4.02, 5.32): M += place(win(1.06, 1.32, "low", (1, 1)), x, 1.24, F)
    for x in (-5.05, -2.45, 2.05, 4.65): M += place(win(2.1, 1.36, "low", (3, 1)), x, 1.22, B, turn=180)
    M += [cbox(.04, .62, DP + .03, "woodL", "planks", x=X0 - .01, y=.32, z=MID), cbox(.07, .07, DP + .08, "white", x=X0 - .02, y=.94, z=MID)]
    M += place(win(1.5, 1.36, "low", (2, 1)), X0, 1.22, MID, turn=-90)
    for x in (-5.0, -3.0, 3.9): z = F - .52; M += place(dormer(1.02, 1.16, 1.5, "mint"), x, roof_y(z, x) - .04, z)
    for x in (-3.75, 3.35): z = B + .52; M += place(dormer(1.3, 1.24, 1.5, "mint", bars=(2, 1)), x, roof_y(z, x) - .04, z, turn=180)
    return M
def tower():
    z = .72; T = 5.95; M = []
    w = loft([(1.72, 1.72, .3), (1.58, 1.58, 1.4), (1.48, 1.48, 3.4), (1.44, 1.44, 5.2), (1.46, 1.46, T - .45)], "cream", r=.22, k=1) + loft([(1.46, 1.46, T - .45), (1.60, 1.60, T - .36), (1.60, 1.60, T - .22), (1.84, 1.84, T - .04), (1.84, 1.84, T + .10)], "white", r=.24, k=1, crease=30)
    w += loft([(2.02, 2.02, T + .06), (1.72, 1.72, T + .20), (1.42, 1.42, T + .46), (1.20, 1.20, T + .80)], "mint", "tiles", r=.30, k=1, down=True, crease=90) + loft([(1.80, 1.80, T + .02), (2.02, 2.02, T + .0), (2.04, 2.04, T + .08)], "white", r=.30, k=1) + loft([(1.22, 1.22, T + .74), (1.28, 1.28, T + .80), (1.28, 1.28, T + .92)], "white", r=.30, k=1) + [lid(1.28, 1.28, T + .92, "white", r=.30, k=1)]
    M += place(w, 0, 0, z); return M, (0, T + .92 + R*1.235, z)
def glass_door(w=1.96, h=2.05):
    """The entrance: two wings of glass, behind them the shoe lockers; a low bow of glass above."""
    P = low_arch(w, h + .42, .34, n=9); M = [*hoop(grown(P, .13), P, -.30, .12, "white"), pane(rect(w, h), .0, "books"), pane([(x, y) for x, y in low_arch(w, h + .42, .34, n=9) if y > h - .02] + [(-w/2, h), (w/2, h)], .0)]
    for s in (-1, 1): M += [bright(hoop(rect(w/2 - .02, h, s*w/4), rect(w/2 - .28, h - .66, s*w/4, .52), .02, .08, "teal")), rod((s*.13, .75, .13), (s*.13, 1.35, .13), .026, "gold", 5), strip(s*w/4, h*.62, w/2 - .28, .045, .05, "teal")]
    return M + [cbox(w, .09, .10, "white", y=h, z=.05, bottom=True)]
def porch():
    zf = .72 + 1.60; M = []; L = swing_line(2.05, 4.35, 2.90, 7)
    M += roof_line(L, zf - .30, zf + 1.30, "mint", thick=.13, edge=.12, ridge="leafD", rr=.075, cuts=(zf + 1.05,)) + [face_net(L, -1.55, 1.55, 2.72, zf + 1.05, "cream", d=.08, edge=.2), cbox(3.4, .17, .17, "white", y=2.62, z=zf + 1.02, bottom=True)]
    for s in (-1, 1): M += [spin([(.18, 0), (.17, .10), (.10, .17), (.085, 1.72), (.15, 1.90), (.15, 1.97)], "white", n=7, x=s*1.45, y=.66, z=zf + 1.02, crease=60)]
    M += coarse([box(3.5, .20, 1.75, "stone", "stone", y=.46, z=zf + .60, r=.04), box(3.7, .20, 1.95, "stone", "stone", y=.26, z=zf + .82, r=.04), box(3.9, .27, 2.15, "stone", "stone", y=0, z=zf + 1.05, r=.04)])
    M += place(sign(1.34, .60, "navy", 0, r=.16) + place(open_book(.98, "white"), 0, .24, .07) + place(thin(star(.15, .5), 0, .05, "gold", "glow"), 0, .47, .08), 0, 2.98, zf + 1.05)
    M += place(glass_door(), 0, .66, zf + .13) + place([cbox(1.6, .03, .62, "coral"), cbox(1.4, .035, .42, "peach")], 0, .66, zf + .86)
    for s in (-1, 1):                               # low walls beside the steps: a cat on the left one, flowers on the right one
        M += [cbox(.52, .74, 1.55, "cream", "plaster", x=s*2.28, z=zf + 1.02), box(.64, .11, 1.68, "white", x=s*2.28, y=.74, z=zf + 1.02, r=.03)]
        M += place([rod((0, .0, 0), (0, .14, 0), .03, "gold", 5), spin([(.05, 0), (.12, .10), (.11, .24)], "lamp", "lamp", 6, y=.10), spin([(.16, 0), (.05, .12), (0, .15)], "navy", n=6, y=.33)], s*2.28, 2.30 if False else .85, zf + 1.66)
    M += place(cat("cream", patch="wood"), -2.28, .85, zf + .92, turn=64, s=1.15) + place(vase("coral", "flowers", .95, "mint", ("white", "yellow", "pink"), 5), 2.28, .85, zf + .72)
    return M
def roof_place():
    """The flat end at the right: a room below, the clubs of the school above."""
    a, b, z0, z1 = X1, 8.80, B + .25, F - .15; cx, cz, w, d = (a + b)/2, (z0 + z1)/2, b - a, z1 - z0; M = coarse(cbox(w + .25, .338, d + .49, "stone", "stone", x=cx + .12, z=cz))
    M += place(loft([(w/2, d/2, .3), (w/2, d/2, 3.0)], "cream", r=.12, k=1, sub=2) + [cbox(w + .04, .62, d + .04, "woodL", "planks", y=.32), cbox(w + .06, .07, d + .06, "white", y=.94)], cx, 0, cz) + keep(cbox(w + .30, .22, d + .30, "white", x=cx, y=2.95, z=cz, bottom=True)) + [cbox(w + .16, .012, d + .16, "warmstone", x=cx, y=3.165, z=cz)]
    y = 3.17
    for (x0, zz0), (x1, zz1) in (((a + .1, z1), (b, z1)), ((b, z1), (b, z0)), ((b, z0), (a + .1, z0))):
        n = max(2, round(math.hypot(x1 - x0, zz1 - zz0)/.74)); M += [cbox(.07, .62, .07, "white", x=x0 + (x1 - x0)*i/n, y=y, z=zz0 + (zz1 - zz0)*i/n) for i in range(n)] + [tube([(x0, y + .66, zz0), (x1, y + .66, zz1)], .055, "white", n=5, segs=1)]
    M += place(small_door(.86, 1.72), a, y, MID - .1, turn=90)
    M += place(win(1.7, 1.45, "low", (2, 1), lit="books"), cx, 1.15, z1) + place(win(2.3, 1.45, "low", (3, 1), lit="books"), b, 1.15, cz, turn=90) + place(flowerbox(1.6, ("pink", "white", "yellow"), step=.32), b + .04, .82, cz, turn=90)
    # the clubs: a basket for the ball, an easel, a planter
    M += place([rod((0, 0, 0), (0, 2.1, 0), .055, "navy", 6), thin(soft(rect(1.12, .80, 0, 1.55), .08, 1), .02, .10, "white", back=True), flat(rect(.44, .34, 0, 1.70), .105, "coral"), flat(rect(.32, .23, 0, 1.755), .11, "white"), tube([(.19*sin(a), 1.68, .32 + .19*cos(a)) for a in np.linspace(0, 2*pi, 9)], .025, "coral", n=3, segs=10, close=True), spin([(.12, 1.40), (.185, 1.67)], "white", "check", 8, z=.32)], cx + .55, y, z0 + .42) + place(ball(.15, "terra", n=8, k=4), cx + .75, y + .15, z0 + 1.55)
    M += place([place(board(rect(.72, .56, 0, .62), 0, .05, "white", r=.012, back=True), tilt=-10), place([flat(rect(.62, .46, 0, .67), .056, "sky"), flat([(-.31, .67), (.31, .67), (.31, .80), (.05, .92), (-.12, .84), (-.31, .90)], .060, "mint"), flat(circle(.075, .16, 1.0, 9), .062, "gold")], tilt=-10), rod((-.24, 0, .12), (-.06, 1.32, -.12), .024, "wood", 4), rod((.24, 0, .12), (.06, 1.32, -.12), .024, "wood", 4), rod((0, 0, -.42), (0, 1.25, -.12), .024, "wood", 4)], cx - .35, y, z1 - .75, turn=20)
    M += place(shrub(.30, "leaf2", ("pink", "white", "yellow"), 3, 3, long=1.4), cx + .1, y + .16, z1 - .28) + [cbox(1.25, .24, .34, "wood", "boards", x=cx + .1, y=y, z=z1 - .28)]
    return M
def washstand():
    """At the back: the long basin with two taps where the clubs wash their hands and drink."""
    M = [cbox(2.3, .62, .50, "sky", "check", y=.0, z=.28), cbox(2.42, .10, .62, "white", y=.62, z=.28, bottom=True), cbox(2.1, .02, .36, "water", y=.715, z=.30), cbox(2.42, .62, .10, "white", y=.62, z=.03)]
    for x in (-.5, .5): M += place([tube([(0, 1.02, .08), (0, 1.03, .24), (0, .92, .26)], .028, "gold", n=5, segs=3), rod((0, 1.03, .16), (0, 1.12, .16), .02, "gold", 4), place(cbox(.12, .03, .04, "coral" if x < 0 else "blue", bottom=True), 0, 1.11, .16)], x)
    return M
def back():
    M = place(small_door(1.06, 2.0), -.2, .30, B - .035, turn=180) + place(awning(1.9, "coral", 2.76, .72, .36, 3), -.2, 0, B, turn=180) + place(washstand(), 4.45, 0, B - .20, turn=180)
    M += place(shrub(.44, "mint", ("white", "pink"), 21, 5), -2.3, 0, B - .55) + place(shrub(.38, "leaf2", ("pink", "white"), 23, 5), 8.45, 0, B + .1)
    return M
def school():
    t, C = tower(); M = house() + t + porch() + roof_place() + place(tree(), -7.72, 0, .35) + place(clock(), *C) + back()
    for s in (0, 90): e = 1.45; M += place(win(.66, .66, "round", (1, 1), "gold", sill=None), e*sin(rad(s)), 5.02, .72 + e*cos(rad(s)), turn=s)
    M += place(shrub(.46, "mint", ("white", "yellow", "pink"), 12, 6, long=1.25), 3.95, 0, F + .62) + place(shrub(.46, "mint", ("pink", "white", "yellow"), 14, 6, long=1.25), -5.4, 0, F + .62)
    M += flags((1.75, 5.85, 2.3), (8.7, 4.6, F - .2), 10, .55, star_="white") + flags((-1.75, 5.85, 2.3), (X0 - .1, 5.4, F - .9), 7, .55, star_="white") + [rod((8.72, 3.1, F - .2), (8.72, 4.75, F - .2), .04, "white", 6), ball(.09, "gold", x=8.72, y=4.8, z=F - .2, n=6, k=3)]
    M += place(bicycle(), 6.7, 0, 3.0, turn=-7)
    return M, C
if __name__ == "__main__":
    M, C = school(); print("raw", count(dense(join(M))), {k: count(v) for k, v in {"clock": clock(), "tree": tree(), "house": house(), "tower": tower()[0], "porch": porch(), "roof": roof_place()}.items()}); top = size(M); m = outside(M); h = hand()
    write(os.path.join(OUT, "school.glb"), {"school": shade(m), "school__hand": shaded(h, ground=False), "school__hand2": shaded(place(h, turn=180), ground=False)}, {"school": {"lamps": [[C[0], C[1], C[2] + 1.6, 1.0], [C[0], C[1], C[2] - 1.6, .9], [2.28, 1.10, 3.98, .45], [-2.28, 1.10, 3.98, .45]], "top": float(top[1])}, "school__hand": {"at": [C[0], C[1], C[2] + D + .065], "spin": [0, 0, -.1047]}, "school__hand2": {"at": [C[0], C[1], C[2] - D - .065], "spin": [0, 0, .1047]}})
