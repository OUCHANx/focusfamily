"""What binds the hair of the people four heads tall: finished parts <name>.glb, far_<name>.glb, .mask.png, .shade.png, index/<name>.json"""
import json, math, os
import cv2
import numpy as np
from locks import BONES, TAIL, unit, write


def scrunchie(name, tail, t, out, r=0.0255, thick=0.0125, folds=8, size=256):
    """a soft ring of cloth round a Tail at the share t of its length; colour 1 = the cloth, colour 2 = its light edge.
    r: from the middle of the tail to the middle of the cloth, thick: half its thickness, folds: how many ruffles (3 corners each)"""
    i = int(round(t * (len(tail.C) - 1)))
    c, T, A, B = tail.C[i], tail.T[i], tail.Side[i], tail.In[i]

    def ring(nu, nv, wave):
        u, v = np.arange(nu + 1) / nu * 2 * math.pi, np.linspace(-1, 1, nv + 1) * math.radians(128)  # v 0 = outside
        q = np.arange(nu + 1) % 3
        fat = 1 + wave * np.array([0.30, 0.10, -0.34])[q]
        off = wave * np.array([0.10, -0.22, 0.16])[q]
        P, N = [], []
        for a, f, o in zip(u, fat, off):
            d = math.cos(a) * A + math.sin(a) * B
            for b in v:
                e = d * math.cos(b) + T * math.sin(b)
                P.append(c + d * r + e * thick * (f if abs(b) < 2 else 1) + T * thick * (o + 0.28 * math.sin(b)))
                N.append(e)
        P, N = np.array(P), np.array(N)
        w = nv + 1
        I = [k for a in range(nu) for b in range(nv) for k in ((a * w + b, a * w + b + 1, (a + 1) * w + b), (a * w + b + 1, (a + 1) * w + b + 1, (a + 1) * w + b))]
        I = np.array(I)
        g = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]])
        if (g * N[I[:, 0]]).sum() < 0:
            I = I[:, [0, 2, 1]]
            g = -g
        # smooth light that knows the folds
        M = np.zeros_like(P)
        for k in range(3):
            np.add.at(M, I[:, k], g)
        M[:w] = M[-w:] = M[:w] + M[-w:]
        N = unit(unit(M) * 0.6 + N * 0.4)
        U = np.stack(np.meshgrid(np.arange(nu + 1) / nu, np.arange(w) / nv, indexing="ij"), -1).reshape(-1, 2)
        W = np.zeros((len(P), BONES))
        W[:, TAIL] = 1
        return P, N, I, W, 0.01 + U * 0.98

    P, N, I, W, U = ring(folds * 3, 6, 1.0)
    write(os.path.join(out, name + ".glb"), P, N, I, W, U, name=name)
    x, y = np.meshgrid((np.arange(size) + 0.5) / size, (np.arange(size) + 0.5) / size)
    f = (x * folds) % 1  # 0 = the ridge of a ruffle, about 0.67 = the crease
    crease = np.exp(-(((f - 0.67) / 0.13) ** 2)) + 0.35 * np.exp(-(((f - 0.30) / 0.10) ** 2))
    shade = 1.03 - 0.30 * crease * (0.55 + 0.45 * np.cos((y - 0.5) * 5)) - 0.22 * np.clip(np.abs(y - 0.5) * 2 - 0.62, 0, 1) / 0.38
    edge = np.exp(-(((y - 0.79) / 0.045) ** 4))
    m = np.zeros((size, size, 3), np.float32)
    m[..., 2], m[..., 1] = 255 * (1 - edge), 255 * edge
    cv2.imwrite(os.path.join(out, name + ".mask.png"), cv2.GaussianBlur(m, (3, 3), 0.6).round().astype(np.uint8), [cv2.IMWRITE_PNG_COMPRESSION, 9])
    cv2.imwrite(os.path.join(out, name + ".shade.png"), (np.clip(cv2.GaussianBlur(shade.astype(np.float32), (0, 0), 1.5), 0.5, 1.2) * 204).round().astype(np.uint8), [cv2.IMWRITE_PNG_COMPRESSION, 9])
    P2, N2, I2, W2, _ = ring(9, 3, 0.4)
    C = np.tile([255, 0, 0, 198], (len(P2), 1))
    write(os.path.join(out, "far_" + name + ".glb"), P2, N2, I2, W2, C=C, name="far_" + name)
    json.dump({"name": name, "near": len(I), "far": len(I2), "col": ["own", "acc", None], "rest": "#ffffff"}, open(os.path.join(out, "index", name + ".json"), "w"))
    print(name, len(I), "far", len(I2))
