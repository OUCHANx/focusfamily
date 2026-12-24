/* The people far away: writes a second, much simpler shape far_<name> beside every part that can be worn (assets/chibi.glb, class Crowd in js/chibi.js).
     node tools/blender/people/far.mjs plain.glb out.glb [list]
   The corners of the parts stay, only fewer of them are used: so shade, colour numbers and strands stay right (meshoptimizer, MIT). */
import fs from "fs";
import {MeshoptSimplifier as S} from "meshoptimizer";
/* triangles of a part far away. A whole person: about 1,500 */
const MOST = [[/^head$/, 300], [/^hair/, 460], [/^hat_/, 200], [/^(top_|full_)/, 220], [/^(skirt_|hips_)/, 110], [/^(arm_|leg_)/, 60], [/^shoe_/, 60], [/^hand$/, 36], [/^(back_|neck_|pin_|wear_|ear_|eye_|glass)/, 110], [/^hold_(?!pencil)/, 60]];
const [src, out, list] = process.argv.slice(2), b = fs.readFileSync(src), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n)), bin = b.subarray(28 + n);
const T = {5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array}, N = {SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4};
const read = i => { const a = j.accessors[i], v = j.bufferViews[a.bufferView], o = bin.byteOffset + (v.byteOffset || 0) + (a.byteOffset || 0), k = a.count * N[a.type]; return new T[a.componentType](b.buffer.slice(o, o + k * T[a.componentType].BYTES_PER_ELEMENT)); };
const parts = [bin.subarray(0, j.buffers[0].byteLength)]; let size = parts[0].length;
const add = (arr, type, o = {}) => { while (size % 4) { parts.push(Buffer.alloc(1)); size++; } const u = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength); j.bufferViews.push({buffer: 0, byteOffset: size, byteLength: u.length}); parts.push(u); size += u.length;
	j.accessors.push({bufferView: j.bufferViews.length - 1, componentType: arr instanceof Float32Array ? 5126 : arr instanceof Uint8Array ? 5121 : 5125, count: arr.length / N[type], type, ...o}); return j.accessors.length - 1; };
await S.ready;
let sum = 0;
for (const node of j.nodes.filter(x => x.mesh != null && !x.name.startsWith("far_"))) {
	const most = MOST.find(([r]) => r.test(node.name))?.[1]; if (!most || node.extras?.ff_clear) continue;
	const p = j.meshes[node.mesh].primitives[0], pos = read(p.attributes.POSITION), nor = read(p.attributes.NORMAL), raw = read(p.attributes.COLOR_0), col = j.accessors[p.attributes.COLOR_0].normalized || raw instanceof Uint8Array ? Float32Array.from(raw, v => v / 255) : raw, ix = Uint32Array.from(read(p.indices)), V = pos.length / 3, at = new Float32Array(V * 6);
	const hair = /^hair/.test(node.name), head = node.name === "head";
	for (let i = 0; i < V; i++) at.set([nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2], col[i * 4], hair ? col[i * 4 + 2] : col[i * 4 + 1], hair ? +(col[i * 4 + 3] >= 0.5) : 0], i * 6);
	let [to] = S.simplifyWithAttributes(ix, pos, 3, at, 6, [0.35, 0.35, 0.35, 0.12, hair ? 0.05 : 3, 1], null, Math.min(ix.length, most * 3), 0.5, hair ? ["Prune", "Permissive"] : ["Prune"]);
	if (to.length > most * 3.6) [to] = S.simplifyWithAttributes(ix, pos, 3, at, 6, [0.1, 0.1, 0.1, 0, hair ? 0 : 1, 1], null, most * 3, 1, hair || !col.some((v, i) => i % 4 === 1 && Math.abs(v - col[1]) > 0.01) ? ["Prune", "Permissive"] : ["Prune"]);
	if (to.length < most) [to] = S.simplifyWithAttributes(ix, pos, 3, at, 6, [0.1, 0.1, 0.1, 0, 0.3, 0], null, most * 3, 1, ["Permissive"]);
	/* only the corners that are still used */
	const map = new Map(), idx = new Uint32Array(to.length); to.forEach((v, i) => { if (!map.has(v)) map.set(v, map.size); idx[i] = map.get(v); });
	const keep = [...map.keys()], P = new Float32Array(keep.length * 3), Q = new Float32Array(keep.length * 3), C = new Uint8Array(keep.length * 4), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
	keep.forEach((v, i) => { for (let k = 0; k < 3; k++) { P[i * 3 + k] = pos[v * 3 + k]; Q[i * 3 + k] = nor[v * 3 + k]; lo[k] = Math.min(lo[k], P[i * 3 + k]); hi[k] = Math.max(hi[k], P[i * 3 + k]); } for (let k = 0; k < 4; k++) C[i * 4 + k] = Math.round(col[v * 4 + k] * 255); });
	j.meshes.push({name: "far_" + node.name, primitives: [{...p, attributes: {POSITION: add(P, "VEC3", {min: lo, max: hi}), NORMAL: add(Q, "VEC3"), COLOR_0: add(C, "VEC4", {normalized: true})}, indices: add(idx, "SCALAR")}]});
	const {ff_fringe, ...extras} = node.extras || {};
	j.nodes.push({name: "far_" + node.name, mesh: j.meshes.length - 1, extras: {ff_space: extras.ff_space}}); j.scenes[0].nodes.push(j.nodes.length - 1);
	sum += idx.length / 3; if (list) console.log(node.name.padEnd(18), ix.length / 3, "->", idx.length / 3, "corners", keep.length);
}
while (size % 4) { parts.push(Buffer.alloc(1)); size++; }
j.buffers[0].byteLength = size;
let t = Buffer.from(JSON.stringify(j)); t = Buffer.concat([t, Buffer.alloc((4 - (t.length % 4)) % 4, 32)]);
const h = Buffer.alloc(20); h.writeUInt32LE(0x46546c67, 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + t.length + size, 8); h.writeUInt32LE(t.length, 12); h.writeUInt32LE(0x4e4f534a, 16);
const c = Buffer.alloc(8); c.writeUInt32LE(size, 0); c.writeUInt32LE(0x004e4942, 4);
fs.writeFileSync(out, Buffer.concat([h, t, c, ...parts]));
console.log(`far shapes: ${sum} triangles`);
