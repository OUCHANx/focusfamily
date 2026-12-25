# My Home and the country around it: the house of the student, the things one can put into the garden (one node for every key of CATALOG in js/app/shop.js), the white fence of the
# plot, trees, and small houses for the town below the roof terrace. Same shapes and same material as the town (common/town.py, js/world.js). Writes out/home.glb.
# A thing stands on whole cells of one metre, its middle at the origin, and looks toward +z; it stays inside its cells, only leaves and roofs may hang over a little.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cafe import *
import plaza as P_

def sb(w, h, d, col, x=0, y=0, z=0, r=.05, pr=.12, pat="plain", k=2, under=False, top=None): return place(block(round_plan(w, d, min(pr, w*.45, d*.45), k), 0, h, col, pat, min(r, h*.45), top=top, under=under), x, y, z)   # a soft box
def post(h, r, col, x=0, z=0, y=0, n=6, pat="plain"): return [spin([(r, 0), (r, h), (0, h)], col, pat, n, x, y, z, crease=60)]
def feet(w, d, h, r=.035, col="woodD"): return [m for x in (-1, 1) for z in (-1, 1) for m in post(h, r, col, x*w/2, z*d/2, n=6)]
def pillow(col, s=.34, x=0, y=0, z=0, turn=0, tilt=-18): return place(sb(s, s, .13, col, r=.05, pr=.06), x, y, z, turn=turn, tilt=tilt)
def dot(r, col, x, y, z, turn=0, n=8): return place([plate(circle(r, n=n), 0, col)], x, y, z, turn=turn)
def book_row(x0, x1, y, z, seed=1, d=.16, h=.22):
    R = np.random.RandomState(seed); M = []; x = x0; c = ("coral", "teal", "gold", "white", "peri", "mint", "rose")
    while x < x1 - .03: w = R.uniform(.035, .06); q = h*R.uniform(.75, 1.0); M += cube(w*.92, q, d, c[R.randint(len(c))], x=x + w/2, y=y, z=z, f="flrt"); x += w
    return M

# ---------------------------------------------------------------- the house of the student: 4 x 2.6, the door on the left
def home():
    w, d, y, h = 3.9, 2.5, 2.32, 2.15; top, roof = storybook(w, d, y, h, "coral", over=.46, front=.40, nu=7, nv=4, prow=.22, sag=.18); zf = d/2
    M = roof + [bright(body(round_plan(w, d, .14, 1), .22, lambda x, z: top(x, z) - .10, "cream"), .72)] + cube(w + .04, .50, d + .04, "wood", "planks", y=.24, f="fklr") + cube(w + .08, .08, d + .08, "white", y=.72, f="fklrtb") + [box(w + .34, .26, d + .34, "stone", "stone", r=.06)]
    M += on(0, zf, win(.86, .86, "round", (0, 0), t=.12, deep=.11, n=18) + [plate(star(.25, .5), .07, "white"), band(star(.25, .5), .0, .07, "white")] + [m for i in range(5) for m in place(bar(.045, .20, 0, .23, .06), lean=72*i)], y=3.12)
    M += on(0, zf, gate(.92, 1.72, "teal", "star"), x=-1.22, y=.24) + on(0, zf, walllamp(s=1.1), x=-.44, y=1.78)
    M += on(0, zf, win(1.30, .86, "low", (2, 1)) + cloth(1.72, "teal", y=1.12, out=.62, drop=.34, n=7, valance=.12) + flowerbox(1.46, ("rose", "white", "gold"), y=-.30, z=.18), x=.86, y=1.16)
    for k, x, c in ((1, 0, ("white", "rose")), (3, -.1, ("gold", "white"))): M += on(k, w/2, win(.84, 1.02, "arch") + flowerbox(.96, c, y=-.32, z=.17), x=x, y=1.14)
    M += on(2, zf, win(.74, .92, "arch"), x=-.95, y=1.18) + on(2, zf, win(.74, .92, "arch"), x=.95, y=1.18) + on(2, zf, win(.62, .62, "round", (1, 1), n=14), y=3.12) + on(2, zf + .02, logs(4, 3, .10, .34), x=0, y=.0)
    cx, cz = 1.12, -.55; M += cube(.52, 1.55, .52, "brick", "brick", x=cx, y=2.75, z=cz, f="fklr") + [box(.68, .12, .68, "white", x=cx, y=4.28, z=cz, r=.03, under=True)] + [spin([(.13, 0), (.10, .24)], "terra", n=8, x=cx, y=4.40, z=cz)]
    M += [spin([(.13, 0), (.10, .24)], "terra", n=8, x=cx, y=4.40, z=cz)] + place(star_on(.24), 0, float(top(0, 1.5)) + .36, 1.60) + [rod((0, float(top(0, 1.5)), 1.60), (0, float(top(0, 1.5)) + .2, 1.60), .025, "gold", 5)]
    # at its foot: bushes and flowers, a pot beside the door, a rose that climbs up the right corner
    M += place(hump(.34, "leaf1", ("white", "rose"), 2, 4), .55, 0, zf + .34) + place(hump(.30, "leaf2", ("gold", "white"), 5, 4), 1.28, 0, zf + .36) + place(tub("terra", "tree", .82, green="leaf3"), -1.98, .0, zf + .42)
    M += place(hump(.36, "leaf3", ("pinkL", "white"), 7, 4, long=1.8), w/2 + .36, 0, .1, turn=90) + place(hump(.36, "leaf1", ("rose", "gold"), 9, 4, long=1.8), -w/2 - .36, 0, -.3, turn=90)
    return M, [[-1.22 + .78, 2.02, 1.5, .42], [.86, 1.6, 1.3, .55], [0, 3.12, 1.35, .42]], [cx, 4.75, cz]

def pickets(w=2.0, n=6, h=.62, col="white"):
    """A piece of fence along x, from -w/2 to w/2: round heads, two rails."""
    M = []; s = w/n; Q = [(-.055, 0), (.055, 0), (.055, h - .06), (.03, h - .015), (0, h), (-.03, h - .015), (-.055, h - .06)]
    for i in range(n): M += place([plate(Q, .02, col), band(Q, -.02, .02, col, 1)] + place([plate(Q, .02, col)], turn=180), (i + .5)*s - w/2, .04, 0)
    return M + [m for y in (.20, .44) for m in cube(w, .06, .035, col, y=y, z=-.035, f="fktb")]
def gatepost():
    """One side of the garden gate: a white post with a small lamp."""
    return [box(.24, .95, .24, "white", r=.03), box(.32, .07, .32, "white", y=.95, r=.02, under=True), spin([(.075, 1.02), (.10, 1.12), (.085, 1.24)], "lamp", "lamp", 8, crease=180), spin([(.13, 1.23), (.07, 1.32), (0, 1.40)], "teal", "shine", 8, crease=180)]
def letterbox():
    M = [box(.10, .72, .10, "white", r=.02), sb(.34, .05, .26, "white", y=.70)] + [place(slab(arch(.27, .27, n=7), -.19, .19, "coral", back=True), 0, .745, 0, turn=90)]
    return place(M + on(1, .185, [plate(rect(.16, .025, 0, .15), .012, "white"), plate(heart(.045, 0, .085, 12), .012, "white")], y=.745) + cube(.02, .16, .02, "gold", x=0, y=.92, z=.15, f="fklrt") + cube(.09, .06, .022, "gold", x=.04, y=1.02, z=.15, f="fkltrb"), turn=-90)

# ---------------------------------------------------------------- small houses one can put into the garden
def small(w, d, y, h, roof, wall, over=.34, front=.28): top, r = storybook(w, d, y, h, roof, over=over, front=front, nu=6, nv=4, prow=.16, sag=.12, band=.22, thick=.12); return top, r + [bright(body(round_plan(w, d, .12, 1), .14, lambda x, z: top(x, z) - .15, wall), .72), box(w + .22, .18, d + .22, "stone", "stone", r=.04)]
def house():
    w, d = 2.3, 2.1; top, M = small(w, d, 1.72, 1.55, "sky", "white"); zf = d/2; M += cube(w + .04, .42, d + .04, "wood", "planks", y=.16, f="fklr") + cube(w + .07, .06, d + .07, "white", y=.57, f="fklrtb")
    M += on(0, zf, gate(.72, 1.36, "coral", "round"), x=-.52, y=.16) + on(0, zf, win(.68, .72, "low", (1, 1)) + flowerbox(.80, ("rose", "white", "gold"), y=-.27, z=.15), x=.55, y=.92) + on(0, zf, win(.52, .52, "round", (1, 1), n=14, t=.08), y=2.24) + on(0, zf, walllamp(s=.85), x=.02, y=1.42)
    for k in (1, 3): M += on(k, w/2, win(.62, .78, "arch") + flowerbox(.72, ("gold", "white"), y=-.27, z=.14), y=.90)
    M += on(2, zf, win(.62, .78, "arch"), y=.90) + cube(.34, .95, .34, "brick", "brick", x=.62, y=2.05, z=-.40, f="fklr") + [box(.46, .09, .46, "white", x=.62, y=2.98, z=-.40, r=.02, under=True)]
    return M + place(hump(.26, "leaf1", ("white", "pinkL"), 3, 4), .55, 0, zf + .24) + place(tub("terra", "flowers", .7), -1.12, 0, zf + .26)
def cafe_small():
    w, d, y = 3.3, 1.9, 2.0; M = [bright(body(round_plan(w, d, .12, 1), .14, lambda x, z: y, "peach"), .72), box(w + .22, .18, d + .22, "stone", "stone", r=.04)] + cube(w + .04, .50, d + .04, "teal", "planks", y=.16, f="fklr") + cube(w + .07, .07, d + .07, "white", y=.65, f="fklrtb")
    M += flatten(hip(w, d, y, 1.15, "teal", over=.34, ridge=1.5)); zf = d/2; M = place(M, 0, 0, -.32); q = lambda *a: place(flatten(list(a)), 0, 0, -.32)
    M += q(*on(0, zf, win(1.60, .92, "low", (2, 1)) + cloth(1.98, "coral", y=1.14, out=.70, drop=.38, n=8), x=-.55, y=.86), *on(0, zf, gate(.72, 1.42, "coral", "round"), x=1.06, y=.16), *on(0, zf, walllamp(s=.85), x=.52, y=1.52), *on(1, w/2, win(.72, .84, "arch") + flowerbox(.80, ("rose", "white"), y=-.27, z=.14), y=.90), *on(3, w/2, win(.72, .84, "arch") + flowerbox(.80, ("rose", "white"), y=-.27, z=.14), y=.90), *on(2, zf, win(.72, .84, "arch"), x=-.7, y=.90), *on(2, zf, win(.72, .84, "arch"), x=.7, y=.90))
    M += place(cup(.42), 0, 2.98, -.32, turn=-30) + [box(.8, .12, .5, "white", y=2.90, z=-.32, r=.03)]
    for x, c in ((-1.15, "coral"), (.0, "teal")): M += place(table(h=.52, r=.30), x, 0, 1.05) + place(small_cup(c, .8), x, .55, 1.05) + place(chair(c, .32), x - .42, 0, 1.12, turn=70, s=.85)
    return M + place(tub("terra", "tree", .75), 1.62, 0, .86)
def books_small():
    w, d = 3.3, 2.0; top, M = small(w, d, 2.0, 1.45, "peri", "cream", over=.30); zf = d/2; M += cube(w + .04, .46, d + .04, "wood", "planks", y=.16, f="fklr") + cube(w + .07, .07, d + .07, "white", y=.61, f="fklrtb")
    M += on(0, zf, win(1.30, 1.02, "low", (2, 1), lit="books") + cloth(1.62, "gold", y=1.22, out=.52, drop=.30, n=7), x=-.72, y=.80) + on(0, zf, gate(.74, 1.42, "navy", "star"), x=.86, y=.16) + on(0, zf, walllamp(s=.85), x=.30, y=1.50)
    M += on(0, zf, bright(slab(soft(rect(1.30, .30), .09, 2), 0, .08, "navy")) + [m for q in (-1, 1) for m in slab([(q*x, v + .15) for x, v in ((.015, -.065), (.08, -.09), (.23, -.065), (.23, .09), (.08, .065), (.015, .085))], .08, .10, "white")], x=0, y=2.12) + on(0, zf, win(.50, .50, "round", (1, 1), n=14, t=.08), y=2.78)
    for k in (1, 3): M += on(k, w/2, win(.70, .86, "arch", lit="books") + flowerbox(.8, ("white", "gold"), y=-.27, z=.14), y=.90)
    M += on(2, zf, win(.70, .86, "arch"), x=-.7, y=.90) + on(2, zf, win(.70, .86, "arch"), x=.7, y=.90); M = place(M, 0, 0, -.25)
    # a cart with books in front of the window
    return M + place(sb(.86, .36, .34, "coral", y=.16, r=.03, pr=.05) + book_row(-.38, .38, .52, 0, 4) + [m for x in (-.28, .28) for m in place([spin([(.13, -.03), (.13, .03), (0, .03)], "navy", n=9, crease=60)], x, .13, .19, tilt=90)], -.80, 0, 1.12) + place(tub("terra", "flowers", .7), 1.52, 0, .98)
def clock_small():
    M = [box(1.62, .20, 1.62, "stone", "stone", r=.05)] + facets([(.66, .2), (.62, .72)], "brick", "brick") + facets([(.70, .72), (.70, .82), (.60, .82)], "white") + [bright(m, .72) for m in facets([(.58, .82), (.54, 3.05)], "cream", "plaster")] + facets([(.60, 3.05), (.72, 3.16), (.72, 3.26), (.62, 3.26)], "white") + facets([(.62, 3.26), (.62, 4.02)], "cream") + flatten(hip(1.24, 1.24, 4.02, 1.25, "blue", over=.24))
    for k in range(4):
        M += on(k, .62, rim(circle(.29, n=18), .07, .07, "gold") + [plate(circle(.29, n=18), .03, "paper", "glow")] + bar(.035, .20, 0, -.01, .05, "navy") + place(bar(.035, .15, 0, 0, .05, "navy"), lean=-115) + [plate(circle(.03, n=8), .055, "coral")], y=3.64)
        M += on(k, .555, win(.36, .62, "arch", (0, 1), t=.07), y=1.95)
    M += on(0, .66, gate(.62, 1.16, "teal", "round"), y=.18) + place(star_on(.17), 0, 5.44, 0) + [m for x in (-.6, .6) for m in place(hump(.20, "leaf1", ("rose", "white"), 3, 3), x, .0, .82)]; return M
def gazebo():
    M = [block(ring_plan(1.42, 6, 0), 0, .10, "stone", "stone", .03), block(ring_plan(1.28, 6, 0), .10, .20, "woodL", "boards", .03)]; H = [(sin(pi/3*i)*1.12, cos(pi/3*i)*1.12) for i in range(6)]
    for i, (x, z) in enumerate(H):
        M += post(1.72, .055, "white", x, z, .2, 7) + [ball(.08, "white", y=1.92, x=x, z=z, n=7, k=4)]; a, b = np.array(H[i]), np.array(H[(i + 1) % 6]); m = (a + b)/2; t = math.degrees(math.atan2(m[0], m[1])); L = np.linalg.norm(b - a)
        M += place(cube(L, .10, .07, "white", f="fktb"), m[0], 1.80, m[1], turn=t)
        if i not in (0, 5): M += place(cube(L, .05, .06, "white", y=.42, f="fktb") + cube(L, .05, .06, "white", y=.16, f="fktb") + [q for k in range(5) for q in bar(.035, .26, L*(k - 2)/6, .18, .03)] + place(hump(.17, "leaf1", ("pinkL", "white", "rose"), i, 3, long=2.2), 0, -.18, .20), m[0], .2, m[1], turn=t)
    M += [cone(1.62, 1.92, 1.05, "coral", n=18, k=6, lift=.0)]; M += place(star_on(.18), 0, 3.12, 0) + [rod((0, 2.9, 0), (0, 3.04, 0), .025, "gold", 5)] + place(table(h=.50, r=.36), 0, .2, 0) + place(small_cup("teal", .8), .12, .73, .1) + [spin([(.0, -.34), (.10, -.28), (.13, -.14), (.09, 0)], "lamp", "lamp", 9, 0, 1.92, 0, crease=180)]
    for q, c in ((-1, "rose"), (1, "teal")): M += [spin([(.17, .2), (.19, .40), (.17, .46), (0, .47)], c, n=10, x=q*.62, z=.05, crease=70)]
    return M
def treehouse():
    M = [tube([(.0, 0, -.1), (.08, .8, -.12), (-.04, 1.7, -.1), (.05, 3.0, -.2)], [.62, .34, .30, .20], "bark", n=9, segs=6, ends=False)] + [tube([(0, 1.15, -.1), (q*.55, 1.55, .15), (q*.95, 1.72, .3)], [.13, .10, .08], "bark", n=5, segs=3, ends=False) for q in (-1, 1)]
    M += sb(2.4, .12, 2.2, "woodL", 0, 1.70, .1, r=.03, pr=.2, pat="boards", under=True); top, r = storybook(1.35, 1.10, 1.02, .82, "coral", over=.22, front=.18, nu=5, nv=2, prow=.1, sag=.06, band=.14, thick=.08); H = r + [bright(body(rect2(1.35, 1.10), 0, lambda x, z: top(x, z) - .05, "cream"), .74)] + on(0, .55, gate(.42, .80, "teal", "round", step=None), x=-.30, y=.0) + on(0, .55, win(.36, .38, "round", (1, 1), n=12, t=.06), x=.32, y=.58) + on(1, .675, win(.40, .46, "arch", t=.06) + flowerbox(.46, ("rose", "white"), y=-.22, z=.11, s=.07), y=.38) + on(3, .675, win(.40, .46, "arch", t=.06), y=.38)
    M += place(H, -.28, 1.82, -.25); rail = lambda a, b, n: [rod((a[0], 2.12, a[1]), (b[0], 2.12, b[1]), .032, "white", 5)] + [m for i in range(n + 1) for m in post(.34, .028, "white", a[0] + (b[0] - a[0])*i/n, a[1] + (b[1] - a[1])*i/n, 1.80, 5)]
    M += rail((-1.1, 1.1), (.42, 1.1), 5) + rail((1.1, -.85), (1.1, 1.1), 5) + rail((-1.1, .4), (-1.1, 1.1), 2)
    M += [rod((x, 0, 1.62), (x, 1.95, 1.16), .035, "woodL", 5) for x in (.58, 1.0)] + [rod((.58, y, 1.62 - y*.236), (1.0, y, 1.62 - y*.236), .028, "wood", 5) for y in (.28, .62, .96, 1.30, 1.64)]
    m = P_.leaves([((.15, 3.72, -.45), (1.10, .74, .92), 2), ((-1.0, 3.42, -.62), (.70, .54, .62), 1), ((1.05, 3.30, -.42), (.66, .52, .60), 1), ((.60, 4.16, -.30), (.62, .48, .58), 1), ((-.50, 4.10, -.55), (.62, .50, .56), 1), ((.2, 3.5, -1.1), (.7, .5, .5), 1)], "leaf1", 5, ((0, 3.5, -.4), (1.6, 1.0, 1.3)))
    return M + [m, dabs(m, 16, .14, "leaf2", 3, 2.0)] + string_of_lights((-1.1, 2.55, 1.05), (1.1, 2.55, 1.05), 6, .16, .05) + [m for x in (-1.1, 1.1) for m in post(.55, .025, "white", x, 1.08, 2.06, 5)] + place(hump(.26, "leaf1", ("rose", "white"), 3, 4), -.9, 0, .7)
def rect2(w, d): return [(-w/2, d/2), (w/2, d/2), (w/2, -d/2), (-w/2, -d/2)]
def beacon():
    R = np.random.RandomState(4); M = []
    for i in range(8): a = 2*pi*i/8; q = 1.02 + .08*R.rand(); M.append(place(spin([(.30, 0), (.34, .12), (.22, .28 + .1*(i % 2)), (0, .33 + .1*(i % 2))], "stoneD" if i % 2 else "stone", n=6, crease=40), sin(a)*q, -.02, cos(a)*q, turn=37*i, s=1 if i else .7))
    M += [disc(1.05, .20, "leaf1", "plain", n=12)]; rr = lambda y: .82 - (y - .15)*.092
    for a, b, c in ((.15, 1.0, "white"), (1.0, 1.65, "coral"), (1.65, 2.35, "white"), (2.35, 2.95, "coral"), (2.95, 3.62, "white")): M += [spin([(rr(a), a), (rr(b), b)], c, "plaster", 16)]
    M += [spin([(.52, 3.60), (.82, 3.74), (.84, 3.84), (.40, 3.84)], "navy", n=16)] + [m for i in range(9) for m in post(.28, .018, "white", sin(2*pi*i/9)*.77, cos(2*pi*i/9)*.77, 3.84, 4)] + [tube([(sin(t)*.77, 4.12, cos(t)*.77) for t in np.linspace(0, 2*pi, 16, endpoint=False)], .024, "white", n=4, segs=16, close=True)]
    M += [spin([(.36, 3.84), (.36, 4.46)], "lamp", "lamp", 12, crease=180), cone(.60, 4.46, .62, "coral", n=14, k=4)] + [m for i in range(6) for m in post(.62, .022, "navy", sin(pi/3*i)*.38, cos(pi/3*i)*.38, 3.84, 4)] + place(star_on(.14), 0, 5.18, 0)
    M += on(0, rr(.8) + .02, gate(.46, .82, "teal", "round"), y=.18) + on(0, rr(2.0) + .02, win(.26, .34, "arch", (0, 1), t=.055), y=1.85) + on(0, rr(3.2) + .02, win(.24, .24, "round", (0, 0), n=12, t=.05), y=3.28); return M + place(hump(.2, "leaf1", ("white", "gold"), 1, 3), .62, .18, .62)

# ---------------------------------------------------------------- garden
def stones(seed=3):
    """Round stepping stones, each one for itself, with grass and a daisy between them; several cells in a row make a way."""
    R = np.random.RandomState(seed); M = []
    for i, (x, z, a, b, t) in enumerate(((-.25, -.27, .19, .16, 20), (.20, -.30, .17, .14, -15), (.30, .06, .16, .14, 60), (-.10, .10, .21, .18, -30), (-.35, .34, .12, .10, 10), (.18, .36, .19, .14, 5))):
        P = [(a*(1 + .06*sin(3*q + i))*cos(q), b*(1 + .06*cos(2*q + i))*sin(q)) for q in np.linspace(0, 2*pi, 12, endpoint=False)]; M += [place(block([(u, -v) for u, v in P], 0, .055 + .012*(i % 3), ("warmstone", "sand", "stone")[i % 3], "plain", .025), x, 0, z, turn=t)]
    for x, z in ((-.02, -.12), (.42, -.12), (-.42, .06), (.06, .28), (-.18, .42), (.44, .36), (.0, -.44), (-.46, -.42)): M += [w for k in range(3) for w in place(P_.blade(k*2.1 + x*9, .01, R.uniform(.09, .15), .05, .022, ("leaf1", "leaf2", "leaf3")[k]), x, 0, z)]
    for x, z, c in ((.02, -.10, "white"), (-.42, .10, "pinkL"), (.44, .32, "yellow"), (-.16, .45, "white")): M += place(small_bloom(c), x, .10, z, tilt=-68, s=.050)
    return M
def hedge():
    """A clipped hedge that fills one cell from side to side, so that several make a wall: leaves in soft clumps, small blossoms on them, a low skirt of lighter leaves."""
    B = [((x, .30, z*.09), (.21, .27, .22)) for x, z in ((-.33, 1), (0, -1), (.33, 1))] + [((x, .52, 0), (.19, .15, .19)) for x in (-.34, -.11, .12, .34)]
    return bush_(B, "leaf1", 4, ("white", "pink", "rose", "white"), 13, ground=-.02, size=.062) + [fluffy([((x, .08, .21), (.13, .11, .08)) for x in (-.34, -.02, .30)], "leaf2", 6, 1, ground=-.02)]
def garden_fence():
    """Five white pickets with round heads between two rails, a post with a cap on either side, daisies at the foot."""
    M = pickets(.86, 5, .66) + pickets(.86, 5, .66)[:0]
    for q in (-1, 1): M += sb(.11, .70, .11, "white", q*.445, 0, -.02, r=.02, pr=.03) + [ball(.075, "white", x=q*.445, y=.76, z=-.02, n=9, k=5)]
    M += [fluffy([((-.24, .06, .12), (.15, .10, .09)), ((.0, .05, .13), (.11, .08, .08))], "leaf2", 3, 1, ground=-.01), fluffy([((.30, .06, .12), (.13, .10, .09))], "leaf1", 5, 1, ground=-.01)]
    for x, y, c in ((-.32, .13, "white"), (-.20, .17, "pink"), (-.07, .12, "yellow"), (.05, .13, "white"), (.24, .15, "rose"), (.36, .13, "white")): M += place(small_bloom(c), x, y, .20, tilt=-35, s=.058)
    return M
def posy(cols, seed=1):
    """A clump for a bank of flowers, seen from some way off: a low cushion of leaves, blossoms of three sizes on it. About 80 triangles."""
    R = np.random.RandomState(seed); M = [spin([(.34, 0), (.27, .15), (0, .21)], "leaf1", "leaf", 6, crease=180)]
    for i in range(5): a, q = i*2.4 + seed, (.03, .17, .22, .26, .29)[i]; M += place(small_bloom(cols[i % len(cols)], "white" if cols[i % len(cols)] in ("gold", "yellow") else "gold"), sin(a)*q, .25 - q*.38, cos(a)*q, turn=math.degrees(a), tilt=-72 + q*130, s=(.15, .12, .135, .10, .11)[i]*R.uniform(.92, 1.1))
    return M
def flowers():
    M = sb(.92, .20, .92, "woodL", r=.03, pr=.10, pat="boards") + [disc(.40, .205, "soil", n=8)]
    return M + bush_([((x*.23, .27, z*.23), (.20, .15, .20)) for x in (-1, 1) for z in (-1, 1)] + [((0, .33, 0), (.22, .17, .22))], "leaf1", 3, ("rose", "white", "gold", "pink", "lilac"), 16, ground=.18, size=.085)
def tree(): m = P_.leaves([((0, 1.62, 0), (.60, .54, .58), 2), ((-.50, 1.30, .10), (.42, .35, .40), 1), ((.50, 1.34, .06), (.42, .35, .40), 1), ((.06, 1.20, .48), (.40, .31, .34), 1), ((-.05, 1.24, -.46), (.42, .32, .36), 1), ((-.28, 1.92, .10), (.36, .32, .35), 1), ((.30, 1.95, -.06), (.36, .31, .35), 1), ((.02, 2.16, .02), (.34, .27, .32), 1)], "leaf1", 5, ((0, 1.5, 0), (.85, .8, .85))); return P_.roots(1.3, .11, .08, .03) + [m, dabs(m, 14, .10, "leaf1", 3, 2.0)]
def sakura(): m = P_.leaves([((.02, 1.70, 0), (.62, .44, .58), 2), ((-.58, 1.40, .08), (.46, .32, .44), 1), ((.60, 1.46, .02), (.46, .32, .44), 1), ((.14, 1.32, .52), (.46, .29, .38), 1), ((-.12, 1.38, -.52), (.46, .30, .38), 1), ((-.36, 1.88, -.06), (.40, .31, .38), 1), ((.38, 1.92, .10), (.40, .30, .37), 1)], "blossom", 7, ((0, 1.5, 0), (1.0, .7, .9))); return [tube([(.0, 0, 0), (.05, .3, 0), (-.03, .72, .01), (.03, 1.4, 0)], [.18, .11, .09, .06], "bark", n=7, segs=6, ends=False), tube([(-.01, .66, 0), (-.28, .95, .03), (-.55, 1.32, .08)], [.06, .05, .03], "bark", n=5, segs=3, ends=False), tube([(0, .75, 0), (.32, 1.0, .01), (.58, 1.38, .02)], [.06, .05, .03], "bark", n=5, segs=3, ends=False), m, dabs(m, 16, .10, "blossom", 3, 2.0)] + [m2 for i in range(9) for m2 in place(slab(circle(.045, n=5), 0, .006, "blossom"), .62*sin(i*2.4)*(.5 + .06*i), .01, .62*cos(i*2.4)*(.5 + .06*i), tilt=-90)]
def lamp(): return P_.street_lamp(2.05, "navy")
def bench(): return P_.bench("pink")
def pond():
    A = np.linspace(0, 2*pi, 26, endpoint=False); O = [((1.30 + .06*cos(3*a))*cos(a), (.84 + .05*sin(2*a + 1))*sin(a)) for a in A]; M = [place(plate([(x, -z) for x, z in O], 0, "water", "water"), 0, .05, 0, tilt=-90)]; R = np.random.RandomState(3)
    for i in range(17): a = 2*pi*i/17; s = R.uniform(.85, 1.2); M.append(place(spin([(.15, 0), (.17, .06), (.10, .14), (0, .16)], ("stone", "white", "stoneD")[i % 3], n=6, crease=60), 1.34*cos(a), -.01, .87*sin(a), turn=40*i, s=(s, s*.9, s)))
    for x, z, r in ((.45, .22, .17), (.68, -.05, .12), (-.55, -.25, .15)): M += [place(plate([(r*cos(t), r*sin(t)) for t in np.linspace(.35, 2*pi - .35, 12)] + [(0, 0)], 0, "leaf2"), x, .065, z, tilt=-90, )]
    M += place(small_bloom("pink"), .45, .10, .22, tilt=-60, s=.10) + place(small_bloom("white"), -.52, .10, -.25, tilt=-60, s=.08) + place(P_.duck(), -.15, .05, .15, turn=30, s=.85); return M + place(hump(.22, "leaf1", ("rose", "white"), 2, 4), -1.18, 0, -.62) + [rod((1.08 + .05*i, 0, -.60 - .04*i), (1.10 + .09*i, .55 + .08*i, -.62), .012, "leaf3", 4) for i in range(3)] + [spin([(.03, .48 + .08*i), (.03, .62 + .08*i)], "wood", n=5, x=1.10 + .09*i, z=-.62, crease=180) for i in range(3)]
def fountain(): return place(P_.fountain() + [spin([(.28, 3.05), (.10, 3.3)], "white", n=8)][:0], s=.42) + place(P_.fountain_star(), 0, 4.36*.42, 0, s=.42) + place([disc(2.8, .60, "water", "water", n=20), disc(1.50, 2.05, "water", "water", n=14)], s=.42)
def statue():
    """灯り精の像: the lamp sprite on its stand: a round light with a flame, a face and a ring"""
    M = sb(1.30, .22, 1.30, "stone", pr=.25, pat="stone") + sb(.96, .34, .96, "white", y=.22, pr=.22) + sb(1.08, .10, 1.08, "white", y=.56, pr=.25, under=True) + [spin([(.20, .66), (.28, .72), (.18, .80)], "gold", "shine", 10, crease=180)] + on(0, .48, [plate(star(.12, .52), .015, "gold", "glow")], y=.39)
    M += [spin([(.12, .80), (.33, .92), (.43, 1.14), (.38, 1.38), (.22, 1.58), (.09, 1.76), (0, 1.95)], "yellow", "glow", 16, crease=180)] + [tube([(sin(t)*.62, 1.20 + .16*cos(t), cos(t)*.62) for t in np.linspace(0, 2*pi, 20, endpoint=False)], .032, "gold", "shine", n=5, segs=20, close=True)]
    return M + [ball(1, "ink", n=7, k=3, s=(.030, .045, .018), x=q*.13, y=1.20, z=.405) for q in (-1, 1)] + [place(plate(circle(.045, n=8), 0, "rose"), q*.235, 1.11, .372, turn=q*32) for q in (-1, 1)] + [tube([(-.045, 1.135, .428), (0, 1.115, .434), (.045, 1.135, .428)], .009, "ink", n=4, segs=4)]
def vending():
    M = sb(.78, 1.62, .56, "red", r=.06, pr=.10) + cube(.60, .10, .02, "navyD", y=.24, z=.285, f="ftb") + place(slab(soft(rect(.60, .86), .05, 1), 0, .02, "white"), 0, .62, .28) + [place([pane(rect(.52, .78), 0, "glass")], 0, .66, .305)]
    for r in range(2):
        M += cube(.52, .02, .05, "white", y=.70 + .39*r, z=.32, f="ft")
        for i in range(5): c = ("coral", "gold", "mint", "peri", "pink")[(i + 2*r) % 5]; M += [spin([(.036, 0), (.036, .17), (.016, .22), (.016, .25), (0, .25)], c, "shine", 6, x=(i - 2)*.10, y=.72 + .39*r, z=.33)]
    return M + place(star_on(.13), 0, 1.76, 0) + [plate(circle(.03, n=8), .30, "gold")][:0] + cube(.10, .16, .02, "white", x=.26, y=.42, z=.285, f="flrt")

# ---------------------------------------------------------------- the living room, outside
def sofa(w=1.84, c="coral", c2="cream", two=2):
    M = feet(w - .30, .50, .12) + sb(w - .1, .20, .78, c, y=.10, r=.05) + [m for i in range(two) for m in sb((w - .42)/two - .02, .17, .62, "peach", ((i + .5)/two - .5)*(w - .42), .28, .07, r=.07, pr=.10)] + place(sb(w - .22, .56, .22, c, r=.09, pr=.10), 0, .26, -.28, tilt=-8) + [m for q in (-1, 1) for m in sb(.22, .44, .80, c, q*(w/2 - .12), .12, 0, r=.09, pr=.10)]
    return M + (pillow("yellow", .34, -.52, .47, -.05, 12) + pillow("teal", .30, .50, .46, -.04, -16) if two > 1 else pillow(c2, .30, 0, .46, -.06, 8))
def armchair(): return sofa(.92, "teal", "yellow", 1)
def bed():
    M = feet(.72, 1.66, .16) + sb(.90, .16, 1.84, "woodL", y=.14, r=.04, pr=.08) + place(slab(soft(cloud(.92, .78), .04, 1), -.045, .045, "woodL", back=True), 0, .12, -.90) + place(slab(soft(cloud(.92, .42), .04, 1), -.04, .04, "woodL", back=True), 0, .12, .90) + place([plate(star(.10, .5), 0, "gold")], 0, .72, -.852)
    return M + sb(.82, .17, 1.70, "white", y=.28, r=.06, pr=.10) + sb(.88, .15, 1.16, "sky", y=.33, z=.30, r=.07, pr=.10, pat="dots") + sb(.89, .165, .20, "white", y=.33, z=-.26, r=.07, pr=.08) + sb(.58, .13, .34, "white", y=.42, z=-.62, r=.06, pr=.12) + place(teddy(), .24, .46, -.38, turn=15, s=.62)
def cloud(w, h): b = w/3; return [(-w/2, 0), (w/2, 0), (w/2, h - .10)] + [(w/2 - b*(i + .5) + b/2*cos(t), h - .10 + (.13 if i == 1 else .09)*sin(t)) for i in range(3) for t in np.linspace(0, pi, 6)[1:]]
def teddy(): c = "woodL"; return [ball(.13, c, y=.11, n=8, k=4), ball(.115, c, y=.29, z=.02, n=9, k=5), ball(.045, "cream", y=.27, z=.115, n=6, k=3)] + [ball(.042, c, x=q*.085, y=.385, z=.01, n=6, k=3) for q in (-1, 1)] + [ball(.05, c, x=q*.12, y=.14, z=.06, n=6, k=3) for q in (-1, 1)] + [ball(.055, c, x=q*.075, y=.03, z=.11, n=6, k=3) for q in (-1, 1)] + [ball(.012, "ink", x=q*.045, y=.31, z=.128, n=5, k=2) for q in (-1, 1)] + [ball(.014, "ink", y=.285, z=.158, n=5, k=2)]
def shelf():
    M = feet(.70, .34, .10) + sb(.88, .07, .48, "woodL", y=.09, r=.02, pr=.05) + sb(.92, .06, .50, "woodL", y=1.12, r=.02, pr=.06) + sb(.80, .05, .42, "woodL", y=.62, r=.0, pr=.02) + [m for q in (-1, 1) for m in cube(.06, .98, .46, "woodL", "planks", x=q*.41, y=.15, f="fklr")] + cube(.80, .98, .03, "peach", y=.15, z=-.21, f="fk")
    M += [m for q in (-1, 1) for m in sb(.37, .40, .05, "mint", q*.19, .18, .20, r=.02, pr=.02) + dot(.025, "gold", q*.05, .38, .252)] + book_row(-.36, .10, .67, .02, 3, .26, .34) + place(tub("rose", "bush", .55), .25, .67, .05)
    return M + place(frame_small(), -.22, 1.18, .02, turn=14, s=.62) + place(cactus_(), .22, 1.18, .02, s=.50)
def frame_small(): return place(slab(soft(rect(.40, .50), .05, 1), -.02, .03, "gold", back=True) + [plate(rect(.29, .39, 0, .055), .034, "sky"), plate([(-.145, .055), (.145, .055), (.145, .17), (.04, .24), (-.05, .18), (-.145, .23)], .037, "leaf1"), plate(circle(.035, .07, .36, 9), .037, "yellow")], tilt=-10)
def frame(): return place(frame_small(), 0, .015, .06, s=1.15) + [rod((0, .40, -.02), (0, .0, -.24), .016, "gold", 5)]
def floorlamp(): return [spin([(.19, 0), (.19, .04), (.05, .08), (.022, .12), (.022, 1.12)], "gold", "shine", 12, crease=60), spin([(.27, 1.06), (.17, 1.46)], "lamp", "lamp", 14), disc(.17, 1.46, "white", n=14), spin([(.275, 1.045), (.275, 1.085)], "rose", n=14), rod((.13, 1.06, .16), (.13, .90, .16), .007, "gold", 4), ball(.02, "gold", x=.13, y=.89, z=.16, n=6, k=3)]
def lowtable(): return feet(1.40, .46, .34, .04) + sb(1.70, .07, .78, "woodL", y=.32, r=.03, pr=.24, under=True, pat="boards") + place(small_cup("coral"), -.35, .39, .08) + place(small_cup("white"), .32, .39, -.10, turn=140) + place([spin([(.10, 0), (.17, .05), (.0, .05)], "white", n=10)] + [ball(.05, "coral", x=.05*cos(a), y=.075, z=.05*sin(a), n=7, k=3) for a in (0, 2.1, 4.2)], 0, .39, .0)
def cactus_(col="mint"): return [spin([(.16, 0), (.24, .26), (.27, .27), (.27, .34), (.21, .34)], "coral", n=12), disc(.22, .32, "soil", n=8), lob(.17, .30, .72, col)] + place([lob(.085, 0, .26, col), tube([(0, .06, 0), (.10, .02, 0), (.18, -.10, 0)][::-1], .05, col, n=6, segs=4)], -.22, .56, 0) + place([lob(.07, 0, .20, col), tube([(0, .05, 0), (-.08, .02, 0), (-.16, -.06, 0)][::-1], .045, col, n=6, segs=4)], .20, .66, .02) + place(small_bloom("pink"), .02, 1.0, .05, tilt=-75, s=.085) + place(small_bloom("gold", "coral"), -.22, .80, .03, tilt=-70, s=.055)
def lob(r, y, h, col): return P_.lobed([(r*.8, 0, 1), (r, h*.35, 1), (r*.95, h*.70, 1), (r*.6, h*.92, 1), (.01, h, 0)], 7, .20, col, y=y, per=2)
def cactus(): return place(cactus_(), s=1.02)
def rug():
    O = lambda k: [(.93*k*cos(a), .46*k**.8*sin(a)) for a in np.linspace(0, 2*pi, 30, endpoint=False)]; L = lambda P, y, c: place(plate(P, 0, c), 0, y, 0, tilt=-90); return [place(band(O(1), 0, .025, "rose"), tilt=-90), L(O(1), .025, "rose"), L(O(.86), .027, "white"), L(O(.76), .029, "pink"), L(star(.22, .5), .032, "yellow"), L(star(.09, .5, -.50, 0), .032, "white"), L(star(.09, .5, .50, 0), .032, "white")]
def crate():
    M = [m for q in (-1, 1) for m in cube(.78, .34, .05, "woodL", "boards", y=.03, z=q*.32, f="fktb") + cube(.05, .34, .60, "woodL", "boards", x=q*.365, y=.03, f="lrtb")] + cube(.70, .20, .60, "soil", y=.03, f="t") + [m for x in (-1, 1) for z in (-1, 1) for m in cube(.07, .42, .07, "wood", x=x*.37, z=z*.32, f="fklrt")]
    for i, (x, z, t) in enumerate(((-.22, .12, 20), (-.05, .15, -10), (.12, .10, 15), (.25, -.02, -25), (-.20, -.12, 40))): M += place([spin([(0, -.16), (.055, .02), (.05, .09), (0, .11)], "gold" if i == 9 else "coral", n=7, crease=180)] + [place(plate(leaf(.17, .035, 4), 0, "leaf1"), 0, .09, 0, turn=a, tilt=18) for a in (0, 120, 240)] + [place(plate(leaf(.17, .035, 4), 0, "leaf2"), 0, .09, 0, turn=a + 180, tilt=-18) for a in (0, 120, 240)], x, .34, z, turn=t, lean=t, tilt=14)
    return M + [ball(.10, "red", "shine", x=.14, y=.30, z=-.16, n=9, k=5), ball(.09, "red", "shine", x=-.02, y=.29, z=-.10, n=9, k=5), ball(.12, "leaf2", x=.27, y=.30, z=.17, n=8, k=5)]
def ctable():
    cake = [spin([(.13, 0), (.13, .09), (0, .09)], "white", n=12, crease=60), spin([(.132, .03), (.132, .055)], "rose", n=12)] + [ball(.024, "red", x=.09*cos(a), y=.105, z=.09*sin(a), n=5, k=3) for a in np.linspace(0, 2*pi, 6, endpoint=False)]
    return [spin([(.24, 0), (.22, .04), (.045, .08), (.04, .62)], "white", n=12, crease=60), spin([(.40, .60), (.43, .635), (.40, .67)], "coral", n=18, crease=80), disc(.40, .67, "white", n=18), spin([(.02, .67), (.17, .69), (0, .695)], "sky", n=12)] + place(cake, 0, .69, 0) + place(small_cup("teal"), .25, .67, .16, turn=-40) + place(small_cup("rose"), -.24, .67, .16, turn=190) + place([spin([(.035, 0), (.05, .08), (.03, .13)], "mint", n=7)] + [m for i, c in enumerate(("rose", "white", "gold")) for m in place(small_bloom(c), .04*cos(i*2.1), .17, .04*sin(i*2.1), tilt=-60, s=.045)], 0, .67, -.27)
def hydrant(): return [spin([(.17, 0), (.17, .06), (.125, .08), (.12, .46), (.155, .48), (.155, .53), (.12, .55)], "red", "shine", 12, crease=50), ball(.125, "red", "shine", y=.55, n=12, k=4, low=0), spin([(.035, .66), (.045, .70), (0, .74)], "gold", "shine", 7)] + [m for q in (-1, 1) for m in place([spin([(.06, 0), (.06, .06), (.045, .07), (0, .09)], "gold", "shine", 8, crease=60)], q*.115, .36, 0, lean=-q*90)] + place([spin([(.07, 0), (.07, .05), (.05, .06), (0, .08)], "gold", "shine", 9, crease=60)], 0, .30, .115, tilt=90) + [m for q in (-1, 1) for m in dot(.017, "ink", q*.045, .475, .152)][:0]
def watertower():
    M = [rod((x*.70, 0, z*.70), (x*.52, 1.05, z*.52), .06, "wood", 6) for x in (-1, 1) for z in (-1, 1)] + [rod((-.66, .28, z*.66), (.57, .82, z*.57), .035, "wood", 5) for z in (-1, 1)] + [rod((x*.66, .28, .66), (x*.57, .82, -.57), .035, "wood", 5) for x in (-1, 1)] + [spin([(.84, 1.04), (.84, 1.14), (0, 1.14)], "woodL", n=16)]
    M += [spin([(.70, 1.14), (.76, 1.55), (.70, 2.02)], "woodL", "planks", 18, crease=180)] + [spin([(r + .012, y), (r + .012, y + .07)], "teal", "shine", 18) for r, y in ((.725, 1.27), (.725, 1.80))] + [cone(.92, 2.0, .66, "teal", n=18, k=5)] + place(star_on(.13), 0, 2.80, 0) + on(0, .755, [plate(heart(.15, n=16), .02, "coral")], y=1.60)
    return M + [rod((x, 0, .92), (x, 1.9, .82), .022, "white", 4) for x in (-.32, -.60)] + [rod((-.32, y, .92 - y*.053), (-.60, y, .92 - y*.053), .016, "white", 4) for y in (.3, .6, .9, 1.2, 1.5, 1.8)]

# ---------------------------------------------------------------- the town below the roof terrace: houses for places far from the eye
def cottage(roof, wall, door_, w=4.4, d=3.8, y=2.9, h=2.7): return P_.mini_house(w, d, y, h, roof, wall, door_, over=.5, front=.4, n=4) + place(hump(.55, "leaf1", None, 2, long=1.6), w*.28, 0, d/2 + .45) + place(cloth(w*.42, door_, y=y*.92, out=.75, drop=.4, n=5), w*.22, 0, d/2)
def flat():
    """a taller town house with four storeys of windows under a roof with four sides"""
    w, d, y = 5.0, 4.2, 6.2; M = [bright(body(round_plan(w, d, .15, 1), 0, lambda x, z: y, "peach"), .8)] + cube(w + .06, 1.9, d + .06, "coralD", "brick", f="fklr") + cube(w + .12, .14, d + .12, "white", y=1.9, f="fklrtb") + flatten(hip(w, d, y, 1.9, "teal", over=.42, ridge=1.6, n=4))
    for k, dd, n in ((0, d/2, 3), (1, w/2, 2), (2, d/2, 3), (3, w/2, 2)):
        for i in range(n):
            for j in (0, 1): M += on(k, dd, [plate(rect(.98, 1.28, 0, -.09), .02, "white"), pane(rect(.80, 1.10), .035)] + [plate(rect(.05, 1.10), .05, "white"), plate(rect(.80, .05, 0, .55), .05, "white")] + ([*cube(1.05, .18, .22, "terra", y=-.24, z=.12, f="flrt"), fluffy([((0, 0, .14), (.5, .16, .16))], "leaf1", i, 1)] if j else []), x=(i - (n - 1)/2)*1.55, y=2.45 + j*1.85)
    return M + on(0, d/2 + .03, gate(1.1, 1.6, "teal", "round", step=None), y=0) + on(0, d/2 + .03, [plate(rect(1.0, 1.0, x, .45), .03, "white") for x in (-1.6, 1.6)] + [pane(rect(.84, .84, x, .53), .045) for x in (-1.6, 1.6)])

def under():
    """the two storeys below the roof terrace: brick below, plaster above, windows with flowers, awnings over the shop windows, the door in front. The terrace lies on top at 5.6"""
    w, d, y = 15.2, 12.2, 5.6; M = [bright(body(round_plan(w, d, .2, 1), 0, lambda x, z: y, "cream"), .8)] + cube(w + .08, 2.55, d + .08, "coralD", "brick", f="fklr") + cube(w + .3, .3, d + .3, "stone", "stone", f="fklrt") + cube(w + .2, .18, d + .2, "white", y=2.55, f="fklrtb") + cube(w + .3, .22, d + .3, "white", y=5.38, f="fklrtb")
    for k, dd, n in ((0, d/2, 5), (1, w/2, 4), (2, d/2, 5), (3, w/2, 4)):
        near = k < 2; q = 2.75
        for i in range(n):
            x = (i - (n - 1)/2)*q
            M += on(k, dd, (win(1.15, 1.5, "arch") + flowerbox(1.35, (("rose", "white"), ("gold", "white"), ("coral", "pinkL"))[i % 3], y=-.32, z=.17)) if near else [plate(rect(1.4, 1.75, 0, -.12), .03, "white"), pane(rect(1.15, 1.5), .045), plate(rect(.06, 1.5), .06, "white"), plate(rect(1.15, .06, 0, .75), .06, "white")], x=x, y=3.35)
            if k == 0 and i == 2: M += on(0, dd + .04, gate(1.5, 2.0, "teal", "star"), x=x, y=.0) + on(0, dd + .04, walllamp(s=1.2), x=x + 1.15, y=1.9); continue
            M += on(k, dd + .04, [plate(rect(1.95, 1.45, 0, -.1), .03, "white"), pane(rect(1.75, 1.25), .045)] + [plate(rect(.06, 1.25, u), .06, "white") for u in (-.44, .44)], x=x, y=.75)
            if near: M += on(k, dd + .04, cloth(2.15, ("teal", "coral")[k], y=0, out=.7, drop=.36, n=8, valance=.13), x=x, y=2.42)
    return M
ITEMS = {"path": stones, "flower": flowers, "bush": hedge, "fence": garden_fence, "tree": tree, "sakura": sakura, "lamp": lamp, "vending": vending, "bench": bench, "sofa": sofa, "armchair": armchair, "bed": bed, "shelf": shelf, "floorlamp": floorlamp, "lowtable": lowtable, "cactus": cactus, "rug": rug, "frame": frame, "crate": crate, "ctable": ctable, "hydrant": hydrant, "watertower": watertower, "pond": pond, "fountain": fountain, "statue": statue, "house": house, "cafe": cafe_small, "books": books_small, "clock": clock_small, "gazebo": gazebo, "treehouse": treehouse, "beacon": beacon}
LAMPS = {"lamp": [[0, 2.05, 0, .5]], "floorlamp": [[0, 1.26, 0, .55]], "vending": [[0, 1.05, .3, .5]], "statue": [[0, 1.25, 0, .8]], "beacon": [[0, 4.15, 0, .8]], "gazebo": [[0, 1.74, 0, .5]], "clock": [[0, 3.64, .65, .45]], "house": [[.02, 1.45, 1.3, .3], [.55, 1.2, 1.1, .4]], "cafe": [[.52, 1.55, .9, .3], [-.55, 1.2, .7, .55]], "books": [[.30, 1.5, 1.0, .3], [-.72, 1.2, .8, .5]], "treehouse": [[.04, 2.4, .35, .35], [-.6, 2.4, 1.05, .3], [.6, 2.4, 1.05, .3]]}
if __name__ == "__main__":
    only = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []; H, hl, hs = home(); G = {"home": H, "gatepost": gatepost(), "letterbox": letterbox(), "pickets": pickets(2.0, 7), "posy_a": posy(("rose", "white", "pink", "white", "gold"), 1), "posy_b": posy(("white", "peri", "lilac", "yellow", "white"), 4), "shrub": hump(.40, "leaf1", ("white", "rose", "gold"), 1, 6), "tree_a": tree, "tree_c": sakura, "tree_far": P_.tree_far(), "tree_pine": P_.tree_pine(), "cottage_a": cottage("coral", "cream", "teal"), "cottage_b": cottage("sky", "white", "coral", 3.8, 3.8, 2.7, 3.0), "cottage_c": cottage("sage", "peach", "peri", 5.0, 3.6, 2.6, 2.4), "flat": flat(), "under": under()}
    del G["tree_a"], G["tree_c"]; X = {"home": {"lamps": hl, "smoke": hs}, "gatepost": {"lamps": [[0, 1.13, 0, .35]]}, **{k: {"lamps": v} for k, v in LAMPS.items()}}; out = {}
    for k, f in {**G, **ITEMS}.items():
        m = join(f() if callable(f) else f); a, b = m["p"].min(0), m["p"].max(0); out[k] = shaded(m, ground=k != "x"); print(f"{k:11s} {count(out[k]):6d}   x {a[0]:.2f} {b[0]:.2f}  z {a[2]:.2f} {b[2]:.2f}  top {b[1]:.2f}")
    print("together", sum(count(m) for m in out.values())); write(os.path.join(os.environ.get("OUT") or OUT, "home.glb"), out, X)
