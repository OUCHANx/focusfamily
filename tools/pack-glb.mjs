/* Packs the plain .glb files that Blender writes into the small ones the app loads:
     takes out shapes nothing refers to, turns the pictures into WebP, then gltfpack: 14- or 16-bit positions, 10-bit normals, EXT_meshopt_compression.
   The numbers of every file are then packed once more with gzip (squeeze): together that is a third to a half smaller.
   Node names, places, materials and extras stay as they are, so the app code reads a packed file like a plain one (see loadGLB in js/app/files3d.js).
     node pack-glb.mjs [name ...]      from tools/build/<name>.glb or tools/models/<name>.glb into assets/   (no name: all)
     node pack-glb.mjs compare <a.glb> <b.glb>     are these the same shapes? (two plain files)
   Blender cannot open the packed files: look at tools/build/ or tools/models/ instead. */
import fs from "fs";
import path from "path";
import zlib from "zlib";
import {execFileSync} from "child_process";
import {fileURLToPath, pathToFileURL} from "url";
import {packClay} from "./pack-clay.mjs";
import {packPeople, part} from "./pack-people.mjs";
import {CROWD, normalize, outfitOf, byId} from "../js/avatar.js";
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.join(HERE, "..");
/* out: file in assets/; drop: shapes that no code uses; webp: WebP quality of the pictures (0 = lossless) and their largest side;
   shade: its vertex colours are only soft shade (grey, tools/blender/common.py): kept in the red channel alone, loadGLB in js/app/files3d.js makes them grey again;
   normals: exactness of the normals (10); bits: exactness of the positions (16 where thin layers lie on each other: town) */
/* clay: shapes of the new town (tools/blender/town/): packed by pack-clay.mjs, all named files together in one */
const TOWN = path.join(HERE, "blender", "town", "out"), HOUSES = ["cafe", "bloom", "school", "green", "light", "station", "wa", "roof", "night", "obs"];
export const FILES = {
	houses: {out: "houses.glb", clay: HOUSES},
	/* all parts of the people, and a simple shape of each for far away (tools/blender/people/) */
	chibi: {out: "chibi.glb", people: 1},
	wardrobe: {out: "wardrobe.glb", people: 2},
	/* square, water, trees, rails, train and the country outside: tools/blender/town/houses/plaza.py */
	plaza: {out: "plaza.glb", clay: ["plaza"]},
	/* My Home: the house of the student, everything the shop sells for the garden, and the small houses and trees that stand far away: tools/blender/town/houses/home.py */
	home: {out: "home.glb", clay: ["home"]},
	library: {out: "bld/library.glb", bits: 14},
	kaykit: {out: "kaykit.glb", bits: 13, shade: 1, webp: [0, 1024], drop: ["box_A", "lamp_table", "pictureframe_large_A", "pillow_A", "pot_A", "rug_rectangle_stripes_A", "shelf_papertowel_decorated", "table_medium", "trash_A"]},
	props: {out: "props.glb", bits: 14},
	kit: {out: "kit.glb"},
	town: {out: "town.glb"}
};
/* what is inside a .glb: triangles, corners, materials, node names and the size of every named shape in its own space (works for plain and packed files) */
export function glbInfo(file) {
	const z = fs.readFileSync(file), b = z[0] === 0x1f ? zlib.gunzipSync(z) : z, j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()), r = {bytes: z.length, tris: 0, verts: 0, mats: (j.materials || []).length, shapes: {}, blank: []};
	/* triangles without any area (two corners in one place) draw nothing and are left out when packing */
	const bin = 20 + b.readUInt32LE(12) + 8, view = (i, T) => { const a = j.accessors[i], v = j.bufferViews[a.bufferView], o = bin + (v.byteOffset || 0) + (a.byteOffset || 0); return new T(b.buffer.slice(b.byteOffset + o, b.byteOffset + o + v.byteLength)); };
	const flat = p => { if (packed) return 0; const x = view(p.indices, j.accessors[p.indices].componentType === 5125 ? Uint32Array : Uint16Array), v = view(p.attributes.POSITION, Float32Array), N = j.accessors[p.indices].count, same = (a, c) => v[a * 3] === v[c * 3] && v[a * 3 + 1] === v[c * 3 + 1] && v[a * 3 + 2] === v[c * 3 + 2];
		let k = 0; for (let i = 0; i < N; i += 3) if (same(x[i], x[i + 1]) || same(x[i + 1], x[i + 2]) || same(x[i], x[i + 2])) k++; return k; };
	const packed = (j.extensionsUsed || []).includes("EXT_meshopt_compression");
	for (const n of j.nodes || []) {
		if (n.mesh == null) continue;
		const s = {tris: 0, flat: 0, verts: 0, min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9]};
		for (const p of j.meshes[n.mesh].primitives) {
			const a = j.accessors[p.attributes.POSITION];
			/* "matt" is white by itself: its colours stand at the corners. Without them a house is white (that happened to the library) */
			if (j.materials?.[p.material]?.name === "matt" && p.attributes.COLOR_0 == null) r.blank.push(n.name);
			s.tris += j.accessors[p.indices].count / 3; s.flat += flat(p); s.verts += a.count;
			for (let i = 0; i < 3; i++) { s.min[i] = Math.min(s.min[i], a.min[i]); s.max[i] = Math.max(s.max[i], a.max[i]); }
		}
		if (n.scale) for (const k of ["min", "max"]) s[k] = s[k].map((v, i) => v * n.scale[i]);
		r.shapes[n.name] = s; r.tris += s.tris; r.verts += s.verts;
	}
	return r;
}
export const plainFile = n => [path.join(HERE, "build", n + ".glb"), path.join(HERE, "models", n + ".glb")].find(f => fs.existsSync(f));
/* what is different between two files, shape by shape: names, outer size, triangles. An empty list means the same shapes */
export function differences(a, b, drop = [], room = 0) {
	const out = [];
	for (const [n, s] of Object.entries(a.shapes)) {
		if (drop.includes(n)) continue;
		const t = b.shapes[n], big = Math.max(...s.max.map((v, i) => v - s.min[i]));
		if (!t) out.push(n + " is missing");
		else if (s.min.concat(s.max).some((v, i) => Math.abs(v - t.min.concat(t.max)[i]) > Math.max(0.001, big / 2000))) out.push(n + " changed its size");
		else if (t.tris < (s.tris - s.flat) * (1 - room) || t.tris > s.tris) out.push(`${n}: ${t.tris} triangles instead of ${s.tris - s.flat}`);
	}
	for (const n in b.shapes) if (!a.shapes[n]) out.push(n + " is new");
	for (const n of b.blank) out.push(n + " has lost its colours");
	return out;
}
/* packs the numbers of a packed file a second time: its second part becomes gzip and is called so (openGLB in js/app/files3d.js opens it). The first part, names and sizes, stays readable */
export function squeeze(file) {
	const b = fs.readFileSync(file), n = 20 + b.readUInt32LE(12);
	if (b.readUInt32LE(n + 4) !== 0x004e4942) return;
	const z = zlib.gzipSync(b.subarray(n + 8, n + 8 + b.readUInt32LE(n)), {level: 9}), o = Buffer.concat([b.subarray(0, n), Buffer.alloc(8), z]);
	o.writeUInt32LE(o.length, 8); o.writeUInt32LE(z.length, n); o.write("GZIP", n + 4, "latin1");
	fs.writeFileSync(file, o);
}
async function packTown(name) {
	const c = FILES[name], src = c.clay.map(n => path.join(TOWN, n + ".glb")).filter(f => fs.existsSync(f)), out = path.join(ROOT, "assets", c.out);
	if (!src.length) throw Error("no plain file for " + name + ": run tools/build-assets.sh " + name);
	await packClay(src, out); squeeze(out);
	const b = glbInfo(out), all = src.map(glbInfo), a = {shapes: Object.assign({}, ...all.map(x => x.shapes))}, bad = differences(a, b, [], 0.03);
	if (bad.length) throw Error(name + ": " + bad.join("; "));
	return {name, out: "assets/" + c.out, plain: all.reduce((s, x) => s + x.bytes, 0), packed: b.bytes, tris: b.tris, shapes: Object.keys(b.shapes).length, mats: b.mats};
}
/* the people: what the looks of other people need (CROWD in js/avatar.js) is one file, everything else a second one that is only fetched when somebody wears it or opens the closet */
export function partsOfPeople() {
	const dir = path.join(HERE, "blender", "people", "out"), all = fs.readdirSync(dir).filter(f => /^[a-z]\w*\.glb$/.test(f)).map(f => f.slice(0, -4)), have = new Set(all), extras = n => part(path.join(dir, n + ".glb")).extras,
		first = new Set(["head", "hand", "hand_open", "hand_grip", "desk_book", "seat_footrest", "hold_pencil"]);
	for (const x of [{}, ...CROWD.map(x => ({v: 2, ...x}))]) {
		const a = normalize(x), o = outfitOf(a), top = "top_" + o.top, low = have.has("hips_" + o.bottom) ? "hips_" + o.bottom : "skirt_" + o.bottom;
		if (byId(a.hair.id)) first.add(byId(a.hair.id).part);
		for (const n of [top, "arm_" + (o.arm || extras(top).ff_arm || o.top), low, "leg_" + (o.legs || (low.startsWith("skirt") ? "sock" : o.bottom)), "shoe_" + o.shoe, extras(low).ff_with, ...o.extras.map(e => e.part)]) if (n) { if (!have.has(n)) throw Error("people: no part " + n); first.add(n); }
	}
	/* ともる as a figure is not in the app yet */
	return [all.filter(n => first.has(n)), all.filter(n => !first.has(n) && !n.startsWith("tomoru"))].map(l => l.map(n => path.join(dir, n + ".glb")));
}
async function packWorn(name) {
	const c = FILES[name], src = partsOfPeople()[c.people - 1], out = path.join(ROOT, "assets", c.out), sum = await packPeople(src, out), b = glbInfo(out);
	return {name, out: "assets/" + c.out, plain: src.reduce((s, f) => s + fs.statSync(f).size, 0), packed: b.bytes, tris: b.tris, shapes: Object.keys(sum).length, mats: b.mats};
}
async function pack(name) {
	if (FILES[name].people) return packWorn(name);
	const [{NodeIO}, {ALL_EXTENSIONS}, {prune, textureCompress}, {default: sharp}] = await Promise.all(["@gltf-transform/core", "@gltf-transform/extensions", "@gltf-transform/functions", "sharp"].map(m => import(m)));
	if (FILES[name].clay) return packTown(name);
	const c = FILES[name], src = plainFile(name), out = path.join(ROOT, "assets", c.out);
	if (!src) throw Error("no plain file for " + name + ": run tools/build-assets.sh " + name);
	const tmp = path.join(HERE, "build", "." + name + ".glb");
	fs.mkdirSync(path.dirname(tmp), {recursive: true}); fs.mkdirSync(path.dirname(out), {recursive: true});
	if (c.drop || c.webp || c.shade) {
		const io = new NodeIO().registerExtensions(ALL_EXTENSIONS), d = await io.read(src);
		for (const n of d.getRoot().listNodes()) if (c.drop?.includes(n.getName())) n.dispose();
		await d.transform(prune({keepAttributes: true, keepExtras: true}));
		if (c.webp) await d.transform(textureCompress({encoder: sharp, targetFormat: "webp", resize: [c.webp[1], c.webp[1]], ...(c.webp[0] ? {quality: c.webp[0]} : {lossless: true})}));
		if (c.shade) for (const m of d.getRoot().listMeshes()) for (const p of m.listPrimitives()) {
			const a = p.getAttribute("COLOR_0"); if (!a) continue;
			const n = a.getCount(), k = a.getElementSize(), f = new Uint8Array(n * 4).fill(255), v = [];
			for (let i = 0; i < n; i++) { f[i * 4] = Math.round(a.getElement(i, v)[0] * 255); if (k > 2 && Math.abs(v[0] - v[2]) > 0.01) throw Error(name + ": coloured corners in a file with soft shade");
				if (v[0] < 0.55) throw Error(name + ": a corner darker than 55 % of its colour"); }
			p.setAttribute("COLOR_0", d.createAccessor().setType("VEC4").setArray(f).setNormalized(true).setBuffer(a.getBuffer()));
		}
		await io.write(tmp, d);
	} else fs.copyFileSync(src, tmp);
	/* -vpf, -vtf: positions and picture coordinates stay floats after loading, so every node keeps its place and materials need no extra transform */
	execFileSync(process.execPath, [path.join(HERE, "node_modules", "gltfpack", "cli.js"), "-i", tmp, "-o", out, "-cz", "-ce", "ext", "-kn", "-km", "-ke", "-vpf", "-vp", String(c.bits || 16), "-vtf", "-vt", "14", "-vn", String(c.normals || 10), "-vc", "8"], {stdio: ["ignore", "ignore", "inherit"]});
	fs.unlinkSync(tmp); squeeze(out);
	/* nothing may be lost: same names, same outer size to a millimetre (or 1/2000 of the shape), triangles only fewer when packing left them without area */
	const a = glbInfo(src), b = glbInfo(out), bad = differences(a, b, c.drop, 0.02);
	if (bad.length) throw Error(name + ": " + bad.join("; "));
	return {name, out: "assets/" + c.out, plain: a.bytes, packed: b.bytes, tris: b.tris, shapes: Object.keys(b.shapes).length, mats: b.mats};
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	if (process.argv[2] === "compare") {
		const [A, B] = process.argv.slice(3).map(glbInfo), d = differences(A, B);
		console.log(d.length ? d.join("\n") : `same shapes: ${Object.keys(A.shapes).length}, ${A.tris} triangles; corners ${A.verts} and ${B.verts}, materials ${A.mats} and ${B.mats}`);
		process.exit(d.length ? 1 : 0);
	}
	const k = n => String(Math.round(n / 1000)).padStart(6) + " kB", names = process.argv.slice(2);
	let sum = 0;
	for (const n of names.length ? names : Object.keys(FILES)) {
		if (!FILES[n]) throw Error("unknown file: " + n);
		const r = await pack(n); sum += r.packed;
		console.log(r.out.padEnd(24), "plain", k(r.plain), " packed", k(r.packed), " triangles", String(r.tris).padStart(7), " shapes", String(r.shapes).padStart(3), " materials", String(r.mats).padStart(3));
	}
	console.log("total packed".padEnd(47), k(sum));
}
