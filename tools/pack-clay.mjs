/* Packs the shapes of the new town (tools/blender/town/): one material draws all of them from four whole numbers at every corner: how open it lies, the number of its
   colour, one free number, the number of its pattern (js/world.js). gltfpack would average or drop such numbers, so these files are written here, in their smallest form:
     places     whole numbers of 2 mm (coarser only where a shape is wider than 64 m); the node carries the scale
     normals    8 bits, eight-sided
     colours    8 bits each; the shade in steps of 4, the free number only where the pattern reads it
     pattern    place in the pattern as 16 bits, one is METRES metres, only where the pattern reads it
     triangles  in the order that packs best; corners that are the same in every way are stored once
   The numbers of colour and pattern are compared with the plain file afterwards: packing stops when one of them changed. */
import fs from "fs";
import {MeshoptDecoder as D, MeshoptEncoder as E} from "meshoptimizer";
import {METRES, PATTERNS} from "../js/world.js";

const num = names => new Set(names.map(n => PATTERNS.indexOf(n)));
/* what the pattern does not read is set to zero: more corners become the same */
const NO_PLACE = num(["plain", "shine", "leaf", "lamp", "glow", "fluff"]),
	FREE = num(["glass", "books", "leaf", "fluff"]),
	pad = n => (4 - (n % 4)) % 4;

/* the shapes of a plain file of town.py: [{name, extras, P, N, U, C, I}] */
function shapes(file) {
	const b = fs.readFileSync(file),
		n = b.readUInt32LE(12),
		j = JSON.parse(b.subarray(20, 20 + n)),
		read = (i, T) => {
			const v = j.bufferViews[j.accessors[i].bufferView],
				o = b.byteOffset + 28 + n + v.byteOffset;
			return new T(b.buffer.slice(o, o + v.byteLength));
		};
	return j.nodes.map(s => {
		const p = j.meshes[s.mesh].primitives[0],
			a = p.attributes;
		return {name: s.name, extras: s.extras, P: read(a.POSITION, Float32Array), N: read(a.NORMAL, Float32Array), U: read(a.TEXCOORD_0, Float32Array), C: read(a.COLOR_0, Uint8Array), I: read(p.indices, Uint32Array)};
	});
}
/* how many corners of triangles have which colour and pattern */
const census = (I, C) => {
	const m = {};
	for (const i of I) m[C[i * 4 + 1] + "/" + C[i * 4 + 3]] = (m[C[i * 4 + 1] + "/" + C[i * 4 + 3]] || 0) + 1;
	return JSON.stringify(Object.entries(m).sort());
};
/* a long bow (the rails) runs further in its pattern than the 16 bits reach: triangles far out move back by whole stones */
const BACK = 62.4;
function near(s) {
	if (s.U.every(v => Math.abs(v) < METRES - 1)) return s;
	const made = new Map(),
		from = [],
		by = [],
		I = s.I.map((v, k) => {
			const t = k - (k % 3),
				d = [0, 1].map(c => Math.round((s.U[s.I[t] * 2 + c] + s.U[s.I[t + 1] * 2 + c] + s.U[s.I[t + 2] * 2 + c]) / 3 / BACK) * BACK),
				key = v + "|" + d;
			if (!made.has(key)) {
				made.set(key, from.length);
				from.push(v);
				by.push(d);
			}
			return made.get(key);
		}),
		take = (a, k, move) => {
			const r = new a.constructor(from.length * k);
			from.forEach((v, i) => {
				for (let c = 0; c < k; c++) r[i * k + c] = a[v * k + c] - (move ? by[i][c] : 0);
			});
			return r;
		};
	return {...s, I, P: take(s.P, 3), N: take(s.N, 3), U: take(s.U, 2, true), C: take(s.C, 4)};
}
export async function packClay(files, out) {
	await Promise.all([E.ready, D.ready]);
	const j = {asset: {version: "2.0", generator: "focusfamily pack-clay"}, extensionsUsed: ["KHR_mesh_quantization", "EXT_meshopt_compression"], extensionsRequired: ["KHR_mesh_quantization", "EXT_meshopt_compression"], scene: 0, scenes: [{nodes: []}], nodes: [], meshes: [], materials: [{name: "world"}], accessors: [], bufferViews: [], buffers: [{byteLength: 0}, {byteLength: 0, extensions: {EXT_meshopt_compression: {fallback: true}}}]},
		bin = [];
	let at = 0,
		plainAt = 0;
	const view = (bytes, stride, mode, target, filter) => {
		const data = E.encodeGltfBuffer(bytes, bytes.length / stride, stride, mode);
		j.bufferViews.push({buffer: 1, byteOffset: plainAt, byteLength: bytes.length, ...(mode === "ATTRIBUTES" ? {byteStride: stride} : {}), target, extensions: {EXT_meshopt_compression: {buffer: 0, byteOffset: at, byteLength: data.length, byteStride: stride, count: bytes.length / stride, mode, ...(filter ? {filter} : {})}}});
		plainAt += bytes.length + pad(bytes.length);
		bin.push(Buffer.from(data), Buffer.alloc(pad(data.length)));
		at += data.length + pad(data.length);
		return [j.bufferViews.length - 1, data];
	};
	for (const s of files.flatMap(shapes).map(near)) {
		const {name, P, N, U, C} = s,
			n = P.length / 3,
			far = P.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
		let step = 1 / 512;
		while (far / step > 32767) step *= 2;
		/* one row of whole numbers per corner */
		const W = 12,
			row = new Int16Array(n * W);
		for (let i = 0; i < n; i++) {
			const k = C[i * 4 + 3],
				q = i * W;
			for (let c = 0; c < 3; c++) {
				row[q + c] = Math.round(P[i * 3 + c] / step);
				row[q + 3 + c] = Math.round(N[i * 3 + c] * 127);
			}
			row[q + 6] = Math.min(255, Math.round(C[i * 4] / 4) * 4);
			row[q + 7] = C[i * 4 + 1];
			row[q + 8] = FREE.has(k) ? C[i * 4 + 2] : 0;
			row[q + 9] = k;
			for (let c = 0; c < 2; c++) {
				const v = NO_PLACE.has(k) ? 0 : (U[i * 2 + c] / METRES) * 32767;
				if (Math.abs(v) > 32767) throw Error(`${name}: a place in a pattern further than ${METRES} m`);
				row[q + 10 + c] = Math.round(v / 2) * 2;
			}
		}
		const first = new Map(),
			to = new Uint32Array(n),
			keep = [];
		for (let i = 0; i < n; i++) {
			const key = row.subarray(i * W, i * W + W).join();
			if (!first.has(key)) {
				first.set(key, keep.length);
				keep.push(i);
			}
			to[i] = first.get(key);
		}
		/* triangles that have lost their area to the rounding are left out */
		const place = i => row.subarray(keep[i] * W, keep[i] * W + 3).join(),
			I = [];
		for (let i = 0; i < s.I.length; i += 3) {
			const t = [to[s.I[i]], to[s.I[i + 1]], to[s.I[i + 2]]],
				[a, b, c] = t.map(place);
			if (a !== b && b !== c && a !== c) I.push(...t);
		}
		const lost = 1 - I.length / s.I.length;
		if (lost > 0.03) throw Error(`${name}: ${Math.round(lost * 100)} % of its triangles have no area`);
		const ix = new Uint32Array(I),
			[order, count] = E.reorderMesh(ix, true, true),
			pos = new Int16Array(count * 4),
			nor = new Float32Array(count * 4),
			col = new Uint8Array(count * 4),
			uv = new Int16Array(count * 2),
			min = [32767, 32767, 32767],
			max = [-32767, -32767, -32767];
		keep.forEach((i, k) => {
			const o = order[k];
			/* a corner no triangle needs any more (at the end of the list there is no entry for it at all) */
			if (o === undefined || o === 0xffffffff) return;
			for (let c = 0; c < 3; c++) {
				const v = row[i * W + c];
				pos[o * 4 + c] = v;
				min[c] = Math.min(min[c], v);
				max[c] = Math.max(max[c], v);
				nor[o * 4 + c] = N[i * 3 + c];
			}
			col.set(row.subarray(i * W + 6, i * W + 10), o * 4);
			uv.set(row.subarray(i * W + 10, i * W + 12), o * 2);
		});
		const small = count < 65536,
			bytes = a => new Uint8Array(a.buffer),
			A = 34962,
			acc = (bufferView, componentType, type, count, o) => j.accessors.push({bufferView, componentType, type, count, ...o}) - 1,
			[pv] = view(bytes(pos), 8, "ATTRIBUTES", A),
			[nv] = view(E.encodeFilterOct(nor, count, 4, 8), 4, "ATTRIBUTES", A, "OCTAHEDRAL"),
			[cv, packed] = view(col, 4, "ATTRIBUTES", A),
			[uvv] = view(bytes(uv), 4, "ATTRIBUTES", A),
			[iv] = view(small ? bytes(new Uint16Array(ix)) : bytes(ix), small ? 2 : 4, "TRIANGLES", 34963),
			back = new Uint8Array(count * 4);
		D.decodeGltfBuffer(back, count, 4, packed, "ATTRIBUTES");
		const kept = [];
		for (let i = 0; i < s.I.length; i += 3) {
			const [a, b, c] = [to[s.I[i]], to[s.I[i + 1]], to[s.I[i + 2]]].map(place);
			if (a !== b && b !== c && a !== c) kept.push(s.I[i], s.I[i + 1], s.I[i + 2]);
		}
		if (census(ix, back) !== census(kept, C)) throw Error(name + ": a number of a colour or a pattern changed while packing");
		j.meshes.push({name, primitives: [{attributes: {POSITION: acc(pv, 5122, "VEC3", count, {min, max}), NORMAL: acc(nv, 5120, "VEC3", count, {normalized: true}), COLOR_0: acc(cv, 5121, "VEC4", count, {normalized: true}), TEXCOORD_0: acc(uvv, 5122, "VEC2", count, {normalized: true})}, indices: acc(iv, small ? 5123 : 5125, "SCALAR", ix.length), material: 0}]});
		j.scenes[0].nodes.push(j.nodes.push({name, mesh: j.meshes.length - 1, scale: [step, step, step], ...(s.extras ? {extras: s.extras} : {})}) - 1);
	}
	j.buffers[0].byteLength = at;
	j.buffers[1].byteLength = plainAt;
	let t = Buffer.from(JSON.stringify(j));
	t = Buffer.concat([t, Buffer.alloc(pad(t.length), 32)]);
	const head = Buffer.alloc(20),
		mid = Buffer.alloc(8);
	[0x46546c67, 2, 28 + t.length + at, t.length, 0x4e4f534a].forEach((v, i) => head.writeUInt32LE(v, i * 4));
	mid.writeUInt32LE(at, 0);
	mid.writeUInt32LE(0x004e4942, 4);
	fs.writeFileSync(out, Buffer.concat([head, t, mid, ...bin]));
}
