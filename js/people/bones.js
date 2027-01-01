/* Focusfamily — the skeleton of the people: from a pose (words of poses.js) to one matrix for each bone. One calculation for my own figure, for the crowd and for people far away.
   Nothing here draws, nothing here knows three.js, and nothing is thrown away while it runs (a room of 60 people solves 60 poses a picture).
   Space of the person: metres, floor y = 0, looks to -z, +x is the RIGHT hand. The rest pose has no turns: a bone is a place only, so its matrix is (turn, place - turn * rest). */
export const BONES = ["hips", "spine", "chest", "neck", "head", "armR", "foreR", "handR", "fingR", "armL", "foreL", "handL", "fingL", "legR", "shinR", "footR", "legL", "shinL", "footL", "skirtR", "skirtL", "coat"];
export const NB = BONES.length,
	NO = Object.fromEntries(BONES.map((n, i) => [n, i]));
/* places of the joints in the rest pose; of arms and legs the right one */
export const REST = {
	hips: [0, 0.6715, 0],
	spine: [0, 0.8173, 0],
	chest: [0, 0.9307, 0],
	neck: [0, 1.1413, 0.0284],
	head: [0, 1.198, 0.0324],
	coat: [0, 0.7282, -0.081],
	arm: [0.1231, 1.0749, 0.0243],
	fore: [0.2373, 0.9104, 0.0284],
	hand: [0.358, 0.7606, 0.0203],
	fing: [0.4131, 0.716, 0.0122],
	tip: [0.4739, 0.6755, 0],
	leg: [0.0729, 0.6715, 0],
	shin: [0.081, 0.4001, 0.0122],
	foot: [0.0875, 0.0721, 0.0243],
	toe: [0.0891, 0.0154, -0.0972]
};
/* the head stands so much higher than in the files: a neck of a fifth of the head makes a student out of a child */
const NECK = 0.02;
/* where somebody sits: height of the hip joint, the seat is .505 high */
export const SEAT = {hip: 0.588};
/* how far a hand gives: to the palm or back, and to the side (radians) */
const WRIST = [1.15, 0.5];
/* curl of the fingers for every kind of hand; nothing said: a hand in a pocket */
const CURL = {hand: 0.32, hand_open: 0.05, hand_grip: 1.3, hand_peace: 0.1},
	DROOP = 0.3;

/* ---------- small tools: v = 3 numbers, m = 9 numbers, row by row; the first word is where the answer goes ---------- */
const F = n => new Float64Array(n),
	dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
	set = (o, x, y, z) => ((o[0] = x), (o[1] = y), (o[2] = z), o),
	copy = (o, a) => {
		for (let i = 0; i < a.length; i++) o[i] = a[i];
		return o;
	},
	sub = (o, a, b) => set(o, a[0] - b[0], a[1] - b[1], a[2] - b[2]),
	add = (o, a, b, k) => set(o, a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k),
	unit = o => {
		const l = 1 / (Math.sqrt(dot(o, o)) || 1);
		o[0] *= l;
		o[1] *= l;
		o[2] *= l;
		return o;
	},
	cross = (o, a, b) => set(o, a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]),
	/* the part of a that stands square to the unit way u */
	square = (o, a, u) => unit(add(o, a, u, -dot(a, u))),
	mv = (o, m, v) => {
		const x = v[0],
			y = v[1],
			z = v[2];
		return set(o, m[0] * x + m[1] * y + m[2] * z, m[3] * x + m[4] * y + m[5] * z, m[6] * x + m[7] * y + m[8] * z);
	},
	/* o must be neither a nor b */
	mm = (o, a, b) => {
		for (let i = 0; i < 9; i += 3) {
			const x = a[i],
				y = a[i + 1],
				z = a[i + 2];
			o[i] = x * b[0] + y * b[3] + z * b[6];
			o[i + 1] = x * b[1] + y * b[4] + z * b[7];
			o[i + 2] = x * b[2] + y * b[5] + z * b[8];
		}
		return o;
	},
	/* turns in the order x, y, z as three.js does it */
	euler = (o, x, y, z) => {
		const a = Math.cos(x),
			b = Math.sin(x),
			c = Math.cos(y),
			d = Math.sin(y),
			e = Math.cos(z),
			f = Math.sin(z);
		o[0] = c * e;
		o[1] = -c * f;
		o[2] = d;
		o[3] = a * f + b * e * d;
		o[4] = a * e - b * f * d;
		o[5] = -b * c;
		o[6] = b * f - a * e * d;
		o[7] = b * e + a * f * d;
		o[8] = a * c;
		return o;
	},
	/* the turn a about the unit way u */
	about = (o, u, a) => {
		const c = Math.cos(a),
			s = Math.sin(a),
			t = 1 - c,
			x = u[0],
			y = u[1],
			z = u[2];
		o[0] = t * x * x + c;
		o[1] = t * x * y - s * z;
		o[2] = t * x * z + s * y;
		o[3] = t * x * y + s * z;
		o[4] = t * y * y + c;
		o[5] = t * y * z - s * x;
		o[6] = t * x * z - s * y;
		o[7] = t * y * z + s * x;
		o[8] = t * z * z + c;
		return o;
	},
	/* the shortest turn from the unit way a to b */
	swing = (o, a, b) => {
		const x = a[1] * b[2] - a[2] * b[1],
			y = a[2] * b[0] - a[0] * b[2],
			z = a[0] * b[1] - a[1] * b[0],
			c = dot(a, b),
			k = 1 / Math.max(1e-4, 1 + c);
		o[0] = c + k * x * x;
		o[1] = k * x * y - z;
		o[2] = k * x * z + y;
		o[3] = k * x * y + z;
		o[4] = c + k * y * y;
		o[5] = k * y * z - x;
		o[6] = k * x * z - y;
		o[7] = k * y * z + x;
		o[8] = c + k * z * z;
		return o;
	},
	soft = (a, b, x) => {
		const t = x <= a ? 0 : x >= b ? 1 : (x - a) / (b - a);
		return t * t * (3 - 2 * t);
	};
/* the turn that brings the pair of square ways (u0, n0) to (u, n) */
const fa_ = F(9),
	fb_ = F(9),
	c3 = F(3);
const bring = (o, u0, n0, u, n) => {
	cross(c3, u0, n0);
	copy(fa_, u0);
	for (let i = 0; i < 3; i++) {
		fa_[3 + i] = n0[i];
		fa_[6 + i] = c3[i];
	}
	cross(c3, u, n);
	for (let i = 0; i < 3; i++) {
		fb_[i * 3] = u[i];
		fb_[i * 3 + 1] = n[i];
		fb_[i * 3 + 2] = c3[i];
	}
	return mm(o, fb_, fa_);
};

/* ---------- measures of an arm in the rest pose, for both sides ---------- */
const side = s => {
	const q = v => Float64Array.of(v[0] * s, v[1], v[2]),
		A0 = sub(F(3), q(REST.fore), q(REST.arm)),
		F0 = sub(F(3), q(REST.hand), q(REST.fore)),
		H0 = sub(F(3), q(REST.fing), q(REST.hand)),
		a0 = unit(A0.slice()),
		f0 = unit(F0.slice()),
		h0 = unit(H0.slice()),
		/* the palm looks to the body and a little down, the thumb to the front */
		n0 = square(F(3), q([-0.62, -0.78, 0.04]), h0),
		front = [0, 0, -1];
	return {
		s,
		A0,
		F0,
		H0,
		a0,
		f0,
		h0,
		n0,
		/* the axis round which fingers close, and the way the elbow gives in the rest pose */
		k0: cross(F(3), h0, n0),
		e0: square(F(3), front, a0),
		g0: square(F(3), front, f0),
		/* to the side of the thumb */
		t0: unit(q(cross(F(3), unit([0.0551, -0.0446, -0.0081]), square(F(3), [-0.62, -0.78, 0.04], unit([0.0551, -0.0446, -0.0081]))))),
		/* the lower arm of a hand that is not bent */
		nf: square(F(3), n0, f0),
		arm: q(REST.arm),
		fore: q(REST.fore),
		hand: q(REST.hand),
		fing: q(REST.fing),
		leg: q(REST.leg),
		shin: q(REST.shin),
		foot: q(REST.foot),
		K0: sub(F(3), q(REST.shin), q(REST.leg)),
		S0: sub(F(3), q(REST.foot), q(REST.shin))
	};
};
const SIDE = {R: side(1), L: side(-1)},
	UP = Math.sqrt(dot(SIDE.R.A0, SIDE.R.A0)),
	LOW = Math.sqrt(dot(SIDE.R.F0, SIDE.R.F0)),
	/* from the wrist to the middle of the palm: the place that the word toR means */
	PALM = 0.054,
	ELBOW = [0.75, -0.45, 0.25];
const KEYS = Object.fromEntries(
	["R", "L"].map(L => [L, Object.fromEntries(["to", "go", "arm", "fore", "hand", "fing", "wrist", "curl", "palm", "up", "leg", "shin", "foot", "skirt", "toe"].map(n => [n, n + L]))])
);

/* what is kept of a person: J.m = the matrices, J.X / J.R = place and turn of every joint, J.hand = the kind of each hand, J.curl = how far its fingers are bent (js/people/hands.js); J.skirt (from outside): arms that hang keep clear of a skirt */
export const joints = () => ({m: new Float32Array(NB * 12), X: Object.fromEntries(BONES.map(n => [n, F(3)])), R: Object.fromEntries(BONES.map(n => [n, F(9)])), hand: {R: "hand", L: "hand"}, curl: {R: 0.32, L: 0.32}, sit: false, pen: false, skirt: false});

/* matrix of a bone: (turn * thick, place - turn * thick * rest). Thick: [x, y, z] along the axes, or a number: round the unit way u */
const put = (out, n, m, x, rest, tx, ty, tz) => {
	const o = NO[n] * 12;
	for (let i = 0; i < 3; i++) {
		const a = m[i * 3] * tx,
			b = m[i * 3 + 1] * ty,
			c = m[i * 3 + 2] * tz;
		out[o + i * 4] = a;
		out[o + i * 4 + 1] = b;
		out[o + i * 4 + 2] = c;
		out[o + i * 4 + 3] = x[i] - a * rest[0] - b * rest[1] - c * rest[2];
	}
};
/* an arm is made thicker round itself, never longer: turn * (w + (1 - w) u uT) */
const round = (out, n, m, x, rest, w, u) => {
	const o = NO[n] * 12;
	for (let i = 0; i < 3; i++) {
		const k = (1 - w) * (m[i * 3] * u[0] + m[i * 3 + 1] * u[1] + m[i * 3 + 2] * u[2]),
			a = m[i * 3] * w + k * u[0],
			b = m[i * 3 + 1] * w + k * u[1],
			c = m[i * 3 + 2] * w + k * u[2];
		out[o + i * 4] = a;
		out[o + i * 4 + 1] = b;
		out[o + i * 4 + 2] = c;
		out[o + i * 4 + 3] = x[i] - a * rest[0] - b * rest[1] - c * rest[2];
	}
};

/* ---------- the skirt and the hem of a jacket (values of the clothes maker) ---------- */
const CLOTH = {
	/* on a chair: share of the thigh's turn, how thick across, along and up, how far down (less than 0: up, so that the cloth lies over the thigh) */
	seat: [0.985, 0.9, 1.07, 0.56, -0.0255],
	/* standing: how far the cloth goes with a thigh that swings to the front, to the back; the last one: how much more of a thigh that is lifted high (a run), so that it stays covered */
	swing: [0.55, 0.42, 0.4],
	/* on a chair: how far the front of the hem turns up over a skirt. Over trousers it stays with the hips: look.js (LAP) lays it down on the thighs */
	coat: [1.05, 0]
};

const T = {e: F(9), a: F(9), b: F(9), c: F(9), v: F(3), w: F(3), u: F(3), d: F(3), p: F(3), h: F(3), n: F(3), q: F(3), g: F(3), Ra: F(9), Rf: F(9), Rw: F(9), xa: F(3), ua: F(3), fa: F(3)},
	/* the other way to hold an arm, while one pose goes over into the next */
	O = {ua: F(3), fa: F(3), Rw: F(9)};

/* an arm given as angles -> ways of upper and lower arm, turn of the hand */
function byAngles(o, q, Rc, arm, wrist, skirt) {
	const s = q.s,
		b = arm[3] || 0,
		tw = arm[4] || 0;
	const out = skirt ? 0.15 * skirt * Math.max(0, 1 - Math.abs(arm[0]) / 0.9) * Math.max(0, 1 - b) : 0;
	mm(T.a, Rc, euler(T.e, arm[0], s * (arm[1] || 0), s * ((arm[2] || 0) + out)));
	set(o.ua, -T.a[1], -T.a[4], -T.a[7]);
	set(T.d, -T.a[2], -T.a[5], -T.a[8]);
	const c = Math.cos(b),
		n = Math.sin(b);
	set(o.fa, o.ua[0] * c + T.d[0] * n, o.ua[1] * c + T.d[1] * n, o.ua[2] * c + T.d[2] * n);
	/* the lower arm as a hinge carries it, then the hand turned round it */
	cross(T.v, o.ua, T.d);
	cross(T.w, T.v, o.fa);
	bring(T.b, q.f0, q.g0, o.fa, T.w);
	if (wrist) {
		mm(T.c, T.b, about(T.e, q.f0, -s * tw));
		mm(o.Rw, T.c, euler(T.e, wrist[0], s * wrist[1], s * wrist[2]));
	} else mm(o.Rw, T.b, about(T.e, q.f0, -s * tw));
}
/* which way a hand at a place points and looks, when the pose does not say it: [way of the fingers, way of the palm], x = away from the body */
const AIM = {
	hand: [-0.12, -0.22, -1, -0.12, -1, 0],
	hand_open: [-0.2, 0.1, -1, -0.5, -0.8, 0],
	hand_grip: [-0.34, 0.12, -1, -1, 0, 0.2],
	hand_peace: [0.1, 1, 0, 0, 0, -1]
};
/* an arm given by a goal for the palm */
function byGoal(o, q, xa, goal, kind, flat, up) {
	const s = q.s,
		aim = goal[5] || (up ? AIM.hand_peace : AIM[kind] || AIM.hand);
	if (flat) {
		/* the hand lies on a table: it goes on in the way of the lower arm, a little to the inside */
		if (goal[5]) set(T.h, s * aim[0], 0, aim[2]);
		else {
			set(T.h, goal[0] - xa[0] - 0.12 * s, 0, goal[2] - xa[2]);
			unit(T.h);
			T.h[0] -= 0.2 * s;
		}
		unit(T.h);
		/* the back of the hand is a little higher than the fingers */
		T.h[1] = -0.02;
		unit(T.h);
		set(T.v, 0, -1, 0);
	} else {
		unit(set(T.h, s * aim[0], aim[1], aim[2]));
		set(T.v, s * aim[3], aim[4], aim[5]);
	}
	square(T.n, T.v, T.h);
	bring(o.Rw, q.h0, q.n0, T.h, T.n);
	/* shoulder, elbow and wrist make a triangle */
	set(T.w, goal[0] - T.h[0] * PALM, goal[1] - T.h[1] * PALM, goal[2] - T.h[2] * PALM);
	sub(T.d, T.w, xa);
	const far = Math.sqrt(dot(T.d, T.d)),
		D = Math.min(Math.max(far, 0.09), (UP + LOW) * 0.997),
		g = goal[4] || ELBOW,
		c = (UP * UP + D * D - LOW * LOW) / (2 * UP * D),
		h = Math.sqrt(Math.max(0, 1 - c * c));
	copy(T.u, T.d);
	unit(T.u);
	square(T.p, set(T.v, g[0] * s, g[1], g[2]), T.u);
	set(o.ua, T.u[0] * c + T.p[0] * h, T.u[1] * c + T.p[1] * h, T.u[2] * c + T.p[2] * h);
	for (let i = 0; i < 3; i++) o.fa[i] = T.u[i] * D - o.ua[i] * UP;
	unit(o.fa);
}

/* hips, back, neck and head. Standing the hips take part in a turn, on a chair they stay */
function trunk(p, X, R) {
	const sit = !!p.sit,
		{at, torso, head, hip} = p,
		v = T.v,
		k0 = sit ? 0.12 : 0.26,
		k1 = sit ? 0.48 : 0.38,
		k2 = 1 - k0 - k1,
		h0 = hip ? hip[0] : 0,
		h1 = hip ? hip[1] : 0,
		h2 = hip ? hip[2] : 0;
	set(X.hips, at[0], (sit ? SEAT.hip : REST.hips[1]) + at[1], at[2]);
	euler(R.hips, torso[0] * k0 + h0, torso[1] * k0 + h1, torso[2] * k0 + h2);
	/* the back takes back what the hips turn, so that the upper body does what torso says */
	mm(R.spine, R.hips, euler(T.e, torso[0] * k1 - h0 * 0.6, torso[1] * k1 - h1 * 0.6, torso[2] * k1 - h2 * 0.6));
	add(X.spine, X.hips, mv(v, R.hips, sub(v, REST.spine, REST.hips)), 1);
	mm(R.chest, R.spine, euler(T.e, torso[0] * k2 - h0 * 0.4, torso[1] * k2 - h1 * 0.4, torso[2] * k2 - h2 * 0.4));
	add(X.chest, X.spine, mv(v, R.spine, sub(v, REST.chest, REST.spine)), 1);
	mm(R.neck, R.chest, euler(T.e, head[0] * 0.4, head[1] * 0.35, head[2] * 0.4));
	add(X.neck, X.chest, mv(v, R.chest, sub(v, REST.neck, REST.chest)), 1);
	mm(R.head, R.neck, euler(T.e, head[0] * 0.6, head[1] * 0.65, head[2] * 0.6));
	sub(v, REST.head, REST.neck);
	v[1] += NECK;
	add(X.head, X.neck, mv(v, R.neck, v), 1);
}
const spare = joints();
/* where a place of the head (as it is in the rest pose, like the mouth [0, 1.234, -0.112]) is in this pose */
export function onHead(p, place) {
	trunk(p, spare.X, spare.R);
	return Array.from(add(T.w, spare.X.head, mv(T.v, spare.R.head, sub(T.v, place, REST.head)), 1));
}
/* the four numbers of a leg (legR/L of poses.js) that bring the ankle to a place; turned: how far the leg is turned out. For poses that are written down as places of the feet */
export function legTo(p, L, place, turned = 0) {
	const q = SIDE[L],
		s = q.s,
		v = T.v;
	trunk(p, spare.X, spare.R);
	sub(v, q.leg, REST.hips);
	const hip = add(T.w, spare.X.hips, p.sit ? v : mv(v, spare.R.hips, v), 1),
		d = sub(T.d, place, hip),
		far = Math.min(Math.sqrt(dot(d, d)), 0.5995),
		at = k => {
			mv(T.u, euler(T.e, k, 0, 0), q.S0);
			return add(T.u, T.u, q.K0, 1);
		};
	/* the knee: from straight to folded, until the length is right */
	let lo = -3,
		hi = 0;
	for (let i = 0; i < 26; i++) {
		const k = (lo + hi) / 2,
			u = at(k);
		if (dot(u, u) > far * far) hi = k;
		else lo = k;
	}
	const knee = (lo + hi) / 2;
	at(knee);
	/* sideways, then forwards */
	let apart = 0;
	const side = a => {
		euler(T.a, 0, s * turned, s * a);
		mv(T.p, T.a, T.u);
		return T.p[0] - d[0];
	};
	for (let i = 0; i < 8; i++) {
		const e = side(apart);
		apart -= (e * 0.001) / (side(apart + 0.001) - e);
	}
	side(apart);
	let fwd = Math.atan2(d[2], d[1]) - Math.atan2(T.p[2], T.p[1]);
	if (fwd > Math.PI) fwd -= 2 * Math.PI;
	if (fwd < -Math.PI) fwd += 2 * Math.PI;
	return [fwd, turned, apart, knee];
}

/* p: a full pose (poseOf); wide: build of the body; out: Float32Array(NB * 12), three rows of four for a bone (x' = row · (x, y, z, 1)); J: see joints() */
export function solve(p, wide = 1, out, J) {
	J ||= joints();
	/* an empty table may be given: it becomes one of joints() */
	if (!J.X || !J.X.hips) Object.assign(J, joints());
	out ||= J.m;
	const sit = !!p.sit,
		{X, R} = J,
		puff = p.puff || 0,
		deep = 1 + (wide - 1) * 0.7,
		v = T.v;
	J.sit = sit;
	J.pen = !!p.pen;
	trunk(p, X, R);
	put(out, "hips", R.hips, X.hips, REST.hips, wide, 1, deep);
	put(out, "spine", R.spine, X.spine, REST.spine, wide, 1, deep);
	put(out, "chest", R.chest, X.chest, REST.chest, wide * (1 + puff), 1 + puff, deep * (1 + puff * 2.5));
	put(out, "neck", R.neck, X.neck, REST.neck, 1, 1, 1);
	put(out, "head", R.head, X.head, REST.head, 1, 1, 1);
	const Rc = R.chest;
	for (let i = 0; i < 2; i++) {
		const L = i ? "L" : "R",
			K = KEYS[L],
			q = SIDE[L],
			s = q.s,
			goal = p[K.to],
			arm = p[K.arm],
			kind = p[K.hand],
			go = goal ? (arm ? p[K.go] ?? 1 : 1) : 0,
			xa = T.xa;
		J.hand[L] = kind;
		/* ---------- arms. First the shoulder at rest … ---------- */
		sub(v, q.arm, REST.chest);
		v[0] *= wide;
		add(xa, X.chest, mv(v, Rc, v), 1);
		if (goal && go > 0) {
			byGoal(T, q, xa, goal, kind, p[K.palm], p[K.up]);
			if (go < 1) {
				byAngles(O, q, Rc, arm, p[K.wrist], J.skirt);
				for (let e = 0; e < 3; e++) {
					T.ua[e] = O.ua[e] + (T.ua[e] - O.ua[e]) * go;
					T.fa[e] = O.fa[e] + (T.fa[e] - O.fa[e]) * go;
				}
				unit(T.ua);
				unit(T.fa);
				between(T.Rw, O.Rw, go);
			}
		} else byAngles(T, q, Rc, arm, p[K.wrist], J.skirt);
		/* … which rises when the arm goes up and comes to the front when it reaches there */
		{
			const u = T.ua,
				f = T.fa,
				up = u[0] * Rc[1] + u[1] * Rc[4] + u[2] * Rc[7],
				hand = f[0] * Rc[1] + f[1] * Rc[4] + f[2] * Rc[7],
				ahead = -((u[0] + f[0]) * Rc[2] + (u[1] + f[1]) * Rc[5] + (u[2] + f[2]) * Rc[8]) / 2,
				lift = soft(-0.75, 0.9, up) * 0.042 + soft(0.2, 1, hand) * soft(-0.9, 0.2, up) * 0.012 + puff * 0.5,
				reach = soft(0.15, 1, ahead) * 0.026 - soft(0.1, 0.9, -ahead) * 0.012;
			set(v, -s * (soft(-0.4, 0.9, up) * 0.018 + soft(0.3, 1, ahead) * 0.006), lift, -reach);
			add(xa, xa, mv(v, Rc, v), 1);
			/* the hand stays where it was wanted: the triangle once more from the new shoulder */
			if (goal && go > 0) {
				if (go >= 1) byGoal(T, q, xa, goal, kind, p[K.palm], p[K.up]);
			}
		}
		const ua = T.ua,
			fa = T.fa,
			Ra = R[K.arm],
			Rf = R[K.fore],
			Rw = R[K.hand];
		copy(Rw, T.Rw);
		/* ---------- the wrist gives only as far as a wrist does ---------- */
		{
			/* the lower arm, seen from the hand: along it, to its palm, to its side */
			mv(T.h, Rw, q.f0);
			mv(T.n, Rw, q.nf);
			cross(T.q, T.h, T.n);
			const along = dot(fa, T.h),
				bend = Math.atan2(-dot(fa, T.n), along),
				dev = Math.asin(Math.max(-1, Math.min(1, dot(fa, T.q)))),
				b = Math.max(-WRIST[0], Math.min(WRIST[0], bend)),
				d = Math.max(-WRIST[1], Math.min(WRIST[1], dev));
			if (b !== bend || d !== dev) {
				/* the way the lower arm may have in the hand, and the hand turned until it has it */
				const cd = Math.cos(d);
				for (let e = 0; e < 3; e++) T.g[e] = T.h[e] * Math.cos(b) * cd - T.n[e] * Math.sin(b) * cd + T.q[e] * Math.sin(d);
				unit(T.g);
				mm(T.a, swing(T.b, T.g, fa), Rw);
				copy(Rw, T.a);
			}
		}
		/* ---------- upper and lower arm turn as little as they can; what the hand is turned round the arm is shared by shoulder, elbow and wrist, so that no sleeve is wrung ---------- */
		mv(v, Rc, q.a0);
		mm(Ra, swing(T.b, v, ua), Rc);
		mv(v, Ra, q.f0);
		mm(Rf, swing(T.b, v, fa), Ra);
		mv(v, Rw, q.f0);
		mm(T.a, swing(T.b, v, fa), Rw);
		mv(T.h, Rf, q.nf);
		mv(T.n, T.a, q.nf);
		cross(v, T.h, T.n);
		const roll = Math.atan2(dot(v, fa), dot(T.h, T.n));
		J["roll" + L] = roll;
		copy(T.a, Ra);
		mm(Ra, about(T.b, ua, roll * 0.3), T.a);
		copy(T.a, Rf);
		mm(Rf, about(T.b, fa, roll * 0.68), T.a);
		const xe = X[K.fore],
			xw = X[K.hand],
			w = 1 + (wide - 1) * 0.6;
		copy(X[K.arm], xa);
		add(xe, xa, mv(v, Ra, q.A0), 1);
		add(xw, xe, mv(v, Rf, q.F0), 1);
		round(out, K.arm, Ra, xa, q.arm, w, q.a0);
		round(out, K.fore, Rf, xe, q.fore, w, q.f0);
		put(out, K.hand, Rw, xw, q.hand, 1, 1, 1);
		const curl = (J.curl[L] = p[K.curl] ?? CURL[kind] ?? 0.5);
		mm(R[K.fing], Rw, about(T.b, q.k0, curl - DROOP));
		add(X[K.fing], xw, mv(v, Rw, q.H0), 1);
		put(out, K.fing, R[K.fing], X[K.fing], q.fing, 1, 1, 1);
		if (!kind) {
			/* a hand in a pocket is not drawn: it shrinks into the cuff */
			for (const n of [NO[K.hand] * 12, NO[K.fing] * 12])
				for (let e = 0; e < 3; e++) {
					out[n + e * 4] = out[n + e * 4 + 1] = out[n + e * 4 + 2] = 0;
					out[n + e * 4 + 3] = xw[e] - T.fa[e] * 0.012;
				}
		}
		/* ---------- legs: they stand below the hips and do not lean with them ---------- */
		const leg = p[K.leg],
			fwd = leg[0],
			knee = leg[3] || 0,
			Rl = R[K.leg],
			Rk = R[K.shin],
			Rt = R[K.foot],
			xl = X[K.leg];
		sub(v, q.leg, REST.hips);
		v[0] *= wide;
		add(xl, X.hips, sit ? v : mv(v, R.hips, v), 1);
		euler(Rl, fwd, s * leg[1], s * leg[2]);
		mm(Rk, Rl, euler(T.e, knee, 0, 0));
		add(X[K.shin], xl, mv(v, Rl, q.K0), 1);
		add(X[K.foot], X[K.shin], mv(v, Rk, q.S0), 1);
		put(out, K.leg, Rl, xl, q.leg, wide, 1, deep);
		put(out, K.shin, Rk, X[K.shin], q.shin, wide, 1, deep);
		const flat = p.flat ?? 1;
		if (flat === 0) mm(Rt, Rk, euler(T.e, p[K.toe] || 0, 0, 0));
		else {
			/* the sole is level and looks where the shin looks; flat < 1: it goes a little with the leg; toe: turned up (+) or the heel lifted (-) */
			const l = 1 / (Math.hypot(Rk[2], Rk[8]) || 1),
				tip = (1 - flat) * Math.asin(Math.max(-1, Math.min(1, -Rk[5]))) + (p[K.toe] || 0),
				c = Rk[8] * l,
				n = Rk[2] * l,
				ct = Math.cos(tip),
				st = Math.sin(tip);
			Rt[0] = c;
			Rt[1] = n * st;
			Rt[2] = n * ct;
			Rt[3] = 0;
			Rt[4] = ct;
			Rt[5] = -st;
			Rt[6] = -n;
			Rt[7] = c * st;
			Rt[8] = c * ct;
		}
		put(out, K.foot, Rt, X[K.foot], q.foot, 1, 1, 1);
		/* ---------- the skirt goes with the thigh; on a chair it lies flat round it ---------- */
		const Rs = R[K.skirt];
		if (sit) {
			const [a, tx, ty, tz, up] = CLOTH.seat;
			euler(Rs, fwd * a, 0, 0);
			mv(v, Rs, set(v, 0, 0, up));
			add(X[K.skirt], xl, v, 1);
			mm(T.a, Rs, euler(T.e, 0, 0, s * leg[2] * 0.5));
			put(out, K.skirt, T.a, X[K.skirt], q.leg, tx * wide, ty, tz);
		} else {
			mm(Rs, R.hips, euler(T.e, fwd * (fwd > 0 ? CLOTH.swing[0] + CLOTH.swing[2] * Math.min(1, Math.max(0, (fwd - 0.4) / 0.4)) : CLOTH.swing[1]), 0, s * leg[2] * 0.5));
			copy(X[K.skirt], xl);
			put(out, K.skirt, Rs, xl, q.leg, wide, 1, deep);
		}
	}
	mm(R.coat, R.hips, euler(T.e, sit ? CLOTH.coat[J.skirt ? 0 : 1] : 0, 0, 0));
	add(X.coat, X.hips, mv(v, R.hips, sub(v, REST.coat, REST.hips)), 1);
	put(out, "coat", R.coat, X.coat, REST.coat, wide, 1, deep);
	return out;
}
/* ---------- things in the hand ---------- */
/* places in the hand, from the wrist: [along the fingers, to the palm, to the thumb]. FIST = the middle of what a closed hand holds, PINCH = where thumb and first finger meet round a pencil */
const FIST = [0.056, 0.026, 0.002],
	PINCH = [0.0615, 0.038, 0.0205],
	/* the pencil from its tip up, the same way: through the fork of thumb and first finger; and how far below the fingers its tip is */
	PEN = [-0.45, -0.77, 0.45],
	TIP = 0.04;
const inHand = (o, q, w) => {
	for (let i = 0; i < 3; i++) o[i] = q.h0[i] * w[0] + q.n0[i] * w[1] + q.t0[i] * w[2];
	return o;
};
const penRest = Object.fromEntries(
	["R", "L"].map(L => {
		const a = unit(inHand(F(3), SIDE[L], PEN)),
			x = square(F(3), SIDE[L].h0, a),
			z = cross(F(3), x, a);
		return [L, {turn: Float64Array.of(x[0], a[0], z[0], x[1], a[1], z[1], x[2], a[2], z[2]), at: add(F(3), inHand(F(3), SIDE[L], PINCH), a, -TIP)}];
	})
);
/* where a thing in the hand lies: u = the extras of its part, as its maker wrote them: ff_pen (a pencil, from its tip up), ff_level [x, y, z, turn x, y, z] (stands upright whatever the arm does,
   seen from the closed hand), ff_grip [x, y, z, turn x, y, z] (lies in the hand: x to its back, y to the wrist, z to the little finger). x of the left hand is turned round.
   out: a Matrix4 (or anything with .elements) or a list of 12 numbers, three rows of four */
export function held(out, J, L, u) {
	const s = L === "R" ? 1 : -1,
		q = SIDE[L],
		hand = J.R["hand" + L],
		x = J.X["hand" + L],
		m = T.a,
		v = T.v,
		f = u.ff_level,
		g = u.ff_grip;
	if (f) {
		mv(v, hand, inHand(T.w, q, FIST));
		set(v, x[0] + v[0] + s * f[0], x[1] + v[1] + f[1], x[2] + v[2] + f[2]);
		euler(m, f[3], s * f[4], s * f[5]);
	} else if (u.ff_pen) {
		const pen = penRest[L];
		add(v, x, mv(v, hand, pen.at), 1);
		mm(m, hand, pen.turn);
	} else {
		/* the frame in which the old things were made: a hand that hangs down */
		for (let i = 0; i < 3; i++) {
			T.b[i * 3] = -s * q.n0[i];
			T.b[i * 3 + 1] = -q.h0[i];
			T.b[i * 3 + 2] = -q.t0[i];
		}
		mm(T.c, hand, T.b);
		mm(m, T.c, euler(T.e, g ? g[3] : 0, g ? s * g[4] : 0, g ? s * g[5] : 0));
		mv(v, hand, inHand(T.w, q, FIST));
		if (g) add(v, v, mv(T.w, T.c, set(T.w, s * g[0], g[1], g[2])), 1);
		add(v, x, v, 1);
	}
	const e = out.elements;
	for (let i = 0; i < 3; i++)
		if (e) {
			e[i] = m[i * 3];
			e[i + 4] = m[i * 3 + 1];
			e[i + 8] = m[i * 3 + 2];
			e[i + 12] = v[i];
		} else {
			out[i * 4] = m[i * 3];
			out[i * 4 + 1] = m[i * 3 + 1];
			out[i * 4 + 2] = m[i * 3 + 2];
			out[i * 4 + 3] = v[i];
		}
	if (e) {
		e[3] = e[7] = e[11] = 0;
		e[15] = 1;
	}
	return out;
}
/* for a hand that writes: from the middle of the palm to the tip of the pencil, when the hand looks as aim says ([way of the fingers, way of the palm], see AIM) */
export function penTip(aim) {
	const q = SIDE.R,
		h = unit(Float64Array.of(aim[0], aim[1], aim[2])),
		n = square(F(3), aim.slice(3), h),
		m = bring(F(9), q.h0, q.n0, h, n);
	return Array.from(add(F(3), mv(F(3), m, penRest.R.at), h, -PALM));
}
/* o becomes the turn between a (k = 0) and o (k = 1) */
function between(o, a, k) {
	for (let i = 0; i < 9; i++) o[i] = a[i] + (o[i] - a[i]) * k;
	/* three square unit columns again */
	const x = set(T.g, o[0], o[3], o[6]),
		y = set(T.h, o[1], o[4], o[7]);
	unit(x);
	square(T.n, y, x);
	cross(T.q, x, T.n);
	for (let i = 0; i < 3; i++) {
		o[i * 3] = x[i];
		o[i * 3 + 1] = T.n[i];
		o[i * 3 + 2] = T.q[i];
	}
}
