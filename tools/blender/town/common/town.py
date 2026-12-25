# Shapes for the town of Focusfamily: houses, lamps, benches, trees.
# Every corner of a shape carries: how open it lies (shade), the number of its colour (PALETTE in js/world.js), one free number, the number of its pattern, and its place in
# that pattern in metres. Roof tiles, bricks, boards, panes, stripes and leaves are drawn by the material (js/world.js), so no pictures are loaded and few triangles are needed.
# Space: metres, y up. The front of a house looks toward +z; x runs to the right of somebody who stands in front of it. Origin: middle of the house on the ground.
#
#   from town import *
#   house = [walls(4, 3, 2.4, "cream", "plaster"), *gable(4, 3, 2.4, 2.0, "coral"), *on(0, 1.5, door(1.0, 1.9, "teal"), x=.8), *on(1, 2, window(.9, 1.1))]
#   write("cafe.glb", {"cafe": shaded(house)})
import sys, os, re, math, json, struct
import numpy as np
import bpy  # the module gives mathutils
from mathutils import Vector
from mathutils.geometry import tessellate_polygon
from mathutils.bvhtree import BVHTree

HERE = os.path.dirname(os.path.abspath(__file__))
# colours and patterns have one source: js/world.js, the material that draws them. The files hold only their numbers
WORLD = open(os.path.join(HERE, "..", "..", "..", "..", "js", "world.js"), encoding="utf-8").read()
COL = {n: i for i, n in enumerate(re.findall(r'(\w+): "#', WORLD.split("PALETTE = {")[1].split("}")[0]))}
PAT = {n: i for i, n in enumerate(re.findall(r'"(\w+)"', WORLD.split("PATTERNS = [")[1].split("]")[0]))}
sin, cos, pi, rad = math.sin, math.cos, math.pi, math.radians


def nrm(a): return a/np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-9)
def smooth(a, b, x): t = np.clip((np.asarray(x, float) - a)/(b - a), 0, 1); return t*t*(3 - 2*t)


# ---------------------------------------------------------------- meshes
# a mesh: p points, n normals, t triangles, c (shade 0..1, colour number, free number 0..1, pattern number), uv place in the pattern in metres
def _uv(p, n):
    """Place in the pattern: along the ground and up the wall, down the slope of a roof, or from above on flat ground."""
    flat = np.abs(n[:, 1]) > .85; h = np.stack([n[:, 2], -n[:, 0]], 1); h = h/np.maximum(np.linalg.norm(h, axis=1, keepdims=True), 1e-9); up = np.sqrt(np.maximum(1 - n[:, 1]**2, .05))
    u = p[:, 0]*h[:, 0] + p[:, 2]*h[:, 1]; v = p[:, 1]/up; u[flat], v[flat] = p[flat, 0], p[flat, 2]; return np.stack([u, v], 1)
def make(p, n, t, col, pat="plain", b=0.0, uv=None, open_=False, step=2.4, hold=0.0):
    """points, normals, triangles, name of the colour, name of the pattern -> mesh; triangles are turned the way their normals look"""
    p, n, t = np.asarray(p, float), nrm(np.asarray(n, float)), np.asarray(t, np.int64).reshape(-1, 3); g = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]]); ok = np.linalg.norm(g, axis=1) > 1e-9; t, g = t[ok], g[ok]
    f = (g*n[t].sum(1)).sum(1) < 0; t[f] = t[f][:, ::-1]; k = len(p); num = lambda v, T: np.array([T[x] for x in v], float) if isinstance(v, (list, np.ndarray)) else np.full(k, float(T[v]))
    return {"p": p, "n": n, "t": t, "c": np.stack([np.ones(k), num(col, COL), np.broadcast_to(np.asarray(b, float), (k,)).copy(), num(pat, PAT)], 1), "uv": _uv(p, n) if uv is None else np.asarray(uv, float), "open": np.full(k, open_), "step": np.full(k, float(step)), "hold": np.full(k, float(hold))}
def flatten(M):
    """[mesh, [mesh, ...], None] -> [mesh, ...]"""
    if M is None: return []
    if isinstance(M, dict): return [M]
    if isinstance(M, str): raise TypeError("a mesh was expected here, not the word " + M + " (M += mesh adds the keys of the mesh: write M += [mesh])")
    return [x for m in M for x in flatten(m)]
def join(*M):
    M = flatten(M); o = np.cumsum([0] + [len(m["p"]) for m in M[:-1]]); r = {k: np.concatenate([m[k] for m in M]) for k in ("p", "n", "c", "uv", "open", "step", "hold")}; r["t"] = np.concatenate([m["t"] + i for m, i in zip(M, o)]); return r
def turn_matrix(turn=0, tilt=0, lean=0):
    """turn: round y (seen from above against the clock), tilt: round x (+ = the top comes to the front), lean: round z (+ = to the left), degrees"""
    a, b, c = rad(turn), rad(tilt), rad(lean); Y = np.array([[cos(a), 0, sin(a)], [0, 1, 0], [-sin(a), 0, cos(a)]]); X = np.array([[1, 0, 0], [0, cos(b), -sin(b)], [0, sin(b), cos(b)]]); Z = np.array([[cos(c), -sin(c), 0], [sin(c), cos(c), 0], [0, 0, 1]]); return Y @ X @ Z
def place(M, x=0, y=0, z=0, turn=0, tilt=0, lean=0, s=1.0):
    """Scale, turn, then move one mesh or a list of them. s: a number or (x, y, z)."""
    T = turn_matrix(turn, tilt, lean); s = np.broadcast_to(np.asarray(s, float), (3,)); out = []
    for m in flatten(M): q = dict(m); q["p"] = (m["p"]*s) @ T.T + (x, y, z); q["n"] = nrm(m["n"]/s) @ T.T; out.append(q)
    return out if not isinstance(M, dict) else out[0]
def mirrored(M):
    """The same on the other side (x becomes -x)."""
    out = []
    for m in flatten(M): q = dict(m); q["p"], q["n"], q["t"] = m["p"]*(-1, 1, 1), m["n"]*(-1, 1, 1), m["t"][:, ::-1]; out.append(q)
    return out if not isinstance(M, dict) else out[0]
def both(M): return flatten(M) + flatten(mirrored(M))
def on(k, dist, M, x=0, y=0):
    """Put things on a wall of the house. k: 0 front, 1 right end, 2 back, 3 left end; dist: how far that wall is from the middle; x along the wall (to the right for somebody who looks at it), y up.
    In the space of the wall z = 0 is its face and +z comes toward the viewer."""
    a = rad(90*k); return place(flatten(M), sin(a)*dist + cos(a)*x, y, cos(a)*dist - sin(a)*x, turn=90*k)
def recolour(M, **names):
    """recolour(m, white="mint"): change colours by name."""
    out = []
    for m in flatten(M):
        q = dict(m); c = q["c"] = m["c"].copy()
        for a, b in names.items(): c[m["c"][:, 1] == COL[a], 1] = COL[b]
        out.append(q)
    return out
def bright(M, hold=.72):
    """Things in a frame or a corner whose whole face would fall into shade because they have few corners (doors, signs, boards): their shade never goes below `hold`."""
    out = []
    for m in flatten(M): q = dict(m); q["hold"] = np.maximum(m["hold"], hold); out.append(q)
    return out
def count(*M): return sum(len(m["t"]) for m in flatten(M))


# ---------------------------------------------------------------- outlines (lists of (x, y); (x, y) = middle of the lower edge)
def rect(w, h, x=0, y=0): return [(x - w/2, y), (x + w/2, y), (x + w/2, y + h), (x - w/2, y + h)]
def arch(w, h, x=0, y=0, n=8): r = w/2; return [(x - r, y), (x + r, y)] + [(x + r*cos(t), y + h - r + r*sin(t)) for t in np.linspace(0, pi, n)]
def low_arch(w, h, rise=.18, x=0, y=0, n=7): return [(x - w/2, y), (x + w/2, y)] + [(x + w/2*cos(t), y + h - rise + rise*sin(t)) for t in np.linspace(0, pi, n)]
def circle(r, x=0, y=0, n=20): return [(x + r*cos(t), y + r*sin(t)) for t in np.linspace(0, 2*pi, n, endpoint=False)]   # (x, y) = its middle
def star(r, k=.5, x=0, y=0, n=5, a0=90): return [(x + cos(rad(a0 + i*180/n))*r*(1 if i % 2 == 0 else k), y + sin(rad(a0 + i*180/n))*r*(1 if i % 2 == 0 else k)) for i in range(2*n)]
def moon(r, x=0, y=0, bite=.62, n=16):
    """a crescent, open to the right"""
    a = rad(52); R = np.linspace(a, 2*pi - a, n); q = [(x + r*cos(t), y + r*sin(t)) for t in R]; d = r*bite; r2 = math.hypot(r*cos(a) - d, r*sin(a)); b = math.atan2(r*sin(a), r*cos(a) - d); return q + [(x + d + r2*cos(t), y + r2*sin(t)) for t in np.linspace(2*pi - b, b, n)[1:-1]]
def heart(r, x=0, y=0, n=18): return [(x + r*.062*16*sin(t)**3, y + r*.062*(13*cos(t) - 5*cos(2*t) - 2*cos(3*t) - cos(4*t))) for t in np.linspace(0, 2*pi, n, endpoint=False)]
def leaf(l, w, n=6): return [(0, 0)] + [(w*sin(pi*k/n)**.8, l*k/n) for k in range(1, n)] + [(0, l)] + [(-w*sin(pi*k/n)**.8, l*k/n) for k in range(n - 1, 0, -1)]
def soft(P, r, k=3):
    """The outline with round corners."""
    A = np.asarray(P, float); out = []
    for p, a, b in zip(A, np.roll(A, 1, 0), np.roll(A, -1, 0)):
        u, v = a - p, b - p; e = min(r, np.linalg.norm(u)*.45, np.linalg.norm(v)*.45); q0, q1 = p + u/np.linalg.norm(u)*e, p + v/np.linalg.norm(v)*e; out += [tuple((1 - t)**2*q0 + 2*t*(1 - t)*p + t*t*q1) for t in np.linspace(0, 1, k + 1)]
    return out
def grown(P, d):
    """The outline moved outward by d (inward when negative)."""
    A = _ccw(P); e = np.roll(A, -1, 0) - A; e = e/np.maximum(np.linalg.norm(e, axis=1, keepdims=True), 1e-9); n = np.stack([e[:, 1], -e[:, 0]], 1); q = np.roll(n, 1, 0); return [tuple(v) for v in A + d*(n + q)/np.maximum(1 + (n*q).sum(1), .25)[:, None]]
def _ccw(P): P = np.asarray(P, float); return P if np.sum(P[:, 0]*np.roll(P[:, 1], -1) - np.roll(P[:, 0], -1)*P[:, 1]) > 0 else P[::-1]


# ---------------------------------------------------------------- basic pieces
def board(P, z0, z1, col, pat="plain", r=.02, holes=(), back=False, uv=None, face=None):
    """An outline made thick from z0 (behind) to z1 (front), the edges softly broken by r: walls, frames with holes, signs, stars. back: also close it behind.
    face: another colour for the front."""
    L = [_ccw(P)] + [_ccw(h)[::-1] for h in holes]; p, n, t, In, cc = [], [], [], [], []; r = min(r, abs(z1 - z0)*.45); f = face or col
    for A in L:
        e = np.roll(A, -1, 0) - A; e = e/np.maximum(np.linalg.norm(e, axis=1, keepdims=True), 1e-9); nn = np.stack([e[:, 1], -e[:, 0]], 1); q = np.roll(nn, 1, 0); c = (nn*q).sum(1); I = A - r*(nn + q)/np.maximum(1 + c, .3)[:, None]; In.append(I); sm = c > cos(rad(42)); av = nrm(nn + q); k = len(A)
        for i in range(k):
            j = (i + 1) % k; a = av[i] if sm[i] else nn[i]; b = av[j] if sm[j] else nn[i]; o = len(p)
            p += [(*A[i], z0), (*A[j], z0), (*A[i], z1 - r), (*A[j], z1 - r), (*A[i], z1 - r), (*A[j], z1 - r), (*I[i], z1), (*I[j], z1)]; s = .72; n += [(*a, 0), (*b, 0), (*a, 0), (*b, 0), (*a*s, s), (*b*s, s), (*a*s*.35, 1), (*b*s*.35, 1)]; cc += [col]*4 + [f]*4
            t += [(o, o + 1, o + 3), (o, o + 3, o + 2), (o + 4, o + 5, o + 7), (o + 4, o + 7, o + 6)]
    fl = np.vstack(In); tri = tessellate_polygon([[Vector((x, y, 0)) for x, y in I] for I in In]); o = len(p); p += [(x, y, z1) for x, y in fl]; n += [(0, 0, 1)]*len(fl); cc += [f]*len(fl); t += [(o + a, o + b, o + d) for a, b, d in tri]
    if back: fl = np.vstack(L); o = len(p); p += [(x, y, z0) for x, y in fl]; n += [(0, 0, -1)]*len(fl); cc += [col]*len(fl); t += [(o + a, o + b, o + d) for a, b, d in tri]
    return make(p, n, t, cc if face else col, pat, uv=uv)
def block(P, y0, y1, col, pat="plain", r=.03, top=None, under=False, sides_top=True):
    """A ground plan [(x, z), ...] made high from y0 to y1: houses that are not square, steps, plinths. top: another colour for the upper face."""
    m = board([(x, -z) for x, z in P], y0, y1, col, pat, r, back=under, face=top); q = dict(m); q["p"] = np.stack([m["p"][:, 0], m["p"][:, 2], -m["p"][:, 1]], 1); q["n"] = np.stack([m["n"][:, 0], m["n"][:, 2], -m["n"][:, 1]], 1); q["uv"] = _uv(q["p"], q["n"]); return q
def box(w, h, d, col, pat="plain", x=0, y=0, z=0, r=.03, top=None, under=False): return place(block([(-w/2, d/2), (w/2, d/2), (w/2, -d/2), (-w/2, -d/2)], 0, h, col, pat, r, top, under), x, y, z)
def round_plan(w, d, r=.3, k=3): return soft([(-w/2, d/2), (w/2, d/2), (w/2, -d/2), (-w/2, -d/2)], r, k)
def ring_plan(r, n=8, a0=None): a0 = pi/n if a0 is None else a0; return [(r*sin(a0 + 2*pi*i/n), r*cos(a0 + 2*pi*i/n)) for i in range(n)]
def walls(w, d, h, col, pat="plaster", y=0, r=.12, k=2):
    """Four walls with round corners, no lid and no floor (a roof and a plinth hide them). Net of about one metre, so that the shade under a roof stays under the roof."""
    return wall_ring(round_plan(w, d, r, k), y, y + h, col, pat)
def wall_ring(P, y0, y1, col, pat="plaster", step=1.15):
    """A wall along a closed ground plan [(x, z), ...]: towers, bays, houses with many corners. y1 may be a function of (x, z)."""
    A = np.asarray(P, float); A = A if np.sum(A[:, 0]*np.roll(A[:, 1], -1) - np.roll(A[:, 0], -1)*A[:, 1]) < 0 else A[::-1]; hi = y1 if callable(y1) else lambda x, z: y1; e = np.roll(A, -1, 0) - A; L = np.linalg.norm(e, axis=1); n = np.stack([-e[:, 1], e[:, 0]], 1)/L[:, None]; q = np.roll(n, 1, 0); sm = (n*q).sum(1) > cos(rad(50)); av = nrm(n + q); p, nn, t, uv = [], [], [], []; s0 = 0.0
    for i in range(len(A)):
        j = (i + 1) % len(A); k = max(1, math.ceil(L[i]/step - .3)); na, nb = (av[i] if sm[i] else n[i]), (av[j] if sm[j] else n[i]); m = max(1, math.ceil((max(hi(*A[i]), hi(*A[j])) - y0)/step - .3)); o = len(p)
        for a in range(k + 1):
            f = a/k; x, z = A[i] + e[i]*f; c = na*(1 - f) + nb*f if k == 1 else (na if a == 0 else nb if a == k else n[i])
            for b in range(m + 1): p.append((x, y0 + (hi(x, z) - y0)*b/m, z)); nn.append((c[0], 0, c[1])); uv.append((s0 + L[i]*f, p[-1][1]))
        t += [r for a in range(k) for b in range(m) for u in [o + a*(m + 1) + b] for r in ((u, u + m + 1, u + m + 2), (u, u + m + 2, u + 1))]; s0 += L[i]
    return make(p, nn, t, col, pat, uv=uv, step=99)
def sheet(G, col, pat="plain", b=None, uv=None, out=None, close=False):
    """A net of points (rows, columns, 3) as a surface: cloth, awnings, water, curved roofs. out: a direction or a point list that says which side is seen."""
    G = np.asarray(G, float); r, c = G.shape[:2]; I = np.arange(r*c).reshape(r, c); I = np.hstack([I, I[:, :1]]) if close else I; a, b_, d, e = I[:-1, :-1].ravel(), I[:-1, 1:].ravel(), I[1:, :-1].ravel(), I[1:, 1:].ravel(); t = np.vstack([np.stack([a, d, b_], 1), np.stack([b_, d, e], 1)]); p = G.reshape(-1, 3)
    g = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]]); n = np.zeros_like(p)
    for k in range(3): np.add.at(n, t[:, k], g)
    n = nrm(n); o = np.array((0, 1, .4)) if out is None else np.asarray(out, float); o = np.broadcast_to(o, p.shape) if o.ndim == 1 else o.reshape(-1, 3); w = (n*o).sum(1) < 0; n[w] = -n[w]
    if uv is None: s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(G, axis=0), axis=2).mean(1))]); q = np.concatenate([np.zeros((r, 1)), np.cumsum(np.linalg.norm(np.diff(G, axis=1), axis=2), axis=1)], 1); q = q - q.mean(1, keepdims=True); uv = np.stack([q, np.repeat(s[:, None], c, 1)], 2).reshape(-1, 2)
    return make(p, n, t, col, pat, 0 if b is None else np.asarray(b, float).reshape(-1), uv)
def spin(prof, col, pat="plain", n=16, x=0, y=0, z=0, crease=40, sx=1.0, sz=1.0, a0=0.0, a1=360.0):
    """A turned part: (radius, height) from below to above on the outside, spun round the y axis: posts, cups, domes, cones, lamps. Corners sharper than `crease` degrees stay sharp."""
    P = np.asarray(prof, float); d = np.diff(P, axis=0); a = np.degrees(np.arctan2(d[:, 1], d[:, 0])); L = np.concatenate([[0], np.cumsum(np.hypot(d[:, 0], d[:, 1]))]); A = np.radians(np.linspace(a0, a1, n + 1)); R = P[:, 0].max(); M = []; i = 0
    for j in range(1, len(P)):
        if j < len(P) - 1 and abs((a[j] - a[j - 1] + 180) % 360 - 180) <= crease: continue
        Q = P[i:j + 1]; e = np.gradient(Q, axis=0) if len(Q) > 2 else np.repeat(np.diff(Q, axis=0), 2, 0); e = e/np.maximum(np.hypot(e[:, 0], e[:, 1])[:, None], 1e-9); p = np.array([[(r*sin(t)*sx, h, r*cos(t)*sz) for t in A] for r, h in Q]).reshape(-1, 3); nn = np.array([[(ey*sin(t)/sx, -ex, ey*cos(t)/sz) for t in A] for ex, ey in e]).reshape(-1, 3)
        k = n + 1; I = np.arange(len(Q)*k).reshape(-1, k); q0, q1, q2, q3 = I[:-1, :-1].ravel(), I[:-1, 1:].ravel(), I[1:, :-1].ravel(), I[1:, 1:].ravel(); uv = np.array([[(t*R, l) for t in A] for l in L[i:j + 1]]).reshape(-1, 2)
        M.append(make(p, nn, np.vstack([np.stack([q0, q1, q3], 1), np.stack([q0, q3, q2], 1)]), col, pat, uv=uv)); i = j
    return place(join(M), x, y, z)
def ball(r, col, pat="plain", x=0, y=0, z=0, n=14, k=7, s=(1, 1, 1), low=-90): return place(spin([(r*cos(rad(a)), r*sin(rad(a))) for a in np.linspace(low, 90, k + 1)], col, pat, n, crease=180), x, y, z, s=s)
def disc(r, y, col, pat="plain", n=20, x=0, z=0, r0=0.0):
    """a flat round (or a ring from r0 to r) that looks up"""
    A = np.linspace(0, 2*pi, n + 1); p = [(x + q*sin(t), y, z + q*cos(t)) for q in ((r0, r) if r0 else (0, r)) for t in A]; k = n + 1; return make(p, [(0, 1, 0)]*len(p), [(i, i + 1, k + i + 1) for i in range(n)] + [(i, k + i + 1, k + i) for i in range(n)], col, pat)
def tube(P, r, col, pat="plain", n=8, segs=None, close=False, ends=True, flat=1.0):
    """A cord, pipe or rail along points; r one number or one per point."""
    P = np.asarray(P, float); segs = segs or (len(P) - 1 if len(P) < 3 else (len(P) - 1)*3); C, R = curve(P, segs, close), np.interp(np.linspace(0, 1, segs + 1), np.linspace(0, 1, np.size(r) if np.size(r) > 1 else 2), r if np.size(r) > 1 else (r, r)); T = nrm(np.gradient(C, axis=0)); N = np.zeros_like(T); u = np.array((0, 1., 0)) if abs(T[0, 1]) < .9 else np.array((1., 0, 0))
    for i in range(len(T)): u = u - T[i]*(u @ T[i]); u = u/np.linalg.norm(u); N[i] = u
    B = np.cross(T, N); A = np.linspace(0, 2*pi, n + 1); q = np.cos(A)[None, :, None]*B[:, None] + np.sin(A)[None, :, None]*N[:, None]*flat; p = C[:, None] + q*R[:, None, None]; L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]); k = n + 1; m = len(C); I = np.arange(m*k).reshape(m, k); a, b, c, d = I[:-1, :-1].ravel(), I[:-1, 1:].ravel(), I[1:, :-1].ravel(), I[1:, 1:].ravel()
    p, nn, uv = p.reshape(-1, 3), nrm(q).reshape(-1, 3), np.stack([np.tile(A*R.max(), m), np.repeat(L, k)], 1); t = np.vstack([np.stack([a, b, d], 1), np.stack([a, d, c], 1)])
    if ends and not close:
        for i, s in ((0, -1), (m - 1, 1)): o = len(p); p = np.vstack([p, C[i:i + 1] + T[i:i + 1]*s*R[i]*.35, p[I[i]]]); nn = np.vstack([nn, T[i:i + 1]*s, nrm(nn[I[i]]*.6 + T[i]*s)]); uv = np.vstack([uv, np.zeros((k + 1, 2))]); t = np.vstack([t, [(o, o + 1 + j, o + 2 + j) for j in range(n)]])
    return make(p, nn, t, col, pat, uv=uv)
def curve(P, m, close=False):
    """Smooth way through points: m + 1 places."""
    P = np.asarray(P, float)
    if len(P) == 2: return P[0] + (P[1] - P[0])*np.linspace(0, 1, m + 1)[:, None]
    Q = np.vstack([P[-2], P, P[1]]) if close else np.vstack([2*P[0] - P[1], P, 2*P[-1] - P[-2]]); out = []
    for u in np.linspace(0, len(P) - 1, m + 1): i = min(int(u), len(P) - 2); t = u - i; a, b, c, d = Q[i:i + 4]; out.append(.5*(2*b + (c - a)*t + (2*a - 5*b + 4*c - d)*t*t + (3*b - a - 3*c + d)*t**3))
    return np.array(out)
def rod(a, b, r, col, n=6, pat="plain"): return tube([a, b], r, col, pat, n, 1)


# ---------------------------------------------------------------- roofs
def slope(w, top, eave, swing=1.34):
    """The line of a storybook roof: steep at the ridge, swinging out at the eaves. -> function x -> height. w: half width at the eaves; swing 1 = straight."""
    return lambda x: top - (top - eave)*(1 - np.maximum(1 - np.clip(np.abs(np.asarray(x, float))/w, 0, 1), 0)**swing)
def gable(w, d, y, h, col, pat="tiles", over=.4, front=.28, swing=1.34, thick=.13, trim="white", ridge=None, lift=.10, n=10):
    """Roof with a gable to the front: over a house w wide and d deep whose walls end at y; the ridge lies h higher and runs from front to back. -> meshes. Use gable_wall() for the wall below it."""
    W = w/2 + over; f = slope(W, y + h, y - lift, swing); x = np.linspace(0, W, n + 1); H = f(x); s = np.concatenate([[0], np.cumsum(np.hypot(np.diff(x), np.diff(H)))]); D = d/2 + front; M = []; tx, ty = np.gradient(x), np.gradient(H); l = np.hypot(tx, ty); nx, ny = -ty/l, tx/l
    for q in (-1, 1):
        for up, off in ((1, 0), (-1, -thick)):
            X, Y = x + nx*off, H + ny*off; X[0] = 0 if not off else X[0]*0; G = np.array([[(q*a, b, z) for z in (D, -D)] for a, b in zip(X, Y)]); M.append(make(G.reshape(-1, 3), np.repeat(np.stack([q*nx, ny, 0*nx], 1)*up, 2, 0), [k for i in range(n) for k in ((2*i, 2*i + 1, 2*i + 3), (2*i, 2*i + 3, 2*i + 2))], col, pat if up > 0 else "plain", uv=np.array([[(z, t) for z in (D, -D)] for t in s]).reshape(-1, 2), step=3.2 if up > 0 else 99))
        a, b = (q*x[-1], H[-1]), (q*(x[-1] - nx[-1]*thick), H[-1] - ny[-1]*thick); M.append(make([(*a, D), (*a, -D), (*b, D), (*b, -D)], [(q*.6, -.8, 0)]*4, [(0, 1, 3), (0, 3, 2)], trim))
    t = thick + .10; band = [(q, v + .035) for q, v in zip(np.concatenate([-x[::-1], x[1:]]), np.concatenate([H[::-1], H[1:]]))]; P = band + [(q - (0 if abs(q) < 1e-6 else math.copysign(.05, q)), v - t) for q, v in band[::-1]]
    for s_ in (1, -1): m = board(P, D - .02, D + .07, trim, r=.02, back=True); M.append(m if s_ > 0 else place(m, turn=180))
    M.append(tube([(0, y + h + .03, D + .05), (0, y + h + .03, -D - .05)], .085, ridge or col, n=8, segs=1)); return M
def gable_wall(w, d, y0, y, h, col, pat="plaster", over=.4, swing=1.34, lift=.10, drop=.09, step=1.15):
    """The body of a house whose front and back run up into the gable (same numbers as gable()). A net without floor and lid."""
    f = slope(w/2 + over, y + h, y - lift, swing); k = max(4, 2*round(w/2/step)); X = np.linspace(-w/2, w/2, k + 1); m = max(3, round((y + h*.5 - y0)/step)); M = []
    for s in (1, -1):
        G = np.array([[(x*s, y0 + (float(f(x)) - drop - y0)*j/m, s*d/2) for x in X] for j in range(m + 1)]); M.append(sheet(G, col, pat, uv=np.array([[(x, q[1]) for x, q in zip(X, r)] for r in G]).reshape(-1, 2), out=(0, 0, s)))
        a, b = max(1, round(d/step)), max(1, round((y - y0)/step)); e = float(f(w/2)) - drop; G = np.array([[(s*w/2, y0 + (e - y0)*j/b, -s*d/2*(2*i/a - 1)) for i in range(a + 1)] for j in range(b + 1)]); M.append(sheet(G, col, pat, uv=np.array([[(d*(i/a - .5), q[1]) for i, q in enumerate(r)] for r in G]).reshape(-1, 2), out=(s, 0, 0)))
    for m_ in M: m_["step"][:] = 99
    return M
def hip(w, d, y, h, col, pat="tiles", over=.4, ridge=0.0, swing=1.3, thick=.13, trim="white", lift=.08, n=7, hips=None):
    """Roof that slopes to all four sides. ridge: length of the ridge along the longer side (0 = one point)."""
    A, B = w/2 + over, d/2 + over; rx, rz = (ridge/2, 0) if w >= d else (0, ridge/2); T = np.linspace(0, 1, n + 1); H = y - lift + (h + lift)*np.maximum(1 - T, 0)**swing; M = []
    def ringp(t): a, b = rx + (A - rx)*t, rz + (B - rz)*t; return [(-a, b), (a, b), (a, -b), (-a, -b)]
    R = [ringp(t) for t in T]
    for k in range(4):
        j = (k + 1) % 4; o = [(0, 0, 1), (1, 0, 0), (0, 0, -1), (-1, 0, 0)][k]; run = (B - rz) if k % 2 == 0 else (A - rx); L = np.concatenate([[0], np.cumsum(np.hypot(np.diff(T)*run, np.diff(H)))]); dy = np.gradient(H); dr = np.gradient(T)*run; q = np.hypot(dy, dr); nn = np.stack([np.array(o)*(-dy[i]/q[i]) + np.array((0, dr[i]/q[i], 0)) for i in range(n + 1)])
        G, N, U = [], [], []
        for i in range(n + 1): a, b = R[i][k], R[i][j]; al = 0 if k % 2 == 0 else 1; G += [(a[0], H[i], a[1]), (b[0], H[i], b[1])]; N += [nn[i]]*2; U += [((a[al])*(1 if k in (0, 3) else -1), L[i]), ((b[al])*(1 if k in (0, 3) else -1), L[i])]
        M.append(make(G, N, [q for i in range(n) for q in ((2*i, 2*i + 1, 2*i + 3), (2*i, 2*i + 3, 2*i + 2))], col, pat, uv=U))
        a, b = R[-1][k], R[-1][j]; e = y - lift; M.append(make([(a[0], e, a[1]), (b[0], e, b[1]), (a[0], e - thick, a[1]), (b[0], e - thick, b[1])], [o]*4, [(0, 1, 3), (0, 3, 2)], trim))
    M.append(make([(-A, y - lift - thick, B), (A, y - lift - thick, B), (A, y - lift - thick, -B), (-A, y - lift - thick, -B)], [(0, -1, 0)]*4, [(0, 1, 2), (0, 2, 3)], trim))
    for k in range(4): M.append(tube([(R[i][k][0], H[i] + .02, R[i][k][1]) for i in (0, n//3, 2*n//3, n)], .065, hips or col, n=6, segs=n))
    if ridge: M.append(tube([(-rx, y + h + .03, -rz), (rx, y + h + .03, rz)], .08, hips or col, n=8, segs=1))
    return M
def cone(r, y, h, col, pat="tiles", swing=1.35, thick=.12, trim="white", n=20, k=7, lift=0.0):
    """Pointed round roof (tower), swinging out at the eaves. r: radius at the eaves."""
    T = np.linspace(0, 1, k + 1); P = [(r*t, y - lift + (h + lift)*(1 - t)**swing) for t in T][::-1]; return [spin(P, col, pat, n, crease=180), spin([(r - .10, y - lift - thick), (r, y - lift - thick), (r, y - lift)], trim, n=n)]
def dome(r, y, h, col, pat="plain", n=24, k=8, ribs=0, rib="white", rr=.05):
    P = [(r*cos(rad(a)), y + h*sin(rad(a))) for a in np.linspace(0, 90, k + 1)]; return [spin(P, col, pat, n, crease=180)] + [tube([(r*1.004*cos(rad(a))*sin(t), y + h*1.004*sin(rad(a)), r*1.004*cos(rad(a))*cos(t)) for a in np.linspace(0, 88, 6)], rr, rib, n=5, segs=k) for t in np.linspace(0, 2*pi, ribs, endpoint=False)]


# ---------------------------------------------------------------- parts of a house, in the space of a wall (see on())
def pane(P, z=.02, lit="glass"):
    """Glass that mirrors the sky by day and shines warmly in the evening. The outline knows its height and width."""
    A = _ccw(P); lo, hi = A.min(0), A.max(0); u = (A - lo)/(hi - lo); m = make(np.column_stack([A, np.full(len(A), z)]), [(0, 0, 1)]*len(A), tessellate_polygon([[Vector((x, y, 0)) for x, y in A]]), "sky", lit, b=u[:, 0], uv=A - (lo + hi)/2*(1, 0) - (0, lo[1]), open_=True); m["c"][:, 0] = u[:, 1]; return m
def frame(P, t=.09, z=.07, col="white", r=.02): return board(grown(P, t), -.02, z, col, r=r, holes=[P])
def window(w=.9, h=1.1, kind="arch", bars=(1, 1), col="white", sill="white", flowers=None, shutters=None, lit="glass", t=.09, hood=None):
    """A window with its lower middle at (0, 0). kind: arch, rect, low (flat bow), round (middle at (0, 0)). bars: how many upright and lying bars. flowers: list of colours -> box with flowers.
    shutters: colour. hood: colour of a small roof."""
    P = {"arch": lambda: arch(w, h), "rect": lambda: rect(w, h), "low": lambda: low_arch(w, h, w*.16), "round": lambda: circle(w/2, n=22)}[kind](); M = [frame(P, t, .08, col), pane(P, lit=lit)]; nx, ny = bars; y0 = -w/2 if kind == "round" else 0; hh = w if kind == "round" else h; top = lambda x: (math.sqrt(max((w/2)**2 - x*x, 0)) if kind == "round" else h - w/2 + math.sqrt(max((w/2)**2 - x*x, 0)) if kind == "arch" else h - (w*.16*(1 - math.sqrt(max(1 - (2*x/w)**2, 0))) if kind == "low" else 0))
    for i in range(nx): x = w*((i + 1)/(nx + 1) - .5); a = -math.sqrt(max((w/2)**2 - x*x, 0)) if kind == "round" else 0; M.append(board(rect(.045, top(x) - a, x, a), .0, .055, col, r=.01))
    for i in range(ny): y = y0 + hh*(i + 1)/(ny + 1); lim = 2*math.sqrt(max((w/2)**2 - (y if kind == "round" else max(y - (h - w/2), 0))**2, 0)) if kind in ("round", "arch") else w; M.append(board(rect(lim, .045, 0, y - .022), .0, .05, col, r=.01))
    if sill and kind != "round": M.append(box(w + 2*t + .14, .07, .17, sill, y=-.10, z=.085, r=.02, under=True))
    if flowers: M += planter(w + .1, flowers, y=-.34 if sill and kind != "round" else y0 - .36, z=.19)
    if shutters and kind != "round": S = board(rect(w*.42, h*(.98 if kind == "rect" else .92)), 0, .06, shutters, "planks", .015); M += [place(S, s*(w*.71 + t), .02, .0) for s in (-1, 1)]
    if hood: M += awning(w + .5, hood, y=h + t + .10, out=.42, drop=.26, n=5)
    return M
def planter(w, colours=("pink", "white", "gold"), y=0, z=.15, box_="wood", green="mint", full=1.0):
    """A box full of flowers, its lower middle at (0, y)."""
    R = np.random.RandomState(int(w*100) + len(colours)); k = max(1, round(w/.75)); M = [box(w, .19, .24, box_, "boards", y=y, z=z, r=.025, under=True)]
    M.append(fluffy([((w*((i + .5)/(2*k) - .5), y + .21 + .02*(i % 2), z), (w/k*.34, (.13 + .02*(i % 2))*full, .15*full)) for i in range(2*k)], green, int(w*10), 1, ground=y + .12))
    n = max(4, round(w/.12))
    for i in range(n): M.append(place(small_bloom(colours[i % len(colours)]), w*((i + .5)/n - .5)*.94, y + .27 + .065*(i % 2) + R.uniform(-.012, .02), z + .10 + .03*(i % 2 == 0), turn=R.uniform(-30, 30), tilt=-28, lean=R.uniform(0, 72), s=.058))
    return M
def door(w=1.0, h=1.95, col="teal", kind="arch", frame_="white", window_="round", knob="gold", two=False, step="stone", pat="planks"):
    """A door with its lower middle at (0, 0). window_: round, arch, rect, star or None; two: two wings."""
    P = {"arch": lambda: arch(w, h), "rect": lambda: rect(w, h), "low": lambda: low_arch(w, h, w*.16)}[kind](); wy = h*.66; W = {"round": lambda x, k: circle(w*.17*k, x, wy, 14), "arch": lambda x, k: arch(w*.34*k, h*.26, x, wy - h*.13, 6), "rect": lambda x, k: rect(w*.42*k, h*.24, x, wy - h*.12), "star": lambda x, k: star(w*.20*k, .55, x, wy)}; xs = (-w/4, w/4) if two else (0,); k = .8 if two else 1
    holes = [W[window_](x, k) for x in xs] if window_ else []; M = [frame([(x, y if y > .01 else -.02) for x, y in P], .11, .10, frame_), *bright(board(P, -.02, .05, col, pat, .02, holes=holes))] + [m for x in xs if window_ for m in (pane(W[window_](x, k*1.04), .015), frame(W[window_](x, k), .035, .07, frame_, .01))]
    if two: M.append(board(rect(.03, h - w*.02), .0, .062, frame_, r=.008))
    M += [place(spin([(.0, 0), (.036, .012), (.042, .045), (.028, .075), (0, .082)], knob, "shine", 6), x, h*.44, .05, tilt=90) for x in ((-.09, .09) if two else (w*.34,))]
    if step: M.append(box(w + .5, .12, .55, step, "stone", y=-.0, z=.30, r=.04))
    return M
def awning(w, col="coral", y=0, out=.75, drop=.42, n=8, side_="white", valance=.13):
    """A striped cloth roof over a window: its upper edge at height y on the wall. The colour takes turns with white."""
    k = n*4; rows = [(0, 0), (-drop*.18, out*.35), (-drop*.55, out*.74), (-drop*.86, out*.97), (-drop, out*1.02)]; G = [[((i/k - .5)*w*(1 + .03*j), y + a, b) for i in range(k + 1)] for j, (a, b) in enumerate(rows)]; G.append([((i/k - .5)*w*1.13, y - drop - valance*(.35 + .65*abs(sin(pi*i/4))), out*1.03) for i in range(k + 1)])
    u = np.tile(np.linspace(0, n, k + 1), (6, 1)); v = np.repeat(np.linspace(0, 1, 6)[:, None], k + 1, 1); M = [sheet(G, col, "stripe", uv=np.stack([u, v], 2).reshape(-1, 2), out=(0, .8, .7))]; tri = [(0, y), (out*.98, y - drop*.92), (0, y - drop*.92)]
    return M + [place(board(tri, -.012, .012, side_, r=.004, back=True), s*(w/2 + .015*w), 0, 0, turn=-90) for s in (-1, 1)]
def lantern(col="navy", y=0, out=.26):
    """A small lamp on the wall, hanging from an arm."""
    return [board(soft(rect(.10, .26, 0, y - .05), .04), 0, .03, col, r=.01), tube([(0, y + .12, .02), (0, y + .20, out*.55), (0, y + .13, out)], .016, col, n=5, segs=5), spin([(.12, 0), (.10, .035), (.03, .09), (0, .10)], col, "shine", 10, 0, y + .02, out), spin([(0, -.21), (.062, -.19), (.085, -.10), (.074, .02)], "lamp", "lamp", 10, 0, y, out)]
def sign(w, h, col="navy", y=0, z=.0, r=.09, edge=None): return bright(board(soft(rect(w, h, 0, y), r), z, z + .08, col, r=.02)) + ([board(grown(soft(rect(w, h, 0, y), r), .05), z - .02, z + .045, edge, r=.015)] if edge else [])
def shape(P, col, y=0, x=0, z=.08, d=.04, pat="plain"): return [board([(a + x, b + y) for a, b in P], z - .01, z + d, col, pat, .012)]
def open_book(s=1.0, page="white", cover="navy"):
    """An open book, flat, its middle at (0, 0): sign of the study town."""
    q = [(.02, -.11), (.13, -.135), (.40, -.10), (.40, .15), (.13, .115), (.02, .14)]; L = [(x*s, y*s) for x, y in q]; return [board(L, .0, .05*s, page, r=.012), board([(-x, y) for x, y in L], .0, .05*s, page, r=.012)]
def bunting(a, b, colours=("coral", "gold", "teal", "pink"), n=9, sag=.35, s=.20):
    """A cord with little flags from a to b."""
    a, b = np.array(a, float), np.array(b, float); at = lambda t: a + (b - a)*t - np.array((0, sag*4*t*(1 - t), 0)); M = [tube([at(t) for t in np.linspace(0, 1, 5)], .010, "white", n=4, segs=10, ends=False)]; d = nrm((b - a)*(1, 0, 1)); up = np.array((0, 1, 0)); nn = np.cross(d, up)
    for i in range(n): p = at((i + .5)/n); q = [p - d*s*.5, p + d*s*.5, p - up*s*1.15]; M += [make(q, [nn*k]*3, [(0, 1, 2)], colours[i % len(colours)]) for k in (1, -1)]
    return M


# ---------------------------------------------------------------- green things
def bloom(col="white", n=5, heart_="gold"):
    """A small flower, 2 units wide, that looks toward +z."""
    p, nn, t, c = [(0, 0, .18)], [(0, .2, 1)], [], [heart_]
    for i in range(n):
        a0 = 2*pi*i/n; o = len(p)
        for a, r, z in ((a0 - .5, .52, .10), (a0 - .26, 1.0, -.05), (a0 + .26, 1.0, -.05), (a0 + .5, .52, .10), (a0, .24, .16)): p.append((cos(a)*r, sin(a)*r, z)); nn.append((cos(a)*.35*r, sin(a)*.35*r + .2, 1)); c.append(col)
        t += [(o + 4, o, o + 1), (o + 4, o + 1, o + 2), (o + 4, o + 2, o + 3)]
    o = len(p); p += [(cos(a)*.27, sin(a)*.27, .19) for a in np.linspace(0, 2*pi, 6, endpoint=False)] + [(0, 0, .27)]; nn += [(0, .2, 1)]*7; c += [heart_]*7; t += [(o + 6, o + i, o + (i + 1) % 6) for i in range(6)]; return make(p, nn, t, c, open_=True)
def small_bloom(col="white", heart_="gold"):
    """The same flower for places where it is seen from further away: 11 triangles."""
    p, t, c = [(0, 0, .16)], [], [heart_]
    for i in range(5):
        a = 2*pi*i/5; o = len(p); p += [(cos(a - .55)*.62, sin(a - .55)*.62, .06), (cos(a)*1.02, sin(a)*1.02, -.02), (cos(a + .55)*.62, sin(a + .55)*.62, .06), (0, 0, .10)]; c += [col]*4; t += [(o + 3, o, o + 1), (o + 3, o + 1, o + 2)]
    o = len(p); p += [(cos(a)*.30, sin(a)*.30, .15) for a in (.5, 2.6, 4.7)]; c += [heart_]*3; t += [(o, o + 1, o + 2)]; return make(p, [(x*.3, y*.3 + .2, 1) for x, y, _ in p], t, c, open_=True)
def leafball(c, r, rows, seed, col="mint", lobes=9, whole=None, end=2.2, wob=.07, fine=False):
    """A crown of leaves: rings of round lobes that lie over each other like tiles; crisp edges, soft light. whole = (middle, size) of the big form whose light it takes on."""
    R = np.random.RandomState(seed*13 + 5); c, r = np.array(c, float), np.ones(3)*np.asarray(r, float); th = np.linspace(0, end, rows + 1); th[1] *= .92; M = []
    for i in range(rows - 1, -1, -1):
        k = max(5, int(round(lobes*max(sin((th[i] + th[i + 1])/2*.98), .42)/.95))); n = k*4; A = np.linspace(0, 2*pi, n, endpoint=False) + R.uniform(0, 6); am = R.uniform(.7, 1.25, k); G = []; Bc = []
        for j, (t0, lift) in enumerate(((max(th[i] - .16, .0), -.035), ((th[i]*.45 + th[i + 1]*.55), .015), (None, .055)) if fine else ((max(th[i] - .10, .0), -.02), (None, .055))):
            row = []
            for q, a in enumerate(A): l = abs(sin(pi*(q % 4)/4)); t = t0 if t0 is not None else th[i + 1] - .13 + .27*l**.7*am[q//4]; f = 1 + lift + wob*sin(a*2 + seed)*sin(t) + (.03*l if j else 0); row.append(c + r*f*np.array([sin(t)*cos(a), cos(t), sin(t)*sin(a)]))
            G.append(row); Bc.append(np.full(n, ((0, .5, 1) if fine else (.15, 1))[j]))
        G = np.array(G); s0 = nrm((G.reshape(-1, 3) - c)/r); m = sheet(G, col, "leaf", np.array(Bc), out=s0, close=True); own = nrm(m["n"]*.35 + s0*.65); m["n"] = nrm(own*.55 + nrm((m["p"] - np.array(whole[0]))/np.array(whole[1]))*.45) if whole else own; M.append(m)
    return join(M)
def ico(n):
    t = (1 + 5**.5)/2; V = [nrm(np.array(v, float)) for v in [(-1, t, 0), (1, t, 0), (-1, -t, 0), (1, -t, 0), (0, -1, t), (0, 1, t), (0, -1, -t), (0, 1, -t), (t, 0, -1), (t, 0, 1), (-t, 0, -1), (-t, 0, 1)]]; T = [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]
    for _ in range(n):
        mid, U = {}, []
        def m(a, b):
            k = (min(a, b), max(a, b))
            if k not in mid: mid[k] = len(V); V.append(nrm(V[a] + V[b]))
            return mid[k]
        for a, b, c in T: x, y, z = m(a, b), m(b, c), m(c, a); U += [(a, x, z), (b, y, x), (c, z, y), (x, y, z)]
        T = U
    return np.array(V), np.array(T)
def fluffy(B, col="leaf1", seed=1, sub=2, whole=None, own=.68, bump=.05, ground=None):
    """Leaves like a summer cloud: a heap of soft balls [(middle, size), ...] that keep their edges; what lies inside another ball is left out. The material draws the leafy edge of light and the light tips.
    sub: 1 = 80, 2 = 320 triangles for a whole ball. whole = (middle, size) of the big form whose light it takes on."""
    R = np.random.RandomState(seed); V, T = ico(sub); M = []; B = [(np.array(c, float), np.ones(3)*np.asarray(r, float)) for c, r in B]
    for i, (c, r) in enumerate(B):
        Q = np.linalg.qr(R.normal(size=(3, 3)))[0]; u = V @ Q.T; f = 1 + bump*(np.sin(u[:, 0]*5 + R.uniform(0, 6)) + np.sin(u[:, 1]*6 + R.uniform(0, 6)) + np.sin(u[:, 2]*5 + R.uniform(0, 6)))/1.7; P = c + u*r*f[:, None]; inside = np.zeros(len(P), bool)
        for j, (d, q) in enumerate(B):
            if j != i: inside |= (((P - d)/(q*.965))**2).sum(1) < 1
        if ground is not None: inside |= P[:, 1] < ground
        t = T[~inside[T].all(1)]; use = np.unique(t)
        if not len(use): continue
        k = np.full(len(P), -1); k[use] = np.arange(len(use)); p, n = P[use], nrm(u/r)[use]; n = nrm(n*own + nrm((p - np.array(whole[0]))/np.array(whole[1]))*(1 - own)) if whole else n; M.append(make(p, n, k[t], col, "fluff", R.rand(), uv=np.zeros((len(p), 2)), step=99, hold=.16))
    return join(M)
def dabs(m, n, size, col, seed=3, gap=1.5, lift=30):
    """Single leaves or petals on a heap of leaves: four triangles each; they break up the outline."""
    R = np.random.RandomState(seed); P, N = m["p"], m["n"]; pick = []; V, T, S = [], [], []
    for i in R.permutation(len(P)):
        if all(np.linalg.norm(P[i] - P[j]) > size*gap for j in pick): pick.append(i)
        if len(pick) >= n: break
    for i in pick:
        n0 = N[i]; t = R.normal(size=3) + [0, -.4, 0]; t = nrm(t - n0*(t @ n0)); e = rad(R.uniform(lift*.4, lift*1.3)); d = t*cos(e) + n0*sin(e); x = np.cross(n0, t); L = size*R.uniform(.8, 1.2); w = L*.36; b = P[i] - n0*size*.06; o = len(V)
        V += [b, b + d*L*.35 + x*w, b + d*L*.75 + x*w*.8, b + d*L, b + d*L*.75 - x*w*.8, b + d*L*.35 - x*w]; S += [n0]*6; T += [(o, o + 1, o + 2), (o, o + 2, o + 3), (o, o + 3, o + 4), (o, o + 4, o + 5)]
    return make(V, S, T, col, open_=True)
def bush(r=.45, col="mint", flowers=None, seed=0, sub=1, long=1.0):
    """A soft bush, its foot at the origin; long > 1 makes a hedge along x."""
    R = np.random.RandomState(seed + 3); k = 3 if long < 1.3 else int(round(long*2.4)); B = [((r*long*.62*(2*i/(k - 1) - 1)*(1 + R.uniform(-.08, .08)), r*(.44 + (.20 if i % 2 else R.uniform(-.03, .03))), r*R.uniform(-.06, .06)), r*np.array([.62, .60 + R.uniform(-.04, .06), .66])) for i in range(k)] + [((r*long*.36*q, r*.40, r*.42*s), r*np.array([.50, .46, .42])) for q in (-1, 1) for s in (1, -1)]
    m = fluffy(B, col, seed + 1, sub, ((0, r*.2, 0), (r*long, r, r)), ground=-.05); M = [m]
    if flowers:
        pick = []
        for i in R.permutation(len(m["p"])):
            if m["n"][i, 1] > -.05 and m["p"][i, 1] > r*.3 and all(np.linalg.norm(m["p"][i] - m["p"][j]) > r*.42 for j in pick): pick.append(i)
            if len(pick) == int(9*long): break
        for q, i in enumerate(pick): n0 = m["n"][i]; M.append(place(small_bloom(flowers[q % len(flowers)]), *(m["p"][i] + n0*.01), turn=math.degrees(math.atan2(n0[0], n0[2])), tilt=-math.degrees(math.asin(np.clip(n0[1], -1, 1))), lean=0, s=.062))
    return M
def pot(col="terra", plant="bush", s=1.0, flowers=("white", "pink"), seed=1, green="mint"):
    """A pot, foot at the origin, with a round bush ("bush"), flowers ("flowers") or a little ball tree ("tree")."""
    M = [spin([(.13, 0), (.19, .26), (.225, .27), (.225, .35), (.19, .35), (.18, .30), (0, .30)], col, n=12)]
    if plant == "tree": M += [rod((0, .3, 0), (0, 1.0, 0), .032, "wood"), fluffy([((0, .58, 0), .25), ((0, .92, 0), .19), ((0, 1.18, 0), .125)], green, seed, 1, bump=.03)]
    else: M += place(bush(.27, green, flowers if plant == "flowers" else None, seed), 0, .26, 0)
    return place(M, s=s)
def crown(balls, whole, col="leaf1"): return [leafball(c, r, n, i, col, l, whole) for i, (c, r, n, l) in enumerate(balls)]
def trunk(P, r, col="bark", n=7): return tube(P, r, col, n=n, segs=(len(P) - 1)*2)


# ---------------------------------------------------------------- finishing
def dense(m):
    """Cuts long edges in halves (longer than the `step` of their corners): the shade in the corners of a big face must not run over the whole face. No cracks: both neighbours of an edge cut it."""
    m = dict(m)
    for _ in range(6):
        P, T = m["p"], m["t"]; E = np.sort(np.vstack([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1); U, inv = np.unique(E, axis=0, return_inverse=True); inv = inv.reshape(-1); a, b = U.T; far = (np.linalg.norm(P[a] - P[b], axis=1) > np.minimum(m["step"][a], m["step"][b])) & ~m["open"][a]
        if not far.any(): break
        spot = np.unique(np.round(P*1e4).astype(np.int64), axis=0, return_inverse=True)[1].reshape(-1); k = np.sort(np.stack([spot[a], spot[b]], 1), 1); cut = {tuple(q) for q in k[far].tolist()}; ids = np.where(np.array([tuple(q) in cut for q in k.tolist()]) & ~m["open"][a])[0]; n = len(T); e = np.full(len(U), -1); e[ids] = len(P) + np.arange(len(ids)); A, B = U[ids].T
        for q in ("p", "n", "c", "uv", "step", "hold"): m[q] = np.concatenate([m[q], (m[q][A] + m[q][B])/2])
        m["n"] = nrm(m["n"]); m["c"][len(P):, 1], m["c"][len(P):, 3] = m["c"][A, 1], m["c"][A, 3]; m["open"] = np.concatenate([m["open"], m["open"][A]]); e = e[np.stack([inv[:n], inv[n:2*n], inv[2*n:]], 1)]; out = []
        for (a, b, c), (x, y, z) in zip(T.tolist(), e.tolist()):
            w = (x >= 0) + (y >= 0)*2 + (z >= 0)*4
            if w == 0: out.append((a, b, c)); continue
            if w == 7: out += [(a, x, z), (x, b, y), (z, y, c), (x, y, z)]; continue
            while w not in (1, 3): a, b, c, x, y, z = b, c, a, y, z, x; w = (x >= 0) + (y >= 0)*2 + (z >= 0)*4
            out += [(a, x, c), (x, b, c)] if w == 1 else [(x, b, y), (a, x, y), (a, y, c)]
        m["t"] = np.array(out, np.int64)
    return m
_G = pi*(3 - 5**.5)
def shaded(M, reach=.9, rays=24, ground=True, dark=1.0, start=.012):
    """Measures how open every corner lies (rays against the real triangles) and writes it into the shade; the last step before write(). -> one mesh"""
    m = dense(join(M)); P, N, T = m["p"], m["n"], m["t"]; tree = BVHTree.FromPolygons(P.tolist(), T.tolist(), all_triangles=True); k = np.arange(rays) + .5; z = np.sqrt(1 - .94*k/rays); r = np.sqrt(1 - z*z); D = np.stack([r*np.cos(k*_G), r*np.sin(k*_G), z], 1); a = np.where(np.abs(N[:, 1:2]) < .9, [[0, 1., 0]], [[1., 0, 0]]); X = nrm(np.cross(a, N)); Y = np.cross(N, X); out = np.ones(len(P)); cast = tree.ray_cast
    key = {}; ids = np.round(np.hstack([P*200, N*8])).astype(int)
    for i in range(len(P)):
        if m["open"][i]: continue
        q = tuple(ids[i])
        if q in key: out[i] = key[q]; continue
        o = P[i] + N[i]*start; W = D[:, :1]*X[i] + D[:, 1:2]*Y[i] + D[:, 2:]*N[i]; s = 0.0
        for d in W:
            h = cast(o.tolist(), d.tolist(), reach)[3]; g = -o[1]/d[1] if ground and d[1] < -1e-4 else 9e9; h = g if h is None or g < h else h
            if h < reach: s += 1 - h/reach
        out[i] = key[q] = 1 - s/rays*dark
    keep = m["open"]; m["c"][:, 0] = np.where(keep, m["c"][:, 0], np.clip(np.maximum(out*1.06, m["hold"]), .04, 1)); return m
def weld(m):
    """Corners that are the same in every way are stored once."""
    k = np.round(np.hstack([m["p"]*2000, m["n"]*127, m["c"]*[255, 1, 255, 1], m["uv"]*500])).astype(np.int64); _, i, j = np.unique(k, axis=0, return_index=True, return_inverse=True); j = j.reshape(-1); t = j[m["t"]]; t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]; r = {a: m[a][i] for a in ("p", "n", "c", "uv", "open", "step", "hold")}; r["t"] = t; return r
def write(path, parts, extras=None):
    """{name: mesh or list} -> one GLB, one node per name. COLOR_0 = the four numbers, TEXCOORD_0 = place in the pattern. Prints the triangles."""
    j = {"asset": {"version": "2.0", "generator": "focusfamily town.py"}, "scene": 0, "scenes": [{"nodes": list(range(len(parts)))}], "nodes": [], "meshes": [], "materials": [{"name": "world", "pbrMetallicRoughness": {"roughnessFactor": .8, "metallicFactor": 0}}], "accessors": [], "bufferViews": [], "buffers": []}; b = bytearray()
    def add(arr, target, kind, comp, norm=False, size=False):
        while len(b) % 4: b.append(0)
        j["bufferViews"].append({"buffer": 0, "byteOffset": len(b), "byteLength": arr.nbytes, "target": target}); b.extend(arr.tobytes()); a = {"bufferView": len(j["bufferViews"]) - 1, "componentType": comp, "count": len(arr) if kind != "SCALAR" else arr.size, "type": kind}
        if norm: a["normalized"] = True
        if size: a["min"], a["max"] = arr.min(0).tolist(), arr.max(0).tolist()
        j["accessors"].append(a); return len(j["accessors"]) - 1
    n = {}
    for name, M in parts.items():
        m = weld(join(M)); c = m["c"]*[255, 1, 255, 1]; f = lambda a: a.astype(np.float32); at = {"POSITION": add(f(m["p"]), 34962, "VEC3", 5126, size=True), "NORMAL": add(f(m["n"]), 34962, "VEC3", 5126), "TEXCOORD_0": add(f(m["uv"]), 34962, "VEC2", 5126), "COLOR_0": add(np.clip(np.round(c), 0, 255).astype(np.uint8), 34962, "VEC4", 5121, norm=True)}
        i = add(m["t"].reshape(-1).astype(np.uint32), 34963, "SCALAR", 5125); j["meshes"].append({"name": name, "primitives": [{"attributes": at, "indices": i, "material": 0}]}); j["nodes"].append({"name": name, "mesh": len(j["meshes"]) - 1, **({"extras": extras[name]} if extras and name in extras else {})}); n[name] = len(m["t"])
    while len(b) % 4: b.append(0)
    j["buffers"].append({"byteLength": len(b)}); t = json.dumps(j, separators=(",", ":")).encode(); t += b" "*(-len(t) % 4)
    with open(path, "wb") as f: f.write(struct.pack("<III", 0x46546C67, 2, 28 + len(t) + len(b)) + struct.pack("<II", len(t), 0x4E4F534A) + t + struct.pack("<II", len(b), 0x004E4942) + b)
    print(path, n, "together", sum(n.values())); return n
