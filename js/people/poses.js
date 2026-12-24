/* Poses as numbers. Nothing here knows three.js: the app may copy the table.
   Angles in radians, places in metres. +x is the RIGHT hand of the figure (it looks to -z), so R stands at +x and L at -x; sideways numbers are the same for both sides (+ = away from the body).
   at      [x, y, z]   the whole body is moved by this
   torso   [x, y, z]   turn at the hip: x - = leans forward, y + = turns to its left, z + = leans to its left
   head    [x, y, z]   turn .20 below the middle of the head: x - = nods, y + = looks to its left, z + = tilts to its left
   armR/L  [forward -.. back +, turned, away from the body, bend of the elbow, turn of the lower arm, length 1]
   toR/L   [x, y, z, bend, [way of the elbow]]   instead of armR/L: the hand goes to this place (in the space of the person)
   legR/L  [thigh forward +, turned out -, apart, bend of the knee -, length 1]
   handR/L "hand" (half closed), "hand_open" (flat), "hand_grip" (fist round a strap, a cup, a pen), null = in the pocket; wristR/L [x, y, z] turn of the hand
   palmR/L 1 = the open hand lies flat on a table; upR/L 1 = fingers up, palm to the front */
export const REST = {
	at: [0, 0, 0],
	torso: [0, 0, 0],
	head: [0, 0, 0],
	armR: [0.04, 0, 0.18, 0.24, 0.1],
	armL: [0.04, 0, 0.18, 0.24, 0.1],
	legR: [0, -0.12, 0.01, 0, 1],
	legL: [0, -0.12, 0.01, 0, 1],
	handR: "hand",
	handL: "hand",
	wristR: null,
	wristL: null,
	palmR: 0,
	palmL: 0
};
const POCKET = [-0.42, 0, 0.3, 1.05, 0.55];

export const POSES = {
	/* ---------- standing ---------- */
	stand: {},
	/* weight on one leg, the other a little in front with a soft knee */
	easy: {at: [0.012, 0, 0], torso: [0, 0.05, -0.035], head: [0, 0.06, 0.07], legR: [0, -0.08, -0.05, 0, 1], legL: [0.16, -0.22, 0.07, -0.2, 1.005], armL: [0.1, 0, 0.2, 0.3, 0.1]},
	/* both hands in the pockets of a jacket or a hoodie */
	pockets: {at: [-0.012, 0, 0], torso: [0.02, -0.06, 0.035], head: [0.02, -0.06, -0.06], armR: POCKET, armL: POCKET, handR: null, handL: null, legR: [0.14, -0.26, 0.09, -0.16, 1.005], legL: [0, -0.12, -0.04, 0, 1]},
	onepocket: {at: [0.012, 0, 0], torso: [0, 0.06, -0.03], head: [0, 0.1, 0.07], armR: POCKET, handR: null, armL: [0.1, 0, 0.2, 0.34, 0.1], legR: [0, -0.1, -0.04, 0, 1], legL: [0.14, -0.24, 0.08, -0.18, 1.005]},
	/* a hand on the hip */
	hip: {at: [0.014, 0, 0], torso: [0, 0.04, -0.04], head: [0, -0.04, 0.08], armR: [0.3, 0.5, 0.88, 1.5, 1.25], legR: [0, -0.1, -0.05, 0, 1], legL: [0.12, -0.26, 0.09, -0.12, 1.005]},
	/* hands together behind the back */
	behind: {at: [-0.008, 0, 0], torso: [0.03, -0.04, 0.02], head: [0, -0.06, -0.08], toR: [0.03, 0.535, 0.135, 0.95, [0.95, -0.1, 0.5]], toL: [-0.03, 0.55, 0.115, 0.95, [0.95, -0.1, 0.5]], legR: [0.1, -0.2, 0.06, -0.12, 1.005], legL: [0, -0.1, -0.035, 0, 1]},
	/* one hand round the strap of a bag, the other one hangs */
	strap: {at: [0.012, 0, 0], torso: [0, 0.05, -0.03], head: [0, 0.05, 0.07], toR: [0.088, 0.738, -0.158, 1.5, [0.9, -0.6, 0.2]], handR: "hand_grip", armL: [0.1, 0, 0.2, 0.32, 0.1], legR: [0, -0.08, -0.045, 0, 1], legL: [0.15, -0.22, 0.07, -0.18, 1.005]},
	/* both hands round the straps of a rucksack */
	straps: {
		torso: [0, 0, 0],
		head: [-0.02, 0.02, 0.07],
		toR: [0.088, 0.738, -0.158, 1.5, [0.9, -0.6, 0.2]],
		toL: [-0.088, 0.738, -0.158, 1.5, [0.9, -0.6, 0.2]],
		handR: "hand_grip",
		handL: "hand_grip",
		legR: [0, -0.06, 0.0, 0, 1],
		legL: [0.08, -0.16, 0.04, -0.12, 1]
	},
	/* a notebook held against the body */
	hold: {torso: [0, 0, -0.02], head: [0, 0.06, 0.06], armR: [0.02, 0.2, 0.2, 1.62, 0.75], handR: "hand_grip", armL: [0.04, 0, 0.18, 0.26, 0.1], legR: [0, -0.1, -0.02, 0, 1], legL: [0.1, -0.2, 0.05, -0.12, 1]},
	/* peace */
	peace: {torso: [0, 0, 0.03], head: [0, 0, -0.1], toR: [0.3, 0.92, -0.25, 1.7, [0.8, -0.6, 0.1]], handR: "hand_peace", upR: 1, armL: [0.1, 0, 0.2, 0.4, 0.2], legR: [0.1, -0.24, 0.07, -0.12, 1], legL: [0, -0.1, -0.03, 0, 1]},
	/* ---------- sitting: hips on the seat (.505), table top .77 ---------- */
	/* one hand writes, the other holds the page; eyes and head go to the page */
	write: {
		sit: 1,
		at: [0, 0, -0.075],
		torso: [-0.18, 0, 0],
		head: [-0.17, 0.05, 0.06],
		toR: [0.098, 0.806, -0.505, 0.8, [0.8, -0.5, 0.1]],
		toL: [-0.128, 0.797, -0.52, 0.75, [0.8, -0.5, 0.1]],
		handR: "hand_grip",
		handL: "hand_open",
		palmL: 1
	},
	/* both hands on the table, looks up */
	listen: {sit: 1, at: [0, 0, -0.06], torso: [-0.1, 0, 0], head: [0, 0.05, 0.05], toR: [0.09, 0.797, -0.44, 0.9, [0.8, -0.5, 0.1]], toL: [-0.09, 0.797, -0.45, 0.9, [0.8, -0.5, 0.1]], handR: "hand_open", handL: "hand_open", palmR: 1, palmL: 1},
	/* on a flat cushion on the floor, cross-legged (see FLOOR); on a chair without a table: hands on the knees */
	floor: {sit: 1, torso: [0.02, 0, 0], head: [0, 0, 0.04], toR: [0.12, 0.6, -0.15, 0.9, [0.9, 0, 0.3]], toL: [-0.12, 0.6, -0.15, 0.9, [0.9, 0, 0.3]], legR: [2.454, -0.265, -1.603, -1.855, 1], legL: [2.495, -0.327, -1.533, -2.322, 1], flat: 0},
	seat: {sit: 1, torso: [0.02, 0, 0], head: [0, 0, 0.04], toR: [0.09, 0.6, -0.16, 0.9, [0.9, 0, 0.3]], toL: [-0.09, 0.6, -0.16, 0.9, [0.9, 0, 0.3]]}
};
/* how somebody stands who waits. The same person always stands the same way: seed = their id (any text or number), wears = {hold, bag, skirt} */
export function restOf(seed, {hold = false, bag = false, skirt = false} = {}) {
	if (hold) return "hold";
	const list = bag ? ["strap", "straps", "easy"] : skirt ? ["easy", "behind", "hip", "behind"] : ["pockets", "easy", "behind", "onepocket", "hip"];
	let h = 2166136261;
	for (const c of String(seed ?? "")) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
	return list[((h ^ (h >>> 13)) >>> 0) % list.length];
}
/* legs of whoever sits: thighs level, knees over the edge of the seat, soles level at FOOT metres (on a foot rest, see FRAME.md) */
export const SITTING = {legR: [1.5, -0.05, 0.06, -1.5, 1.08], legL: [1.5, -0.05, 0.06, -1.5, 1.08]};
export const FOOT = 0.327;
/* whoever sits on a flat cushion on the floor (the room with straw mats): cross-legged, one foot before the other, the soles turned with the legs */
export const FLOOR = {legR: [2.454, -0.265, -1.603, -1.855, 1], legL: [2.495, -0.327, -1.533, -2.322, 1], flat: 0};

/* steps: ph runs 2π for two steps; speed 0..1. A step is about .36 m long, so ph = way * 2π / .72 */
export function walk(ph, speed = 1) {
	const s = Math.sin(ph) * speed,
		c = Math.cos(ph) * speed,
		up = x => Math.max(0, x);
	return {
		at: [0, Math.abs(c) * 0.012 * speed, 0],
		torso: [-0.05 * speed, s * 0.05, 0],
		flat: 0.5,
		head: [0.03 * speed, -s * 0.04, c * 0.025],
		legR: [s * 0.52 + 0.04, -0.05, 0, -0.1 - up(c) * 0.85, 1],
		legL: [-s * 0.52 + 0.04, -0.05, 0, -0.1 - up(-c) * 0.85, 1],
		armR: [s * 0.55, 0, 0.27, 0.35 + up(-s) * 0.35, 0.1],
		armL: [-s * 0.55, 0, 0.27, 0.35 + up(s) * 0.35, 0.1]
	};
}
/* one hand waves hello; t in seconds, side "L" or "R" */
export function wave(t = 0, side = "L") {
	const s = side === "L" ? 1 : -1,
		o = side === "L" ? "R" : "L";
	return {
		at: [0.01 * s, 0, 0],
		torso: [0, 0, 0.02 * s],
		head: [0, 0.06 * s, -0.08 * s],
		["arm" + side]: [0, 0.3, 1.9 + Math.sin(t * 9) * 0.16, 0.5 - Math.sin(t * 9) * 0.22, -1.57],
		["hand" + side]: "hand_open",
		["wrist" + side]: [0, 1.7, 0],
		["arm" + o]: [0.02, 0, 0.2, 0.3, 0.1],
		["leg" + o]: [0, -0.1, -0.04, 0, 1],
		["leg" + side]: [0.1, -0.24, 0.07, -0.12, 1.005]
	};
}
/* any word or table -> a full pose */
export function poseOf(p) {
	if (typeof p === "string") p = p === "walk" ? walk(0.9) : p === "wave" ? wave(0) : p === "waveR" ? wave(0, "R") : POSES[p] || {};
	const base = p?.base ? poseOf(p.base) : REST;
	return {...base, ...(p?.sit ? SITTING : {}), ...p, ...(p?.armR ? {toR: p.toR} : {}), ...(p?.armL ? {toL: p.toL} : {})};
}
