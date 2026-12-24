# Focusfamily chibi v2: head (with ears and a nose bump), modular hair styles, shirt torso, sleeves, mitten hands,
# legs and shoes. Exported as one GLB (assets/chibi.glb). The face is NOT modelled: eyes, brows, mouth and blush are
# drawn into a texture atlas in the app (js/chibi.js) and projected onto the head, like toy/cozy-game faces.
# Run: /Applications/Blender.app/Contents/MacOS/Blender -b -P tools/blender/chibi.py -- <out.glb> [preview.png] [variant]
# Blender Z-up, face toward +Y (glTF export → three.js Y-up, face toward -Z).
# Origins: head, hair* and hat-space parts are around the HEAD CENTRE; body is in seat space (z = height above floor);
# arm: pivot at the shoulder (top), hand/shoe/leg: pivot at their top/centre as noted.
# Vertex colours (COLOR_0) carry baked ambient occlusion + a root-to-tip shade for hair; the app multiplies them.
import bpy, bmesh, sys, os, math
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "..", "tools", "blender")); from common import material, picture, plain
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

argv = sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []
OUT = plain(argv[0]) if argv else "/tmp/chibi.glb"
PNG = argv[1] if len(argv) > 1 and argv[1] != "-" else None
BLEND = argv[2] if len(argv) > 2 else None   # optional: save the standing character (same pose as js/chibi.js) for tools/vendor world_gate.py
bpy.ops.wm.read_factory_settings(use_empty=True)
# proportion knobs (variants): leg length, head scale, head boxiness; recorded in the GLB (glTF extras on "head")
LEG = float(os.environ.get("FF_LEG", ".26"))          # trouser leg length (hip joint -> ankle)
HEAD_SCALE_ENV = float(os.environ.get("FF_HS", "1.08"))
BOX = float(os.environ.get("FF_BOX", ".7"))          # superellipse exponent for the face side (lower = boxier)

# ---------- proportions (metres; head centre is the origin for head-space parts) ----------
HW, HD, HT, HB = float(os.environ.get('FF_HW', '.35')), .32, .36, .315   # head half-width, half-depth, half-height above / below centre
EAR_Z = -.035                              # ears sit a little below the eye line, like a toy

def smooth(o, levels=1):
    for p in o.data.polygons: p.use_smooth = True
    if levels:
        m = o.modifiers.new("s", "SUBSURF"); m.levels = levels; m.render_levels = levels
        apply(o, m)

def apply(o, m):
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    bpy.ops.object.modifier_apply(modifier=m.name); o.select_set(False)

def link(me, name):
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); return o

def join(objs, name):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); objs[0].name = name; return objs[0]

def sstep(a, b, x):
    t = max(0, min(1, (x-a)/(b-a))); return t*t*(3-2*t)

# ---------- head: a soft rounded box (wide, flat-fronted face, puffy lower cheeks, round skull) ----------
def head():
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=56, v_segments=36, radius=1)
    for v in bm.verts:
        x, y, z = v.co
        # rounded-box feel: push the sphere a little toward a cube (superellipse), more on the front
        k = (BOX if y > 0 else BOX + .12) - (.1 if z < 0 else 0)
        sx, sy, sz = [math.copysign(abs(c)**k, c) for c in (x, y, z)]
        n = math.sqrt(sx*sx + sy*sy + sz*sz) or 1; sx, sy, sz = sx/n, sy/n, sz/n
        rz = HT if sz > 0 else HB
        cheek = 1 + .12*math.exp(-((sz + .45)/.36)**2) * sstep(-.5, .5, sy)     # puffy lower cheeks, front half
        jaw = 1 + .02*sstep(-.4, -.85, sz)                                          # soft narrowing toward the chin
        rx = HW*cheek*jaw
        ry = (HD*.93 if sy > 0 else HD*1.02)*(1 - .05*sstep(.3, 1, sz))
        v.co = Vector((sx*rx, sy*ry, sz*rz))
    # tiny nose: a soft bump in the middle of the face, a little below the eyes
    for v in bm.verts:
        d = (v.co.x/.042)**2 + ((v.co.z + .085)/.036)**2
        if v.co.y > 0: v.co.y += .03*math.exp(-d)
    me = bpy.data.meshes.new("head"); bm.to_mesh(me); o = link(me, "head"); smooth(o, 0)
    # ears: soft half-discs on the sides, tilted back a touch
    ears = []
    for s in (-1, 1):
        bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=20, v_segments=12, radius=1)
        for v in bm.verts:
            x, y, z = v.co
            v.co = Vector((x*.04 + s*(HW + .01), y*.055 - .02, z*.07 + EAR_Z))
        me = bpy.data.meshes.new("ear"); bm.to_mesh(me); e = link(me, "ear"); smooth(e, 0); ears.append(e)
    return join([o] + ears, "head")

# ---------- hair: a scalp shell plus tapered clumps that follow the skull and curl at the tips ----------
def surf(theta, phi, lift=.0):
    """Point on a shell just outside the skull. theta: angle around (0 = front/+Y, 90 = +X side), phi: elevation."""
    th, ph = math.radians(theta), math.radians(phi)
    x, y, z = math.sin(th)*math.cos(ph), math.cos(th)*math.cos(ph), math.sin(ph)
    rz = HT if z > 0 else HB
    return Vector((x*(HW + lift), y*(HD + lift), z*(rz + lift)))

def radial(p):
    rz = HT if p.z > 0 else HB
    return Vector((p.x/HW**2, p.y/HD**2, p.z/rz**2)).normalized()

def scalp(name, line, extra=.03, crown=.02):
    """Hair volume over the skull, built on a (theta, phi) grid from a smooth hairline line(theta) up to the crown."""
    bm = bmesh.new(); N, M = 72, 18; grid = []
    for i in range(N):
        th = i/N*360 - 180; ph0 = line(th); row = []
        for j in range(M + 1):
            f = j/M; ph = ph0 + (89.5 - ph0)*(1 - (1 - f)**1.6)
            row.append(bm.verts.new(surf(th, ph, extra + crown*sstep(.3, 1, f) + .008*(1 - f))))
        grid.append(row)
    for i in range(N):
        a, b = grid[i], grid[(i+1) % N]
        for j in range(M): bm.faces.new((a[j], b[j], b[j+1], a[j+1]))
    top = bm.verts.new(surf(0, 90, extra + crown)); bm.faces.new([grid[i][M] for i in range(N)][::-1]) if False else None
    for i in range(N): bm.faces.new((grid[i][M], grid[(i+1) % N][M], top))
    # thickness at the hairline: a rim folded under, so the edge reads as a soft rolled edge, not a paper cut
    rim = [bm.verts.new(radial(grid[i][0].co)*-.07 + grid[i][0].co) for i in range(N)]   # tuck the edge into the skull: no skin gaps
    for i in range(N): bm.faces.new((grid[(i+1) % N][0], grid[i][0], rim[i], rim[(i+1) % N]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); o = link(me, name); smooth(o, 1)
    # give the shell real thickness, otherwise the voxel remesh erodes it and leaves holes on the crown
    m = o.modifiers.new("t", "SOLIDIFY"); m.thickness = .07; m.offset = -1; apply(o, m)
    return o

def petal(name, t0, p0, t1, p1, w0, th=.035, lift=.03, hang=0.0, curl=.025, flare=.0, seg=26, ring=12, bend=0.0, tip=.085):
    """A broad, flat lock lying on the scalp from (t0, p0) to (t1, p1); optional free 'hang' below the end.
    Lens-shaped section (thick middle, thin edges); widest near the root, tapering to a soft point (tip = min width)."""
    n1 = seg if not hang else int(seg*.6); n2 = seg - n1
    C, Nn = [], []
    for i in range(n1 + 1):
        u = i/n1; tt = t0 + (t1 - t0)*u + bend*math.sin(u*math.pi); pp = p0 + (p1 - p0)*u
        c = surf(tt, pp, lift + .012*math.sin(u*math.pi)); C.append(c); Nn.append(radial(c))
    if hang:
        d = (C[-1] - C[-2]).normalized(); step = hang/max(1, n2)
        for k in range(n2):
            d = (d + V((0, 0, -.35))).normalized(); c = C[-1] + d*step + Nn[-1]*flare*step
            C.append(c); Nn.append(Nn[-1])
    L = len(C); bm = bmesh.new(); rings = []
    for i, c in enumerate(C):
        s = i/(L - 1)
        tan = (C[min(L-1, i+1)] - C[max(0, i-1)]).normalized(); nrm = (Nn[i] - tan*Nn[i].dot(tan)).normalized(); side = tan.cross(nrm).normalized()
        w = max(tip*(1 - sstep(.92, 1, s)*.45), w0*(1 - sstep(.6, 1, s))**.5) * (1 + .1*math.sin(s*math.pi))
        h = th*(.7 + .3*(1 - sstep(.6, 1, s)))   # keep tips thick enough to survive the voxel remesh as rounded ends
        c = c - nrm*curl*sstep(.55, 1, s)**2
        r = []
        for j in range(ring):
            a = j/ring*2*math.pi; ca, sa = math.cos(a), math.sin(a)
            r.append(bm.verts.new(c + side*(ca*max(w, .004)) + nrm*(sa*h*(1 if sa > 0 else .3))))
        rings.append(r)
    for a, b in zip(rings, rings[1:]):
        for j in range(ring): bm.faces.new((a[j], a[(j+1) % ring], b[(j+1) % ring], b[j]))
    bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); o = link(me, name); smooth(o, 0); return o

V = Vector
def hairline(front, side, back, temple=0):
    """Hairline height (degrees) around the head: front at theta 0, sides at ±90, back at 180."""
    def f(th):
        c = math.cos(math.radians(th)); sd = abs(math.sin(math.radians(th)))
        fr, bk = max(0, c), max(0, -c)
        return front*fr**2 + side*(1 - fr**2 - bk**2) + back*bk**2 + temple*sd*fr
    return f

# ---------- hair, method 2: a few big smooth lobes (metaballs) with negative cuts for the face, ears and neck ----------
K = .575   # a metaball ellipsoid's surface sits at .575 x its radius (stiffness 2, threshold .6)
def lobes(name, pos, neg=(), res=.012):
    mb = bpy.data.metaballs.new(name); mb.resolution = res; mb.render_resolution = res; mb.threshold = .6
    for (c, semi, *rot), n in [(e, False) for e in pos] + [(e, True) for e in neg]:
        m = max(semi); el = mb.elements.new(type="ELLIPSOID"); el.co = c; el.radius = m/K; el.stiffness = 3.2 if n else 2; el.use_negative = n
        el.size_x, el.size_y, el.size_z = (v/m for v in semi)
        if rot:
            from mathutils import Euler, Quaternion
            el.rotation = rot[0] if isinstance(rot[0], Quaternion) else Euler([math.radians(a) for a in rot[0]]).to_quaternion()
    ob = bpy.data.objects.new(name + "_mb", mb); bpy.context.collection.objects.link(ob); bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(ob)
    o = link(me, name); smooth(o, 0)
    m = o.modifiers.new("sm", "SMOOTH"); m.factor = .5; m.iterations = 6; apply(o, m)
    return o
CUT_FACE = ((0, .45, -.17), (.36, .24, .34)); CUT_NECK = ((0, .05, -.52), (.55, .55, .22))
CUT_EARS = [((s*.37, .0, -.06), (.06, .085, .075)) for s in (-1, 1)]
CUT_SIDES = [((s*.4, .12, -.2), (.13, .3, .22)) for s in (-1, 1)]   # cheeks/ears free: hair ends at the temples

# ---------- hair flow: directional locks lying on the crown + a parting groove ----------
from mathutils import Matrix
def flow(t0, p0, t1, p1, width, thick=.035, lift=.035, bulge=.02):
    """A lock as an elongated ellipsoid lying on the hair surface from (theta0,phi0) to (theta1,phi1):
    long axis along the flow, short axis along the surface normal. Returns a metaball element tuple."""
    a = surf(t0, p0, lift); b = surf(t1, p1, lift); c = (a + b)/2; c = c + radial(c)*bulge
    X = (b - a); L = X.length; X.normalize(); Z = radial(c); Z = (Z - X*Z.dot(X)).normalized(); Y = Z.cross(X)
    q = Matrix((X, Y, Z)).transposed().to_quaternion()
    return (tuple(c), (L/2 + width*.3, width, thick), q)

def groove(t0, p0, t1, p1, width=.014, depth=.03, lift=.05):
    a = surf(t0, p0, lift); b = surf(t1, p1, lift); c = (a + b)/2
    X = (b - a); L = X.length; X.normalize(); Z = radial(c); Z = (Z - X*Z.dot(X)).normalized(); Y = Z.cross(X)
    return (tuple(c), (L/2, width, depth), Matrix((X, Y, Z)).transposed().to_quaternion())

def carve(o, lines, width=.022, depth=.018):
    """Carve continuous grooves into a finished mesh: each line is ((theta0, phi0), (theta1, phi1)) on the head shell;
    vertices near the line are pushed inward along their normal with a gaussian falloff (strand separation / parting)."""
    import numpy as np
    if os.environ.get("FF_CARVE") != "1": return o   # off by default: review 7 read the carved grooves as "walnut" creases (score 58 -> 54)
    me = o.data; n = len(me.vertices)
    co = np.empty(n*3); me.vertices.foreach_get("co", co); co = co.reshape(-1, 3)
    nr = np.empty(n*3); me.vertices.foreach_get("normal", nr); nr = nr.reshape(-1, 3)
    disp = np.zeros(n)
    bm = bmesh.new(); bm.from_mesh(me); tree = BVHTree.FromBMesh(bm)
    for (t0, p0), (t1, p1), *wd in lines:
        w, d = (wd + [width, depth])[:2] if wd else (width, depth)
        pts = []
        for u in np.linspace(0, 1, 64):   # cast from the head centre outward and take the outermost hit = the hair surface
            dvec = surf(t0 + (t1 - t0)*u, p0 + (p1 - p0)*u, .0).normalized()
            hit = tree.ray_cast(dvec*1.5, -dvec, 2.0)[0]
            if hit is not None: pts.append(tuple(hit))
        if not pts: continue
        pts = np.array(pts)
        # distance from each vertex to the polyline (sampled), measured perpendicular to the radial direction
        dmin = np.full(n, 9.0)
        for q in pts: dmin = np.minimum(dmin, np.linalg.norm(co - q, axis=1))
        taper = 1.0
        disp = np.maximum(disp, d*np.exp(-(dmin/w)**2)*taper)
    co -= nr*disp[:, None]; me.vertices.foreach_set("co", co.ravel()); me.update()
    return o

# ---------- hair v3 (Notion spec v1.0): a smooth cap + flat leaf/petal-like locks layered on it ----------
def leaf_path(name, P, Nh, w0, th, seg=18, ring=10, tipw=.35):
    """A flat lock along points P (Vectors) with outward normals Nh. Leaf-shaped width: narrow root (tucked in),
    widest around 40 %, rounded tip; elliptical section, thicker in the middle (root/mid/tip thickness differ)."""
    from mathutils.geometry import interpolate_bezier
    # resample a smooth curve through P (Catmull-Rom)
    def cr(p0, p1, p2, p3, t):
        return .5*((2*p1) + (-p0 + p2)*t + (2*p0 - 5*p1 + 4*p2 - p3)*t*t + (-p0 + 3*p1 - 3*p2 + p3)*t*t*t)
    Q = [P[0]] + P + [P[-1]]; NQ = [Nh[0]] + Nh + [Nh[-1]]
    C, NN = [], []
    per = max(2, seg//(len(P) - 1))
    for i in range(1, len(Q) - 2):
        for k in range(per):
            t = k/per; C.append(cr(Q[i-1], Q[i], Q[i+1], Q[i+2], t)); NN.append((NQ[i]*(1 - t) + NQ[i+1]*t).normalized())
    C.append(P[-1]); NN.append(Nh[-1])
    L = len(C); bm = bmesh.new(); rings = []
    for i, c in enumerate(C):
        s = i/(L - 1)
        tan = (C[min(L-1, i+1)] - C[max(0, i-1)]).normalized(); nrm = (NN[i] - tan*NN[i].dot(tan)).normalized(); side = tan.cross(nrm).normalized()
        # leaf: narrow root, widest at ~40 %, then a broad rounded tip (quarter-circle end over the last 12 %)
        w = w0*math.sin(math.pi*(.18 + .7*s))**.6 * (.6 + .4*sstep(0, .25, s))
        if s > .88: w *= math.sqrt(max(0, 1 - ((s - .88)/.12)**2))
        w = max(w, .006)
        h = th*(.6 + .6*math.sin(math.pi*min(1, .15 + s))*(1 - .4*s))
        r = []
        for j in range(ring):
            a2 = j/ring*2*math.pi; ca, sa = math.cos(a2), math.sin(a2)
            r.append(bm.verts.new(c + side*(ca*w) + nrm*(sa*h*(1 if sa > 0 else .45))))
        rings.append(r)
    for a2, b2 in zip(rings, rings[1:]):
        for j in range(ring): bm.faces.new((a2[j], a2[(j+1) % ring], b2[(j+1) % ring], b2[j]))
    bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); o = link(me, name); smooth(o, 0)
    m = o.modifiers.new("ss", "SUBSURF"); m.levels = 1; apply(o, m)
    return o

def lock(name, path, w0, th=.05, lift=.03, curl=.0, out=.0):
    """path: list of (theta, phi) on the head shell (or Vectors); lifted above the cap; tip curls by `curl` toward the head."""
    P, N = [], []
    for i, q in enumerate(path):
        u = i/(len(path) - 1)
        if isinstance(q, Vector): p = q; n = radial(q)
        else: p = surf(q[0], q[1], lift + out*u + .012*math.sin(u*math.pi)); n = radial(p)
        p = p - n*curl*u*u; P.append(p); N.append(n)
    return leaf_path(name, P, N, w0, th)

def _fringe(L, spread=1.0, end=14, lean=1.0, vary=(0, 0, 0, 0, 0)):
    for k, (t, ln, w) in enumerate(((-48, -12, .15), (-26, 4, .17), (-4, -8, .18), (18, 6, .17), (40, 14, .15))):
        t *= spread; ln *= lean
        L.append(lock(f"f{k}", [(t*.5, 88), (t*.8, 66), (t + ln*.5, 40), (t + ln, end + vary[k])], w*.92, th=.07, lift=.055, curl=.04, out=.012))

def _crown(L):
    for k, t in enumerate((-125, -80, -35, 10, 55, 100, 145, 180)):
        L.append(lock(f"c{k}", [(165, 86), (t*.4 + 100, 76), (t, 54)], .19, th=.06, lift=.045))


# ---------- hair, method 4 (review 11): soft rounded clumps that melt into a cap (metaballs, low stiffness for shallow grooves) ----------
def _clump(theta, phi, semi, lift=.02, tuck=.3, drop=0.0):
    """A rounded lock lying on the skull at (theta, phi). semi = (width, thickness off the skull, half length);
    its long axis runs down the head and the tip tucks in a little."""
    c = surf(theta, phi, lift) + V((0, 0, -drop)); n = radial(c)
    d = (V((0, 0, -1)) - n*tuck); d = (d - n*d.dot(n)*.6).normalized()
    y = (n - d*n.dot(d)).normalized(); x = y.cross(d).normalized()
    q = Matrix((x, y, d)).transposed().to_quaternion()
    return (tuple(c), semi, q)

def hair_clumps():
    """Base short hair: a soft cap, 6 fringe clumps of uneven length with a side part, 2 clumps per side,
    5 back clumps that taper into the nape (no ledge), and 3 small crown tufts (separate strands)."""
    pos = [((0, -.01, .04), (.39, .355, .375))]
    for k, (t, ln) in enumerate(((-54, .0), (-34, .025), (-15, -.012), (5, .018), (24, -.015), (44, .008))):   # side part ~1/3 from the left
        pos.append(_clump(t, 34 - ln*100, (.072, .03, .085 + ln), lift=.03, tuck=.5))
    for g in (-1, 1):
        pos += [_clump(g*72, 22, (.068, .032, .1), lift=.025, tuck=.35), _clump(g*104, 16, (.072, .034, .11), lift=.025, tuck=.35)]
    for t in (138, 160, 180, -160, -138):
        pos.append(_clump(t, 14, (.1, .034, .12), lift=.02, tuck=.55, drop=.0))
    mb = bpy.data.metaballs.new("hair_c"); mb.resolution = .011; mb.render_resolution = .011; mb.threshold = .6
    for i, (c, semi, *rot) in enumerate(pos):
        m = max(semi); el = mb.elements.new(type="ELLIPSOID"); el.co = c; el.radius = m/K; el.stiffness = 2.6 if i else 2.0
        el.size_x, el.size_y, el.size_z = (v/m for v in semi)
        if rot: el.rotation = rot[0]
    for c, semi in [CUT_FACE, CUT_NECK] + CUT_EARS:
        m = max(semi); el = mb.elements.new(type="ELLIPSOID"); el.co = c; el.radius = m/K; el.stiffness = 3.2; el.use_negative = True
        el.size_x, el.size_y, el.size_z = (v/m for v in semi)
    ob = bpy.data.objects.new("hair_c_mb", mb); bpy.context.collection.objects.link(ob); bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(ob)
    o = link(me, "hair_cap"); smooth(o, 0)
    m = o.modifiers.new("sm", "SMOOTH"); m.factor = .5; m.iterations = 4; apply(o, m)
    T = []
    for j, (t, lean, h) in enumerate(((-22, -1, .07), (8, .3, .09), (34, 1, .065))):   # 3 small soft flicks fanning out at the crown
        a0 = surf(180 + t, 80, .02); out = V((math.sin(math.radians(t))*lean*.5, -.25, 1)).normalized()
        pts = [a0, a0 + out*h*.45, a0 + out*h + V((lean*.012, .0, 0)), a0 + out*h*1.25 + V((lean*.03, .02, -.012))]
        T.append(leaf_path(f"tuft{j}", pts, [V((0, -1, 0))]*len(pts), .032, .016, seg=16))
    return join([o] + T, "hair0")

def leaf_short():
    """Notion spec v1.0 base hair: fluffy, 5 fringe locks, side and back locks whose tips flip outward, one springy tuft."""
    cap = lobes("cap0", [((0, -.01, .02), (.385, .34, .37)), ((0, -.15, -.04), (.27, .11, .1))],
                [CUT_FACE, CUT_NECK] + CUT_EARS + CUT_SIDES)
    L = []; _fringe(L, vary=(10, -4, 4, -6, 8)); _crown(L)
    for g in (-1, 1):   # sides and back: tips flip outward (negative curl + outward push)
        L += [lock(f"s{g}", [(g*56, 76), (g*70, 46), (g*80, 18)], .17, th=.055, lift=.04, curl=-.02, out=.008),
              lock(f"t{g}", [(g*98, 74), (g*108, 42), (g*116, 8)], .19, th=.055, lift=.04, curl=-.025, out=.012)]
        L += [lock(f"b{g}{k}", [(g*t, 76), (g*(t + 4), 34), (g*(t + 6), -4)], .21, th=.06, lift=.04, curl=-.035, out=.02) for k, t in enumerate((135, 160))]
    L.append(lock("b0", [(180, 78), (180, 34), (180, -6)], .22, th=.06, lift=.04, curl=-.035, out=.02))
    # springy tuft: rises from the crown and curls sideways so it reads as a curl from the front too
    for j, (dx, dy, h) in enumerate(((-.025, 0, .05), (.02, .02, .065), (.05, -.01, .045))):   # small 2–3 strand tuft
        a0 = surf(172 + j*8, 87, .045)
        pts = [a0, a0 + V((dx*.3, dy, h*.6)), a0 + V((dx, dy + .02, h)), a0 + V((dx*1.6, dy + .03, h*.8))]
        L.append(leaf_path(f"ahoge{j}", pts, [V((0, -1, 0))]*len(pts), .03, .016, seg=16))
    return join([cap] + L, "hair0")

def leaf_bob():
    """Chin-length bob: full sides that curve in under the cheeks, back to the nape, straight-ish fringe."""
    cap = lobes("cap1", [((0, -.01, .02), (.39, .35, .375)), ((0, -.14, -.12), (.3, .14, .16))], [CUT_FACE, CUT_NECK] + CUT_EARS)
    L = []; _fringe(L, end=12, lean=.5); _crown(L)
    for g in (-1, 1):
        for k, t in enumerate((62, 88, 116, 145)):
            L.append(lock(f"s{g}{k}", [(g*t, 74), (g*(t + 4), 30), (g*(t + 6), -18), (g*(t + 4), -46)], .2, th=.065, lift=.05, curl=.06))
    L.append(lock("b0", [(180, 78), (180, 30), (180, -20), (180, -42)], .24, th=.065, lift=.05, curl=.06))
    return join([cap] + L, "hair1")

def leaf_long():
    """Long straight hair: fringe, locks falling past the shoulders, slightly curled ends."""
    cap = lobes("cap2", [((0, -.01, .02), (.39, .35, .375)), ((0, -.14, -.12), (.3, .14, .16))], [CUT_FACE, CUT_NECK] + CUT_EARS)
    L = []; _fringe(L, spread=1.1, end=16, lean=.6); _crown(L)
    for g in (-1, 1):
        for k, (t, dx, dy) in enumerate(((66, .36, .08), (100, .38, -.08), (135, .3, -.22), (160, .17, -.3))):
            p0 = surf(g*t, 72, .045); p1 = surf(g*(t + 4), 10, .055)
            L.append(lock(f"l{g}{k}", [p0, p1, V((g*dx, dy, -.42)), V((g*(dx - .02), dy - .02, -.72)), V((g*(dx - .05), dy + .03, -.82))], .2, th=.06))
    p0 = surf(180, 76, .045); p1 = surf(180, 10, .055)
    L.append(lock("l0", [p0, p1, V((0, -.36, -.42)), V((0, -.33, -.74)), V((0, -.28, -.84))], .24, th=.06))
    return join([cap] + L, "hair2")

def leaf_bun():
    """Hair swept up into a bun on the back of the crown, short side fringe, a loose strand by each ear."""
    cap = lobes("cap3", [((0, -.01, .02), (.38, .34, .37)), ((0, -.15, -.04), (.27, .11, .1))], [CUT_FACE, CUT_NECK] + CUT_EARS + CUT_SIDES)
    L = []; _fringe(L, spread=.9, end=24, lean=1.4)
    for k, t in enumerate((-150, -120, -90, 90, 120, 150, 180)):   # gathered locks sweeping up to the bun
        L.append(lock(f"u{k}", [(t, -4), (t*.92 + 14*(1 if t > 0 else -1), 30), (180 + (t - 180)*.3 if t > 0 else -180 + (t + 180)*.3, 62)], .18, th=.055, lift=.04))
    for g in (-1, 1):
        L.append(lock(f"w{g}", [(g*60, 30), (g*62, 0), (g*64, -30)], .05, th=.03, lift=.035, curl=-.02))
    bun = lobes("bun3", [((0, -.25, .34), (.15, .14, .14))], [])
    for k in range(6):   # a few locks wrapped round the bun so it isn't a plain ball
        a2 = k/6*2*math.pi; c = V((0, -.25, .34))
        pts = [c + V((math.cos(a2 + d)*.15, math.sin(a2 + d)*.14*.5 - .02, math.sin(a2 + d)*.12)) for d in (0, .5, 1.0)]
        L.append(leaf_path(f"bw{k}", pts, [(q - c).normalized() for q in pts], .09, .03))
    bpy.ops.mesh.primitive_torus_add(major_radius=.11, minor_radius=.028, major_segments=24, minor_segments=8, location=(0, -.2, .25)); band = bpy.context.object
    band.rotation_euler = (math.radians(-25), 0, 0); bpy.ops.object.transform_apply(rotation=True); smooth(band, 0)
    return join([cap, bun, band] + L, "hair3")

def lobes_short():
    # smooth sculpted mass, then grooves carved along the flow (side part + strands sweeping away from it)
    PART = 24
    o = lobes("hair0", [
        ((0, -.03, .055), (.385, .37, .365)),
        ((-.14, .2, .23), (.17, .1, .12), (0, 25, -10)),
        ((.08, .22, .25), (.14, .09, .11), (0, -15, 5)),
        ((.25, .17, .19), (.1, .09, .1)),
        ((-.31, .13, .1), (.08, .12, .11)), ((.31, .13, .1), (.08, .12, .11)),
        ((0, -.2, -.14), (.3, .13, .17)),
        ((0, .1, .3), (.24, .2, .12)),
    ], [CUT_FACE, CUT_NECK] + CUT_EARS + CUT_SIDES, res=.009)
    return carve(o, [((PART, 36), (PART + 2, 86), .018, .026)] +
                    [((PART - 12 - k*22, 82 - k*5), (PART - 45 - k*28, 34 - k*4)) for k in range(3)] +
                    [((PART + 14, 76), (72, 36)), ((135, 72), (146, 5)), ((-135, 72), (-146, 5)), ((172, 74), (176, -5))])

def lobes_bob():
    return carve(lobes("hair1", [
        ((0, -.02, .05), (.39, .375, .37)),
        ((-.15, .25, .21), (.16, .09, .12)), ((.15, .25, .21), (.16, .09, .12)), ((0, .27, .23), (.15, .09, .12)),
        ((-.31, .09, -.12), (.1, .17, .27), (0, -8, 0)), ((.31, .09, -.12), (.1, .17, .27), (0, 8, 0)),   # side curtains to the chin
        ((0, -.2, -.14), (.37, .21, .27)),                                                            # full back
    ], [CUT_FACE, ((0, .05, -.62), (.55, .55, .2)), ((0, .4, -.42), (.24, .2, .14))]), [((0, 38), (0, 88), .018, .026)] + [((s*12, 84), (s*70, -20)) for s in (-1, 1)] + [((s*30, 80), (s*105, -25)) for s in (-1, 1)] + [((s*60, 80), (s*145, -25)) for s in (-1, 1)])

def lobes_long():
    return carve(lobes("hair2", [
        ((0, -.02, .05), (.39, .375, .37)),
        ((-.12, .25, .22), (.17, .09, .12), (0, 20, -8)), ((.13, .26, .23), (.14, .09, .11)),
        ((-.3, .07, -.15), (.09, .14, .3)), ((.3, .07, -.15), (.09, .14, .3)),
        ((0, -.21, -.25), (.33, .15, .36)), ((0, -.25, -.58), (.27, .1, .26)),                          # long back, to the shoulder blades
        ((-.25, -.04, -.45), (.06, .07, .24)), ((.25, -.04, -.45), (.06, .07, .24)),                       # locks in front of the shoulders
    ], [CUT_FACE, ((0, .4, -.45), (.24, .22, .16))]), [((-8, 38), (-6, 88), .018, .026)] + [((s*20, 82), (s*80, -30)) for s in (-1, 1)] + [((s*45, 80), (s*130, -40)) for s in (-1, 1)] + [((175, 80), (178, -40))])

def lobes_bun():
    o = carve(lobes("hair3", [
        ((0, -.03, .045), (.375, .36, .355)),
        ((-.12, .245, .22), (.17, .1, .12), (0, 22, -10)), ((.14, .25, .24), (.13, .09, .1)),
        ((-.31, .12, .06), (.07, .12, .14)), ((.31, .12, .06), (.07, .12, .14)),
        ((0, -.24, -.08), (.3, .14, .2)),
        ((0, -.22, .36), (.14, .13, .13)),                                                             # bun
        ((-.33, .13, -.17), (.028, .03, .11)), ((.33, .13, -.17), (.028, .03, .11)),                   # loose strands by the ears
        ((0, .1, .3), (.24, .2, .12)),
    ], [CUT_FACE, CUT_NECK] + CUT_EARS + CUT_SIDES), [((s*15, 40), (s*60, 85)) for s in (-1, 1)] + [((s*80, 10), (s*150, 60)) for s in (-1, 1)] + [((s*120, -10), (s*170, 55)) for s in (-1, 1)])
    bpy.ops.mesh.primitive_torus_add(major_radius=.1, minor_radius=.026, major_segments=24, minor_segments=8, location=(0, -.19, .27)); band = bpy.context.object
    band.rotation_euler = (math.radians(-25), 0, 0); bpy.ops.object.transform_apply(rotation=True); smooth(band, 0)
    return join([o, band], "hair3")

def style_short():
    s = scalp("cap", hairline(44, 4, -58), extra=.04, crown=.03)
    P = [petal("f0", -26, 84, 14, 20, .24, th=.05, curl=.035, bend=6), petal("f1", 30, 82, 56, 26, .17, th=.045, curl=.03),
         petal("f2", -62, 76, -46, 18, .16, th=.045, curl=.03)]
    for g in (-1, 1):
        P += [petal(f"s{g}", g*74, 72, g*76, 14, .17, th=.045, curl=.025), petal(f"b{g}", g*132, 72, g*146, -52, .27, th=.05, curl=-.01, tip=.13)]
    P += [petal("b0", 180, 78, 180, -56, .36, th=.055, curl=-.01, tip=.16)]
    return join([s] + P, "hair0")

def style_bob():
    s = scalp("cap", hairline(40, -20, -55), extra=.045, crown=.035)
    P = [petal("f0", -18, 86, -10, 16, .22, th=.05, curl=.035), petal("f1", 20, 86, 14, 16, .22, th=.05, curl=.035),
         petal("f2", -50, 80, -42, 16, .17, th=.045, curl=.03), petal("f3", 52, 80, 44, 16, .17, th=.045, curl=.03)]
    for g in (-1, 1):
        for k, (t0, t1) in enumerate(((68, 72), (112, 115), (152, 158))):
            P.append(petal(f"s{g}{k}", g*t0, 70, g*t1, -45, .27, th=.055, lift=.045, hang=.13, curl=.09, flare=.25, tip=.09))
    return join([s] + P, "hair1")

def style_long():
    s = scalp("cap", hairline(40, -15, -50), extra=.038, crown=.03)
    P = [petal("f0", -24, 86, -12, 20, .22, th=.05, curl=.035, bend=-4), petal("f1", 14, 86, 22, 20, .2, th=.05, curl=.035, bend=3),
         petal("f2", 50, 78, 50, 18, .15, th=.045, curl=.03)]
    for g in (-1, 1):
        P.append(petal(f"s{g}", g*64, 72, g*72, -10, .2, th=.05, lift=.04, hang=.5, curl=.05, flare=.1, tip=.08))
        for k, (t0, t1) in enumerate(((112, 116), (155, 160))):
            P.append(petal(f"b{g}{k}", g*t0, 74, g*t1, -40, .3, th=.055, lift=.045, hang=.46, curl=.06, flare=.12, tip=.1))
    return join([s] + P, "hair2")

def style_bun():
    s = scalp("cap", hairline(44, 4, -32), extra=.038)
    P = [petal("f0", -20, 84, 22, 24, .24, th=.05, curl=.035, bend=5), petal("f1", -56, 76, -40, 22, .17, th=.045, curl=.03),
         petal("f2", 46, 76, 62, 26, .14, th=.04, curl=.025)]
    for g in (-1, 1):
        P += [petal(f"s{g}", g*72, 72, g*74, 16, .16, th=.045, curl=.02),
              petal(f"w{g}", g*58, 20, g*60, -30, .035, th=.025, lift=.035, hang=.08, curl=.03),   # loose strand by the ear
              petal(f"u{g}", g*135, -30, g*168, 60, .25, th=.045, lift=.035, curl=.0)]                    # swept up to the bun
    P.append(petal("u0", 180, -30, 180, 62, .25, th=.045, lift=.035, curl=.0))
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=24, v_segments=16, radius=1)
    for v in bm.verts: v.co = V((v.co.x*.135, v.co.y*.125 - .22, v.co.z*.12 + .35))
    me = bpy.data.meshes.new("bun"); bm.to_mesh(me); bun = link(me, "bun"); smooth(bun, 0)
    bpy.ops.mesh.primitive_torus_add(major_radius=.105, minor_radius=.028, major_segments=24, minor_segments=8, location=(0, -.2, .255)); band = bpy.context.object
    band.rotation_euler = (math.radians(-25), 0, 0); bpy.ops.object.transform_apply(rotation=True); smooth(band, 0)
    return join([s] + P + [bun, band], "hair3")

# ---------- body: shirt torso (seat space), sleeves, mitten hands, legs, shoes ----------
def lathe(name, prof, seg=28, sx=1.0, sy=1.0, bottom=True, top=True):   # bottom=False: open below, like a hat
    bm = bmesh.new(); rings = []
    for (r, z) in prof:
        rings.append([bm.verts.new((r*sx*math.cos(a), r*sy*math.sin(a), z)) for a in [i/seg*2*math.pi for i in range(seg)]])
    for a2, b2 in zip(rings, rings[1:]):
        for i in range(seg): bm.faces.new((a2[i], a2[(i+1) % seg], b2[(i+1) % seg], b2[i]))
    if prof[0][0] > 0 and bottom: bm.faces.new(rings[0][::-1])
    if prof[-1][0] > 0 and top: bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); o = link(me, name); smooth(o, 1); return o

def ribbed(name, prof, n=26, depth=.045, seg=104, sx=1.0, sy=1.0):
    """A knit band: lathe whose surface is cut by n vertical ribs."""
    bm = bmesh.new(); rings = []
    for (r, z) in prof:
        rings.append([bm.verts.new((r*(1 - depth*(.5 + .5*math.cos(i/seg*2*math.pi*n)))*sx*math.cos(i/seg*2*math.pi), r*(1 - depth*(.5 + .5*math.cos(i/seg*2*math.pi*n)))*sy*math.sin(i/seg*2*math.pi), z)) for i in range(seg)])
    for a2, b2 in zip(rings, rings[1:]):
        for i in range(seg): bm.faces.new((a2[i], a2[(i+1) % seg], b2[(i+1) % seg], b2[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); o = link(me, name); smooth(o, 0); return o

def body():
    # a small bell-shaped shirt: narrow soft shoulders, slight belly, hem that flares a touch; neck hidden by the head
    t = lathe("torso", [(.0, .44), (.21, .44), (.24, .46), (.25, .52), (.245, .6), (.225, .7), (.195, .79), (.172, .86), (.14, .9), (.09, .925), (.0, .93)], sx=1.0, sy=.84)
    # ribbed hem band (about 13 % of the torso) and a ribbed crew collar
    hem = ribbed("hem", [(.0, .425), (.225, .425), (.25, .435), (.256, .46), (.252, .487), (.236, .5)], n=30, sy=.86)
    col = ribbed("collar", [(.105, .885), (.135, .888), (.146, .905), (.138, .925), (.11, .932)], n=20, sy=.92)
    return join([t, hem, col], "body")

def arm():  # oversized sleeve from the shoulder pivot (z=0): full at the top, thinner toward the wrist, thick rolled cuff
    sl = lathe("arm_s", [(.0, .012), (.05, .01), (.076, -.012), (.084, -.05), (.078, -.11), (.073, -.17), (.078, -.225), (.084, -.258), (.07, -.272), (.0, -.274)], seg=24)
    cf = ribbed("arm_c", [(.0, -.26), (.062, -.26), (.072, -.27), (.073, -.3), (.069, -.325), (.05, -.333), (.0, -.333)], n=14, seg=56)
    return join([sl, cf], "arm")

def hand():  # mitten: round palm, thumb nub; centred, fingers toward -Z
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=20, v_segments=14, radius=1)
    for v in bm.verts:
        x, y, z = v.co; v.co = V((x*.082, y*.072, z*.084 - .008*(1 - z*z)))
    me = bpy.data.meshes.new("palm"); bm.to_mesh(me); p = link(me, "palm"); smooth(p, 0)
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=12, v_segments=8, radius=1)
    for v in bm.verts:
        x, y, z = v.co; v.co = V((x*.028 + .068, y*.028 + .016, z*.035 + .012))
    me = bpy.data.meshes.new("thumb"); bm.to_mesh(me); th = link(me, "thumb"); smooth(th, 0)
    return join([p, th], "hand")

def leg():  # trouser leg from the hip pivot (z=0) down to z=-LEG, a little wider at the hem (the app reads LEG from the bbox)
    L = LEG
    return lathe("leg", [(.0, .02), (.088, .015), (.094, -.03), (.086, -L*.55), (.09, -L*.76), (.104, -L*.79), (.106, -L*.93), (.1, -L*.99), (.0, -L)], seg=20)   # short, thick, rolled hem

def hips():  # rounded shorts/pelvis under the shirt hem, so legs never look detached (seat space)
    return lathe("hips", [(.0, .38), (.12, .382), (.16, .41), (.17, .44), (.17, .5), (.0, .505)], sx=1.0, sy=.8)

def shoe():  # round-toed upper sitting on a thick sole (sole is its own part "sole" so it can be a light colour)
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=24, v_segments=14, radius=1)
    for v in bm.verts:
        x, y, z = v.co; zz = max(z, -.3)
        v.co = V((x*.09*(1 + .12*y), y*.135 + .03, .03 + (zz + .3)*.086))
    me = bpy.data.meshes.new("shoe"); bm.to_mesh(me); o = link(me, "shoe"); smooth(o, 0); return o

def sole():
    return lathe("sole", [(.0, .0), (.105, .0), (.11, .014), (.105, .034), (.0, .036)], seg=28, sx=.86, sy=1.3)

# ---------- baked shading in vertex colours: soft AO (+ hair darker at the roots) ----------
def bake_ao(o, occluders, rays=24, dist=.12, strength=.55, root=None):
    import random
    random.seed(1)
    bm = bmesh.new()
    for oc in occluders:
        tmp = oc.data.copy(); tmp.transform(oc.matrix_world); bm.from_mesh(tmp); bpy.data.meshes.remove(tmp)
    tree = BVHTree.FromBMesh(bm)
    dirs = []
    while len(dirs) < rays:
        d = V((random.uniform(-1, 1), random.uniform(-1, 1), random.uniform(-1, 1)))
        if .1 < d.length <= 1: dirs.append(d.normalized())
    me = o.data
    if not me.color_attributes: me.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
    ca = me.color_attributes[0]; me.color_attributes.active_color = ca
    me.color_attributes.render_color_index = me.color_attributes.active_color_index   # the exporter writes the render layer
    mw = o.matrix_world; nm = mw.to_3x3().inverted().transposed()
    for v in me.vertices:
        p = mw @ v.co; n = (nm @ v.normal).normalized(); hit = 0; tot = 0
        for d in dirs:
            if d.dot(n) <= 0: d = -d
            w = d.dot(n); tot += w
            loc, _, _, _ = tree.ray_cast(p + n*.004, d, dist)
            if loc is not None: hit += w
        ao = 1 - strength*(hit/tot) if tot > 0 else 1
        if root is not None: ao *= root(v.co)
        ca.data[v.index].color = (ao, ao, ao, 1)

# ---------- First Skin Collection parts (Notion spec §4): body-space outfit parts + head-space headwear ----------
def ball(name, c, r, seg=16):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=max(8, seg*2//3), radius=1)
    for v in bm.verts: v.co = V((v.co.x*r[0] + c[0], v.co.y*r[1] + c[1], v.co.z*r[2] + c[2]))
    me = bpy.data.meshes.new(name); bm.to_mesh(me); o = link(me, name); smooth(o, 0); return o

def rbox(name, c, size, bevel=.012):
    bpy.ops.mesh.primitive_cube_add(size=1, location=c); o = bpy.context.object; o.name = name; o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    m = o.modifiers.new("b", "BEVEL"); m.width = bevel; m.segments = 3; apply(o, m); smooth(o, 0); return o

def torso_like(name, grow, sy=.84):
    prof = [(.0, .44), (.21, .44), (.24, .46), (.25, .52), (.245, .6), (.225, .7), (.195, .79), (.172, .86), (.14, .9), (.09, .925), (.0, .93)]
    return lathe(name, [(r + (grow if r > 0 else 0), z) for r, z in prof], sx=1.0, sy=sy)

def cardigan():   # open-front cardigan over a white collared shirt: placket, buttons, collar points
    t = torso_like("cardigan_t", .014)
    pk = rbox("placket", (0, .225, .66), (.05, .02, .42), .008)
    bt = [ball(f"btn{k}", (0, .238, .55 + k*.1), (.013, .008, .013), 10) for k in range(3)]
    return join([t, pk] + bt, "top_cardigan")

def shirt_collar():   # white collar points peeking over the cardigan (separate colour)
    L = []
    for g in (-1, 1):
        bm = bmesh.new()
        pts = [V((g*.02, .1, .93)), V((g*.12, .1, .9)), V((g*.07, .16, .84))]
        vs = [bm.verts.new(p) for p in pts]; f = bm.faces.new(vs)
        bmesh.ops.extrude_face_region(bm, geom=[f]); 
        for v in bm.verts[3:]: v.co.y += .015
        me = bpy.data.meshes.new("cp"); bm.to_mesh(me); o = link(me, f"collar{g}"); smooth(o, 0)
        m = o.modifiers.new("ss", "SUBSURF"); m.levels = 2; apply(o, m); L.append(o)
    return join(L, "top_collar")

def hoodie():   # oversized hoodie with a kangaroo pocket (cat face is drawn on the pocket in the app colours)
    t = torso_like("hoodie_t", .02)
    pocket = rbox("pocket", (0, .215, .55), (.2, .03, .12), .02)
    return join([t, pocket], "top_hoodie")

def hood_cat(ears_on=True):   # hood around the head (head space) with a face opening and two cat ears
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=40, v_segments=24, radius=1)
    kill = []
    for v in bm.verts:
        x, y, z = v.co
        if y > .35 and z < .62 and abs(x) < .82: kill.append(v); continue   # face opening
        v.co = V((x*(HW + .14), y*(HD + .14), z*(HT + .16) if z > 0 else z*(HB + .02)))
    bmesh.ops.delete(bm, geom=kill, context="VERTS")
    me = bpy.data.meshes.new("hood"); bm.to_mesh(me); o = link(me, "hood"); smooth(o, 0)
    m = o.modifiers.new("t", "SOLIDIFY"); m.thickness = .03; m.offset = 1; apply(o, m)
    ears = []
    for g in ((-1, 1) if ears_on else ()):
        bpy.ops.mesh.primitive_cone_add(vertices=16, radius1=.15, radius2=.012, depth=.25, location=(g*.26, -.02, HT + .2))
        e = bpy.context.object; e.rotation_euler = (0, g*math.radians(-22), 0); e.scale = (1, .55, 1)
        bpy.ops.object.transform_apply(rotation=True, scale=True)
        mm = e.modifiers.new("ss", "SUBSURF"); mm.levels = 2; apply(e, mm); smooth(e, 0); ears.append(e)
    return join([o] + ears, "hood_cat")

def shorts():
    return lathe("bottom_shorts", [(.0, .38), (.17, .38), (.18, .41), (.175, .46), (.17, .5), (.0, .505)], sx=1.0, sy=.82)

def boots():   # taller shoe (same placement as "shoe")
    o = shoe(); o.name = "boots"
    bpy.context.view_layer.objects.active = o
    cuff = lathe("bootcuff", [(.0, .05), (.07, .05), (.078, .1), (.075, .16), (.0, .16)], seg=20)
    return join([o, cuff], "shoes_boots")

def spacesuit():   # puffy suit torso with a belt ring and chest panel (fullBody)
    t = torso_like("suit_t", .035, sy=.9)
    belt = None
    bpy.ops.mesh.primitive_torus_add(major_radius=.27, minor_radius=.03, major_segments=32, minor_segments=8, location=(0, 0, .52)); belt = bpy.context.object
    belt.scale = (1, .9, 1); bpy.ops.object.transform_apply(scale=True); smooth(belt, 0)
    panel = rbox("panel", (0, .245, .7), (.17, .03, .12), .02)
    return join([t, belt, panel], "full_space")

def helmet():   # round helmet shell (head space) with a big front opening; the visor is a separate transparent part
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=40, v_segments=24, radius=1)
    kill = [v for v in bm.verts if v.co.y > .25 and -.75 < v.co.z < .7]
    for v in bm.verts: v.co = V((v.co.x*.56, v.co.y*.53, v.co.z*.56 + .02))
    bmesh.ops.delete(bm, geom=kill, context="VERTS")
    me = bpy.data.meshes.new("helm"); bm.to_mesh(me); o = link(me, "helm_space"); smooth(o, 0)
    m = o.modifiers.new("t", "SOLIDIFY"); m.thickness = .035; m.offset = 1; apply(o, m)
    v = ball("helm_visor", (0, .0, .02), (.55, .52, .55), 32)
    return o, v

def oxygen_pack():
    a = rbox("tank", (0, -.27, .7), (.3, .14, .32), .05)
    return a

def bag():   # crossbody bag at the hip with a strap from the opposite shoulder
    b = rbox("bagbox", (.2, .17, .52), (.14, .05, .11), .025)
    bpy.ops.mesh.primitive_torus_add(major_radius=.32, minor_radius=.012, major_segments=40, minor_segments=6, location=(.02, 0, .72)); st = bpy.context.object
    st.rotation_euler = (0, math.radians(38), 0); st.scale = (.82, .9, 1); bpy.ops.object.transform_apply(rotation=True, scale=True); smooth(st, 0)
    return join([b, st], "back_bag")

def book():   # leather-bound book held in front (body space, at the hands)
    o = rbox("hand_book", (0, 0, 0), (.2, .045, .25), .014)   # held at the right hand (hip height, a little forward)
    o.rotation_euler = (math.radians(-10), 0, math.radians(-12)); o.location = (.27, .1, .5); bpy.context.view_layer.objects.active = o
    bpy.ops.object.transform_apply(location=True, rotation=True); return o

parts = {"head": head(), "body": body(), "hips": hips(), "arm": arm(), "hand": hand(), "leg": leg(), "shoe": shoe(), "sole": sole()}
parts["sole"].location = (0, .03, 0); bpy.context.view_layer.objects.active = parts["sole"]; parts["sole"].select_set(True); bpy.ops.object.transform_apply(location=True); parts["sole"].select_set(False)
# ---------- the other seven skins (Notion §4: Moonlight, Campus Beat, Sleepy Star, Forest Scout, Spellbound, Color Studio, Rainy Hop) ----------
def skirt():   # pleated skirt from the waist (seat space), pleats as a gentle wave in the profile
    bm = bmesh.new(); seg = 48; rings = []
    for (r, z) in [(.0, .5), (.2, .5), (.24, .44), (.3, .34), (.31, .32)]:
        rings.append([bm.verts.new((r*(1 + .05*math.sin(i/seg*2*math.pi*12)*(1 if r > .25 else 0))*math.cos(i/seg*2*math.pi), r*.86*math.sin(i/seg*2*math.pi), z)) for i in range(seg)])
    for a2, b2 in zip(rings, rings[1:]):
        for i in range(seg): bm.faces.new((a2[i], a2[(i+1) % seg], b2[(i+1) % seg], b2[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("skirt"); bm.to_mesh(me); o = link(me, "bottom_skirt"); smooth(o, 0)
    m = o.modifiers.new("t", "SOLIDIFY"); m.thickness = .015; apply(o, m); return o

def varsity():   # stadium jacket: body + rib collar and hem (contrast colour comes from the extra part)
    t = torso_like("var_t", .018)
    bpy.ops.mesh.primitive_torus_add(major_radius=.24, minor_radius=.03, major_segments=32, minor_segments=8, location=(0, 0, .46)); h = bpy.context.object
    h.scale = (1, .84, 1); bpy.ops.object.transform_apply(scale=True); smooth(h, 0)
    bpy.ops.mesh.primitive_torus_add(major_radius=.1, minor_radius=.04, major_segments=24, minor_segments=8, location=(0, .01, .915)); c = bpy.context.object; smooth(c, 0)
    return join([t], "top_varsity"), join([h, c], "top_varsity_rib")

def cap():   # baseball cap worn backwards (head space): dome + brim at the back
    d = ball("capdome", (0, -.01, .3), (.43, .4, .27), 24)
    bm = bmesh.new(); bmesh.ops.create_circle(bm, cap_ends=True, segments=24, radius=.2)
    for v in bm.verts: v.co = V((v.co.x*.9, v.co.y*.55 - .46, .26))
    me = bpy.data.meshes.new("brim"); bm.to_mesh(me); b = link(me, "brim"); m = b.modifiers.new("t", "SOLIDIFY"); m.thickness = .02; apply(b, m); smooth(b, 0)
    return join([d, b], "headwear_cap")

def headphones():   # around the neck (seat space)
    bpy.ops.mesh.primitive_torus_add(major_radius=.17, minor_radius=.02, major_segments=32, minor_segments=8, location=(0, .02, .86)); band = bpy.context.object
    band.rotation_euler = (math.radians(70), 0, 0); bpy.ops.object.transform_apply(rotation=True); smooth(band, 0)
    cups = [ball(f"cup{g}", (g*.17, .07, .84), (.055, .065, .065), 16) for g in (-1, 1)]
    return join([band] + cups, "neck_headphones")

def nightcap():   # floppy cone: folds over and hangs down one side; rim and pompom are a separate light part (head space)
    bm = bmesh.new(); seg = 28; rings = []; N = 18
    for k in range(N + 1):
        u = k/N; a = u*2.05; r = .455*(1 - u)**1.05 + .045
        c = V((.02 + .42*(1 - math.cos(a)), -.03, .22 + .42*math.sin(a) - .03*u)); ax = V((math.sin(a), 0, math.cos(a)))
        sx = ax.cross(V((0, 1, 0))).normalized(); rings.append([bm.verts.new(c + sx*(r*math.cos(t)) + V((0, 1, 0))*(r*.94*math.sin(t))) for t in [i/seg*2*math.pi for i in range(seg)]])
    for a2, b2 in zip(rings, rings[1:]):
        for i in range(seg): bm.faces.new((a2[i], a2[(i+1) % seg], b2[(i+1) % seg], b2[i]))
    bm.faces.new(rings[-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("ncap"); bm.to_mesh(me); o = link(me, "headwear_nightcap"); smooth(o, 1)
    end = V((.02 + .42*(1 - math.cos(2.05)), -.03, .22 + .42*math.sin(2.05) - .03))
    pom = ball("pom", end + V((.035, 0, -.06)), (.1, .1, .1), 16)
    rim = ribbed("ncap_rim", [(.43, .17), (.478, .175), (.49, .22), (.478, .265), (.44, .27)], n=34, sy=.96)
    return o, join([rim, pom], "headwear_nightcap_trim")

def chest_patch(name, kind):   # flat patches on the chest: moon (Moonlight), star (Campus Beat), paint splats (Color Studio)
    PR = [(.38, .265), (.44, .255), (.52, .262), (.6, .252), (.7, .232), (.79, .2), (.86, .18)]   # torso radius by height (a little outside the widest top)
    def rad(z):
        for (z0, r0), (z1, r1) in zip(PR, PR[1:]):
            if z <= z1: return r0 + (r1 - r0)*max(0, (z - z0)/(z1 - z0))
        return PR[-1][1]
    def wrap(nm, rings, x, z):   # rings: lists of (x, z) points, skinned ring to ring and wrapped onto the chest
        bm = bmesh.new(); R = [[bm.verts.new((px + x, 0, pz + z)) for px, pz in r] for r in rings]
        closed = kind != "moon"
        for a2, b2 in zip(R, R[1:]):
            n = len(a2)
            for k in range(n if closed else n - 1):
                try: bm.faces.new((a2[k], a2[(k+1) % n], b2[(k+1) % n], b2[k]))
                except ValueError: pass
        if closed: bm.faces.new(R[0])
        for v in bm.verts:
            r = rad(v.co.z); v.co.y = math.sqrt(max(1e-4, r*r - v.co.x*v.co.x))*.86 + .022
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.normal_update()
        if sum(f.normal.y for f in bm.faces) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
        me = bpy.data.meshes.new(nm); bm.to_mesh(me); o = link(me, nm)
        m = o.modifiers.new("t", "SOLIDIFY"); m.thickness = .022; m.offset = -1; apply(o, m); return o
    if kind == "moon":   # crescent: strip between the outer arc and the inner arc
        A = [math.radians(55 + 250*k/24) for k in range(25)]; rings = []
        out = [(math.cos(t)*.085, math.sin(t)*.085) for t in A]; B2 = [math.radians(98 + 164*k/24) for k in range(25)]
        inn = [(.042 + math.cos(t)*.07, math.sin(t)*.07) for t in B2]; inn[0] = out[0]; inn[-1] = out[-1]
        for q in (0, .33, .66, 1): rings.append([(a[0]*(1 - q) + b[0]*q, a[1]*(1 - q) + b[1]*q) for a, b in zip(out, inn)])
        return wrap(name, rings, .01, .66)
    def blob(nm, f, x, z):
        T = [k/30*2*math.pi for k in range(30)]; return wrap(nm, [[(math.cos(t)*f(t)*q, math.sin(t)*f(t)*q) for t in T] for q in (.25, .6, 1)], x, z)
    if kind == "star":
        return blob(name, lambda t: .05/(1 + .5*abs(math.sin(2.5*(t - math.pi/2)))*1.6)*1.25, .09, .72)
    L = [blob(f"{name}{k}", (lambda r, k: lambda t: r*(1 + .22*math.sin(t*3 + k) + .1*math.cos(t*5)))(r, k), x, z) for k, (x, z, r) in enumerate({"a": ((-.12, .62, .038), (.1, .46, .03)), "b": ((.03, .57, .042), (-.07, .44, .026)), "c": ((.14, .62, .03), (-.02, .7, .024))}[kind])]
    return join(L, name)

def slippers():   # bear slippers: fluffy round slipper with two ears
    o = ball("slip", (0, .03, .045), (.09, .13, .055), 20)
    ears = [ball(f"se{g}", (g*.045, .1, .1), (.022, .015, .022), 10) for g in (-1, 1)]
    return join([o] + ears, "shoes_slippers")

def overall():   # overalls (bottom slot) with a bib and two straps over the shoulders
    pants = lathe("ov_p", [(.0, .38), (.17, .38), (.19, .42), (.2, .5), (.0, .5)], sx=1.0, sy=.86)
    bib = rbox("bib", (0, .195, .62), (.22, .04, .24), .02)
    straps = [rbox(f"st{g}", (g*.1, .0, .8), (.04, .44, .03), .008) for g in (-1, 1)]
    for g, st in zip((-1, 1), straps): st.rotation_euler = (0, 0, 0)
    return join([pants, bib] + straps, "bottom_overall")

def bucket():   # bucket hat (head space)
    d = lathe("bk_d", [(.0, .54), (.27, .54), (.37, .46), (.43, .3), (.0, .3)], seg=32)
    br = lathe("bk_b", [(.41, .32), (.55, .24), (.57, .22), (.4, .28)], seg=32)
    return join([d, br], "headwear_bucket")

def rucksack():
    a = rbox("ruck", (0, -.27, .66), (.32, .16, .36), .06)
    roll = lathe("roll", [(.0, -.17), (.06, -.17), (.06, .17), (.0, .17)], seg=16); roll.rotation_euler = (0, math.radians(90), 0); roll.location = (0, -.28, .88)
    bpy.context.view_layer.objects.active = roll; bpy.ops.object.transform_apply(location=True, rotation=True)
    return join([a, roll], "back_rucksack")

def cape():   # short cape from the shoulders, open at the front (back slot)
    bm = bmesh.new(); seg = 32; rings = []
    for (r, z) in [(.13, .93), (.25, .84), (.34, .6), (.37, .5)]:
        rings.append([bm.verts.new((r*math.cos(a3), r*.9*math.sin(a3), z)) for a3 in [math.pi*(.12 + 1.76*i/(seg - 1)) + math.pi/2 for i in range(seg)]])
    for a2, b2 in zip(rings, rings[1:]):
        for i in range(seg - 1): bm.faces.new((a2[i], a2[i+1], b2[i+1], b2[i]))
    me = bpy.data.meshes.new("cape"); bm.to_mesh(me); o = link(me, "back_cape"); smooth(o, 1)
    m = o.modifiers.new("t", "SOLIDIFY"); m.thickness = .02; apply(o, m); return o

def witch_hat():   # wide brim + bent cone with a star (head space)
    br = lathe("wb", [(.34, .3), (.66, .27), (.68, .25), (.34, .28)], seg=40)
    bm = bmesh.new(); seg = 24; rings = []
    for k in range(13):
        u = k/12; r = .38*(1 - u) + .01; c = V((-.12*u*u*u, -.06*u, .3 + .5*u))
        rings.append([bm.verts.new(c + V((r*math.cos(i/seg*2*math.pi), r*math.sin(i/seg*2*math.pi), 0))) for i in range(seg)])
    for a2, b2 in zip(rings, rings[1:]):
        for i in range(seg): bm.faces.new((a2[i], a2[(i+1) % seg], b2[(i+1) % seg], b2[i]))
    me = bpy.data.meshes.new("wc"); bm.to_mesh(me); cone = link(me, "wcone"); smooth(cone, 1)
    bpy.ops.mesh.primitive_torus_add(major_radius=.37, minor_radius=.03, major_segments=32, minor_segments=8, location=(0, 0, .33)); band = bpy.context.object; smooth(band, 0)
    return join([br, cone], "headwear_witch"), join([band], "headwear_witch_band")

def smock():   # long artist smock reaching the thighs
    return lathe("top_smock", [(.0, .34), (.25, .34), (.27, .38), (.26, .5), (.245, .6), (.225, .7), (.195, .79), (.172, .86), (.14, .9), (.09, .925), (.0, .93)], sx=1.0, sy=.86)

def brush():   # paintbrush held in the right hand (seat space, like the book)
    h = lathe("bh", [(.0, -.16), (.012, -.16), (.01, .06), (.016, .07), (.0, .07)], seg=10)
    t = ball("btip", (0, 0, .1), (.018, .018, .04), 10)
    o = join([h, t], "handheld_brush"); o.rotation_euler = (math.radians(-30), 0, math.radians(-15)); o.location = (.29, .12, .5)
    bpy.context.view_layer.objects.active = o; bpy.ops.object.transform_apply(location=True, rotation=True); return o

def raincoat():   # long A-line raincoat (fullBody) with big buttons
    t = lathe("rc", [(.0, .32), (.29, .32), (.3, .36), (.27, .5), (.245, .62), (.22, .72), (.195, .8), (.172, .86), (.14, .9), (.09, .925), (.0, .93)], sx=1.0, sy=.86)
    bt = [ball(f"rb{k}", (0, .24 - k*.008, .48 + k*.13), (.018, .01, .018), 10) for k in range(3)]
    return join([t] + bt, "full_raincoat")

def frog_bag():   # frog-face crossbody bag
    b = ball("frog", (.2, .19, .52), (.1, .06, .08), 20)
    eyes = [ball(f"fe{g}", (.2 + g*.05, .2, .6), (.03, .03, .03), 10) for g in (-1, 1)]
    bpy.ops.mesh.primitive_torus_add(major_radius=.32, minor_radius=.012, major_segments=40, minor_segments=6, location=(.02, 0, .72)); st = bpy.context.object
    st.rotation_euler = (0, math.radians(38), 0); st.scale = (.82, .9, 1); bpy.ops.object.transform_apply(rotation=True, scale=True); smooth(st, 0)
    return join([b, st] + eyes, "back_frogbag")

def star_pin():   # star hairpin above the left temple (head space)
    bm = bmesh.new(); pts = []
    for k in range(10):
        r = .06 if k % 2 == 0 else .026; a3 = math.pi/2 + k*math.pi/5
        pts.append(bm.verts.new((math.cos(a3)*r, 0, math.sin(a3)*r)))
    bm.faces.new(pts); me = bpy.data.meshes.new("sp"); bm.to_mesh(me); o = link(me, "faceAccessory_starpin")
    m = o.modifiers.new("t", "SOLIDIFY"); m.thickness = .025; apply(o, m)
    o.location = (.3, .2, .3); o.rotation_euler = (0, 0, math.radians(30)); bpy.context.view_layer.objects.active = o
    bpy.ops.object.transform_apply(location=True, rotation=True); smooth(o, 0); return o

# ---------- more skin parts (docs/character/higgsfield-3d-list: hairstyles 6–11, cat pocket, sneakers, badge, ribbon, pin, earrings) ----------
def _cap(name, back=True):
    return lobes(name, [((0, -.01, .02), (.385, .345, .37))] + ([((0, -.14, -.1), (.29, .13, .14))] if back else [((0, -.15, -.04), (.27, .11, .1))]),
                 [CUT_FACE, CUT_NECK] + CUT_EARS)

def hair_curly():   # Campus Beat: short; the playful flicks sit low (temples, sides, nape) so a cap fits over the crown
    cap = _cap("cap4"); L = []; _fringe(L, spread=1.0, end=34, lean=.6); _crown(L)
    for k, t in enumerate(range(-160, 181, 40)):
        if abs(t) < 85: continue                      # face and cheeks
        g = 1 if k % 2 else -1
        L.append(lock(f"k{k}", [(t, 34), (t + g*12, 12), (t + g*22, -6)], .15, th=.055, lift=.045, curl=-.07, out=.03))
    for g in (-1, 1):
        L.append(lock(f"x{g}", [(g*74, 34), (g*82, 16), (g*90, 2)], .1, th=.04, lift=.035, curl=-.05, out=.02))
    return join([cap] + L, "hair4")

def hair_loose():   # Moonlight: shoulder length, soft loose curls flipping outward at the tips
    cap = _cap("cap5"); L = []; _fringe(L, end=16, lean=.4); _crown(L)
    for g in (-1, 1):
        for k, (t, dx, dy) in enumerate(((66, .38, .06), (104, .4, -.1), (140, .3, -.22))):
            p0 = surf(g*t, 72, .045); p1 = surf(g*(t + 4), 8, .055)
            L.append(lock(f"m{g}{k}", [p0, p1, V((g*dx, dy, -.36)), V((g*(dx + .07), dy, -.52)), V((g*(dx + .11), dy + .02, -.46))], .19, th=.065))
    L.append(lock("m0", [surf(180, 76, .045), surf(180, 8, .055), V((0, -.37, -.38)), V((0, -.42, -.52)), V((0, -.46, -.46))], .24, th=.065))
    return join([cap] + L, "hair5")

def _braid(g):
    """A plait from behind the ear down to the shoulder: alternating flattened beads + a tie and a soft tuft."""
    B = []; start = V((g*.3, -.13, -.16))
    for k in range(9):
        u = k/8; c = start + V((g*.04*u, .07*u, -.05*k)); s = .085 - .02*u
        off = (.012 if k % 2 else -.012)*g   # alternate the beads left/right so it reads as a plait
        B.append(ball(f"br{g}{k}", c + V((off, 0, 0)), (s*1.05, s*.85, s*.75), 14))
    end = start + V((g*.04, .07, -.05*9))
    B.append(ball(f"bt{g}", end + V((0, 0, .02)), (.035, .035, .03), 12))
    B.append(ball(f"bq{g}", end + V((0, 0, -.05)), (.05, .045, .06), 14))
    return B

def hair_braids():   # Forest Scout: two plaits from behind the ears
    cap = _cap("cap6"); L = []; _fringe(L, end=14, lean=.6); _crown(L)
    for g in (-1, 1):
        L.append(lock(f"s{g}", [(g*60, 74), (g*72, 40), (g*84, 6)], .17, th=.055, lift=.045, curl=.03))
        L += _braid(g)
    return join([cap] + L, "hair6")

def hair_wave():   # Spellbound / Color Studio: big soft waves a little past the shoulders
    cap = _cap("cap7"); L = []; _fringe(L, spread=1.1, end=15, lean=.8); _crown(L)
    for g in (-1, 1):
        for k, (t, dx, dy) in enumerate(((68, .37, .07), (102, .39, -.09), (138, .31, -.22), (162, .17, -.3))):
            p0 = surf(g*t, 72, .045); p1 = surf(g*(t + 4), 10, .055)
            pts = [p0, p1] + [V((g*(dx + .05*math.sin(z*9 + k)), dy, z)) for z in (-.3, -.45, -.6, -.74)]
            L.append(lock(f"v{g}{k}", pts, .2, th=.065))
    pts = [surf(180, 76, .045), surf(180, 10, .055)] + [V((.05*math.sin(z*9), -.36, z)) for z in (-.3, -.45, -.6, -.76)]
    L.append(lock("v0", pts, .25, th=.065))
    return join([cap] + L, "hair7")

def hair_curls():   # Little Orbit: short tight curls close to the head (fits inside the helmet)
    cap = lobes("cap8", [((0, -.01, .03), (.385, .345, .37)), ((0, -.14, -.1), (.29, .13, .14))], [CUT_FACE, CUT_NECK] + CUT_EARS)
    L = []
    for i, ph in enumerate((84, 70, 56, 42, 28)):
        n = max(1, int(19*math.cos(math.radians(ph)) + 1))
        for j in range(n):
            th = -180 + 360*(j + .5*(i % 2))/n
            if ph < 50 and abs(th) < 55: continue          # keep the face and forehead free
            if ph < 30 and abs(abs(th) - 90) < 22: continue  # and the ears
            p = surf(th, ph, .02); L.append(ball(f"q{i}_{j}", p, (.068, .068, .06), 10))
    for k, t in enumerate((-36, -12, 12, 36)):
        L.append(ball(f"qf{k}", surf(t, 60, .035), (.065, .055, .055), 10))
    return join([cap] + L, "hair8")

def hair_messy():   # Sleepy Star: short bed-head; the stray locks stick out at the sides and nape (the nightcap covers the crown)
    cap = _cap("cap9"); L = []; _fringe(L, spread=1.0, end=22, lean=-1.2); _crown(L)
    for k, (t, ph) in enumerate(((-70, 30), (70, 26), (150, 20), (-140, 24), (180, 10))):
        a0 = surf(t, ph, .045); out = radial(a0); g = 1 if k % 2 else -1
        pts = [a0, a0 + out*.05, a0 + out*.1 + V((0, 0, .03*g)), a0 + out*.13 + V((.02*g, 0, .05*g))]
        L.append(leaf_path(f"bed{k}", pts, [out]*4, .06, .024, seg=16))
    for g in (-1, 1):
        L.append(lock(f"s{g}", [(g*60, 74), (g*74, 42), (g*86, 12)], .17, th=.055, lift=.045, curl=-.04, out=.02))
        L.append(lock(f"t{g}", [(g*110, 74), (g*122, 40), (g*132, 6)], .19, th=.055, lift=.045, curl=-.04, out=.02))
    return join([cap] + L, "hair9")

def cat_pocket():   # Kitty Cozy: a cat face patch with two ears on the hoodie pocket (separate colour)
    face = ball("cpf", (0, .235, .56), (.12, .02, .085), 20)
    ears = []
    for g in (-1, 1):
        bm = bmesh.new(); pts = [V((g*.11, .235, .6)), V((g*.04, .235, .63)), V((g*.095, .235, .7))]
        vs = [bm.verts.new(p) for p in pts]; f = bm.faces.new(vs); r = bmesh.ops.extrude_face_region(bm, geom=[f])
        for v in [e for e in r["geom"] if isinstance(e, bmesh.types.BMVert)]: v.co.y += .025
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        me = bpy.data.meshes.new("ce"); bm.to_mesh(me); e = link(me, f"cear{g}"); smooth(e, 0); ears.append(e)
    return join([face] + ears, "top_hoodie_cat")

def sneakers():   # Campus Beat / Color Studio: low sneaker with a toe cap and lace bumps
    o = shoe(); o.name = "snk"
    toe = ball("toe", (0, .13, .045), (.075, .05, .04), 16)
    laces = [rbox(f"lc{k}", (0, .055 - k*.035, .1 - k*.006), (.07, .014, .012), .005) for k in range(3)]
    return join([o, toe] + laces, "shoes_sneakers")

def leaf_badge():   # Forest Scout: a leaf badge on the bucket hat (head space)
    bm = bmesh.new(); pts = []
    for k in range(16):
        a3 = k/16*2*math.pi; pts.append(bm.verts.new((math.cos(a3)*.03*(1 - .25*math.cos(a3)), 0, math.sin(a3)*.06)))
    bm.faces.new(pts); me = bpy.data.meshes.new("lf"); bm.to_mesh(me); o = link(me, "badge_leaf")
    m = o.modifiers.new("t", "SOLIDIFY"); m.thickness = .018; apply(o, m)
    o.rotation_euler = (math.radians(10), 0, math.radians(-30)); o.location = (.21, .36, .42)
    bpy.context.view_layer.objects.active = o; bpy.ops.object.transform_apply(location=True, rotation=True); smooth(o, 0); return o

def ribbon():   # Spellbound: a bow at the neck (seat space)
    loops = [ball(f"rl{g}", (g*.06, .17, .88), (.055, .022, .035), 14) for g in (-1, 1)]
    knot = ball("rk", (0, .185, .88), (.022, .02, .024), 10)
    tails = [rbox(f"rt{g}", (g*.025, .175, .83), (.025, .01, .07), .006) for g in (-1, 1)]
    return join(loops + [knot] + tails, "neck_ribbon")

def button_pin():   # Color Studio: a big sewing-button pin on the smock (seat space)
    d = lathe("pin_d", [(.0, .0), (.035, .0), (.04, .006), (.035, .014), (.0, .012)], seg=20)
    d.rotation_euler = (math.radians(-80), 0, 0); d.location = (-.1, .225, .72)
    bpy.context.view_layer.objects.active = d; bpy.ops.object.transform_apply(location=True, rotation=True); d.name = "pin_button"; return d

def earrings():   # Color Studio: small gold earrings under the ears (head space)
    return join([ball(f"er{g}", (g*.375, .0, EAR_Z - .1), (.025, .025, .025), 12) for g in (-1, 1)], "faceAccessory_earrings")


# ---------- round 2: cargo leg, bear-slipper face, closet hats and glasses (v1 three.js sizes, head space, not head-scaled), Tomoru ----------
def leg_cargo():   # trouser leg with a big patch pocket on the front of the thigh
    l = leg(); l.name = "lc_leg"
    p = rbox("lc_pk", (0, .09, -LEG*.42), (.1, .03, .09), .012)
    flap = rbox("lc_fl", (0, .1, -LEG*.42 + .05), (.105, .034, .025), .008)
    return join([l, p, flap], "leg_cargo")

def slipper_face():   # eyes and nose on the bear slipper toe (shoe space)
    return join([ball(f"sfe{g}", (g*.032, .145, .075), (.012, .008, .012), 8) for g in (-1, 1)] + [ball("sfn", (0, .162, .056), (.016, .01, .012), 8)], "slipper_face")

# closet hats and glasses, worn in the app by every character. They hug a head with plain hair (hair1: half-width .34 at z .2, .27 at .3, top .39; back y -.38);
# fuller hair lifts a hat a little: HAT_SIT in js/chibi.js, measured by tools/blender/hatfit.py. Glasses: face front y .34, eyes at z -.045, x +-.112
def _set(o, y=0.0, tip=0.0, side=0.0, x=0.0):   # tip: back of the hat goes down, side: leans to the left; both in degrees, around its lower edge
    z = min(v.co.z for v in o.data.vertices); c = Vector((0, 0, z)); R = Matrix.Rotation(math.radians(tip), 4, "X") @ Matrix.Rotation(math.radians(side), 4, "Y")
    for v in o.data.vertices: v.co = R @ (v.co - c) + c + Vector((x, y, 0))
    o.data.update(); return o

def wear_beret():   # soft disc that hangs over its band
    b = lathe("wb_b", [(.27, .25), (.305, .245), (.36, .28), (.395, .34), (.365, .405), (.26, .45), (.12, .468), (.02, .47)], seg=30, bottom=False)
    st = ball("wb_s", (0, 0, .485), (.02, .02, .032), 8)
    return _set(join([b, st], "wear_beret"), y=-.035, tip=7, side=9, x=.025)

def wear_knit():   # close cap, rolled edge, pompom
    d = lathe("wk_d", [(.36, .15), (.392, .16), (.388, .25), (.35, .345), (.265, .43), (.14, .485), (.02, .5)], seg=32, bottom=False)
    bpy.ops.mesh.primitive_torus_add(major_radius=.386, minor_radius=.042, major_segments=32, minor_segments=8, location=(0, 0, .175)); r = bpy.context.object; smooth(r, 0)
    pom = ball("wk_p", (0, 0, .545), (.08, .08, .075), 14)
    return _set(join([d, r, pom], "wear_knit"), y=-.05, tip=9)

def wear_straw():   # wide brim that falls a little, round crown with a band
    br = lathe("ws_b", [(.29, .262), (.4, .254), (.5, .236), (.512, .244), (.5, .256), (.4, .276), (.29, .284)], seg=40, bottom=False, top=False)
    cr = lathe("ws_c", [(.318, .262), (.312, .36), (.292, .43), (.23, .468), (.1, .478), (.02, .479)], seg=32, bottom=False)
    bpy.ops.mesh.primitive_torus_add(major_radius=.312, minor_radius=.02, major_segments=32, minor_segments=6, location=(0, 0, .3)); band = bpy.context.object; smooth(band, 0)
    return _set(join([br, cr, band], "wear_straw"), y=-.035, tip=7)

def wear_crown():
    ring = lathe("wc_r", [(.205, .325), (.228, .325), (.236, .43), (.213, .43), (.205, .325)], seg=32, bottom=False, top=False)
    pts = []
    for k in range(5):
        a = k/5*2*math.pi; pts.append(ball(f"wc_p{k}", (math.sin(a)*.222, math.cos(a)*.222, .455), (.035, .035, .06), 10))
        pts.append(ball(f"wc_j{k}", (math.sin(a)*.228, math.cos(a)*.228, .515), (.026, .026, .026), 8))
    return _set(join([ring] + pts, "wear_crown"), y=-.02, tip=4)

def _lens(name, x, star=False):
    if star:   # a rim in the shape of a star, open in the middle and wider than the eye, so that the eyes stay visible (eye: about .05 to each side)
        out = [(.126 if k % 2 == 0 else .076, math.pi/2 + k*math.pi/5) for k in range(10)]
        line = []
        for k, (r, a) in enumerate(out):   # every corner a little round
            here = V((math.cos(a)*r, 0, math.sin(a)*r))
            for n in (k - 1, k + 1):
                q, b = out[n % 10]; line.append(here.lerp(V((math.cos(b)*q, 0, math.sin(b)*q)), .14))
        bm = bmesh.new(); rings = []; m = len(line)
        for k, p in enumerate(line):
            d = (line[(k + 1) % m] - line[k - 1]).normalized(); side = d.cross(V((0, 1, 0))).normalized()
            rings.append([bm.verts.new(p + V((x, 0, 0)) + side*(math.cos(t)*.0125) + V((0, math.sin(t)*.0095, 0))) for t in (math.pi/4 + math.pi/2*q for q in range(4))])
        for k in range(m):
            for q in range(4): bm.faces.new((rings[k][q], rings[k][(q + 1) % 4], rings[(k + 1) % m][(q + 1) % 4], rings[(k + 1) % m][q]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = link(me, name); smooth(o, 0); return o
    bpy.ops.mesh.primitive_torus_add(major_radius=.085, minor_radius=.0085, major_segments=24, minor_segments=8, location=(x, 0, 0)); o = bpy.context.object
    o.rotation_euler = (math.radians(90), 0, 0); bpy.ops.object.transform_apply(rotation=True); smooth(o, 0); return o

def _wire(name, pts, r, seg=6):   # thin bent rod
    bm = bmesh.new(); rings = []
    for i, p in enumerate(pts):
        d = (Vector(pts[min(i+1, len(pts)-1)]) - Vector(pts[max(i-1, 0)])).normalized(); a = d.cross(Vector((0, 0, 1))).normalized(); b = d.cross(a)
        rings.append([bm.verts.new(Vector(p) + (a*math.cos(t) + b*math.sin(t))*r) for t in (2*math.pi*k/seg for k in range(seg))])
    for u, w in zip(rings, rings[1:]):
        for k in range(seg): bm.faces.new((u[k], u[(k+1) % seg], w[(k+1) % seg], w[k]))
    bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = link(me, name); smooth(o, 0); return o

def wear_glasses(star):
    L = [_lens(f"wg{star}{g}", g*.127, star) for g in (-1, 1)] + [rbox(f"wgb{star}", (0, 0, .034 if star else .012), (.034 if star else .092, .009, .009), .003)]
    o = join(L, "wear_star" if star else "wear_round")
    for v in o.data.vertices: v.co.y += .35 - 1.15*v.co.x**2; v.co.z -= .04   # follows the roundness of the face, a finger's breadth in front of the eyes
    T = []   # temples: along the side of the head to the ear
    for g in (-1, 1):
        p = [(g*x, y, z) for x, y, z in ([(.24, .285, -.002)] if star else [(.2, .304, -.02), (.25, .282, -.012)]) + [(.29, .243, -.002), (.335, .185, .008), (.366, .125, .015), (.388, .07, .02), (.405, .02, .024)]]
        T.append(_wire(f"wgt{star}{g}", p, .0055))
    return join([o] + T, "wear_star" if star else "wear_round")

def tomoru():   # Tomoru: a small paper-lantern guide (ribbed cream body, dark caps, handle, two dot eyes, tiny hands)
    body = lathe("tm_b", [(.0, -.2), (.1, -.2), (.17, -.14), (.2, -.04), (.2, .05), (.17, .14), (.1, .2), (.0, .2)], seg=32)
    for v in body.data.vertices:   # soft paper ribs
        a = math.atan2(v.co.y, v.co.x); r = math.hypot(v.co.x, v.co.y); f = 1 + .025*math.cos(a*12)
        v.co.x *= f; v.co.y *= f
    caps = [lathe(f"tm_c{k}", [(.0, z0), (.1, z0), (.105, z1), (.0, z1)], seg=24) for k, (z0, z1) in enumerate(((-.235, -.19), (.19, .235)))]
    bpy.ops.mesh.primitive_torus_add(major_radius=.07, minor_radius=.012, major_segments=24, minor_segments=6, location=(0, 0, .29)); h = bpy.context.object
    h.rotation_euler = (math.radians(90), 0, 0); bpy.ops.object.transform_apply(rotation=True); smooth(h, 0)
    hands = [ball(f"tm_h{g}", (g*.21, .03, -.04), (.035, .035, .035), 10) for g in (-1, 1)]
    eyes = [ball(f"tm_e{g}", (g*.065, .2, .03), (.024, .02, .032), 10) for g in (-1, 1)]
    return join([body] + hands, "tomoru"), join(caps + [h], "tomoru_trim"), join(eyes, "tomoru_eyes")

for _n, _f in (("top_cardigan", cardigan), ("top_collar", shirt_collar), ("top_hoodie", hoodie), ("hood_cat", hood_cat), ("bottom_shorts", shorts),
               ("shoes_boots", boots), ("full_space", spacesuit), ("back_pack", oxygen_pack), ("back_bag", bag), ("hand_book", book)):
    parts[_n] = _f(); parts[_n].name = _n
_h, _v = helmet(); parts["helm_space"] = _h; parts["helm_visor"] = _v
for _n, _f in (("bottom_skirt", skirt), ("headwear_cap", cap), ("neck_headphones", headphones), ("shoes_slippers", slippers),
               ("bottom_overall", overall), ("headwear_bucket", bucket), ("back_rucksack", rucksack), ("back_cape", cape), ("top_smock", smock),
               ("handheld_brush", brush), ("full_raincoat", raincoat), ("back_frogbag", frog_bag), ("faceAccessory_starpin", star_pin)):
    parts[_n] = _f(); parts[_n].name = _n
_a, _b = nightcap(); parts["headwear_nightcap"] = _a; parts["headwear_nightcap_trim"] = _b
for _k in ("moon", "star", "a", "b", "c"): parts["patch_" + _k] = chest_patch("patch_" + _k, _k); parts["patch_" + _k].name = "patch_" + _k
_a, _b = varsity(); parts["top_varsity"] = _a; parts["top_varsity_rib"] = _b
_a, _b = witch_hat(); parts["headwear_witch"] = _a; parts["headwear_witch_band"] = _b
for _n, _f in (("top_hoodie_cat", cat_pocket), ("shoes_sneakers", sneakers), ("badge_leaf", leaf_badge), ("neck_ribbon", ribbon),
               ("pin_button", button_pin), ("faceAccessory_earrings", earrings)):
    parts[_n] = _f(); parts[_n].name = _n
for _n, _f in (("leg_cargo", leg_cargo), ("slipper_face", slipper_face), ("wear_beret", wear_beret), ("wear_knit", wear_knit), ("wear_straw", wear_straw),
               ("wear_crown", wear_crown), ("wear_round", lambda: wear_glasses(False)), ("wear_star", lambda: wear_glasses(True))):
    parts[_n] = _f(); parts[_n].name = _n
_a, _b, _c = tomoru(); parts["tomoru"] = _a; parts["tomoru_trim"] = _b; parts["tomoru_eyes"] = _c
_r = hood_cat(False)
parts["headwear_rainhood"] = _r; _r.name = "headwear_rainhood"
styles = {"hair0": (hair_clumps if os.environ.get("FF_HAIR0", "leaf") == "clumps" else leaf_short), "hair1": leaf_bob, "hair2": leaf_long, "hair3": leaf_bun, "hair4": hair_curly, "hair5": hair_loose,
          "hair6": hair_braids, "hair7": hair_wave, "hair8": hair_curls, "hair9": hair_messy}   # method 1 (petals: style_*) kept below for reference
def solidify(o, voxel=.011, smooth_it=70):
    """Fuse all locks and the scalp into ONE smooth sculpted mass (like cozy-game solid hair): voxel remesh,
    then relax. Thin blade edges disappear; grooves remain where locks meet."""
    m = o.modifiers.new("r", "REMESH"); m.mode = "VOXEL"; m.voxel_size = voxel; m.adaptivity = 0; apply(o, m)
    m = o.modifiers.new("sm", "SMOOTH"); m.factor = .5; m.iterations = smooth_it; apply(o, m)
    m = o.modifiers.new("cs", "CORRECTIVE_SMOOTH"); m.factor = .5; m.iterations = 10; m.use_only_smooth = True; apply(o, m)
    for p in o.data.polygons: p.use_smooth = True
    return o
for k, f in styles.items():
    parts[k] = f() if f.__name__.startswith(("lobes", "leaf", "hair_")) else solidify(f())
    if not f.__name__.startswith(("lobes", "leaf", "hair_")): parts[k].scale = (.885, 1, 1)
    else: parts[k].scale = (.96, 1, 1.035); bpy.context.view_layer.objects.active = parts[k]; parts[k].select_set(True)
    bpy.ops.object.transform_apply(scale=True); parts[k].select_set(False)   # keep the hair hugging the skull sideways (model sheet: head width/height ≤ 1.15)

HEAD_SCALE = HEAD_SCALE_ENV   # head + hair together (model sheet: ~2.2–2.3 heads tall with legs at .25 H); js/chibi.js FW/FH/FC follow it
for k in ["head", "hood_cat", "helm_space", "helm_visor", "headwear_cap", "headwear_nightcap", "headwear_nightcap_trim", "headwear_bucket", "headwear_witch", "headwear_witch_band", "headwear_rainhood", "faceAccessory_starpin", "badge_leaf", "faceAccessory_earrings"] + list(styles):
    o = parts[k]; o.scale = (HEAD_SCALE,)*3; bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.transform_apply(scale=True); o.select_set(False)
# ---------- generated hair (docs/character/higgsfield-production.md): Meshy shapes fitted to this head by extract_hair.py ----------
# tools/blender/genhair/<name>.glb are head-local and already at the final head scale. Same part names, so saved avatars keep their hair.
GENHAIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "..", "tools", "blender", "genhair")
GEN = {"hair0": "short", "hair1": "bob", "hair2": "long", "hair3": "bun", "hair4": "kuse", "hair6": "braids", "hair7": "wave",
       "hair8": "fuwa", "hair9": "messy", "hair10": "twintails", "hair11": "ponytail", "hair12": "spiky"}
def _tail(g):
    """A soft twin tail from above the ear: a short tie, then a fat tuft that swells and tapers toward the shoulder."""
    B = [ball(f"tt{g}", V((g*.31, -.1, .06)), (.045, .05, .045), 10)]
    for k in range(8):
        u = k/7; c = V((g*(.34 + .1*math.sin(u*2.2)), -.12 - .03*u, .0 - .5*u)); r = .05 + .045*math.sin(math.pi*min(1, u*1.15))
        B.append(ball(f"tl{g}{k}", c, (r, r*.9, r*1.1), 12))
    return B
def _genpiece(objs):   # procedural add-ons are modelled in the pre-scale head space like the other styles
    for o in objs:
        o.scale = (.96*HEAD_SCALE, HEAD_SCALE, 1.035*HEAD_SCALE); bpy.context.view_layer.objects.active = o; o.select_set(True)
        bpy.ops.object.transform_apply(scale=True); o.select_set(False)
        m = o.modifiers.new("d", "DECIMATE"); m.ratio = .2; apply(o, m)   # beads are small on screen: keep the add-ons light
    return objs
if os.path.isdir(GENHAIR) and os.environ.get("FF_GENHAIR", "1") != "0":
    for k, f in GEN.items():
        fp = os.path.join(GENHAIR, f + ".glb")
        if not os.path.exists(fp): continue
        before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=fp)
        new = [o for o in bpy.data.objects if o not in before]; g = [o for o in new if o.type == "MESH"][0]
        g.data.transform(g.matrix_world); g.parent = None; g.matrix_world.identity()
        for o in new:
            if o is not g: bpy.data.objects.remove(o)
        extra = _genpiece([b for gg in (-1, 1) for b in _braid(gg)]) if k == "hair6" else _genpiece([b for gg in (-1, 1) for b in _tail(gg)]) if k == "hair10" else []
        if extra: g = join([g] + extra, "gen_" + k)
        for a in list(g.data.color_attributes): g.data.color_attributes.remove(a)   # bake_ao makes the per-vertex shade layer later
        if k in parts: bpy.data.objects.remove(parts[k])
        g.name = k; g.data.name = k; parts[k] = g
        for p in g.data.polygons: p.use_smooth = True
        if k not in styles: styles[k] = None
# keep budgets: hair ≤ 4k tris, head ≤ 3.6k, the rest ≤ 1.2k
def budget(o, tris):
    n = sum(len(p.vertices) - 2 for p in o.data.polygons)
    if n > tris:
        m = o.modifiers.new("d", "DECIMATE"); m.ratio = tris/n; apply(o, m)
for k, o in parts.items(): budget(o, (3000 if k in GEN else 12000 if k in ("hair0", "hair1", "hair2", "hair3") else 6000) if k.startswith("hair") else 3600 if k == "head" else 1400)

hd = parts["head"]
for k in styles:  # hair: AO from itself and the head, roots a little darker than the tips
    bake_ao(parts[k], [parts[k], hd], strength=.2, root=lambda co: .96 + .04*min(1, max(0, (co.length - .33)/.12)))
bake_ao(hd, [hd] + [parts[k] for k in ("hair0",)], strength=.0)  # head stays clean (face is a texture)
for k in ("body", "hips", "arm", "hand", "leg", "shoe", "sole", "top_cardigan", "top_hoodie", "hood_cat", "bottom_shorts", "shoes_boots", "full_space", "back_pack", "back_bag", "hand_book", "helm_space", "helm_visor", "top_collar"): bake_ao(parts[k], [parts[k]], strength=.3)
for k in [n for n in parts if n.startswith(("bottom_skirt", "headwear_cap", "neck_", "headwear_nightcap", "shoes_slippers", "bottom_overall", "headwear_bucket", "back_rucksack", "back_cape", "top_smock", "handheld_brush", "full_raincoat", "back_frogbag", "faceAccessory", "top_varsity", "headwear_witch", "headwear_rainhood", "top_hoodie_cat", "shoes_sneakers", "badge_leaf", "pin_button", "leg_cargo", "wear_", "tomoru", "patch_"))]: bake_ao(parts[k], [parts[k]], strength=.25)

parts["head"]["ff_leg"] = LEG; parts["head"]["ff_hs"] = HEAD_SCALE; parts["head"]["ff_hw"] = HW
for ob in bpy.data.objects: ob.select_set(ob.name in parts)
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", use_selection=True, export_materials="NONE",
                          export_normals=True, export_apply=True, export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_extras=True)
print("EXPORTED", OUT, {k: sum(len(p.vertices) - 2 for p in v.data.polygons) for k, v in parts.items()})

if PNG:  # quick shape sheet: the four styles from front, 3/4 and side
    def mat(c):
        return material("m", c[:3], .8)
    skin, hair, cloth = mat((.95, .8, .68, 1)), mat((.42, .27, .18, 1)), mat((.3, .45, .7, 1))
    for i, k in enumerate(styles):
        for j, rot in enumerate((0, 35, 90, 180)):
            dx, dz = (j - 1.5)*1.0, (1.5 - i)*1.0
            for name, m2, z in (("head", skin, 0), (k, hair, 0)):
                c = parts[name].copy(); c.data = parts[name].data.copy(); c.data.materials.clear(); c.data.materials.append(m2)
                c.location = (dx, 0, dz + z); c.rotation_euler = (0, 0, math.radians(rot)); bpy.context.collection.objects.link(c)
    for ob in parts.values(): ob.hide_render = True
    cam = bpy.data.cameras.new("c"); cam.type = "ORTHO"; cam.ortho_scale = 4.4
    co = bpy.data.objects.new("c", cam); bpy.context.collection.objects.link(co)
    co.location = (0, 8, 0); co.rotation_euler = (math.radians(90), 0, math.radians(180)); bpy.context.scene.camera = co
    picture(PNG, 1100, 1100)

if BLEND:  # standing pose exactly as makeAvatar() in js/chibi.js (three.js y = Blender z, three z = -Blender y)
    for ob in list(bpy.data.objects):
        if ob.name not in parts: bpy.data.objects.remove(ob)
    low = bpy.data.collections.new("LOW"); bpy.context.scene.collection.children.link(low)
    def place(name, loc, rot=(0, 0, 0), scl=(1, 1, 1)):
        c = parts[name].copy(); c.data = parts[name].data; low.objects.link(c); c.location = loc; c.rotation_euler = rot; c.scale = scl; c.hide_render = False; return c
    DROP = .0
    LT = LEG + .06; T = LT - .40      # hip joint height and torso lift (same formula as js/chibi.js makeAvatar)
    place("body", (0, 0, T)); place("hips", (0, 0, T)); place("head", (0, .035, 1.23 + T)); place("hair0", (0, .035, 1.23 + T))
    for sgn in (-1, 1):
        th = sgn*.52; ax, az = sgn*.19, .87 + T
        place("arm", (ax, 0, az), rot=(0, -th, 0))
        place("hand", (ax + math.sin(th)*.365, 0, az - math.cos(th)*.365), scl=((-1 if sgn < 0 else 1), 1, 1))
        place("leg", (sgn*.085, 0, LT)); place("shoe", (sgn*.085, .02, 0)); place("sole", (sgn*.085, .02, 0))
    for ob in parts.values(): ob.hide_render = True
    bpy.ops.wm.save_as_mainfile(filepath=BLEND)
    print("SAVED", BLEND)
