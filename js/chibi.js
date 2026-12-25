/* Focusfamily — the people: everybody who stands, walks and sits in the app. Shared by the app (js/app/), js/folk.js and tools/.
   Shapes come from assets/chibi.glb (tools/blender/people/, one part for every hair, top, shoe …), light and colours from js/people/look.js, the drawn face from js/people/face.js, poses as numbers
   from js/people/poses.js, the joints from js/people/body.js. When the file does not come, js/people/plain.js builds very simple parts of the same measures, so that the app still starts.
     makeAvatar   one dressed person with a face of their own (my own figure, creator, closet)
     Crowd        many people: near ones one draw call for every kind of part, far ones one for every kind of outfit; one picture of all faces
   Rules for everything that can be worn: docs/character/people.md */
import * as THREE from "three";
import {readParts, M, CAP, HIDDEN, BACK, LAMP, atlas, faceMat, hairMat, skinMat, clothMat, farMat, irisOf, inkOf, browOf, MOODS, PAL, JOINTS} from "./people/look.js";
import {EYES} from "./people/face.js";
import {poseOf, walk, wave, restOf, POSES, FOOT} from "./people/poses.js";
import {doing, BOOK, TOP} from "./people/desk.js";
import {joints, solve, held, onSeat, hangs, reaches, lowered, over, mirrored, isLong, SLOT, LIMBS} from "./people/body.js";
import {SKINS as SKIN, HAIR_COLS as HAIR, eyeFor} from "./avatar.js";
export {readParts, BACK, LAMP, M, MOODS, FOOT, POSES, poseOf, walk, wave, restOf, onSeat, atlas, doing, BOOK, TOP};

export const EXPR = Object.fromEntries(MOODS.map((k, i) => [k, i])),
	EXPR_N = MOODS.length,
	EYE_STYLES = EYES.shapes.length;
export {SKIN, HAIR, eyeFor};
export const HEIGHTS = [0.93, 0.97, 1.01],
	BUILDS = [0.95, 1, 1.07];
/* parts built from simple forms, when assets/chibi.glb is missing */
export const plainParts = async () => (await import("./people/plain.js")).plainParts();

/* ---------- which parts a person wears ---------- */
/* the defaults, and with them every word there is. extras: [{part, col, acc, acc2, hand: 1 right | -1 left}]: the part itself knows where it belongs (ff_space, ff_grip, ff_hat …) */
export const PLAIN = {
	skin: SKIN[0],
	hair: HAIR[0],
	hairPart: "hair0",
	top: "hoodie",
	arm: null,
	cloth: "#c3b0f0",
	arms: null,
	acc: "#ff8fb0",
	acc2: "#fffdf8",
	bottom: "pants",
	legs: null,
	bottomCol: "#434a6b",
	bottomAcc: null,
	bottomAcc2: null,
	sock: "#fdfbf6",
	sockAcc: null,
	shoe: "sneaker",
	shoeCol: "#fbf7f0",
	shoeAcc: "#5f9be8",
	extras: [],
	face: {},
	tall: 1,
	build: 1
};
/* does somebody wear something that is not loaded (yet)? Then js/app/files3d.js fetches wardrobe.glb */
export const lacks = (P, look) => {
	const o = {...PLAIN, ...look};
	return [o.hairPart, "top_" + o.top, "shoe_" + o.shoe, P["skirt_" + o.bottom] ? "head" : "hips_" + o.bottom, o.legs ? "leg_" + o.legs : "head", ...o.extras.map(e => e.part)].some(n => n && !P[n]);
};
/* a part that is not there (yet) is replaced by one that is */
const pick = (P, kind, name, ...then) => {
	for (const n of [name, ...then]) if (n && P[kind + n]) return kind + n;
	return Object.keys(P).find(k => k.startsWith(kind)) || null;
};
const same = g => g,
	HANDS = ["hand", "hand_open", "hand_grip", "hand_peace"];
/* tops that close over a bib: jackets and coats say so themselves (ff_over) */
const closes = (P, top) => !!P[top]?.userData.ff_over || top === "top_cardigan";
/* -> a list of pieces: {geo, seat (the shape on a chair), slot, limb, at (its place in the slot), mat: () => material, hand, item …} */
export function piecesOf(P, look, at) {
	const o = {...PLAIN, ...look},
		out = [],
		has = n => (P[n] ? n : null),
		top = has("top_" + o.top) || pick(P, "top_", "sweater", "hoodie", "knit"),
		sleeve = P[top]?.userData.ff_arm,
		arm = has("arm_" + o.arm) || has("arm_" + sleeve) || (P["top_" + o.top] && has("arm_" + o.top)) || has(top.replace("top_", "arm_")) || pick(P, "arm_", "sweater", "hoodie", "shirt"),
		skirt = !!P["skirt_" + o.bottom],
		hips = skirt ? "skirt_" + o.bottom : has("hips_" + o.bottom) || pick(P, "hips_", "pants"),
		leg = has("leg_" + o.legs) || (skirt ? pick(P, "leg_", "sock") : has("leg_" + o.bottom)) || pick(P, "leg_", "pants"),
		bare = leg === "leg_sock" || !!P[leg]?.userData.ff_bare,
		shoe = has("shoe_" + o.shoe) || pick(P, "shoe_", "sneaker"),
		hairPart = has(o.hairPart) || pick(P, "hair", "0"),
		/* a bib comes with its trousers (ff_with) but moves with the chest; under a jacket nobody sees it */
		extras = [...o.extras, ...(P[hips]?.userData.ff_with && !closes(P, top) ? [{part: P[hips].userData.ff_with, col: o.bottomCol, acc: o.bottomAcc, bib: 1}] : [])].filter(e => P[e.part]),
		hat = extras.map(e => P[e.part].userData.ff_hat).find(Boolean) || null,
		H = P[hairPart]?.userData || {},
		/* a hood and a helmet hold the tails inside, with their ties */
		inside = !!hat && (hat[1] > 1 || hat[3] > 1.15),
		tail = inside && H.ff_tail ? HIDDEN : H.ff_tail,
		/* shape: what is done to the part before it is worn; the shape for far away gets the same */
		add = (name, slot, mat, more = {}) => name && P[name] && out.push({name, geo: (more.shape || same)(P[name]), shape: same, slot: SLOT[slot], mat, limb: null, at: null, ...more});
	const cloth = (col, acc, acc2, more) => o => clothMat(col, {acc, acc2, ...more, ...o});
	/* head */
	add("head", "head", () => faceMat(o.skin, {hair: o.hair, at, row: o.face.row ?? o.face.shape ?? 0, hairNo: P.fringe?.no[hairPart] ?? -1, ...o.face}), {face: 1, own: "skin"});
	add(hairPart, "head", () => hairMat(o.hair, {hat, tail}), {hair: 1, own: "hair", hat, tail, seat: P[hairPart] && reaches(P[hairPart]) ? hangs : null});
	/* clothes */
	add(top, "wear", cloth(o.cloth, o.acc, o.acc2), {seat: isLong(P[top]) ? onSeat : null, own: "cloth", colour: o.cloth, acc: o.acc, acc2: o.acc2});
	const low = cloth(o.bottomCol, o.bottomAcc || o.acc, o.bottomAcc2 || o.acc2),
		lowC = {own: "bottom", colour: o.bottomCol, acc: o.bottomAcc || o.acc, acc2: o.bottomAcc2 || o.acc2};
	add(hips, skirt ? "wear" : "body", low, {seat: skirt ? onSeat : null, seatSlot: SLOT.body, ...lowC});
	for (const e of extras) {
		const u = P[e.part].userData;
		if (inside && u.ff_tie && H.ff_tail) continue;
		const c = {colour: e.col || "#ffffff", acc: e.acc || o.acc, acc2: e.acc2 || o.acc2},
			mat = cloth(c.colour, c.acc, c.acc2, {clear: u.ff_clear || 0});
		if (e.hand) {
			add(e.part, e.hand > 0 ? "handR" : "handL", mat, {item: e.hand > 0 ? "R" : "L", u, pen: e.pen, ...c});
			continue;
		}
		const head = u.ff_space === "head",
			more = {...c, clear: u.ff_clear || 0};
		if (e.bib) more.shape = g => over(g, P[top], top);
		if (hat && u.ff_tie && H.ff_tail) more.shape = g => lowered(g, H.ff_tail);
		if (u.ff_pin && H.ff_clip) {
			/* under a hat the clip slides down until it is free */
			const k = H.ff_clip,
				h = M.ff_kh,
				free = hat ? (CAP.c[1] + hat[2] * Math.hypot(hat[0], 1, hat[1]) - hat[1] * (k[2] / h - CAP.c[2]) - hat[0] * (k[0] / h) - 0.062) * h : 9;
			const at = new THREE.Vector3(k[0], Math.min(k[1], free), k[2]);
			if (free < 0) {
				/* headphones leave the hair free: the clip only follows the hair that is pressed under the band */
				const c = new THREE.Vector3(...CAP.c),
					far = at.set(k[0], k[1], k[2]).divideScalar(h).sub(c).clone().divide(new THREE.Vector3(...CAP.r)).length() / hat[3];
				at.multiplyScalar(far > 1 ? 1.03 / far : 1).add(c).multiplyScalar(h);
			}
			more.at = new THREE.Matrix4().lookAt(new THREE.Vector3(), new THREE.Vector3(k[3], k[4], k[5]), new THREE.Vector3(0, 1, 0)).setPosition(at);
		}
		if (!head && isLong(P[e.part]) && !/^back_/.test(e.part)) more.seat = onSeat;
		add(e.part, head ? "head" : "wear", mat, more);
	}
	/* arms and legs */
	for (const L of ["L", "R"]) {
		const shape = L === "L" ? mirrored : same;
		/* a short sleeve: the part is the arm (skin), the sleeve is its first accent */
		if (P[arm]?.userData.ff_bare) add(arm, "arm" + L, cloth(o.skin, o.arms || o.cloth, o.acc), {limb: "arm" + L, own: "skin", first: o.arms ? null : "cloth", acc: o.arms || o.cloth, acc2: o.acc});
		else add(arm, "arm" + L, cloth(o.arms || o.cloth, o.acc, o.acc2), {limb: "arm" + L, own: o.arms ? null : "cloth", colour: o.arms || o.cloth, acc: o.acc, acc2: o.acc2});
		for (const k of HANDS) if (P[k]) add(k, "hand" + L, o.gloves ? cloth(o.gloves, o.acc, o.acc2) : () => skinMat(o.skin), {shape, hand: L, kind: k, own: o.gloves ? null : "skin", colour: o.gloves});
		/* the leg with a sock is skin; shorts end at the knee, their cloth is its second accent */
		const second = P[leg]?.userData.ff_short ? o.bottomCol : o.sockAcc || o.sock;
		add(leg, "leg" + L, bare ? cloth(o.skin, o.sock, second) : low, {limb: "leg" + L, ...(bare ? {own: "skin", acc: o.sock, acc2: second} : lowC)});
		add(shoe, "shoe" + L, cloth(o.shoeCol, o.shoeAcc, o.acc2), {colour: o.shoeCol, acc: o.shoeAcc, acc2: o.acc2});
	}
	return out;
}
/* what decides how somebody stands (restOf in people/poses.js) */
export const wears = (o, P) => {
	const e = (o.extras || []).filter(x => P[x.part]);
	return {hold: e.some(x => x.hand > 0 && !x.pen), bag: e.some(x => /^back_(rucksack|pack|satchel|bag)/.test(x.part)), skirt: !!P["skirt_" + o.bottom]};
};
const HOLD_NO = new THREE.Matrix4().makeScale(0, 0, 0);
/* the matrix of a piece while somebody stands like J */
const T = new THREE.Matrix4();
function placeOf(x, J) {
	if (x.free) return T.copy(x.free);
	if (x.item) return J.hand[x.item] ? held(T, J, x.item, x.u) : T.copy(HOLD_NO);
	T.copy(J.m[x.seat && J.sit && x.seatSlot != null ? x.seatSlot : x.slot]);
	return x.at ? T.multiply(x.at) : T;
}
/* what somebody carries is put away on a chair; the pencil is only there while they write (pose: pen) */
const wornNow = (x, J) => (x.item ? (x.u.ff_pen && x.pen ? J.pen : !J.sit) : !x.hand || J.hand[x.hand] === x.kind || (x.kind === "hand" && J.hand[x.hand] && !J.kinds?.has(J.hand[x.hand])));

/* what my saved look means here: av = AV() of js/app/prefs.js {hair, hc, skin, eyes, eyeC, brow, mouth, cheek, ht, bd}, outfit = outfitOf() of js/avatar.js */
export function lookOf(av = {}, {outfit = null, hairCol = null, skinCol = null, cloth = null} = {}) {
	const O = outfit || {},
		hair = O.hair || hairCol || HAIR[av.hc | 0] || HAIR[0];
	return {
		...O,
		cloth: O.cloth || cloth || PLAIN.cloth,
		skin: skinCol || SKIN[av.skin | 0] || SKIN[0],
		hair,
		hairPart: "hair" + (av.hair | 0),
		face: {shape: (av.eyes | 0) % EYE_STYLES, iris: av.eyeC || eyeFor(hair), brow: av.brow | 0, mouth: av.mouth | 0, cheek: av.cheek | 0, blush: O.blush ?? 0.85},
		tall: HEIGHTS[av.ht ?? 1] ?? HEIGHTS[1],
		build: BUILDS[av.bd ?? 1] ?? 1
	};
}
/* the soft chalk colours of the 見本 people, in the rooms and on their card. The hair keeps its hue: mixed with cream it was a dusty brown on everybody */
export const paler = l => {
	const to = (c, k, x = "#f7e6d2") => "#" + new THREE.Color(c).lerp(new THREE.Color(x), k).getHexString(),
		h = {},
		c = new THREE.Color(l.hair);
	c.getHSL(h, THREE.SRGBColorSpace);
	l.skin = to(l.skin, 0.2, "#ffeedd");
	l.hair = "#" + c.setHSL(h.h, Math.min(0.5, h.s * 0.5 + 0.06), 0.5 + h.l * 0.42, THREE.SRGBColorSpace).getHexString();
	for (const k of ["cloth", "bottomCol"]) l[k] = to(l[k], 0.4);
	return l;
};
/* far away three kinds of eyes are enough: brown, blue, rose */
const eyeKind = iris => {
	const c = new THREE.Color(iris || "#a8622f");
	return c.b > c.r ? 1 : c.b > c.g * 1.4 ? 2 : 0;
};

/* ---------- marks beside the head ---------- */
const MARKS = {sparkle: 0, zz: 1, bang: 2};
let markTex = null;
function markSprite() {
	if (!markTex) {
		const c = document.createElement("canvas");
		c.width = 384;
		c.height = 128;
		const g = c.getContext("2d"),
			star = (x, y, r) => {
				g.beginPath();
				for (let i = 0; i < 8; i++) {
					const a = (i * Math.PI) / 4,
						q = i % 2 ? r * 0.36 : r;
					g.lineTo(x + Math.sin(a) * q, y - Math.cos(a) * q);
				}
				g.closePath();
				g.fill();
				g.stroke();
			};
		g.lineJoin = g.lineCap = "round";
		g.lineWidth = 7;
		g.strokeStyle = "#fffdf8";
		g.fillStyle = "#ffc53d";
		star(50, 74, 36);
		star(96, 36, 20);
		const z = (x, y, s) => {
			g.beginPath();
			g.moveTo(x, y);
			g.lineTo(x + s, y);
			g.lineTo(x, y + s);
			g.lineTo(x + s, y + s);
			g.lineWidth = 20;
			g.strokeStyle = "#fffdf8";
			g.stroke();
			g.lineWidth = 9;
			g.strokeStyle = "#7d8be0";
			g.stroke();
		};
		z(158, 68, 36);
		z(210, 26, 24);
		for (const [w, col] of [
			[24, "#fffdf8"],
			[13, "#ff7a59"]
		]) {
			g.lineWidth = w;
			g.strokeStyle = col;
			for (const [a, b, d, e] of [
				[300, 78, 288, 50],
				[322, 70, 326, 34],
				[344, 80, 362, 54]
			]) {
				g.beginPath();
				g.moveTo(a, b);
				g.lineTo(d, e);
				g.stroke();
			}
		}
		markTex = new THREE.CanvasTexture(c);
		markTex.colorSpace = THREE.SRGBColorSpace;
	}
	const map = markTex.clone();
	map.repeat.set(1 / 3, 1);
	const s = new THREE.Sprite(new THREE.SpriteMaterial({map, transparent: true, depthWrite: false, toneMapped: false}));
	s.scale.setScalar(0.26);
	s.visible = false;
	return s;
}

/* ---------- one dressed person ---------- */
/* -> {root, headG, pose(p), mood(name), tick(dt, …), wave(sec), mark(kind), setColors, dispose}. root stands on the floor and looks to -z */
export function makeAvatar(P, av = {}, {hq = true, seated = false, outfit = null, look = null, id = null, px = hq ? 512 : 384, ...colours} = {}) {
	const o = look || lookOf(av, {outfit, ...colours}),
		f = o.face || {},
		at = atlas({rows: [f.shape || 0], px, brow: f.brow || 0, mouth: f.mouth || 0, fringe: P.fringe?.list || []}),
		list = piecesOf(P, {...o, face: {...f, row: 0}}, at),
		J = joints(),
		root = new THREE.Group(),
		headG = new THREE.Group();
	J.kinds = new Set(HANDS.filter(k => P[k]));
	headG.matrixAutoUpdate = false;
	root.add(headG);
	for (const x of list) {
		/* a limb bends by numbers of its own */
		if (x.limb) x.bend = new THREE.Vector4(0, 0, 1, 0);
		const m = (x.mesh = new THREE.Mesh(x.geo, x.mat(x.limb && {limb: {value: x.bend}})));
		m.name = x.name;
		m.castShadow = hq;
		m.matrixAutoUpdate = false;
		m.frustumCulled = false; /* the shape is bent in the shader, its box is not */
		if (m.material.userData.depth) m.customDepthMaterial = m.material.userData.depth;
		if (x.clear) m.renderOrder = 2;
		root.add(m);
	}
	const markSp = markSprite();
	markSp.position.set(-0.45, 0.34, 0);
	headG.add(markSp);
	const face = list.find(x => x.face).mesh.material,
		who = face.userData.face.uWho.value,
		tall = o.tall ?? 1,
		S = {t: 0, walk: 0, ph: 0, waveFrom: 0, waveUntil: 0, blinkAt: 1.5 + Math.random() * 3, blinkEnd: 0, look: 0, lookAt: 6 + Math.random() * 5, lookEnd: 0, lookDir: 0, rest: restOf(id ?? 1, wears(o, P))};
	const api = {
		root,
		headG,
		head: list.find(x => x.face).mesh,
		skin: face,
		joints: J,
		look: o,
		state: S,
		/* a word or a table of poses.js; cheap enough for every picture */
		pose(p) {
			const q = p.legL && p.armL ? p : poseOf(p);
			solve(J, q, o.build ?? 1);
			J.pen = q.pen;
			for (const x of list) {
				const m = x.mesh;
				m.visible = wornNow(x, J);
				if (!m.visible) continue;
				if (x.seat) m.geometry = J.sit ? x.seat(x.geo) : x.geo;
				m.matrix.copy(placeOf(x, J));
				m.matrixWorldNeedsUpdate = true;
				if (x.bend) x.bend.copy(J.limb[x.limb]);
			}
			headG.matrix.copy(J.m[SLOT.head]);
			headG.matrixWorldNeedsUpdate = true;
			/* on a chair all heads are at the same height, as desks and cameras expect */
			root.scale.setScalar(J.sit ? 1 : tall);
			return api;
		},
		mood(name) {
			who.x = Math.max(0, MOODS.indexOf(name));
			return api;
		},
		/* breathing, blinking, looking around, walking (moving 0 … 1), waving. quiet: only blinks. Returns when the next visible change is due */
		tick(dt, {moving = 0, mood = null, reduced = false, quiet = false} = {}) {
			const still = reduced || quiet;
			S.t += dt;
			const t = S.t;
			S.walk += ((moving ? 1 : 0) - S.walk) * Math.min(1, dt * 10);
			if (moving) S.ph += dt * (8 + 5 * moving);
			else if (S.walk < 0.02) S.walk = S.ph = 0;
			const wv = !reduced && t < S.waveUntil && !moving ? Math.min(1, (S.waveUntil - t) / 0.25, (t - S.waveFrom) / 0.25) : 0,
				breathe = still ? 0 : Math.sin((t * 2 * Math.PI) / 3.6);
			if (!still && !moving && t > S.lookAt) {
				S.lookDir = (Math.random() - 0.5) * 0.8;
				S.lookEnd = t + 1.4 + Math.random();
				S.lookAt = t + 6 + Math.random() * 6;
			}
			S.look += ((t < S.lookEnd && !moving && !still ? S.lookDir : 0) - S.look) * Math.min(1, dt * 4);
			let p = poseOf(S.rest);
			if (S.walk > 0.02) {
				const w = poseOf(walk(S.ph, 1.1));
				/* what is carried stays in the arm */
				if (S.rest === "hold") Object.assign(w, {armR: p.armR, handR: p.handR});
				p = blend(p, w, S.walk);
			}
			if (wv > 0) p = blend(p, poseOf(wave(t)), wv);
			p.puff = breathe * 0.006;
			p.head = [p.head[0] + breathe * 0.006 + (mood === "focus" ? -0.1 : 0), p.head[1] + S.look, p.head[2]];
			api.pose(p);
			if (!reduced && t > S.blinkAt) {
				S.blinkEnd = t + 0.12;
				S.blinkAt = t + (Math.random() < 0.2 ? 0.3 : 2 + Math.random() * 4);
			}
			api.mood(t < S.blinkEnd ? "blink" : wv > 0.5 ? "happy" : mood || "open");
			return S.blinkAt;
		},
		wave(sec = 1.6) {
			S.waveFrom = S.t;
			S.waveUntil = S.t + sec;
		},
		/* "sparkle" | "zz" | "bang" | null */
		mark(kind) {
			const k = MARKS[kind];
			markSp.visible = k != null;
			if (k != null) markSp.material.map.offset.set(k / 3, 0);
		},
		/* new colours without building the person again */
		setColors({cloth: c, hair: h, skin: k} = {}) {
			for (const x of list) {
				const m = x.mesh.material;
				if (c && x.own === "cloth") m.color.set(c);
				if (c && x.first) m.userData.uniforms.uAcc.value.set(c);
				if (h && x.own === "hair") m.color.set(h);
				if (k && x.own === "skin") m.color.set(k);
			}
			if (h) {
				face.userData.face.uInk.value.copy(inkOf(h));
				face.userData.face.uBrow.value.copy(browOf(h));
			}
		},
		/* shapes and pictures are shared and stay */
		dispose() {
			root.removeFromParent();
			for (const x of list) x.mesh.material.dispose();
			markSp.material.map.dispose();
			markSp.material.dispose();
		}
	};
	seated ? api.pose("seat") : api.tick(0);
	return api;
}
/* from one pose to the other: numbers are mixed, hands change half-way */
export function blend(a, b, k) {
	if (k >= 1) return {...b};
	const out = {...(k < 0.5 ? a : b)};
	for (const n of ["at", "torso", "head", "legR", "legL"]) out[n] = a[n].map((v, i) => v + ((b[n][i] ?? v) - v) * k);
	for (const L of ["R", "L"]) {
		const A = a["to" + L],
			B = b["to" + L];
		if (!A && !B) out["arm" + L] = [0, 1, 2, 3, 4, 5].map(i => mixed(a["arm" + L][i], b["arm" + L][i], k, i === 5 ? 1 : 0));
		else if (A && B) out["to" + L] = [...[0, 1, 2].map(i => A[i] + (B[i] - A[i]) * k), mixed(A[3], B[3], k, 0.5), (k < 0.5 ? A : B)[4]];
	}
	const fa = a.flat ?? 1,
		fb = b.flat ?? 1;
	out.flat = fa + (fb - fa) * k;
	return out;
}
const mixed = (a, b, k, d) => (a ?? d) + ((b ?? d) - (a ?? d)) * k;

/* ---------- many people ---------- */
const FARW = JOINTS * 3 + LIMBS.length,
	sq = v => Math.round(255 * Math.sqrt(Math.max(0, Math.min(1, v)))),
	one = new THREE.Color();
/* hair under a hat, as ffPress in look.js does it, for the shapes far away */
function pressed(g, hat, tail) {
	const c = g.clone(),
		p = c.getAttribute("position"),
		clay = c.getAttribute("clay"),
		h = M.ff_kh,
		n = Math.hypot(hat[0], 1, hat[1]);
	for (let i = 0; i < p.count; i++) {
		const q = [p.getX(i) / h, p.getY(i) / h, p.getZ(i) / h];
		if (tail === HIDDEN && clay.getW(i) >= 0.5) q[0] = q[1] = q[2] = 0;
		else if (tail && clay.getW(i) >= 0.5) {
			q[0] += Math.sign(q[0]) * tail[0];
			q[1] += tail[1];
			q[2] += tail[2];
		}
		const d = q.map((v, k) => v - CAP.c[k]),
			far = Math.hypot(d[0] / CAP.r[0], d[1] / CAP.r[1], d[2] / CAP.r[2]) / hat[3];
		let k = Math.max(0, Math.min(1, ((d[0] * hat[0] + d[1] + d[2] * hat[1]) / n - hat[2] + CAP.band) / CAP.band));
		k = k * k * (3 - 2 * k);
		/* deeper than near by: a simple hat has flat sides */
		const m = 1 + (Math.min(1, 0.925 / Math.max(far, 1e-3)) - 1) * k;
		p.setXYZ(i, ...d.map((v, a) => (CAP.c[a] + v * m) * h));
	}
	return c;
}
/* the head under the simple hair: a little smaller where hair or hat lie on it, so that no skin looks through */
function shy(g) {
	const c = g.clone(),
		p = c.getAttribute("position"),
		h = M.ff_kh,
		up = (a, b, x) => {
			const k = Math.max(0, Math.min(1, (x - a) / (b - a)));
			return k * k * (3 - 2 * k);
		};
	for (let i = 0; i < p.count; i++) {
		const [x, y, z] = [p.getX(i) / h, p.getY(i) / h, p.getZ(i) / h],
			brow = 0.09 * up(0.04, -0.1, z) /* in front the skin goes up to the hairline */,
			m = 1 - 0.1 * Math.max(up(0.13 + brow, 0.24 + brow, y), up(0.05, 0.16, z) * up(-0.2, -0.1, y));
		p.setXYZ(i, x * m * h, y * m * h, z * m * h);
	}
	return c;
}
/* a whole dressed person in one shape: far parts (far_<name>, made by tools/pack-people.mjs) side by side, colours and joints at every corner */
function farShape(P, list, sit) {
	const pos = [],
		nor = [],
		clay = [],
		tint = [],
		bone = [],
		ix = [],
		v = new THREE.Vector3(),
		n3 = new THREE.Matrix3();
	for (const x of list) {
		if ((x.hand && x.kind !== "hand") || x.u?.ff_pen || (x.item && sit) || x.clear) continue;
		let g = x.shape(P["far_" + x.name] || P[x.name]),
			at = x.at,
			slot = x.slot;
		if (x.face) g = shy(g);
		if (x.hair && x.hat) g = pressed(g, x.hat, x.tail);
		if (x.seat && sit) {
			g = x.seat(g);
			slot = x.seatSlot ?? slot;
		}
		if (x.item) {
			const [a, b, c, d, e, f] = x.u.ff_grip || x.u.ff_level || [0, 0, 0, 0, 0, 0];
			at = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(d, e, f)).setPosition(a, b, c);
		}
		if (at) n3.getNormalMatrix(at);
		const p = g.getAttribute("position"),
			n = g.getAttribute("normal"),
			c = g.getAttribute("clay"),
			from = pos.length / 3,
			who = {skin: 1, hair: 2, cloth: 3, bottom: 4}[x.own] || 0,
			kind = x.face ? 3 : x.hair ? 1 : x.own === "skin" || x.hand ? 0 : 2,
			limb = x.limb ? LIMBS.indexOf(x.limb) + 1 : 0;
		for (let i = 0; i < p.count; i++) {
			v.fromBufferAttribute(p, i);
			if (at) v.applyMatrix4(at);
			pos.push(v.x, v.y, v.z);
			v.fromBufferAttribute(n, i);
			if (at) v.applyMatrix3(n3).normalize();
			nor.push(v.x * 127, v.y * 127, v.z * 127, 0);
			for (let k = 0; k < 4; k++) clay.push(Math.round(c.getComponent(i, k) * 255));
			/* the colour number of the cloth becomes a colour */
			const z = x.acc ? Math.round(c.getY(i) * 15) : 0;
			let w = who,
				k = 0.25;
			if (z === 2) k *= 0.55;
			else if (z === 3) k *= 1.4;
			else if (z === 13 && x.first) w = 3;
			else if (z) {
				w = 0;
				one.set(z === 13 ? x.acc : z === 14 ? x.acc2 : PAL[z] || x.colour || "#ffffff");
			}
			if (!w) {
				if (!z || z === 2 || z === 3) one.set(x.colour || "#ffffff").multiplyScalar(k * 4);
				tint.push(sq(one.r), sq(one.g), sq(one.b), 255);
			} else tint.push(sq(k), sq(k), sq(k), 255);
			bone.push(slot, limb, w, kind);
		}
		const q = g.index;
		for (let i = 0; i < (q ? q.count : p.count); i++) ix.push(from + (q ? q.getX(i) : i));
	}
	const g = new THREE.BufferGeometry();
	g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
	g.setAttribute("normal", new THREE.BufferAttribute(new Int8Array(nor), 4, true));
	g.setAttribute("clay", new THREE.BufferAttribute(new Uint8Array(clay), 4, true));
	g.setAttribute("tint", new THREE.BufferAttribute(new Uint8Array(tint), 4, true));
	g.setAttribute("aBone", new THREE.BufferAttribute(new Uint8Array(bone), 4));
	g.setIndex(ix);
	return g;
}

/* Everybody else. begin(); add(…) for each person; end(). Nobody is kept: who is not added is not there.
   near: drawn part by part, every kind of part once for all; not near: one simple shape per outfit. Shadows always come from the simple shapes, so they cost almost nothing.
   shades: false = nobody throws a shadow (the scene draws round ones).
   fit(m): what the scene does to its materials (the round ground of the town) */
export class Crowd {
	constructor(P, {hq = true, most = 100, px = 320, fit = m => m, shades = hq} = {}) {
		Object.assign(this, {P, hq, most, fit, shades, group: new THREE.Group(), batches: new Map(), looks: new Map(), shapes: new Map()});
		this.at = atlas({rows: EYES.shapes.map((_, i) => i), px, fringe: P.fringe?.list || []});
		this.data = new Float32Array(FARW * most * 4);
		this.bones = {value: new THREE.DataTexture(this.data, FARW, most, THREE.RGBAFormat, THREE.FloatType)};
		this.far = this.fit(farMat(this.at, this.bones));
		this.kinds = new Set(HANDS.filter(k => P[k]));
		this.spare = [];
		this.used = 0;
		this.rows = 0;
	}
	/* a table as for makeAvatar({look}) -> the same person for add(); asked again with the same words it comes back at once */
	look(o) {
		const key = JSON.stringify(o);
		let L = this.looks.get(key);
		if (L) return L;
		o = {...PLAIN, ...o, face: {...o.face, row: o.face?.shape || 0}};
		const list = piecesOf(this.P, o, this.at);
		for (const x of list) {
			const m = x.mat(x.limb && {limb: {value: new THREE.Vector4()}}),
				u = m.userData;
			x.color = m.color.toArray();
			x.key = x.name + "|" + (x.hand || "") + "|" + (x.tail && x.hat ? "t" + x.tail : "") + u.key;
			x.values = Object.entries(u.own).map(([n, [, name]]) => [name, u.uniforms[n].value.toArray()]);
			x.again = u.again;
			if (x.face) x.row = u.uniforms.uWho.value.x;
			m.dispose();
		}
		/* colours of single persons do not make another shape */
		const {skin, hair, cloth, bottomCol, face, tall, build, ...form} = o;
		L = {o, key, list, form: JSON.stringify(form), sits: list.some(x => x.seat || x.item), row: list.find(x => x.face)?.row || 0, eye: 100 * eyeKind(o.face.iris), id: this.looks.size, colours: [skin, hair, cloth, bottomCol].map(c => new THREE.Color(c).toArray())};
		/* a student who tries many colours must not fill the memory */
		if (this.looks.size > 400) this.looks.clear();
		this.looks.set(key, L);
		return L;
	}
	begin() {
		for (const b of this.batches.values()) {
			b.was = b.sign;
			b.n = b.sign = 0;
		}
		for (const s of this.shapes.values()) s.list.length = s.first = 0;
		this.used = this.rows = 0;
	}
	/* something that everybody may hold for a while, for add({hold}): a part that knows its place in the hand (ff_grip, ff_level, ff_pen) */
	thing(part, words = {}, at = null) {
		const x = this.P[part] && this.look({extras: [{part, hand: 1, ...words}]}).list.find(x => x.name === part);
		/* at: lies there (Matrix4, seen from the person) instead of in the hand */
		return x ? (at ? {...x, item: null, free: at} : x) : null;
	}
	/* at: where the person stands (Matrix4, with their size); p: full pose (poseOf); seen: in the picture; near: with all details */
	add(L, at, p, {mood = "open", near = true, seen = true, hold = null} = {}) {
		if (this.used >= this.most) return null;
		const J = solve((this.spare[this.used] ||= joints()), p, L.o.build);
		J.kinds = this.kinds;
		this.used++;
		const cell = L.row + Math.max(0, MOODS.indexOf(mood));
		if (seen)
			for (const x of L.list) {
				/* clear glass (the helmet) is drawn as itself, also far away */
				if ((!near && !x.clear) || !wornNow(x, J)) continue;
				this.batch(x, J.sit).put(x, J, at, cell, L.id);
			}
		if (near && seen && hold) this.batch(hold, false).put(hold, J, at, cell, 0);
		if (this.shades || !near) {
			const s = this.shape(L, J.sit),
				e = (J.e ||= {at: new THREE.Matrix4()});
			/* a copy: rooms use one matrix for everybody in turn */
			e.at.copy(at);
			Object.assign(e, {J, L, cell});
			/* those in the picture first: the others only throw shadows */
			if (!near && seen) s.list.splice(s.first++, 0, e);
			else s.list.push(e);
		}
		return J;
	}
	batch(x, sit) {
		const bent = x.seat && sit,
			key = x.key + (bent ? "|sit" : "");
		let b = this.batches.get(key);
		if (!b) this.batches.set(key, (b = new Batch(this, x, bent ? x.seat(x.geo) : x.geo)));
		return b;
	}
	shape(L, sit) {
		const key = L.form + (L.sits && sit ? "|sit" : "");
		let s = this.shapes.get(key);
		if (s) return s;
		const g = farShape(this.P, L.list, L.sits && sit),
			put = (n, k) => {
				const a = new THREE.InstancedBufferAttribute(new Float32Array(this.most * k), k).setUsage(THREE.DynamicDrawUsage);
				g.setAttribute(n, a);
				return a;
			},
			mesh = new THREE.InstancedMesh(g, this.far, this.most);
		s = {mesh, list: [], first: 0, row: put("aRow", 1), cell: put("aCell", 1), c: ["aC1", "aC2", "aC3", "aC4"].map(n => put(n, 3))};
		mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
		mesh.name = "far";
		mesh.frustumCulled = false;
		mesh.castShadow = this.shades;
		mesh.userData.person = mesh.userData.moves = true;
		mesh.customDepthMaterial = this.far.userData.depth;
		mesh.count = 0;
		mesh.visible = false;
		/* the picture shows only the far ones, the shadow map everybody */
		mesh.onBeforeRender = () => (mesh.count = s.first);
		mesh.onBeforeShadow = () => (mesh.count = s.list.length);
		mesh.onAfterShadow = () => (mesh.count = s.first);
		this.shapes.set(key, s);
		this.group.add(mesh);
		return s;
	}
	end() {
		for (const b of this.batches.values()) b.close();
		for (const s of this.shapes.values()) {
			const {mesh, list} = s;
			list.forEach(({J, L, at, cell}, i) => {
				const r = this.rows++;
				let k = r * FARW * 4;
				for (const m of J.m) {
					const e = m.elements;
					for (let q = 0; q < 3; q++) {
						this.data[k++] = e[q];
						this.data[k++] = e[4 + q];
						this.data[k++] = e[8 + q];
						this.data[k++] = e[12 + q];
					}
				}
				for (const n of LIMBS) {
					J.limb[n].toArray(this.data, k);
					k += 4;
				}
				/* a hand in the pocket */
				for (const [h, q] of [
					["L", SLOT.handL],
					["R", SLOT.handR]
				])
					if (!J.hand[h]) this.data.fill(0, (r * FARW + q * 3) * 4, (r * FARW + q * 3) * 4 + 12);
				mesh.setMatrixAt(i, at);
				s.row.setX(i, r);
				s.cell.setX(i, cell + L.eye);
				s.c.forEach((a, q) => a.set(L.colours[q], i * 3));
			});
			mesh.visible = list.length > 0;
			mesh.count = s.first;
			if (list.length) for (const a of [mesh.instanceMatrix, s.row, s.cell, ...s.c]) upload(a, list.length);
		}
		if (this.rows) this.bones.value.needsUpdate = true;
	}
	/* for tests: how many different places the far shapes stand in */
	places() {
		return new Set([...this.shapes.values()].flatMap(s => s.list.map(e => e.at.elements.slice(12, 15).map(v => v.toFixed(2)).join()))).size;
	}
	dispose() {
		this.group.removeFromParent();
		for (const b of this.batches.values()) {
			b.mesh.dispose();
			b.mesh.material.dispose();
		}
		for (const s of this.shapes.values()) {
			s.mesh.dispose();
			s.mesh.geometry.dispose();
		}
		this.far.dispose();
		this.bones.value.dispose();
	}
}
const upload = (a, n) => {
	a.clearUpdateRanges();
	a.addUpdateRange(0, n * a.itemSize);
	a.needsUpdate = true;
};
/* one kind of part for everybody near who wears it */
class Batch {
	constructor(crowd, x, geo) {
		const g = new THREE.BufferGeometry(),
			mat = Object.assign(x.again(), {defines: {PEOPLE_CROWD: 1}}),
			most = crowd.most;
		g.index = geo.index;
		for (const n of ["position", "normal", "clay"]) g.setAttribute(n, geo.getAttribute(n));
		this.mesh = new THREE.InstancedMesh(g, crowd.fit(mat), most);
		this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
		this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(most * 3), 3);
		this.own = x.values.map(([name, v]) => {
			const a = new THREE.InstancedBufferAttribute(new Float32Array(most * v.length), v.length);
			g.setAttribute(name, a);
			return a;
		});
		if (x.limb) g.setAttribute("aLimb", (this.limb = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4).setUsage(THREE.DynamicDrawUsage)));
		if (x.face) this.who = this.own[0];
		Object.assign(this.mesh, {name: x.name, frustumCulled: false, castShadow: false, renderOrder: x.clear ? 2 : 0, count: 0, visible: false});
		this.mesh.userData.person = this.mesh.userData.moves = true;
		this.n = this.sign = this.was = 0;
		crowd.group.add(this.mesh);
	}
	put(x, J, at, cell, id) {
		const i = this.n;
		if (i >= this.mesh.instanceMatrix.count) return;
		this.n++;
		this.mesh.setMatrixAt(i, U.multiplyMatrices(at, placeOf(x, J)));
		this.mesh.instanceColor.set(x.color, i * 3);
		x.values.forEach(([, v], k) => this.own[k].set(v, i * v.length));
		if (this.limb) J.limb[x.limb].toArray(this.limb.array, i * 4);
		if (this.who) this.who.setX(i, cell);
		this.sign = (Math.imul(this.sign, 31) + id * 7 + i + 1) | 0;
	}
	close() {
		const {mesh, n} = this;
		mesh.visible = n > 0;
		mesh.count = n;
		if (!n) return;
		upload(mesh.instanceMatrix, n);
		if (this.limb) upload(this.limb, n);
		if (this.who) upload(this.who, n);
		/* colours only when somebody else sits there */
		if (this.sign === this.was) return;
		upload(mesh.instanceColor, n);
		for (const a of this.own) upload(a, n);
	}
}
const U = new THREE.Matrix4();
