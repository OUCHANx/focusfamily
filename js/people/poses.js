/* Poses as numbers. Nothing here knows three.js: the app may copy the table. Every word and what its numbers mean: docs/character/people.md, "Poses".
   Radians and metres, for a person of 1.56 m (js/people/bones.js); +x is the RIGHT hand of the figure (it looks to -z), sideways numbers are the same for both sides (+ = away from the body) */
import {legTo} from "./bones.js";
export const REST = {
	at: [0, 0, 0],
	hip: [0, 0, 0],
	torso: [0, 0, 0],
	head: [0, 0, 0],
	armR: [-0.09, 0.5, 0.17, 0.24, -0.2],
	armL: [-0.09, 0.5, 0.17, 0.24, -0.2],
	legR: [0, -0.12, 0, 0],
	legL: [0, -0.12, 0, 0],
	toeR: 0,
	toeL: 0,
	handR: "hand",
	handL: "hand",
	wristR: null,
	wristL: null,
	palmR: 0,
	palmL: 0
};
/* a pose whose feet are given as places on the floor: feet = {R: [sideways, back +, turned out +], L: ...} */
const SOLE = 0.0721,
	stands = (feet, pose) => {
		const p = {...REST, ...pose};
		for (const L of ["R", "L"]) {
			const [x, z, out] = feet[L];
			pose["leg" + L] = legTo(p, L, [L === "R" ? x : -x, SOLE, z], -out);
		}
		return pose;
	};
/* the opening of a pocket at the side of a jacket: the elbow goes back and out, the lower arm comes to the front */
const POCKET = [0.1, 0.742, -0.06, 0, [0.85, -0.2, 0.75], [-0.45, -0.85, -0.3, -0.75, 0.3, 0.3]],
	/* a fist round the strap of a bag, in front of the shoulder */
	STRAP = [0.098, 0.985, -0.14, 0, [0.7, -0.75, 0.12], [-0.62, 0.5, -0.5, -0.1, 0.4, 1]],
	/* the same for a strap that goes across the breast */
	SLING = [0.056, 1.0, -0.15, 0, [0.7, -0.75, 0.12], [-0.72, 0.42, -0.42, -0.1, 0.4, 1]],
	/* an arm that just hangs: near to the body, the elbow a little soft */
	HANGS = [-0.05, 0.5, 0.2, 0.3, -0.2],
	/* a hand that rests on the middle of its own thigh, the fingers to the knee: on a chair, on a cushion. The cloth of a skirt lies higher there than trousers */
	LAP = [0.105, 0.6746, -0.215, 0, [0.8, -0.5, 0.45], [-0.14, 0, -1, 0, -1, 0]],
	KNEES = [0.105, 0.6975, -0.16, 0, [0.8, -0.5, 0.45], [-0.14, 0, -1, 0, -1, 0]],
	higher = (g, up) => [g[0], g[1] + up, ...g.slice(2)],
	left = g => [-g[0], ...g.slice(1)];

export const POSES = {
	/* ---------- standing ---------- */
	stand: stands({R: [0.082, 0.024, 0.12], L: [0.082, 0.024, 0.12]}, {}),
	/* weight on one leg, the other a little in front with a soft knee */
	easy: stands(
		{R: [0.068, 0.03, 0.1], L: [0.112, -0.05, 0.34]},
		{at: [0.026, -0.006, 0], hip: [0, 0.05, 0.075], torso: [0.01, 0.02, -0.03], head: [-0.01, 0.03, 0.07], armL: HANGS, armR: [-0.1, 0.5, 0.2, 0.22, -0.2]}
	),
	/* both hands in the pockets of a jacket or a hoodie */
	pockets: stands(
		{R: [0.118, -0.055, 0.36], L: [0.07, 0.03, 0.12]},
		{at: [-0.024, -0.006, 0], hip: [0, -0.05, -0.07], torso: [0.03, -0.03, 0.03], head: [-0.03, -0.03, -0.05], toR: POCKET, toL: left(POCKET), handR: null, handL: null}
	),
	onepocket: stands(
		{R: [0.07, 0.03, 0.1], L: [0.116, -0.05, 0.34]},
		{at: [0.026, -0.006, 0], hip: [0, 0.05, 0.07], torso: [0.01, 0.03, -0.03], head: [0, 0.06, 0.06], toR: POCKET, handR: null, armL: HANGS}
	),
	/* a hand on the hip */
	hip: stands(
		{R: [0.066, 0.03, 0.1], L: [0.12, -0.045, 0.38]},
		{at: [0.03, -0.007, 0], hip: [0, 0.03, 0.09], torso: [0.01, 0.02, -0.045], head: [0, -0.02, 0.09], toR: [0.172, 0.79, -0.06, 0, [1, 0.1, 0.55], [-0.25, -0.5, -0.8, -1, 0.1, 0.25]], handR: "hand", armL: HANGS}
	),
	/* hands together behind the back */
	behind: stands(
		{R: [0.108, -0.04, 0.26], L: [0.07, 0.03, 0.14]},
		{
			at: [-0.02, -0.004, 0],
			hip: [0, -0.03, -0.06],
			torso: [0.03, -0.02, 0.02],
			head: [-0.02, -0.03, -0.08],
			toR: [0.03, 0.725, 0.185, 0, [0.9, -0.2, 0.3], [-0.62, -0.78, 0.05, 0.1, 0.1, 1]],
			toL: [-0.012, 0.735, 0.2, 0, [0.9, -0.2, 0.3], [-0.78, -0.62, 0.05, 0.1, 0.1, 1]]
		}
	),
	/* one hand round the strap of a bag, the other one hangs */
	strap: stands(
		{R: [0.07, 0.03, 0.1], L: [0.112, -0.045, 0.32]},
		{at: [0.024, -0.005, 0], hip: [0, 0.04, 0.065], torso: [0, 0.02, -0.03], head: [-0.01, 0.03, 0.06], toR: STRAP, handR: "hand_grip", armL: HANGS}
	),
	/* one hand round a strap that goes across the breast, the other one before the bag at the left hip */
	sling: stands(
		{R: [0.07, 0.03, 0.1], L: [0.112, -0.045, 0.32]},
		{at: [0.024, -0.005, 0], hip: [0, 0.04, 0.065], torso: [0, 0.02, -0.03], head: [-0.01, 0.03, 0.06], toR: SLING, handR: "hand_grip", armL: [0.04, 0.4, 0.2, 0.36, -0.2]}
	),
	/* both hands round the straps of a rucksack */
	straps: stands(
		{R: [0.078, 0.028, 0.12], L: [0.09, -0.02, 0.22]},
		{at: [0.008, -0.002, 0], hip: [0, 0.02, 0.03], torso: [0.02, 0, -0.01], head: [-0.02, 0.02, 0.05], toR: STRAP, toL: left(STRAP), handR: "hand_grip", handL: "hand_grip"}
	),
	/* something held in front of the body */
	hold: stands(
		{R: [0.074, 0.028, 0.12], L: [0.104, -0.035, 0.28]},
		{at: [0.018, -0.003, 0], hip: [0, 0.03, 0.05], torso: [0, 0, -0.02], head: [-0.02, 0.04, 0.06], armR: [0.146, 0.413, 0.2, 1.903, -0.64], wristR: [-0.22, -0.06, -0.41], handR: "hand_grip", armL: HANGS}
	),
	/* a pencil or a brush between thumb and first finger, held up: its tip looks to the left and up */
	pencil: stands(
		{R: [0.074, 0.028, 0.12], L: [0.104, -0.035, 0.28]},
		{at: [0.018, -0.003, 0], hip: [0, 0.03, 0.05], torso: [0, 0, -0.02], head: [-0.02, 0.04, 0.06], toR: [0.075, 1.01, -0.205, 0, [0.7, -0.75, 0.12], [0.06, 0.81, -0.6, -0.67, 0.47, 0.57]], handR: "hand_grip", pen: 1, armL: HANGS}
	),
	/* a book held to the chest: both hands round its edges, the fingers on the cover */
	book: stands(
		{R: [0.07, 0.03, 0.1], L: [0.108, -0.045, 0.3]},
		{
			at: [0.022, -0.005, 0],
			hip: [0, 0.04, 0.06],
			torso: [0.015, 0.02, -0.025],
			head: [-0.01, 0.03, 0.08],
			toR: [0.102, 0.945, -0.17, 0, [0.12, -1, 0.35], [-0.734, -0.03, -0.679, -0.676, -0.095, 0.731]],
			toL: [-0.092, 0.96, -0.174, 0, [0.12, -1, 0.35], [-0.714, 0.22, -0.665, -0.69, 0.07, 0.72]],
			handR: "hand_open",
			handL: "hand_open",
			curlR: 0.34,
			curlL: 0.34
		}
	),
	/* peace */
	peace: stands(
		{R: [0.108, -0.04, 0.3], L: [0.072, 0.03, 0.14]},
		{at: [-0.02, -0.005, 0], hip: [0, -0.03, -0.06], torso: [0.02, 0, 0.04], head: [0, 0, -0.1], toR: [0.235, 1.165, -0.18, 0, [0.8, -0.7, 0.05]], handR: "hand_peace", upR: 1, armL: HANGS}
	),
	/* ---------- sitting: hips on the seat (.505), table top .777 ---------- */
	/* hands on the knees */
	seat: {sit: 1, torso: [0.0, 0, 0], head: [0, 0, 0.04], toR: LAP, toL: left(LAP), handR: "hand_open", handL: "hand_open", curlR: 0.2, curlL: 0.2, palmR: 1, palmL: 1}
};
/* how somebody stands who waits. The same person always stands the same way: seed = their id (any text or number), wears = {hold: true or the name of its pose, bag: true or "one" (its strap goes across the breast), back: something hangs on the back, no hands there, skirt, pocket: the top has pockets where the hands go in, long: a coat, too wide for a hand on the hip} */
export function restOf(seed, {hold = false, bag = false, back = false, skirt = false, pocket = false, long = false} = {}) {
	if (hold) return hold === true ? "hold" : hold;
	const free = ["easy", ...(back ? [] : ["behind"]), ...(long ? [] : ["hip"])],
		list = bag === "one" ? ["sling"] : bag ? ["strap", "straps", "easy"] : pocket && !skirt ? ["pockets", "onepocket", ...free] : free;
	let h = 2166136261;
	for (const c of String(seed ?? "")) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
	return list[((h ^ (h >>> 13)) >>> 0) % list.length];
}
/* what is carried stays in the arms, also while walking: p = the pose of a step, rest = the name that restOf gave; waves: the left hand waves, the right one goes on holding */
export function carry(p, rest, waves = false) {
	const h = /^(hold|pencil|book)$/.test(rest) ? poseOf(rest) : null;
	/* a bag at the left hip: that arm swings only before it */
	if (rest === "sling" && !waves) p.armL = [Math.max(-0.02, p.armL[0]), ...p.armL.slice(1)];
	if (h) for (const L of rest === "book" && !waves ? ["R", "L"] : ["R"]) for (const n of ["arm", "wrist", "hand", "curl", "to"]) p[n + L] = h[n + L];
	if (h?.pen) p.pen = 1;
	/* whoever walks leans to the front: a book stays clear of the breast */
	if (h && rest === "book" && !waves) for (const n of ["toR", "toL"]) p[n] = [h[n][0], h[n][1], h[n][2] - 0.012, ...h[n].slice(3)];
	return p;
}
/* the soles of whoever sits on a chair stand this high, on the bar of the chair (js/chairs.js) */
export const FOOT = 0.185;
/* legs of whoever sits: thighs level, knees over the edge of the seat, the feet a little back, soles level at FOOT */
const down = (L, x, z, out) => legTo({...REST, sit: 1}, L, [L === "R" ? x : -x, FOOT + SOLE, z], -out);
export const SITTING = {legR: down("R", 0.08, -0.182, 0.03), legL: down("L", 0.08, -0.166, 0.05), toeR: 0, toeL: 0, flat: 1};
/* whoever sits on a flat cushion on the floor (the room with straw mats): on their knees, the feet below, as one sits at a low table. up: the hips lie higher than on a chair, on the heels */
export const FLOOR = {legR: [1.2, -0.05, 0.05, -2.72], legL: [1.2, -0.05, 0.05, -2.72], toeR: -1.32, toeL: -1.32, flat: 0};
export const HEELS = 0.06;
Object.assign(POSES, {
	/* one hand writes, the other holds the page; eyes and head go to the page */
	write: {sit: 1},
	/* both hands on the table, looks up */
	listen: {sit: 1},
	/* on a cushion on the floor without a table: hands on the thighs */
	floor: {...POSES.seat, ...FLOOR, at: [0, HEELS, 0], toR: KNEES, toL: left(KNEES)}
});
/* the same two in a skirt and in a coat that lies on the lap: makeAvatar() of js/chibi.js takes them by itself */
for (const [n, up] of [
	["seat_skirt", 0.0134],
	["floor_skirt", 0.0275],
	["seat_coat", 0.02],
	["floor_coat", 0.036]
]) {
	const of = POSES[n.split("_")[0]];
	POSES[n] = {...of, toR: higher(of.toR, up), toL: higher(of.toL, up)};
}

/* whoever sits on a bench out of doors: one foot swings a little, then the other. p: the pose, gets its legs here; floor: how high the ground lies for a person of size 1; t: where the swing is (radians).
   Small and tall people have their feet on the ground, never in it */
const BENCH = {...REST, sit: 1};
export function dangle(p, floor, t) {
	for (const [L, side, w] of [
		["R", 1, Math.sin(t)],
		["L", -1, -Math.sin(t)]
	]) {
		const up = Math.max(0, w);
		p["leg" + L] = legTo(BENCH, L, [side * 0.086, floor + SOLE + 0.004 + 0.034 * up, -0.276 - 0.052 * w], -0.06);
		p["toe" + L] = 0.24 * up;
	}
	return p;
}

/* ---------- walking ---------- */
/* ph runs 2π for two steps; speed 0..1. A step is about .36 m long, so ph = way * 2π / .72. The foot on the floor goes back exactly as fast as the person goes on */
const STEP = 0.72,
	DUTY = 0.6,
	BALL = 0.168,
	HEEL = 0.058,
	/* the part of its round that a foot is on the floor */
	dutyOf = run => DUTY - 0.25 * run,
	soft = k => ((k = Math.max(0, Math.min(1, k))), k * k * (3 - 2 * k));
/* who goes faster takes longer steps and runs: two steps are then up to RUN metres long, both feet are in the air for a moment and the free one swings high behind.
   v: metres a second of a person of 1.56 m (whoever is drawn larger covers the ground faster: divide by their size) -> [how far ph goes in a second, how much of it is running (0..1)] */
const RUN = 1.5;
export const gait = v => {
	const two = Math.max(STEP, Math.min(RUN, STEP + (v - 1.2) * 0.33));
	return [(v / two) * 2 * Math.PI, (two - STEP) / (RUN - STEP)];
};
/* place of the ankle and tip of the foot at the part u (0..1) of its round: first on the floor, then through the air */
function foot(u, speed, run = 0) {
	const DUTY = dutyOf(run),
		reach = ((STEP + (RUN - STEP) * run) * DUTY) / 2,
		off = 0.45 + 0.3 * run;
	let z, y, tip;
	if (u < DUTY) {
		const s = u / DUTY;
		z = -reach + 2 * reach * s;
		/* the heel comes first, the ball leaves last */
		tip = 0.2 * (1 - soft(s / 0.2)) - off * soft((s - 0.62) / 0.38) ** 1.4;
	} else {
		const s = (u - DUTY) / (1 - DUTY),
			a = s * s,
			b = a * s,
			slope = 2 * reach * ((1 - DUTY) / DUTY);
		/* leaves and meets the floor as fast as the floor goes by */
		z = reach * (2 * b - 3 * a + 1) + slope * (b - 2 * a + s) - reach * (3 * a - 2 * b) + slope * (b - a);
		tip = -off + (0.2 + off) * soft(s * 1.6);
	}
	tip *= speed;
	z *= speed;
	/* turns round the ball while the heel is up, round the heel while the tip is up */
	const c = Math.cos(tip),
		n = Math.sin(tip);
	if (tip < 0) {
		y = SOLE * c - BALL * n;
		z += BALL * (c - 1) + SOLE * n;
	} else {
		y = SOLE * c + HEEL * n;
		z += HEEL * (1 - c) + SOLE * n;
	}
	if (u >= DUTY) y += Math.sin(((u - DUTY) / (1 - DUTY)) * Math.PI) * (0.022 + 0.15 * run) * speed;
	return [z, y, tip];
}
export function walk(ph, speed = 1, run = 0) {
	speed = Math.min(1, speed);
	const s = Math.sin(ph) * speed,
		c = Math.cos(ph),
		/* half way of the time on the floor is ph = π for the right foot */
		part = x => (((x / (2 * Math.PI) - 0.5 + dutyOf(run) / 2) % 1) + 1) % 1,
		R = foot(part(ph), speed, run),
		L = foot(part(ph + Math.PI), speed, run),
		swing = 0.32 + 0.2 * run,
		p = {
			/* the body goes over the leg that stands: a little to its side, highest in the middle of the step; whoever runs is highest between two steps */
			at: [-c * 0.012 * speed, (-0.008 - 0.014 * run + (0.009 - 0.025 * run) * Math.cos(2 * ph)) * speed, 0],
			hip: [0, s * 0.09, c * -0.035 * speed],
			torso: [(-0.045 - 0.075 * run) * speed, -s * 0.05, 0],
			head: [(0.03 + 0.06 * run) * speed, s * 0.03, c * 0.015 * speed],
			curlR: 0.58,
			curlL: 0.58,
			toeR: R[2],
			toeL: L[2],
			/* arms hang loose and swing against the legs, the elbow gives in front */
			armR: [-0.08 - s * swing, 0.46, 0.17, 0.24 + 0.85 * run + 0.22 * Math.max(0, -s), -0.15],
			armL: [-0.08 + s * swing, 0.46, 0.17, 0.24 + 0.85 * run + 0.22 * Math.max(0, s), -0.15]
		};
	p.legR = legTo(p, "R", [0.066, R[1], R[0] + 0.016], -0.07);
	p.legL = legTo(p, "L", [-0.066, L[1], L[0] + 0.016], -0.07);
	return p;
}
/* one hand waves hello; t in seconds, side "L" or "R" */
export function wave(t = 0, side = "L") {
	const s = side === "L" ? 1 : -1,
		o = side === "L" ? "R" : "L",
		k = Math.sin(t * 9);
	return {
		...POSES.easy,
		torso: [0, 0, 0.02 * s],
		head: [0, 0.05 * s, -0.08 * s],
		/* the elbow out and a little to the front, the lower arm stands up and swings */
		["arm" + side]: [1.189 + k * 0.145, -0.46 - k * 0.09, 0.85 + k * 0.065, 1.965 - k * 0.207, 0.57 - k * 0.2],
		["hand" + side]: "hand_open",
		["wrist" + side]: [-0.065 - k * 0.077, -0.032 - k * 0.055, -0.14],
		["arm" + o]: HANGS
	};
}
/* any word or table -> a full pose */
export function poseOf(p) {
	if (typeof p === "string") p = p === "walk" ? walk(0.9) : /^run/.test(p) ? walk(+p.slice(3) || 0.9, 1, 1) : p === "wave" ? wave(0) : p === "waveR" ? wave(0, "R") : POSES[p] || {};
	const base = p?.base ? poseOf(p.base) : REST;
	return {...base, ...(p?.sit ? SITTING : {}), ...p, ...(p?.armR && !p.toR ? {toR: null} : {}), ...(p?.armL && !p.toL ? {toL: null} : {})};
}
const NONE = [0, 0, 0],
	num = (a, b, k) => (a ?? 0) + ((b ?? 0) - (a ?? 0)) * k,
	list = (a, b, k) => {
		if (!a && !b) return null;
		a ||= NONE;
		b ||= NONE;
		return Array.from({length: Math.max(a.length, b.length)}, (_, i) => num(a[i], b[i], k));
	},
	CLOSED = {hand: 0.32, hand_open: 0.05, hand_grip: 1.3, hand_peace: 0.1},
	closed = (p, L) => p["curl" + L] ?? CLOSED[p["hand" + L]] ?? 0.5;
/* from one pose to the other, without a jump: numbers are mixed; an arm that goes to a place and an arm of angles meet on the way (goR/L) */
export function blend(a, b, k) {
	if (k >= 1) return {...b};
	if (k <= 0) return {...a};
	const out = {...(k < 0.5 ? a : b)};
	for (const n of ["at", "hip", "torso", "head", "legR", "legL"]) out[n] = list(a[n], b[n], k);
	for (const n of ["toeR", "toeL"]) out[n] = num(a[n], b[n], k);
	out.flat = num(a.flat ?? 1, b.flat ?? 1, k);
	for (const L of ["R", "L"]) {
		const A = a["to" + L],
			B = b["to" + L],
			go = "go" + L;
		out["arm" + L] = list(a["arm" + L], b["arm" + L], k);
		out["wrist" + L] = list(a["wrist" + L], b["wrist" + L], k);
		out["curl" + L] = num(closed(a, L), closed(b, L), k);
		out[go] = A && B ? 1 : A ? 1 - k : B ? k : 0;
		out["to" + L] = A && B ? [...list(A.slice(0, 4), B.slice(0, 4), k), list(A[4], B[4], k) || undefined, A[5] && B[5] ? list(A[5], B[5], k) : (k < 0.5 ? A : B)[5]] : A || B || null;
		for (const n of ["palm", "up"]) if (!A !== !B) out[n + L] = (A ? a : b)[n + L];
	}
	return out;
}
