# Shapes that bloom, green and roof share (on top of cafe.py): petals, leaves, round walls, small animals and tools.
from cafe import *

def round_on(r, deg, M, y=0, cx=0, cz=0, sink=.0):
    """Puts things on a round wall: deg 0 = front, 90 = right, seen from the middle (cx, cz)."""
    a = rad(deg); d = r - sink; return place(flatten(M), cx + sin(a)*d, y, cz + cos(a)*d, turn=deg)
def mixcol(t, stops):
    """names of colours along t (0..1): every corner takes the nearest one, the material blends between the corners"""
    k = np.clip(np.round(np.asarray(t, float)*(len(stops) - 1)), 0, len(stops) - 1).astype(int); return [stops[i] for i in k.reshape(-1)]
def petal(way, half, a0=0.0, cols=("rose", "pink", "pinkL"), nu=6, nv=5, bulge=.10, notch=.05, round_=.40, thick=.07, edge="pinkL", lift=0.0, base=.8, pat="plain", under=None, power=2.6, curl=0.0):
    """One petal that lies on a round form. way: [(radius, height), ...] from the middle to the tip; half: half its width in degrees; a0: where it looks (0 = +z).
    notch: how deep the tip is cut in the middle; curl: how much the sides bend up (+) at the tip."""
    C = curve([(r, y, 0) for r, y in way], 40)[:, :2]; s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]); s = s/s[-1]; T = nrm(np.gradient(C, axis=0)); Nn = np.stack([-T[:, 1], T[:, 0]], 1)
    at = lambda t: np.stack([np.interp(t, s, C[:, 0]), np.interp(t, s, C[:, 1])], -1); nm = lambda t: np.stack([np.interp(t, s, Nn[:, 0]), np.interp(t, s, Nn[:, 1])], -1)
    U = np.sin(np.linspace(-1, 1, nu + 1)*pi/2*.92)/sin(pi/2*.92); V = np.linspace(0, 1, nv + 1)**.9; end = 1 - round_*np.abs(U)**power - notch*np.exp(-(U/.22)**2); G = np.zeros((nv + 1, nu + 1, 3)); D = np.zeros_like(G)
    for i, v in enumerate(V):
        t = v*end; w = base + (1 - base)*np.sin(np.clip(t*1.5, 0, 1)*pi/2); q, n = at(t), nm(t); b = bulge*(1 - U**2)*np.sin(pi*np.clip(t*.8 + .12, 0, 1)) + lift + curl*U**2*t**2; r = q[:, 0] + n[:, 0]*b; y = q[:, 1] + n[:, 1]*b; a = rad(a0) + rad(half)*U*w
        G[i] = np.stack([r*np.sin(a), y, r*np.cos(a)], -1); D[i] = np.stack([n[:, 0]*np.sin(a), n[:, 1], n[:, 0]*np.cos(a)], -1)
    tt = np.repeat(V[:, None], nu + 1, 1); m = sheet(G, mixcol(tt, cols), pat, out=D); N = m["n"].reshape(G.shape); L = G - N*thick; m_ = nu//2; I0 = np.arange((nv + 1)*(nu + 1)).reshape(nv + 1, nu + 1); tr = [q for i in range(nv - 1) for a, b in ((0, m_), (m_, nu)) for q in ((I0[i, a], I0[i, b], I0[i + 1, b]), (I0[i, a], I0[i + 1, b], I0[i + 1, a]))] + [(I0[nv - 1, 0 if j < m_ else nu], I0[nv, j], I0[nv, j + 1]) for j in range(nu)] + [(I0[nv - 1, 0], I0[nv - 1, m_], I0[nv, m_]), (I0[nv - 1, nu], I0[nv - 1, m_], I0[nv, m_])]; low = keep_only(make(L.reshape(-1, 3), -N.reshape(-1, 3), tr, mixcol(tt, under or cols), pat), slice(None)); path = [(i, 0) for i in range(nv + 1)] + [(nv, j) for j in range(1, nu + 1)] + [(i, nu) for i in range(nv - 1, -1, -1)]; I = np.array(path).T
    e, l = G[I[0], I[1]], L[I[0], I[1]]; mid = G[nv//2, nu//2]; rim_ = sheet(np.stack([e, l]), edge or cols[-1], pat, out=np.vstack([e - mid, l - mid])); M = [m, low, rim_]
    for q in M: q["step"][:] = 99
    return M
def ring(n, way, over=1.18, a0=0.0, **k): return [m for i in range(n) for m in petal(way, 180/n*over, a0 + 360*i/n, lift=k.get("lift", 0) + (.05 if i % 2 else 0), **{q: v for q, v in k.items() if q != "lift"})]
def leafsheet(way, w, cols=("leaf3", "leaf1", "leaf2"), nu=4, nv=6, fold=.12, thick=.03, vein="leaf2", x=0, wob=0.0):
    """A big leaf along a way of points (y, z) in the plane of a wall: canopy over a door, fronds. fold: how deep the middle lies (- = roof shaped)."""
    P = curve([(x, y, z) for y, z in way], nv); T = nrm(np.gradient(P, axis=0)); X = np.array((1., 0, 0)); N = nrm(np.cross(T, X)); N = N*np.sign(N[:, 1:2] + 1e-6); V = np.linspace(0, 1, nv + 1); W = w*np.clip(np.sin(pi*(V*.93 + .035))**.75*(1.12 - .35*V), .02, 9); U = np.linspace(-1, 1, nu + 1)
    G = np.array([[P[i] + X*u*W[i] + N[i]*(fold*abs(u)*W[i]/w + wob*abs(u)*sin(V[i]*9)) for u in U] for i in range(nv + 1)]); D = np.repeat(N[:, None], nu + 1, 1); c = [cols[min(len(cols) - 1, int(abs(u)*(len(cols) - .01)))] for _ in V for u in U]; m = sheet(G, c, out=D); return [m, sheet(G - D*thick, c, out=-D)] + ([tube([p + n*(.0 + .012) for p, n in zip(P, N)], [.03, .008], vein, n=3, segs=3, ends=False)] if vein else [])
def pol(balls): return [((x, y, z), r) for x, y, z, r in balls]
def heap(cols=("rose", "white"), r=.17, seed=1, n=5, green="leaf1", size=.085):
    """A bunch of flowers in one ball of leaves, its middle at the origin: about 130 triangles."""
    return bush_([((0, 0, 0), (r, r*.85, r))], green, seed, cols, n, ground=-r*.55, size=size)
def finish(name, H, extra=None, extras=None, lamps=(), smoke=None, fast=False):
    """Prints the cost of every part as it is after the hidden triangles are gone, checks the room, writes the file."""
    m = report(name, H)
    if not fast:
        tag = []
        for i, (k, v) in enumerate(H.items()):
            q = dense(join(v)); q["hold"] = q["hold"] + 10*i; tag.append(q)
        w = seen(tag); id_ = (w["hold"][w["t"][:, 0]]//10).astype(int); print("   seen", {k: int((id_ == i).sum()) for i, k in enumerate(H)}); w["hold"] = w["hold"] % 10; m = w
    e = {"lamps": [[round(float(a), 2) for a in l] for l in lamps], "top": round(max([float(m["p"][:, 1].max())] + [extras[k]["at"][1] + float(join(v)["p"][:, 1].max()) for k, v in (extra or {}).items()]), 2)}
    if smoke: e["smoke"] = list(smoke)
    return write(os.path.join(OUT, name + ".glb"), {name: shaded(m), **{k: shaded(v, ground=False) for k, v in (extra or {}).items()}}, {name: e, **(extras or {})})
