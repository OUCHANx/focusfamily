/* Focusfamily — people of simple balls and tubes, only for the day on which assets/folk.glb does not arrive: the app starts, everybody sits and walks with the same bones, poses and colours. */
import * as THREE from "three";
import {M, wordsOf} from "./look.js";
import {REST, NO} from "./bones.js";
/* list: {g: geometry, zone: which of the three colours, at: (x, y, z) -> [[bone, weight] …]} -> one shape with the numbers the materials read at every corner */
function join(list) {
	const pos = [],
		nor = [],
		amount = [],
		bone = [],
		load = [],
		ix = [];
	for (const {g, zone = 0, at} of list) {
		const p = g.attributes.position,
			n = g.attributes.normal,
			from = pos.length / 3;
		for (let i = 0; i < p.count; i++) {
			const v = [p.getX(i), p.getY(i), p.getZ(i)],
				w = at(...v);
			pos.push(...v);
			nor.push(n.getX(i), n.getY(i), n.getZ(i));
			amount.push(zone === 0 ? 255 : 0, zone === 1 ? 255 : 0, zone === 2 ? 255 : 0, 204);
			for (let k = 0; k < 4; k++) {
				bone.push(w[k] ? NO[w[k][0]] : 0);
				load.push(w[k] ? Math.round(w[k][1] * 255) : 0);
			}
		}
		for (let i = 0; i < g.index.count; i++) ix.push(from + g.index.getX(i));
	}
	const out = new THREE.BufferGeometry();
	out.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
	out.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
	out.setAttribute("color", new THREE.BufferAttribute(new Uint8Array(amount), 4, true));
	out.setAttribute("skinIndex", new THREE.BufferAttribute(new Uint8Array(bone), 4));
	out.setAttribute("skinWeight", new THREE.BufferAttribute(new Uint8Array(load), 4, true));
	return out.setIndex(ix);
}
const ball = (x, y, z, n = 16) => new THREE.SphereGeometry(1, n, Math.round(n * 0.7)).scale(x, y, z),
	lathe = (list, n = 16) => new THREE.LatheGeometry(list.map(q => new THREE.Vector2(...q)), n),
	/* a tube from a to b, thicknesses r at equal distances */
	tube = (a, b, r, n = 10) => {
		const A = new THREE.Vector3(...a),
			B = new THREE.Vector3(...b),
			g = lathe([[0.0005, 0], ...r.map((v, i) => [v, i / (r.length - 1)]), [0.0005, 1]], n),
			d = B.clone().sub(A);
		g.scale(1, d.length(), 1);
		return g.applyMatrix4(new THREE.Matrix4().compose(A, new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(1, 1, 1)));
	},
	one = name => () => [[name, 1]],
	/* from one bone over to the next one, along the way between two joints */
	over = (a, b, from, to) => (x, y, z) => {
		const q = to.map((v, i) => v - from[i]),
			l = q[0] * q[0] + q[1] * q[1] + q[2] * q[2],
			t = Math.max(0, Math.min(1, ((x - from[0]) * q[0] + (y - from[1]) * q[1] + (z - from[2]) * q[2]) / l)),
			k = t * t * (3 - 2 * t);
		return [[a, 1 - k], [b, k]];
	},
	mir = v => [-v[0], v[1], v[2]],
	mid = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
export function plainParts() {
	const P = {m: M, fixed: [], pics: {}, fringe: null},
		add = (name, col, g, more = {}) => {
			Object.assign((P[name] = g).userData, {name, col, ...more});
			wordsOf(P, name);
		},
		both = f => ["R", "L"].flatMap(L => f(L, L === "R" ? v => v : mir));
	add("head", ["skin"], join([{g: ball(0.168, 0.185, 0.165, 28).translate(0, 1.36, 0.02), at: one("head")}, {g: tube([0, 1.1, 0.03], [0, 1.24, 0.03], [0.045, 0.042, 0.05]), at: over("chest", "neck", [0, 1.1, 0.03], [0, 1.17, 0.03])}]));
	/* a cap that leaves the face free, a fringe above the brows, the back of the head */
	const cap = low => {
		const g = new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI * low),
			p = g.attributes.position;
		for (let i = 0; i < p.count; i++) if (p.getZ(i) < 0.15 && p.getY(i) < 0.2) p.setY(i, 0.2 + (p.getY(i) - 0.2) * 0.08);
		g.scale(0.187, 0.205, 0.187).translate(0, 1.365, 0.026);
		g.computeVertexNormals();
		return {g, at: one("head")};
	};
	add("hair0", ["hair"], join([cap(0.62)]));
	add("hair1", ["hair"], join([cap(0.74)]));
	const trunk = (x, y) => {
			const k = Math.max(0, Math.min(1, (y - 0.68) / 0.24));
			return k < 0.5 ? [["hips", 1 - k * 2], ["spine", k * 2]] : [["spine", 2 - k * 2], ["chest", k * 2 - 1]];
		},
		top = (name, col, hem) =>
			add(
				name,
				col,
				join([
					{g: lathe([[0.001, 0.62], [0.128, 0.63], [0.122, 0.78], [0.118, 0.92], [0.126, 1.04], [0.075, 1.12], [0.046, 1.14], [0.001, 1.14]]).scale(1, 1, 0.78), at: trunk},
					...both((L, m) => {
						const a = m(REST.arm),
							f = m(REST.fore),
							h = m(REST.hand);
						return [
							{g: tube(mid(a, f, -0.12), f, [0.058, 0.056, 0.052]), zone: 1, at: one("arm" + L)},
							{g: tube(f, h, [0.052, 0.05, 0.047]), zone: 1, at: one("fore" + L)},
							{g: ball(0.052, 0.052, 0.052, 10).translate(...f), zone: 1, at: over("arm" + L, "fore" + L, mid(a, f, 0.9), mid(f, h, 0.1))}
						];
					})
				]),
				{hem}
			);
	top("top_blazer", ["cloth", "arms"], {y: 0.66, rx: 0.128, rz: 0.1, cz: 0});
	top("top_varsity", ["cloth", "arms"], {y: 0.66, rx: 0.128, rz: 0.1, cz: 0});
	const leg = (name, col, a, b) =>
		add(
			name,
			col,
			join(
				both((L, m) => {
					const l = m(REST.leg),
						s = m(REST.shin),
						f = m(REST.foot);
					return [
						{g: tube(mid(l, s, -0.08), s, a), at: one("leg" + L)},
						{g: tube(s, mid(s, f, 1.02), b), zone: name === "legs" ? 1 : 0, at: one("shin" + L)},
						{g: ball(a[2], a[2], a[2], 10).translate(...s), at: over("leg" + L, "shin" + L, mid(l, s, 0.9), mid(s, f, 0.1))}
					];
				}).concat(name === "legs" ? [] : [{g: ball(0.122, 0.07, 0.092).translate(0, 0.69, 0), at: one("hips")}])
			)
		);
	leg("pants", ["bottom"], [0.07, 0.066, 0.06], [0.06, 0.055, 0.055]);
	leg("legs", ["skin", "sock"], [0.058, 0.052, 0.045], [0.045, 0.044, 0.034]);
	add(
		"skirt_pleat",
		["bottom"],
		join([
			{
				g: lathe([[0.11, 0.74], [0.135, 0.66], [0.17, 0.54], [0.195, 0.42]], 20).scale(1, 1, 0.8),
				at: (x, y) => {
					const k = Math.max(0, Math.min(1, (0.7 - y) / 0.12)),
						s = Math.max(0, Math.min(1, 0.5 + x / 0.08));
					return [["hips", 1 - k], ["skirtR", k * s], ["skirtL", k * (1 - s)]];
				}
			}
		])
	);
	const shoe = both((L, m) => {
		const [x] = m(REST.foot);
		return [
			{g: ball(0.05, 0.05, 0.095, 12).translate(x, 0.05, -0.02), at: one("foot" + L)},
			{g: ball(0.053, 0.018, 0.1, 12).translate(x, 0.018, -0.02), zone: 1, at: one("foot" + L)}
		];
	});
	add("shoe_loafer", ["shoe", "shoeAcc"], join(shoe));
	add("shoe_sneaker", ["shoe", "shoeAcc"], join(shoe));
	add("hands", ["skin"], join(both((L, m) => [{g: tube(m(REST.hand), m(REST.fing), [0.026, 0.034, 0.03]), at: one("hand" + L)}, {g: ball(0.032, 0.03, 0.026, 10).translate(...m(mid(REST.fing, REST.tip, 0.3))), at: one("fing" + L)}])));
	return P;
}
