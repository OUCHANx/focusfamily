/* Focusfamily — how people study. Everybody writes, reads on and now and then does something else for a moment: turns the page, looks up and thinks, sips, nods, stretches a little;
   at the laptop they type; on a break they look around. Which and when comes from the person (h) and the clock, so that no two move together. Nothing here knows three.js.
   Places in metres, seen from the person: x to the right, z back, 0 = where the hips are; the book lies at BOOK. js/people/body.js makes joints out of it. */
import {REST, SITTING, FLOOR} from "./poses.js";
/* the middle of the open book, the top of the table, seen from whoever sits there */
export const BOOK = [-0.01, -0.565],
	TOP = 0.777;
export const MOVES = {
	focus: ["page", "think", "page", "sip", "nod", "page", "stretch", "think"],
	lap: ["think", "sip", "nod", "", "stretch"],
	rest: ["look", "sip", "stretch", "look", "nod"]
};
const LAST = {page: 1.7, think: 4.4, sip: 3.8, nod: 1.8, stretch: 3, look: 4},
	ELBOW = [0.8, -0.5, 0.1],
	soft = k => ((k = Math.max(0, Math.min(1, k))), k * k * (3 - 2 * k)),
	mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
/* h: number of the person, T: the clock (ms), brk: has a break, lap: works at a laptop, cup: has one, life: false = everybody holds the pencil still over the page,
   floor: sits on a cushion on the floor.
   -> {ev: what they do beside writing, face: a mood, p: the pose, cup, tip: how far it is tipped, leaf: angle of the page that is turned} */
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
		a = {ev: on ? ev : "", face: brk ? "calm" : "focus", at: [0, 0, -0.06], torso: [0, 0, 0], head: [0, 0, 0], L: null, R: null, pen: false, cup: null, tip: 0, leaf: null},
		hands = {L: "hand_open", R: "hand_open"};
	if (brk) {
		a.torso[0] = -0.08;
		a.head = [0.02, 0, 0.05];
		a.L = [-0.095, TOP + 0.025, -0.44];
		a.R = [0.09, TOP + 0.025, -0.43];
	} else if (lap) {
		a.torso[0] = -0.13;
		a.head = [-0.07, 0, 0.02];
		const y = i => (life ? Math.max(0, Math.sin(t * 6.2 + i * 2.1) * Math.sin(t * 1.3 + i)) * 0.02 : 0);
		a.L = [-0.07, TOP + 0.045 + y(0), -0.47];
		a.R = [0.07, TOP + 0.045 + y(1), -0.47];
		hands.L = hands.R = "hand";
	} else {
		/* writes most of the time, line by line; then reads on. The eyes stay on the page */
		const w = (t / 9) % 1 < 0.7,
			line = Math.floor(t / 3) % 5,
			along = (t / 3) % 1;
		a.at[2] = -0.075;
		a.torso[0] = -0.18;
		a.head = [-0.12, life ? (w ? 0.05 - along * 0.05 : 0.1 - 0.2 * ((t / 2.3) % 1)) : 0.05, 0.06];
		a.L = [-0.128, TOP + 0.024, -0.52];
		a.R = w ? [0.062 + along * 0.075 + Math.sin(t * 13) * 0.006 * +life, TOP + 0.034, -0.53 + line * 0.012 + Math.cos(t * 17) * 0.005 * +life] : [0.13, TOP + 0.034, -0.5];
		if (!life) a.R = [0.098, TOP + 0.034, -0.505];
		a.pen = true;
		hands.R = "hand_grip";
	}
	if (cup) a.cup = [brk ? -0.23 : -0.29, TOP, BOOK[1] + 0.09];
	if (on) {
		const go = o => {
			for (const q in o) a[q] = mix(a[q], o[q], k);
		};
		if (ev === "page") {
			/* the hand takes the right page over to the left */
			const q = soft((v - 0.15) / 0.7);
			a.R = mix(a.R, [0.15 - q * 0.28, TOP + 0.06 + Math.sin(q * Math.PI) * 0.1, -0.54], k);
			if (q > 0 && q < 1) a.leaf = q * Math.PI;
			a.head[1] += (0.05 - q * 0.12) * k;
		} else if (ev === "think") {
			/* looks up, the hand with the pencil at the chin */
			const s = h & 8 ? 1 : -1;
			go({torso: [-0.06, 0, 0], head: [0.1, s * 0.26, -s * 0.05], R: [0.13, 0.965, -0.3]});
			if (k > 0.5) a.face = "open";
		} else if (ev === "sip") {
			/* the left hand goes to the cup, lifts it to the mouth and puts it back */
			const up = soft(Math.min(v - 0.22, 0.86 - v) / 0.18),
				at = mix(a.cup, [-0.03, 0.985, -0.405], up);
			a.L = mix(a.L, [at[0] - 0.052, at[1] + 0.05, at[2] + 0.025], k);
			a.cup = at;
			a.tip = up * 0.45;
			if (k > 0.3) hands.L = "hand_grip";
			go({torso: [-0.05, 0, 0]});
			a.head = mix(a.head, [0.06, 0, 0], up);
			if (up > 0.6) a.face = "blink";
		} else if (ev === "nod") a.head[0] -= Math.max(0, Math.sin(v * Math.PI * 4)) * 0.12;
		else if (ev === "stretch") {
			go({torso: [0.05, 0, 0], head: [0.1, 0, 0], L: [-0.4, 1.17 + 0.015 * Math.sin(t * 3), -0.02], R: [0.4, 1.17, -0.02]});
			if (k > 0.5) a.face = "blink";
		} else if (ev === "look") a.head[1] += Math.sin(v * Math.PI * 2) * 0.5 * k;
	}
	const {at, torso, head, L, R} = a,
		flat = y => +(y[1] < TOP + 0.03);
	a.p = {
		...REST,
		...(floor ? FLOOR : SITTING),
		sit: 1,
		at,
		torso,
		head,
		toL: [...L, 0.8, ELBOW],
		toR: [...R, 0.8, ELBOW],
		handL: hands.L,
		handR: hands.R,
		palmL: hands.L === "hand_open" ? flat(L) : 0,
		palmR: hands.R === "hand_open" ? flat(R) : 0,
		pen: a.pen
	};
	return a;
}
