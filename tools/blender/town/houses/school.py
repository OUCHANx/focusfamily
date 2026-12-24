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
    n = 24; M = [place(spin([(R*1.0, -D + .10), (R*1.055, -D*.3), (R*1.055, D*.3), (R*1.0, D - .10)], col, "shine", n, crease=90), tilt=90)]
    for s in (0, 180):
        F_ = [place(spin([(R*1.0, D - .16), (R*1.05, D - .10), (R*1.05, D + .02), (R*.97, D + .07), (R*.85, D - .02)], "white", "shine", n, crease=60), tilt=90), flat(circle(R*.87, n=n), D - .01, "lamp", "glow", .95)]
        for i in range(12): b = i % 3 == 0; F_.append(place([strip(0, R*(.60 if b else .66), .10 if b else .055, R*(.18 if b else .10), D, "navy")], lean=-30*i))
        F_ += [place(thin([(-.065, -.14), (.065, -.14), (.055, R*.40), (0, R*.50), (-.055, R*.40)], D, D + .035, "navy"), lean=-120), place(thin([(-.05, -.16), (.05, -.16), (.04, R*.64), (0, R*.74), (-.04, R*.64)], D + .035, D + .06, "navy"))]
        M += place(F_, turn=s)
    for s in (-1, 1): M += place([rod((0, R*.98, 0), (0, R*1.20, 0), .08, "gold", 6), spin([(.70, .0), (.73, .06), (.66, .28), (.44, .50), (.15, .60), (0, .61)], "gold", "shine", 15, 0, R*1.13, crease=90), ball(.12, "gold", "shine", 0, R*1.13 + .64, 0, 7, 4), spin([(.0, .0), (.70, 0)], "wood", n=15, y=R*1.13)], lean=-36*s)
    M += [rod((0, R*.98, 0), (0, R*1.32, 0), .055, "gold", 6), place(puffy(.30, .12, .54, "yellow", "glow", rows=((1, 0), (.72, .8))), 0, R*1.50, 0)]
    for s in (-1, 1): M += place([spin([(.16, -R*1.25), (.22, -R*1.22), (.17, -R*1.04), (.13, -R*.95)], "gold", "shine", 8, crease=90)], lean=31*s)
    return M
def hand():
    """The second hand of one face, a small star at its tip; it looks toward +z and rests at forty seconds."""
    return place([thin([(-.024, -.36), (.024, -.36), (.018, R*.54), (-.018, R*.54)], 0, .03, "coralD"), place(star_on(.14, "coralD", "plain", .04), 0, R*.60, .01), place(spin([(.09, 0), (.07, .07), (0, .08)], "coralD", n=8), tilt=90)], lean=-240)

def tree():
    """The cherry tree at the left end, its foot at the origin."""
    b = [((0, 3.55, 0), (1.08, .95, 1.10)), ((-.62, 2.90, .55), (.72, .62, .70)), ((.60, 3.0, .60), (.70, .60, .68)), ((.05, 2.75, -.70), (.92, .66, .80)), ((-.30, 4.35, -.20), (.74, .60, .72)), ((.56, 4.05, -.35), (.70, .58, .72)), ((.02, 2.85, 1.05), (.62, .50, .55)), ((-.10, 3.35, -1.15), (.78, .66, .66))]
    m = fluffy(b, "blossom", 7, 1, ((0, 3.1, 0), (1.5, 1.6, 1.7)), bump=.04); return [spin([(.34, 0), (.23, .25), (.17, 1.0), (.15, 2.4)], "bark", n=8, crease=180), rod((.02, 1.2, 0), (.62, 2.4, .45), .08, "bark"), rod((-.02, 1.1, 0), (-.55, 2.3, .35), .08, "bark"), m, dabs(m, 26, .17, "white")]

def house():
    M = [box(X1 - X0 + .5, .34, DP + .5, "stone", "stone", x=(X0 + X1)/2, z=MID, r=.05)]
    r = roof_line(LINE, X0 - .32, X1 + .32, "mint", thick=.15, edge=.14, ridge="leafD", m=10, rr=.085); M += warp(place(r, 0, 0, MID, turn=90), sag)
    M += place([face_net(LINE, -DP/2, DP/2, .3, X1, "cream", d=.14)], 0, 0, MID, turn=90) + place([face_net(LINE, -DP/2, DP/2, .3, -X0, "cream", d=.14)], 0, 0, MID, turn=-90)
    for z, k in ((F, 1), (B, -1)):
        G = np.array([[(x, y, z) for x in np.linspace(X0, X1, 13)] for y in (.3, 1.15, 2.0, 2.65, 2.98)]); m = sheet(G, "cream", "plaster", uv=G[:, :, :2].reshape(-1, 2), out=(0, 0, k)); M += wall([m]) + [cbox(X1 - X0 + .04, .62, .03, "woodL", "planks", x=(X0 + X1)/2, y=.32, z=z + .012*k), cbox(X1 - X0 + .06, .07, .06, "white", x=(X0 + X1)/2, y=.94, z=z + .02*k)]
    # rows of windows
    for x in (-5.72, -4.22, -2.72, 2.72, 4.02, 5.32): M += place(win(1.06, 1.32, "low", (1, 1)), x, 1.24, F)
    for x in (-5.6, -4.2, -2.8, -1.4, 1.4, 2.8, 4.2, 5.4): M += place(win(1.02, 1.32, "low", (1, 1)), x, 1.24, B, turn=180)
    for x in (-5.0, -3.0, 3.9): z = F - .52; M += place(dormer(1.02, 1.16, 1.5, "mint"), x, roof_y(z, x) - .04, z)
    return M
def tower():
    z = .72; T = 6.35; M = []
    w = loft([(1.72, 1.72, .3), (1.58, 1.58, 1.4), (1.48, 1.48, 3.4), (1.44, 1.44, 5.2), (1.46, 1.46, T - .45)], "cream", r=.22) + loft([(1.46, 1.46, T - .45), (1.60, 1.60, T - .36), (1.60, 1.60, T - .22), (1.84, 1.84, T - .04), (1.84, 1.84, T + .10)], "white", r=.24, crease=30)
    w += loft([(2.02, 2.02, T + .06), (1.72, 1.72, T + .20), (1.42, 1.42, T + .46), (1.20, 1.20, T + .80)], "mint", "tiles", r=.30, down=True, crease=90) + loft([(1.80, 1.80, T + .02), (2.02, 2.02, T + .0), (2.04, 2.04, T + .08)], "white", r=.30) + loft([(1.22, 1.22, T + .74), (1.28, 1.28, T + .80), (1.28, 1.28, T + .92)], "white", r=.30) + [lid(1.28, 1.28, T + .92, "white", r=.30)]
    M += place(w, 0, 0, z); return M, (0, T + .92 + R*1.235, z)
def porch():
    zf = .72 + 1.60; M = []; L = swing_line(2.0, 4.15, 2.72, 7)
    M += roof_line(L, zf - .25, zf + 1.30, "mint", thick=.13, edge=.12, ridge="leafD", rr=.075) + [face_net(L, -1.5, 1.5, 2.55, zf + 1.05, "cream", d=.12, edge=.2)] + [thin(under_line(L, 2.46, -1.62, 1.62, .15), zf + .98, zf + 1.05, "cream") if False else cbox(3.3, .16, .16, "white", y=2.44, z=zf + 1.02, bottom=True)]
    for s in (-1, 1): M += [spin([(.17, 0), (.17, .10), (.10, .16), (.085, 1.6), (.12, 1.72), (.12, 1.80)], "white", n=9, x=s*1.42, y=.66, z=zf + 1.02, crease=60)]
    M += [box(3.5, .20, 1.75, "stone", "stone", y=.46, z=zf + .60, r=.04), box(3.9, .20, 1.95, "stone", "stone", y=.26, z=zf + .82, r=.04), box(4.3, .27, 2.15, "stone", "stone", y=0, z=zf + 1.05, r=.04)]
    M += place(open_book(1.15, "white") + [place(star_on(.17), 0, .30, .02)], 0, 3.05, zf + 1.05)
    M += place(door(1.9, 2.15, "teal", "low", two=True, window_="rect", step=None), 0, .66, zf - .08)
    return M
def roof_place():
    """The flat end at the right: a room below, the clubs of the school above."""
    a, b, z0, z1 = X1, 8.80, B + .25, F - .15; cx, cz, w, d = (a + b)/2, (z0 + z1)/2, b - a, z1 - z0; M = [box(w + .25, .34, d + .5, "stone", "stone", x=cx + .12, z=cz, r=.05)]
    M += place(loft([(w/2, d/2, .3), (w/2, d/2, 3.0)], "cream", r=.12, k=1, sub=2) + [cbox(w + .04, .62, d + .04, "woodL", "planks", y=.32), cbox(w + .06, .07, d + .06, "white", y=.94)], cx, 0, cz) + [box(w + .30, .22, d + .30, "white", x=cx, y=2.95, z=cz, r=.05, under=True, top="warmstone")]
    y = 3.17
    for (x0, zz0), (x1, zz1) in (((a + .1, z1), (b, z1)), ((b, z1), (b, z0)), ((b, z0), (a + .1, z0))):
        n = max(2, round(math.hypot(x1 - x0, zz1 - zz0)/.42)); M += [cbox(.07, .62, .07, "white", x=x0 + (x1 - x0)*i/n, y=y, z=zz0 + (zz1 - zz0)*i/n) for i in range(n)] + [tube([(x0, y + .66, zz0), (x1, y + .66, zz1)], .055, "white", n=5, segs=1)]
    M += place(door(.86, 1.72, "teal", step=None), a, y, MID - .1, turn=90)
    M += place(win(1.7, 1.45, "low", (2, 1), lit="books"), cx, 1.15, z1) + place(win(2.3, 1.45, "low", (3, 1), lit="books"), b, 1.15, cz, turn=90)
    return M
def school():
    t, C = tower(); M = house() + t + porch() + roof_place() + place(tree(), -7.75, 0, .4) + place(clock(), *C)
    M += flags((1.7, 6.2, 2.2), (8.7, 4.6, F - .2), 11, .55, star_="white") + flags((-1.7, 6.2, 2.2), (X0 - .1, 5.4, F - .9), 8, .55, star_="white") + [rod((8.72, 3.1, F - .2), (8.72, 4.75, F - .2), .04, "white", 6), ball(.09, "gold", x=8.72, y=4.8, z=F - .2, n=7, k=4)]
    M += place(bicycle(), 5.3, 0, 3.0, turn=-6)
    return M, C
if __name__ == "__main__":
    M, C = school(); print("raw", count(dense(join(M))), {k: count(v) for k, v in {"clock": clock(), "tree": tree(), "house": house(), "tower": tower()[0], "porch": porch(), "roof": roof_place()}.items()}); top = size(M); m = outside(M); h = hand()
    write(os.path.join(OUT, "school.glb"), {"school": shade(m), "school__hand": shaded(h, ground=False), "school__hand2": shaded(place(h, turn=180), ground=False)}, {"school": {"lamps": [[C[0], C[1], C[2] + 2.0, 1.3]], "top": float(top[1])}, "school__hand": {"at": [C[0], C[1], C[2] + D + .065], "spin": [0, 0, -.1047]}, "school__hand2": {"at": [C[0], C[1], C[2] - D - .065], "spin": [0, 0, .1047]}})
