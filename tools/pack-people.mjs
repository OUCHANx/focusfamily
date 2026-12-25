/* Packs the parts of the people (tools/blender/people/out/*.glb, one file for each part) into one small file for the app (assets/chibi.glb, assets/wardrobe.glb).
   Like pack-clay.mjs for the town: the four numbers at every corner are no colours but whole numbers that the materials in js/people/look.js read; gltfpack would average or drop them.
     places     whole numbers of STEP metres; the node carries the scale (readParts in js/people/look.js makes metres of them)
     normals    8 bits, eight-sided
     clay       shade in steps of 4; colour number, pattern number and number of the strand exactly; the free number only where something reads it
     far        beside every part that can be worn a second, much simpler shape far_<name> for people far away: it uses corners of the part, so only its list of triangles travels.
                Hair is different: it comes with a closed smooth shape of its own
   Everything together, names too, is gzip in the end (openGLB in js/app/files3d.js opens it). */
import fs from "fs";
import path from "path";
import zlib from "zlib";
import {MeshoptDecoder as D, MeshoptEncoder as E, MeshoptSimplifier as S} from "meshoptimizer";

const STEP = 1 / 4096,
	pad = n => (4 - (n % 4)) % 4,
	/* triangles of a part far away. A whole person: about 1,500 */
	FAR = [[/^head$/, 300], [/^hair/, 460], [/^hat_/, 200], [/^top_/, 220], [/^(skirt_|hips_)/, 110], [/^(arm_|leg_)/, 60], [/^shoe_/, 60], [/^hand$/, 36], [/^(back_|neck_|pin_|glasses)/, 110], [/^hold_(?!pencil)/, 60]];

/* a plain part (save() in common/base.py) */
export function part(file, no = 0) {
	const b = fs.readFileSync(file),
		n = b.readUInt32LE(12),
		j = JSON.parse(b.subarray(20, 20 + n)),
		node = j.nodes[no],
		p = node && j.meshes[node.mesh].primitives[0],
		read = i => {
			const a = j.accessors[i],
				v = j.bufferViews[a.bufferView],
				o = b.byteOffset + 28 + n + (v.byteOffset || 0) + (a.byteOffset || 0),
				T = {5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array}[a.componentType],
				k = a.count * {SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4}[a.type];
			return new T(b.buffer.slice(o, o + k * T.BYTES_PER_ELEMENT));
		},
		C = p && read(p.attributes.COLOR_0);
	if (!p) return null;
	return {name: node.name, extras: node.extras || {}, P: read(p.attributes.POSITION), N: read(p.attributes.NORMAL), C: C instanceof Uint8Array ? C : Uint8Array.from(C, v => Math.round(Math.max(0, Math.min(1, v)) * 255)), I: Uint32Array.from(read(p.indices))};
}
/* the same corner once; triangles that lost their area to the rounding are left out */
function small({name, P, N, C, I}) {
	const n = P.length / 3,
		hair = /^hair/.test(name),
		skin = /^h(ead|and)/.test(name),
		reads = k => k > 2 && k < 7, /* patterns that read the free number: checks on pleats, two lines in a band, shiny (1 = a raincoat), the line round a sole */
		first = new Map(),
		to = new Uint32Array(n),
		pos = [],
		nor = [],
		clay = [];
	for (let i = 0; i < n; i++) {
		const c = [...C.subarray(i * 4, i * 4 + 4)],
			q = [0, 1, 2].map(k => Math.round(P[i * 3 + k] / STEP)),
			m = [0, 1, 2].map(k => N[i * 3 + k]);
		c[0] = Math.min(255, Math.round(c[0] / 4) * 4);
		if (hair) {
			c[1] = Math.min(255, Math.round(c[1] / 3) * 3);
			c[2] = Math.min(255, Math.round(c[2] / 3) * 3);
		} else if (!skin && !reads(Math.round((c[3] / 255) * 15))) c[2] = 0;
		const key = [...q, ...m.map(v => Math.round(v * 100)), ...c].join();
		if (!first.has(key)) {
			first.set(key, first.size);
			pos.push(...q);
			nor.push(...m);
			clay.push(...c);
		}
		to[i] = first.get(key);
	}
	const ix = [],
		at = i => pos.slice(i * 3, i * 3 + 3).join();
	for (let i = 0; i < I.length; i += 3) {
		const t = [to[I[i]], to[I[i + 1]], to[I[i + 2]]],
			[a, b, c] = t.map(at);
		if (a !== b && b !== c && a !== c) ix.push(...t);
	}
	if (ix.length < I.length * 0.94) throw Error(`${name}: ${I.length / 3 - ix.length / 3} of ${I.length / 3} triangles have no area`);
	return {pos, nor, clay, ix: new Uint32Array(ix)};
}
/* triangles that change the shape by less than a millimetre: less to send and to draw, nothing to see. Corners keep their numbers */
const THIN = [[/^hair/, 0.0019, 0.765], [/^head$/, 0.0003, 0.9], [/^(hand|leg|arm|shoe)/, 0.001, 0.78], [/./, 0.001, 0.86]];
function thin(name, m) {
	const [, far, most] = THIN.find(([r]) => r.test(name)),
		hair = /^hair/.test(name),
		n = m.pos.length / 3,
		P = Float32Array.from(m.pos, v => v * STEP),
		at = new Float32Array(n * 7);
	for (let i = 0; i < n; i++) at.set([m.nor[i * 3], m.nor[i * 3 + 1], m.nor[i * 3 + 2], m.clay[i * 4] / 255, m.clay[i * 4 + 1] / 255, m.clay[i * 4 + 2] / 255, m.clay[i * 4 + 3] / 255], i * 7);
	const [ix] = S.simplifyWithAttributes(m.ix, P, 3, at, 7, hair ? [0.05, 0.05, 0.05, 0.03, 0.1, 0.1, 4] : [0.05, 0.05, 0.05, 0.05, 4, 0.2, 4], null, Math.floor((m.ix.length * most) / 3) * 3, far, ["ErrorAbsolute"]);
	return {...m, ix};
}
/* the shape for far away: fewer triangles on the same corners, so shade, colour numbers and strands stay right */
function coarse(name, {pos, nor, clay, ix}, most) {
	const hair = /^hair/.test(name),
		V = pos.length / 3,
		P = Float32Array.from(pos, v => v * STEP),
		at = new Float32Array(V * 6),
		goal = Math.min(ix.length, most * 3),
		loose = hair || !clay.some((v, i) => i % 4 === 1 && Math.abs(v - clay[1]) > 2) ? ["Prune", "Permissive"] : ["Prune"],
		run = (w, e, how) => S.simplifyWithAttributes(ix, P, 3, at, 6, w, null, goal, e, how)[0];
	for (let i = 0; i < V; i++) at.set([nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2], clay[i * 4] / 255, clay[i * 4 + (hair ? 2 : 1)] / 255, hair ? +(clay[i * 4 + 3] >= 128) : 0], i * 6);
	let r = run([0.35, 0.35, 0.35, 0.12, hair ? 0.05 : 3, 1], 0.5, hair ? ["Prune", "Permissive"] : ["Prune"]);
	if (r.length > most * 3.6) r = run([0.1, 0.1, 0.1, 0, hair ? 0 : 1, 1], 1, loose);
	if (r.length < most) r = run([0.1, 0.1, 0.1, 0, 0.3, 0], 1, ["Permissive"]);
	return r;
}
/* files -> out. Returns {name: triangles} */
export async function packPeople(files, out) {
	await Promise.all([E.ready, D.ready, S.ready]);
	const j = {asset: {version: "2.0", generator: "focusfamily pack-people"}, extensionsUsed: ["KHR_mesh_quantization", "EXT_meshopt_compression"], extensionsRequired: ["KHR_mesh_quantization", "EXT_meshopt_compression"], scene: 0, scenes: [{nodes: []}], nodes: [], meshes: [], materials: [{name: "people"}], accessors: [], bufferViews: [], buffers: [{byteLength: 0}, {byteLength: 0, extensions: {EXT_meshopt_compression: {fallback: true}}}]},
		bin = [],
		sum = {};
	let at = 0,
		plainAt = 0;
	const view = (a, stride, mode, filter) => {
			const bytes = a instanceof Uint8Array ? a : new Uint8Array(a.buffer, a.byteOffset, a.byteLength),
				data = E.encodeGltfBuffer(bytes, bytes.length / stride, stride, mode);
			j.bufferViews.push({buffer: 1, byteOffset: plainAt, byteLength: bytes.length, ...(mode === "ATTRIBUTES" ? {byteStride: stride} : {}), extensions: {EXT_meshopt_compression: {buffer: 0, byteOffset: at, byteLength: data.length, byteStride: stride, count: bytes.length / stride, mode, ...(filter ? {filter} : {})}}});
			plainAt += bytes.length + pad(bytes.length);
			bin.push(Buffer.from(data), Buffer.alloc(pad(data.length)));
			at += data.length + pad(data.length);
			return j.bufferViews.length - 1;
		},
		acc = (bufferView, componentType, type, count, o) => j.accessors.push({bufferView, componentType, type, count, ...o}) - 1,
		node = (name, primitive, extras) => {
			j.meshes.push({name, primitives: [primitive]});
			j.scenes[0].nodes.push(j.nodes.push({name, mesh: j.meshes.length - 1, scale: [STEP, STEP, STEP], ...(extras ? {extras} : {})}) - 1);
		};
	/* one set of corners -> the three lists that every shape on it reads, and the new place of every corner */
	const corners = (m, order, count, name) => {
		const pos = new Int16Array(count * 4),
			nor = new Float32Array(count * 4),
			clay = new Uint8Array(count * 4),
			min = [32767, 32767, 32767],
			max = [-32767, -32767, -32767];
		order.forEach((o, i) => {
			if (o === 0xffffffff) return;
			for (let c = 0; c < 3; c++) {
				const v = m.pos[i * 3 + c];
				if (Math.abs(v) > 32767) throw Error(name + ": too large");
				pos[o * 4 + c] = v;
				min[c] = Math.min(min[c], v);
				max[c] = Math.max(max[c], v);
				nor[o * 4 + c] = m.nor[i * 3 + c];
			}
			clay.set(m.clay.slice(i * 4, i * 4 + 4), o * 4);
		});
		return {POSITION: acc(view(pos, 8, "ATTRIBUTES"), 5122, "VEC3", count, {min, max}), NORMAL: acc(view(E.encodeFilterOct(nor, count, 4, 8), 4, "ATTRIBUTES", "OCTAHEDRAL"), 5120, "VEC3", count, {normalized: true}), COLOR_0: acc(view(clay, 4, "ATTRIBUTES"), 5121, "VEC4", count, {normalized: true})};
	};
	for (const f of files) {
		const s = part(f),
			m = thin(s.name, small(s)),
			own = part(f, 1) /* hair brings a closed shape of its own (shell() in common/base.py) */,
			most = !own && !s.extras.ff_clear && FAR.find(([r]) => r.test(s.name))?.[1],
			far = most ? coarse(s.name, m, most) : null,
			ix = m.ix,
			[order, count] = E.reorderMesh(ix, true, true);
		const attributes = corners(m, order, count, s.name);
		node(s.name, {attributes, indices: acc(view(new Uint16Array(ix), 2, "TRIANGLES"), 5123, "SCALAR", ix.length), material: 0}, s.extras);
		sum[s.name] = ix.length / 3;
		if (far) {
			const g = Uint16Array.from(far, v => order[v]);
			node("far_" + s.name, {attributes, indices: acc(view(g, 2, "INDICES"), 5123, "SCALAR", g.length), material: 0}, {ff_space: s.extras.ff_space});
			sum["far_" + s.name] = g.length / 3;
		}
		if (own) {
			const q = small(own),
				[to, n] = E.reorderMesh(q.ix, true, true);
			node("far_" + s.name, {attributes: corners(q, to, n, own.name), indices: acc(view(new Uint16Array(q.ix), 2, "TRIANGLES"), 5123, "SCALAR", q.ix.length), material: 0}, {ff_space: s.extras.ff_space});
			sum["far_" + s.name] = q.ix.length / 3;
		}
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
	fs.writeFileSync(out, zlib.gzipSync(Buffer.concat([head, t, mid, ...bin]), {level: 9}));
	return sum;
}
/* bytes of every part when it is packed alone: node tools/pack-people.mjs [name ...] */
if (process.argv[1] && path.basename(process.argv[1]) === "pack-people.mjs") {
	const dir = new URL("blender/people/out/", import.meta.url).pathname,
		tmp = path.join(dir, ".one.glb");
	for (const f of fs.readdirSync(dir).filter(f => /^[a-z]\w*\.glb$/.test(f) && (process.argv.length < 3 || process.argv.includes(f.slice(0, -4))))) {
		const r = await packPeople([path.join(dir, f)], tmp);
		console.log(f.slice(0, -4).padEnd(20), String(fs.statSync(tmp).size).padStart(7), Object.values(r).join(" -> "));
	}
	fs.rmSync(tmp, {force: true});
}
