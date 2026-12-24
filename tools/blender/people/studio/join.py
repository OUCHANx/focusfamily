# All files of out/ in one: people.plain.glb, then the small people.glb (meshopt, 10-bit normals, 8-bit colours) with gltfpack (MIT).
import glob, json, os, struct, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
PACK = os.environ.get("GLTFPACK", os.path.join(ROOT, "../nm/node_modules/gltfpack/cli.js"))
J, B = None, bytearray()
for f in sorted(glob.glob(os.path.join(ROOT, "out/*.glb")), key=lambda f: (os.path.basename(f) != "head.glb", f)):
    b = open(f, "rb").read()
    n = struct.unpack("<I", b[12:16])[0]
    j, d = json.loads(b[20 : 20 + n]), b[28 + n :]
    if J is None:
        J = {**j, "scenes": [{"nodes": []}], "nodes": [], "meshes": [], "accessors": [], "bufferViews": []}
    va, bv, me = len(J["accessors"]), len(J["bufferViews"]), len(J["meshes"])
    for v in j["bufferViews"]:
        J["bufferViews"].append({**v, "byteOffset": v["byteOffset"] + len(B)})
    for a in j["accessors"]:
        J["accessors"].append({**a, "bufferView": a["bufferView"] + bv})
    for m in j["meshes"]:
        p = m["primitives"][0]
        J["meshes"].append({**m, "primitives": [{**p, "attributes": {k: v + va for k, v in p["attributes"].items()}, "indices": p["indices"] + va}]})
    for q in j["nodes"]:
        J["scenes"][0]["nodes"].append(len(J["nodes"]))
        J["nodes"].append({**q, "mesh": q["mesh"] + me})
    B.extend(d)
    while len(B) % 4:
        B.append(0)
J["buffers"] = [{"byteLength": len(B)}]
t = json.dumps(J, separators=(",", ":")).encode()
t += b" " * (-len(t) % 4)
plain, small = os.path.join(ROOT, "people.plain.glb"), os.path.join(ROOT, "people.glb")
with open(plain, "wb") as f:
    f.write(
        struct.pack("<III", 0x46546C67, 2, 28 + len(t) + len(B))
        + struct.pack("<II", len(t), 0x4E4F534A)
        + t
        + struct.pack("<II", len(B), 0x004E4942)
        + B
    )
if "plain" not in sys.argv:
    subprocess.run(
        ["node", PACK, "-i", plain, "-o", small, "-cz", "-ce", "ext", "-kn", "-km", "-ke", "-vpf", "-vp", "14", "-vn", "10", "-vc", "8"], check=True
    )
print(
    len(J["nodes"]),
    "parts, plain",
    os.path.getsize(plain) // 1024,
    "kB, packed",
    os.path.getsize(small) // 1024 if os.path.exists(small) else 0,
    "kB",
)
