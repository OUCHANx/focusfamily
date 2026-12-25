/* The frame of the 3D: quality, when a picture is drawn, the times of day, building and rebuilding (build3D). */
/* ---- links: written by tools/fmt.mjs ---- */
import {No3D, goPlace, setBuildReady, switchMap} from "./go.js";
import {I18N} from "./words.js";
import {$} from "./base.js";
import {store} from "./store.js";
import {P} from "./prefs.js";
import {track, track1} from "./records.js";
import {msg} from "./toast.js";
import {pip} from "./todo.js";
import {Dim} from "./calm.js";
import {Presence} from "./presence.js";
import {select} from "./panel.js";
import {Travel} from "./profile.js";
import {curView} from "./boot.js";
export {Quality, Draw, GL3, glHost, mergeStill, coarse, GRADE, dayPart, flowOf, flowRow, nextPart, GROUND, CHAIR,
	NIGHT_ROOMS, Map3D, townDay, seenTown, setSeenTown, seen3D, beenHidden, track3D, OVERTAKEN, draw3D, redraw3D};
/* ---- end of links ---- */
/* ================= 3D library (render on demand: no frame loop) ================= */
/* ---------- quality: 自動 / きれい / かるい (P.q) ----------
   "low" builds the light scene (simple materials, no shadows, no glow, pixel ratio 1, one resting frame every 5 s).
   "auto" starts light on a weak device, or when the first ten frames of an earlier visit in the last week were slow. While it runs it only ever steps down:
   shadows, then glow, then pixel ratio, then the breathing and writing of the people. Limits: docs/design/3d-budget.md */
const Quality = (() => {
	const WEEK = 7 * 864e5,
		SLOW = 40,
		/* iPhones and iPads hide how many cores they have, so for them only the measured frames count */
		apple =
			/iPhone|iPad|iPod/.test(navigator.userAgent) ||
			(/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1),
		small = () => Math.min(innerWidth, innerHeight) < 600,
		weak = () => navigator.deviceMemory <= 4 || (!apple && navigator.hardwareConcurrency <= 4 && small());
	let first = [],
		skip = 3,
		mean = 0,
		slowSince = 0;
	const q = {
		down: 0,
		small,
		low: () => P.q === "low" || (P.q !== "high" && (weak() || Date.now() - store.get("slow3d", 0) < WEEK)),
		watching: () => P.q === "auto" && q.down < 4 && !q.low(),
		/* a new scene compiles its shaders in its first frames: those do not count */
		fresh(anew) {
			skip = 3;
			if (first || anew) first = [];
			slowSince = mean = 0;
		},
		/* ms: how long the browser needed until it could show the next picture after a drawn one */
		sample(ms, at) {
			if (!q.watching() || document.hidden || ms > 2000 || skip-- > 0) return;
			skip = 0;
			if (first && first.push(ms) === 10) {
				const avg = first.reduce((a, b) => a + b) / 10;
				first = null;
				if (avg > SLOW) {
					store.set("slow3d", Date.now());
					q.down = 4;
					Map3D.applyLevel?.();
					return;
				}
			}
			mean = mean ? mean * 0.7 + ms * 0.3 : ms;
			if (mean <= SLOW) slowSince = 0;
			else if (!slowSince) slowSince = at;
			else if (at - slowSince > 3000) {
				q.down++;
				slowSince = mean = 0;
				Map3D.applyLevel?.();
			}
		}
	};
	return q;
})();
/* ---------- when the 3D is drawn ----------
   No loop runs by itself. A frame is drawn because something asked for it (Draw.log counts the reasons), or because the scene in view is alive:
     town   30 a second for 20 s after the last touch, then 10 a second while the train moves in view, nothing after 60 s
     room   10 a second for 10 s after a touch, then 4; one every 5 s in the light quality or with reduced motion
     never  while the page is hidden, or the dim screen, a dialog or a panel lies over the whole stage
   What was asked for meanwhile is drawn once when the stage is free again. */
const Draw = (() => {
	const log = (window.__ffDraw = {
			n: 0,
			by: {},
			/* what the graphics chip holds right now (tools/perf.mjs) */
			gl: () => GL3 && {...GL3.r.info.memory, programs: GL3.r.info.programs.length}
		}),
		SHEETS = ["travel", "places", "friends", "drawer", "reward", "bcard", "chatP", "spkP", "prof", "hudL"],
		stage = $("stage");
	const over = e => {
		if (!e || e.hidden) return false;
		const a = e.getBoundingClientRect(),
			b = stage.getBoundingClientRect();
		return a.left <= b.left + 2 && a.top <= b.top + 2 && a.right >= b.right - 2 && a.bottom >= b.bottom - 2;
	};
	const D = {
		log,
		touched: performance.now(),
		covered: () =>
			document.hidden ||
			curView !== "room" ||
			!$("sleep").hidden ||
			!!document.querySelector("dialog[open]") ||
			SHEETS.some(id => over($(id)))
	};
	const wake = () => Map3D.wake?.();
	const ob = new MutationObserver(wake);
	for (const id of ["sleep", ...SHEETS])
		if ($(id)) ob.observe($(id), {attributes: true, attributeFilter: ["hidden", "class"]});
	document.addEventListener("close", wake, true);
	document.addEventListener("visibilitychange", wake);
	addEventListener("hashchange", () => setTimeout(wake));
	for (const ev of ["pointerdown", "pointermove", "wheel", "keydown", "touchmove"])
		addEventListener(
			ev,
			() => {
				const was = D.touched;
				D.touched = performance.now();
				if (D.touched - was > 400) wake();
			},
			{passive: true, capture: true}
		);
	return D;
})();
/* ---------- one WebGL renderer for the whole visit ----------
   Rooms swap the scene; the canvas and the compiled effects stay. Only a lost context that does not come back makes a new one. */
let GL3 = null;
function glHost(THREE, light) {
	if (GL3?.light === light) return GL3;
	GL3?.free();
	/* smooth edges: the light quality has no effects, so its canvas smooths them itself; the normal quality draws the scene into its own smoothed buffer (samples in fit)
	   and would only pay twice. A canvas cannot change this later, so changing the quality makes a new one */
	const r = new THREE.WebGLRenderer({antialias: light, powerPreference: "low-power"}),
		/* losses: how often the context went away; redo: a build stopped because of that */
		h = {r, light, post: null, losses: 0, redo: false};
	r.outputColorSpace = THREE.SRGBColorSpace;
	r.toneMapping = THREE.ACESFilmicToneMapping;
	r.shadowMap.type = THREE.PCFSoftShadowMap;
	r.shadowMap.autoUpdate = false;
	let lostT = 0;
	r.domElement.addEventListener("webglcontextlost", () => {
		h.losses++;
		clearTimeout(lostT);
		lostT = setTimeout(() => {
			if (GL3 !== h) return;
			GL3 = null;
			h.drop();
			draw3D();
		}, 4000);
	});
	r.domElement.addEventListener("webglcontextrestored", () => {
		clearTimeout(lostT);
		/* a picture that was cut off half-way leaves these two behind */
		r.autoClear = true;
		r.setRenderTarget(null);
		if (h.redo) {
			h.redo = false;
			draw3D();
		} else Map3D.restored?.();
	});
	h.drop = () => {
		Map3D.destroy?.();
		h.free();
	};
	h.free = () => {
		h.post?.composer.dispose();
		r.dispose();
		r.forceContextLoss();
		r.domElement.remove();
	};
	return (GL3 = h);
}
/* ---------- shapes that never move are drawn together ----------
   Every plain shape of the scenery becomes part of one big shape per material (its colour goes into the corners), so a room needs tens of draw calls instead of
   hundreds. Walls that hide keep their own group; so does everything below a group marked userData.unit (a building: outside the view it is skipped as a whole)
   or userData.moves (a train car). Returns the single shapes, now out of the scene: the camera of a seated view still asks them what is in its way. */
const stillKey = m =>
	[
		m.type,
		m.side,
		m.alphaTest,
		m.fog,
		m.roughness,
		m.metalness,
		m.emissive?.getHex(),
		m.emissiveIntensity,
		m.userData.tone,
		m.userData.place,
		m.envMapIntensity,
		m.toneMapped,
		m.depthWrite,
		m.depthTest,
		m.flatShading,
		m.wireframe,
		m.polygonOffset
	].join();
async function mergeStill(THREE, scene, still, slice) {
	const single = [],
		groups = new Map(),
		inv = new THREE.Matrix4(),
		rel = new THREE.Matrix4(),
		nm = new THREE.Matrix3(),
		v = new THREE.Vector3(),
		plain = THREE.Material.prototype.onBeforeCompile;
	scene.updateMatrixWorld(true);
	for (const o of still) {
		const m = o.material,
			g = o.geometry;
		if (
			!o.parent ||
			o.isInstancedMesh ||
			Array.isArray(m) ||
			!m.visible ||
			!o.visible ||
			m.transparent ||
			o.renderOrder ||
			!g.attributes.position ||
			g.attributes.clay ||
			(!g.attributes.normal && !m.isMeshBasicMaterial) ||
			g.morphAttributes.position ||
			o.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender
		)
			continue;
		let at = o.parent;
		while (at !== scene && at && !(at.userData.wall || at.userData.unit || at.userData.moves)) at = at.parent;
		if (!at) continue;
		const own =
				m.map || m.normalMap || m.roughnessMap || m.emissiveMap || m.aoMap || m.onBeforeCompile !== plain,
			k = [at.uuid, own ? m.uuid : stillKey(m), o.castShadow, o.receiveShadow].join("|");
		(groups.get(k) || groups.set(k, {at, own, list: []}).get(k)).list.push(o);
	}
	for (const {at, own, list} of groups.values()) {
		if (list.length < 2) continue;
		await slice();
		let nv = 0,
			ni = 0;
		for (const {geometry: g} of list) {
			nv += g.attributes.position.count;
			ni += (g.index || g.attributes.position).count;
		}
		const m0 = list[0].material,
			tint = !own || m0.vertexColors,
			pos = new Float32Array(nv * 3),
			nor = m0.isMeshBasicMaterial ? null : new Float32Array(nv * 3),
			uv = own && list.every(o => o.geometry.attributes.uv) ? new Float32Array(nv * 2) : null,
			col = tint ? new Float32Array(nv * 3) : null,
			idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
		inv.copy(at.matrixWorld).invert();
		let a = 0,
			b = 0;
		for (const o of list) {
			const g = o.geometry,
				p = g.attributes.position,
				n = g.attributes.normal,
				c = o.material.vertexColors && g.attributes.color,
				u = g.attributes.uv,
				k = own ? null : o.material.color;
			rel.multiplyMatrices(inv, o.matrixWorld);
			nm.getNormalMatrix(rel);
			for (let i = 0, j = a * 3; i < p.count; i++, j += 3) {
				v.fromBufferAttribute(p, i).applyMatrix4(rel).toArray(pos, j);
				if (nor) v.fromBufferAttribute(n, i).applyNormalMatrix(nm).toArray(nor, j);
				if (col) {
					col[j] = (c ? c.getX(i) : 1) * (k ? k.r : 1);
					col[j + 1] = (c ? c.getY(i) : 1) * (k ? k.g : 1);
					col[j + 2] = (c ? c.getZ(i) : 1) * (k ? k.b : 1);
				}
				if (uv) {
					uv[(a + i) * 2] = u.getX(i);
					uv[(a + i) * 2 + 1] = u.getY(i);
				}
			}
			const N = (g.index || p).count,
				turn = rel.determinant() < 0; /* a mirrored shape: turn its triangles round again */
			for (let i = 0; i < N; i++) {
				const q = turn && i % 3 ? i - (i % 3) + 3 - (i % 3) : i;
				idx[b + i] = a + (g.index ? g.index.getX(q) : q);
			}
			a += p.count;
			b += N;
		}
		const g = new THREE.BufferGeometry();
		g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
		if (nor) g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
		if (uv) g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
		if (col) g.setAttribute("color", new THREE.BufferAttribute(col, 3));
		g.setIndex(new THREE.BufferAttribute(idx, 1));
		let m = m0;
		if (!own) {
			m = m0.clone();
			m.color.set("#ffffff");
			m.vertexColors = true;
		}
		const big = new THREE.Mesh(g, m);
		big.userData.merged = 1;
		big.castShadow = list[0].castShadow;
		big.receiveShadow = list[0].receiveShadow;
		at.add(big);
		let from = 0;
		for (const o of list) {
			const p = o.parent,
				n = (o.geometry.index || o.geometry.attributes.position).count;
			/* where its triangles are in the big shape: veil() can leave out this one thing */
			o.userData.part = [big, from, n];
			from += n;
			if (o.children.length) o.layers.set(1);
			else {
				p.remove(o);
				o.parent = p; /* still knows which wall it belongs to */
			}
			single.push(o);
		}
	}
	return single;
}
/* a coarser copy of a shape for people far away: corners that fall into the same small cube become one. Same corner data, only fewer triangles */
function coarse(THREE, g, cell) {
	const p = g.attributes.position,
		N = p.count,
		at = new Map(),
		to = new Uint32Array(N);
	for (let i = 0; i < N; i++) {
		const k =
			Math.floor(p.getX(i) / cell + 0.5) * 73856093 +
			Math.floor(p.getY(i) / cell + 0.5) * 19349663 +
			Math.floor(p.getZ(i) / cell + 0.5) * 83492791;
		if (!at.has(k)) at.set(k, i);
		to[i] = at.get(k);
	}
	const ix = [],
		n = (g.index || p).count;
	for (let i = 0; i < n; i += 3) {
		const [a, b, c] = [0, 1, 2].map(j => to[g.index ? g.index.getX(i + j) : i + j]);
		if (a !== b && b !== c && a !== c) ix.push(a, b, c);
	}
	const f = new THREE.BufferGeometry();
	for (const k in g.attributes)
		if (!g.attributes[k].isInstancedBufferAttribute) f.setAttribute(k, g.attributes[k]);
	f.setIndex(ix);
	return f;
}
/* ---------- the four times of day ----------
   One table for the town, My Home and every window. The clock is the student's own. Colours as they are seen from the ground:
     sky    straight up, half-way, low, at the horizon         fog    the far end of the town
     haze   what the hills behind the town melt into, and how much the very edge of the land does so too, 0 to 1
     rim    My Home: how much of the light behind them the ridges of the hills catch, how much mist lies at their feet
     hemi   light from the sky, light from the ground, strength sun    colour, strength, where it stands (at night: the moonlight)
     fill   how much light the bright square throws back at house fronts that turn away from the sun        shadow  how dark shadows are, 0 to 1
     land   what lawns and paths are multiplied with; things: everything that stands on them
     lamp   street lights and their pools, 0 to 1               win    lit windows, 0 to 1
     stars  0 to 1
     heap   the clouds under the open sky: light side, side in shade, amount        air  what petals, leaves, snow and birds are multiplied with
     orb    sun or moon in the sky: colour, radius in degrees, glow, to the right (between two hills in the opening view) and above the horizon in degrees; moon: 1 draws it as a sickle
   What belongs to the rooms:
     view   the sky in a window: straight up, half-way, low, at the horizon; its clouds: light, middle, shade
     hills  far and near hills in a window                      sea    far water, near water, what glitters on it, how much
     pane   how bright the picture in a window is               paper  light behind paper windows, how strong
     room   the shade of a room (from above, from below, strength), its main light (sun through the windows, at night the lamps under the ceiling): colour, strength;
            how much the single lamps give, 0 to 1
     beam   sun or moonlight falling into a room: colour, strength of the shafts, of the patch on the floor */
const GRADE = {
	morning: {
		sky: ["#64a9f0", "#a9d5f6", "#ffe3cf", "#ffd2a6"],
		fog: "#fbe4d2",
		haze: ["#ffe0cb", 0.8],
		rim: [0.45, 0.6],
		hemi: ["#bcc6ee", "#e2cbd2", 3.1],
		sun: ["#ffdf9c", 1.86, 46, 16, 17],
		fill: 0.34,
		shadow: 1,
		land: [1, 1, 1],
		things: [1, 1, 1],
		sea: ["#a9dcf0", "#55a9d8", "#fff2d0", 0.6],
		water: [1.1, 1.12, 1.05],
		lamp: 0,
		win: 0.25,
		stars: 0,
		heap: ["#fffaf2", "#c3d2f2", 0.9],
		air: "#fff6ec",
		orb: ["#fff4cf", 2.4, 0.4, -0.9, 4, 0],
		view: ["#58a6f2", "#a3d8fa", "#d9f0fb", "#fff0d2", "#ffffff", "#ffefe2", "#dcd2f0"],
		hills: ["#aedccb", "#86cc7c"],
		pane: 1,
		paper: ["#fffaf0", 1],
		room: ["#cdd0ff", "#f2d2d0", 2.8, "#ffdfa8", 1.5, 0.3],
		beam: ["#ffe4b0", 0.1, 0.16]
	},
	day: {
		sky: ["#3f93ee", "#8fd0fb", "#c4e8fb", "#e4f5fb"],
		fog: "#cfeaf8",
		haze: ["#8fd0fb", 0],
		rim: [0.2, 0.3],
		hemi: ["#bcc1e7", "#dcc6d2", 3.14],
		sun: ["#ffed97", 1.68, 26, 46, 20],
		fill: 0.42,
		shadow: 1,
		land: [1, 1, 1],
		things: [1, 1, 1],
		sea: ["#7ccbf0", "#3a95d6", "#ffffff", 0.6],
		water: [1.2, 1.15, 1.05],
		lamp: 0,
		win: 0,
		stars: 0,
		heap: ["#ffffff", "#b7d3f4", 1],
		air: "#ffffff",
		orb: ["#fff8e6", 2.2, 0.5, 60, 62, 0],
		view: ["#3f93ee", "#8fd0fb", "#c4e8fb", "#eaf8fd", "#ffffff", "#e4eefc", "#b7d3f4"],
		hills: ["#a2dcc6", "#7ecb70"],
		pane: 1,
		paper: ["#fffdf6", 1],
		room: ["#c6ccff", "#eed4d8", 2.9, "#ffeccb", 1.45, 0.2],
		beam: ["#fff3cf", 0.08, 0.12]
	},
	evening: {
		sky: ["#5a5fc4", "#b77bc4", "#f79a86", "#ffd79a"],
		fog: "#fcc49c",
		haze: ["#fdbd94", 1],
		rim: [0.85, 0.6],
		hemi: ["#aea6e2", "#cfa8b0", 3.1],
		sun: ["#ffdc80", 2.36, -44, 22, 14],
		fill: 0.24,
		shadow: 0.9,
		land: [1.07, 1.05, 0.72],
		things: [1, 1, 1],
		sea: ["#e58f8c", "#7b5cae", "#ffd79a", 1],
		water: [1.2, 0.85, 0.95],
		lamp: 0.55,
		win: 0.85,
		stars: 0.15,
		heap: ["#ffe2bd", "#d592b4", 1],
		air: "#ffdccb",
		orb: ["#ffe6a0", 3.1, 1.2, -0.9, 3.2, 0],
		view: ["#5a5fc4", "#b77bc4", "#f79a86", "#ffd79a", "#ffe2b4", "#ffb99a", "#b06fa6"],
		hills: ["#dc8fae", "#ab74b0"],
		meadow: ["#e3a68e", "#bcc566"],
		pane: 1,
		paper: ["#ffd9ae", 1],
		room: ["#bcbcfb", "#e2c6da", 2.75, "#ffdca8", 1.62, 0.85],
		beam: ["#ffb658", 0.2, 0.36]
	},
	night: {
		sky: ["#101c4e", "#1d3070", "#3a57a6", "#5d7fc4"],
		fog: "#3d5aa0",
		haze: ["#1d3070", 0],
		rim: [0.1, 0.25],
		hemi: ["#5f7fe0", "#3b4a8c", 1.96],
		sun: ["#bcd0ff", 0.94, 25, 45, 18],
		fill: 0.05,
		shadow: 0.5,
		land: [0.8, 0.98, 1.02],
		things: [1, 1, 1],
		sea: ["#2c4896", "#16265e", "#ffe2a0", 1],
		water: [0.62, 0.66, 0.58],
		lamp: 1,
		win: 1,
		stars: 1,
		heap: ["#546fbb", "#293b80", 0.66],
		air: "#8fa6dc",
		orb: ["#fff1cf", 1.5, 0.6, -0.9, 4.2, 1],
		view: ["#101c4e", "#1d3070", "#35529f", "#5d7fc4", "#6f88d2", "#4c66b4", "#2f4590"],
		hills: ["#2f4a92", "#22376f"],
		meadow: ["#2b4488", "#27566f"],
		pane: 1,
		paper: ["#ffd9a4", 0.96],
		room: ["#aaa4ec", "#a283cc", 2.05, "#ffd9a8", 1.6, 1],
		beam: ["#a8c0ff", 0.06, 0.1]
	}
};
/* which time of day it is, and when the next one begins */
const DAYPARTS = [
	[5, "morning"],
	[9, "day"],
	[16, "evening"],
	[18, "night"]
];
const dayPart = (d = new Date()) => DAYPARTS.filter(([h]) => d.getHours() >= h).at(-1)?.[1] || "night";
/* Under the open sky (town, My Home) one time of day flows into the next, half an hour before and after its hour, in steps of three minutes. A step is
   [from, to, how far from 0 to 1]. BETWEEN is what lies in the middle: gold before the evening, the last glow over the hills under a blue sky before the night */
const BETWEEN = {
	evening: {
		sky: ["#5b93ea", "#b4c4f0", "#ffdcc0", "#ffe9b4"],
		fog: "#fbe0c4",
		haze: ["#fbdcc0", 0.7],
		hills: ["#e2c6a8", "#a9c47a"],
		meadow: ["#dcc49a", "#a4cf74"],
		heap: ["#fff3df", "#d9c0dc", 1]
	},
	night: {
		sky: ["#2f3f96", "#7565b8", "#d98aa6", "#ffc08e"],
		fog: "#b08cb4",
		haze: ["#e9a498", 1],
		hills: ["#cf90a6", "#a07cae"],
		meadow: ["#cf9c86", "#86a662"],
		heap: ["#e9b3c0", "#8a74b8", 0.9]
	}
};
const flowOf = (d = new Date()) => {
	const m = d.getHours() * 60 + d.getMinutes();
	for (const [i, [h, to]] of DAYPARTS.entries()) {
		const u = Math.round((m - h * 60 + 30) / 3) / 20;
		if (u > 0 && u < 1) return [DAYPARTS.at(i - 1)[1], to, u];
	}
	return null;
};
const flowMix = (a, b, u) =>
	typeof a === "number"
		? a + (b - a) * u
		: Array.isArray(a)
			? a.map((x, i) => flowMix(x, b[i], u))
			: "#" +
				[1, 3, 5]
					.map(i =>
						Math.round(flowMix(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), u))
							.toString(16)
							.padStart(2, "0")
					)
					.join("");
/* one row of GRADE between two others */
const flowRow = ([from, to, u]) => {
	const a = GRADE[from],
		b = GRADE[to],
		out = {};
	for (const k in a) if (b[k]) out[k] = flowMix(a[k], b[k], u);
	for (const k of ["stars", "lamp", "win", "fill", "shadow", "pane"]) out[k] = flowMix(a[k], b[k], u);
	out.meadow = flowMix(a.meadow || a.hills, b.meadow || b.hills, u);
	const mid = BETWEEN[to];
	for (const k in mid)
		out[k] = u < 0.5 ? flowMix(a[k] || a.hills, mid[k], u * 2) : flowMix(mid[k], b[k] || b.hills, u * 2 - 1);
	/* the sun goes down behind the hills before the moon comes up: never one that turns into the other */
	const o = [...(u < 0.5 ? a : b).orb];
	o[4] += (1 - Math.abs(u * 2 - 1)) * (to === "evening" || to === "day" ? 9 : -9);
	out.orb = o;
	/* and the light on the ground is softest while it changes its side */
	if (to !== "evening") out.sun[1] *= 1 - 0.35 * (1 - Math.abs(u * 2 - 1));
	return out;
};
const nextPart = () => {
	const d = new Date(),
		n = DAYPARTS.find(([h]) => h > d.getHours());
	return new Date(d.getFullYear(), d.getMonth(), d.getDate() + (n ? 0 : 1), n ? n[0] : 5, 0, 1) - d;
};
Object.assign(I18N.ja, {meTap: "{n}（押すと自分が大きく見えます）", meBack: "{n}（押すと町が広く見えます）"});
/* what a room stands on, seen from above (landUnder): a small island in the sky. [meadow, its lighter strokes, flowers or stones on it, how wide it is, what it is];
   greenhouse, roof terrace and My Home stand in the open country, the night train rides through fields */
const GROUND = {
	grand: ["#8fd36a", "#aee27c", "#ffffff", 2.3, "grass"],
	class: ["#93d769", "#b4e878", "#ffd257", 2.3, "grass"],
	bloom: ["#8bd48a", "#aee6a0", "#ff9fc0", 2.4, "grass"],
	train: ["#2f4488"],
	cafe: ["#93d769", "#b4e878", "#ff9a7c", 2.4, "grass"],
	light: ["#f6e3b8", "#fff0cf", "#c9cbe0", 1.9, "sea"],
	obs: ["#7f8be0", "#97a4f0", "#ffe9a0", 2.2, "grass"],
	wa: ["#a6cf74", "#bfe08a", "#d9d4ec", 2.6, "garden"],
	night: ["#7f7fd8", "#9793ea", "#ffd9ee", 2.2, "grass"]
};
/* the chairs of each room: seat, back, legs, and another colour for the ring of a free one where the floor is white. They never show who sits where (rings on the floor and name tags do) */
const CHAIR = {
	grand: ["#ff8d6e", "#efc08e", "#c08a5c"],
	class: ["#eec08c", "#eec08c", "#7fa3c4"],
	bloom: ["#ffa9c2", "#fff4ee", "#e9b45c", "#f77f9f"],
	train: ["#5a78d8", "#e0ac78", "#b97c50"],
	cafe: ["#ff8d6e", "#e0ac78", "#b97c50"],
	light: ["#4f8fe0", "#fff4e6", "#e0ac78"],
	obs: ["#c9b8f2", "#e6d9ff", "#8598ea"],
	green: ["#9ad4f2", "#fff8ec", "#e0ac78"],
	wa: ["#5a76c8", "#d59c66", "#b97c50"],
	roof: ["#ffd35c", "#fffaf0", "#5f7fc0"],
	night: ["#ffc9a8", "#a698f2", "#b97c50"]
};
/* places where it is always night, as their names say: the night train, the observatory, the late-night study hall */
const NIGHT_ROOMS = ["train", "obs", "night"];
const Map3D = {};
/* the day whose season the town shows. For tests: ?ff-test&day=2027-04-01 */
const townDay = () => {
	const d = location.search.includes("ff-test") && new URLSearchParams(location.search).get("day");
	return d ? new Date(d + "T12:00") : new Date();
};
/* the slow first look at the town comes once per visit of the page */
let seenTown = false;
const setSeenTown = v => (seenTown = v);
if (location.search.includes("ff-test"))
	window.__ff = {
		Map3D,
		Quality,
		Presence,
		select: i => select(i),
		switchMap,
		goPlace,
		Travel,
		pip,
		msg: (k, v) => msg(k, v),
		dim: () => Dim.on()
	};
/* how long the first town and the first room of a visit took to build on this phone (no other data): the only way to see real devices */
const seen3D = new Set();
let beenHidden = document.hidden;
document.addEventListener("visibilitychange", () => (beenHidden = true), {once: true});
const track3D = ms => {
	const scene = P.city ? "town" : P.mine ? "home" : "room";
	if (seen3D.has(scene)) return;
	/* the first picture of the visit, counted from the tap on the link; not when the page stood in the background meanwhile */
	if (!seen3D.size && !beenHidden) track("first_frame_ms", {ms: Math.round(performance.now() / 100) * 100});
	track1("quality", {q: Quality.low() ? "low" : "high"});
	seen3D.add(scene);
	track("load3d", {scene, ms: Math.round(ms / 100) * 100, light: Quality.low()});
};
/* thrown inside a build that a newer one has overtaken */
const OVERTAKEN = {};
/* a fault while the scene is built must not leave the cover up for good: the line with 「開き直す」 comes, and the list of seats takes the place of the picture */
const draw3D = () =>
	build3D().catch(e => {
		console.warn("3d", e);
		Oops.note(e);
		Oops.line();
		No3D.show("bug");
	});
/* a setting of the picture was changed: a scene that stands is built anew, one that is still being built is overtaken */
const redraw3D = (how = "lowPower") => {
	if (Map3D[how]) Map3D[how]();
	else if (Map3D.destroy) draw3D();
};
async function build3D() {
	const losses = GL3?.losses || 0;
	if (GL3) GL3.redo = false;
	try {
		Map3D.destroy?.();
		setBuildReady(false);
		let build;
		try {
			build = (await import("./scene3d.js")).buildScene;
		} catch (e) {
			/* it did not arrive: the card with 「もう一度」. A part that cannot be read is a fault like any other */
			if (e instanceof SyntaxError) throw e;
			return No3D.show("net");
		}
		await build();
	} catch (e) {
		if (e === OVERTAKEN) return;
		/* the graphics chip took its context away in the middle: built again as soon as it is back (or on a new canvas after 4 s) */
		const h = GL3;
		if (h?.r.getContext().isContextLost()) {
			h.redo = true;
			return;
		}
		if (h?.losses > losses) return build3D();
		throw e;
	}
}
