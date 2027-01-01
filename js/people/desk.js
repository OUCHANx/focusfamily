/* Focusfamily — how people study. Everybody writes, reads on and now and then does something else for a moment: turns the page, looks up and thinks, sips, nods, stretches a little;
   at the laptop they type; on a break they look around. Which and when comes from the person (h) and the clock, so that no two move together. Nothing here knows three.js.
   Places in metres, seen from the person: x to the right, z back, 0 = where the hips are; the book lies at BOOK. js/people/bones.js makes joints out of it. */
import {REST, SITTING, FLOOR, HEELS, POSES} from "./poses.js";
import {onHead, penTip} from "./bones.js";
/* the middle of the open book, the top of the table, seen from whoever sits there */
export const BOOK = [-0.01, -0.565],
	TOP = 0.777;
export const MOVES = {
	focus: ["page", "think", "page", "sip", "nod", "page", "stretch", "think"],
	lap: ["think", "sip", "nod", "", "stretch"],
	rest: ["look", "sip", "stretch", "look", "nod"]
};
const LAST = {page: 2.8, think: 5, sip: 4.6, nod: 1.8, stretch: 4.4, look: 4},
	/* elbows: a little out and down, on the edge of the table */
	ELBOW = [0.8, -0.6, 0.12],
	/* the elbow stands on the table; the elbow hangs beside the body */
	PROPS = [0.42, -1, -0.12],
	HANGS = [0.45, -1, 0.15],
	soft = k => ((k = Math.max(0, Math.min(1, k))), k * k * (3 - 2 * k)),
	mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
/* ways of the hands: [the fingers, the palm], x + = away from the body */
/* a hand on its side: how far the palm looks down, how much the fingers rise, how far they turn to the middle (degrees) */
const onSide = (down, rise, turn) => {
		const [d, r, t] = [down, rise, turn].map(v => (v * Math.PI) / 180),
			c = Math.cos(r),
			fall = Math.sin(d),
			side = Math.cos(d);
		return [-Math.sin(t) * c, Math.sin(r), -Math.cos(t) * c, -fall * Math.sin(r) * Math.sin(t) - side * Math.cos(t), -fall * c, -fall * Math.sin(r) * Math.cos(t) + side * Math.sin(t)];
	},
	PEN = onSide(45, 12.5, 30),
	FLAT = [-0.42, 0, -1, 0, -1, 0],
	KEYS = [-0.12, -0.16, -1, -0.1, -1, 0.1],
	/* the hand with the pencil at the cheek, the hand round a cup on the table and at the mouth, the hand that turns a page, arms up */
	CHEEK = [-0.42, 0.9, 0.1, -0.7, -0.3, 0.62],
	CUP = [-0.2, 0, -1, -1, 0, 0.2],
	DRINK = [-0.4, 0.42, -0.82, -0.9, -0.05, 0.4],
	LEAF = [-0.5, -0.3, -0.85, -0.5, -0.8, 0],
	UP = [0.22, 1, 0.12, -0.45, 0.1, -1];
/* the middle of the palm of a hand whose pencil has its tip at a place on the paper */
const TIP = penTip(PEN),
	PAPER = TOP + 0.024,
	/* so high is the middle of a hand that lies flat on something */
	LIES = 0.0185,
	writes = (x, z, up = 0) => [x - TIP[0], PAPER + up - TIP[1], z - TIP[2]];
/* rim of the cup (its lower middle at 0) where one drinks, and the upper lip in the rest pose: the cup stands before the whole mouth */
const RIM = [0.084, 0.04],
	MOUTH = [0, 1.241, -0.118];
/* h: number of the person, T: the clock (ms), brk: has a break, lap: works at a laptop, cup: has one, life: false = everybody holds the pencil still over the page,
   floor: sits on a cushion on the floor.
   -> {ev: what they do beside writing, face: a mood, p: the pose, cup, tip: how far it is tipped, turn: how far it is turned round, leaf: angle of the page that is turned} */
export function doing(h, T, {brk = false, lap = false, cup = true, life = true, floor = false} = {}) {
	const t = life ? T / 1000 + (h % 9973) / 7 : 0,
		len = 11 + (h % 7),
		n = Math.floor(t / len),
		u = t - n * len - 2,
		list = MOVES[brk ? "rest" : lap ? "lap" : "focus"],
		ev0 = life ? list[(Math.imul(h ^ (n * 7919), 2654435761) >>> 8) % list.length] : "",
		ev = ev0 === "sip" && !cup ? (brk ? "look" : "think") : ev0,
		v = ev ? u / LAST[ev] : -1,
		on = v > 0 && v < 1,
		k = on ? soft(Math.min(v, 1 - v) / 0.24) : 0,
		up = floor ? HEELS : 0,
		a = {
			ev: on ? ev : "",
			face: brk ? "calm" : "focus",
			at: [0, up, -0.095],
			torso: [0, 0, 0],
			head: [0, 0, 0],
			L: null,
			R: null,
			pen: false,
			cup: null,
			tip: 0,
			leaf: null,
			/* ways and fingers of the hands */
			aL: FLAT,
			aR: FLAT,
			cL: 0.06,
			cR: 0.06,
			eL: ELBOW,
			eR: ELBOW
		},
		hands = {L: "hand_open", R: "hand_open"};
	if (brk) {
		/* the lower arms lie on the table, one hand near the other */
		a.torso[0] = -0.1;
		a.head = [0.05, 0, 0.05];
		a.L = [-0.05, TOP + LIES + 0.002, -0.4];
		a.R = [0.07, TOP + LIES + 0.002, -0.42];
		a.aL = a.aR = [-0.8, 0, -0.6, 0, -1, 0];
		a.cL = a.cR = 0.1;
	} else if (lap) {
		a.torso[0] = -0.14;
		a.head = [-0.04, 0, 0.02];
		const y = i => (life ? Math.max(0, Math.sin(t * 6.2 + i * 2.1) * Math.sin(t * 1.3 + i)) * 0.012 : 0);
		a.L = [-0.075, TOP + 0.063 + y(0), -0.475];
		a.R = [0.075, TOP + 0.063 + y(1), -0.475];
		a.aL = a.aR = KEYS;
		hands.L = hands.R = "hand";
		a.cL = 0.5 + y(1) * 8;
		a.cR = 0.5 + y(0) * 8;
	} else {
		/* writes most of the time, line by line, with a short way back to the next one; then reads on. The eyes stay on the page */
		const round = (t / 9) % 1,
			w = life ? soft(round / 0.05) * soft((0.72 - round) / 0.05) : 1,
			q = t / 3,
			line = Math.floor(q) % 5,
			go = q % 1,
			back = soft((go - 0.88) / 0.12),
			along = Math.min(1, go / 0.88) * (1 - back),
			row = line + (line === 4 ? -4 * back : back),
			small = +life * w * (1 - back);
		/* the back leans, the head hardly bends: the eyes look down (js/people/face.js, mood focus) */
		a.at[2] = -0.135;
		a.torso[0] = -0.3;
		a.head = [0.1, life ? w * (0.03 - along * 0.05) + (1 - w) * 0.08 * Math.cos(t * 2.7) : 0.02, 0.05];
		/* one hand holds the page at its edge, the side of the other lies on the paper */
		a.L = [-0.125, PAPER + LIES, -0.505];
		a.R = life ? mix(writes(0.07, -0.49, 0.012), writes(0.0 + along * 0.08 + Math.sin(t * 13) * 0.0035 * small, -0.57 + row * 0.018 + Math.cos(t * 17) * 0.004 * small, back * 0.012), w) : writes(0.035, -0.54);
		a.aR = PEN;
		a.pen = true;
		hands.R = "hand_grip";
		a.cR = 1.25;
	}
	/* the cup in the rooms is turned a little, each another way */
	const turned = (h % 7) * 0.2 - 0.6,
		stand = cup ? [brk ? -0.23 : -0.29, TOP, BOOK[1] + 0.09] : null;
	a.cup = stand;
	a.turn = turned;
	if (on) {
		const go = o => {
			for (const q in o) a[q] = mix(a[q], o[q], k);
		};
		if (ev === "page") {
			/* the hand takes the right page at its edge and brings it over to the left */
			const q = soft((v - 0.22) / 0.56),
				w = q * Math.PI;
			a.R = mix(a.R, [BOOK[0] + 0.15 * Math.cos(w) + 0.012, TOP + 0.061 + 0.12 * Math.sin(w), -0.54 - 0.02 * Math.sin(w)], k);
			a.aR = mix(a.aR, LEAF, k);
			/* the other hand makes room for it: back to the edge of the table, so that no pencil comes near its fingers */
			a.L = mix(a.L, [-0.17, TOP + LIES + 0.002, -0.4], k);
			a.cR += (0.8 - a.cR) * k;
			if (q > 0 && q < 1) a.leaf = w;
			/* shoulders and eyes go along */
			a.torso[1] += 0.12 * Math.sin(w * 0.75) * k;
			a.head[1] += (-0.06 + q * 0.1) * k;
		} else if (ev === "think") {
			/* looks up, the hand with the pencil beside the chin, the elbow on the table */
			const s = h & 8 ? 1 : -1;
			go({torso: [-0.16, 0, -0.03], head: [0.1, s * 0.2, -0.06]});
			a.R = mix(a.R, onHead({sit: 1, at: a.at, torso: a.torso, head: a.head}, [0.118, 1.168, -0.1]), k);
			a.eR = mix(a.eR, PROPS, k);
			a.aR = mix(a.aR, CHEEK, k);
			if (k > 0.5) a.face = "open";
		} else if (ev === "sip") {
			/* the left hand goes to the cup, lifts it to the mouth and puts it back */
			const lift = soft(Math.min(v - 0.22, 0.84 - v) / 0.2);
			go({torso: [-0.1, 0, 0]});
			/* the arm with the pencil gets a little steeper when the back goes up */
			if (a.pen) a.R = [a.R[0], a.R[1] + 0.007 * k, a.R[2]];
			a.head = mix(a.head, [0.1, 0, 0], lift);
			a.tip = lift * 0.5;
			/* on the way it turns straight to the mouth: a cup that is tipped to the side leaves half of the mouth free */
			a.turn = turned * (1 - lift);
			/* the rim that is turned to the person comes to the lips */
			const lips = onHead({sit: 1, at: a.at, torso: a.torso, head: a.head}, MOUTH),
				c = Math.cos(a.tip),
				s = Math.sin(a.tip),
				far = RIM[0] * s + RIM[1] * c,
				at = mix(stand, [lips[0] - far * Math.sin(a.turn), lips[1] - RIM[0] * c + RIM[1] * s, lips[2] - far * Math.cos(a.turn)], lift);
			a.cup = at;
			/* round the cup from the side, thumb up */
			a.L = mix(a.L, [at[0] - 0.054, at[1] + 0.046 - 0.024 * lift, at[2] + 0.004 + 0.012 * lift], k);
			/* it turns on its side on the way: not through the table */
			a.L[1] += 0.07 * k * (1 - k);
			a.aL = mix(a.aL, mix(CUP, DRINK, lift), k);
			a.eL = mix(a.eL, HANGS, k);
			a.cL += (0.95 - a.cL) * k;
			if (k > 0.3) hands.L = "hand_grip";
			if (lift > 0.6) a.face = "blink";
		} else if (ev === "nod") a.head[0] -= Math.max(0, Math.sin(v * Math.PI * 4)) * 0.12;
		else if (ev === "stretch") {
			/* both arms up and out */
			const b = 0.012 * Math.sin(t * 3);
			go({at: [0, up, -0.05], torso: [0.07, 0, 0], head: [0.1, 0, 0.03], L: [-0.33, 1.395 + b + up, -0.07], R: [0.33, 1.395 + b + up, -0.07]});
			a.aL = mix(a.aL, UP, k);
			a.aR = mix(a.aR, UP, k);
			if (k > 0.5) a.face = "happy";
		} else if (ev === "look") a.head[1] += Math.sin(v * Math.PI * 2) * 0.5 * k;
	}
	const {at, torso, head, L, R} = a;
	a.p = {
		...REST,
		...(floor ? FLOOR : SITTING),
		sit: 1,
		at,
		torso,
		head,
		toL: [...L, 0, a.eL, a.aL],
		toR: [...R, 0, a.eR, a.aR],
		handL: hands.L,
		handR: hands.R,
		curlL: a.cL,
		curlR: a.cR,
		/* a hand that lies on the table is flat there, not only when it rests */
		palmL: +(a.aL === FLAT),
		palmR: +(a.aR === FLAT),
		pen: a.pen
	};
	return a;
}
/* the two words of poses.js that belong to a table */
Object.assign(POSES.write, doing(0, 0, {life: false}).p);
Object.assign(POSES.listen, {
	...REST,
	...SITTING,
	sit: 1,
	at: [0, 0, -0.09],
	torso: [-0.12, 0, 0],
	head: [0.02, 0.05, 0.05],
	toR: [0.085, TOP + LIES + 0.002, -0.43, 0, ELBOW, FLAT],
	toL: [-0.085, TOP + LIES + 0.002, -0.44, 0, ELBOW, FLAT],
	handR: "hand_open",
	handL: "hand_open",
	palmR: 1,
	palmL: 1
});
