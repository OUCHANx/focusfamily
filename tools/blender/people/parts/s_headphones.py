# ヘッドホン on the ears (the ones round the neck: parts/headphones.py). The band stands clear of every hair without a bun; the hair is only smoothed where it would stand through the band (size 1.11), tails hang below the cups.
from s_tools import *


EDGE = hat_edge(front=-0.060, back=-0.060)


def worn():
    t = np.radians(np.linspace(-98, 98, 21))
    band_ = [(math.sin(a) * 0.408, 0.012 + math.cos(a) * (0.424 if abs(a) < 1.6 else 0.424), 0.030) for a in t]
    M = [tube(band_, [0.013, 0.017, 0.022, 0.025, 0.022, 0.017, 0.013], 8, 0, segs=20, up=lambda C: nrm(C - [0, 0.012, 0.030]), flat=0.62)]
    # soft pad under the top, in the second colour
    u = np.radians(np.linspace(-34, 34, 7))
    M += [tube([(math.sin(a) * 0.398, 0.012 + math.cos(a) * 0.413, 0.030) for a in u], [0.012, 0.021, 0.023, 0.021, 0.012], 6, 14, segs=8, up=lambda C: nrm(C - [0, 0.012, 0.030]), flat=0.6)]
    for q in (1, -1):
        T = rot(0, 0, q * -90) @ rot(0, 0, 0)
        c = np.array([q * 0.392, -0.058, 0.030])
        S = [
            spin([(0.050, -0.046), (0.082, -0.040), (0.090, -0.022), (0.084, -0.006)], 18, 14),
            spin([(0.080, -0.008), (0.086, 0.006), (0.080, 0.026), (0.064, 0.034)], 18, 0),
            spin([(0.064, 0.034), (0.058, 0.0385), (0.048, 0.0385)], 18, 13),
            spin([(0.048, 0.0385), (0.043, 0.034), (0.0, 0.037)], 18, 0),
        ]
        M += [put(m, T=T @ rot(0, 0, 0), d=c) for m in S]
        # sound going out: three small bars like a level meter
        for z, h in ((-0.016, 0.012), (0.0, 0.022), (0.016, 0.015)):
            M += [lit(put(piece(block((0, 0, 0), (0.003, h, 0.0042), 0.002), 0.007, 12, 13), d=c + [q * 0.038, 0, z]))]
        # the arm that holds the cup
        M += [tube([(q * 0.410, 0.030, 0.030), (q * 0.424, -0.010, 0.030), (q * 0.420, -0.050, 0.030)], [0.014, 0.012, 0.012], 6, 13, segs=3)]
    return M


if __name__ == "__main__":
    save_hat("hat_headphones", worn(), EDGE, size=1.11, far=None)
