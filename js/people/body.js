/* Focusfamily — how a figure stands: from a pose (poses.js) to the places of its 11 joints. One calculation for my own figure, for the crowd and for people far away.
   Spaces and measures: docs/character/people.md. Nothing here draws. */
import * as THREE from "three";
import {M} from "./look.js";
const V = (...a) => new THREE.Vector3(...a),
	Q = () => new THREE.Quaternion(),
	F = () => new THREE.Matrix4(),
	ONE = V(1, 1, 1),
	soft = (a, b, x) => {
		const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
		return t * t * (3 - 2 * t);
	};
/* the joints in the order of the rows in Crowd: clothes on the chair, clothes on the upper body, head, arms, hands, legs, shoes */
export const SLOT = {body: 0, wear: 1, head: 2, armL: 3, armR: 4, handL: 5, handR: 6, legL: 7, legR: 8, shoeL: 9, shoeR: 10};
export const LIMBS = ["armL", "armR", "legL", "legR"];

const t = {e: new THREE.Euler(), q: Q(), q2: Q(), v: V(), w: V(), way: V(), out: V(), m: F(), m2: F(), up: V(), a: V(), b: V(), c: V()};
/* a frame of three axes: along u, e beside it */
function frame(m, u, e) {
	t.a.copy(u).normalize();
	t.b.copy(e).addScaledVector(t.a, -e.dot(t.a)).normalize();
	return m.makeBasis(t.a, t.b, t.c.crossVectors(t.a, t.b));
}
/* How an arm must stand so that its hand lies at a place: way = place seen from the shoulder, bend = how much the elbow gives. The arm grows or shrinks a little (→ long) */
const f1 = F(),
	f2 = F(),
	FRONT = V(0, 1, 0);
function reach(q, way, side, bend, out) {
	const [, hy, hz] = M.ff_hand,
		upper = -M.ff_elbow,
		lower = M.ff_elbow - hy,
		c = Math.cos(bend),
		n = Math.sin(bend);
	t.up.set(0, -upper - lower * c - hz * n, -lower * n + hz * c);
	const long = Math.min(1.3, Math.max(0.8, way.length() / t.up.length()));
	frame(f1, way, t.v.set(out[0] * side, out[1], out[2]));
	frame(f2, t.up, t.v.set(0, -upper, 0.001)).transpose();
	q.setFromRotationMatrix(f1.multiply(f2));
	return long;
}

/* the joints of one figure; the same object can be used again for every picture */
export function joints() {
	const J = {m: Array.from({length: 11}, F), inner: F(), limb: Object.fromEntries(LIMBS.map(k => [k, new THREE.Vector4(0, 0, 1, 0)])), hand: {L: "hand", R: "hand"}, elbow: {L: Q(), R: Q()}, sit: false};
	return J;
}
const ELBOW = [0.75, -0.45, 0.25];
/* p: a full pose (poseOf); wide: build of the body */
export function solve(J, p, wide = 1) {
	const sit = !!p.sit,
		fall = sit ? 0 : -M.ff_drop,
		hipY = M.ff_drop + M.ff_leg,
		[ax, ay, az] = p.at,
		W = J.m;
	J.sit = sit;
	t.w.set(wide, 1, 1 + (wide - 1) * 0.7);
	W[0].compose(t.v.set(ax, ay + fall, az), t.q.identity(), t.w);
	/* the upper body turns at the hip */
	J.inner.compose(t.v.set(ax, ay + fall + hipY, az), t.q.setFromEuler(t.e.set(...p.torso, "XYZ")), ONE).multiply(t.m.makeTranslation(0, -hipY, 0));
	if (p.puff) J.inner.scale(t.v.set(1 - p.puff * 0.5, 1 + p.puff, 1 - p.puff * 0.5));
	W[1].copy(J.inner).scale(t.w);
	const [hx, hy, hz] = M.ff_head;
	W[2].compose(t.v.set(hx, hy - 0.2, hz), t.q.setFromEuler(t.e.set(...p.head, "XYZ")), ONE).multiply(t.m.makeTranslation(0, 0.2, 0)).premultiply(J.inner);
	for (const L of ["L", "R"]) {
		const s = L === "R" ? 1 : -1,
			i = +(s > 0),
			goal = p["to" + L],
			arm = W[3 + i],
			hand = W[5 + i],
			bend = J.limb["arm" + L];
		t.way.set(s * M.ff_shoulder[0] * wide, M.ff_shoulder[1], M.ff_shoulder[2]);
		let b, twist, long;
		if (goal) {
			t.out.set(goal[0], goal[1], goal[2]).applyMatrix4(t.m.copy(J.inner).invert()).sub(t.way);
			b = goal[3] ?? 0.5;
			twist = 0;
			long = reach(t.q, t.out, s, b, goal[4] || ELBOW);
		} else {
			let rx, ry, rz;
			[rx, ry, rz, b = 0, twist = 0, long = 1] = p["arm" + L];
			t.q.setFromEuler(t.e.set(rx, s * ry, s * rz, "XYZ"));
		}
		arm.compose(t.way, t.q, ONE).premultiply(J.inner);
		bend.set(b, s * twist, long, M.ff_elbow);
		/* elbow, then the hand below it */
		hand.copy(arm)
			.multiply(t.m.compose(t.v.set(0, M.ff_elbow * long, 0), t.q.setFromAxisAngle(FRONT, s * twist).multiply(t.q2.setFromAxisAngle(t.w.set(1, 0, 0), b)), ONE));
		const back = J.elbow[L].setFromRotationMatrix(t.m2.extractRotation(hand)).invert(),
			w = p["wrist" + L];
		if (p["palm" + L]) t.q.copy(back).multiply(t.q2.setFromEuler(t.e.set(-Math.PI / 2, 0, s * 0.35, "ZXY")));
		else if (p["up" + L]) t.q.copy(back).multiply(t.q2.setFromEuler(t.e.set(0, 0, Math.PI + s * 0.12, "XYZ")));
		else if (w) t.q.setFromEuler(t.e.set(w[0], s * w[1], s * w[2], "XYZ"));
		else t.q.identity();
		hand.multiply(t.m.compose(t.v.set(0, (M.ff_hand[1] - M.ff_elbow) * long, M.ff_hand[2]), t.q, ONE));
		J.hand[L] = p["hand" + L];
		t.w.set(wide, 1, 1 + (wide - 1) * 0.7);
		/* legs hang from the floor plan of the body, not from the upper body: they stay when it leans */
		const [fwd, out, apart, knee = 0, far = 1] = p["leg" + L],
			leg = W[7 + i];
		leg.compose(t.v.set(ax + s * M.ff_hip * wide, sit ? hipY + 0.035 : M.ff_leg + ay, az + (sit ? 0.02 : 0)), t.q.setFromEuler(t.e.set(fwd, s * out, s * apart, "ZYX")), ONE);
		J.limb["leg" + L].set(knee, 0, far, M.ff_knee);
		/* soles stay level with the ground while somebody stands or sits */
		W[9 + i]
			.copy(leg)
			.multiply(t.m.makeRotationX(knee).setPosition(0, M.ff_knee * far, 0))
			.multiply(t.m2.makeRotationX(-(fwd + knee) * (p.flat ?? 1)).setPosition(0, (-M.ff_leg - M.ff_knee) * far, 0));
	}
	return J;
}
/* where a thing in the hand lies: u = the extras of its part. Pens and things that must not be spilled stand the same way whatever the arm does */
export function held(out, J, L, u) {
	const s = L === "R" ? 1 : -1,
		hand = J.m[SLOT["hand" + L]],
		g = u.ff_grip || [0, 0, 0, 0, 0, 0],
		f = u.ff_level;
	if (f) {
		t.v.set(0, -0.02, 0).applyMatrix4(hand).add(t.a.set(s * f[0], f[1], f[2]));
		return out.compose(t.v, t.q.setFromEuler(t.e.set(f[3], s * f[4], s * f[5], "XYZ")), ONE);
	}
	if (u.ff_pen) return out.compose(t.v.set(s * g[0], g[1], g[2]).applyMatrix4(hand), t.q.setFromEuler(t.e.set(0.62, 0, -0.42 * s, "XYZ")), ONE);
	return out.compose(t.v.set(s * g[0], g[1], g[2]), t.q.setFromEuler(t.e.set(g[3], s * g[4], s * g[5], "XYZ")), ONE).premultiply(hand);
}

/* ---------- shapes that change with what is worn or done. One copy per shape, the original stays ---------- */
const made = new WeakMap(),
	once = (g, key, f) => {
		let m = made.get(g);
		if (!m) made.set(g, (m = new Map()));
		if (!m.has(key)) m.set(key, f(g.clone()));
		return m.get(key);
	};
/* bows on two tails go down with the tails when a hat is worn (ff_tie) */
export const lowered = (g, d) =>
	once(g, "low" + d, c => {
		const p = c.getAttribute("position"),
			h = M.ff_kh;
		for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + Math.sign(p.getX(i)) * d[0] * h, p.getY(i) + d[1] * h, p.getZ(i) + d[2] * h);
		return c;
	});
/* a bib lies on whatever top is worn: its front moves out until nothing of the top (key: its name) looks through */
export const over = (g, top, key) =>
	once(g, "over" + key, c => {
		const p = c.getAttribute("position"),
			q = top.getAttribute("position"),
			ix = top.index,
			n = ix ? ix.count : q.count,
			at = i => (ix ? ix.getX(i) : i);
		let d = 0;
		for (let i = 0; i < p.count; i++) {
			const x = p.getX(i),
				y = p.getY(i),
				z = p.getZ(i);
			if (z > -0.08 || y < 0.56 || y > 0.7 || Math.abs(x) > 0.066) continue;
			for (let k = 0; k < n; k += 3) {
				const [a, b, e] = [at(k), at(k + 1), at(k + 2)];
				if (q.getZ(a) > -0.08) continue;
				const ux = q.getX(b) - q.getX(a),
					uy = q.getY(b) - q.getY(a),
					vx = q.getX(e) - q.getX(a),
					vy = q.getY(e) - q.getY(a),
					D = ux * vy - uy * vx;
				if (Math.abs(D) < 1e-9) continue;
				const wx = x - q.getX(a),
					wy = y - q.getY(a),
					s = (wx * vy - wy * vx) / D,
					t = (ux * wy - uy * wx) / D;
				if (s < 0 || t < 0 || s + t > 1) continue;
				d = Math.max(d, z - (q.getZ(a) + s * (q.getZ(b) - q.getZ(a)) + t * (q.getZ(e) - q.getZ(a))) + 0.004);
			}
		}
		d = Math.min(d, 0.04);
		for (let i = 0; i < p.count; i++) {
			const y = p.getY(i),
				up = Math.min(1, Math.max(0, (y - 0.515) / 0.04)) * Math.min(1, Math.max(0, (0.86 - y) / 0.12)) * Math.min(1, Math.max(0, (-0.04 - p.getZ(i)) / 0.05));
			p.setZ(i, p.getZ(i) - d * up);
		}
		c.userData = {...c.userData, over: d};
		return c;
	});
/* the other hand: turned round like in a mirror, with the outside still outside */
export const mirrored = g =>
	once(g, "mirror", c => {
		for (const n of ["position", "normal"]) {
			const a = c.getAttribute(n);
			for (let i = 0; i < a.count; i++) a.setX(i, -a.getX(i));
		}
		const ix = c.index || new THREE.BufferAttribute(Uint16Array.from({length: c.getAttribute("position").count}, (_, i) => i), 1);
		for (let i = 0; i < ix.count; i += 3) {
			const x = ix.getX(i);
			ix.setX(i, ix.getX(i + 1));
			ix.setX(i + 1, x);
		}
		return c.setIndex(ix);
	});
/* long hair of somebody who bends over a book hangs straight down, else its ends would go through the back of the chair (space of the head) */
export const hangs = g =>
	once(g, "hangs", c => {
		const p = c.getAttribute("position");
		for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) - 0.27 * Math.max(0, -0.2 - p.getY(i)) * soft(0, 0.12, p.getZ(i)));
		return c;
	});
/* does this hair reach the back of a chair? */
export const reaches = g => {
	if (!g.boundingBox) g.computeBoundingBox();
	return g.boundingBox.min.y < -0.45 && g.boundingBox.max.z > 0.2;
};
/* a skirt or the hem of a long coat on a chair: in front it lies on the thighs and falls over the knees, behind it lies on the seat */
export const onSeat = g =>
	once(g, "seat", c => {
		const p = c.getAttribute("position"),
			k = M.ff_k;
		for (let i = 0; i < p.count; i++) {
			const x = p.getX(i) / k,
				y = (p.getY(i) - M.ff_drop) / k,
				z = p.getZ(i) / k,
				d = Math.max(0, (0.505 - y) / 0.225); /* from here on down, in the measures as modelled */
			if (!(d > 0)) continue;
			const front = soft(-0.25, 0.55, -z / (Math.hypot(x, z) + 1e-6)),
				fy = 0.497 - 0.012 * d - 0.055 * soft(0.7, 1, d) - 0.03 * Math.min(1, Math.abs(x) / 0.19) * d,
				fz = z * (1 - d * 0.45) - 0.175 * d,
				by = 0.497 - (0.497 - 0.408) * soft(0, 0.5, d),
				bz = z * (1 - 0.12 * d);
			p.setXYZ(i, x * (1 - 0.1 * d * front) * k, (front * fy + (1 - front) * by) * k + M.ff_drop, (front * fz + (1 - front) * bz) * k);
		}
		c.computeVertexNormals();
		return c;
	});
/* does this top hang below the seat? (long coats, smocks) */
export const isLong = g => {
	if (!g.boundingBox) g.computeBoundingBox();
	return g.boundingBox.min.y < 0.5;
};
