/* Packs the parts of the people (4 heads tall, anime look).  node tools/pack-folk.mjs [folder with the parts] [folder for the files, else assets/]
     folk.glb           what every scene needs: head, legs, the simple far shape and the words of everything that can be worn, the shades of the hairs on the forehead, small things without a picture
     folk/<name>.glb    the near shape and the picture of one thing: comes when somebody near wears it (nearWant in js/app/files3d.js)
   A part, as its maker leaves it in the folder (all words: docs/character/people.md):
     <name>.glb            near: places in metres, normals, place in its own picture, 4 bones with weights
     far_<name>.glb        far away: the same bones, no picture, the amounts of the three colours and the shade at every corner
     <name>.mask.png       red, green, blue = how much of the first, second, third colour; black = the rest colour
     <name>.shade.png      how light the painted cloth is there, 204 = as its colour
     <hair>.fringe.png     where that hair throws its shade on the forehead (the window of the face picture, FACE in js/people/face.js; white = shade)
     index/<name>.json     {name, col: [words of the three colours], rest, hem, …}: goes along as `extras`
   In the packed file:
     places     whole numbers of STEP metres; the node carries the scale (readParts in js/people/look.js makes metres of them)
     normals    eight-sided, 10 bits · places in the picture 16 bits · bones and weights 8 bits, no more than 4 a corner, together exactly 255
     pictures   four grey pictures in one .webp, for a sampler with one channel: top left the shade, top right, bottom left and bottom right the amounts of the first,
                second and third colour; round each of them an edge of 1/64 (EDGE), so that the smaller copies of the picture do not run into each other (ffPic in js/people/look.js)
   Everything together is gzip in the end (openGLB in js/app/files3d.js opens it). */
import fs from "fs";
import path from "path";
import zlib from "zlib";
import {fileURLToPath} from "url";
import sharp from "sharp";
import {MeshoptDecoder as D, MeshoptEncoder as E, MeshoptSimplifier as S} from "meshoptimizer";
import {joints, solve} from "../js/people/bones.js";
import {doing} from "../js/people/desk.js";
import {poseOf} from "../js/people/poses.js";

const STEP = 1 / 8192,
	pad = n => (4 - (n % 4)) % 4,
	T = {5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array},
	K = {SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4},
	/* triangles of a part far away, for parts that bring no simple shape of their own */
	FAR = [[/^head$/, 150], [/^hair/, 350], [/^top_/, 400], [/^(skirt|pants)/, 200], [/^(legs|hands)/, 100], [/^shoe/, 120], [/./, 60]];

/* amounts and shade of a part (four numbers a point) -> four grey pictures side by side, each with an edge that repeats its last points */
const EDGE = 1 / 64;
async function four(rgba, size) {
	const e = size * EDGE,
		n = size + 2 * e,
		out = Buffer.alloc(4 * n * n),
		to = x => Math.max(0, Math.min(size - 1, x - e));
	[3, 0, 1, 2].forEach((c, q) => {
		const dx = (q % 2) * n,
			dy = (q >> 1) * n;
		for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) out[(y + dy) * 2 * n + x + dx] = rgba[(to(y) * size + to(x)) * 4 + c];
	});
	return sharp(out, {raw: {width: 2 * n, height: 2 * n, channels: 1}}).webp({quality: 84, effort: 6}).toBuffer();
}
/* one mesh of a plain .glb -> {P, N, U, J, W, C, I, pic} */
export function read(file) {
	const b = fs.readFileSync(file),
		n = b.readUInt32LE(12),
		j = JSON.parse(b.subarray(20, 20 + n)),
		o = 28 + n,
		get = i => {
			if (i == null) return null;
			const a = j.accessors[i],
				v = j.bufferViews[a.bufferView],
				A = T[a.componentType],
				k = K[a.type],
				at = b.byteOffset + o + (v.byteOffset || 0) + (a.byteOffset || 0),
				step = v.byteStride || k * A.BYTES_PER_ELEMENT,
				out = new A(a.count * k);
			for (let c = 0; c < a.count; c++) out.set(new A(b.buffer.slice(at + c * step, at + c * step + k * A.BYTES_PER_ELEMENT)), c * k);
			return out;
		},
		p = j.meshes[0].primitives[0],
		A = p.attributes,
		im = j.images?.[0],
		v = im && j.bufferViews[im.bufferView],
		count = j.accessors[A.POSITION].count,
		eight = (a, most) => a && (a instanceof Uint8Array ? a : Uint8Array.from(a, x => Math.round(x * (a instanceof Float32Array ? 255 : 255 / most))));
	return {P: get(A.POSITION), N: get(A.NORMAL), U: get(A.TEXCOORD_0), J: Uint8Array.from(get(A.JOINTS_0)), W: eight(get(A.WEIGHTS_0), 65535), C: eight(get(A.COLOR_0), 65535), I: p.indices == null ? Uint32Array.from({length: count}, (_, i) => i) : Uint32Array.from(get(p.indices)), pic: v && b.subarray(o + (v.byteOffset || 0), o + (v.byteOffset || 0) + v.byteLength)};
}
/* the same corner once, weights that add up to 255, no triangle without an area */
function tidy(name, m, sure = false) {
	/* a shape that is inside out (its volume is less than nothing) is turned; what tools/blender/folk/ makes says itself that it is right (sure) */
	let vol = 0;
	const mid = [0, 1, 2].map(k => m.P.reduce((s, v, i) => (i % 3 === k ? s + v : s), 0) / (m.P.length / 3)),
		at_ = (i, k) => m.P[i * 3 + k] - mid[k];
	for (let i = 0; i < m.I.length; i += 3) {
		const [a, b, c] = m.I.subarray(i, i + 3);
		vol += at_(a, 0) * (at_(b, 1) * at_(c, 2) - at_(b, 2) * at_(c, 1)) - at_(a, 1) * (at_(b, 0) * at_(c, 2) - at_(b, 2) * at_(c, 0)) + at_(a, 2) * (at_(b, 0) * at_(c, 1) - at_(b, 1) * at_(c, 0));
	}
	if (vol < 0 && !sure) {
		m.N = m.N.map(v => -v);
		m.I = m.I.slice().reverse();
		console.log(name + ": was inside out");
	}
	const n = m.P.length / 3,
		no = new Map(),
		to = new Uint32Array(n),
		keep = [];
	for (let i = 0; i < n; i++) {
		const w = [0, 1, 2, 3].map(k => [m.J[i * 4 + k], m.W[i * 4 + k]]).sort((a, b) => b[1] - a[1]);
		/* a breath of a weight costs three looks into the picture of the bones and moves nothing */
		for (const x of w) if (x[1] < 6) x[0] = x[1] = 0;
		w[0][1] += 255 - w.reduce((s, x) => s + x[1], 0);
		w.forEach((x, k) => ((m.J[i * 4 + k] = x[0]), (m.W[i * 4 + k] = x[1])));
		const l = Math.hypot(m.N[i * 3], m.N[i * 3 + 1], m.N[i * 3 + 2]) || 1;
		for (let k = 0; k < 3; k++) m.N[i * 3 + k] /= l;
		const key = [0, 1, 2].map(k => Math.round(m.P[i * 3 + k] / STEP) + "," + Math.round(m.N[i * 3 + k] * 200)).join() + (m.U ? "," + Math.round(m.U[i * 2] * 8192) + "," + Math.round(m.U[i * 2 + 1] * 8192) : "") + (m.C ? "," + m.C.subarray(i * 4, i * 4 + 4).join() : "") + "," + w.join();
		if (!no.has(key)) {
			no.set(key, keep.length);
			keep.push(i);
		}
		to[i] = no.get(key);
	}
	const at = i => [0, 1, 2].map(k => Math.round(m.P[keep[i] * 3 + k] / STEP)).join(),
		ix = [],
		/* every edge with its direction: neighbours that look the same way go along it in opposite directions */
		ways = new Map(),
		edges = t => {
			const p = t.map(at);
			return [0, 1, 2].map(k => [p[k] + "|" + p[(k + 1) % 3], p[(k + 1) % 3] + "|" + p[k]]);
		};
	for (let i = 0; i < m.I.length; i += 3) for (const [e] of edges([to[m.I[i]], to[m.I[i + 1]], to[m.I[i + 2]]])) ways.set(e, (ways.get(e) || 0) + 1);
	let turned = 0;
	for (let i = 0; i < m.I.length; i += 3) {
		const t = [to[m.I[i]], to[m.I[i + 1]], to[m.I[i + 2]]],
			[a, b, c] = t.map(at);
		if (a === b || b === c || a === c) continue;
		/* a triangle that looks the other way than its corners is turned round */
		const v = t.map(q => keep[q] * 3),
			e = [0, 1, 2].map(k => m.P[v[1] + k] - m.P[v[0] + k]),
			f = [0, 1, 2].map(k => m.P[v[2] + k] - m.P[v[0] + k]),
			n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]],
			side = n.reduce((s, x, k) => s + x * (m.N[v[0] + k] + m.N[v[1] + k] + m.N[v[2] + k]), 0);
		/* … but only when it also stands against its neighbours: in a deep fold the corners may look elsewhere, and a triangle turned there would be a dark scratch (its back is drawn as line) */
		if (side < 0 && edges(t).reduce((s, [e, r]) => s + (ways.get(r) || 0) - (ways.get(e) - 1), 0) <= 0) {
			t.reverse();
			turned++;
		}
		ix.push(...t);
	}
	if (turned) console.log(name + ': ' + turned + ' of ' + ix.length / 3 + ' triangles turned round');
	const cut = (a, k) => a && a.constructor.from({length: keep.length * k}, (_, i) => a[keep[(i / k) | 0] * k + (i % k)]);
	if (keep.length > 65535) throw Error(name + ": too many corners");
	const out = {P: cut(m.P, 3), N: cut(m.N, 3), U: cut(m.U, 2), C: cut(m.C, 4), J: cut(m.J, 4), W: cut(m.W, 4), I: Uint32Array.from(ix)};
	plates(name, out.P, out.I);
	return out;
}
/* A plate that is turned inside out as a whole, its own corners with it (the ends of the first round headphones): the pass of the line draws it as a dark disc. Two triangles that share an
   edge go along it in opposite directions; where they do not, the smaller side is the wrong one. It is only told here and has to be mended where the part is made */
function plates(name, P, I) {
	const n = I.length / 3,
		at = i => [0, 1, 2].map(k => Math.round(P[i * 3 + k] / STEP)).join(),
		edge = new Map(),
		next = Array.from({length: n}, () => []),
		side = new Int8Array(n).fill(-1),
		area = t => {
			const [a, b, c] = [0, 1, 2].map(k => I[t * 3 + k] * 3),
				u = [0, 1, 2].map(k => P[b + k] - P[a + k]),
				v = [0, 1, 2].map(k => P[c + k] - P[a + k]);
			return Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2;
		};
	for (let t = 0; t < n; t++)
		for (let k = 0; k < 3; k++) {
			const a = at(I[t * 3 + k]),
				b = at(I[t * 3 + ((k + 1) % 3)]),
				e = a < b ? a + "|" + b : b + "|" + a;
			if (!edge.has(e)) edge.set(e, []);
			edge.get(e).push([t, a < b]);
		}
	for (const l of edge.values())
		if (l.length === 2) {
			const [[t, x], [q, y]] = l;
			next[t].push([q, +(x === y)]);
			next[q].push([t, +(x === y)]);
		}
	for (let s = 0; s < n; s++) {
		if (side[s] >= 0) continue;
		side[s] = 0;
		const group = [s],
			big = [0, 0],
			many = [0, 0];
		/* the list grows while it is read */
		for (const t of group) {
			big[side[t]] += area(t);
			many[side[t]]++;
			for (const [q, x] of next[t])
				if (side[q] < 0) {
					side[q] = side[t] ^ x;
					group.push(q);
				}
		}
		const w = big[0] < big[1] ? 0 : 1;
		if (big[w] > 1e-4) console.log(`!! ${name}: ${many[w]} triangles (${(big[w] * 1e4).toFixed(1)} cm2) are turned inside out against their neighbours`);
	}
}
/* Where pins sit on a hair, as the head sees it: [degrees to the side (- = the left ear), degrees up, half the width of the pin in metres] -> [place, direction it looks]. 0: beside the forehead, 1: above the left ear, 2: the same below the edge of a hat.
   A pin lies on the strands that stand out most under it. Fourth number: how much it turns to the front, so that a bow is seen from there */
const PINS = [[-50, 14, 0.02], [-50, 37, 0.03, 0.42], [-82, 8, 0.024, 0.3]];
function pins(m) {
	const mid = [0, 1.33, 0.02],
		sub = (a, b) => a.map((v, i) => v - b[i]),
		dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
		cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
		unit = a => a.map(v => v / Math.hypot(...a)),
		at = i => [0, 1, 2].map(k => m.P[i * 3 + k]),
		/* the outermost strand that the ray meets */
		hit = d => {
			let far = 0;
			for (let i = 0; i < m.I.length; i += 3) {
				const a = at(m.I[i]),
					e = sub(at(m.I[i + 1]), a),
					f = sub(at(m.I[i + 2]), a),
					p = cross(d, f),
					q = dot(e, p);
				if (Math.abs(q) < 1e-12) continue;
				const s = sub(mid, a),
					u = dot(s, p) / q,
					w = cross(s, e),
					v = dot(d, w) / q;
				if (u >= 0 && v >= 0 && u + v <= 1) far = Math.max(far, dot(f, w) / q);
			}
			return far;
		};
	return PINS.map(([side, up, r, front = 0]) => {
		const [a, b] = [side, up].map(v => (v * Math.PI) / 180),
			d = [Math.sin(a) * Math.cos(b), Math.sin(b), -Math.cos(a) * Math.cos(b)],
			x = unit(cross(d, [0, 1, 0])),
			y = cross(x, d),
			round = [...Array(10).keys()].map(i => unit([0, 1, 2].map(k => d[k] + (r / 0.19) * (x[k] * Math.cos((i / 10) * 2 * Math.PI) + y[k] * Math.sin((i / 10) * 2 * Math.PI))))).map(e => [e, hit(e)]).filter(([, t]) => t > 0.12).map(([e, t]) => e.map((v, k) => mid[k] + v * t)),
			c = [0, 1, 2].map(k => round.reduce((s, p) => s + p[k], 0) / round.length),
			flat = round.reduce((s, p, i) => cross(sub(p, c), sub(round[(i + 1) % round.length], c)).map((v, k) => v + s[k]), [0, 0, 0]),
			n = unit(unit(flat).map((v, k) => v * (dot(flat, d) < 0 ? -1 : 1) + d[k])),
			t = hit(d),
			out = Math.max(...[...round, d.map((v, k) => mid[k] + v * t)].map(p => dot(sub(p, c), n))),
			look = unit([n[0], n[1], n[2] - front]);
		return [...c.map((v, k) => v + n[k] * out * 0.75), ...look].map(v => +v.toFixed(4));
	});
}
/* How a band of headphones goes over a hair: [times .178 m half wide, times .2 m high] round the middle of the head (hat_headphones, bone ARCH). The hair is measured in the strip under the band; the few locks that stand out further are pressed (ffHat) */
function band(m) {
	const wide = new Map();
	let top = 0;
	for (let i = 0; i < m.I.length; i += 3) {
		const t = [0, 1, 2].map(k => [0, 1, 2].map(q => m.P[m.I[i + k] * 3 + q]));
		for (let a = 0; a <= 4; a++)
			for (let b = 0; b <= 4 - a; b++) {
				const [x, y, z] = [0, 1, 2].map(q => (t[0][q] * a + t[1][q] * b + t[2][q] * (4 - a - b)) / 4);
				if (Math.abs(z - 0.032) > 0.016) continue;
				top = Math.max(top, y);
				const k = Math.round(y * 100);
				wide.set(k, Math.max(wide.get(k) || 0, Math.abs(x)));
			}
	}
	const high = top - 1.33 + 0.005,
		w = [...wide]
			.filter(([k]) => k >= 140 && k <= 150)
			.map(([k, x]) => (x + 0.004) / Math.sqrt(1 - ((k / 100 - 1.33) / high) ** 2))
			.sort((a, b) => a - b);
	return [w[Math.floor(w.length * 0.6)] / 0.178, high / 0.2].map(v => +v.toFixed(3));
}
/* Where the star of an earring is seen beside a hair, for her right and her left side: [times so far out, metres lower, metres to the front (-)] from its place under the ear (pin_earrings). Where the ear is free
   nothing changes: the star hangs from it. Else the nearest place before the locks, a little deeper */
function lobe(m) {
	const near = [];
	for (let i = 0; i < m.I.length; i += 3) {
		const t = [0, 1, 2].map(k => [0, 1, 2].map(q => m.P[m.I[i + k] * 3 + q])),
			y = t.map(p => p[1]);
		if (Math.max(...y) > 1.17 && Math.min(...y) < 1.4) near.push(t);
	}
	const sub = (a, b) => a.map((v, i) => v - b[i]),
		dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
		cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
		tri = near.map(([a, b, c]) => [a, sub(b, a), sub(c, a)]),
		hidden = (o, d) =>
			tri.some(([a, e, f]) => {
				const p = cross(d, f),
					q = dot(e, p);
				if (Math.abs(q) < 1e-12) return false;
				const s = sub(o, a),
					u = dot(s, p) / q,
					w = cross(s, e),
					v = dot(d, w) / q;
				return u >= 0 && v >= 0 && u + v <= 1 && dot(f, w) / q > 1e-4;
			}),
		/* from the front, from the camera of a session and from 45 degrees */
		seen = (side, k, dy, dz) =>
			[[0, 0], [0.013, 0], [-0.013, 0], [0, 0.013], [0, -0.013]].every(([a, b]) => {
				const o = [side * (0.1335 * k + a * 0.78), 1.237 + dy + b, 0.012 + dz + a * 0.62];
				return [[0, 0.02, -1], [side * 0.25, 0.25, -0.95], [side * 0.7, 0.05, -0.7]].every(d => !hidden(o, d));
			});
	return [1, -1].flatMap(side => {
		if (seen(side, 1, 0, 0)) return [1, 0, 0];
		let best = null;
		for (const dy of [-0.018, -0.026])
			for (let dz = 0; dz > -0.125; dz -= 0.0125)
				for (let k = 0.85; k < 1.46; k += 0.05) {
					/* beside the cheek, before the lock that frames the face, it is an earring; on the outside of the hair it looks like a star that lost its way */
					const far = Math.hypot((k - 1) * 0.1335 * (k > 1 ? 4 : 1), dz * 0.8) - dy * 0.2;
					if ((!best || far < best.far) && seen(side, k, dy, dz)) best = {far, at: [k, dy, dz]};
				}
		return (best ? best.at : [1.35, -0.02, -0.06]).map(v => +v.toFixed(3));
	});
}
/* A long triangle that lies across an elbow or a knee turns inside out when it bends: a dark spot on the sleeve. Two triangles with a common edge take the other diagonal of their four corners
   when less of them turns in the poses that people have most. The corners stay as they are */
const BENDS = [doing(0, 0, {life: false}).p, doing(0, 0, {life: false, lap: true}).p, doing(0, 0, {life: false, brk: true}).p, "book", "pockets", "straps", "seat"].map(p => {
	const J = joints();
	solve(poseOf(p), 1, J.m, J);
	return J.m;
});
function bends(name, m) {
	const n = m.P.length / 3,
		/* places and normals as they are, then in every pose */
		at = [[m.P, m.N], ...BENDS.map(M => {
			const P = new Float64Array(n * 3),
				N = new Float64Array(n * 3),
				q = new Float64Array(12);
			for (let i = 0; i < n; i++) {
				q.fill(0);
				for (let k = 0; k < 4; k++) if (m.W[i * 4 + k]) for (let e = 0; e < 12; e++) q[e] += (M[m.J[i * 4 + k] * 12 + e] * m.W[i * 4 + k]) / 255;
				const [x, y, z, a, b, c] = [m.P[i * 3], m.P[i * 3 + 1], m.P[i * 3 + 2], m.N[i * 3], m.N[i * 3 + 1], m.N[i * 3 + 2]];
				for (let e = 0; e < 3; e++) {
					P[i * 3 + e] = q[e * 4] * x + q[e * 4 + 1] * y + q[e * 4 + 2] * z + q[e * 4 + 3];
					N[i * 3 + e] = q[e * 4] * a + q[e * 4 + 1] * b + q[e * 4 + 2] * c;
				}
			}
			return [P, N];
		})],
		/* how much area looks along the normals of its corners (m2); less than nothing = turned */
		looks = ([P, N], a, b, c) => {
			const e = [0, 1, 2].map(k => P[b * 3 + k] - P[a * 3 + k]),
				f = [0, 1, 2].map(k => P[c * 3 + k] - P[a * 3 + k]),
				w = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]],
				v = [0, 1, 2].map(k => N[a * 3 + k] + N[b * 3 + k] + N[c * 3 + k]);
			return (w[0] * v[0] + w[1] * v[1] + w[2] * v[2]) / 2 / (Math.hypot(...v) || 1);
		},
		cost = (a, b, c) => at.reduce((s, x) => s + Math.max(0, -looks(x, a, b, c)), 0),
		flat = (a, b, c) => (m.U ? (m.U[b * 2] - m.U[a * 2]) * (m.U[c * 2 + 1] - m.U[a * 2 + 1]) - (m.U[c * 2] - m.U[a * 2]) * (m.U[b * 2 + 1] - m.U[a * 2 + 1]) : 1),
		I = m.I.slice();
	let done = 0,
		before = 0,
		after = 0;
	for (let i = 0; i < I.length; i += 3) before += cost(I[i], I[i + 1], I[i + 2]);
	for (let pass = 0; pass < 6; pass++) {
		const edge = new Map(),
			used = new Set();
		let now = 0;
		for (let i = 0; i < I.length; i += 3) for (let k = 0; k < 3; k++) edge.set(I[i + k] * n + I[i + ((k + 1) % 3)], [i, k]);
		for (const [key, [i, k]] of edge) {
			const a = Math.floor(key / n),
				b = key % n,
				o = edge.get(b * n + a);
			if (!o || a > b || used.has(i) || used.has(o[0])) continue;
			const c = I[i + ((k + 2) % 3)],
				d = I[o[0] + ((o[1] + 2) % 3)];
			if (c === d || edge.has(c * n + d) || edge.has(d * n + c)) continue;
			/* now a-b-c and b-a-d, then a-d-c and d-b-c: whole on the cloth and in the picture too */
			const old = cost(a, b, c) + cost(b, a, d);
			if (old < 4e-6) continue;
			const s = Math.sign(flat(a, b, c)),
				size = Math.max(0, looks(at[0], a, b, c)) + Math.max(0, looks(at[0], b, a, d));
			if (flat(a, d, c) * s <= 0 || flat(d, b, c) * s <= 0 || Math.min(looks(at[0], a, d, c), looks(at[0], d, b, c)) < size * 0.02) continue;
			if (cost(a, d, c) + cost(d, b, c) > old * 0.7 - 2e-6) continue;
			I.set([a, d, c], i);
			I.set([d, b, c], o[0]);
			used.add(i).add(o[0]);
			now++;
		}
		done += now;
		if (!now) break;
	}
	for (let i = 0; i < I.length; i += 3) after += cost(I[i], I[i + 1], I[i + 2]);
	if (done) console.log(name + ": " + done + " edges at the joints laid the other way, turned area in " + BENDS.length + " poses " + Math.round(before * 1e6) + " -> " + Math.round(after * 1e6) + " mm2");
	return {...m, I};
}
/* a simple shape for a part that brings none: fewer triangles, the picture read at every corner */
async function simple(name, m, rgba, size) {
	const n = m.P.length / 3,
		most = FAR.find(([r]) => r.test(name))[1],
		C = new Uint8Array(n * 4),
		at = new Float32Array(n * 7);
	for (let i = 0; i < n; i++) {
		const x = Math.min(size - 1, Math.max(0, Math.floor(m.U[i * 2] * size))),
			y = Math.min(size - 1, Math.max(0, Math.floor(m.U[i * 2 + 1] * size)));
		for (let c = 0; c < 4; c++) C[i * 4 + c] = rgba[(y * size + x) * 4 + c];
		at.set([m.N[i * 3], m.N[i * 3 + 1], m.N[i * 3 + 2], ...[0, 1, 2, 3].map(c => C[i * 4 + c] / 255)], i * 7);
	}
	const w = [0.1, 0.1, 0.1, 0.15, 0.15, 0.15, 0.02];
	let [ix] = S.simplifyWithAttributes(m.I, m.P, 3, at, 7, w, null, most * 3, 1, ["Prune", "Permissive"]);
	return {P: m.P, N: m.N, J: m.J, W: m.W, C, I: ix};
}
/* the things that are made here with a few numbers: a pencil and an open book. Bone 22 = the thing in the right hand */
function things() {
	const make = list => {
			const P = [],
				N = [],
				C = [],
				I = [];
			for (const [pts, col] of list) {
				/* rings of corners along a line, flat sides */
				for (let r = 0; r + 1 < pts.length; r++)
					for (let s = 0; s < pts[r].length; s++) {
						const q = (s + 1) % pts[r].length,
							f = [pts[r][s], pts[r][q], pts[r + 1][q], pts[r + 1][s]],
							u = f[1].map((v, k) => v - f[0][k]),
							v = f[3].map((x, k) => x - f[0][k]),
							w = f[2].map((x, k) => x - f[1][k]),
							c = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
							m = c(u, v),
							m2 = Math.hypot(...m) > 1e-9 ? m : c(u, w),
							l = Math.hypot(...m2) || 1,
							at = P.length / 3;
						for (const p of f) {
							P.push(...p);
							N.push(...m2.map(x => x / l));
							C.push(...col);
						}
						I.push(at, at + 1, at + 2, at, at + 2, at + 3);
					}
			}
			const n = P.length / 3;
			return {P: Float32Array.from(P), N: Float32Array.from(N), C: Uint8Array.from(C), J: Uint8Array.from({length: n * 4}, (_, i) => (i % 4 ? 0 : 22)), W: Uint8Array.from({length: n * 4}, (_, i) => (i % 4 ? 0 : 255)), I: Uint32Array.from(I)};
		},
		ring = (y, r, n = 6) => Array.from({length: n}, (_, i) => [Math.cos((-i * 2 * Math.PI) / n) * r, y, Math.sin((-i * 2 * Math.PI) / n) * r]),
		box = (x0, x1, y0, y1, z0, z1, tilt = 0) => {
			const at = y => [[x0, z0], [x0, z1], [x1, z1], [x1, z0]].map(([x, z]) => [x, y + Math.abs(x) * tilt, z]),
				c = a => a.map(() => [(x0 + x1) / 2, a[0][1] * 0.5 + a[2][1] * 0.5, (z0 + z1) / 2]);
			return [c(at(y0)), at(y0), at(y1), c(at(y1))];
		};
	return [
		/* tip at the origin, stands upright; own colour, second = eraser, third = wood, rest = lead */
		{x: {name: "hold_pencil", col: ["own", "acc", "#f7e3bd"], rest: "#3a3550", ff_pen: 1}, m: make([[[ring(0, 0.0004), ring(0.0085, 0.0022)], [0, 0, 0, 204]], [[ring(0.0085, 0.0022), ring(0.024, 0.0062)], [0, 0, 255, 204]], [[ring(0.024, 0.0062), ring(0.138, 0.0062)], [255, 0, 0, 204]], [[ring(0.138, 0.0065), ring(0.155, 0.0065), ring(0.157, 0.0002)], [0, 255, 0, 204]]])},
		/* a closed book before the chest; the right hand lies round its edge, fingers on the cover (seen from that hand: x to its back, y to the wrist, z to the little finger; the cover stands at 45° to the palm) */
		{x: {name: "hold_note", col: ["own", "acc", null], rest: "#fbfaf6"}, m: make([
			[box(0.0045, 0.0085, -0.078, 0.076, -0.098, 0.108), [255, 0, 0, 204]],
			[box(-0.0165, -0.0125, -0.078, 0.076, -0.098, 0.108), [255, 0, 0, 204]],
			[box(-0.0165, 0.0085, -0.082, -0.078, -0.098, 0.108), [255, 0, 0, 190]],
			[box(-0.0125, 0.0045, -0.078, 0.071, -0.093, 0.103), [0, 0, 0, 204]],
			[box(0.0085, 0.0092, -0.05, 0.05, -0.066, -0.05), [0, 255, 0, 204]]
		].map(([rings, c]) => [rings.map(q => q.map(([x, y, z]) => [-0.064 + 0.69 * y + 0.724 * x, -0.061 + 0.724 * y - 0.69 * x, z - 0.03])), c]))},
		/* an open book, 29 x 19 cm, lies with its back at the origin */
		{x: {name: "desk_book", col: ["own", null, null], rest: "#fffaf0"}, m: make([[box(-0.146, -0.001, 0, 0.006, -0.096, 0.096, 0.04), [255, 0, 0, 204]], [box(0.001, 0.146, 0, 0.006, -0.096, 0.096, 0.04), [255, 0, 0, 204]], [box(-0.138, -0.001, 0.006, 0.016, -0.089, 0.089, 0.03), [0, 0, 0, 204]], [box(0.001, 0.138, 0.006, 0.016, -0.089, 0.089, 0.03), [0, 0, 0, 196]]])}
	];
}
/* one packed file: shapes and pictures go in, write() closes it */
function glb() {
	const j = {asset: {version: "2.0", generator: "focusfamily pack-folk"}, extensionsUsed: ["KHR_mesh_quantization", "EXT_meshopt_compression", "EXT_texture_webp"], extensionsRequired: ["KHR_mesh_quantization", "EXT_meshopt_compression", "EXT_texture_webp"], scene: 0, scenes: [{nodes: [], extras: {}}], nodes: [], meshes: [], materials: [{name: "plain"}], textures: [], images: [], samplers: [{magFilter: 9729, minFilter: 9987, wrapS: 33071, wrapT: 33071}], accessors: [], bufferViews: [], buffers: [{byteLength: 0}, {byteLength: 0, extensions: {EXT_meshopt_compression: {fallback: true}}}]},
		bin = [];
	let place = 0,
		plainAt = 0;
	const raw = data => {
			bin.push(Buffer.from(data), Buffer.alloc(pad(data.length)));
			place += data.length + pad(data.length);
			return place - data.length - pad(data.length);
		},
		view = (a, stride, mode, filter) => {
			const bytes = a instanceof Uint8Array ? a : new Uint8Array(a.buffer, a.byteOffset, a.byteLength),
				data = E.encodeGltfBuffer(bytes, bytes.length / stride, stride, mode);
			j.bufferViews.push({buffer: 1, byteOffset: plainAt, byteLength: bytes.length, ...(mode === "ATTRIBUTES" ? {byteStride: stride} : {}), extensions: {EXT_meshopt_compression: {buffer: 0, byteOffset: raw(data), byteLength: data.length, byteStride: stride, count: bytes.length / stride, mode, ...(filter ? {filter} : {})}}});
			plainAt += bytes.length + pad(bytes.length);
			return j.bufferViews.length - 1;
		},
		acc = (bufferView, componentType, type, count, o) => j.accessors.push({bufferView, componentType, type, count, ...o}) - 1,
		image = webp => {
			j.bufferViews.push({buffer: 0, byteOffset: raw(webp), byteLength: webp.length});
			j.images.push({bufferView: j.bufferViews.length - 1, mimeType: "image/webp"});
			j.textures.push({sampler: 0, extensions: {EXT_texture_webp: {source: j.images.length - 1}}});
			return j.materials.push({name: "pic" + j.images.length, pbrMetallicRoughness: {baseColorTexture: {index: j.textures.length - 1}}}) - 1;
		},
		node = (name, primitive, extras) => {
			j.meshes.push({name, primitives: [primitive]});
			j.scenes[0].nodes.push(j.nodes.push({name, mesh: j.meshes.length - 1, scale: [STEP, STEP, STEP], ...(extras ? {extras} : {})}) - 1);
		},
		mesh = (name, m, material, extras) => {
			const ix = Uint32Array.from(m.I),
				[order, count] = E.reorderMesh(ix, true, true),
				P = new Int16Array(count * 4),
				N = new Float32Array(count * 4),
				U = m.U && new Uint16Array(count * 2),
				C = m.C && new Uint8Array(count * 4),
				J = new Uint8Array(count * 4),
				W = new Uint8Array(count * 4),
				min = [9e9, 9e9, 9e9],
				max = [-9e9, -9e9, -9e9];
			order.forEach((o, i) => {
				if (o === 0xffffffff) return;
				for (let c = 0; c < 3; c++) {
					const v = Math.round(m.P[i * 3 + c] / STEP);
					if (Math.abs(v) > 32767) throw Error(name + ": too large");
					P[o * 4 + c] = v;
					min[c] = Math.min(min[c], v);
					max[c] = Math.max(max[c], v);
					N[o * 4 + c] = m.N[i * 3 + c];
				}
				if (U) for (let c = 0; c < 2; c++) U[o * 2 + c] = Math.round(Math.max(0, Math.min(1, m.U[i * 2 + c])) * 65535);
				for (let c = 0; c < 4; c++) {
					if (C) C[o * 4 + c] = m.C[i * 4 + c];
					J[o * 4 + c] = m.J[i * 4 + c];
					W[o * 4 + c] = m.W[i * 4 + c];
				}
			});
			const attributes = {POSITION: acc(view(P, 8, "ATTRIBUTES"), 5122, "VEC3", count, {min, max}), NORMAL: acc(view(E.encodeFilterOct(N, count, 8, 10), 8, "ATTRIBUTES", "OCTAHEDRAL"), 5122, "VEC3", count, {normalized: true}), JOINTS_0: acc(view(J, 4, "ATTRIBUTES"), 5121, "VEC4", count), WEIGHTS_0: acc(view(W, 4, "ATTRIBUTES"), 5121, "VEC4", count, {normalized: true})};
			if (U) attributes.TEXCOORD_0 = acc(view(U, 4, "ATTRIBUTES"), 5123, "VEC2", count, {normalized: true});
			if (C) attributes.COLOR_0 = acc(view(C, 4, "ATTRIBUTES"), 5121, "VEC4", count, {normalized: true});
			node(name, {attributes, indices: acc(view(new Uint16Array(ix), 2, "TRIANGLES"), 5123, "SCALAR", ix.length), material}, extras);
			return ix.length / 3;
		};
	const write = out => {
		j.buffers[0].byteLength = place;
		j.buffers[1].byteLength = plainAt;
		let t = Buffer.from(JSON.stringify(j));
		t = Buffer.concat([t, Buffer.alloc(pad(t.length), 32)]);
		const head = Buffer.alloc(20),
			mid = Buffer.alloc(8);
		[0x46546c67, 2, 28 + t.length + place, t.length, 0x4e4f534a].forEach((v, i) => head.writeUInt32LE(v, i * 4));
		mid.writeUInt32LE(place, 0);
		mid.writeUInt32LE(0x004e4942, 4);
		fs.mkdirSync(path.dirname(out), {recursive: true});
		fs.writeFileSync(out, zlib.gzipSync(Buffer.concat([head, t, mid, ...bin]), {level: 9}));
		return fs.statSync(out).size;
	};
	return {raw, view, acc, image, node, mesh, write};
}
/* these are in the first file with all their details: everybody has them */
const ALWAYS = /^(head|hands|legs)$/;
/* parts -> the files in the folder to. Returns a table of what went in */
export async function packFolk(dir, to) {
	await Promise.all([E.ready, D.ready, S.ready]);
	const list = new Map(),
		all = glb(),
		sum = {},
		at = f => path.join(dir, f);
	for (const f of fs.existsSync(at("index")) ? fs.readdirSync(at("index")).sort() : []) {
		if (!f.endsWith(".json")) continue;
		const x = JSON.parse(fs.readFileSync(at("index/" + f), "utf8"));
		for (const y of Array.isArray(x) ? x : [x]) if (y.name && fs.existsSync(at(y.name + ".glb"))) list.set(y.name, y);
	}
	/* a head that has no papers yet */
	if (!list.has("head") && fs.existsSync(at("head.glb"))) list.set("head", {name: "head", col: ["skin", "rosy", null], rest: "#ffffff"});
	fs.rmSync(path.join(to, "folk"), {recursive: true, force: true});
	const fringes = [];
	for (const [name, x] of list) {
		const {near, far, sure, ...extras} = x,
			own = fs.existsSync(at("far_" + name + ".glb")) && at("far_" + name + ".glb"),
			m0 = read(at(name + ".glb")),
			alone = !ALWAYS.test(name),
			F = alone ? glb() : all;
		/* a part without pictures is all of its first colour */
		const flat = c => sharp({create: {width: 64, height: 64, channels: 3, background: c}}).png(),
			has = k => fs.existsSync(at(name + k)),
			mask = sharp(has(".mask.png") ? at(name + ".mask.png") : await flat("#ff0000").toBuffer()).removeAlpha().toColourspace("srgb"),
			{data, info} = await mask.raw().toBuffer({resolveWithObject: true}),
			/* a bent grey line in the file must not change the numbers: only the first channel, as it is */
			sh = await sharp(has(".shade.png") ? at(name + ".shade.png") : await flat("#cccccc").toBuffer()).removeAlpha().extractChannel(0).resize(info.width, info.height).raw().toBuffer(),
			ch = info.channels,
			size = info.width,
			rgba = Buffer.alloc(size * size * 4);
		if (info.width !== info.height) throw Error(name + ": the picture is not a square");
		for (let i = 0; i < size * size; i++) {
			for (let c = 0; c < 3; c++) rgba[i * 4 + c] = data[i * ch + (ch < 3 ? 0 : c)];
			rgba[i * 4 + 3] = Math.max(90, sh[i]);
		}
		const webp = await four(rgba, size);
		const m = /^(top_|pants|legs)/.test(name) ? bends(name, tidy(name, m0, sure)) : tidy(name, m0, sure);
		/* a leg in a skirt ends at the hem: how low that is must be known before the near shape comes */
		if (/^(skirt|pants)/.test(name)) extras.low = +m.P.reduce((s, v, i) => (i % 3 === 1 && v < s ? v : s), 9).toFixed(4);
		if (/^hair\d/.test(name)) Object.assign(extras, {clip: pins(m), band: extras.band || band(m), lobe: lobe(m)}), console.log(name, "band", extras.band.join(), "lobe", extras.lobe.join());
		/* the hands from near are made of numbers (js/people/hands.js): only their simple shape stands in the file */
		const made = name === "hands",
			t = made ? 0 : F.mesh(name, {...m, C: null}, F.image(webp), extras);
		let far_ = own ? tidy("far_" + name, read(own), sure) : null;
		if (!far_ || !far_.C) far_ = await simple(name, own ? tidy("far_" + name, read(own), sure) : m, rgba, size);
		const f = all.mesh("far_" + name, {...far_, U: null}, 0, alone || made ? extras : null);
		sum[name] = {near: t, far: f, picture: size, kB: +((alone ? F.write(path.join(to, "folk", name + ".glb")) : webp.length) / 1024).toFixed(1), file: alone ? "folk/" + name : "folk"};
		const shade = at(name + ".fringe.png");
		if (fs.existsSync(shade)) fringes.push([name, shade]);
	}
	/* the shades that hairs throw on the forehead, side by side in one grey picture */
	if (fringes.length) {
		const n = 256,
			one = await Promise.all(fringes.map(([, f]) => sharp(f).removeAlpha().extractChannel(0).resize(n, n, {fit: "fill"}).toColourspace("b-w").raw().toBuffer())),
			strip = Buffer.alloc(n * n * one.length);
		one.forEach((b, i) => {
			for (let y = 0; y < n; y++) b.copy(strip, y * n * one.length + i * n, y * n, y * n + n);
		});
		const webp = await sharp(strip, {raw: {width: n * one.length, height: n, channels: 1}}).webp({quality: 80}).toBuffer();
		all.node("fringe", {attributes: {POSITION: all.acc(all.view(new Int16Array(12), 8, "ATTRIBUTES"), 5122, "VEC3", 3, {min: [0, 0, 0], max: [0, 0, 0]})}, material: all.image(webp)}, {no: Object.fromEntries(fringes.map(([k], i) => [k, i])), n: one.length});
	}
	for (const {x, m} of things()) {
		const t = tidy(x.name, m);
		sum[x.name] = {near: all.mesh(x.name, t, 0, x), far: 0, picture: 0, kB: 0, file: "folk"};
	}
	sum["folk.glb"] = {kB: +(all.write(path.join(to, "folk.glb")) / 1024).toFixed(1)};
	return sum;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	const root = fileURLToPath(new URL("..", import.meta.url));
	console.table(await packFolk(path.resolve(process.argv[2] || path.join(root, "tools/models/folk")), path.resolve(process.argv[3] || path.join(root, "assets"))));
}
