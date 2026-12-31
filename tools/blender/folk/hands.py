"""The hands from afar: a soft round hand with a thumb. (From near they are made of numbers in js/people/hands.js, in the same place and of the same size.)
python hands.py <parts folder>: writes only far_hands.glb"""
from common.part import *

# joints of the resting arm (REST in js/people/bones.js)
FORE, HAND, FING = np.array([0.2373, 0.9104, 0.0284]), np.array([0.358, 0.7606, 0.0203]), np.array([0.4131, 0.716, 0.0122])
along = unit(FING - HAND)
palm = np.array([-0.62, -0.78, 0.04])
palm = unit(palm - along * (palm @ along))
thumb = unit(np.cross(along, palm))
arm = unit(HAND - FORE)
# rings: metres from the wrist, half as wide, half as thick, middle to the thumb, middle to the palm; how much of it hangs on lower arm, hand, fingers; how rosy
BODY = [
    (-0.034, 0.0200, 0.0165, 0, 0, (1, 0, 0), 0.06),
    (0.006, 0.0220, 0.0150, 0, 0, (0.15, 0.85, 0), 0.06),
    (0.046, 0.0315, 0.0145, 0, 0, (0, 1, 0), 0.10),
    (0.084, 0.0255, 0.0110, -0.001, 0.004, (0, 0.15, 0.85), 0.18),
    (0.104, 0.0145, 0.0080, -0.002, 0.008, (0, 0, 1), 0.38),
]
TIP = ((0.1135, -0.002, 0.011), (0, 0, 1), 0.45)
# the thumb: place (along, to the thumb, to the palm), thick
THUMB = [((0.012, 0.013, 0.006), 0.0125), ((0.043, 0.036, 0.013), 0.0100)]
THUMB_TIP = (0.0645, 0.0415, 0.0175)
SIX = [(1, 0), (0.5, 1), (-0.5, 1), (-1, 0), (-0.5, -1), (0.5, -1)]


def at(a, t, n):
    return HAND + (along if a > 0 else arm) * a + thumb * t + palm * n


def hand():
    P, W, C, I = [], [], [], []

    def corner(p, load, rosy, shade):
        w = np.zeros(len(BONES))
        for b, v in zip(("foreR", "handR", "fingR"), load):
            w[NO[b]] = v
        P.append(p), W.append(w), C.append((255 * (1 - rosy), 255 * rosy, 0, 204 * shade))
        return len(P) - 1

    def tube(rings, tip):
        for a, b in zip(rings, rings[1:]):
            n = len(a)
            for k in range(n):
                j = (k + 1) % n
                I.extend([(a[k], a[j], b[j]), (a[k], b[j], b[k])])
        for k in range(len(rings[-1])):
            I.append((rings[-1][k], rings[-1][(k + 1) % len(rings[-1])], tip))

    rings = [[corner(at(a, t + w * x, n + d * y), load, rosy, 0.94 if y > 0 else 1.0) for x, y in SIX] for a, w, d, t, n, load, rosy in BODY]
    tube(rings, corner(at(*TIP[0]), TIP[1], TIP[2], 1.0))
    way = unit(np.subtract(THUMB_TIP, THUMB[0][0]))
    side = unit(np.cross(way, (0, 0, 1)))
    up = np.cross(way, side)
    rings = [[corner(at(*(np.array(p) + r * (side * math.cos(w) + up * math.sin(w)))), (0, 1, 0), 0.12, 0.98) for w in (0.5, 0.5 + TAU / 3, 0.5 + 2 * TAU / 3)] for p, r in THUMB]
    tube(rings, corner(at(*THUMB_TIP), (0, 1, 0), 0.4, 1.0))
    P, W, C, I = np.array(P), np.array(W), np.array(C), np.array(I)
    # every triangle looks outwards: away from the line in the middle of its tube
    split = 6 * len(BODY) + 1
    for body in (True, False):
        on = (I[:, 0] < split) == body
        mid = np.array([at(a, t, n) for a, _, _, t, n, _, _ in BODY]) if body else np.array([at(*p) for p, _ in THUMB])
        T = P[I[on]]
        c = T.mean(1)
        n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])
        near = mid[np.argmin(np.linalg.norm(c[:, None] - mid[None], axis=2), 1)]
        if ((c - near) * n).sum() < 0:
            I[on] = I[on][:, ::-1]
    return P, W, C, I


def both(P, W, C, I):
    """the left one is the right one in the mirror"""
    other = W.copy()
    for b in ("fore", "hand", "fing"):
        other[:, NO[b + "L"]], other[:, NO[b + "R"]] = W[:, NO[b + "R"]], 0
    return np.vstack([P, P * (-1, 1, 1)]), np.vstack([W, other]), np.vstack([C, C]), np.vstack([I, I[:, ::-1] + len(P)])


def make(folder):
    P, W, C, I = both(*hand())
    N = np.zeros_like(P)
    n = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]])
    for k in range(3):
        np.add.at(N, I[:, k], n)
    glb(os.path.join(folder, "far_hands.glb"), P, unit(N), I, W, C=np.round(C))
    print("far_hands", len(I), "triangles")


if __name__ == "__main__":
    make(sys.argv[1])
