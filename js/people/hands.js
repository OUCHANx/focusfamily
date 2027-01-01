/* Focusfamily — the hands: one small round hand of our own with five fingers, made of numbers. Every finger is a soft tube round a bent line, the palm a flat round body; they run into
   each other and are not sewn together. The same corners stand in several shapes (SHAPES), and the graphics chip goes from one to the other: so one mesh is enough for everybody, whatever they hold.
   Nothing here knows three.js; js/chibi.js makes the mesh. Places in the hand, metres from the wrist: [along the fingers, to the thumb, to the palm]. */
import {REST} from "./bones.js";
export const SHAPES = ["flat", "loose", "pen", "fist", "peace"];
/* fore, middle, ring, little finger: where it begins, how long, how thick at the root and at the tip */
const FINGERS = [
		[[0.0565, 0.0235, -0.0015], 0.05, 0.0084, 0.007],
		[[0.059, 0.008, -0.0025], 0.055, 0.0086, 0.0071],
		[[0.056, -0.0075, -0.002], 0.051, 0.0083, 0.0068],
		[[0.05, -0.022, 0], 0.041, 0.0075, 0.0061]
	],
	/* the three parts of a finger */
	PARTS = [0.46, 0.3, 0.24],
	/* how far the three joints of each finger are bent and how far it stands to the side (degrees); the thumb as four places: root, two joints, tip */
	BENT = {
		flat: {
			f: [[6, 9, 6, 3], [6, 10, 6, 0], [7, 10, 6, -3], [9, 10, 6, -9]],
			t: [[0.008, 0.012, 0.006], [0.028, 0.0285, 0.008], [0.045, 0.0375, 0.0085], [0.06, 0.042, 0.009]]
		},
		loose: {
			f: [[20, 28, 14, 2], [27, 36, 18, 0], [33, 42, 20, -2], [38, 46, 22, -5]],
			t: [[0.008, 0.011, 0.008], [0.029, 0.0245, 0.016], [0.046, 0.029, 0.022], [0.0605, 0.0275, 0.026]]
		},
		pen: {
			f: [[44, 42, 14, -4], [54, 58, 20, 0], [66, 76, 30, 0], [72, 78, 32, -2]],
			t: [[0.008, 0.011, 0.008], [0.026, 0.0265, 0.017], [0.041, 0.0325, 0.029], [0.053, 0.0285, 0.0375]]
		},
		fist: {
			f: [[72, 92, 55, 0], [74, 94, 55, 0], [76, 94, 55, 0], [78, 92, 55, 0]],
			t: [[0.008, 0.01, 0.009], [0.028, 0.0225, 0.021], [0.043, 0.019, 0.0315], [0.052, 0.0065, 0.036]]
		},
		peace: {
			f: [[2, 4, 3, 8], [2, 4, 3, -7], [74, 94, 50, 0], [76, 92, 50, 0]],
			t: [[0.008, 0.01, 0.009], [0.027, 0.019, 0.022], [0.041, 0.01, 0.032], [0.049, -0.003, 0.035]]
		}
	},
	THUMB = [0.0125, 0.0104, 0.0092, 0.0078],
	/* the palm from the sleeve to the knuckles: [along, half as wide, half as thick, middle to the palm] */
	PALM = [
		[-0.046, 0.0205, 0.0165, 0],
		[-0.02, 0.02, 0.0155, 0],
		[0.002, 0.0225, 0.0148, 0],
		[0.02, 0.0285, 0.0152, 0.0005],
		[0.038, 0.0318, 0.0142, 0],
		[0.052, 0.0315, 0.0112, -0.001],
		[0.0605, 0.0275, 0.0062, -0.0015]
	],
	ROUND = 7,
	WIDE = 9,
	RAD = Math.PI / 180;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
	add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k],
	unit = a => {
		const l = Math.hypot(...a) || 1;
		return a.map(v => v / l);
	},
	cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
	square = (a, u) => unit(add(a, u, -dot(a, u)));
/* the hand of the skeleton in the rest pose: along the fingers, to the thumb, to the palm (as in bones.js) */
const H = REST.hand,
	h0 = unit(add(REST.fing, REST.hand, -1)),
	n0 = square([-0.62, -0.78, 0.04], h0),
	t0 = unit(cross(h0, n0)),
	arm = unit(add(REST.hand, REST.fore, -1)),
	/* the lower arm, seen from the hand */
	ARM = [dot(arm, h0), dot(arm, t0), dot(arm, n0)];
/* one tube: places of its line, how thick, which way is up in its rings; ends round */
function tube(out, line, thick, up, sides, first, warm) {
	const n = line.length,
		way = line.slice(1).map((p, i) => unit(add(p, line[i], -1))),
		base = out.P.length;
	let s = null;
	for (let i = 0; i < n; i++) {
		const a = way[Math.max(0, i - 1)],
			b = way[Math.min(n - 2, i)],
			d = unit(add(a, b));
		/* the side of a ring comes from the ring before it: measured from outside it would turn over where a finger is bent more than a right angle, and the finger would be wrung like a cloth */
		s = square(s || cross(up, d), d);
		const m = cross(d, s),
			/* a joint stays as thick as it is, but no sharp corner stands out */
			wide = Math.min(1.13, 1 / Math.max(0.5, Math.sqrt((1 + dot(a, b)) / 2)));
		for (let k = 0; k < sides; k++) {
			const w = ((k + 0.5) / sides) * 2 * Math.PI,
				c = Math.cos(w),
				q = Math.sin(w);
			out.P.push(add(add(line[i], s, c * thick[i]), m, q * thick[i] * wide));
			/* between two fingers it is a little darker, the tips are rosy */
			if (first) out.C.push([warm[i] + (q > 0.4 ? 0.1 : 0), 1 - (Math.abs(c) > 0.6 ? 0.1 : 0) * (i < 4 ? 1 : 0.3) - (i < 1 ? 0.06 : 0)]);
		}
		if (i && first) for (let k = 0; k < sides; k++) quad(out.I, base + (i - 1) * sides, base + i * sides, k, sides);
	}
	out.P.push(add(line[n - 1], way[n - 2], thick[n - 1] * 0.62));
	if (first) {
		out.C.push([warm[n - 1], 1]);
		cap(out.I, base + (n - 1) * sides, sides, out.P.length - 1);
	}
}
const quad = (I, a, b, k, n) => {
		const j = (k + 1) % n;
		I.push(a + k, a + j, b + j, a + k, b + j, b + k);
	},
	cap = (I, a, n, top) => {
		for (let k = 0; k < n; k++) I.push(a + k, a + ((k + 1) % n), top);
	};
/* the right hand in one shape */
function shape(name, first) {
	const out = {P: [], C: [], I: []},
		{f, t} = BENT[name];
	/* the palm */
	PALM.forEach(([x, w, d, m], i) => {
		for (let k = 0; k < WIDE; k++) {
			const a = ((k + 0.5) / WIDE) * 2 * Math.PI,
				c = Math.cos(a),
				s = Math.sin(a),
				/* a rounded flat body, not an egg */
				side = Math.sign(c) * Math.abs(c) ** 0.8 * w,
				/* the knuckle of the little finger lies further back */
				back = x > 0 ? 0.011 * Math.max(0, Math.min(1, (-side - 0.004) / 0.024)) * (x / 0.06) : 0,
				p = [x - back, side, m + Math.sign(s) * Math.abs(s) ** 0.9 * d];
			if (x < 0) {
				/* in the sleeve it goes the way of the lower arm */
				p[1] += (ARM[1] / ARM[0]) * x;
				p[2] += (ARM[2] / ARM[0]) * x;
			}
			out.P.push(p);
			/* the wrist has the colour of the arm */
			if (first) out.C.push([(x < 0.01 ? 0 : s > 0.3 ? 0.3 : 0.06) + (i > 4 && s < 0 ? 0.16 : 0), x < -0.01 ? 0.86 : 1]);
		}
		if (i && first) for (let k = 0; k < WIDE; k++) quad(out.I, (i - 1) * WIDE, i * WIDE, k, WIDE);
	});
	out.P.push([0.0635, 0, -0.0015]);
	if (first) {
		out.C.push([0.1, 0.9]);
		cap(out.I, (PALM.length - 1) * WIDE, WIDE, out.P.length - 1);
	}
	/* the fingers */
	FINGERS.forEach(([root, long, r0, r1], i) => {
		const [a, b, c, side] = f[i].map(v => v * RAD),
			e = [Math.cos(side), Math.sin(side), 0],
			go = w => [e[0] * Math.cos(w), e[1] * Math.cos(w), Math.sin(w)],
			line = [add(root, e, -0.014), root];
		[a, a + b, a + b + c].forEach((w, k) => line.push(add(line.at(-1), go(w), long * PARTS[k] - (k === 2 ? r1 * 0.8 : 0))));
		line.push(add(line.at(-1), go(a + b + c), r1 * 0.52));
		tube(out, line, [r0 * 0.96, r0 * 1.03, (r0 * 2 + r1) / 3, (r0 + r1 * 2) / 3, r1, r1 * 0.68], [0, 0, -1], i < 3 ? ROUND : ROUND - 1, first, [0.1, 0.24, 0.12, 0.14, 0.42, 0.5]);
	});
	/* the thumb */
	{
		const end = unit(add(t[3], t[2], -1)),
			line = [add(t[0], unit(add(t[1], t[0], -1)), -0.006), t[0], t[1], t[2], t[3], add(t[3], end, THUMB[3] * 0.5)];
		tube(out, line, [0.0105, ...THUMB, THUMB[3] * 0.68], unit(cross(add(t[1], t[0], -1), [0.3, 0, 1])), ROUND, first, [0.1, 0.1, 0.12, 0.14, 0.4, 0.5]);
	}
	return out;
}
/* smooth normals; places that a piece shares are one corner, so nothing has to be joined */
function normals(P, I) {
	const N = P.map(() => [0, 0, 0]);
	for (let i = 0; i < I.length; i += 3) {
		const [a, b, c] = [I[i], I[i + 1], I[i + 2]],
			n = cross(add(P[b], P[a], -1), add(P[c], P[a], -1));
		for (const k of [a, b, c]) for (let e = 0; e < 3; e++) N[k][e] += n[e];
	}
	return N.map(unit);
}
/* both hands: {n corners, place / turn = one list of numbers a shape, index, uv [rosy, shade], bone [hand or lower arm of the side, 0..1 of the lower arm]} */
export function handMesh() {
	const all = SHAPES.map((s, i) => shape(s, !i)),
		{C, I} = all[0],
		m = C.length;
	/* the first triangle of a finger must look outwards */
	const flip = (() => {
		const P = all[0].P,
			N = normals(P, I),
			a = PALM.length * WIDE + 1;
		return dot(N[a + ROUND * 2], add(P[a + ROUND * 2], FINGERS[0][0], -1)) < 0;
	})();
	const own = [],
		index = [];
	for (let i = 0; i < I.length; i += 3) own.push(I[i], ...(flip ? [I[i + 2], I[i + 1]] : [I[i + 1], I[i + 2]]));
	/* along, thumb, palm is a left-handed frame: in the world the corners of a triangle of the right hand go round the other way */
	for (let i = 0; i < own.length; i += 3) index.push(own[i], own[i + 2], own[i + 1]);
	for (let i = 0; i < own.length; i += 3) index.push(own[i] + m, own[i + 1] + m, own[i + 2] + m);
	const world = (v, s) => [s * (h0[0] * v[0] + t0[0] * v[1] + n0[0] * v[2]), h0[1] * v[0] + t0[1] * v[1] + n0[1] * v[2], h0[2] * v[0] + t0[2] * v[1] + n0[2] * v[2]],
		place = [],
		turn = [];
	for (const {P} of all) {
		const N = normals(P, own),
			p = new Float32Array(m * 6),
			n = new Float32Array(m * 6);
		for (const [k, s] of [[0, 1], [1, -1]])
			for (let i = 0; i < m; i++) {
				const a = world(P[i], s),
					j = (k * m + i) * 3;
				p.set([a[0] + s * H[0], a[1] + H[1], a[2] + H[2]], j);
				n.set(world(N[i], s), j);
			}
		place.push(p);
		turn.push(n);
	}
	return {n: m * 2, place, turn, index, uv: [...C, ...C], bone: Array.from({length: m * 2}, (_, i) => [i < m ? "R" : "L", Math.max(0, Math.min(1, (0.004 - all[0].P[i % m][0]) / 0.022))])};
}
/* the word of a hand and how far its fingers are bent (js/people/bones.js) -> one number: from this shape to that one, and how far */
const no = Object.fromEntries(SHAPES.map((s, i) => [s, i]));
export function handShape(kind, curl, pen) {
	if (kind === "hand_peace") return no.peace * 9;
	if (pen && kind === "hand_grip") return no.pen * 9;
	const [a, b, k] = curl < 0.32 ? [no.flat, no.loose, (curl - 0.05) / 0.27] : [no.loose, no.fist, (curl - 0.32) / 0.98];
	return a * 8 + b + Math.max(0, Math.min(0.999, k));
}
/* the place of a corner in the shape its hand has now: `at` = the line of the person (the last cell keeps the two numbers) */
export const HAND_GLSL = cell => `
uniform highp sampler2D uHand;attribute float aHand;vec3 ffhP,ffhN;
void ffHand(){vec4 q=texelFetch(uBones,ivec2(${cell},int(aWho.x+.5)),0);float c=position.x>0.?q.y:q.z;int s=int(c),i=int(aHand+.5),a=s/8,b=s-a*8;float k=c-float(s);
ffhP=mix(texelFetch(uHand,ivec2(i,a*2),0).xyz,texelFetch(uHand,ivec2(i,b*2),0).xyz,k);ffhN=normalize(mix(texelFetch(uHand,ivec2(i,a*2+1),0).xyz,texelFetch(uHand,ivec2(i,b*2+1),0).xyz,k));}
`;
