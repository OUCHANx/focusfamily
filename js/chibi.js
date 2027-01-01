/* Focusfamily — the people: everybody who stands, walks and sits in the app. Shared by js/app/, js/folk.js and tools/.
   Shapes and their pictures come from assets/folk.glb (tools/pack-folk.mjs), light and colours from js/people/look.js, the drawn face from js/people/face.js, poses as numbers from js/people/poses.js,
   the bones from js/people/bones.js. When the file does not come, js/people/plain.js builds very simple parts of the same measures.
     Crowd        many people: near ones one draw call for every kind of part, far ones one for every kind of outfit; the bones of all in one picture of numbers, one line each
     makeAvatar   one dressed person with a face of their own (my own figure, creator, closet): a crowd of one
   Rules for everything that can be worn: docs/character/people.md */
import * as THREE from "three";
import {readParts as readFile, M, BACK, LAMP, atlas, cellNo, partMat, shadowMat, ghostMat, underHat, flatHood, laidEars, hangs, tones, linesOf, wordsOf, MOODS, WORDS, IRIS, INK, BROW, WHO, HEM, HAT, THINGS, WIDE, OWN, NONE, ROW, HAND, CLIP, ARCH, TAIL, BALL, lower} from "./people/look.js";
import {EYES} from "./people/face.js";
import {poseOf, walk, gait, wave, restOf, blend, carry, dangle, POSES, FOOT} from "./people/poses.js";
import {doing, BOOK, TOP} from "./people/desk.js";
import {solve, joints, held, NO} from "./people/bones.js";
import {handMesh, handShape, HAND_GLSL} from "./people/hands.js";
import {onTop, overBib, overThing, laid, loads, inBoots, bibOn, tuck, shorn, falls} from "./people/straps.js";
import {SKINS as SKIN, HAIR_COLS as HAIR, eyeFor} from "./avatar.js";
export {BACK, LAMP, M, MOODS, FOOT, POSES, poseOf, walk, wave, restOf, blend, carry, dangle, atlas, doing, BOOK, TOP};

export const EYE_STYLES = EYES.shapes.length;
export {SKIN, HAIR, eyeFor};
export {Touch, pageOf} from "./people/touch.js";
export const HEIGHTS = [0.93, 0.97, 1.01],
	BUILDS = [0.95, 1, 1.07];
/* the parts of a file, and the hands, which are made here (js/people/hands.js) and stand in no file */
export const readParts = (scene, P) => withHands(readFile(scene, P));
function withHands(P) {
	if (!P || P.handTex) return P;
	const h = handMesh(),
		tex = (data, w, rows, type, format = THREE.RGBAFormat) => {
			const t = new THREE.DataTexture(data, w, rows, format, type);
			t.colorSpace = THREE.NoColorSpace;
			t.needsUpdate = true;
			return t;
		},
		shapes = new Float32Array(h.n * h.place.length * 8),
		/* 64 points and an edge of one round each of the four grey pictures (EDGE in tools/pack-folk.mjs) */
		wide = 66,
		tone = new Uint8Array(wide * wide * 4),
		g = new THREE.BufferGeometry(),
		put = (name, data, size) => g.setAttribute(name, new THREE.BufferAttribute(data, size));
	h.place.forEach((p, s) => {
		for (let i = 0; i < h.n; i++)
			for (let k = 0; k < 3; k++) {
				shapes[(s * 2 * h.n + i) * 4 + k] = p[i * 3 + k];
				shapes[((s * 2 + 1) * h.n + i) * 4 + k] = h.turn[s][i * 3 + k];
			}
	});
	/* its picture like that of every part (ffPic in js/people/look.js): top left the shade, then how much of each colour (skin, rosy skin, nothing) */
	const at = i => Math.max(0, Math.min(63, i - 1)) / 63;
	for (let y = 0; y < wide; y++)
		for (let x = 0; x < wide; x++) {
			/* the edges between two colours are drawn sharper later (look.js); here they are to run into each other */
			const r = at(x),
				a = [1 - r, r].map(v => v ** (1 / 2.6)),
				sum = a[0] + a[1];
			[(0.6 + at(y) * 0.5) / 1.25, a[0] / sum, a[1] / sum, 0].forEach((v, q) => (tone[(y + (q >> 1) * wide) * 2 * wide + x + (q % 2) * wide] = Math.round(v * 255)));
		}
	put("position", h.place[0], 3);
	put("normal", h.turn[0], 3);
	put("uv", Float32Array.from(h.uv.flatMap(([r, s]) => [(r * 63 + 0.5) / 64, (((s - 0.6) / 0.5) * 63 + 0.5) / 64])), 2);
	put("skinIndex", Float32Array.from(h.bone.flatMap(([L]) => [NO["hand" + L], NO["fore" + L], 0, 0])), 4);
	put("skinWeight", Float32Array.from(h.bone.flatMap(([, w]) => [1 - w, w, 0, 0])), 4);
	put("aHand", Float32Array.from({length: h.n}, (_, i) => i), 1);
	g.setIndex(h.index);
	Object.assign(g.userData, {col: ["skin", "rosy"], rest: null, name: "hands", bent: true});
	P.hands = g;
	P.pics.hands = tex(tone, 2 * wide, 2 * wide, THREE.UnsignedByteType, THREE.RedFormat);
	P.pics.hands.magFilter = P.pics.hands.minFilter = THREE.LinearFilter;
	P.handTex = tex(shapes, h.n, h.place.length * 2, THREE.FloatType);
	wordsOf(P, "hands");
	/* the same hands in gloves: one colour of their own, nothing rosy (look {gloves}) */
	P.gloves = g.clone();
	P.gloves.userData = {col: ["own", "own"], rest: null, name: "gloves", bent: true};
	P.pics.gloves = P.pics.hands;
	P.far_gloves = P.far_hands;
	wordsOf(P, "gloves");
	return P;
}
/* the material of the hands: every corner stands where the shape of its hand says */
const handed = (m, P) => {
	const before = m.onBeforeCompile,
		key = m.customProgramCacheKey();
	m.customProgramCacheKey = () => key + "|hands";
	m.onBeforeCompile = (s, r) => {
		before.call(m, s, r);
		s.uniforms.uHand = {value: P.handTex};
		/* the words that look.js uses for the place and the normal of a corner */
		for (const [old, now] of [
			["centroid varying vec3 vRest,vRestN;", HAND_GLSL(ROW - 1) + "centroid varying vec3 vRest,vRestN;"],
			["ffLoad();", "ffHand();ffLoad();"],
			["ffTurn(normal)", "ffTurn(ffhN)"],
			["vRestN=normal;", "vRestN=ffhN;"],
			["vec3 transformed=position;", "vec3 transformed=ffhP;"]
		]) {
			if (!s.vertexShader.includes(old)) console.warn("hands: not in the vertex program any more:", old);
			s.vertexShader = s.vertexShader.replace(old, now);
		}
	};
	return m;
};
/* parts built from simple forms, when assets/folk.glb is missing */
export const plainParts = async () => (await import("./people/plain.js")).plainParts();

/* a number between 0 and 1 for every head: where the lights lie on its hair (ffDrop in js/people/look.js), the same on every screen */
const headNo = words => {
	let h = 7;
	for (const c of words.join()) h = (h * 31 + c.charCodeAt(0)) % 100003;
	return (h % 997) / 997;
};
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
	shoeAcc: null,
	gloves: null,
	extras: [],
	face: {},
	tall: 1,
	build: 1
};
/* the names of what somebody wears and whose near shape is not loaded (yet). Until then they are drawn as from afar (Crowd.ready) */
export const lacks = (P, look) => [...new Set(piecesOf(P, look).map(x => x.name))].filter(n => P[n].later);
const OUT = 22;
const SKIRTS = /^(pleat|plain|skirt)/,
	SHORT = /^shorts/,
	ALIAS = {neck_headphones: "neck_phones", top_jacket: "top_varsity"};
/* a part of this name, else the first one of its kind (an older file beside a newer catalogue, the simple people of plain.js) */
const pick = (P, kind, name) => (P[name] ? name : P[ALIAS[name]] ? ALIAS[name] : Object.keys(P).find(k => k.startsWith(kind)) || null);
/* trousers that go into boots, an overall that goes over the top and the top in it (piecesOf): a function for a place, or null. part: name -> shape */
const fitted = (x, g, part) => {
	if (x.under < 0) return tuck(g);
	if (x.cut) return shorn(x.cut);
	const a = x.bib && bibOn(onTop(g, part(x.bib))),
		b = x.into && inBoots(x.into, x.under);
	return a && b ? (...p) => b(...a(...p)) : a || b || null;
};
/* what hangs on a back or falls over it: a function for a place (piecesOf) */
const carried = (x, g, part) => {
	const top = part(x.on),
		bib = x.over && part(x.over);
	if (x.back) return overThing(g, part(x.back), top, bib);
	const on = onTop(g, top, part(x.hair), x.wrapped);
	/* the simple shapes have few corners */
	return bib ? overBib(on, bib, top, /^far_/.test(g.name || g.userData.name) ? 0.009 : 0.0025) : on;
};
/* the lowest corner of a part. The packer writes it down (tools/pack-folk.mjs), so that it is known before the near shape has come; without that word the simple shape is measured */
const low = (P, name) => (P[name].userData.low ??= (P[name].attributes ? P[name] : P["far_" + name])?.attributes?.position.array.reduce((s, v, i) => (i % 3 === 1 && v < s ? v : s), 9) ?? 0.4);
/* -> a list of pieces {name, kind: "head" | "hair" | "cloth", base: first own colour (look.js, THINGS), item: for the hand, hem: goes under the top, under: legs in a skirt end at this height} and the words of what is put on */
export function piecesOf(P, look) {
	const o = {...PLAIN, ...look},
		out = [],
		things = [],
		add = (name, more = {}) => name && P[name] && out.push({name, kind: "cloth", base: 0, ...more}),
		top = pick(P, "top_", "top_" + o.top),
		hair = pick(P, "hair", o.hairPart);
	add("head", {kind: "head"});
	add(hair, {kind: "hair"});
	add(top);
	const skirt = SKIRTS.test(o.bottom) && P.skirt_pleat,
		bottom = skirt ? (P["skirt_" + o.bottom] ? "skirt_" + o.bottom : "skirt_pleat") : P["pants_" + o.bottom] ? "pants_" + o.bottom : P.pants ? "pants" : null;
	/* an overall (extras.bib = the height of its waist) goes over a short top, of which nothing is drawn below that; under a coat one sees only its trousers */
	const bib = P[bottom]?.userData.bib,
		worn = P[top]?.userData.hem,
		tucked = bib && worn && (worn.low ?? worn.y) > 0.66;
	if (tucked) out.find(x => x.name === top).under = -bib;
	/* A coat (hem.low = four centimetres above its edge) lies on the lap where a skirt would lie too: of the skirt only what looks out below is there, and nothing of one that hardly would */
	const lap = skirt && !!worn?.low,
		gone = lap && worn.low - low(P, bottom) < 0.1;
	if (!gone) add(bottom, tucked ? {bib: top} : {hem: true, ...(bib ? {under: 0.74} : {}), ...(lap ? {cut: worn.low - 0.02} : {})});
	if (skirt || (SHORT.test(o.bottom) && bottom !== "pants") || !bottom) add(P["legs_" + o.legs] ? "legs_" + o.legs : "legs", {under: gone ? worn.low : bottom ? low(P, bottom) + (skirt ? 0.03 : 0.06) : 0});
	/* boots. extras.into = the height of their edge: legs and long trousers go into them. extras.over: long trousers hang over them, so that so many metres above the hem of these the shaft is no longer drawn */
	const shoe = pick(P, "shoe_", "shoe_" + o.shoe),
		{into, over} = P[shoe]?.userData || {},
		long = /^pants/.test(bottom) && !SHORT.test(o.bottom);
	if (into && !(long && over)) out.at(-1).into = into;
	add(shoe, long && over ? {under: low(P, bottom) + over} : {});
	/* the space suit has gloves: the same hands in one colour */
	if (o.gloves) things.push([o.gloves, o.gloves, o.gloves]);
	add(o.gloves && P.gloves ? "gloves" : "hands", {base: o.gloves ? THINGS : 0});
	for (const e of o.extras) {
		const name = P[e.part] ? e.part : ALIAS[e.part];
		if (!P[name]) continue;
		const base = THINGS + things.length * 3;
		if (base + 3 > WIDE - 3) break;
		things.push([e.col || "#ffffff", e.acc || o.acc, e.acc2 || o.acc2]);
		add(name, {base, item: e.hand ? (e.hand > 0 ? "R" : "L") : null, pen: !!e.pen, on: /^back_/.test(name) ? top : null});
		/* a hat brings the numbers that press the hair under it (ffHat in js/people/look.js). Two kinds of hats go by the hair, which says how wide and how high it stands (band, tools/pack-folk.mjs; without it as the short hair): headphones get their band from it, a crown sits higher and is a little wider on fuller hair */
		const h = P[name].userData.hat,
			b = P[hair]?.userData.band || [1.03, 1.03];
		if (h?.[3] < 0) {
			out.arch = [b[0], 0, 0, 0, 0, b[1], 0, 1.33 * (1 - b[1]), 0, 0, 1, 0];
			out.hat ||= [h[0], b[0] - h[1], h[2], h[1] - b[1]];
		} else if (h?.[3] > 2) {
			const up = Math.max(0, 0.1 * (b[1] - 1.03)),
				w = 1 + Math.max(0, 0.8 * (b[0] / 1.03 - 1));
			out.arch = [w, 0, 0, 0, 0, 1, 0, up, 0, 0, w, 0.02 * (1 - w)];
			out.hat ||= [h[0], h[1], h[2] + up, h[3]];
		} else out.hat ||= h;
	}
	/* long hair lies over what hangs on the back, only wings come out of it */
	const back = out.find(x => x.on && !P[x.name].userData.free);
	if (back) for (const x of out) if (x.kind === "hair" && falls(P["far_" + x.name] || P[x.name])) Object.assign(x, {on: top, back: back.name});
	for (const x of out) if (x.on && x.kind !== "hair" && P[x.name].userData.free) x.hair = hair;
	/* straps go over those of an overall */
	if (tucked) for (const x of out) if (x.on) x.over = bottom;
	/* a hood on the head: the one that the top has on its back is pressed flat under it */
	const coat = out.find(x => x.name === top);
	if (coat && out.hat?.[1] > 4 && !P[top]?.userData.stand) coat.flat = true;
	/* the round collar of that hood lies over a bow or a tie: they are not drawn at all, or a wing of the bow would look out */
	const wraps = out.some(x => P[x.name].userData.wraps);
	if (wraps) for (let i = out.length; i--; ) if (/^neck_(ribbon|tie)/.test(out[i].name)) out.splice(i, 1);
	/* the ring of the space helmet closes round the neck: headphones would come through it */
	if (out.some(x => x.name === "hat_helmet")) for (let i = out.length; i--; ) if (/^neck_(head)?phones/.test(out[i].name)) out.splice(i, 1);
	if (wraps) for (const x of out) if (x.on && x.kind !== "hair") x.wrapped = true;
	out.things = things;
	out.pin = pinned(P, out);
	/* bound hair: how far it hangs lower than its hair says */
	const tie = P[hair]?.userData.tail;
	out.tail = tie ? (out.hat ? lower(tie, out.hat) : [0, 0, 0]) : null;
	out.hem = P[top]?.userData.hem || null;
	/* round something thick the fingers stay more open */
	out.curl = P[out.find(x => x.item === "R" && !x.pen)?.name]?.userData.curl;
	out.hair = hair;
	return out;
}
/* how far the highest hat, ears or band that somebody wears stands above the hair, metres: the camera of a session keeps it below the clock */
export const tallOf = (P, look) => {
	const high = name => {
		const g = P["far_" + name] || P[name],
			u = P[name].userData;
		return (u.high ??= g.attributes?.position.array.reduce((s, v, i) => (i % 3 === 1 && v > s ? v : s), 0) ?? 0);
	};
	const list = piecesOf(P, look),
		up = list.hat?.[3] > 2 ? list.arch[7] : 0,
		/* a bun high on the head and the bow of a high tie count too, as long as no hat pushes them down (headphones do not) */
		bare = !(list.hat?.[3] > 0);
	return Math.max(0, ...list.filter(x => P[x.name].userData.hat).map(x => high(x.name) + up - 1.545), ...list.filter(x => bare && (x.kind === "hair" || /^pin_/.test(x.name))).map(x => high(x.name) - 1.555));
};
/* what decides how somebody stands (restOf in people/poses.js) */
export const wears = (o, P) => {
	const e = (o.extras || []).filter(x => P[x.part]),
		has = r => e.some(x => r.test(x.part)),
		held = e.find(x => x.hand > 0 && !x.pen);
	return {
		hold: held ? P[held.part].userData.pose || "hold" : false,
		bag: has(/^back_bag/) ? "one" : has(/^back_(rucksack|pack|satchel|frog|oxygen)/),
		back: has(/^back_/),
		skirt: SKIRTS.test(o.bottom) && !!P.skirt_pleat,
		/* hands go only into pockets that are drawn there, and not under an overall */
		pocket: /^(plain|hoodie|cathoodie|jacket|track|street|cardigan)$/.test(o.top) && o.bottom !== "overall",
		long: !!P[pick(P, "top_", "top_" + o.top)]?.userData.hem?.low
	};
};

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
		face: {shape: (av.eyes | 0) % EYE_STYLES, iris: av.eyeC || eyeFor(hair, skinCol || av.skin | 0), brow: av.brow | 0, mouth: av.mouth | 0, cheek: av.cheek | 0, blush: O.blush ?? 0.85},
		tall: HEIGHTS[av.ht ?? 1] ?? HEIGHTS[1],
		build: BUILDS[av.bd ?? 1] ?? 1
	};
}
/* the soft chalk colours of the 見本 people, in the rooms and on their card. The hair keeps its hue: mixed with cream it was a dusty brown on everybody */
export const paler = l => {
	const to = (c, k, x = "#f4f1ee") => "#" + new THREE.Color(c).lerp(new THREE.Color(x), k).getHexString(),
		h = {},
		c = new THREE.Color(l.hair);
	c.getHSL(h, THREE.SRGBColorSpace);
	l.skin = to(l.skin, 0.2, "#ffeedd");
	l.hair = "#" + c.setHSL(h.h, Math.min(0.5, h.s * 0.5 + 0.06), 0.5 + h.l * 0.42, THREE.SRGBColorSpace).getHexString();
	for (const k of ["cloth", "bottomCol"]) l[k] = to(l[k], 0.4);
	return l;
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
	s.scale.setScalar(0.2);
	s.visible = false;
	return s;
}

/* ---------- many people ---------- */
const HOLD = WIDE - 3,
	I = new THREE.Matrix4(),
	upload = (a, n) => {
		a.clearUpdateRanges();
		a.addUpdateRange(0, n * a.itemSize);
		a.needsUpdate = true;
	};
/* a shape of the crowd: the corners are shared with everybody who draws the part, only the list of who wears it is its own */
class Swarm {
	constructor(crowd, name, geo, mat, line) {
		const g = (this.geo = new THREE.BufferGeometry()),
			most = crowd.most;
		g.index = geo.index;
		for (const n in geo.attributes) g.setAttribute(n, geo.attributes[n]);
		g.setAttribute("aWho", (this.who = new THREE.InstancedBufferAttribute(new Float32Array(most * 2), 2).setUsage(THREE.DynamicDrawUsage)));
		const mesh = (this.mesh = new THREE.InstancedMesh(g, mat, most));
		mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
		this.mat = mesh.instanceMatrix.array;
		this.meshes = [mesh];
		if (line) {
			const l = (this.line = new THREE.InstancedMesh(g, line, 1));
			l.instanceMatrix = mesh.instanceMatrix;
			this.meshes.push(l);
		}
		for (const m of this.meshes) {
			Object.assign(m, {name, frustumCulled: false, castShadow: false, count: 0, visible: false});
			m.userData.person = m.userData.moves = true;
			crowd.group.add(m);
		}
		this.n = this.first = 0;
	}
	/* front: these stand first in the list (they get a line, or they are in the picture) */
	put(row, base, at, front) {
		let i = this.n;
		if (i * 2 >= this.who.array.length) return;
		this.n++;
		const a = this.mat,
			w = this.who.array;
		if (front) {
			const k = this.first++;
			if (k !== i) {
				a.copyWithin(i * 16, k * 16, k * 16 + 16);
				w[i * 2] = w[k * 2];
				w[i * 2 + 1] = w[k * 2 + 1];
			}
			i = k;
		}
		const e = at.elements;
		for (let q = 0; q < 16; q++) a[i * 16 + q] = e[q];
		w[i * 2] = row;
		w[i * 2 + 1] = base;
	}
	close() {
		const {n} = this;
		for (const m of this.meshes) m.visible = n > 0;
		this.mesh.count = n;
		if (this.lined) this.lined.value = this.line ? this.first : 0;
		if (this.line) {
			this.line.count = this.first;
			this.line.visible = this.first > 0;
		}
		if (!n) return;
		upload(this.mesh.instanceMatrix, n);
		upload(this.who, n);
	}
	dispose() {
		/* the corners stay for the others */
		this.geo.index = null;
		for (const n in this.geo.attributes) if (n !== "aWho") delete this.geo.attributes[n];
		this.geo.dispose();
		for (const m of this.meshes) m.dispose();
	}
}
/* Everybody. begin(); add(…) for each person; end(). Nobody is kept: who is not added is not there.
   near: drawn part by part, every kind of part once for all; not near: one simple shape per outfit. Shadows always come from the simple shapes, so they cost almost nothing.
   shades: false = nobody throws a shadow (the scene draws round ones).
   fit(m): what the scene does to its materials (the round ground of the town)
   at: the picture of the faces, if it is not the one for everybody */
export class Crowd {
	constructor(P, {hq = true, most = 100, px = 256, fit = m => m, shades = hq, at = null} = {}) {
		Object.assign(this, {P, hq, most, fit, shades, group: new THREE.Group(), batches: new Map(), looks: new Map(), shapes: new Map()});
		this.at = at || atlas({rows: EYES.shapes.map((_, i) => i), px});
		const lines = most + Math.ceil(P.fixed.length / WIDE) + 1,
			num = (w, h) => {
				const t = new THREE.DataTexture(new Float32Array(w * h * 4), w, h, THREE.RGBAFormat, THREE.FloatType);
				t.needsUpdate = true;
				return t;
			};
		this.bones = num(ROW, most);
		this.words = num(WIDE, lines);
		P.fixed.forEach((c, i) => this.words.image.data.set(tones.plain(c), ((lines - 1 - ((i / WIDE) | 0)) * WIDE + (i % WIDE)) * 4));
		this.numbers = {uBones: {value: this.bones}, uWords: {value: this.words}, uLine: {value: new THREE.Vector2(800, 1.3)}};
		this.face = {uFace: {value: this.at.tex}, uCells: {value: new THREE.Vector4(...this.at.cells, 0, 0)}, uFringe: {value: P.fringe?.tex || null}, uFringes: {value: P.fringe?.n || 0}};
		/* one line a person: where its bones go, how it stands, who it is */
		this.out = Array.from({length: most}, (_, i) => this.bones.image.data.subarray(i * ROW * 4, (i + 1) * ROW * 4));
		this.hands = this.out.map(o => o.subarray(HAND * 12, HAND * 12 + 12));
		this.joints = [];
		this.sits = new Array(most).fill("");
		this.used = 0;
		/* the camera of the last picture: whoever is large in it gets a line round them */
		this.eye = new THREE.Vector3();
		this.large = 1e9;
		this.see = (r, _, camera) => {
			const h = r.getCurrentViewport(V4).w / r.getPixelRatio();
			this.numbers.uLine.value.x = h;
			this.eye.setFromMatrixPosition(camera.matrixWorld);
			this.large = camera.isPerspectiveCamera ? (h * camera.projectionMatrix.elements[5]) / 2 : 1e9;
		};
	}
	/* a table as for makeAvatar({look}) -> the same person for add(); asked again with the same words it comes back at once */
	look(o) {
		const key = JSON.stringify(o);
		let L = this.looks.get(key);
		if (L) return L;
		o = {...PLAIN, ...o, face: o.face || {}};
		const list = piecesOf(this.P, o),
			w = new Float32Array(WIDE * 4),
			set = (i, c) => w.set(c, i * 4),
			f = o.face,
			ink = linesOf(o.hair),
			c = {arms: o.arms || o.cloth, bottom: o.bottomCol, bottomAcc: o.bottomAcc || o.acc, bottomAcc2: o.bottomAcc2 || o.acc2, sockAcc: o.sockAcc || o.sock, shoe: o.shoeCol, shoeAcc: o.shoeAcc || o.shoeCol};
		const skin = tones.skin(o.skin);
		set(0, skin);
		set(1, tones.rosy(o.skin));
		set(2, tones.hair(o.hair));
		set(3, tones.light(o.hair));
		for (let i = 4; i < IRIS; i++) set(i, tones[/^(cloth|arms|bottom|sock)$/.test(WORDS[i]) ? "cover" : "cloth"](c[WORDS[i]] || o[WORDS[i]] || "#ffffff", skin));
		set(IRIS, tones.plain(f.iris || "#a8622f"));
		set(INK, tones.plain(ink.ink));
		set(BROW, tones.plain(ink.brow));
		const cheek = f.cheek | 0;
		set(WHO, [this.P.fringe?.no[list.hair] ?? -1, cheek === 1 ? 0 : cheek === 3 ? 0.4 : (f.blush ?? 0.85) * (skin[1] > 0.5 ? 1 : 0.65) + (cheek === 2 ? 2 : 0), this.P[list.hair]?.userData.ears === 0 ? 1 : 0, headNo([list.hair, o.hair, o.skin, f.iris, f.shape])]);
		if (list.hem) set(HEM, [list.hem.y, list.hem.rx, list.hem.rz, list.hem.cz]);
		if (list.hat) set(HAT, list.hat.slice(0, 4));
		/* a hood in the colour of the top is as this is drawn */
		list.things.forEach((t, i) => t.forEach((x, k) => set(THINGS + i * 3 + k, x === o.cloth ? tones.cover(x, skin) : tones.cloth(x))));
		/* colours do not make another shape, only what is worn does */
		L = {o, key, list, skirt: list.some(x => /^(skirt|top)_/.test(x.name) && hangs(this.P["far_" + x.name] || this.P[x.name])), words: w, row: this.at.rows > 1 ? f.shape || 0 : 0, id: ++ids, form: list.map(x => x.name + (x.base ? "@" + x.base : "") + (x.under || x.into ? "_" : "")).join("|")};
		/* a student who tries many colours must not fill the memory */
		if (this.looks.size > 400) this.looks.clear();
		this.looks.set(key, L);
		return L;
	}
	begin() {
		for (const b of this.batches.values()) b.n = b.first = 0;
		for (const b of this.shapes.values()) b.n = b.first = 0;
		this.used = 0;
	}
	/* something that everybody may hold for a while, for add({hold}). at: lies there (Matrix4, seen from the person) instead of in the hand */
	thing(part, words = {}, at = null) {
		return this.P[part] ? {id: ++ids, name: part, at, colours: [words.col || "#ffffff", words.acc || PLAIN.acc, words.acc2 || PLAIN.acc2].map(c => tones.plain(c))} : null;
	}
	/* are the near shapes of everything that this person wears here? What is missing is asked for (P.want, js/app/files3d.js) */
	ready(L) {
		if (L.whole) return true;
		const miss = L.list.filter(x => this.P[x.name].later);
		for (const x of miss) this.P.want?.(x.name);
		return (L.whole = !miss.length);
	}
	/* at: where the person stands (Matrix4, with their size); p: full pose (poseOf); seen: in the picture; near: with all details */
	add(L, at, p, {mood = "open", near = true, seen = true, hold = null} = {}) {
		if (this.used >= this.most) return null;
		near &&= !seen || this.ready(L);
		const row = this.used++,
			out = this.out[row],
			J = (this.joints[row] ||= joints());
		/* the arms hang further out beside a wide coat */
		J.skirt = L.skirt && 1 + (L.list.hem?.low ? OUT * Math.max(0, L.list.hem.rx - 0.165) : 0);
		solve(p, L.o.build ?? 1, out, J);
		if (L.list.pin) clipOn(out, L.list.pin);
		if (L.list.tail !== null) tailOn(out, L.list.tail);
		if (L.list.arch) clipOn(out, L.list.arch, ARCH);
		out[(ROW - 1) * 4] = cellNo(this.at, L.row, mood);
		out[(ROW - 1) * 4 + 1] = handShape(J.hand.R, (!J.sit && L.list.curl) || J.curl.R, J.pen);
		out[(ROW - 1) * 4 + 2] = handShape(J.hand.L, J.curl.L, false);
		if (this.sits[row] !== L.id + (hold ? hold.id / 65536 : 0)) {
			/* somebody else sits there now */
			this.sits[row] = L.id + (hold ? hold.id / 65536 : 0);
			const d = this.words.image.data,
				k = row * WIDE * 4;
			d.set(L.words, k);
			if (hold) hold.colours.forEach((c, i) => d.set(c, k + (HOLD + i) * 4));
			this.words.needsUpdate = true;
		}
		let lined = false;
		if (near && seen && this.hq) {
			const e = at.elements,
				x = e[12] - this.eye.x,
				y = e[13] + 1 - this.eye.y,
				z = e[14] - this.eye.z;
			/* somebody alone stands in a group of their own (makeAvatar): this place says nothing about the camera, and they always get their line */
			lined = this.most === 1 || this.large * this.large > LINED * LINED * (x * x + y * y + z * z);
		}
		if (near && seen) {
			for (const x of L.list) {
				/* what somebody carries is put away on a chair; the pencil is only there while they write (pose: pen) */
				if (x.item) {
					if (x.pen ? !J.pen : J.sit) continue;
					held(this.hands[row], J, x.item, this.P[x.name].userData);
				}
				this.batch(x).put(row, x.base, at, lined);
			}
		}
		/* what lies on the lap (the book on a bench) is seen from afar too */
		if (hold && seen && (near || hold.at)) {
			hold.at ? lay(out, hold.at) : held(this.hands[row], J, "R", this.P[hold.name].userData);
			this.batch(hold).put(row, HOLD, at, lined);
		}
		if (this.shades || (!near && seen)) this.shape(L).put(row, 0, at, !near && seen);
		return J;
	}
	batch(x) {
		const key = x.name + (x.under || "") + (x.flat ? "~" : "") + (x.into || "") + (x.bib || "") + (x.cut || "") + (x.on ? "@" + x.on + "@" + (x.back || x.hair || "") + (x.wrapped ? "@" : "") + (x.over || "") : "");
		let b = this.batches.get(key);
		if (b) return b;
		const {P, numbers} = this,
			g = P[x.name],
			u = g.userData,
			pic = P.pics[x.name],
			kind = pic ? x.kind || "cloth" : "far",
			own = {...numbers, ...(kind === "head" || kind === "hair" || kind === "far" ? this.face : {}),
				...(kind === "hair" ? {uLined: {value: 0}} : {}), ...(x.under ? {uUnder: {value: x.under}} : {}), ...(pic ? {uPic: {value: pic}, uSlots: {value: new THREE.Vector4(...u.words)}} : {})},
			/* a thing without a picture shares the program of the simple shapes, where there are such */
			o = {hem: x.flat ? 2 : !!x.hem, under: !!x.under, clear: u.clear, lap: (u.lap && !x.under) || P[x.on]?.userData.lap ? 1 : 0, skirt: hangs(g) || (kind === "far" && this.shades)},
			geo = !pic ? amounts(P, x.name) : x.on ? laid(g, x.on + "@" + (x.back || x.hair || "") + (x.wrapped ? "@" : "") + (x.over || ""), () => carried(x, g, k => P[k])) : x.bib || x.cut || x.under < 0 || (x.into && !x.under) ? laid(g, "fit" + (x.bib || "") + (x.into || "") + (x.cut || ""), () => fitted(x, g, k => P[k])) : g,
			mat = more => {
				const m = partMat(kind, own, {...o, ...more});
				return this.fit(u.bent ? handed(m, P) : m);
			};
		b = new Swarm(this, x.name, geo, mat(), this.hq && pic ? mat({line: true}) : null);
		b.mesh.onBeforeRender = this.see;
		b.lined = own.uLined;
		/* shadows come from the simple shapes, whatever the scene says about its meshes */
		for (const m of b.meshes) {
			m.onBeforeShadow = () => (m.count = 0);
			m.onAfterShadow = () => (m.count = m === b.mesh ? b.n : b.first);
		}
		this.batches.set(key, b);
		return b;
	}
	/* a whole dressed person in one shape */
	shape(L) {
		let s = this.shapes.get(L.form);
		if (s) return s;
		this.far ||= this.fit(partMat("far", {...this.numbers, ...this.face}, {skirt: true}));
		this.dark ||= shadowMat(this.numbers);
		s = new Swarm(this, "far", farShape(this.P, L), this.far, null);
		const {mesh} = s;
		mesh.castShadow = this.shades;
		mesh.customDepthMaterial = this.dark;
		/* the picture shows only the far ones, the shadow map everybody */
		mesh.onBeforeRender = (r, q, c) => {
			mesh.count = s.first;
			this.see(r, q, c);
		};
		mesh.onBeforeShadow = () => (mesh.count = s.n);
		mesh.onAfterShadow = () => (mesh.count = s.first);
		this.shapes.set(L.form, s);
		return s;
	}
	/* the same shape once more, for what stands before somebody (ghostMat). It is drawn after the houses and before the people, so that nobody is painted over */
	ghost(L) {
		const s = new Swarm(this, "ghost", farShape(this.P, L), ghostMat(this.numbers), null),
			g = new THREE.Group();
		g.renderOrder = 1;
		this.group.renderOrder = 2;
		g.add(s.mesh);
		return s;
	}
	end() {
		for (const b of this.batches.values()) b.close();
		for (const s of this.shapes.values()) {
			s.close();
			s.mesh.count = s.first;
		}
		if (this.used) this.bones.needsUpdate = true;
	}
	/* for tests: how many different places the far shapes stand in */
	places() {
		const all = new Set();
		for (const s of this.shapes.values()) for (let i = 0; i < s.n; i++) all.add([12, 13, 14].map(k => s.mat[i * 16 + k].toFixed(2)).join());
		return all.size;
	}
	dispose() {
		this.group.removeFromParent();
		for (const b of [...this.batches.values(), ...this.shapes.values()]) {
			for (const m of b.meshes) m.material.dispose();
			b.dispose();
		}
		this.dark?.dispose();
		this.bones.dispose();
		this.words.dispose();
	}
}
let ids = 0;
/* so far beside the middle hangs the star of an earring (pin_earrings in tools/blender/folk/pins.py) */
const STAR = 0.1335;
const V4 = new THREE.Vector4(),
	/* points of the screen for a metre: from here on somebody gets a line round them */
	LINED = 130;
/* a thing that lies in its place: the matrix of the bone HAND */
const lay = (out, m) => {
	const e = m.elements,
		o = HAND * 12;
	for (let i = 0; i < 3; i++) for (let k = 0; k < 4; k++) out[o + i * 4 + k] = e[k * 4 + i];
};

/* A pin sits on the hair that is worn: extras.clip of the pin says which of the places in extras.clip of the hair (tools/pack-folk.mjs) are its own, without a hat and with one -> its matrix as the head sees it, three lines */
function pinned(P, list) {
	const pin = list.find(x => x.kind !== "hair" && (P[x.name].userData.clip || P[x.name].userData.ears)),
		hair = P[list.find(x => x.kind === "hair")?.name]?.userData,
		all = hair?.clip,
		lobe = hair?.lobe || [1, 0, 0, 1, 0, 0];
	/* earrings: how much further out, lower and nearer to the front the star hangs where locks cover that ear, so that they do not hide it. Each side by itself, in one matrix: half of the difference grows with x */
	if (pin && P[pin.name].userData.ears) {
		const [r, l] = [lobe.slice(0, 3), lobe.slice(3)],
			mid = i => (r[i] + l[i]) / 2,
			to = i => (r[i] - l[i]) / 2;
		return [mid(0), 0, 0, to(0) * STAR, to(1) / STAR, 1, 0, mid(1), to(2) / STAR, 0, 1, mid(2)];
	}
	if (!pin || !all) return null;
	const [x, y, z, ...n] = all[P[pin.name].userData.clip[list.hat ? 1 : 0]],
		at = list.hat ? underHat([x, y, z], list.hat) : [x, y, z],
		l = Math.hypot(n[0], n[2]),
		/* to the right of whoever looks at it, up, out of the hair */
		r = [n[2] / l, 0, -n[0] / l],
		u = [n[1] * r[2], n[2] * r[0] - n[0] * r[2], -n[1] * r[0]];
	return [0, 1, 2].flatMap(i => [r[i], u[i], n[i], at[i]]);
}
/* bone CLIP (or ARCH) = head x place */
const clipOn = (out, m, bone = CLIP) => {
	const h = NO.head * 12,
		o = bone * 12;
	for (let i = 0; i < 3; i++) for (let k = 0; k < 4; k++) out[o + i * 4 + k] = out[h + i * 4] * m[k] + out[h + i * 4 + 1] * m[4 + k] + out[h + i * 4 + 2] * m[8 + k] + (k === 3 ? out[h + i * 4 + 3] : 0);
};

/* bone TAIL = the head, but s metres lower and k more for every metre behind z (lower in js/people/look.js); s < 0: small as a grain in the middle of the head */
const tailOn = (out, [s, k, z, b = 0]) => {
	const h = NO.head * 12,
		o = TAIL * 12;
	for (let i = 0; i < 12; i++) out[o + i] = s < 0 ? out[h + i] * 0.001 : out[h + i] - (i % 4 === 3 ? out[h + i - 2] * (s - k * z) - out[h + i - 1] * b : i % 4 === 2 ? out[h + i - 1] * k : 0);
	if (s < 0) for (let r = 0; r < 12; r += 4) out[o + r + 3] = out[h + r] * BALL[0] + out[h + r + 1] * BALL[1] + out[h + r + 2] * BALL[2] + out[h + r + 3];
};

/* ---------- people far away ---------- */
/* A whole dressed person in one shape: the simple parts (far_<name>) side by side, four bones, the amounts of three colours and the words of them at every corner. Kept for everybody who loads the same file */
const shapes = new WeakMap();
function farShape(P, L) {
	let all = shapes.get(P);
	if (!all) shapes.set(P, (all = new Map()));
	let g = all.get(L.form);
	if (g) return g;
	g = joined(
		P,
		/* from afar nothing is clear: a part that is all glass stays away */
		L.list.filter(x => !x.item && P[x.name]?.userData.clear !== 0),
		L.list.hem,
		L.list.hat
	);
	all.set(L.form, g);
	return g;
}
/* a thing without a picture, for near by */
const amounts = (P, name) => {
	const g = P[name];
	return (g.userData.plain ||= joined(P, [{name, base: 0, own: true}], null));
};
function joined(P, list, hem, hat) {
	const parts = list.map(x => ({x, g: P["far_" + x.name] || P[x.name], u: P[x.name].userData})).filter(q => q.g),
		n = parts.reduce((s, q) => s + q.g.attributes.position.count, 0),
		pos = new Float32Array(n * 3),
		nor = new Int8Array(n * 4),
		bone = new Uint8Array(n * 4),
		load = new Uint8Array(n * 4),
		amount = new Uint8Array(n * 4),
		word = new Uint8Array(n * 4),
		ix = [];
	let from = 0;
	for (const {x, g, u} of parts) {
		const p = g.attributes.position,
			m = g.attributes.normal,
			J = g.attributes.skinIndex,
			W = g.attributes.skinWeight,
			C = g.attributes.color,
			/* the thing knows its own colours as numbers from OWN on; in a whole person their place is known */
			w = u.words.map(k => (k >= OWN && k < NONE && !x.own ? x.base + k - OWN : k)),
			far = k => P["far_" + k] || P[k],
			on = (x.on && carried(x, g, far)) || fitted(x, g, far);
		for (let i = 0; i < p.count; i++) {
			const k = from + i;
			let a = p.getX(i),
				y = p.getY(i),
				b = p.getZ(i);
			let bag = 0,
				rides = null;
			if (hat && x.kind === "hair" && J.getX(i) !== TAIL) [a, y, b] = underHat([a, y, b], hat);
			if (hat?.[1] > 4 && x.kind === "head") [a, y, b] = laidEars([a, y, b]);
			if (x.flat) [a, y, b, bag] = flatHood([a, y, b]);
			if (on) {
				rides = on.bones?.(a, y, b, loads(g, i));
				[a, y, b] = on(a, y, b);
			}
			if (x.hem && hem) {
				/* low: a long top lies over a skirt down to here */
				const t = Math.max(0, Math.min(1, (y - (hem.low ?? hem.y) + 0.06) / 0.05)),
					far = Math.hypot(a / hem.rx, (b - hem.cz) / hem.rz),
					q = 1 + (Math.min(1, (hem.low ? 0.78 : 0.93) / Math.max(far, 0.01)) - 1) * t * t * (3 - 2 * t);
				a *= q;
				b = (b - hem.cz) * q + hem.cz;
			}
			pos[k * 3] = a;
			pos[k * 3 + 1] = y;
			pos[k * 3 + 2] = b;
			for (let q = 0; q < 3; q++) nor[k * 4 + q] = Math.round(m.getComponent(i, q) * 127);
			for (let q = 0; q < 4; q++) {
				bone[k * 4 + q] = rides ? rides[q][0] : J.getComponent(i, q);
				load[k * 4 + q] = Math.round((rides ? rides[q][1] : W.getComponent(i, q)) * 255);
				amount[k * 4 + q] = C ? Math.round(C.getComponent(i, q) * 255) : q === 3 ? 204 : q ? 0 : 255;
				word[k * 4 + q] = w[q];
			}
			if (bag > 0.5) amount.set([255, 0, 0], k * 4);
		}
		/* a leg under a skirt ends at the knee: its corners above are brought down there and go with the knee, so that a thigh never looks through the simple skirt */
		if (x.under < 0) {
			/* a top in an overall ends inside the waist of that */
			for (let i = 0; i < p.count; i++) {
				if (p.getY(i) > -x.under || Math.abs(p.getX(i)) > 0.2) continue;
				pos[(from + i) * 3] *= 0.7;
				pos[(from + i) * 3 + 1] = -x.under;
				pos[(from + i) * 3 + 2] *= 0.7;
			}
		} else if (x.under) {
			const knee = [-1, 1].map(s => {
				let best = 0,
					d = 9;
				for (let i = 0; i < p.count; i++) if (p.getX(i) * s > 0 && Math.abs(p.getY(i) - x.under + 0.02) < d) d = Math.abs(p.getY((best = i)) - x.under + 0.02);
				return from + best;
			});
			for (let i = 0; i < p.count; i++) {
				if (p.getY(i) <= x.under) continue;
				const k = from + i,
					o = knee[p.getX(i) > 0 ? 1 : 0];
				pos[k * 3 + 1] = x.under;
				bone.copyWithin(k * 4, o * 4, o * 4 + 4);
				load.copyWithin(k * 4, o * 4, o * 4 + 4);
			}
		}
		if (x.into) {
			/* the simple leg has no corners at the edge of a boot: all that are lower end there in a narrow ring and go with the shin */
			for (let i = 0; i < p.count; i++) {
				if (p.getY(i) >= x.into) continue;
				const k = from + i,
					right = p.getX(i) > 0,
					m = right ? 0.0865 : -0.0865,
					a = p.getX(i) - m,
					b = p.getZ(i) - 0.022,
					r = 0.038 / Math.max(Math.hypot(a, b), 0.001);
				pos.set([m + a * r, x.into - 0.004, 0.022 + b * r], k * 3);
				bone.set([right ? NO.shinR : NO.shinL, 0, 0, 0], k * 4);
				load.set([255, 0, 0, 0], k * 4);
			}
		}
		const q = g.index;
		for (let i = 0; i < q.count; i += 3) {
			const a = q.getX(i),
				b = q.getX(i + 1),
				c = q.getX(i + 2);
			if (!(x.under > 0 || x.cut) || Math.min(p.getY(a), p.getY(b), p.getY(c)) < (x.cut || x.under)) ix.push(from + a, from + b, from + c);
		}
		from += p.count;
	}
	const g = new THREE.BufferGeometry();
	g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
	g.setAttribute("normal", new THREE.BufferAttribute(nor, 4, true));
	g.setAttribute("skinIndex", new THREE.BufferAttribute(bone, 4));
	g.setAttribute("skinWeight", new THREE.BufferAttribute(load, 4, true));
	g.setAttribute("aAmount", new THREE.BufferAttribute(amount, 4, true));
	g.setAttribute("aWords", new THREE.BufferAttribute(word, 4));
	g.setIndex(ix);
	return g;
}
/* ---------- one dressed person ---------- */
/* -> {root, headG, pose(p), mood(name), tick(dt, …), wave(sec), mark(kind), setColors, dispose}. root stands on the floor and looks to -z.
   shades: false on a stage without shadows: the simple shape that throws them, and its program for the graphics chip, are not made there */
export function makeAvatar(P, av = {}, {hq = true, seated = false, outfit = null, look = null, id = null, rest = null, px = hq ? 512 : 384, shades = hq, ghost = false, ...colours} = {}) {
	let o = look || lookOf(av, {outfit, ...colours});
	const f = o.face || {},
		cheek = f.cheek & 1 ? f.cheek : 0 /* these two are in the drawing itself */,
		crowd = new Crowd(P, {hq, most: 1, shades, at: atlas({rows: [f.shape || 0], px, brow: f.brow || 0, mouth: f.mouth || 0, cheek})}),
		root = new THREE.Group(),
		headG = new THREE.Group(),
		J0 = joints();
	let L = crowd.look(o),
		veil = null,
		mood = "open",
		last = J0,
		now = null;
	headG.matrixAutoUpdate = false;
	root.add(headG, crowd.group);
	const markSp = markSprite();
	markSp.position.set(-0.27, 0.22, 0);
	headG.add(markSp);
	const tall = o.tall ?? 1,
		S = {t: 0, walk: 0, ph: 0, run: 0, waveFrom: 0, waveUntil: 0, blinkAt: 1.5 + Math.random() * 3, blinkEnd: 0, look: 0, lookAt: 6 + Math.random() * 5, lookEnd: 0, lookDir: 0, rest: rest || restOf(id ?? 1, wears(o, P))},
		how = {mood: "open", near: true, seen: true, hold: null},
		draw = () => {
			how.mood = mood;
			crowd.begin();
			last = crowd.add(L, I, now, how);
			crowd.end();
		};
	const api = {
		root,
		headG,
		crowd,
		get head() {
			return crowd.batches.get("head")?.mesh || crowd.group.children[0];
		},
		get skin() {
			return api.head.material;
		},
		get joints() {
			return last;
		},
		get look() {
			return o;
		},
		state: S,
		/* a word or a table of poses.js; cheap enough for every picture */
		pose(p) {
			if (POSES[p + "_skirt"]) {
				const w = wears(o, P);
				p += w.long ? "_coat" : w.skirt ? "_skirt" : "";
			}
			now = p.legL && p.armL && p.handL !== undefined ? p : poseOf(p);
			draw();
			const m = crowd.out[0],
				k = NO.head * 12,
				e = headG.matrix.elements,
				[x, y, z] = M.ff_head;
			for (let i = 0; i < 3; i++) {
				for (let q = 0; q < 3; q++) e[q * 4 + i] = m[k + i * 4 + q];
				e[12 + i] = m[k + i * 4] * x + m[k + i * 4 + 1] * y + m[k + i * 4 + 2] * z + m[k + i * 4 + 3];
			}
			headG.matrixWorldNeedsUpdate = true;
			/* on a chair all heads are at the same height, as desks and cameras expect */
			root.scale.setScalar(last.sit ? 1 : tall);
			return api;
		},
		mood(name) {
			name = MOODS.includes(name) ? name : "open";
			if (name !== mood) {
				mood = name;
				crowd.out[0][(ROW - 1) * 4] = cellNo(crowd.at, 0, mood);
				crowd.bones.needsUpdate = true;
			}
			return api;
		},
		/* breathing, blinking, looking around, walking (moving: metres a second, for somebody of 1.56 m), waving. quiet: only blinks; to: the head stays turned there (to whoever looks at the picture). Returns when the next visible change is due */
		tick(dt, {moving = 0, mood = null, reduced = false, quiet = false, to = 0} = {}) {
			const still = reduced || quiet;
			S.t += dt;
			const t = S.t;
			S.walk += ((moving ? 1 : 0) - S.walk) * Math.min(1, dt * 10);
			if (moving) {
				const [fast, run] = gait(moving);
				S.ph += dt * fast;
				S.run = run;
			}
			else if (S.walk < 0.02) S.walk = S.ph = 0;
			const wv = !reduced && t < S.waveUntil && !moving ? Math.min(1, (S.waveUntil - t) / 0.25, (t - S.waveFrom) / 0.25) : 0,
				breathe = still ? 0 : Math.sin((t * 2 * Math.PI) / 3.6);
			if (!still && !moving && t > S.lookAt) {
				S.lookDir = (Math.random() - 0.5) * 0.8;
				S.lookEnd = t + 1.4 + Math.random();
				S.lookAt = t + 6 + Math.random() * 6;
			}
			S.look += ((t < S.lookEnd && !moving && !still ? S.lookDir * (to ? 0.3 : 1) : 0) + Math.max(-0.6, Math.min(0.6, to)) - S.look) * Math.min(1, dt * 4);
			let p = poseOf(S.rest);
			if (S.walk > 0.02) {
				p = blend(p, carry(poseOf(walk(S.ph, 1.1, S.run)), S.rest), S.walk);
			}
			if (wv > 0) p = blend(p, carry(poseOf(wave(t)), S.rest, true), wv);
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
		/* how much of me shows through what stands before me, 0 to 1 (makeAvatar({ghost: true})) */
		through(k) {
			if (!veil) return;
			veil.mesh.material.userData.k.value = k;
			veil.mesh.visible = k > 0;
		},
		/* "sparkle" | "zz" | "bang" | null */
		mark(kind) {
			const k = MARKS[kind];
			markSp.visible = k != null;
			if (k != null) markSp.material.map.offset.set(k / 3, 0);
		},
		/* new colours without building the person again */
		setColors({cloth: c, hair: h, skin: k} = {}) {
			o = {...o, ...(c ? {cloth: c} : {}), ...(h ? {hair: h} : {}), ...(k ? {skin: k} : {})};
			L = crowd.look(o);
			if (now) draw();
		},
		/* shapes and pictures are shared and stay */
		dispose() {
			root.removeFromParent();
			veil?.mesh.material.dispose();
			veil?.dispose();
			crowd.dispose();
			markSp.material.map.dispose();
			markSp.material.dispose();
		}
	};
	if (ghost) {
		veil = crowd.ghost(L);
		root.add(veil.mesh.parent);
		veil.put(0, 0, I, true);
		veil.close();
		api.through(0);
	}
	seated ? api.pose("seat") : api.tick(0);
	return api;
}
