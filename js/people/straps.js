import * as THREE from "three";

/* What hangs over the shoulders and on the back lies on the top that is worn: a thin blazer, a jacket with a hood, a thick coat. Its file (back_…, tools/blender/folk) is made for a middle trunk, BODY; here the trunk of the top is measured once, and every corner of the thing goes out or in by the difference. Straps follow the cloth point by point; what stands away from the back (the bag itself) is moved as one piece.
   A place is seen from the middle of the chest: t = angle round the body (0 behind, + towards the right hand), s = height (0 at .60 m, 7 at .95 m; above that the angle upwards, 15 degrees each), r = metres from the middle.
   BODY: millimetres, a row for every s, from behind (0) to the front (180 degrees), left = right. The same numbers stand in tools/blender/folk/common/straps.py. */
const BODY = [
		[126, 127, 132, 138, 144, 153, 154, 151, 147, 146, 143, 134, 131],
		[126, 127, 132, 138, 144, 153, 154, 151, 147, 146, 143, 134, 131],
		[126, 127, 132, 138, 144, 153, 154, 151, 147, 146, 143, 134, 131],
		[132, 134, 140, 145, 152, 158, 157, 154, 149, 146, 142, 133, 131],
		[127, 132, 140, 147, 153, 159, 160, 159, 153, 145, 138, 130, 129],
		[109, 112, 122, 133, 140, 143, 145, 145, 145, 137, 131, 125, 125],
		[100, 103, 112, 126, 135, 136, 133, 134, 132, 128, 124, 118, 120],
		[100, 103, 112, 128, 138, 134, 130, 133, 133, 128, 124, 118, 116],
		[105, 109, 118, 131, 139, 140, 139, 139, 139, 135, 130, 124, 121],
		[123, 126, 136, 150, 154, 155, 155, 155, 151, 145, 137, 127, 123],
		[148, 152, 165, 185, 199, 196, 187, 178, 170, 159, 145, 134, 130],
		[189, 192, 202, 212, 219, 221, 216, 208, 195, 182, 166, 154, 149],
		[242, 243, 243, 242, 238, 234, 229, 223, 222, 219, 216, 201, 198]
	],
	TAU = Math.PI * 2,
	STEP = TAU / 24,
	/* the measured trunk is twice as fine */
	NT = 48,
	NS = 25,
	/* the bones of the arms: sleeves are not a trunk; how many bones there are */
	ARM = [5, 12],
	NB = 26;
const where = (x, y, z) => {
		const up = y - 0.95,
			r = up > 0 ? Math.hypot(x, up, z) : Math.hypot(x, z);
		return [Math.atan2(x, z), up > 0 ? 7 + Math.asin(up / r) / STEP : 7 + up / 0.05, r];
	},
	/* N: another table of the same kind, whose first row is for s = low */
	body = (t, s, N = BODY, low = 0) => {
		const a = Math.min(11.999, Math.abs(t) / STEP),
			b = Math.max(0, Math.min(N.length - 1.001, s - low)),
			i = a | 0,
			k = b | 0,
			f = a - i,
			g = b - k;
		return ((N[k][i] * (1 - f) + N[k][i + 1] * f) * (1 - g) + (N[k + 1][i] * (1 - f) + N[k + 1][i + 1] * f) * g) / 1000;
	},
	soft = (a, b, x) => {
		const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
		return t * t * (3 - 2 * t);
	};
/* the trunk of a top: metres in NS x NT directions. wide: with the upper arms from 15 degrees up, for a cape that lies over both shoulders */
function trunk(g, wide = false) {
	const kept = wide ? "wide" : "trunk";
	if (g.userData[kept] !== undefined) return g.userData[kept];
	const p = g.attributes.position,
		J = g.attributes.skinIndex,
		W = g.attributes.skinWeight,
		ix = g.index;
	let T = new Float32Array(NS * NT);
	/* what moves the cloth there: a weight for every bone */
	const B = new Float32Array(NS * NT * NB);
	for (let i = 0; i < ix.count; i += 3) {
		let arm = 0,
			fore = 0;
		const q = [0, 1, 2].map(k => {
			const v = ix.getX(i + k),
				[t, s, r] = where(p.getX(v), p.getY(v), p.getZ(v));
			for (let c = 0; c < 4; c++) {
				const b = J.getComponent(v, c);
				if (b < ARM[0] || b > ARM[1]) continue;
				arm += W.getComponent(v, c);
				if ((b - ARM[0]) % 4) fore += W.getComponent(v, c);
			}
			return [(t / TAU) * NT, s * 2, r, v];
		});
		if (arm > 1.5 && (!wide || fore > 0.9)) continue;
		for (const k of [1, 2]) q[k][0] -= Math.round((q[k][0] - q[0][0]) / NT) * NT;
		const [a, b, c] = q,
			area = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
		/* the inside of the cloth looks the other way */
		if (area < 1e-6) continue;
		for (let s = Math.max(arm > 1.5 ? 16 : 0, Math.ceil(Math.min(a[1], b[1], c[1]))); s <= Math.min(NS - 1, Math.max(a[1], b[1], c[1])); s++) {
			for (let t = Math.ceil(Math.min(a[0], b[0], c[0])); t <= Math.max(a[0], b[0], c[0]); t++) {
				const u = ((b[0] - t) * (c[1] - s) - (c[0] - t) * (b[1] - s)) / area,
					v = ((c[0] - t) * (a[1] - s) - (a[0] - t) * (c[1] - s)) / area;
				if (u < -1e-4 || v < -1e-4 || u + v > 1.0001) continue;
				const o = s * NT + ((t % NT) + NT) % NT,
					r = u * a[2] + v * b[2] + (1 - u - v) * c[2];
				if (r <= T[o]) continue;
				T[o] = r;
				B.fill(0, o * NB, o * NB + NB);
				[[a, u], [b, v], [c, 1 - u - v]].forEach(([q, w]) => {
					for (let k = 0; k < 4; k++) B[o * NB + J.getComponent(q[3], k)] += w * W.getComponent(q[3], k);
				});
			}
		}
	}
	/* where the arms begin there is no cloth: from its neighbours */
	const at = (s, t) => s * NT + ((t % NT) + NT) % NT,
		mix = (o, a, b, f) => {
			for (let k = 0; k < NB; k++) B[o * NB + k] = B[a * NB + k] * (1 - f) + B[b * NB + k] * f;
		},
		full = [];
	for (let s = 0; s < NS; s++) {
		const have = [];
		for (let t = 0; t < NT; t++) if (T[at(s, t)]) have.push(t);
		if (have.length < NT / 4) continue;
		full.push(s);
		have.forEach((a, i) => {
			const b = i + 1 < have.length ? have[i + 1] : have[0] + NT;
			for (let t = a + 1; t < b; t++) {
				const f = (t - a) / (b - a);
				T[at(s, t)] = T[at(s, a)] * (1 - f) + T[at(s, b)] * f;
				mix(at(s, t), at(s, a), at(s, b), f);
			}
		});
	}
	if (!full.length) return (g.userData[kept] = null);
	for (let s = 0; s < NS; s++) {
		if (full.includes(s)) continue;
		const near = full.reduce((a, b) => (Math.abs(b - s) < Math.abs(a - s) ? b : a));
		for (let t = 0; t < NT; t++) {
			T[at(s, t)] = T[at(near, t)] + body(((t > NT / 2 ? t - NT : t) / NT) * TAU, s / 2) - body(((t > NT / 2 ? t - NT : t) / NT) * TAU, near / 2);
			mix(at(s, t), at(near, t), at(near, t), 0);
		}
	}
	/* a strap is tight: it goes straight over an open jacket and over the hollow of the back */
	const H = T.slice(),
		w = TAU / NT;
	for (let s = 0; s < NS; s++)
		for (let t = 0; t < NT; t++)
			for (let a = 1; a < 10; a++)
				for (let b = 1; b < 10; b++) {
					const ra = T[at(s, t - a)],
						rb = T[at(s, t + b)];
					H[at(s, t)] = Math.max(H[at(s, t)], (ra * rb * Math.sin((a + b) * w)) / (ra * Math.sin(a * w) + rb * Math.sin(b * w)));
				}
	/* a hood and a big collar lie over the straps: there the trunk goes on as below them */
	const mean = (s, t) => body(((t > NT / 2 ? t - NT : t) / NT) * TAU, s / 2),
		more = [];
	for (let s = 6; s < 14; s++) for (let t = 0; t < NT; t++) more.push(H[at(s, t)] - mean(s, t));
	more.sort((a, b) => a - b);
	const thick = Math.max(0, more[more.length >> 1]),
		out = (s, t) => T[at(s, t)] - mean(s, t) - thick,
		/* behind the neck of a hood is much more than a padded shoulder */
		hooded = out(20, 0) > 0.02,
		hood = (s, t) => s > 14 && out(s, t) > (Math.min(t, NT - t) < 14 ? (hooded && s > 19 ? 0.01 : 0.018) : s < 22 ? 1 : 0.014),
		R = H.slice(),
		U = new Float32Array(NS * NT),
		/* below a hood the arms are no matter */
		slim = wide && trunk(g);
	for (let s = 14; s < NS; s++)
		for (let t = 0; t < NT; t++) {
			if (wide) {
				if (slim.under[at(s, t)] > 0.4 && (s > 19 || Math.min(t, NT - t) < 8)) [R[at(s, t)], U[at(s, t)]] = [slim[at(s, t)], 1];
				continue;
			}
			let is = hood(s, t);
			/* inside a hood, up to the neck, all is under it */
			if (hooded && s > 21 && Math.min(t, NT - t) < 16) for (let k = 18; k < s; k++) is ||= hood(k, t);
			/* the front edge of a hood is thin: a strap must be under it early enough */
			if (s > 21) for (let a = -2; a < 3; a++) is ||= hood(s, (t + a + NT) % NT) || hood(Math.min(NS - 1, s + 1), (t + a + NT) % NT);
			if (is) R[at(s, t)] = mean(s, t) + thick - 0.003;
			/* in front it is a step: the strap goes on as the cloth before it */
			else if (hooded && s === 22 && Math.min(t, NT - t) < 20 && out(22, t) - out(21, t) > 0.004) {
				is = true;
				R[at(s, t)] = mean(s, t) + thick + out(21, t) - 0.006;
			}
			if (is) U[at(s, t)] = 1;
		}
	const softer = R => R.map((r, o) => {
		const s = Math.floor(o / NT),
			t = o % NT;
		return 0.5 * r + 0.125 * (R[at(s, t - 1)] + R[at(s, t + 1)] + R[at(Math.max(0, s - 1), t)] + R[at(Math.min(NS - 1, s + 1), t)]);
	});
	T = softer(R);
	/* where something of the top lies over the straps, 0 .. 1 */
	T.under = softer(U);
	T.bones = B;
	return (g.userData[kept] = T);
}
/* the number of a net there */
const net = (T, t, s, of = 1, c = 0) => {
	const a = (((t / TAU) * NT) % NT + NT) % NT,
		b = Math.max(0, Math.min(NS - 1.001, s * 2)),
		i = a | 0,
		k = b | 0,
		f = a - i,
		g = b - k,
		n = (i + 1) % NT,
		q = (s, t) => T[(s * NT + t) * of + c];
		return (q(k, i) * (1 - f) + q(k, n) * f) * (1 - g) + (q(k + 1, i) * (1 - f) + q(k + 1, n) * f) * g;
	},
	/* how far the trunk of a top stands outside BODY there */
	over = (T, t, s) => net(T, t, s) - body(t, s);
/* how far long hair stands out where wings are, metres */
function hairy(hair, T) {
	const p = hair.attributes.position;
	let d = 0;
	for (let i = 0; i < p.count; i++) {
		const y = p.getY(i);
		if (y > 1.04 || y < 0.88 || p.getZ(i) < 0.05) continue;
		const [t, s, r] = where(p.getX(i), y, p.getZ(i));
		d = Math.max(d, r - body(t, s) - over(T, t, s));
	}
	return Math.min(0.06, d * 0.85);
}
/* does this hair come down to what hangs on a back? Above 1.12 m nothing is moved, so a short hair stays one drawing with the same hair of others */
export const falls = g => {
	if (!g.boundingBox) g.computeBoundingBox();
	return g.boundingBox.min.y < 1.12;
};
/* thing, top: shapes -> a function that brings a place of the thing to where it is on this top. hair: for wings, which stand out of long hair. wrapped: the round collar of a hood that is up lies over the shoulders (tools/blender/folk/hoods.py) */
export function onTop(thing, top, hair, wrapped) {
	const T = top && trunk(top);
	if (!T) return (x, y, z) => [x, y, z];
	const p = thing.attributes.position,
		/* a cape: the middle shoulders it is made for, arms and all, a row for every 15 degrees up */
		hang = thing.userData.hang,
		W = hang && trunk(top, true),
		m = [0, 0, 0];
	let n = 0;
	for (let i = 0; i < p.count; i++) {
		const [t, s, r] = where(p.getX(i), p.getY(i), p.getZ(i));
		if (r - body(t, s) < 0.035) continue;
		n++;
		for (let c = 0; c < 3; c++) m[c] += p.getComponent(i, c);
	}
	/* the bag as one piece: as far as the trunk behind it; a cape so far that nothing of the top comes through */
	let piece = [0, 0, 0];
	if (hang) {
		for (let i = 0; i < p.count; i++) {
			const [t, s, r] = where(p.getX(i), p.getY(i), p.getZ(i));
			if (p.getY(i) < 1) piece[2] = Math.max(piece[2], Math.min(0.04, (body(t, s) + over(T, t, s) + 0.007 - r) / Math.max(0.6, Math.cos(t))));
		}
	} else if (n) {
		const [t, s] = where(m[0] / n, m[1] / n, m[2] / n);
		let d = 0;
		for (const a of [-0.3, 0, 0.3]) for (const b of [-1, 0, 1]) d += over(T, t + a, Math.min(7, s + b)) / 9;
		piece = [Math.sin(t) * d, 0, Math.cos(t) * d];
	}
	const lift = hair && thing.userData.free ? hairy(hair, T) : 0;
	piece[2] += lift;
	/* how much of the piece a place belongs to: a cape (hang) lies on the shoulders and hangs free below them */
	const free = (y, r, t, s) => (hang ? Math.max(soft(0.965, 0.94, y), soft(0.02, 0.05, r - body(t, s, hang, 7))) : soft(0.014, 0.065, r - body(t, s))),
		to = (x, y, z) => {
			const [t, s, r] = where(x, y, z),
				k = free(y, r, t, s),
				/* the inner part of a cape is not seen under a hood: it goes down between hood and shoulders. A strap under a hood is pressed flat, and well below it into the shoulder: nothing of it looks out inside the hood */
				d = hang ? net(W, t, s) - body(t, s, hang, 7) - 0.006 * soft(0, 0.5, net(W.under, t, s)) - 0.034 * soft(0.88, 1, net(W.under, t, s)) - (wrapped ? 0.03 * soft(0, 0.6, s - 8.65 - 0.7 * soft(0.5, 1.2, Math.abs(t)) + 0.25 * soft(1.8, 2.6, Math.abs(t))) : 0) : over(T, t, s) - 0.7 * net(T.under, t, s) * Math.max(0, r - body(t, s)) - (0.006 + 0.03 * soft(9.6, 10.6, s)) * soft(0.35, 0.85, net(T.under, t, s)) * soft(2, 1.72, Math.abs(t)) - (wrapped ? 0.012 * soft(9, 9.7, s) : 0),
				l = ((1 - k) * d) / r;
			return [x + x * l + piece[0] * k, y + (y > 0.95 ? (y - 0.95) * l : 0) + piece[1] * k, z + z * l + piece[2] * k];
		};
	/* a strap goes with the cloth below it: own = its bones and weights in the file, [bone, weight] -> the four strongest */
	to.bones = (x, y, z, own) => {
		const [t, s, r] = where(x, y, z),
			k = free(y, r, t, s);
		if (k > 0.999) return own;
		const w = Array.from({length: NB}, (_, c) => (1 - k) * net((W || T).bones, t, s, NB, c));
		for (const [b, v] of own) w[b] += k * v;
		const best = w.map((v, b) => [b, v]).sort((a, b) => b[1] - a[1]).slice(0, 4),
			sum = best.reduce((s, q) => s + q[1], 0);
		return best.map(([b, v]) => [v ? b : 0, v / sum]);
	};
	return to;
}
/* the net of what lies on a trunk: g with its corners at to(place), metres above the cloth of T */
function heap(g, to, T) {
	const p = g.attributes.position,
		ix = g.index,
		F = new Float32Array(NS * NT);
	for (let i = 0; i < ix.count; i += 3) {
		const q = [0, 1, 2].map(k => {
			const v = ix.getX(i + k),
				[t, s, r] = where(...to(p.getX(v), p.getY(v), p.getZ(v)));
			return [(t / TAU) * NT, s * 2, r - body(t, s) - over(T, t, s)];
		});
		for (const k of [1, 2]) q[k][0] -= Math.round((q[k][0] - q[0][0]) / NT) * NT;
		/* the thing may be small: also its corners count, not only the crossings of the net */
		for (const [t, s, d] of q) if (s >= 0 && s < NS - 1) for (const a of [Math.floor(t), Math.ceil(t)]) for (const b of [Math.floor(s), Math.ceil(s)]) F[b * NT + ((a % NT) + NT) % NT] = Math.max(F[b * NT + ((a % NT) + NT) % NT], d);
		const [a, b, c] = q,
			area = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
		if (Math.abs(area) < 1e-6) continue;
		for (let s = Math.max(0, Math.ceil(Math.min(a[1], b[1], c[1]))); s <= Math.min(NS - 1, Math.max(a[1], b[1], c[1])); s++)
			for (let t = Math.ceil(Math.min(a[0], b[0], c[0])); t <= Math.max(a[0], b[0], c[0]); t++) {
				const u = ((b[0] - t) * (c[1] - s) - (c[0] - t) * (b[1] - s)) / area,
					v = ((c[0] - t) * (a[1] - s) - (a[0] - t) * (c[1] - s)) / area,
					o = s * NT + ((t % NT) + NT) % NT;
				if (u > -1e-4 && v > -1e-4 && u + v < 1.0001) F[o] = Math.max(F[o], u * a[2] + v * b[2] + (1 - u - v) * c[2]);
			}
	}
	return F;
}
/* A strap goes over the bib and the straps of an overall that is worn (bib: its shape): its outside is lifted over them, its edges stay on the cloth, so that they lie wholly inside it. on: onTop of thing and top; loose: so much air between them */
export function overBib(on, bib, top, loose = 0.0025) {
	const T = trunk(top);
	if (!T) return on;
	const all = (bib.userData.heap ||= new Map());
	if (!all.has(top)) all.set(top, heap(bib, bibOn(onTop(bib, top)), T));
	const K = all.get(top),
		to = (x, y, z) => {
			[x, y, z] = on(x, y, z);
			const [t, s, r] = where(x, y, z),
				d = r - body(t, s) - over(T, t, s),
				l = (Math.max(0, net(K, t, s) + loose) * soft(-0.001, 0.003, d) * (1 - soft(0.014, 0.05, d)) * (1 - soft(0.2, 0.6, net(T.under, t, s))) * soft(0.79, 0.83, y)) / r;
			return [x + x * l, y + (y > 0.95 ? (y - 0.95) * l : 0), z + z * l];
		};
	to.bones = on.bones;
	return to;
}
/* Long hair lies over a bag, wings, a cape: what would hang inside is laid upon it, its locks half as thick there. hair, thing: shapes, top: the shape of the top -> a function for a place of the hair. bib: the overall that is worn under the thing */
export function overThing(hair, thing, top, bib) {
	/* under a cape the arms count too */
	const T = top && trunk(top, !!thing.userData.hang);
	if (!T) return (x, y, z) => [x, y, z];
	const all = (thing.userData[bib ? "overbib" : "over"] ||= new Map());
	let K = all.get(top);
	if (!K) {
		let F = heap(thing, bib ? overBib(onTop(thing, top), bib, top) : onTop(thing, top), T);
		/* a lock does not fall into the gap between two bumps (the eyes of a frog): gaps up to 45 degrees wide are bridged */
		const span = (F, pick) => F.map((_, o) => {
				const s = Math.floor(o / NT) * NT;
				let d = F[o];
				for (let a = -3; a < 4; a++) d = pick(d, F[s + ((o - s + a + NT) % NT)]);
				return d;
			});
		F = span(span(F, Math.max), Math.min);
		/* above it the hair comes out slowly, as it falls from the head: 12 mm on 25 */
		for (let o = NT; o < F.length; o++) F[o] = Math.max(F[o], F[o - NT] - 0.012);
		/* hair does not bend sharply: it begins to rise beside and above the thing */
		for (let k = 0; k < 2; k++) {
			const G = F.slice();
			for (let s = 0; s < NS; s++)
				for (let t = 0; t < NT; t++) {
					const n = [F[s * NT + ((t + 1) % NT)], F[s * NT + ((t + NT - 1) % NT)], F[Math.max(0, s - 1) * NT + t], F[Math.min(NS - 1, s + 1) * NT + t]];
					G[s * NT + t] = Math.max(F[s * NT + t], 0.62 * Math.max(...n), (n[0] + n[1] + n[2] + n[3]) / 4);
				}
			F = G;
		}
		all.set(top, (K = F));
	}
	return (x, y, z) => {
		if (y > 1.12) return [x, y, z];
		/* a cape: only the hair behind falls over it, at the sides and in front it goes under the collar */
		const [t, s, r] = where(x, y, z),
			high = net(K, t, s) * (1 - soft(1.06, 1.12, y)) * (thing.userData.hang ? 1 - soft(0.6, 1.05, Math.abs(t)) : 1);
		if (high < 0.001) return [x, y, z];
		const d = Math.max(0, r - body(t, s) - over(T, t, s)),
			l = Math.max(0, high + 0.003 + 0.5 * d - d) / r;
		return [x + x * l, y + (y > 0.95 ? (y - 0.95) * l : 0), z + z * l];
	};
}
/* the bones of a corner and their weights */
export const loads = (g, i) => [0, 1, 2, 3].map(k => [g.attributes.skinIndex.getComponent(i, k), g.attributes.skinWeight.getComponent(i, k)]);
/* A top that is worn in an overall is gathered towards the waist (the sleeves stay as they are); the numbers stand also in tools/blender/folk/pants_overall.py */
const gather = y => {
	const k = soft(0.9, 0.785, y);
	return [1 - 0.16 * k, 1 - 0.27 * k];
};
/* a skirt under a coat: what lies wholly above h is left out, what begins there ends two centimetres higher and is drawn in, so that it never stands before the coat */
export const shorn = h => Object.assign((x, y, z) => {
	const m = 0.0103 + 0.064 * (0.715 - y),
		k = 1 - 0.16 * soft(h - 0.045, h, y);
	return [x * k, Math.min(y, h + 0.02), m + (z - m) * k];
}, {keep: (p, I, i) => Math.min(p.getY(I[i]), p.getY(I[i + 1]), p.getY(I[i + 2])) < h});
/* top: the shape of that top. What stands out of its cloth (the ends of a bow, a zip, cords) is pressed flat where the bib and the waist lie over it, or its points come through */
export const tuck = top => {
	const T = trunk(top);
	return (x, y, z) => {
		const [a, b] = Math.abs(x) < 0.17 + (0.9 - y) * 0.3 ? gather(y) : [1, 1],
			flat = T ? (z < 0 && Math.abs(x) < 0.062 ? soft(0.965, 0.95, y) : 0) + soft(0.835, 0.825, y) : 0;
		if (flat > 0 && b < 1 || flat > 0 && y > 0.89) {
			const [t, s, r] = where(x, y, z),
				k = 1 - (Math.max(0, r - body(t, s) - over(T, t, s) - 0.001) * Math.min(1, flat)) / r;
			x *= k;
			z *= k;
		}
		return [x * a, y, z * b];
	};
};
/* its bib and straps lie on the top that is worn, the trousers below stay as they are. on: onTop of the two */
export const bibOn = on => (x, y, z) => {
	const k = soft(0.66, 0.775, y),
		[a, b] = gather(y);
	if (!k) return [x, y, z];
	const q = on(x / a, y, z / b);
	return [x + (q[0] * a - x) * k, y + (q[1] - y) * k, z + (q[2] * b - z) * k];
};
/* what goes into high boots (h = height of their edge). Long trousers: from a hand above it down each leg is gathered round the shin, a little loose just over the edge. A leg in its sock (bare) only below it. Further down a thin rest is left inside, so that nothing comes through the boot */
export const inBoots = (h, bare) => {
	const soft = (a, b, y) => (y = Math.max(0, Math.min(1, (y - a) / (b - a)))) * y * (3 - 2 * y),
		over = bare ? 0 : 1;
	return (x, y, z) => {
		const k = 1 + over * (0.03 * Math.exp(-(((y - h - 0.045) / 0.025) ** 2)) - 0.3 * soft(h + 0.055, h - 0.015, y)) - (0.55 - 0.15 * over) * soft(h - 0.02 * over, h - 0.08, y),
			a = Math.sign(x) * 0.0865;
		return y > h + 0.12 ? [x, y, z] : [a + (x - a) * k, y, 0.022 + (z - 0.022) * k];
	};
};
/* the same shape with its corners somewhere else (to: a function for a place); everything else is shared. Kept under the name of what it lies on */
export function laid(g, key, to) {
	const all = (g.userData.laid ||= new Map());
	let q = all.get(key);
	if (q) return q;
	const p = g.attributes.position,
		a = new Float32Array(p.count * 3);
	to = to();
	for (let i = 0; i < p.count; i++) a.set(to(p.getX(i), p.getY(i), p.getZ(i)), i * 3);
	q = new THREE.BufferGeometry();
	for (const k in g.attributes) q.setAttribute(k, g.attributes[k]);
	q.setAttribute("position", new THREE.BufferAttribute(a, 3));
	if (to.bones) {
		const J = new Uint8Array(p.count * 4),
			W = new Uint8Array(p.count * 4);
		for (let i = 0; i < p.count; i++) to.bones(p.getX(i), p.getY(i), p.getZ(i), loads(g, i)).forEach(([b, w], k) => ((J[i * 4 + k] = b), (W[i * 4 + k] = Math.round(w * 255))));
		q.setAttribute("skinIndex", new THREE.BufferAttribute(J, 4));
		q.setAttribute("skinWeight", new THREE.BufferAttribute(W, 4, true));
	}
	q.setIndex(to.keep ? Array.from(g.index.array).filter((v, i, I) => to.keep(p, I, i - (i % 3))) : g.index);
	q.userData = g.userData;
	all.set(key, q);
	return q;
}
