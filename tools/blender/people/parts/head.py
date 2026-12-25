# The head with ears, nose and neck.
import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "common"))
from base import *


def head(form=None, count=2800):
    """The light on the face comes from a smooth egg, not from every small bump: one clean edge of shade, like in a drawing."""
    nose = egg((0, -0.143, -0.302), (0.0115, 0.0115, 0.0175))
    neck = stick((0, -0.15, 0.055), (0, -0.375, 0.022), 0.055, 0.043)  # short: when the head nods its end must stay inside the collar
    h = blend(blend(skull(**(form or {})), nose, k=0.024), neck, k=0.04)
    h = blend(h, carve(EAR, EARIN, k=0.010), k=0.014)
    m = sdf(h, 0.011, count, even=True)
    m["t"] = mend(m["p"], m["t"])
    P, N = m["p"], m["n"]
    q = nrm((P - [0, -0.02, 0.03]) / np.array([0.31, 0.36, 0.33]) ** 2)
    k = smooth(0.1, 0.5, -N[:, 2]) * 0.85
    m["n"] = nrm(N * (1 - k[:, None]) + q * k[:, None])
    a = relax(m, occlude(P, N, tree(m), 0.09, 30), 3)
    inn = smooth(0.012, -0.004, EARIN.f(P.astype(F))) * (np.abs(P[:, 0]) > 0.28)
    m["c"][:, 0] = np.clip(1 - (1 - a) * np.where(P[:, 1] < -0.2, 1.2, 0.9), 0, 1) * (1 - 0.75 * inn)
    return done(m)


if __name__ == "__main__":
    save("head", head(), "head")
