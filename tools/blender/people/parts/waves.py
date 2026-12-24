# Ways for hair that is not straight: swaying locks, hooked ends, waves. Used by hair2, 4, 5, 6, 7, 13. Writes nothing itself.
import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "common"))
from base import *
from strands import *


def frame(D, out=big):
    """Along a dense way: direction, outside, sideways."""
    T = nrm(np.gradient(D, axis=0))
    O = nrm(out(D))
    N = nrm(O - (O * T).sum(1, keepdims=True) * T)
    return T, N, np.cross(T, N)


def sway(P, amp, waves=1.0, phase=0.0, start=0.30, lift=0.5, grow=0.0, out=big, k=0):
    """A way that swings from side to side and in and out (a quarter later, so that it turns like real waves): amp metres, `waves` full swings between `start` and the tip."""
    D, _ = path(P, 120)
    t = np.linspace(0, 1, len(D))
    _, N, B = frame(D, out)
    u = np.clip((t - start) / (1 - start), 0, 1)
    a = 2 * math.pi * waves * u + phase
    A = amp * smooth(0, 0.28 / max(waves, 0.5), u) * (1 + grow * u)
    D = D + (A * np.sin(a))[:, None] * B + (A * lift * np.cos(a))[:, None] * N
    k = k or int(8 + 7 * waves)
    return [D[int(round(i))] for i in np.linspace(0, len(D) - 1, k)]


def hook(P, r, turn, lean=0.0, tight=0.55, k=7, out=big):
    """Goes on from the end of a way and rolls up: r radius, turn in degrees (+ outward and up, - inward), lean 0 = rolls away from the head .. 90 = rolls to the side; it gets tighter to the end."""
    D, _ = path(P, 80)
    T, N, B = frame(D, out)
    t, a = T[-1], math.radians(lean)
    n = nrm(N[-1] * math.cos(a) + B[-1] * math.sin(a)) * (1 if turn > 0 else -1)
    p, res, h = D[-1].copy(), list(P), math.radians(abs(turn)) / k
    for i in range(k):
        q = r * (1 - (1 - tight) * i / k)
        b = h * (i + 0.5)
        p = p + (math.cos(b) * t + math.sin(b) * n) * q * h
        res.append(p.copy())
    return res


def crest(P, out_=0.026, along=0.016, y0=-0.08, per=0.17, turn=0.0, top=0.06, full=-0.08, grow=0.0, out=big, k=26, end=0.0):
    """Waves that run through a whole head of hair: every lock swells out at the same heights (y0, y0 - per, y0 - 2 per ...), so the outline is wavy and light and shade lie in soft rings.
    out_: how far the crest stands out, along: swing to the side, turn: shift of this lock (radians, small steps from lock to lock); it begins at height `top` and is full at `full`; end: the last bit is left as it is (part of the way)."""
    D, _ = path(P, 140)
    _, N, B = frame(D, out)
    N = nrm(N * [1, 0.25, 1])
    y, t = D[:, 1], np.linspace(0, 1, len(D))
    i0 = int(np.argmax(y))
    w = smooth(top, full, y) * (np.arange(len(D)) >= i0) * (1 + grow * np.clip((full - y) / 0.3, 0, 1.2))
    if end:
        w = w * (1 - smooth(1 - end, 1, t))
    a = 2 * math.pi * (y - y0) / per + turn
    D = D + (w * out_ * np.cos(a))[:, None] * N + (w * along * np.sin(a))[:, None] * B
    return [D[int(round(i))] for i in np.linspace(0, len(D) - 1, k)]


def rings(P, w, n, soft=0.015, even=0.55, tipend=1.0):
    """Where the n rings of a lock should stand: closer together in bends and at the tip, far apart where it runs straight. -> the `dens` that strand() understands."""
    D, L = path(P)
    k = int(soft * len(D))
    if k > 1:
        for _ in range(2):
            Q = np.vstack([2 * D[0] - D[k:0:-1], D, 2 * D[-1] - D[-2 : -k - 2 : -1]])
            c = np.cumsum(np.vstack([np.zeros(3), Q]), 0)
            D = (c[2 * k + 1 :] - c[: -2 * k - 1]) / (2 * k + 1)
    m = len(D)
    t = np.linspace(0, 1, m)
    d2 = np.linalg.norm(np.gradient(np.gradient(D, axis=0), axis=0), axis=1) * (m - 1) ** 2 / L
    ww = np.maximum(prof(w, t), 0) * 1.6
    d2 += np.abs(np.gradient(np.gradient(ww))) * (m - 1) ** 2 / L
    r = np.sqrt(np.convolve(np.pad(d2, 4, mode="edge"), np.ones(9) / 9, "valid"))
    r = r / r.mean() * (1 - even) + even + tipend * smooth(0.86, 1.0, t) * 0.6
    c = np.concatenate([[0], np.cumsum((r[1:] + r[:-1]) / 2)])
    s = np.interp(np.linspace(0, c[-1], n + 1), c, t)[1:-1]
    x = np.linspace(0, 1, n + 1)[1:-1]
    return np.concatenate([[1.0], np.log(1 - s) / np.log(1 - x), [1.0]])


def smart(L, seed):
    """adder() whose rings stand where they are needed: smooth outline with the same triangles."""
    raw = adder(L, seed)

    def add(P, w, h, n=16, soft=0.015, even=0.42, **o):
        o.pop("dens", None)
        raw(P, w, h, n=n, soft=soft, dens=rings(P, w, n, soft, even), **o)

    return add


def save_high(name, L, lift=0.004, tail=None, after=None):
    """save_hair for uneven hair: a clip (two stars side by side) leans on the crests round its place and is not buried in the hollow between them. after(m, L): changes on the baked hair."""
    m = hair(L)
    if after:
        after(m, L)
    c, d = np.array([0, 0.02, 0.02]), nrm(np.array([math.sin(math.radians(-50)) * 0.94, 0.34, -math.cos(math.radians(-50)) * 0.94]))
    T, n = tree(m), d
    for _ in range(3):
        u = nrm(np.cross(n, [0, 1.0, 0]))
        v = np.cross(u, n)
        H = [T.ray_cast((c + d * 0.36 + u * x + v * y + n * 0.3).tolist(), (-n).tolist(), 0.6)[0] for x in (-0.05, -0.025, 0, 0.025, 0.05) for y in (0.03, 0, -0.03, -0.06)]
        H = np.array([h for h in H if h is not None])
        w = np.linalg.svd(H - H.mean(0))[2][2]
        n = nrm(d * 0.45 + w * np.sign(w @ d) * 0.55)
    p = T.ray_cast((c + d * 0.9).tolist(), (-d).tolist(), 0.9)[0]
    p = np.array(p) + n * (float(((H - np.array(p)) @ n).max()) + lift)
    more = {"ff_tail": [float(x) for x in tail]} if tail else {}
    save(name, m, "head", far=shell(m), ff_fringe=fringe(m), ff_clip=[round(float(x), 4) for x in (*p * KH, *n)], **more)
