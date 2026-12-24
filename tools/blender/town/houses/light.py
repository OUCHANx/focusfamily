# 大灯台の展望室: a plump lighthouse. Its light is a giant golden star that turns on top of the coral cap, over a lantern room of warm glass; the coral stripe climbs round the tower like a ribbon,
# brass windows climb with it, and a tiny house with a teal door leans against its foot. A gull rests on the rail.
from bkit import *
_place = place
def place(M, *a, **k): return flatten(_place(M, *a, **k))      # always a list

CX, CZ, Y0, Y1 = -.20, -.34, .20, 6.95       # middle of the tower, its foot and the place where the gallery begins
_P = np.array(curve([(2.04, 0, 0), (1.78, 1.25, 0), (1.58, 3.1, 0), (1.47, 5.2, 0), (1.42, 7.2, 0)], 24)); radius = lambda y: float(np.interp(y, _P[:, 1], _P[:, 0]))
CLIMB = 2.70                                  # metres that the ribbon climbs in one turn
def on_tower(a, y, M, out=0.0):
    """Things on the round wall: a = degrees from the front toward the right, y = height of their origin."""
    e = .05; s = math.degrees(math.atan2(radius(y - e) - radius(y + e), 2*e)); r = radius(y) + out; return place(flatten(M), CX + r*sin(rad(a)), y, CZ + r*cos(rad(a)), turn=a, tilt=-s)
def ribbon(y, u=.5):
    """The angle where the ribbon stands at the height y; u .5: middle of the coral part, 1.5: middle of the white one. It climbs to the right."""
    return ((y - Y0)*2/CLIMB - u)*180.0
def bands(n=28):
    M = []
    for u0, col in ((0, "coral"), (1, "white")):
        i0, i1 = math.floor(-(u0 + 1)*n/2), math.ceil(((Y1 - Y0)*2/CLIMB - u0)*n/2); G, N, U = [], [], []
        for i in range(i0, i1 + 1):
            a = 2*pi*i/n
            for u in (u0, u0 + .5, u0 + 1): y = min(max(Y0 + (u + 2*i/n)*CLIMB/2, Y0), Y1); r = radius(y); s = (radius(y - .05) - radius(y + .05))/.1; G.append((CX + r*sin(a), y, CZ + r*cos(a))); N.append((sin(a), s, cos(a))); U.append((a*1.6, y))
        t = [q for i in range(i1 - i0) for j in (0, 1) for k in [3*i + j] for q in ((k, k + 3, k + 4), (k, k + 4, k + 1))]; M.append(make(G, N, t, col, "plaster", uv=U, step=99))
    return M
def ring_buoy(r=.27):
    """A life ring, coral and white, its middle at the origin, looking toward +z."""
    M = []; n = 16
    for q in range(8):
        a0, a1 = 2*pi*q/8, 2*pi*(q + 1)/8; M.append(tube([(r*cos(a), r*sin(a), .05) for a in np.linspace(a0, a1, 3)], r*.30, "coral" if q % 2 else "white", n=6, segs=2, ends=False))
    return M
def gull():
    """A gull that sits, looking to +x, its feet at the origin: about 190 triangles."""
    M = [place(ball(1, "white", n=9, k=5), 0, .20, 0, lean=12, s=(.23, .135, .13)), place(ball(1, "white", n=8, k=5), .19, .37, 0, s=(.105, .10, .095)), tube([(.10, .24, 0), (.18, .33, 0)], [.10, .08], "white", n=7, segs=1, ends=False), place(spin([(.035, 0), (.0, .13)], "gold", n=5), .28, .355, 0, lean=-96), tube([(-.16, .17, 0), (-.36, .12, 0)], [.08, .035], "metal", n=5, segs=1, flat=.5)]
    for s in (-1, 1): M += [place(ball(1, "stoneD", n=8, k=4), -.05, .215, s*.095, turn=s*6, lean=12, s=(.20, .10, .045)), place(ball(.016, "ink", n=5, k=3), .25, .39, s*.075), rod((.02, 0, s*.05), (.01, .10, s*.05), .014, "gold", 4)]
    return M
def light():
    M = bands()
    # stone foot, rocks and green round it
    M += [spin([(2.14, 0), (2.14, .16), (2.08, .23), (1.8, .23)], "stone", "stone", 28, CX, 0, CZ, crease=50)]
    for x, z, r, k in ((-2.06, 1.02, .42, 1), (-1.72, 1.42, .28, 2), (1.94, -1.50, .46, 3), (1.62, -1.94, .30, 4), (-2.02, -1.80, .36, 5), (2.26, -1.02, .24, 7)): M.append(place(rock(r, "stone" if k % 2 else "stoneD", k), x, r*.22, z, turn=k*50))
    M += place(shrub(.42, "leaf2", ("white", "pink", "yellow"), 4, 6), -2.08, 0, .52) + place(shrub(.36, "mint", ("white", "gold"), 6, 5), 2.18, 0, -.55) + place(shrub(.34, "leaf2", ("pink", "white"), 8, 5), -1.80, 0, -1.40) + place(shrub(.30, "mint", ("yellow", "white"), 9, 5), 1.98, 0, -1.95)
    # gallery on a round shoulder, with brackets
    Y = Y1; Q = [spin([(1.43, Y - .30), (1.50, Y - .26), (1.50, Y - .16), (1.44, Y - .12)], "gold", "shine", 28, crease=50)]
    Q += [spin([(1.43, Y - .02), (1.54, Y + .04), (1.54, Y + .15), (1.60, Y + .21), (1.76, Y + .42), (2.02, Y + .56), (2.12, Y + .58), (2.12, Y + .80)], "white", n=28, crease=50), disc(2.12, Y + .80, "warmstone", n=28, r0=1.0)]
    G = Y + .80; n = 16; Q += [cbox(.07, .54, .07, "white", x=2.00*sin(a), y=G, z=2.00*cos(a)) for a in np.linspace(0, 2*pi, n, endpoint=False)] + [tube([(2.0*sin(a), G + .57, 2.0*cos(a)) for a in np.linspace(0, 2*pi, n, endpoint=False)], .06, "coral", n=6, segs=32, close=True)]
    # lantern room: eight panes of warm glass between white posts, a coral wall below
    r8, H0, H1 = 1.20, G + .42, G + 1.72; c8 = r8/cos(pi/8); Q += [spin([(c8 + .04, G), (c8 + .04, H0 - .10), (c8 + .12, H0 - .06), (c8 + .12, H0 + .02), (c8 - .1, H0 + .02)], "coral", "planks", 8, a0=22.5, a1=382.5, crease=30)]
    for i in range(8): a = i*45; w = 2*r8*math.tan(pi/8); Q += place([pane(rect(w - .06, H1 - H0, 0, H0), 0), strip(0, (H0 + H1)/2 - .03, w, .06, .012, "white")], r8*sin(rad(a)), 0, r8*cos(rad(a)), turn=a); b = a + 22.5; Q.append(rod((c8*sin(rad(b)), H0, c8*cos(rad(b))), (c8*sin(rad(b)), H1 + .05, c8*cos(rad(b))), .07, "white", 6))
    T = H1; cap = [(1.98, T - .02), (1.76, T + .12), (1.48, T + .40), (1.20, T + .78), (.86, T + 1.12), (.52, T + 1.36), (.30, T + 1.48)]
    Q += [spin(cap, "coral", "tiles", 28, crease=180), spin([(1.15, T - .02), (1.88, T - .16), (2.0, T - .16), (2.0, T - .0)], "white", n=28, crease=50)]
    # crown that carries the star
    Q += [spin([(.36, T + 1.38), (.46, T + 1.46), (.46, T + 1.56), (.30, T + 1.64), (.17, T + 1.74), (.17, T + 1.92), (.26, T + 1.98), (.26, T + 2.06), (.13, T + 2.12), (.09, T + 2.30), (0, T + 2.34)], "gold", "shine", 12, crease=50)]
    a = rad(-38); Q += place(gull(), 2.0*sin(a), G + .63, 2.0*cos(a), turn=-60)
    # small star lights below the gallery
    for a in np.arange(22.5, 360, 45): Q += place(star_on(.17, "gold", "glow", .05), 1.69*sin(rad(a)), Y + .335, 1.69*cos(rad(a)), turn=a, tilt=38)
    M += place(Q, CX, 0, CZ)
    # little house at the foot
    c, f, w = .55, 2.02, 2.5; L = swing_line(w/2 + .30, 3.72, 2.12, 7)
    M += place(roof_line(L, .2, f + .28, "coral", thick=.13, edge=.10, ridge="coral", rr=.055, m=2), c) + place([*wall([face_net(L, -w/2, w/2, .16, f, "cream"), side_net(-.2, f, .16, 2.2, w/2, "cream"), side_net(-.2, f, .16, 2.2, -w/2, "cream", side=-1)]), cbox(w + .07, .46, f + .035, "brick", "brick", y=.16, z=f/2 + .018), cbox(.115, .08, .06, "white", x=-w/2 + .06, y=.62, z=f + .01), cbox(w - 1.44, .08, .06, "white", x=.72, y=.62, z=f + .01), cbox(.06, .08, f, "white", x=w/2 + .01, y=.62, z=f/2), cbox(.06, .08, f, "white", x=-w/2 - .01, y=.62, z=f/2)], c)
    M += place(door(1.0, 1.92, "teal", step=None), c - .44, .18, f) + place(win(.54, .66, "arch"), c + .66, 1.10, f) + place(flowerbox(.70, ("pink", "white", "yellow")), c + .66, .80, f + .04) + [box(1.6, .13, .42, "stone", "stone", x=c - .44, z=f + .22, r=.04)]
    M += place(ring_buoy(.25), c, 2.86, f + .02) + place(wall_lamp("navy"), c + .20, 2.02, f) + [place([cbox(.86, .025, .34, "coralD"), cbox(.70, .03, .22, "peach")], c - .44, .13, f + .25)]
    M += place(win(.56, .66, "arch"), c + w/2, 1.10, 1.10, turn=90) + place(wall_lamp("navy"), c + w/2, 1.98, .52 + 1.1, turn=90)
    # beside the door: crates, a pot, a net float
    M += place([cbox(.52, .44, .46, "woodL", "boards"), cbox(.58, .06, .52, "wood", y=.42)], -1.34, 0, 1.72, turn=14) + place(vase("coral", "flowers", 1.0, "mint", ("white", "yellow"), 5), -1.34, .47, 1.72) + place(ball(.17, "teal", "shine", n=9, k=5), -1.76, .15, 2.10) + place(ball(.13, "gold", "shine", n=8, k=5), -1.46, .12, 2.26)
    M += place(vase("terra", "tree", 1.0, "mint", seed=3), 2.12, 0, 1.92)
    # brass windows that climb with the ribbon; at the back a small balcony with a door
    for y in [y for y in np.arange(2.15, 6.5, .90) if y > 3.9 or not -75 < (ribbon(y, 1.5) + 180) % 360 - 180 < 95]: M += on_tower(ribbon(y, 1.5), y + .02, win(.60, .60, "round", col="gold", back=.12, sill=None))
    a = 180; y = 2.95; r = radius(y); B = [place([spin([(.06, -.62), (.28, -.40), (.62, -.14), (.70, -.12), (.70, .02)], "white", n=16, crease=45), disc(.70, .02, "warmstone", n=16)], 0, 0, -.05)]
    for q in np.linspace(-84, 84, 8): B.append(cbox(.06, .52, .06, "white", x=.63*sin(rad(q)), y=.0, z=.63*cos(rad(q)) - .05))
    B += [tube([(.63*sin(q), .54, .63*cos(q) - .05) for q in np.linspace(-pi/2, pi/2, 9)], .05, "coral", n=5, segs=12)] + place(door(.72, 1.42, "teal", step=None), 0, .02, .07)
    M += on_tower(a, y - .4, place(B, 0, 0, 0), .0)
    return M, (CX, T + 2.86, CZ)
if __name__ == "__main__":
    M, S = light(); print("raw", count(dense(join(M)))); top = size(M); m = outside(M); st = [puffy(1.32, .46, .55, "gold", "glow", cuts=2)]; size(place(st, *S))
    write(os.path.join(OUT, "light.glb"), {"light": shade(m), "light__star": shaded(st, ground=False)}, {"light": {"lamps": [[*S, 1.7], [.75, 2.0, 2.30, .5], [2.05, 1.95, 1.62, .45], [CX, 8.9, CZ, .9]], "top": float(S[1] + 1.3)}, "light__star": {"at": list(S), "spin": [0, .5, 0]}})
