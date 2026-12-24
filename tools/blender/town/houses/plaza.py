# Everything of the town that is not a house: the star square with its fountain, benches, lamps, flower beds, the terrace of the cafés, the rose gate to My Home, the pond, trees,
# the ring railway with platform and crossings, the little night train, and the country outside (tiny houses, a windmill, hills).
# Angles are measured from the south toward the east (0 = south, 90 = east, 180 = north), as in ground.js and plaza.json. Writes out/plaza.glb and out/plaza.json.
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "common"))
from town import *

def pol(a, r): return sin(rad(a))*r, cos(rad(a))*r
def at(a, r, M, turn=0, y=0, s=1.0):
    """Put something on the map: angle and distance from the middle; its front looks outward, with turn=180 toward the middle."""
    x, z = pol(a, r); return place(flatten(M), x, y, z, turn=a + turn, s=s)

# ================================================================ small helpers
def tri(P): return tessellate_polygon([[Vector((x, y, 0)) for x, y in P]])
def decal(P, z, col, pat="plain", back=None, b=0.0):
    """A flat picture that looks toward +z (back: also seen from behind, at this z): the cheapest way to paint a sign."""
    A = np.asarray(P, float); T = tri(A); M = [make(np.column_stack([A, np.full(len(A), z)]), [(0, 0, 1)]*len(A), T, col, pat, b, uv=A)]
    return M + ([make(np.column_stack([A, np.full(len(A), back)]), [(0, 0, -1)]*len(A), T, col, pat, b, uv=A)] if back is not None else [])
def plate(P, z0, z1, col, pat="plain", hole=None, face=None, back=True):
    """An outline made thick without round edges: 2 triangles for every edge."""
    M = []; L = [_ccw(P)] + ([_ccw(hole)[::-1]] if hole is not None else [])
    for A in L:
        e = np.roll(A, -1, 0) - A; e = e/np.maximum(np.linalg.norm(e, axis=1, keepdims=True), 1e-9); n = np.stack([e[:, 1], -e[:, 0]], 1); q = np.roll(n, 1, 0); sm = (n*q).sum(1) > cos(rad(50)); av = nrm(n + q); k = len(A); p, nn, t = [], [], []
        for i in range(k): j = (i + 1) % k; a, b = av[i] if sm[i] else n[i], av[j] if sm[j] else n[i]; o = len(p); p += [(*A[i], z0), (*A[j], z0), (*A[i], z1), (*A[j], z1)]; nn += [(*a, 0), (*b, 0)]*2; t += [(o, o + 1, o + 3), (o, o + 3, o + 2)]
        M.append(make(p, nn, t, col, pat))
    T = tessellate_polygon([[Vector((x, y, 0)) for x, y in A] for A in L]); F = np.vstack(L)
    for z, s in ((z1, 1), (z0, -1))[:2 if back else 1]: M.append(make(np.column_stack([F, np.full(len(F), z)]), [(0, 0, s)]*len(F), T, face or col, pat, uv=F))
    return M
from town import _ccw
def bar(w, h, d, col, x=0, y=0, z=0, pat="plain", under=False, top=None): return place(block([(-w/2, d/2), (w/2, d/2), (w/2, -d/2), (-w/2, -d/2)], 0, h, col, pat, 0, under=under, top=top), x, y, z)   # a box without round edges: 10 triangles
def pin(a, b, r, col, n=4, pat="plain"): return tube([a, b], r, col, pat, n, 1, ends=False)                                                                                                         # a thin stick: 2 n triangles
def hoop(R, r, col, n=12, k=4, pat="plain", flat=1.0):
    """A tyre, upright, its axis along z."""
    A, B = np.linspace(0, 2*pi, n + 1), np.linspace(0, 2*pi, k + 1) + pi/k; p = [((R + r*cos(b))*cos(a), (R + r*cos(b))*sin(a), r*sin(b)*flat) for a in A for b in B]; nn = [(cos(b)*cos(a), cos(b)*sin(a), sin(b)) for a in A for b in B]; m = k + 1
    return make(p, nn, [q for i in range(n) for j in range(k) for o in [i*m + j] for q in ((o, o + 1, o + m + 1), (o, o + m + 1, o + m))], col, pat, uv=[(a*R, b*r) for a in A for b in B])
def both_sides(m): b = dict(m); b["n"], b["t"] = -m["n"], m["t"][:, ::-1]; return [m, b]
def puff(r, d, col="gold", pat="glow", k=.56, round_=.20, rows=((1, 0), (.90, .52), (.55, .90)), n=5, a0=90, soft_=2):
    """A plump star that looks to both sides, its middle at (0, 0, 0)."""
    A = np.array(soft(star(r, k, n=n, a0=a0), r*round_, soft_)); m = len(A); M = []
    for s in (1, -1):
        p = [(x*f, y*f, s*d*h) for f, h in rows for x, y in A] + [(0, 0, s*d)]; nn = []
        for i, (f, h) in enumerate(rows): z = [.25, .72, .97, 1, 1][i]; q = math.sqrt(1 - z*z); nn += [(x/math.hypot(x, y)*q, y/math.hypot(x, y)*q, s*z) for x, y in A]
        nn.append((0, 0, s)); t = [q for i in range(len(rows) - 1) for j in range(m) for a, b, e, g in [(i*m + j, i*m + (j + 1) % m, (i + 1)*m + j, (i + 1)*m + (j + 1) % m)] for q in ((a, b, g), (a, g, e))] + [((len(rows) - 1)*m + j, (len(rows) - 1)*m + (j + 1) % m, len(rows)*m) for j in range(m)]
        M.append(make(p, nn, t, col, pat, uv=np.zeros((len(p), 2))))
    return M
def spark(r, d, col="gold", pat="glow", k=.5, a0=90):
    """The same star for places far from the eye: 20 triangles, soft light by its normals."""
    A = star(r, k, a0=a0); M = []
    for s in (1, -1): M.append(make([(0, 0, s*d)] + [(x, y, 0) for x, y in A], [(0, 0, s)] + [(x/math.hypot(x, y)*.75, y/math.hypot(x, y)*.75, s*.66) for x, y in A], [(0, 1 + i, 1 + (i + 1) % 10) for i in range(10)], col, pat, uv=np.zeros((11, 2))))
    return M
def lobed(prof, n, k, col, pat="plain", per=4, power=.55, y=0, a0=0.0, us=1.0, vs=1.0):
    """A turned part whose plan is a flower: (radius, height, how much it swings 0..1) from below to above on the outside; n petals, k = how deep the creases go."""
    m = n*per; A = np.linspace(0, 2*pi, m + 1); w = np.abs(np.cos(A*n/2))**power; P = np.array([(r, h) for r, h, _ in prof], float); e = np.gradient(P, axis=0); e = e/np.maximum(np.hypot(e[:, 0], e[:, 1])[:, None], 1e-9); L = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(P, axis=0).T))]); R = P[:, 0].max()
    G = np.array([[(sin(t + a0)*r*(1 - k*s*(1 - q)), h + y, cos(t + a0)*r*(1 - k*s*(1 - q))) for t, q in zip(A, w)] for r, h, s in prof]); O = np.array([[(ey*sin(t + a0), -ex, ey*cos(t + a0)) for t in A] for ex, ey in e]).reshape(-1, 3)
    q = sheet(G, col, pat, uv=np.array([[(t*R*us, l*vs) for t in A] for l in L]).reshape(-1, 2), out=O); c = m + 1
    for i in range(len(prof)): a = nrm((q["n"][i*c] + q["n"][i*c + m])[None])[0]; q["n"][i*c] = q["n"][i*c + m] = a      # no seam
    return q
def pool(r, y, n, k, per=4, power=.55, a0=0.0, col="water"):
    """The water in a flower-shaped bowl."""
    m = n*per; A = np.linspace(0, 2*pi, m, endpoint=False); R = r*(1 - k*(1 - np.abs(np.cos(A*n/2))**power)); p = [(0, y, 0)] + [(sin(t + a0)*q, y, cos(t + a0)*q) for t, q in zip(A, R)]; return make(p, [(0, 1, 0)]*len(p), [(0, 1 + i, 1 + (i + 1) % m) for i in range(m)], col, "water", uv=[(x, z) for x, _, z in p])
def paint(m, f):
    """New colour for every corner of a mesh where f(p) gives a name (cats, ducks, birds)."""
    q = dict(m); q["c"] = m["c"].copy()
    for i, p in enumerate(m["p"]):
        c = f(p)
        if c: q["c"][i, 1] = COL[c]
    return q
def on_ball(M, c, r, turn, up, s=1.0, lift=.0):
    """Put a flower on a round heap: c, r = its middle and size; it looks away from the middle."""
    d = np.array((sin(rad(turn))*cos(rad(up)), sin(rad(up)), cos(rad(turn))*cos(rad(up)))); r = np.ones(3)*np.asarray(r, float); n = nrm(d/r); p = np.array(c, float) + d*r*(1 + lift); return place(flatten(M), *p, turn=math.degrees(math.atan2(n[0], n[2])), tilt=-math.degrees(math.asin(np.clip(n[1], -1, 1))), lean=turn*1.7, s=s)
def rose(col="pink", heart_="rose", edge="pinkL"):
    """A full rose, 2 units wide, that looks toward +z: three wavy rings of petals over each other, each a step deeper in colour (24 triangles)."""
    M = []
    for r, z, dz, k, c, a0, w in ((1.0, .04, .20, 10, edge, 0, .13), (.70, .24, .16, 8, col, .4, .12), (.38, .42, .10, 6, heart_, .1, .0)):
        A = np.linspace(0, 2*pi, k, endpoint=False) + a0; p = [(0, 0, z + dz)] + [(cos(a)*r*(1 - w*(i % 2)), sin(a)*r*(1 - w*(i % 2)), z) for i, a in enumerate(A)]; M.append(make(p, [(0, .1, 1)] + [(cos(a)*.7, sin(a)*.7, .75) for a in A], [(0, 1 + i, 1 + (i + 1) % k) for i in range(k)], c, open_=True))
    return join(M)
# ================================================================ the fountain: three plump flower bowls, a gold star that turns over them
N8 = 8; STAR = (0, 4.36, 0)
def fountain():
    M = [lobed([(3.00, 0, .6), (3.06, .06, .6), (2.92, .16, .9)], N8, .13, "stone", per=5), lobed([(2.84, .13, 1), (3.03, .30, 1), (3.05, .47, 1)], N8, .13, "sky", "waves", per=5)]
    M.append(lobed([(3.02, .43, 1), (3.22, .46, 1), (3.31, .56, 1), (3.23, .67, 1), (3.03, .71, 1), (2.84, .55, 1)], N8, .13, "white", per=5))
    M.append(spin([(.74, .46), (.58, .68), (.38, .90), (.33, 1.12), (.42, 1.36), (.54, 1.46)], "white", n=12, crease=180))
    M += [lobed([(.44, 1.42, 0), (1.02, 1.49, .5), (1.50, 1.74, 1), (1.64, 1.97, 1)], N8, .15, "white", per=4, a0=pi/8), lobed([(1.61, 1.92, 1), (1.78, 2.00, 1), (1.66, 2.13, 1), (1.48, 2.02, 1)], N8, .15, "sky", per=4, a0=pi/8)]
    M.append(spin([(.38, 2.02), (.24, 2.26), (.20, 2.50), (.30, 2.72)], "white", n=9, crease=180))
    M += [lobed([(.24, 2.66, 0), (.62, 2.75, .6), (.86, 2.96, 1)], 6, .17, "white", per=4), lobed([(.83, 2.91, 1), (.97, 2.97, 1), (.95, 3.07, 1), (.78, 3.03, 1)], 6, .17, "gold", per=4)]
    M.append(spin([(.17, 3.00), (.09, 3.18), (.075, 3.42), (.13, 3.62), (.09, 3.78), (.07, 4.05)], "gold", "shine", 7, crease=180))
    for i in range(N8): x, z = pol(22.5 + 45*i, 2.74); M += [spin([(.15, .66), (.10, .78)], "gold", "shine", 6, x, 0, z), ball(.135, "lamp", "lamp", x, .86, z, 6, 3, low=-40)]      # round lights in the creases of the rim
    return M
def ribbon(a, r0, y0, r1, y1, w0, w1, rows=6):
    """Falling water: a soft band that bends over the edge of a bowl, white at its edges and its foot; it is seen from outside and from inside."""
    G, O, C = [], [], []
    for i in range(rows):
        t = i/(rows - 1); r = r0 + (r1 - r0)*t**.62; y = y0 + .06*sin(pi*min(t*3, 1)) - (y0 - y1)*t**1.7; w = w0 + (w1 - w0)*t; G.append([((q*w/2)*cos(a) + (r - .05*q*q)*sin(a), y, -(q*w/2)*sin(a) + (r - .05*q*q)*cos(a)) for q in (-1, 0, 1)]); O += [(sin(a), .3, cos(a))]*3; C += ["white", "water" if i < rows - 1 else "white", "white"]
    return both_sides(sheet(G, C, "water", uv=[(q*.5 + a, i*.16) for i in range(rows) for q in (-1, 0, 1)], out=O))
def basin(r, y, n, k, per, inner, power=.55, a0=0.0):
    """Water that is deep blue under the rim and light in the middle, so that every bowl is seen as a bowl from above."""
    m = n*per; A = np.linspace(0, 2*pi, m, endpoint=False); R = r*(1 - k*(1 - np.abs(np.cos(A*n/2))**power)); p = [(0, y, 0)] + [(sin(t + a0)*q*f, y, cos(t + a0)*q*f) for f in (inner, 1) for t, q in zip(A, R)]; c = ["water"]*(m + 1) + ["blue"]*m
    return make(p, [(0, 1, 0)]*len(p), [(0, 1 + i, 1 + (i + 1) % m) for i in range(m)] + [q for i in range(m) for a, b in [(1 + i, 1 + (i + 1) % m)] for q in ((a, a + m, b + m), (a, b + m, b))], c, "water", uv=[(x, z) for x, _, z in p])
def foam(x, y, z, r0, r1, n=10):
    """A white ring on the water."""
    return disc(r1, y, "white", n=n, x=x, z=z, r0=r0)
def fountain_water():
    M = [basin(2.92, .60, N8, .13, 5, .74), basin(1.55, 2.055, N8, .15, 4, .66, a0=pi/8), basin(.84, 3.045, 6, .17, 4, .55)]
    for i in range(N8):
        a = 2*pi*(i + .5)/N8; M += ribbon(a, 1.70, 2.12, 2.24, .59, .20, .34); x, z = sin(a)*2.27, cos(a)*2.27; M += [ball(.24, "white", "plain", x, .59, z, 6, 2, (1, .34, .8), 0), foam(x, .606, z, .31, .37, 8)]
    for i in range(6): a = 2*pi*i/6; M += ribbon(a, .92, 3.05, 1.18, 2.05, .16, .25, 5)
    M.append(spin([(.42, 3.04), (.30, 3.17), (.17, 3.22), (.08, 3.16)], "white", "plain", 8, crease=180)); return M
def fountain_star(): return puff(.84, .30, soft_=1, round_=.17, rows=((1, 0), (.90, .55), (.55, .92)))

# ================================================================ the small things of the square; each looks toward +z, its middle on the ground at (0, 0, 0)
def cloud_top(w, y0, y1, bumps=3, rise=.16, n=5):
    """The outline of a back rest or a sign: straight below, soft round bumps above."""
    P = [(-w/2, y0), (w/2, y0), (w/2, y1)]; b = w/bumps
    for i in range(bumps): m = w/2 - b*(i + .5); h = rise*(1.25 if i == bumps//2 and bumps % 2 else 1); P += [(m + b/2*cos(t), y1 + h*sin(t)) for t in np.linspace(0, pi, n + 1)[1 if i else 0:]]
    return P[:2] + P[3:]
def bench(col="pink", wide=0.0):
    """Seat 0.45 high (students sit on it), back rest behind (at -z) with a star cut out, cheeks like the ends of a cot. wide: longer to the right, for a cat."""
    a, b = .93, .93 + wide; m = (b - a)/2; M = [place(block(rect(a + b, .56, 0, -.28), .32, .45, col, "boards", r=.05), m, 0, .02)]
    M += [place(board(cloud_top(1.80 + wide, .50, .86, 3, .13, 4), -.05, .05, col, "planks", r=.03, holes=[star(.155, .5, 0, .74)], back=True), m, .02, -.28, tilt=-9)]
    for x in (-a - .02, b + .02): M += place(plate(arch(.66, .66, 0, 0, 8), -.055, .055, "white"), x, 0, -.02, turn=90)
    return M
def street_lamp(h=2.95, col="navy", basket=None, n=14):
    """Bell foot, slim post, an egg of milk glass in a cup, a hat that swings out like a bell, a star. h: height of the light. People stand right beside it: glass, cup and hat are really round."""
    M = [spin([(.31, 0), (.29, .07), (.15, .17), (.075, .50), (.055, h - .50)], col, "shine", 7, crease=180), spin([(.055, h - .50), (.12, h - .40), (.215, h - .25), (.17, h - .235)], col, "shine", n, crease=60), spin([(.07, 1.02), (.125, 1.08), (.07, 1.14)], "gold", "shine", 6, crease=180)]
    M += [spin([(.165, h - .26), (.235, h - .15), (.265, h - .01), (.245, h + .14), (.18, h + .27)], "lamp", "lamp", n, crease=180), spin([(.16, h + .245), (.37, h + .215)], "navyD", n=n), spin([(.37, h + .215), (.385, h + .235), (.29, h + .33), (.13, h + .43), (.055, h + .56)], col, "shine", n, crease=180), *place(puff(.18, .085, soft_=1, rows=((1, 0),)), 0, h + .70, 0)]
    if basket: M += place(basket_of(basket), .0, 1.66, .0)
    return M
def basket_of(cols):
    """Flowers that hang on both sides of a lamp post."""
    M = [pin((-.46, .56, 0), (.46, .56, 0), .025, "navy")]
    for s in (-1, 1):
        c, r = (s*.44, .16, 0), (.27, .19, .27); M += [pin((s*.44, .56, 0), (s*.44, .34, 0), .012, "navy", 3), spin([(0, -.08), (.20, .13)], "woodL", "thatch", 6, s*.44), fluffy([(c, r)], cols[0], 3 + s, 1, ground=.08)]
        for i, (q, e) in enumerate(((20, 20), (90, 50), (165, 15), (250, 35))): M += on_ball(small_bloom(cols[1 + i % (len(cols) - 1)]), c, r, q, e, .11)
    return M
def letter_box():
    """Our own post box: a plump red body with a round hat, a white mouth with a heart under it."""
    M = [spin([(.40, 0), (.40, .10), (.35, .14), (.22, .14)], "stone", n=10), spin([(.27, .12), (.25, .22), (.33, .62), (.29, 1.14)], "red", "shine", 10, crease=180), spin([(.24, 1.12), (.41, 1.12)], "coralD", n=10), spin([(.41, 1.12), (.415, 1.17), (.31, 1.34), (0, 1.45)], "red", "shine", 10, crease=180), ball(.07, "gold", "shine", 0, 1.50, 0, 6, 3)]
    M += [bright(place(board(soft(rect(.38, .17), .06, 1), 0, .05, "white", r=.015), 0, .90, .28))] + place(decal(rect(.27, .045), .055, "navyD"), 0, .965, .28) + place(plate(heart(.13, n=12), -.03, .02, "white", back=False), 0, .60, .325); return M
def sign_post():
    """Four boards that point to the houses; pictures instead of words, painted on both sides: star, cup, leaf, moon."""
    M = [spin([(.24, 0), (.22, .10), (.05, .15)], "stone", n=7), spin([(.075, .1), (.065, 2.46)], "white", n=5), *place(spark(.24, .10), 0, 2.58, 0)]
    def arm(y, turn, col, pic, l=.92, h=.30, left=False):
        A = plate([(-.18, 0), (l*.74, 0), (l, h/2), (l*.74, h), (-.18, h)], -.03, .03, col, "boards")
        for s_ in (1, -1): A += place(pic, l*.36, h/2, .036*s_, turn=0 if s_ > 0 else 180)
        return place(mirrored(A) if left else A, 0, y, 0, turn=turn)
    cup_ = decal([(-.085, .06), (-.06, -.05), (.03, -.05), (.055, .06)], 0, "white") + decal([(.055, .045), (.11, .04), (.10, -.02), (.045, -.02), (.05, .0), (.08, .0), (.085, .022), (.055, .025)], 0, "white")
    M += arm(1.98, -20, "coral", decal(star(.11, .5), 0, "yellow")) + arm(1.62, 24, "teal", cup_, left=True) + arm(1.26, 34, "gold", place(decal(leaf(.24, .075, 4), 0, "leafD"), .08, -.10, 0, lean=35), l=.84) + arm(.90, -30, "lilac", decal(moon(.10, n=8), 0, "white"), l=.80, left=True); return M
def cat(a="peach", b="coral"):
    """A cat asleep, curled up, 0.5 long; head to the right, face to the front."""
    B = ball(.20, a, x=0, y=.125, z=0, n=10, k=5, s=(1.25, .72, .95), low=-40); B["p"][:, 1] += .045*np.exp(-((B["p"][:, 0] + .13)/.12)**2)*(B["p"][:, 1] > .1); M = [paint(B, lambda p: b if abs((p[0]*7.2 + .4) % 1.0 - .5) < .17 and p[1] > .13 else None)]
    M.append(paint(ball(.13, a, x=.21, y=.13, z=.09, n=9, k=5, s=(1.05, .86, .95)), lambda p: b if p[1] > .20 else None))
    for s in (-1, 1): M.append(place(spin([(.052, 0), (.030, .05), (0, .095)], b, n=5, crease=180), .21 + s*.078, .205, .075, lean=-s*16, s=(1, 1, .7)))
    M += [tube([(-.16, .07, .12), (-.02, .055, .22), (.13, .05, .235), (.24, .055, .215)], [.045, .042, .038, .026], b, n=6, segs=6)]; T = np.linspace(pi, 2*pi, 6)
    M += place([decal([(sx + .031*cos(t), .026*sin(t) - .010) for t in T] + [(sx + .023*cos(t), .016*sin(t) - .010) for t in T[::-1]], 0, "ink") for sx in (-.052, .052)] + [decal([(-.012, -.028), (.012, -.028), (0, -.042)], .008, "rose")], .215, .138, .214, tilt=-4); return M
def duck(col="white", wing="white", s=1.0):
    """A plump duck that swims, 0.55 long; it looks toward +x; the water line is at y = 0."""
    X = [(-.33, .19, .015), (-.26, .13, .08), (-.13, .075, .155), (.03, .055, .185), (.16, .075, .145), (.23, .13, .03)]; M = [tube([(x, y, 0) for x, y, _ in X], [r for _, _, r in X], col, n=7, segs=5)]
    M += [tube([(.13, .10, 0), (.175, .22, 0), (.185, .30, 0)], [.085, .066, .07], col, n=6, segs=2, ends=False), ball(.105, col, x=.20, y=.345, z=0, n=7, k=4), place(ball(.062, "gold", n=6, k=3, s=(1.25, .42, .95)), .315, .325, 0)]
    for s_ in (-1, 1): M += [place(ball(.13, wing, n=6, k=3, s=(1.25, .62, .30)), -.04, .125, s_*.155, turn=s_*7, tilt=s_*-12), ball(.018, "ink", x=.262, y=.375, z=s_*.068, n=4, k=2)]
    return place(M, s=s)
def bird(col="sky", belly="white", s=1.0):
    """A round little bird that stands, 0.22 long, looking toward +x."""
    b = paint(ball(.10, col, x=0, y=.125, z=0, n=7, k=5, s=(1.12, 1, .92)), lambda p: belly if p[0] > .03 and p[1] < .15 else None); M = [b, place(spin([(.026, 0), (0, .055)], "gold", n=4), .10, .145, 0, lean=-90), make([(-.08, .13, -.03), (-.08, .13, .03), (-.22, .155, .035), (-.22, .155, -.035)], [(0, 1, 0)]*4, [(0, 1, 2), (0, 2, 3)], col)]
    for z in (-1, 1): M += [pin((0, 0, z*.03), (0, .05, z*.03), .008, "gold", 3), ball(.013, "ink", x=.072, y=.155, z=z*.058, n=4, k=2)]
    return place(M, s=s)
def bicycle(col="mint", flowers=("pink", "white", "gold")):
    """A bicycle on its stand, 1.5 long, front wheel to +x; plump tyres, a basket full of flowers."""
    R = .315; y = R + .042; M = []
    for x in (-.50, .50):
        M += place([hoop(R, .046, "navy", 14, 3)] + [pin((cos(t)*(R - .03), sin(t)*(R - .03), 0), (-cos(t)*(R - .03), -sin(t)*(R - .03), 0), .009, "stoneD", 3) for t in (.3, 1.35, 2.4)], x, y, 0)
        A = np.linspace(.35, 2.75, 6) if x < 0 else np.linspace(.75, 2.55, 5); M += both_sides(sheet([[(x + cos(t)*(R + .085), y + sin(t)*(R + .085), z) for z in (-.055, .055)] for t in A], col, "shine", out=[(cos(t), sin(t), 0) for t in A for _ in (0, 1)]))
    seat, crank = (-.24, .80, 0), (-.05, y - .02, 0)
    M += [pin(a, b, r, c, 5, "shine") for a, b, r, c in (((.36, .84, 0), crank, .034, col), ((.34, .74, 0), (-.20, .68, 0), .028, col), (crank, seat, .032, col), ((-.50, y, 0), crank, .022, col), ((-.50, y, 0), (-.22, .70, 0), .020, col), ((.50, y, 0), (.33, .98, 0), .028, col))]
    M += [tube([(.18, .98, -.27), (.27, 1.02, -.20), (.33, .97, 0), (.27, 1.02, .20), (.18, .98, .27)], .018, "white", n=4, segs=6, ends=False)] + [rod((.20, .985, z*.25), (.10, .965, z*.29), .028, "woodD", 4) for z in (-1, 1)]
    M += [ball(.115, "woodD", x=-.26, y=.845, z=0, n=7, k=3, s=(1.35, .50, .85)), pin((-.05, y - .02, -.14), (-.05, y - .02, .14), .02, "stoneD"), pin((-.42, y - .06, .03), (-.36, .0, .16), .014, "stoneD", 3)] + [place(bar(.11, .025, .07, "navy"), -.05, y - .035, d*.16) for d in (-1, 1)]
    c, r = (.52, 1.00, 0), (.18, .11, .18); M += [place(spin([(.12, 0), (.165, .20)], "woodL", "thatch", 7), .52, .80, 0), fluffy([(c, r)], "leaf2", 4, 1, ground=.96)]
    for i, (q, e) in enumerate(((0, 88), (30, 40), (110, 45), (200, 40), (290, 45))): M += on_ball(small_bloom(flowers[i % len(flowers)]), c, r, q, e, .085)
    return M
def books(cols, w=.24, d=.32, h=.055, seed=1):
    """A small stack of books, each turned a little; pages on two sides."""
    R = np.random.RandomState(seed); M = []; y = 0
    for c in cols: M += place([bar(w, h, d, c)] + place(decal(rect(w - .03, h*.55, 0, h*.22), d/2 + .003, "paper")) + place(decal(rect(d - .03, h*.55, 0, h*.22), w/2 + .003, "paper"), turn=90), 0, y, 0, turn=R.uniform(-22, 22)); y += h
    return M
def small_pot(col="terra", green="mint", flowers=("white", "pink"), s=1.0, r=.24, seed=1):
    c, q = (0, .42, 0), (r, r*.82, r); M = [spin([(.13, 0), (.20, .27), (.20, .33), (.0, .30)], col, n=7), fluffy([(c, q)], green, seed, 1, ground=.27)]
    for i, (a, e) in enumerate(((10, 25), (75, 50), (150, 20), (215, 45), (290, 25))[:5 if flowers else 0]): M += on_ball(small_bloom(flowers[i % len(flowers)]), c, q, a, e, .085)
    return place(M, s=s)
def star_row(n, w, col, r=.085): return [q for i in range(n) for q in decal(star(r, .5, (i/(n - 1) - .5)*w, 0), 0, col)]
def big_book(s=1.0):
    """An open book that stands like a sign, seen from both sides."""
    P = [(0, 0), (.55, .05), (.58, .70), (.28, .77), (0, .68)]; Q = [(.03, .06), (.50, .11), (.53, .65), (.27, .71), (.03, .62)]; h = plate(P, -.035, .035, "navy") + plate(Q, .03, .075, "white", back=False) + place(plate([(-x, y) for x, y in Q], .03, .075, "white", back=False), turn=180); return place(place(h, turn=16) + mirrored(place(h, turn=16)), s=s)
def book_lines():
    """Lines of writing without letters on the pages of the big book, a bookmark."""
    L = [q for i in range(3) for q in decal(rect(.30, .035, -.27, .20 + .13*i), .079, "lilac")]; return place(L, turn=-16) + place(L, turn=164 if False else 196 - 32)
def book_cart():
    """A little bookshop on wheels: shelves behind glass on both sides, a striped roof like a bow, a big open book on top, two high wheels with stars. 2.2 long, 1.3 deep."""
    M = [bar(1.70, .08, .80, "woodD", 0, .44, 0, under=True), bar(1.66, .54, .76, "teal", 0, .50, 0, "planks"), box(1.84, .09, .96, "white", y=1.03, r=.03, under=True), bar(1.60, .92, .40, "wood", 0, 1.10, 0)]
    M += [pin((sx*.82, 1.1, z), (sx*.82, 2.04, z), .034, "white", 5) for sx in (-1, 1) for z in (-.40, .40)]
    for t in (0, 180): M += place([pane(rect(1.50, .66, 0, 1.17), .203, "books"), *plate(rect(1.62, .78, 0, 1.11), .19, .235, "white", hole=rect(1.50, .66, 0, 1.17), back=False), *decal(rect(.045, .66, 0, 1.17), .222, "white"), *place(star_row(5, 1.3, "gold"), 0, .79, .384)], turn=t)
    n = 9; k = n*2; T = np.linspace(-1, 1, 6); prof = [(q*.70, 2.02 + .34*(1 - q*q)) for q in T]; G = [[((i/k - .5)*2.10, y, z) for i in range(k + 1)] for z, y in prof]; drop = lambda z: [((i/k - .5)*2.10, 2.02 - (.13 if i % 2 else .045), z*1.03) for i in range(k + 1)]; G = [drop(-.70)] + G + [drop(.70)]
    M += [sheet(G, "coral", "stripe", uv=np.array([[(a, i) for a in np.linspace(0, n, k + 1)] for i in range(len(G))]).reshape(-1, 2), out=[(0, .35, z) for z in [-1] + list(T) + [1] for _ in range(k + 1)]), sheet([[(x*1.03, y - .02, z) for x in (-1, 1)] for z, y in prof], "pinkL", out=(0, -1, 0))] + [sheet([[(p[0], p[1], p[2]*.99) for p in drop(s*.70)], [(p[0], 2.04, s*.69) for p in drop(s*.70)]], "pinkL", out=(0, 0, -s)) for s in (-1, 1)]
    M += [q for s in (-1, 1) for q in place(plate([(z, y) for z, y in prof], -.02, .02, "white"), s*1.03, 0, 0, turn=90)] + place(big_book(), 0, 2.33, 0) + place(decal(star(.18, .5), .0, "gold", "glow"), .29, 2.72, .165, turn=-16) + place(decal(star(.18, .5), 0, "gold", "glow"), -.29, 2.72, -.165, turn=164) + place(book_lines(), 0, 2.33, 0)
    for s in (-1, 1): M += place([hoop(.43, .055, "gold", 16, 3), *decal(star(.40, .5), .015, "white", back=-.015), ball(.085, "gold", "shine", n=6, k=3, s=(1, 1, .8))], -.12, .485, s*.49)
    M += [tube([(.84, .92, -.30), (1.14, .98, -.28), (1.14, .98, .28), (.84, .92, .30)], .032, "woodD", n=5, segs=6), pin((.70, .5, -.2), (.76, .0, -.2), .035, "woodD"), pin((.70, .5, .2), (.76, .0, .2), .035, "woodD")]
    return M + place(books(("rose", "yellow", "sky"), seed=3), .58, 1.12, .33, s=.95) + place(books(("mint", "coral"), seed=6), .24, 1.12, .35, s=.85) + place(small_pot(s=.62), -.64, 1.12, .34) + place(books(("lilac", "gold", "teal"), seed=5), -.45, 1.12, -.34)
def chair(col="mint"):
    """A café chair: a round cushion, four splayed legs, a heart as back; its front looks to +z."""
    H = heart(.27, 0, .72, 11); return [spin([(.20, .41), (.235, .45), (.18, .50), (0, .505)], col, n=8, crease=180)] + [pin((sx*.13, .43, sz*.12), (sx*.20, 0, sz*.19), .022, "white", 3) for sx in (-1, 1) for sz in (-1, 1)] + place(plate(H, -.03, .03, col), 0, 0, -.22, tilt=-10) + [pin((0, .44, -.18), (0, .60, -.225), .03, col, 4)]
def parasol(col="pink", h=2.45, r=1.42, n=8):
    """A parasol like a flower: every second field is white, a soft wave at the edge."""
    m = n*2; A = np.linspace(0, 2*pi, m + 1); prof = [(.03, h), (r*.62, h - .20), (r, h - .52)]
    G = np.array([[(sin(t)*q, y + (.0 if i % 2 == 0 else -.03*(q/r)), cos(t)*q) for i, t in enumerate(A)] for q, y in prof] + [[(sin(t)*r*.985, h - .52 - (.05 if i % 2 == 0 else .21), cos(t)*r*.985) for i, t in enumerate(A)]]); uv = np.array([[(i/2 + .5, j) for i in range(m + 1)] for j in range(4)]).reshape(-1, 2)
    up = [(sin(t)*.5, 1, cos(t)*.5) for _ in range(3) for t in A] + [(sin(t), .2, cos(t)) for t in A]; I = G[[0, 2, 3]]*(.985, 1, .985) - (0, .02, 0); I[-1] = G[-1]*(.985, 1, .985); return [sheet(G, col, "stripe", uv=uv, out=up), sheet(I, "pinkL" if col in ("pink", "rose", "coral") else "mintL", out=-np.array(up[m + 1:])), pin((0, .1, 0), (0, h, 0), .035, "white", 5), ball(.075, "gold", "shine", 0, h + .05, 0, 6, 3)]
def cup_(col="coral"): return [spin([(.05, .015), (.12, .10), (.10, .10), (.10, .085), (0, .085)], [col]*1 if False else col, "shine", 7, crease=30), disc(.10, .09, "wood", n=7), spin([(.06, .0), (.17, .014), (0, .020)], "white", n=8)]
def cafe_table(col="pink", chairs=(40, 220), cup_col="coral", cake=True):
    M = parasol(col) + [spin([(.36, 0), (.33, .07), (.08, .11), (.06, .66)], "white", n=7, crease=180), spin([(.10, .64), (.56, .67)], "white", n=12), spin([(.57, .67), (.575, .73)], col, n=12), disc(.575, .73, "white", n=12)]
    M += place(cup_(cup_col), .26, .735, .16) + place([spin([(.06, .0), (.18, .014), (0, .022)], "white", n=8)] + ([block([(0, .10), (.09, -.09), (-.09, -.09)], .02, .13, "pinkL", r=0, top="white"), ball(.034, "red", x=0, y=.155, z=-.03, n=5, k=3)] if cake else books(("teal", "yellow"), seed=2)), -.20, .735, .22, turn=-25)
    for a in chairs: M += place(chair(col), sin(rad(a))*.90, 0, cos(rad(a))*.90, turn=a + 180)
    return M
def picnic():
    """A cloth on the lawn: somebody has just been studying here."""
    M = [block(soft([(-1.0, .75), (1.0, .75), (1.0, -.75), (-1.0, -.75)], .1, 1), .0, .045, "coral", "check", r=0)]; B = [(x*.25, .19, z*.20) for x, z in ring_plan(1, 8)]
    M += place(books(("teal", "gold", "rose"), seed=4), -.55, .045, -.25) + place([q for s in (-1, 1) for q in plate([(s*x, y) for x, y in ((.01, -.17), (.34, -.14), (.34, .17), (.01, .15))], 0, .03, "white", back=False)], .12, .05, .2, turn=18, tilt=-90)
    M += place([spin([(.24, 0), (.31, .22), (.28, .20)], "woodL", "thatch", 9, sx=1.25), disc(.285, .20, "white", "check", 9), tube([(-.37, .2, 0), (-.25, .42, 0), (0, .50, 0), (.25, .42, 0), (.37, .2, 0)], .024, "woodL", n=4, segs=6, ends=False)], .55, .045, -.32, turn=20)
    return M + [ball(.075, "red", "shine", -.12, .11, -.34, 6, 4), ball(.075, "gold", "shine", .02, .11, -.45, 6, 4)] + place(cup_("sky"), -.40, .045, .38)

# ================================================================ flower beds: heaps of blossoms in front of a low hedge
def hedge(a0, a1, r, w=.30, h=.46, col="mint", seed=1, step=.55, S=((-1, 0), (-1.02, .55), (-.62, .95), (.0, 1.06), (.62, .95), (1.02, .55), (1, 0))):
    """A low trimmed hedge along a bow round the middle of the town, soft bumps on top; two round ends."""
    R = np.random.RandomState(seed); n = max(3, round(rad(a1 - a0)*r/step)); G, O = [], []
    for i in range(n + 1):
        e = min(i, n - i); k = [.35, .92][e] if e < 2 else 1; a = a0 + (a1 - a0)*i/n; q = 1 + .10*sin(i*2.1 + seed) + R.uniform(-.04, .04); row = []
        for x, y in S: X, Z = pol(a, r + x*w*k*(1 + .10*sin(i*1.7 + x))); row.append((X, y*h*k**.5*q, Z)); u, v_ = pol(a, x); O.append((u, y + .2, v_))
        G.append(row)
    m = sheet(G, col, "fluff", b=np.repeat(R.rand(n + 1)[:, None], len(S), 1), uv=np.zeros(((n + 1)*len(S), 2)), out=O); m["hold"][:] = .16; m["step"][:] = 99; return m
def carpet(a0, a1, r, cols, seed, w=.50, h=.30):
    """A low leafy bank full of open flowers, colours in groups that run into each other."""
    M = [hedge(a0, a1, r, w, h, "leaf2", seed, .75, S=((-1, 0), (-.80, .75), (0, 1.05), (.80, .75), (1, 0)))]; R = np.random.RandomState(seed); L = rad(a1 - a0)*r; n = round(L*5.6)
    for i in range(n):
        u = (i + .5)/n; q = (i*.6180 % 1)*1.7 - .85; a = a0 + (a1 - a0)*(.02 + .96*u); e = max(0, 1 - (min(u, 1 - u)*L/.40))*.4; x, z = pol(a, r + q*w*(1 - e)); y = h*(1.10 - .42*q*q)*(1 - e*.9); g = cols[int(u*L/1.15 + R.uniform(-.35, .35)) % len(cols)]; k = R.uniform(.135, .185)
        M.append(place(small_bloom(g, "gold" if g not in ("gold", "yellow") else "white"), x, y + .02, z, turn=a + (180 if q < 0 else 0) + R.uniform(-30, 30), tilt=-90 + abs(q)*42 + R.uniform(-8, 8), lean=R.uniform(0, 72), s=k))
    return M
def heap(c, r, col, blooms, seed, s=.12):
    """A round heap of one flower (hydrangea); single blossoms look out of it."""
    M = [fluffy([(c, r)], col, seed, 1, ground=.10)]; R = np.random.RandomState(seed); n = len(blooms)
    for i, b in enumerate(blooms): M += on_ball(small_bloom(b, "gold" if b != "gold" and b != "yellow" else "white"), c, r, 360*i/n + R.uniform(-20, 20) + seed*50, R.uniform(18, 62), s*R.uniform(.9, 1.15), .02)
    return M
BEDS = {0: ("rose", "white", "pink", "coral", "pinkL"), 1: ("gold", "white", "coral", "yellow", "peach"), 2: ("lilac", "white", "pink", "peri", "pinkL"), 3: ("sky", "white", "peri", "yellow", "lilac")}
GAPS = ((18.6, 54.4), (63.6, 80.2))      # between them people walk from the road to the benches (js/folk.js: 13.9 and 58.9 degrees in every quarter)
def steps():
    """Stepping stones through the beds, for people on the way to a bench."""
    M = []
    for q in range(4):
        for g in (13.9, 58.9):
            for k, r in enumerate((11.55, 12.45)): x, z = pol(q*90 + g + (.7 if k % 2 else -.6), r); M.append(place(block([(cx*.36*(1 + .12*sin(i*2.3 + k)), cz*.29*(1 + .12*cos(i*1.9 + k))) for i, (cx, cz) in enumerate(ring_plan(1, 9))], .0, .05, "warmstone", r=0), x, 0, z, turn=k*40 + q*17))
    return coarse(M)
# little plants, each one node at the origin and drawn many times like the trees (kind "tuft_..." in the list `trees` of plaza.json)
def blade(a, r0, h, lean_, w, col):
    """One leaf that grows out and bends over; seen from both sides (4 triangles)."""
    u, v = np.array((sin(a), 0, cos(a))), np.array((cos(a), 0, -sin(a))); b, m, t = u*r0, u*(r0 + lean_*.40) + (0, h*.60, 0), u*(r0 + lean_) + (0, h, 0)
    q = make([b, m - v*w, m + v*w, t], [u*.45 + (0, .9, 0)]*4, [(0, 2, 1), (1, 2, 3)], col, "leaf", b=[.1, .5, .5, .95], open_=True); w_ = dict(q); w_["t"] = q["t"][:, ::-1]; return [q, w_]
def flipped(m): q = dict(m); q["t"] = m["t"][:, ::-1]; return q      # the back of a leaf or petal, with the light of its front
def daisy(col, heart_="gold"):
    """A flower with five round petals, 2 units wide, looks to +z; its back is as bright as its front (23 triangles)."""
    A = [2*pi*i/5 for i in range(5)]; p = [(0, 0, .02)] + [(cos(a + k)*q, sin(a + k)*q, z) for a in A for k, q, z in ((-.50, .66, .10), (-.24, 1.0, .0), (.24, 1.0, .0), (.50, .66, .10))]; m = 5*4; n = [(x*.45, y*.45 + .1, 1) for x, y, _ in p]
    f = make(p, n, [(0, 1 + i, 1 + (i + 1) % m) for i in range(m) if i % 4 != 3], col, open_=True); b = flipped(make([(0, 0, -.12)] + [(cos(a)*.98, sin(a)*.98, -.02) for a in A], [(cos(a)*.4, sin(a)*.4 + .1, 1) for a in [0] + A], [(0, 1 + i, 1 + (i + 1) % 5) for i in range(5)], col, open_=True))
    h = make([(cos(a)*.34, sin(a)*.34, .13) for a in (0, pi/2, pi, pi*1.5)], [(0, .1, 1)]*4, [(0, 1, 2), (0, 2, 3)], heart_, open_=True); return [f, b, h]
def tulip(col, tip):
    """A closed, plump cup .22 high, its foot at the origin; soft points, a lighter inside: 36 triangles."""
    n = 6; A = [2*pi*i/n for i in range(n)]; ring = lambda q, y: [(sin(a)*q, y, cos(a)*q) for a in A]; p = [(0, 0, 0)] + ring(.078, .045) + ring(.098, .115) + [(sin(a)*(.070 if i % 2 else .066), .222 if i % 2 else .188, cos(a)*(.070 if i % 2 else .066)) for i, a in enumerate(A)]; nn = [(0, -1, 0)] + [(sin(a), -.3, cos(a)) for a in A] + [(sin(a), .15, cos(a)) for a in A] + [(sin(a), .5, cos(a)) for a in A]
    t = [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)] + [q for k in (0, n) for i in range(n) for a, b in [(1 + k + i, 1 + k + (i + 1) % n)] for q in ((a, b, b + n), (a, b + n, a + n))]; M = [make(p, nn, t, col, open_=True)]
    return M + [make([(0, .15, 0)] + p[2*n + 1:], [(0, 1, 0)]*(n + 1), [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)], tip, open_=True)]
def stem(a, b, col="leafD"):
    a, b = np.array(a, float), np.array(b, float); d = np.array((.011, 0, .011)); q = make([a - d, a + d, b], [(1, .4, -1)]*3, [(0, 1, 2)], col, open_=True); w_ = dict(q); w_["t"] = q["t"][:, ::-1]; return [q, w_]
def tuft(F, seed, leaves_=6, green=("leaf2", "leaf1"), kind="daisy"):
    """A plant with standing flowers of two sizes: F = [(colour, heart or tip, distance from the middle, height, size), ...]"""
    R = np.random.RandomState(seed); M = []
    for i in range(leaves_): a = 2*pi*i/leaves_ + R.uniform(-.25, .25); M += blade(a, .03, R.uniform(.17, .27), R.uniform(.17, .27), .050, green[i % 2])
    for i, (c, c2, r, h, s_) in enumerate(F):
        a = i*2.4 + seed; p = np.array((sin(a)*r, h, cos(a)*r)); foot = (p[0]*.25, 0, p[2]*.25); out_ = min(62, 28 + r*150)       # the outer ones look outward
        if kind == "tulip": M += stem(foot, p + (0, .02, 0)) + place(tulip(c, c2), *p, turn=math.degrees(a), tilt=out_*.35, s=s_)
        else: M += stem(foot, p - (0, .01, 0)) + place(daisy(c, c2), *p, turn=math.degrees(a), tilt=out_ - 90, s=s_)
    return M
def tuft_pink(): return tuft([("rose", "gold", .03, .45, .145), ("pinkL", "gold", .19, .35, .135), ("white", "gold", .21, .30, .125), ("pink", "yellow", .23, .24, .13), ("white", "gold", .31, .16, .09)], 3)
def tuft_sky(): return tuft([("peri", "yellow", .03, .44, .14), ("white", "gold", .19, .34, .13), ("sky", "yellow", .21, .29, .135), ("lilac", "gold", .23, .24, .13), ("sky", "white", .31, .16, .09)], 5)
def tuft_tulip(): return tuft([("coral", "peach", .04, .40, 1.30), ("yellow", "gold", .17, .30, 1.15), ("rose", "pink", .20, .25, 1.10), ("gold", "yellow", .22, .17, .92)], 8, 6, ("mint", "leaf1"), "tulip")
def tuft_bush():
    """A little round bush: three soft balls, some white blossoms."""
    B = [((0, .27, 0), (.42, .37, .40), 1), ((-.31, .16, .10), (.27, .24, .26), 0), ((.30, .17, -.08), (.28, .24, .27), 0)]; M = [leaves(B, "leaf1", 6, ((0, .15, 0), (.6, .5, .5)), ground=-.03)]
    for i, (j, a, e, k) in enumerate(((0, 30, 50, .085), (0, 170, 40, .08), (0, 285, 45, .08), (0, 100, 72, .07))): M += on_ball(small_bloom(("white", "yellow")[i % 2], ("gold", "white")[i % 2]), B[j][0], B[j][1], a, e, k, .02)
    return M
def tuft_grass():
    R = np.random.RandomState(2); M = []
    for i in range(7): M += blade(i*2.4, .05 + .05*(i % 3), R.uniform(.18, .34), R.uniform(.08, .18), .030, ("leaf1", "leaf2", "leaf3")[i % 3])
    return M
def tuft_petals():
    """Petals the wind has laid on the ground, in a loose bow."""
    R = np.random.RandomState(12); M = []
    for i in range(11): a, r = R.uniform(0, 6.28), R.uniform(.15, 1.0); s_ = R.uniform(.055, .085); x, z = sin(a)*r, cos(a)*r*.55; b = R.uniform(0, 6.28); M.append(make([(x + cos(b + t)*s_*q, .022, z + sin(b + t)*s_*q) for t, q in ((0, 1.0), (1.05, .75), (2.45, .80), (3.83, .80), (5.23, .75))], [(0, 1, 0)]*5, [(0, 1, 2), (0, 2, 3), (0, 3, 4)], ("blossom", "blossom", "pinkL")[i % 3], open_=True))
    return M
TUFTS = {"tuft_pink": tuft_pink, "tuft_sky": tuft_sky, "tuft_tulip": tuft_tulip, "tuft_bush": tuft_bush, "tuft_grass": tuft_grass, "tuft_petals": tuft_petals}
def meadow(T):
    """Where the little plants stand: beds between square and road, feet of the houses, edges of the ways, petals under the cherries. Adds to the list of the trees."""
    R = np.random.RandomState(4); put = lambda x, z, s_, k: T.append([round(float(x), 2), round(float(z), 2), round(float(s_), 2), round(float(R.uniform(0, 6.28)), 2), k]); main = ("tuft_pink", "tuft_tulip", "tuft_sky", "tuft_sky"); other = ("tuft_tulip", "tuft_pink", "tuft_pink", "tuft_tulip")
    for q in range(4):
        for a0, a1 in GAPS:
            L = rad(a1 - a0)*12.1; n = round(L/.92); b0 = q*90 + a0
            for i in range(n + 1):       # behind: bushes at both ends and in between, tall flowers beside them
                a = b0 + (a1 - a0)*i/n; end = i in (0, n); b = end or i % 3 == 1 and 1 < i < n - 1; put(*pol(a, (12.25 if end else 12.62) + R.uniform(-.05, .05)), (.86 if end else R.uniform(1.0, 1.2)) if b else R.uniform(1.25, 1.45), "tuft_bush" if b else (main if i % 2 else other)[q])
            n = round(L/.76)
            for i in range(n):       # in front: low ones in groups of a colour
                u = (i + .5)/n; e = min(u, 1 - u)*L; k = main[q] if int(u*L/1.7 + q*.5) % 2 == 0 else other[q]; put(*pol(b0 + (a1 - a0)*u, 11.72 + (.18 if e < .5 else 0) + (.16 if i % 2 else -.10)), R.uniform(.82, 1.08), "tuft_grass" if i % 6 == 4 else k)
    for j, s in enumerate(OLD["slots"]):       # left and right of every door, where the way arrives
        c, d = cos(s["ry"]), sin(s["ry"]); k1, k2 = main[j % 4], other[(j + 1) % 4]
        for q in (-1, 1):
            for lx, lz, k, z_ in ((2.20, .55, k1, 1.25), (2.62, .25, "tuft_bush", .8), (1.95, 1.25, k2, .95), (1.62, 2.1, "tuft_grass", 1.1)):
                x, z = q*(lx + R.uniform(-.06, .06)), s["front"] + lz; put(s["x"] + x*c + z*d, s["z"] - x*d + z*c, z_, k)
    s = next(s for s in OLD["slots"] if s["name"] == "library"); c, d = cos(s["ry"]), sin(s["ry"])
    for u, v, z_, k in ((-6.9, 4.7, 1.9, "tuft_bush"), (6.9, 4.6, 1.8, "tuft_bush"), (-7.6, 5.5, 1.3, "tuft_bush"), (7.6, 5.4, 1.4, "tuft_bush"), (-6.7, 5.7, 1.2, "tuft_pink"), (6.9, 5.7, 1.2, "tuft_tulip"), (4.2, 5.2, 1.5, "tuft_bush"), (-4.2, 5.2, 1.5, "tuft_bush")): put(s["x"] + u*c + v*d, s["z"] - u*d + v*c, z_, k)
    for k in range(12):       # the round corners of the lawns
        for q in (-1, 1): put(*pol(30*k + 15 + q*(4.6 + R.uniform(-.8, .8)), 17.75 + R.uniform(0, .3)), R.uniform(.95, 1.2), ("tuft_grass", main[k % 4])[(k + (q > 0)) % 2]); put(*pol(30*k + 15 + q*8.0, R.uniform(19.6, 21.5)), 1.1, "tuft_grass")
    for a, r, s_, kind in NEAR:
        if kind == "tree_c" and r < 30: x, z = pol(a, r); [put(x + dx, z + dz, 1.5, "tuft_petals") for dx, dz in ((.6, 1.1), (-1.0, .3))]
    for a, r in ((20, 14.6), (100, 15.4), (112, 8.2), (292, 14.4), (300, 15.8), (262, 7.8), (200, 14.9), (340, 7.0), (75, 6.4), (18, 6.9)): put(*pol(a, r), 1.3, "tuft_petals")
    return T

# ================================================================ the gate to My Home: a round bow of roses with a little house on it
def mini_house(w=1.7, d=1.5, y=1.1, h=1.25, roof="coral", wall="cream", door_="teal", trim="white", over=.24, front=.2, chimney=1, n=3, lit=True, windows=True, heart_=False, pat="tiles", swing=1.34):
    """A tiny house with a bent roof for places far from the eye (about 150 triangles); door to +z, windows on all sides."""
    W = w/2 + over; f = slope(W, y + h, y - .06, swing); D = d/2 + front; X = np.linspace(0, W, n + 1); H = f(X); M = []; hw = w/2; e = float(f(hw)) - .05; top = [(hw*k/2, float(f(hw*k/2)) - .05) for k in (1, 0, -1)]; P = [(-hw, 0), (hw, 0), (hw, e)] + top + [(-hw, e)]
    for s in (0, 180): M += bright(place(decal(P, d/2, wall, "plaster"), turn=s) + place(decal([(-d/2, 0), (d/2, 0), (d/2, e), (-d/2, e)], hw, wall, "plaster"), turn=s + 90), .9)
    L = np.concatenate([[0], np.cumsum(np.hypot(np.diff(X), np.diff(H)))]); t = .11
    for q in (-1, 1):
        dx, dy = np.gradient(X), np.gradient(H); l = np.hypot(dx, dy); N = np.stack([-dy/l*q, dx/l, 0*dx], 1); G = np.array([[(q*x, v, z) for z in (D, -D)] for x, v in zip(X, H)]); M.append(make(G.reshape(-1, 3), np.repeat(N, 2, 0), [r for i in range(n) for r in ((2*i, 2*i + 1, 2*i + 3), (2*i, 2*i + 3, 2*i + 2))], roof, pat, uv=[(z, a) for a in L for z in (D, -D)], step=99))
        M.append(make((G - (0, t, 0)).reshape(-1, 3), np.repeat(-N, 2, 0), [r for i in range(n) for r in ((2*i, 2*i + 1, 2*i + 3), (2*i, 2*i + 3, 2*i + 2))], trim, step=99)); M.append(make([(q*W, H[-1], D), (q*W, H[-1], -D), (q*W, H[-1] - t, D), (q*W, H[-1] - t, -D)], [(q, 0, 0)]*4, [(0, 1, 3), (0, 3, 2)], trim, step=99))
    B = np.concatenate([-X[::-1], X[1:]]); V = np.concatenate([H[::-1], H[1:]]); Z = [(b, v + .02) for b, v in zip(B, V)] + [(b*.97, v - t - .04) for b, v in zip(B[::-1], V[::-1])]
    for s in (0, 180): M += place(decal(Z, D + .012, trim), turn=s)
    M.append(pin((0, y + h + .02, D + .03), (0, y + h + .02, -D - .03), .055, roof, 5))
    win = lambda x, v, ww, hh, z, turn: place(decal(rect(ww + .10, hh + .10, x, v - .05), z + .012, trim) + [pane(rect(ww, hh, x, v), z + .024, "glass")] + decal(rect(.035, hh, x, v), z + .034, trim) + decal(rect(ww, .035, x, v + hh/2), z + .034, trim), turn=turn)
    M += decal(arch(.46*w/1.7 + .10, .86*y/1.1 + .05, -.0 if heart_ else -w*.20, 0, 5), d/2 + .012, trim) + decal(arch(.46*w/1.7, .86*y/1.1, -.0 if heart_ else -w*.20, 0, 5), d/2 + .024, door_)
    if windows: M += win(w*.22, y*.42, w*.25, y*.42, d/2, 0) + win(-w*.2, y*.40, w*.24, y*.44, d/2, 180) + win(w*.2, y*.40, w*.24, y*.44, d/2, 180) + win(0, y*.40, d*.30, y*.44, hw, 90) + win(0, y*.40, d*.30, y*.44, hw, 270)
    for s in (0, 180): M += place(decal(circle(.17*w/1.7 + .05, 0, y + h*.34, 9), d/2 + .012, trim) + [pane(circle(.17*w/1.7, 0, y + h*.34, 9), d/2 + .024, "glass")], turn=s)
    if chimney: M += [bar(.24, h*.75, .24, "brick", chimney*hw*.55, y + h*.35, -d*.18, "brick"), bar(.32, .08, .32, trim, chimney*hw*.55, y + h*1.08, -d*.18, under=True)]
    return M
def bough(P, R_, col, seed=1, n=26, k=8, long=3):
    """A thick garland of leaves along points: one skin with lumps."""
    R = np.random.RandomState(seed); C = curve(P, n); T = nrm(np.gradient(C, axis=0)); G, O = [], []
    for i in range(n + 1):
        t = T[i]; z = np.array((0, 0, 1.0)); u = nrm(np.cross(t, z)); e = min(i, n - i); r = np.interp(i/n, np.linspace(0, 1, len(R_)), R_)*([.45, .9][e] if e < 2 else 1)*(1 + .08*(-1)**i*(1 if i % 5 else .3)); row = []
        for j in range(k): a = 2*pi*j/k + (pi/k)*(i % 2); d = u*cos(a) + z*sin(a); row.append(C[i] + d*r*(1 + R.uniform(-.09, .09))); O.append(d)
        G.append(row)
    m = sheet(G, col, "fluff", b=np.repeat(R.rand(n + 1)[:, None], k, 1), uv=np.zeros(((n + 1)*k, 2)), out=O, close=True); m["hold"][:] = .2; m["step"][:] = 99; return m, C
def gate():
    """Two white pillars with lanterns, a bow of leaves and roses between them, a little house with a warm window on top."""
    M = []; R = 2.40; Y = 2.10; H_ = Y + .25
    for s in (-1, 1):
        M += [box(.74, .16, .74, "stone", x=s*R, r=.04), bar(.52, .86, .52, "white", s*R, .14, 0, "stone"), box(.66, .12, .66, "white", x=s*R, y=.98, r=.04, under=True)]
        for z in (-1, 1): M += place([spin([(.0, -.02), (.09, .0), (.11, .13), (.09, .25)], "lamp", "lamp", 7, crease=180), spin([(.0, .24), (.15, .24)], "navyD", n=6), spin([(.15, .24), (.05, .33), (0, .38)], "navy", "shine", 6, crease=180), pin((0, .30, 0), (0, .30, -z*.30), .018, "navy", 3)], s*R, 1.42, z*.56)
    P = [(R, 1.05, 0), (R*1.01, 1.7, 0)] + [(R*cos(rad(t)), H_ + R*.93*sin(rad(t)), .0) for t in np.linspace(0, 180, 9)] + [(-R*1.01, 1.7, 0), (-R, 1.05, 0)]
    B, C = bough(P, (.36, .38, .40, .44, .52, .56, .52, .44, .40, .38, .36), "leaf1", 5, 34, 8); M += [B, dabs(B, 42, .23, "leaf1", 4, 1.5, 44)]
    K = [("pink", "rose", "pinkL"), ("rose", "red", "pink"), ("pinkL", "pink", "white"), ("white", "peach", "white"), ("coral", "coralD", "peach")]; RR = np.random.RandomState(3); used = []; n = 0
    for i in RR.permutation(len(B["p"])):       # roses all over the bow, close together at its top
        p, q = B["p"][i], B["n"][i]; big = (.27, .20, .15)[n % 3]
        if abs(q[2]) < .35 or p[1] < 1.3 or any(np.linalg.norm(p - u) < (big + v)*.98 for u, v in used): continue
        used.append((p, big)); M.append(place(rose(*K[(n*2 + n//3) % 5]), *(p + q*.03), turn=math.degrees(math.atan2(q[0], q[2])), tilt=-math.degrees(math.asin(np.clip(q[1], -1, 1))), lean=n*40, s=big)); n += 1
        if n == 36: break
    top = H_ + R*.93 + .36; M += [box(1.50, .12, 1.02, "white", y=top, r=.04, under=True)] + place(mini_house(1.16, .74, .66, .92, "coral", "cream", "teal", over=.24, front=.17, heart_=True, windows=False, n=4), 0, top + .12, 0) + place([m for t in (0, 180) for x in ((-.36, .36) if t == 0 else (-.27, .27)) for m in place(decal(arch(.27, .40, 0, -.03, 4), 0, "white") + [pane(arch(.20, .33, 0, .0, 4), .012)], x, .26, .40, turn=0) if t == 0] + place([m for x in (-.27, .27) for m in place(decal(arch(.27, .40, 0, -.03, 4), 0, "white") + [pane(arch(.20, .33, 0, .0, 4), .012)], x, .26, .40)], turn=180) + [pane(circle(.075, 0, .50, 8), .41)], 0, top + .12, 0) + place(puff(.22, .09, soft_=1, rows=((1, 0), (.72, .8))), 0, top + 1.98, 0) + [pin((0, top + 1.70, 0), (0, top + 1.95, 0), .025, "gold", 4)]
    for s in (-1, 1):       # low white fences, bushes and roses on both sides
        c, r = (s*.60, top + .26, .0), (.13, .19, .30); M += [fluffy([(c, r)], "leaf2", 3, 0)] + [m for z in (0, 180) for m in on_ball(rose(*K[1 if s > 0 else 0]), c, r, z + 20*s, 25, .10)]
        X = [((s*(R + .10), .20, .42), (.36, .34, .30)), ((s*(R + .55), .24, .06), (.42, .40, .40)), ((s*(R + .05), .18, -.44), (.36, .32, .30))]; M += [fluffy(X, "mint", 5 + s, 1, ground=.0)]
        for i, (j, a, e, k) in enumerate(((0, 10, 35, .16), (1, 60, 50, .18), (1, 20, 15, .13), (1, 170, 30, .16), (2, 180, 35, .15), (0, -30, 10, .12))): M += on_ball(rose(*K[(i + s) % 5]), *X[j], a*s, e, k, .02)
        M += [q for i in range(5) for q in place(plate([(-.075, 0), (.075, 0), (.075, .56 + .05*sin(i*1.3)), (0, .68 + .05*sin(i*1.3)), (-.075, .56 + .05*sin(i*1.3))], -.02, .02, "white"), s*(R + 1.02 + i*.23), 0, 0)] + [bar(1.20, .07, .035, "white", s*(R + 1.42), v, 0, under=True) for v in (.16, .40)]
    return M, top

# ================================================================ the pond: a bow bridge, lilies, two ducks, a frog
POND = pol(345, 22.0)
def pond_edge(t, d=0.0): return (2.32 + .22*cos(2*t + .5) + .16*cos(3*t - .8) + d)
def pond():
    """-> (things, water); its middle at (0, 0, 0)."""
    R = np.random.RandomState(4); M, W = [], []; n = 22; A = np.linspace(0, 2*pi, n, endpoint=False); W.append(make([(0, .06, 0)] + [(sin(t)*pond_edge(t, .12), .06, cos(t)*pond_edge(t, .12)) for t in A], [(0, 1, 0)]*(n + 1), [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)], "water", "water", uv=[(0, 0)] + [(sin(t)*2.3, cos(t)*2.3) for t in A]))
    V, T = ico(0); T = [t for t in T if V[list(t)][:, 1].max() > -.45]; t = 0
    while t < 2*pi - .10:       # plump stones of three sizes
        k = R.choice([.20, .27, .34]); r = pond_edge(t, .16 + k*.25); q = V @ turn_matrix(R.uniform(0, 360)).T; s = np.array((k*1.15, k*.72, k)); M.append(make(q*s + (sin(t)*r, k*.18, cos(t)*r), q/s, T, ["stone", "warmstone", "stoneD"][R.randint(3)], uv=np.zeros((len(V), 2)))); t += (k*1.72)/r
    # the bridge: planks on a bow, white rails, round lights on its four posts
    def arc_(x): return .10 + .74*(1 - (x/2.75)**2)
    X = np.linspace(-2.75, 2.75, 11); B = [sheet([[(x, arc_(x), z) for z in (-.52, .52)] for x in X], "woodL", "planks", uv=[(x, z) for x in X for z in (0, 1)]), sheet([[(x, arc_(x) - .10, z) for z in (-.52, .52)] for x in X], "wood", out=(0, -1, 0))]
    for s in (-1, 1):
        B += [sheet([[(x, arc_(x) + a, s*.52) for a in (-.16, .04)] for x in X], "white", out=(0, 0, s)), sheet([[(x, arc_(x) + a, s*.46) for a in (-.02, .04)] for x in X], "white", out=(0, 0, -s)), sheet([[(x, arc_(x) + .04, z) for z in (s*.46, s*.52)] for x in X], "white")]
        B += [tube([(x, arc_(x) + .52, s*.49) for x in np.linspace(-2.45, 2.45, 9)], .042, "white", n=5, segs=8, ends=False)] + [pin((x, arc_(x), s*.49), (x, arc_(x) + .52, s*.49), .030, "white", 4) for x in (-1.55, -.78, 0, .78, 1.55)]
        for e in (-1, 1): B += [spin([(.075, 0), (.065, .80)], "white", n=5, x=e*2.48, y=.02, z=s*.49), ball(.11, "lamp", "lamp", e*2.48, .90, s*.49, 6, 3), spin([(.09, .80), (.0, .81)], "gold", n=5, x=e*2.48, z=s*.49)]
    M += place(B, .05, 0, -.45, turn=-16)
    # lilies
    for i, (x, z, k) in enumerate(((-1.25, 1.05, .34), (-.70, 1.45, .27), (-1.65, .55, .24), (1.20, 1.15, .30), (1.62, .72, .22), (.72, -1.62, .30), (.25, -1.95, .22), (-.95, -1.55, .26))): a = np.linspace(.35, 2*pi - .10, 8) + i*1.3; M.append(make([(x, .078, z)] + [(x + sin(q)*k, .078 + .012*(j % 2), z + cos(q)*k) for j, q in enumerate(a)], [(0, 1, 0)]*9, [(0, 1 + j, 2 + j) for j in range(7)], ["leafD", "mint"][i % 2]))
    for x, z, s, c in ((-1.22, 1.03, .20, "pink"), (1.18, 1.14, .17, "white"), (.72, -1.60, .18, "pink"), (-1.62, .55, .12, "white")): M += place([bloom(c, 6), *place([bloom(c, 5)], 0, 0, .10, lean=30, s=.66)], x, .11, z, tilt=-90, turn=20, s=s)
    M += place(duck("white", "white"), .15, .06, 1.05, turn=-24) + place(duck("yellow", "gold", .72), -.52, .06, .72, turn=-8)
    # a frog on a leaf, reeds and flowers at the bank
    M += place([ball(.12, "leaf2", x=0, y=.075, z=0, n=8, k=4, s=(1.05, .72, 1), low=-30)] + [q for s in (-1, 1) for q in (ball(.038, "leaf2", x=s*.055, y=.150, z=.055, n=6, k=3), ball(.022, "ink", x=s*.057, y=.158, z=.082, n=4, k=2), ball(.05, "mint", x=s*.115, y=.03, z=.02, n=6, k=2, s=(.7, .8, 1.5), low=0))] + decal([(.055*cos(q), .03*sin(q) + .062) for q in np.linspace(pi*1.08, pi*1.92, 5)], .118, "ink"), 1.20, .085, 1.36, turn=-18, s=1.1) if False else []
    for i, (t, k) in enumerate(((3.55, 1.0), (3.72, .82), (3.90, 1.08), (4.05, .74), (.98, .80), (1.12, .95))):
        r = pond_edge(t, .02); x, z = sin(t)*r, cos(t)*r; h = 1.02*k; M += [pin((x, .0, z), (x + .05*sin(i*2), h, z + .04), .012, "leafD", 3), spin([(.02, h - .16), (.042, h - .12), (.042, h + .06), (.0, h + .10)], "wood", n=5, x=x + .05*sin(i*2), z=z + .04)]
        for j in range(2): a = i*1.7 + j*2.6; u = np.array((sin(a), 0, cos(a))); M += both_sides(make([(x + .05*cos(a), 0, z - .05*sin(a)), (x - .05*cos(a), 0, z + .05*sin(a)), *[(x + u[0]*.18*k, h*.72, z + u[2]*.18*k)], ], [(u[0], .3, u[2])]*3, [(0, 1, 2)], "mint"))
    for i, (t, c, f) in enumerate(((5.15, "mint", ("yellow", "white")), (.35, "leaf2", ("lilac", "white")))): r = pond_edge(t, .52); x, z = sin(t)*r, cos(t)*r; rr = (.40, .34, .36); M += [fluffy([((x, .17, z), rr), ((x + .30*cos(t), .12, z - .30*sin(t)), (.28, .24, .27))], c, 20 + i, 1, ground=0)] + [q for j in range(4) for q in on_ball(small_bloom(f[j % 2]), (x, .17, z), rr, 90*j + 20, 40, .11, .02)]
    return M, W

# ================================================================ trees: each one node at the origin, drawn many times by the app
def leaves(B, col, seed=1, whole=None, own=.68, bump=.05, ground=None):
    """fluffy() with a fineness of its own for every ball: B = [(middle, size, sub, colour or None), ...]"""
    R = np.random.RandomState(seed); M = []; B = [(np.array(c, float), np.ones(3)*np.asarray(r, float), k[0] if k else 1, k[1] if len(k) > 1 else None) for c, r, *k in B]
    for i, (c, r, sub, cc) in enumerate(B):
        V, T = ico(sub); Q = np.linalg.qr(R.normal(size=(3, 3)))[0]; u = V @ Q.T; f = 1 + bump*(np.sin(u[:, 0]*5 + R.uniform(0, 6)) + np.sin(u[:, 1]*6 + R.uniform(0, 6)) + np.sin(u[:, 2]*5 + R.uniform(0, 6)))/1.7; P = c + u*r*f[:, None]; inside = np.zeros(len(P), bool)
        for j, (d, q, *_) in enumerate(B):
            if j != i: inside |= (((P - d)/(q*.95))**2).sum(1) < 1
        if ground is not None: inside |= P[:, 1] < ground
        t = T[~inside[T].all(1)]; use = np.unique(t)
        if not len(use): continue
        k = np.full(len(P), -1); k[use] = np.arange(len(use)); p, n = P[use], nrm(u/r)[use]; n = nrm(n*own + nrm((p - np.array(whole[0]))/np.array(whole[1]))*(1 - own)) if whole else n; M.append(make(p, n, k[t], cc or col, "fluff", R.rand(), uv=np.zeros((len(p), 2)), step=99, hold=.16))
    return join(M)
def roots(h, r0, r1, bend=.0, n=7, foot=1.9):
    """A trunk that grows out of the ground with a swing."""
    T = np.linspace(0, 1, 5); P = [(bend*sin(t*pi), h*t, 0) for t in T]; return [tube(P, [r0*foot, r0*1.12, r0*.92, r0*.8, r1], "bark", n=n, segs=5, ends=False)]
def tree_a():
    """round: a summer cloud on a sturdy trunk"""
    B = [((0, 2.95, 0), (1.12, .98, 1.08), 2), ((-1.02, 2.34, .22), (.74, .62, .72), 2), ((1.04, 2.42, .12), (.74, .62, .72), 2), ((.12, 2.16, .92), (.74, .56, .60), 1), ((-.10, 2.24, -.92), (.76, .58, .62), 1), ((-.62, 3.40, .20), (.64, .56, .62), 1), ((.62, 3.46, -.12), (.64, .54, .62), 1), ((.06, 3.86, .04), (.60, .46, .56), 1)]
    m = leaves(B, "leaf1", 5, ((0, 2.7, 0), (1.6, 1.4, 1.5)))
    return roots(2.4, .20, .13, .05) + [pin((.03, 1.25, 0), (.78, 2.2, .10), .085, "bark", 5), pin((.0, 1.15, 0), (-.74, 2.1, .16), .080, "bark", 5), m, dabs(m, 22, .17, "leaf1", 3, 2.0)]
def tree_b():
    """tall: one long cloud with smaller ones climbing round it"""
    B = [((0, 2.85, 0), (.88, 1.78, .86), 2), ((.10, 3.85, .16), (.50, .62, .48), 1), ((.56, 1.72, .26), (.70, .62, .64), 1), ((-.58, 1.96, .10), (.64, .64, .62), 1), ((.02, 1.66, -.58), (.66, .56, .58), 1), ((-.10, 1.52, .62), (.58, .46, .50), 1), ((.52, 2.82, -.22), (.56, .60, .56), 1), ((-.44, 3.10, .36), (.52, .58, .50), 1), ((.34, 2.44, .62), (.46, .48, .42), 1), ((-.42, 2.90, -.50), (.48, .56, .46), 1)]
    m = leaves(B, "leaf2", 9, ((0, 2.7, 0), (1.2, 2.1, 1.2))); return roots(1.5, .19, .15, .03) + [m, dabs(m, 26, .16, "leaf2", 5, 2.0)]
def tree_c():
    """wide: a cherry in blossom, long arms, flat clouds; single petals leave it"""
    B = [((.05, 3.02, 0), (1.10, .72, 1.04), 2), ((-1.26, 2.56, .16), (.84, .54, .78), 1), ((1.32, 2.68, .05), (.86, .54, .78), 2), ((.30, 2.40, 1.04), (.80, .48, .66), 1), ((-.24, 2.52, -1.06), (.84, .50, .68), 1), ((-.74, 3.24, -.14), (.72, .52, .68), 1), ((.76, 3.30, .20), (.70, .50, .66), 1), ((-.78, 2.28, .82), (.54, .36, .50), 1), ((1.02, 2.36, -.76), (.56, .36, .52), 1)]
    m = leaves(B, "blossom", 7, ((0, 2.6, 0), (2.0, 1.2, 1.6)))
    return [tube([(.0, 0, 0), (.10, .55, 0), (-.04, 1.20, .02), (.06, 2.4, 0)], [.34, .20, .17, .10], "bark", n=7, segs=6, ends=False), tube([(-.02, 1.1, 0), (-.52, 1.62, .06), (-1.15, 2.3, .14)], [.11, .09, .06], "bark", n=5, segs=3, ends=False), tube([(0, 1.25, 0), (.62, 1.72, .02), (1.2, 2.4, .04)], [.11, .09, .06], "bark", n=5, segs=3, ends=False), m, dabs(m, 26, .17, "blossom", 3, 2.0)]
def tree_far():
    return [spin([(.24, 0), (.13, .4), (.11, 1.6)], "bark", n=5, crease=180), leaves([((0, 2.30, 0), (1.06, .98, 1.04), 1), ((-.66, 1.86, .24), (.66, .54, .64), 1), ((.62, 2.02, -.10), (.68, .58, .66), 1), ((.02, 3.02, .04), (.66, .56, .64), 1)], "leaf1", 2, ((0, 2.1, 0), (1.4, 1.4, 1.4)))]
def tree_pine():
    """three skirts with a soft wave at the hem"""
    M = [spin([(.20, 0), (.13, .9)], "bark", n=5, crease=180)]; n = 12
    for y0, y1, r, a in ((.62, 2.0, 1.08, 0), (1.42, 2.75, .86, .3), (2.18, 3.62, .62, .1)):
        G = [[(sin(t + a)*q*(1 + (.07 if i % 2 else -.07)*k), y + (.09 if i % 2 else 0)*k, cos(t + a)*q*(1 + (.07 if i % 2 else -.07)*k)) for i, t in enumerate(np.linspace(0, 2*pi, n, endpoint=False))] for q, y, k in ((r, y0, 1), (r*.52, y0 + (y1 - y0)*.42, 0), (.02, y1, 0))]
        m = sheet(G, "leaf3", "fluff", b=np.full(3*n, .5), uv=np.zeros((3*n, 2)), out=[(x, r*.7, z) for row in G for x, _, z in row], close=True); m["hold"][:] = .2; m["step"][:] = 99; M.append(m)
    return M

# ================================================================ the railway round the town
TR = 44.0; RAIL = .30       # the top of the rails: the wheels of the train stand on it
def coarse(M):
    for m in flatten(M): m["step"][:] = 99
    return M
def arc(a0, a1, n, rows, col, pat="plain", up=None, su=1.0, sv=1.0, mid=None):
    """A band round the middle of the town: rows = [(radius, height), ...] from inside to outside; pattern laid along it."""
    A = np.linspace(a0, a1, n + 1); L = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(np.array(rows, float), axis=0).T))]); G = [[(*pol(a, r)[:1], y, pol(a, r)[1]) for a in A] for r, y in rows]; O = [(0, 1, 0) if up is None else (sin(rad(a))*up[0], up[1], cos(rad(a))*up[0]) for _ in rows for a in A]
    m = sheet(G, col, pat, uv=[(rad(a)*(mid or rows[0][0])*su, l*sv) for l in L for a in A], out=O); m["step"][:] = 99; return m
def country_road(a, r0, r1, w=1.5, bend=5.0, n=12, y=.055):
    """A sandy way that swings out into the country."""
    T = np.linspace(0, 1, n + 1); C = np.array([pol(a + bend*sin(t*pi*1.2)*t, r0 + (r1 - r0)*t) for t in T]); D = nrm(np.gradient(C, axis=0)); N = np.stack([D[:, 1], -D[:, 0]], 1); W = [w*(1 + .10*sin(i*2.3)) for i in range(n + 1)]
    G = [[(c[0] + q*k*s[0], y, c[1] + q*k*s[1]) for q in (-1, 0, 1)] for c, s, k in zip(C, N, W)]; m = sheet(G, "sand", "flag", uv=[(p[0]*.8, p[2]*.8) for r in G for p in r], out=(0, 1, 0)); m["step"][:] = 99; m["hold"][:] = 1; return m, C
CROSS = (135, 225)
def crossing():
    """Wooden deck over the rails, an arm on each side that stands open, a yellow board with a crossed pair of boards, two red lamps. x along the track, +z outward; origin on the ring of the rails."""
    M = [bar(3.6, .06, 1.16, "woodL", 0, .235, 0, "boards"), bar(3.6, .18, .70, "woodL", 0, .115, 1.22, "boards"), bar(3.6, .18, .70, "woodL", 0, .115, -1.22, "boards")]
    for s in (0, 180):
        P = [box(.42, .30, .42, "stone", r=.04), spin([(.065, .3), (.055, 2.55)], "white", n=6), ball(.09, "gold", "shine", 0, 2.6, 0, 6, 3)]
        P += place([q for l in (38, -38) for q in place(plate(rect(1.05, .19, 0, -.095), -.02 + (l < 0)*.03, .02 + (l < 0)*.03, "yellow"), lean=l)], 0, 2.10, .09)
        for x in (-.27, .27): P += [place(spin([(0, 0), (.15, .0), (.15, .03), (.10, .10), (0, .11)], "navy", n=8), x, 1.50, .05, tilt=90), *place(decal(circle(.085, n=9), .165, "red", "lamp"), x, 1.50, .0), pin((0, 1.5, .03), (x, 1.5, .06), .03, "navy", 4)]
        G = [place(bar(.36, .05, .09, "red" if i % 2 == 0 else "white", .30 + .36*i, -.025, 0, under=True)) for i in range(7)] + [ball(.10, "gold", "shine", 2.72, 0, 0, 6, 3), bar(.30, .24, .16, "navy", -.24, -.12, 0, under=True)]
        P += place(place(G, lean=68), .0, 1.02, -.13); M += place(place(P, 2.35, 0, 0), 0, 0, 0) if False else place(P, (-2.3 if s == 0 else 2.3), 0, (2.35 if s == 0 else -2.35), turn=s)
    return M
def platform():
    """The platform behind the station: a stone edge with a yellow line, star lamps, a bench, flowers, a little step at both ends."""
    a0, a1 = 167, 193; H = .62; M = [arc(a0, a1, 14, ((40.32, H), (41.92, H)), "warmstone", "flag"), arc(a0, a1, 14, ((41.92, H + .003), (42.08, H + .003)), "yellow", "dots", su=1.0), arc(a0, a1, 14, ((42.08, H), (42.36, H)), "white"), arc(a0, a1, 14, ((42.36, 0), (42.36, H)), "stone", "stone", up=(1, 0)), arc(a0, a1, 14, ((40.32, 0), (40.32, H)), "stone", "stone", up=(-1, 0))]
    for a, s in ((a0, -1), (a1, 1)):
        x, z = pol(a, 41.34); M += place([bar(2.04, H*2/3, .4, "stone", 0, 0, .2), bar(2.04, H/3, .4, "stone", 0, 0, .6), decal(rect(2.04, H), .0, "stone", "stone")[0]], x, 0, z, turn=a - 90*s if False else a + (90 if s > 0 else -90))
    for a in (169.5, 190.5): M += at(a, 40.75, street_lamp(2.7), y=H)
    for a in (173.2, 186.8): M += at(a, 40.72, place(bench("teal" if a < 180 else "coral"), turn=0), y=H)
    for a in (170.9, 176.0, 184.0, 189.1): M += at(a, 40.68, small_pot("terra", "leaf2", ("white", "pink"), s=1.1, seed=int(a)), y=H)
    return M
def rail():
    M = [arc(0, 360, 132, ((42.40, .0), (42.78, .13), (45.22, .13), (45.60, .0)), "warmstone", "flag", su=2.6, sv=2.6)]
    for r in (-.72, .72): M += [arc(0, 360, 132, ((TR + r - .055, RAIL), (TR + r + .055, RAIL)), "white", "plain"), arc(0, 360, 132, ((TR + r - .055, .13), (TR + r - .055, RAIL)), "metal", up=(-1, 0)), arc(0, 360, 132, ((TR + r + .055, .13), (TR + r + .055, RAIL)), "metal", up=(1, 0))]
    n = 216
    for i in range(n):
        a = 360*(i + .5)/n
        if any(abs(a - c) < 2.4 for c in CROSS): continue
        x, z = pol(a, TR); M.append(place(bar(.34, .09, 2.15, "wood" if i % 3 else "woodL"), x, .125, z, turn=a))
    for a in CROSS: M += at(a, TR, crossing()) + [country_road(a, 45.5, 57, 1.5, 7 if a < 180 else -7)[0], arc(a - 2.0, a + 2.0, 2, ((40.9, .055), (42.5, .055)), "sand", "flag")]
    M += platform()
    for a in (100, 118, 152, 208, 242, 262): M += at(a, 46.6, signal())
    return coarse(M)
def signal():
    return [spin([(.16, 0), (.06, .12), (.05, 2.3)], "white", n=5), *place(plate(soft(rect(.40, .86), .18, 2), -.07, .07, "navy"), 0, 2.2, 0)] + [q for t in (0, 180) for y, c in ((2.84, "coral"), (2.44, "mint")) for q in place(decal(circle(.12, 0, 0, 8), .08, c, "lamp" if c == "mint" else "plain"), 0, y, 0, turn=t)]

# ================================================================ the country outside: villages, fields of flowers, a windmill, sheep, a balloon, hills
HOMES = ((128, 54.5, "coral", "cream", "teal", 2.0), (131.0, 61.5, "teal", "white", "coral", 1.9), (141.5, 57.5, "gold", "cream", "navy", 2.0), (147.0, 66.5, "rose", "white", "teal", 2.1), (173.0, 60.0, "peri", "cream", "gold", 1.9), (194.5, 68.0, "coral", "white", "blue", 2.1), (218.5, 58.0, "blue", "cream", "coral", 2.1), (231.0, 55.0, "coral", "cream", "leafD", 1.95), (236.5, 63.0, "gold", "white", "teal", 2.1), (268.0, 57.0, "rose", "cream", "navy", 2.0), (84.0, 56.0, "teal", "cream", "gold", 2.0), (20.0, 56.0, "coral", "white", "teal", 2.0))
MILL = (164.5, 58.0)
def far_window(w, h): return decal(arch(w + .16, h + .16, 0, -.08, 5), .01, "white") + [pane(arch(w, h, 0, 0, 5), .025)] + decal(rect(.05, h, 0, 0), .04, "white")
def far_door(w, h): return decal(arch(w + .2, h + .1, 0, 0, 6), .01, "white") + decal(arch(w, h, 0, 0, 6), .025, "teal", "planks") + [pane(circle(.14, 0, h*.66, 8), .04)]
def windmill():
    """-> (tower with its hill, wheel, middle of the wheel)"""
    M = [spin([(7.4, -.25), (5.6, .55), (3.6, 1.25), (1.6, 1.62), (0, 1.7)], "leaf1", n=18, crease=180)]; y = 1.55
    M += [spin([(1.52, y - .2), (1.52, y + .35), (1.44, y + .42)], "stone", "stone", 14), spin([(1.36, y + .35), (1.16, y + 1.9), (1.0, y + 3.3), (.98, y + 4.0)], "white", "plaster", 14, crease=180), spin([(1.24, y + 1.42), (1.62, y + 1.52), (1.62, y + 1.66), (1.14, y + 1.66)], "woodL", "boards", 14)]
    M += [spin([(1.60, y + 2.10), (1.66, y + 2.10), (1.66, y + 2.18), (1.60, y + 2.18)], "white", n=14)] + [pin((sin(t)*1.6, y + 1.6, cos(t)*1.6), (sin(t)*1.6, y + 2.14, cos(t)*1.6), .035, "white", 3) for t in np.linspace(0, 2*pi, 14, endpoint=False)]
    M += [spin([(1.16, y + 3.92), (1.26, y + 3.98), (1.18, y + 4.3), (.82, y + 4.86), (.30, y + 5.3), (0, y + 5.42)], "coral", "tiles", 14, crease=180), ball(.16, "gold", "shine", 0, y + 5.5, 0, 6, 4)]
    M += place(far_door(.8, 1.35), 0, y + .02, 1.40, tilt=-7) + place(far_window(.5, .66), 0, y + 2.40, 1.13, tilt=-6)
    for t in (90, 270, 180): M += place(place(far_window(.46, .6), 0, y + 2.40, 1.13, tilt=-6), turn=t)
    hub = np.array((0, y + 4.30, 1.72)); M += [pin((0, y + 4.30, .8), (0, y + 4.30, 1.62), .13, "woodD", 7)]
    W = [place(spin([(0, 0), (.24, 0), (.24, .10), (.12, .20), (0, .22)], "gold", "shine", 8), 0, 0, -.04, tilt=90)]
    for k in range(4):
        S = [bar(.09, 2.75, .07, "woodD", 0, .1, 0)] + plate([(.045, .62), (.66, .72), (.72, 2.70), (.045, 2.78)], -.015, .015, "white" if k % 2 else "coral", "stripe" if False else "plain", back=True) + [bar(.66, .045, .05, "woodL", .36, .75 + j*.48, .02) for j in range(5)] + [bar(.045, 2.02, .05, "woodL", .69, .70, .02)]
        W += place(S, lean=k*90 + 12)
    return M, W, hub
def sheep(k=0):
    c = "paper" if k % 3 else "pinkL"; M = [leaves([((0, .46, 0), (.46, .35, .34), 1)], "white" if k % 4 else "peach", 3 + k, bump=.10), ball(.17, c, x=.44, y=.58, z=0, n=6, k=3, s=(1.1, 1, .85)), leaves([((.38, .74, 0), (.16, .11, .16), 0)], "white", 8)]
    return M + [pin((x, 0, z), (x, .28, z), .045, "woodD", 3) for x in (-.22, .20) for z in (-.14, .14)]
def blossoms(L, cols, seed, tall=.42):
    """Small round blossoms in three sizes on the places L = [(x, z), ...]: heads of about ten triangles, seen from far away."""
    R = np.random.RandomState(seed); M = []
    for i, (x, z) in enumerate(L): q = (.40, .30, .22)[R.randint(3)]*R.uniform(.9, 1.12); M.append(place(spin([(q, 0), (q*.74, q*.62), (0, q*.86)], cols[R.randint(len(cols))], "plain", 5, crease=180), x, tall - q*.25 + R.uniform(-.04, .04), z, turn=R.uniform(0, 72)))
    return M
def field(a, r, rows, long, cols, turn=0, gap=1.75):
    """A flower farm: long green rows with soft round ends along the railway, on each of them a strip of small blossoms in its own colour."""
    M = []; R = np.random.RandomState(int(a)); L = long*gap
    for i in range(rows):
        z = i*1.55; w = L/2 + R.uniform(-.7, .3); x0 = R.uniform(-.4, .4); X = np.linspace(-w, w, 7); Y = [(-.62, 0), (-.40, .34), (0, .46), (.40, .34), (.62, 0)]
        M.append(sheet([[(x0 + x, y*(.25 if abs(x) == w else 1), z + v*(.45 if abs(x) == w else 1)) for x in X] for v, y in Y], "leafD", "leaf", b=.5, out=[(0, .7, v) for v, y in Y for x in X]))
        c = cols[i % len(cols)]; M += blossoms([(x0 + x + R.uniform(-.12, .12), z + (.22, -.24, .02)[k % 3] + R.uniform(-.08, .08)) for k, x in enumerate(np.arange(-w + .3, w - .2, .56))], (c, c, c, "white"), i + int(a))
    return at(a, r, M, turn=turn)
def border(seed=3):
    """The bank of flowers outside the railway at the south, on both sides of the way: drifts of one colour that run into each other, on low cushions of green."""
    R = np.random.RandomState(seed); M = []
    for q in (-1, 1):
        for k, a in enumerate(np.arange(7.5, 40, 4.1)):
            a = a*q; r = 51.6 + .9*sin(k*1.9 + q); x, z = pol(a, r); c = (("rose", "pink", "white"), ("gold", "yellow", "white"), ("lilac", "peri", "white"), ("coral", "pink", "yellow"))[(k + (q > 0)) % 4]
            M += place([spin([(1.55, 0), (1.25, .30), (0, .42)], ("leafD", "leaf3")[k % 2], "leaf", 8, crease=180, sz=.62)] + blossoms([(1.30*math.sqrt(u)*cos(t), .80*math.sqrt(u)*sin(t)) for u, t in ((i + .5) / 11 and ((i + .5)/11, i*2.4) for i in range(11))], c, k*3 + (q > 0), .30), x, 0, z, turn=a, s=R.uniform(.92, 1.12))
    return M
def guide_post():
    """A signpost at the way outside: three boards that point to the town, to the meadow and to the hills. Only shapes, no words."""
    M = [spin([(.11, 0), (.09, 2.3)], "wood", n=6), ball(.15, "gold", "shine", 0, 2.38, 0, 7, 4)]
    for y, t, c in ((1.95, 12, "coral"), (1.52, 200, "teal"), (1.10, -38, "gold")): M += place(plate([(-.12, -.16), (.86, -.16), (1.10, 0), (.86, .16), (-.12, .16)], -.04, .04, c, back=True) + decal(rect(.52, .05, .36, -.03), .05, "white") + place(decal(rect(.52, .05, -.36, -.03), .05, "white"), turn=180), 0, y, .10, turn=t)
    return M + [fluffy([((.28, .10, .20), (.32, .22, .26)), ((-.26, .08, .14), (.26, .18, .22))], "leaf1", 2, 1)]
def balloon():
    """A balloon with stars, its basket at (0, 0, 0)."""
    n = 10; P = [(.42, 1.55), (1.05, 2.35), (1.66, 3.3), (1.76, 4.2), (1.40, 5.1), (.72, 5.65), (0, 5.8)]; A = np.linspace(0, 2*pi, n*2 + 1); G = [[(sin(t)*r*(1 - (.05 if i % 2 == 0 else 0)), y, cos(t)*r*(1 - (.05 if i % 2 == 0 else 0))) for i, t in enumerate(A)] for r, y in P]
    M = [sheet(G, "coral", "stripe", uv=[(i/2 + .5, y) for r, y in P for i in range(2*n + 1)], out=[(x, (y - 3.7)*.8, z) for g in G for x, y, z in g]), spin([(.30, 0), (.40, .52)], "woodL", "thatch", 8), disc(.36, .40, "woodD", n=8), spin([(.40, .50), (.44, .54), (.40, .58)], "gold", n=8, crease=180), spin([(.42, 1.55), (.36, 1.50)], "gold", n=12)]
    M += [pin((sin(t)*.38, .55, cos(t)*.38), (sin(t)*.40, 1.55, cos(t)*.40), .015, "woodD", 3) for t in (.8, 2.4, 3.9, 5.5)]
    for t in range(0, 360, 60): M += place(place(spark(.34, .16), 0, 0, 1.73), 0, 4.0, 0, turn=t)
    return M
# soft hills in two rows: low ones in front, higher ones behind, never one that stands alone over the houses. (x, z, width, height, turn)
HILL = [(1.12, -.10), (.96, .07), (.80, .31), (.61, .62), (.36, .88), (0, 1)]
def hills():
    R = np.random.RandomState(8); L = []
    for i in range(16):
        k = i % 2; a = i*22.5 + R.uniform(-5, 5); r = (99, 120)[k] + R.uniform(-3, 5); L.append((*pol(a, r), R.uniform(24, 31), (R.uniform(6, 9), R.uniform(11, 15))[k], R.uniform(0, 90)))
    return L
HILLS = hills()
def hill_at(x, z):
    """How high the hills are at a place (0: no hill)."""
    b = 0
    for hx, hz, w, h, t in HILLS:
        u = turn_matrix(-t) @ np.array((x - hx, 0, z - hz)); q = math.hypot(u[0]/w, u[2]/(w*.72))
        if q < 1.12: b = max(b, h*float(np.interp(q, [r for r, y in HILL[::-1]], [y for r, y in HILL[::-1]])))
    return b
BALLOON = (pol(194, 66)[0], 14.0, pol(194, 66)[1])
def far():
    M = []; R = np.random.RandomState(8)
    for i, (a, r, roof, wall, dr, s) in enumerate(HOMES):
        H = mini_house(1.7 + .25*(i % 3 == 1), 1.5, 1.05 + .15*(i % 2), 1.25, roof, wall, dr, chimney=1 if i % 2 else -1, heart_=i % 3 == 2); G = [fluffy([((q*1.15, .16, .72), (.30, .26, .26)), ((q*1.42, .13, .55), (.22, .2, .2))], "leaf2" if q > 0 else "mint", i, 0) for q in (-1, 1)] + [bar(.34, .02, .9, "sand", -1.7*.20 if i % 3 != 2 else 0, .0, 1.2)]
        G += [m for q in (-1, 1) for v in both_sides(decal(rect(1.1, .06, q*1.9, .15), 1.25, "white")[0]) + [w for j in range(4) for w in both_sides(decal([(q*(1.45 + .3*j) + x, y) for x, y in ((-.05, 0), (.05, 0), (.05, .27), (0, .34), (-.05, .27))], 1.25 + .01, "white")[0])] for m in [v]]
        M += at(a, r, G + H, turn=180 + R.uniform(-22, 22), s=s)
    T, W, hub = windmill(); x, z = pol(*MILL); q = MILL[0] + 180 + 18; M += place(T, x, 0, z, turn=q); hub = turn_matrix(q) @ hub + (x, 0, z); W = place(W, turn=q); ax = turn_matrix(q) @ np.array((0, 0, 1.0))
    M += field(152.0, 55.5, 4, 6, ("rose", "yellow", "lilac", "pink"), 0) + field(110, 54.5, 4, 5, ("gold", "coral", "yellow", "rose"), 0) + field(246, 55, 4, 5, ("lilac", "pink", "peri", "rose"), 0)
    M += border() + place(guide_post(), 3.4, 0, 52.6, turn=-14, s=1.35)
    for i, (a, r, t) in enumerate(((187.5, 51.0, 40), (189.3, 52.4, 200), (190.6, 50.6, 120), (192.2, 52.6, 10), (162.0, 50.4, 300), (160.2, 51.6, 150))): M += at(a, r, sheep(i), turn=t, s=1.25)
    for i, (x, z, w, h, t) in enumerate(HILLS): M.append(place(spin(HILL, ("leaf1", "leaf3")[i % 2], n=14, crease=180), x, 0, z, turn=t, s=(w, h, w*.72)))
    for a, r, roof, wall, dr in ((203, 84, "coral", "cream", "teal"), (171, 86, "gold", "white", "coral"), (228, 82, "teal", "cream", "rose")):       # a few houses on the slopes, seen over the roofs of the town
        x, z = pol(a, r); y = hill_at(x, z) - .5; M += place(mini_house(1.7, 1.5, 1.35, 1.25, roof, wall, dr, windows=False), x, y, z, turn=a + 180, s=2.3)
    return coarse(M), coarse(W), hub, ax

# ================================================================ the little night train; along +x, origin on the ground, wheels on the rail (y = .30)
def drum(prof, col, pat="plain", n=16, y=0, z=0, sz=1.0): return place(spin(prof, col, pat, n, crease=30, sz=sz), 0, y, z, lean=-90)      # a turned part along +x: (radius, x)
def sweep(P, x0, x1, col, pat="plain", caps=None, us=1.0):
    """An outline [(z, y), ...] drawn along the train."""
    A = _ccw(P); k = len(A); e = np.roll(A, -1, 0) - A; L = np.linalg.norm(e, axis=1); n = np.stack([e[:, 1], -e[:, 0]], 1)/L[:, None]; q = np.roll(n, 1, 0); sm = (n*q).sum(1) > cos(rad(48)); av = nrm(n + q); p, nn, t, uv = [], [], [], []; s = 0
    for i in range(k):
        j = (i + 1) % k; a = av[i] if sm[i] else n[i]; b = av[j] if sm[j] else n[i]; o = len(p); p += [(x0, A[i][1], A[i][0]), (x1, A[i][1], A[i][0]), (x0, A[j][1], A[j][0]), (x1, A[j][1], A[j][0])]; nn += [(0, a[1], a[0])]*2 + [(0, b[1], b[0])]*2; uv += [(x0, s), (x1, s), (x0, s + L[i]), (x1, s + L[i])]; t += [(o, o + 1, o + 3), (o, o + 3, o + 2)]; s += L[i]
    M = [make(p, nn, t, col, pat, uv=uv)]
    if caps: T = tessellate_polygon([[Vector((x, y, 0)) for x, y in A]]); M += [make([(x, y, z) for z, y in A], [(d, 0, 0)]*k, T, caps, uv=A) for x, d in ((x0, -1), (x1, 1))]
    return M
def side(x, y, z, M): return place(flatten(M), x, y, z) + place(mirrored(flatten(M)), x, y, -z, turn=180)      # the same on both sides of the train
def wheel(r=.36, col="coral"): return [place(m, tilt=90) for m in (spin([(r + .045, 0), (r + .045, .05), (r, .055), (r*.80, .15)], "stoneD", n=10, crease=60), disc(r*.82, .13, col, n=10))] + decal(star(r*.62, .5), .145, "gold")
def night_car(first=False):
    w = 1.16; Y0, Y1 = .92, 2.42; S = soft([(-w, Y0), (w, Y0), (w*.99, Y1), (-w*.99, Y1)], .22, 2); M = sweep(S, -3.1, 3.1, "navy", caps="navy")
    roof = [(-w - .10, Y1 - .06)] + [((w + .10)*-cos(t), Y1 - .06 + .62*sin(t)**.8) for t in np.linspace(.12, pi - .12, 9)] + [(w + .10, Y1 - .06)]; M += sweep(roof, -3.2, 3.2, "navyD", caps="navy") + sweep([(z*1.012, y + .014) for z, y in roof[1:-1]] + [(z*.96, y - .05) for z, y in roof[1:-1][::-1]], -3.24, -3.12, "gold", caps="gold") + sweep([(z*1.012, y + .014) for z, y in roof[1:-1]] + [(z*.96, y - .05) for z, y in roof[1:-1][::-1]], 3.12, 3.24, "gold", caps="gold")
    M += [bar(5.9, .24, 1.7, "ink", 0, .68, 0, under=True)]
    B = decal(rect(6.2, .10, 0, 1.18), .012, "gold") + decal(rect(6.2, .05, 0, 1.33), .012, "gold")
    for i in range(4): x = -2.02 + 1.08*i + (.0 if i < 4 else 0); B += plate(grown(arch(.74, .80, x, 1.45, 6), .075), .0, .045, "gold", hole=arch(.74, .80, x, 1.45, 6), back=False) + [pane(arch(.74, .80, x, 1.45, 6), .02)] + decal(rect(.74, .04, x, 1.86), .035, "gold")
    B += plate(arch(.80, 1.38, 2.42, .95, 6), .0, .035, "peri") + [pane(arch(.46, .56, 2.42, 1.62, 5), .045)] + [ball(.035, "gold", "shine", 2.16, 1.42, .05, 5, 3)]
    M += side(0, 0, w, B)
    for x in (-2.1, 2.1): M += side(x, RAIL + .36, .62, wheel()) + [pin((x, RAIL + .36, -.7), (x, RAIL + .36, .7), .05, "metal", 5)]
    for x, z, r in ((-2.4, .42, .20), (-1.3, -.36, .15), (-.35, .52, .13), (.6, -.50, .20), (1.5, .34, .16), (2.5, -.30, .14)): t = math.acos(np.clip(-z/(w + .1), -1, 1)); y = Y1 - .06 + .62*sin(t)**.8; M += [place(m, x, y + .012, z, turn=20*x) for m in place(decal(star(r, .5), 0, "gold", "glow"), tilt=-90 + 0, turn=0)] if abs(z) < .1 else place(decal(star(r, .5), 0, "gold", "glow"), x, y + .03, z, tilt=-90 + math.degrees(math.atan(.62*.8*abs(cos(t))/max(sin(t), .2)**1.2/(w + .1)))*np.sign(z))
    M += [pin((-3.35, .86, 0), (3.35, .86, 0), .06, "metal", 5)] + [q for s in (-1, 1) for q in place(place(plate(arch(.72, 1.34, 0, .95, 6), 0, .03, "peri", back=False) + [pane(arch(.42, .52, 0, 1.6, 5), .04)], turn=90*s), s*3.1, 0, 0)]
    return coarse(M)
def night_loco():
    M = []; Y = 1.62; R = .84
    M += [bar(4.9, .26, 1.7, "ink", -.1, .70, 0, under=True)] + sweep(soft([(-1.02, .94), (1.02, .94), (1.02, 1.12), (-1.02, 1.12)], .06, 1), -2.6, 1.9, "gold", caps="gold")
    M += drum([(R, -.6), (R, 1.9), (R*.93, 2.12), (R*.70, 2.24), (0, 2.28)], "navy", "shine", 18, y=Y) + [] if False else [drum([(R, -.6), (R, 1.86), (R*.93, 2.10), (R*.72, 2.20)], "navy", "shine", 18, y=Y)]
    for x in (.05, 1.0): M += [drum([(R*.985, x - .10), (R + .05, x), (R*.985, x + .10)], "gold", "shine", 18, y=Y)]
    M += [drum([(R*1.0, 1.80), (R + .06, 1.82), (R + .06, 1.94), (R*.9, 2.0)], "gold", "shine", 16, y=Y), drum([(R*.76, 2.14), (R*.76, 2.24), (.0, 2.27)], "cream", n=16, y=Y)] + [place(puff(.52, .15, soft_=2)[0], 2.27, Y, 0, turn=90)]
    for s in (-1, 1): M += [drum([(.0, 1.95), (.20, 1.97), (.23, 2.30), (.18, 2.32)], "gold", "shine", 9, y=1.08, z=s*.66), drum([(.185, 2.31), (.12, 2.38), (0, 2.40)], "lamp", "lamp", 9, y=1.08, z=s*.66)]
    M += [spin([(.19, 2.32), (.17, 2.72), (.20, 2.86), (.35, 3.10)], "navy", "shine", 10, x=1.42, crease=180), spin([(.35, 3.07), (.42, 3.12), (.35, 3.19), (.24, 3.18)], "gold", "shine", 10, x=1.42, crease=60), disc(.25, 3.16, "ink", n=10, x=1.42), spin([(.26, 2.38), (.25, 2.56), (.15, 2.70), (0, 2.76)], "gold", "shine", 10, x=.52, crease=180), spin([(.14, 2.42), (.05, 2.50), (.04, 2.66)], "gold", "shine", 6, x=-.18)]
    # the cab
    w = 1.10; M += sweep(soft([(-w, .94), (w, .94), (w, 2.72), (-w, 2.72)], .16, 1), -2.5, -.7, "navy", caps="navy"); roof = [(-w - .16, 2.66)] + [((w + .16)*-cos(t), 2.66 + .62*sin(t)**.8) for t in np.linspace(.12, pi - .12, 9)] + [(w + .16, 2.66)]; M += sweep(roof, -2.72, -.42, "coral", caps="coralD")
    B = plate(grown(arch(.92, .92, -1.6, 1.55, 7), .08), 0, .045, "gold", hole=arch(.92, .92, -1.6, 1.55, 7), back=False) + [pane(arch(.92, .92, -1.6, 1.55, 7), .02)] + decal(rect(.045, .92, -1.6, 1.55), .035, "gold") + decal(rect(1.8, .08, -1.6, 1.22), .012, "gold"); M += side(0, 0, w, B)
    for s in (-1, 1): M += place([*plate(circle(.21, n=10), 0, .03, "gold", back=False), pane(circle(.155, n=10), .04)], -.7, 2.46, s*.74, turn=90)
    # wheels, rods, a rounded bumper
    for x in (-1.75, -.45, .85): M += side(x, RAIL + .40, .66, wheel(.40)) + [pin((x, RAIL + .40, -.7), (x, RAIL + .40, .7), .05, "metal", 5)]
    M += side(0, 0, 0, [bar(2.7, .09, .05, "gold", -.45, RAIL + .36, .84, under=True)]); G = np.array([[(2.0 + .62*cos(t)*(1.12 - .35*h), .36 + .52*h, 1.0*sin(t)*(1.05 - .10*h)) for t in np.linspace(-pi/2, pi/2, 9)] for h in (0, 1)]); m = sheet(G, "coral", "planks", uv=[(i*.21, h) for h in (0, .5) for i in range(9)], out=[(cos(t), .2, sin(t)) for _ in (0, 1) for t in np.linspace(-pi/2, pi/2, 9)]); M += [m, make([(2.0, .88, 0)] + [tuple(p) for p in G[1]], [(0, 1, 0)]*10, [(0, i, i + 1) for i in range(1, 9)], "gold")]
    return coarse(M)

# ================================================================ everything in its place
import json
OLD = json.load(open(os.path.join(HERE, "..", "..", "..", "..", "assets", "plaza.json"), encoding="utf-8"))   # places the app counts on stay as they are
LAMP = 2.95; TALL = 3.75; COLS = []; LAMPS = []
def col(x, z, r, **k): COLS.append({"x": round(float(x), 2), "z": round(float(z), 2), "r": round(float(r), 2), **k})
def garland(a, b, sag=.55, n=6, cols=("coral", "gold", "teal", "pink")):
    """Flags and little round lights in turn on a cord between two lamps."""
    a, b = np.array(a, float), np.array(b, float); f = lambda t: a + (b - a)*t - np.array((0, sag*4*t*(1 - t), 0)); d = nrm((b - a)*(1, 0, 1)); ang = math.degrees(math.atan2(-d[2], d[0])); M = [tube([f(t) for t in np.linspace(0, 1, 7)], .016, "white", n=3, segs=8, ends=False)]
    for i in range(n*2 - 1):
        p = f((i + 1)/(2*n))
        if i % 2 == 0: q = [p + d*.19, p - d*.19, p - np.array((0, .42, 0))]; c = cols[(i//2) % len(cols)]; nn = np.cross(d, (0, 1., 0)); M += [make(q, [nn*k]*3, [(0, 1, 2)], c) for k in (1, -1)]
        else: M.append(place(spin([(.0, -.19), (.065, -.16), (.085, -.10), (.055, -.03), (.0, .0)], "lamp", "lamp", 7, crease=180), *p))
    return M
def bed_spots():
    for q in range(4):
        for a0, a1 in GAPS:
            n = max(2, round(rad(a1 - a0)*12.3/1.05))
            for i in range(n): x, z = pol(q*90 + a0 + (a1 - a0)*(i + .5)/n, 12.25); col(x, z, .62, bed=1)
def square():
    M = fountain(); H = []; col(0, 0, 3.5); W = fountain_water(); C = ("pink", "mint", "yellow", "sky", "lilac", "coral", "sage", "peri")
    for k in range(8):
        a = 22.5 + 45*k; w = .55 if k == 3 else 0; M += at(a, 9.3, place(bench(C[k], w), turn=180)); x, z = pol(a, 9.3); col(x, z, .7)
        if w: M += at(a, 9.3, place(cat(), -1.05 if False else 1.10, .45, .06), turn=180)
    # four tall lamps behind the benches, twelve on the tips of the lawns: nothing stands between the south gate and the fountain
    for k in range(4): LAMPS.append((*pol(90*k + 47, 10.9), TALL))
    for k in range(3): p, q = [np.array((LAMPS[i][0], TALL + .36, LAMPS[i][1])) for i in (k, k + 1)]; d = nrm(q - p)*.30; H += garland(p + d, q - d, .62, 8)       # high over the heads, and not on the south side
    for k in range(12): LAMPS.append((*pol(30*k + 15, 18.2), LAMP))
    for i, (x, z, h) in enumerate(LAMPS): H += place(street_lamp(h), x, 0, z, turn=math.degrees(math.atan2(x, z))); col(x, z, .35)
    M += steps(); bed_spots()
    G, top = gate(); M += place(G, 0, 0, 26); col(-2.4, 26, .5); col(2.4, 26, .5); col(-3.7, 26, .5); col(3.7, 26, .5)
    PM, PW = pond(); x, z = POND; M += place(PM, x, 0, z); W += place(PW, x, 0, z); col(x, z, 3.0)
    # the terrace of the two cafés
    x0, z0 = pol(45, 23.6); M += place([block([(sin(t)*(3.35 + .20*cos(5*t)), cos(t)*(3.35 + .20*cos(5*t))) for t in np.linspace(0, 2*pi, 30, endpoint=False)], 0, .09, "sand", "flag", r=0)], x0, 0, z0)
    for (dx, dz, c, ch, cc, ck) in ((-1.55, -.75, "pink", (20, 200), "coral", True), (1.45, -1.0, "yellow", (110, 290), "teal", False), (.10, 1.65, "mint", (60, 250), "rose", True)): M += place(cafe_table(c, ch, cc, ck), x0 + dx, .09, z0 + dz); col(x0 + dx, z0 + dz, .95)
    # the bookshop on wheels, at the north-west of the square; a letter box, the sign post, bicycles, a cloth on the lawn, birds
    def put(a, r, m, rr, turn=180): M.extend(at(a, r, m, turn=turn)); x, z = pol(a, r); (col(x, z, rr) if rr else None)
    put(224, 8.9, book_cart(), 1.15, 150); put(7.4, 19.6, letter_box(), .4, 0); put(352.2, 18.5, sign_post(), .35, 0); put(39.5, 19.8, bicycle(), .6, 60); put(224, 21.0, picnic(), 0, 170)
    # the library: a bicycle and a bench with books beside its steps, flowers in pots (round bushes stand there too, see meadow)
    s = next(s for s in OLD["slots"] if s["name"] == "library"); a = math.degrees(s["ry"]); c, d = cos(s["ry"]), sin(s["ry"])
    def door(u, v, m, rr, turn=0): x, z = s["x"] + u*c + v*d, s["z"] - u*d + v*c; M.extend(place(flatten(m), x, 0, z, turn=a + turn)); col(x, z, rr)
    door(5.5, 5.9, bicycle("coral", ("yellow", "white", "sky")), .6, 12); door(-5.7, 6.2, bench("peri") + place(books(("coral", "gold", "teal")), .42, .45, .02) + place(books(("pink", "sky"), seed=3), -.35, .45, .0), .8, 14)
    for q in (-1, 1): door(q*3.75, 5.75, small_pot("terra", "mint", (("white", "pink"), ("yellow", "white"))[q > 0], 1.5, seed=2 + q), .4)
    for a, r, t, c in ((322, 7.2, 30, ("sky", "white")), (325, 6.8, 190, ("yellow", "white")), (331, 7.1, 120, ("white", "pinkL")), (28, 5.4, 200, ("sky", "white")), (33, 5.8, 60, ("yellow", "white"))): put(a, r, bird(*c, s=1.25), 0, t)
    return M, coarse(W), top, H
NEAR = ((15, 23.2, 1.05, "tree_c"), (15, 29.0, .95, "tree_a"), (45, 29.2, 1.05, "tree_a"), (75, 21.6, 1.05, "tree_b"), (76, 25.6, .95, "tree_c"), (105, 22.4, 1.08, "tree_c"), (134, 21.4, 1.0, "tree_b"), (138, 26.6, 1.10, "tree_a"), (165, 22.4, 1.10, "tree_a"), (165.5, 28.6, 1.0, "tree_b"), (195, 23.4, 1.05, "tree_c"), (192, 29.4, .95, "tree_b"), (226, 25.4, 1.12, "tree_a"), (219, 22.4, .92, "tree_b"), (255, 21.6, 1.05, "tree_a"), (255.6, 26.6, .98, "tree_c"), (285, 22.4, 1.05, "tree_c"), (283, 28.0, 1.0, "tree_b"), (314, 21.6, 1.0, "tree_b"), (316, 26.4, 1.10, "tree_a"), (345, 28.2, 1.0, "tree_c"), (107.5, 38.0, .95, "tree_b"), (165, 37.4, 1.1, "tree_a"), (284, 36.5, 1.1, "tree_a"), (314, 36.5, 1.15, "tree_a"), (47, 36.5, 1.15, "tree_b"), (137, 36.2, 1.05, "tree_c"))
FAR = 116
def forest():
    """Where the trees stand: between the houses, and as groves in the country, never on a way, a field or a house."""
    T = []; R = np.random.RandomState(21); busy = [(*pol(a, r), 5.4) for a, r, *_ in HOMES] + [(*pol(*MILL), 7.6)] + [(*pol(a, r), 6.6) for a, r in ((152, 55.5), (246, 55), (110, 54.5), (190, 51.5), (161, 51))]
    for a in CROSS: busy += [(p[0], p[1], 3.0) for p in country_road(a, 45.5, 57, 1.5, 7 if a < 180 else -7)[1]]
    for i, (a, r, s, k) in enumerate(NEAR): x, z = pol(a, r); T.append([round(x, 2), round(z, 2), s, round(i*2.4 % 6.28, 2), k]); col(x, z, .42*s + .1)
    groves = [(R.uniform(0, 360), R.uniform(52, 88), R.uniform(3, 7)) for _ in range(64)]; n = 0
    while n < FAR:
        a, r, w = groves[R.randint(len(groves))]; x, z = pol(a, r); x += R.normal()*w; z += R.normal()*w*.8; d = math.hypot(x, z)
        if d < 49.5 or d > 96 or any(math.hypot(x - u, z - v) < q for u, v, q in busy) or any(math.hypot(x - t[0], z - t[1]) < 2.0 for t in T): continue
        T.append([round(x, 2), round(z, 2), round(R.uniform(1.05, 1.75), 2), round(R.uniform(0, 6.28), 2), "tree_pine" if R.rand() < .34 else "tree_far"]); n += 1
    for x, z, s_, k in ((-17.5, 58.5, 2.5, "tree_far"), (-22.0, 56.0, 2.0, "tree_far"), (19.5, 58.0, 2.6, "tree_far"), (24.5, 55.5, 2.1, "tree_far"), (-12.0, 66.5, 2.2, "tree_far"), (13.0, 67.0, 2.0, "tree_far")): T.append([x, z, s_, round(x % 6.28, 2), k])      # large round trees left and right of the way at the south, where a phone looks
    for t in T:                         # near the camera, at the south, only round trees: a small pine looks like a piece of glass there
        if t[4] == "tree_pine" and t[1] > 40 and abs(t[0]) < 45: t[4] = "tree_far"
    for hx, hz, w, h, t in HILLS:       # groups of trees on the slopes that look at the town: they say how large the hills are
        a = math.degrees(math.atan2(hx, hz)); r = math.hypot(hx, hz)
        for g in range(3 if h > 10 else 2):
            a1, r1 = a + R.uniform(-10, 10), r - w*R.uniform(.10, .50)
            for k in range(R.randint(2, 5)):
                x, z = pol(a1 + R.normal()*1.9, r1 + R.normal()*1.1); y = hill_at(x, z)
                if y > 1.2 and math.hypot(x, z) > 80: T.append([round(x, 2), round(z, 2), round(R.uniform(1.5, 2.1), 2), round(R.uniform(0, 6.28), 2), "tree_pine" if R.rand() < .6 else "tree_far", round(y - .25, 2)])
    return T
if __name__ == "__main__":
    sys.path.insert(0, HERE); OUT = os.environ.get("OUT") or os.path.join(HERE, "..", "out"); S, W, gate_top, H = square(); T = meadow(forest()); F, FW, hub, ax = far(); F2 = rail()
    P = {"square": shaded(S), "square__lamps": shaded(H), "square__star": shaded(fountain_star(), ground=False), "water": dense(join(W)), "rail": shaded(F2), "far": shaded(F), "far__mill": shaded(FW, ground=False), "far__balloon": shaded(coarse(balloon()), ground=False), **{k: shaded(f()) for k, f in (("tree_a", tree_a), ("tree_b", tree_b), ("tree_c", tree_c), ("tree_far", tree_far), ("tree_pine", tree_pine), *TUFTS.items())}, "train_loco": shaded(night_loco()), "train_car": shaded(night_car())}
    halo = [[0, STAR[1], 0, 1.3], [0, 1.5, 0, .9], [-2.4, 1.55, 26, .5], [2.4, 1.55, 26, .5], [0, round(gate_top + 1.0, 2), 26, .6], [round(POND[0], 2), .9, round(POND[1], 2), .7]]
    X = {"square": {"lamps": halo, "top": 5.2}, "square__star": {"at": list(STAR), "spin": [0, .5, 0]}, "far__mill": {"at": [float(v) for v in hub], "spin": [float(v)*.35 for v in ax]}, "far__balloon": {"at": [float(v) for v in BALLOON], "sway": [1, 1.2, 9]}, "train_loco": {"lamps": [[2.4, 1.1, .66, .4], [2.4, 1.1, -.66, .4], [2.35, 1.62, 0, .5]]}}
    n = write(os.path.join(OUT, "plaza.glb"), P, X); print("square and water", n["square"] + n["square__lamps"] + n["square__star"] + n["water"], "of 27000; rail", n["rail"], "of 12000; far", n["far"] + n["far__mill"] + n["far__balloon"], "of 10000; train", n["train_loco"] + n["train_car"], "of 3000; far trees", sum(1 for t in T if t[4] in ("tree_far", "tree_pine")), "near", len(NEAR), "plants", {k: (sum(1 for t in T if t[4] == k), n[k]) for k in TUFTS}, "all plants", sum(n[t[4]] for t in T if t[4] in TUFTS))
    J = {k: OLD[k] for k in ("track", "walk", "plaza", "road", "gate", "slots")}; J.update({"cols": COLS, "lamps": [[round(x, 2), round(z, 2), h] for x, z, h in LAMPS], "lampRings": [[4, 47, 10.9], [12, 15, 18.2]], "pond": OLD["pond"], "trees": T, "benchTop": .45}); json.dump(J, open(os.path.join(OUT, "plaza.json"), "w"), separators=(",", ":")); print(len(COLS), "circles")
