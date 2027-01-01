/* What the 3D shows: town, garden and rooms, people, camera, taps. Loaded by build3D in map3d.js. */
/* ---- links: written by tools/fmt.mjs ---- */
import {$, asset, esc} from "./base.js";
import {store} from "./store.js";
import {AV, P, hash, indoors, myLook, setP, setPlace, t, visiting} from "./prefs.js";
import {MAPS, ROOMS, SEATS, signOf} from "./seats.js";
import {S} from "./clock.js";
import {msg} from "./toast.js";
import {myPhase} from "./todo.js";
import {Calm} from "./calm.js";
import {blocked, occ, seating} from "./seating.js";
import {sel, sit} from "./room.js";
import {isOpen, leftFor, openCard, photo, smpMark, who, whoShort} from "./places.js";
import {Music} from "./music.js";
import {hereName, select} from "./panel.js";
import {REDUCED} from "./shop.js";
import {Chat} from "./chat.js";
import {Friends} from "./friends.js";
import {Visit} from "./visit.js";
import {homeSit, homeUp} from "./bar.js";
import {openStore} from "./closet.js";
import {tagTime} from "./profile.js";
import {fetchRoomsAhead, peopleParts, placeParts, three} from "./files3d.js";
import {No3D, buildReady, goPlace, importMaps, pictureStands, setBuildReady, switchMap} from "./go.js";
import {CHAIR, Draw, GL3, GRADE, GROUND, Map3D, NIGHT_ROOMS, OVERTAKEN, Quality, coarse, dayPart, draw3D, flowOf,
	flowRow, glHost, mergeStill, nextPart, seenTown, setSeenTown, townDay, track3D} from "./map3d.js";
import {keepFiles} from "./install.js";
import {Film} from "./pictures.js";
import {Ch1, spriteColor, totalMin} from "./road.js";
import {Coach, Hint} from "./coach.js";
import {curView} from "./boot.js";
import * as AVM from "../avatar.js";
import {icon as ic} from "../icons.js";
import * as WAY from "../journey.js";
export {buildScene};
/* ---- end of links ---- */
/* lets the browser handle taps and paint in between */
const letPaint = () => (window.scheduler?.yield ? scheduler.yield() : new Promise(r => setTimeout(r)));
/* one more try after a second: a short gap in the connection must not bring the card that says so */
const oncemore = get => async () => {
	try {
		return await get();
	} catch (e) {
		if (e instanceof SyntaxError) throw e;
		await new Promise(r => setTimeout(r, 1000));
		return get();
	}
};
/* the places, each in a file of its own. It comes when the place is shown for the first time; what it gives puts the place into the scene and says how to look at it */
/* nobody wears shoes on straw mats (the Japanese room). l: how somebody looks */
const unshod = l => (P.map === "wa" && indoors() ? {...l, shoe: "socks"} : l);
const PLACES = {
	/* what the study rooms share */
	kit: oncemore(async () => (await import("./roomkit.js")).roomKit),
	town: oncemore(async () => (await import("./town.js")).plazaCity),
	/* only when the files of the town do not come */
	village: oncemore(async () => (await import("./village.js")).city),
	my: oncemore(async () => (await import("./myhome.js")).myCity),
	/* the two people of a visit to a friend's home */
	pair: oncemore(async () => (await import("./guests.js")).guests),
	grand: oncemore(async () => (await import("./room-grand.js")).grandRoom),
	class: oncemore(async () => (await import("./room-class.js")).classroom),
	bloom: oncemore(async () => (await import("./room-bloom.js")).bloomRoom),
	train: oncemore(async () => (await import("./room-train.js")).trainRoom),
	cafe: oncemore(async () => (await import("./room-cafe.js")).cafeRoom),
	light: oncemore(async () => (await import("./room-light.js")).lightRoom),
	obs: oncemore(async () => (await import("./room-obs.js")).obsRoom),
	green: oncemore(async () => (await import("./room-green.js")).greenRoom),
	wa: oncemore(async () => (await import("./room-wa.js")).waRoom),
	roof: oncemore(async () => (await import("./room-roof.js")).roofRoom),
	night: oncemore(async () => (await import("./room-night.js")).nightRoom)
};
async function buildScene() {
	Map3D.destroy?.();
	setBuildReady(false);
	/* everything this scene leaves behind is put into bin and cleared by destroy, also when the build is stopped half-way */
	const bin = [],
		off = new AbortController(),
		life = {signal: off.signal};
	let dead = false,
		sliceT = performance.now();
	const t00 = sliceT;
	const destroy = (Map3D.destroy = () => {
		if (dead) return;
		dead = true;
		off.abort();
		for (const f of bin.splice(0)) f();
		if (Map3D.destroy === destroy) Map3D.destroy = null;
	});
	const slice = async () => {
		if (performance.now() - sliceT > 12) {
			await letPaint();
			sliceT = performance.now();
		}
		if (dead) throw OVERTAKEN;
	};
	let THREE, PNT, LENS, SIGHT, OrbitControls, heaven;
	let FX = {},
		mergeGeometries,
		RoundedBoxGeometry,
		chairOf,
		buildPlace,
		buildPair,
		roomKit,
		CG = null;
	const HQ = !Quality.low();
	try {
		const add = p => import("three/addons/" + p + ".js");
		let post, people, models;
		[
			THREE,
			PNT,
			LENS,
			SIGHT,
			heaven,
			{chair: chairOf},
			{OrbitControls},
			{mergeGeometries},
			{RoundedBoxGeometry},
			people,
			models,
			buildPlace,
			roomKit,
			post,
			buildPair
		] = await Promise.all([
			three(),
			import("../paint.js"),
			import("../lens.js"),
			P.city && import("../sight.js"),
			import("../sky.js"),
			import("../chairs.js"),
			add("controls/OrbitControls"),
			add("utils/BufferGeometryUtils"),
			add("geometries/RoundedBoxGeometry"),
			/* in a visit the friend wears other things than I */
			peopleParts(CH => unshod(myLook(CH))).then(C =>
				Visit.of ? peopleParts(CH => AVM.lookOf(CH, Visit.of.look)) : C
			),
			(P.city && add("modifiers/TessellateModifier").catch(() => {}), placeParts()),
			PLACES[P.city ? "town" : P.mine ? "my" : P.map](),
			indoors() && PLACES.kit(),
			HQ &&
				Promise.all(
					[
						"postprocessing/EffectComposer",
						"postprocessing/RenderPass",
						"postprocessing/UnrealBloomPass",
						"postprocessing/OutputPass",
						"postprocessing/ShaderPass"
					].map(add)
				),
			visiting() && PLACES.pair()
		]);
		/* every 3D file and picture three.js loads from here on gets the address with its fingerprint */
		THREE.DefaultLoadingManager.setURLModifier(asset);
		CG = {...people, ...models};
		/* a file of the town is missing: the older village takes its place. Asked for here, so that a line that is gone altogether brings the card and not a fault */
		if (P.city && !CG.plaza) buildPlace = await PLACES.village();
		if (HQ) Object.assign(FX, ...post);
	} catch (e) {
		if (dead) return;
		/* a part that cannot be read: a page that stood open through an update meets a room of the new version. A fault like any other, 「開き直す」 brings a whole version */
		if (e instanceof SyntaxError || e instanceof ReferenceError) throw e;
		return No3D.show(importMaps ? "net" : "gl");
	}
	if (dead) return;
	const stage = $("stage");
	let renderer;
	let retro = P.look === "retro";
	try {
		renderer = glHost(THREE, !HQ).r;
	} catch (e) {
		return No3D.show("gl");
	}
	const host = GL3;
	/* "くっきり" (default) draws up to 1.5 pixels a point with smooth edges. "レトロ" (a choice in the settings) draws every point of the picture as a block of exactly
	   2x2 or 3x3 pixels of the screen, so that all blocks have the same size; tags and panels stay sharp */
	const dpr = () => devicePixelRatio || 1,
		block = () => (dpr() >= 2.5 ? 3 : 2),
		BIG = 4.2e6;
	/* while a session runs the picture is drawn only 4 to 10 times a second and the student looks at the own figure for 25 minutes: there it gets 2 pixels a point, so that lines and eyes are sharp, and
	   still costs less than a quarter of the walk through the town; a huge screen never gets more than BIG */
	const pixels = () =>
		retro
			? dpr() / block()
			: Math.min(
					Math.min(dpr(), !HQ ? 1 : ["focus", "exam"].includes(S.phase) ? 2 : 1.5) *
						(HQ && Quality.down > 2 ? 0.8 : 1),
					Math.sqrt(BIG / Math.max(1, stage.clientWidth * stage.clientHeight))
				);
	renderer.setPixelRatio(pixels());
	renderer.toneMappingExposure = 1;
	renderer.shadowMap.enabled = HQ && Quality.down < 1;
	/* the shadows are drawn again only when something that throws one has moved */
	let shT = 0,
		shade = true,
		reach = null;
	stage.prepend(renderer.domElement);
	renderer.domElement.setAttribute("aria-label", hereName());
	const scene = new THREE.Scene();
	const camera = new THREE.PerspectiveCamera(38, 1, 0.3, 120);
	const controls = new OrbitControls(camera, renderer.domElement);
	bin.push(() => {
		/* さつえい ends with the picture it was started in (the phone may take that away): the next one shows everybody */
		Film.end();
		setBuildReady(false);
		renderer.clippingPlanes = [];
		controls.dispose();
		const gone = new Set();
		scene.traverse(m => {
			if (m.geometry) gone.add(m.geometry);
			if (m.isInstancedMesh || m.isLight) m.dispose();
			for (const x of [].concat(m.material || [])) gone.add(x).add(x.map);
		});
		gone.delete(null);
		gone.delete(undefined);
		for (const x of gone) x.dispose();
		scene.clear();
		renderer.renderLists.dispose();
		$("tags").innerHTML = "";
		for (const k of [
			"update",
			"focus",
			"setEye",
			"compose",
			"place",
			"things",
			"unplace",
			"hand",
			"arrive",
			"greet",
			"pair",
			"enter",
			"homeSit",
			"celebrate",
			"glowUp",
			"cheer",
			"film",
			"photo",
			"plan",
			"seatInfo",
			"W",
			"meTick",
			"wake",
			"restored",
			"hour",
			"applyLevel",
			"shade",
			"lowPower",
			"redraw",
			"look",
			"view",
			"shown",
			"orb"
		])
			Map3D[k] = null;
		Map3D.offWalk?.();
		Map3D.offWalk = null;
		$("mini").onclick = null;
		$("akari").hidden = $("myBar").hidden = $("myAct").hidden = true;
		Map3D.eyeOn = false;
		delete window.__ffBuild;
	});
	/* drag moves the map (like sliding a paper map); no turning. Wheel or pinch zooms */
	controls.enableRotate = false;
	controls.enablePan = true;
	controls.mouseButtons = {LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN};
	controls.touches = {ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_PAN};
	controls.enableDamping = false;
	controls.minPolarAngle = 0.3;
	controls.maxPolarAngle = 1.25;
	controls.minAzimuthAngle = -1;
	controls.maxAzimuthAngle = 1;
	controls.screenSpacePanning = false;
	/* how big a room is, for the view from above and the ground around it: [left, right, back, front, height of the walls, round] */
	const ROOM = {
			grand: [-15.2, 15.2, -10.4, 11.4, 5],
			class: [-6.5, 6.5, -5.3, 5.9, 3.6],
			bloom: [-7.1, 7.1, -5.6, 5.6, 3.4],
			train: [-10.4, 10.4, -2.5, 2.5, 2.7],
			cafe: [-7.6, 7.6, -5.6, 5.6, 3.4],
			light: [-6, 6, -6, 6, 2.4, 1],
			obs: [-7.5, 7.5, -7.5, 7.5, 2.4, 1],
			green: [-8.1, 8.1, -6.1, 6.1, 3.6],
			wa: [-6.6, 6.6, -5.1, 5.1, 3],
			roof: [-7.6, 7.6, -6.1, 6.1, 1.4],
			night: [-8.6, 8.6, -6.1, 6.1, 3]
		}[P.map] || [-8, 8, -6, 6, 3],
		/* the points of the room that must be in the picture. people: only the seats and the people on them (upright screens: a seat must stay big enough to tap) */
		roomPoints = people => {
			const [x0, x1, z0, z1, h, round] = ROOM,
				V = (x, y, z) => new THREE.Vector3(x, y, z);
			if (people) {
				/* the library is too wide for that: its middle */
				const mid = (Math.min(...SEATS.map(s => s.x)) + Math.max(...SEATS.map(s => s.x))) / 2,
					cx = P.map === "grand" ? -1.75 : mid;
				return SEATS.filter(s => Math.abs(s.x - cx) < 8.8).flatMap(s => [
					V(s.x - 0.6, 0, s.z),
					V(s.x + 0.6, 0, s.z),
					V(s.x, 1.5, s.z - 0.5),
					V(s.x, 0, s.z + 0.8)
				]);
			}
			if (round)
				return [...Array(16)].flatMap((_, k) => {
					const a = (k / 16) * Math.PI * 2;
					return [
						V(Math.sin(a) * x1, 0, Math.cos(a) * x1),
						V(Math.sin(a) * x1, Math.cos(a) < 0 ? h : 0.8, Math.cos(a) * x1)
					];
				});
			return [V(x0, 0, z0), V(x1, 0, z0), V(x0, 0, z1), V(x1, 0, z1), V(x0, h, z0), V(x1, h, z0)];
		};
	/* ---------- the picture from above ----------
	   lens(): the angle of view. The town has a long lens, so that far houses stay big and near ones do not lean; upright screens a wider one */
	const upright = () => stage.clientWidth < stage.clientHeight * 0.8,
		lens = () =>
			P.city
				? upright()
					? 40
					: 32
				: P.mine
					? stage.clientWidth < 560
						? 55
						: 42
					: upright() && P.map === "train"
						? 34
						: stage.clientWidth < 560
							? 50
							: 38,
		/* the nearest camera that sees all points between the margins (points of the screen: left, right, top, bottom), looking down in the given direction.
		   low: 0 to 1, where the points stand when there is room to spare in height, 1 = at the bottom */
		frameOn = (points, az, pol, [ml, mr, mt, mb], low = 0.5) => {
			const w = stage.clientWidth || 1,
				h = stage.clientHeight || 1,
				ty = Math.tan((lens() * Math.PI) / 360),
				tx = (ty * w) / h,
				xl = -(1 - (2 * ml) / w) * tx,
				xr = (1 - (2 * mr) / w) * tx,
				yb = -(1 - (2 * mb) / h) * ty,
				yt = (1 - (2 * mt) / h) * ty,
				sa = Math.sin(az),
				ca = Math.cos(az),
				sp = Math.sin(pol),
				cp = Math.cos(pol),
				F = new THREE.Vector3(-sa * sp, -cp, -ca * sp),
				R = new THREE.Vector3(ca, 0, -sa),
				U = new THREE.Vector3(-sa * cp, sp, -ca * cp);
			let r0 = -Infinity,
				r1 = Infinity,
				u0 = -Infinity,
				u1 = Infinity;
			for (const q of points) {
				const a = q.dot(R),
					b = q.dot(U),
					f = q.dot(F);
				r0 = Math.max(r0, a - xr * f);
				r1 = Math.min(r1, a - xl * f);
				u0 = Math.max(u0, b - yt * f);
				u1 = Math.min(u1, b - yb * f);
			}
			const c = Math.min((r1 - r0) / (xr - xl), (u1 - u0) / (yt - yb)),
				cr = (r0 + xr * c + r1 + xl * c) / 2,
				cu = (u0 + yt * c) * (1 - low) + (u1 + yb * c) * low,
				pos = new THREE.Vector3().addScaledVector(R, cr).addScaledVector(U, cu).addScaledVector(F, c),
				d = -pos.y / F.y;
			return {pos, d, tg: pos.clone().addScaledVector(F, d), az, pol};
		};
	/* the colours of the rooms (js/paint.js); a plain material with another colour moves most of the way to its nearest neighbour, so that the whole world reads as one set */
	const {K, cloud} = PNT,
		{paint, heap, blades} = PNT.paints(THREE),
		PAL = [...new Set(Object.values(K))].map(h => new THREE.Color(h));
	const snapC = c => {
		if (typeof c !== "string" || !/^#[0-9a-f]{6}$/i.test(c) || /^#f{6}$/i.test(c)) return c;
		const a = new THREE.Color(c);
		let best = PAL[0],
			bd = 1e9;
		for (const q of PAL) {
			const dr = a.r - q.r,
				dg = a.g - q.g,
				db = a.b - q.b,
				d = dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11;
			if (d < bd) {
				bd = d;
				best = q;
			}
		}
		return best.clone().lerp(a, 0.25);
	};
	/* card: a base colour from the palette card of a room (DESIGN.md) that PAL has no neighbour for; it stays as written */
	const M = (c, {card, ...o} = {}) => {
		c = o.map || card ? c : snapC(c);
		const {roughness, metalness, ...l} = o;
		return new THREE.MeshLambertMaterial({color: c, ...l});
	};
	await slice();
	/* things that shine: never more than 1.6 times their colour, or they burn to plain white and lose their shape */
	const SHINE = 1.6;
	const glowCol = (m, k) => {
		m.color.multiplyScalar(HQ ? Math.min(k, SHINE) : 1);
		return m;
	};
	/* toy look: soft rounded edges on every box, so light catches the corners (geometries are cached by size) */
	const boxCache = new Map(),
		rbox = (w, h, d) => {
			const k = w.toFixed(3) + "|" + h.toFixed(3) + "|" + d.toFixed(3);
			let g = boxCache.get(k);
			if (g) return g;
			const mn = Math.min(w, h, d);
			g =
				mn < 0.03 || !RoundedBoxGeometry
					? new THREE.BoxGeometry(w, h, d)
					: new RoundedBoxGeometry(w, h, d, mn < 0.15 ? 1 : 2, Math.min(mn * 0.22, 0.09));
			boxCache.set(k, g);
			return g;
		};
	const box = (w, h, d, mat, x, y, z, parent = scene) => {
		const m = new THREE.Mesh(rbox(w, h, d), mat);
		m.position.set(x, y, z);
		parent.add(m);
		return m;
	};
	/* ---------- the furniture kit (tools/blender/props.py) ----------
	   tops, legs, ends of long tables, the foot of a round table, counters, frames and cushions with round edges and soft shade. Each is one small shape that is
	   pulled to its size at the corners, so that edges and legs keep their thickness. x, y, z: the middle of the piece, like
	   box(). Without the file the same pieces are drawn in code */
	const kitCache = new Map(),
		kitGeo = (name, w, h, d) => {
			const key = [name, w, h, d].join("|");
			if (kitCache.has(key)) return kitCache.get(key);
			const src = CG?.[name === "board" ? "top" : name];
			let g;
			if (!src) {
				const at = (a, b) =>
					rbox(0.09, h, 0.09)
						.clone()
						.translate(a * (w / 2 - 0.09), 0, b * (d / 2 - 0.09));
				g =
					name === "legs"
						? mergeGeometries([at(-1, -1), at(1, -1), at(-1, 1), at(1, 1)])
						: name === "foot"
							? new THREE.CylinderGeometry(w * 0.1, w * 0.5, h, 16)
							: name === "frame"
								? new THREE.BufferGeometry()
								: rbox(w, h, d);
			} else if (name === "board") {
				/* a top that stands upright: a screen, the side of a cupboard */
				g = kitGeo("top", w, d, h)
					.clone()
					.rotateX(Math.PI / 2);
			} else {
				g = src.clone();
				g.computeBoundingBox();
				const c = g.boundingBox.getCenter(new THREE.Vector3()),
					e = g.boundingBox.getSize(new THREE.Vector3());
				g.translate(-c.x, -c.y, -c.z);
				const pos = g.attributes.position,
					nor = g.attributes.normal,
					uv = new Float32Array(pos.count * 2),
					round = name === "foot",
					pull = (v, big) => v + Math.sign(Math.abs(v) < 1e-4 ? 0 : v) * (big / 2);
				for (let i = 0; i < pos.count; i++) {
					const x = round ? (pos.getX(i) * w) / e.x : pull(pos.getX(i), w - e.x),
						y = pull(pos.getY(i), h - e.y),
						z = round ? (pos.getZ(i) * d) / e.z : pull(pos.getZ(i), d - e.z),
						nx = Math.abs(nor.getX(i)),
						ny = Math.abs(nor.getY(i)),
						nz = Math.abs(nor.getZ(i));
					pos.setXYZ(i, x, y, z);
					/* pictures lie on it as on a box: from above, from the front or from the side */
					uv[i * 2] = ny >= nx || nz >= nx ? x / w + 0.5 : z / d + 0.5;
					uv[i * 2 + 1] = ny >= nx && ny >= nz ? z / d + 0.5 : y / h + 0.5;
				}
				g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
				g.computeBoundingBox();
				g.computeBoundingSphere();
			}
			kitCache.set(key, g);
			return g;
		},
		softMats = new Map(),
		/* the same material for a shape that brings its soft shade */
		soft = (mat, g) => {
			if (!g.attributes.color || mat.vertexColors) return mat;
			if (!softMats.has(mat)) {
				const m = mat.clone();
				m.vertexColors = true;
				softMats.set(mat, m);
			}
			return softMats.get(mat);
		};
	const piece = (name, w, h, d, mat, x, y, z, parent = scene, ry = 0) => {
		const g = kitGeo(name, w, h, d),
			m = new THREE.Mesh(g, soft(mat, g));
		m.position.set(x, y, z);
		m.rotation.y = ry;
		if (g.attributes.position) parent.add(m);
		return m;
	};
	const brass = M(K.gold);
	const sunShadow = (sun, r, far) => {
		if (!HQ) return;
		sun.castShadow = true;
		const c = sun.shadow.camera;
		c.left = c.bottom = -r;
		c.right = c.top = r;
		c.near = 1;
		c.far = far;
		sun.shadow.mapSize.setScalar(innerWidth < 900 ? 1024 : 2048);
		sun.shadow.bias = -0.0004;
		/* one point of the shadow picture covers a good piece of ground: with a low sun it would throw stripes on it */
		sun.shadow.normalBias = Math.max(0.03, (3.2 * r) / sun.shadow.mapSize.x);
		sun.shadow.radius = 4;
		if (OUT) byHour(q => (sun.shadow.intensity = q.shadow));
	};
	const ptl = (c, b, k, d, x, y, z) => {
		const l = new THREE.PointLight(c, b, d, 1.6);
		l.userData = {b, k};
		/* the single lamps are weak by day */
		byHour(q => (l.intensity = l.userData.b = b * q.room[5]));
		l.position.set(x, y, z);
		scene.add(l);
		return l;
	};
	/* ---------- eight more rooms, all drawn in code ---------- */
	function ctex(w, h, draw, rx = 1, ry = 1) {
		const c = document.createElement("canvas");
		c.width = w;
		c.height = h;
		draw(c.getContext("2d"), w, h);
		const tx = new THREE.CanvasTexture(c);
		tx.colorSpace = THREE.SRGBColorSpace;
		tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
		tx.repeat.set(rx, ry);
		tx.anisotropy = 4;
		return tx;
	}
	/* a picture with words in letters of their own (Letters.paint): kind "Place" or "Voice", its key and the words. draw gets the family to put before FF Maru; it runs again when the letters have come */
	let redraw = () => {}; // letters can come before there is a frame to ask for: the first one shows them anyway
	function wordTex(w, h, [kind, key, words], draw) {
		let tx;
		const c = document.createElement("canvas");
		c.width = w;
		c.height = h;
		const g = c.getContext("2d");
		Letters.paint(kind, key, words, f => {
			if (dead) return;
			g.save();
			g.clearRect(0, 0, w, h);
			draw(g, w, h, f + '"FF Maru",sans-serif');
			g.restore();
			if (!tx) return;
			tx.needsUpdate = true;
			redraw();
		});
		tx = new THREE.CanvasTexture(c);
		tx.colorSpace = THREE.SRGBColorSpace;
		tx.anisotropy = 4;
		return tx;
	}
	const GM = (c, k) => glowCol(new THREE.MeshBasicMaterial({color: c}), k);
	const mesh = (geo, mat, x, y, z, parent = scene) => {
		const m = new THREE.Mesh(geo, mat);
		m.position.set(x, y, z);
		parent.add(m);
		return m;
	};
	/* ---------- the time of day in this scene ----------
	   byHour(f) runs f with the row of GRADE now, and again when another time of day begins (Map3D.hour) */
	/* the place of this scene: the page may already name the next one while this one is still on the screen */
	const HERE = P.map,
		always = indoors() && NIGHT_ROOMS.includes(HERE) && "night",
		partNow = () => always || dayPart();
	let part = partNow(),
		flow = indoors() ? null : flowOf(),
		G4 = flow ? flowRow(flow) : GRADE[part];
	const hourly = [],
		byHour = (f, k) => {
			const g = k ? q => f(q[k]) : f;
			hourly.push(g);
			g(G4);
			return f;
		};
	/* materials that belong to the ground ("land", "water"), stand on it ("things") or shine ("lamp", "win"). The files' materials live on after the scene, so their own
	   colours are written down once and put back when the scene is left */
	const tone = (m, k) => {
			m.userData.tone = k;
			return m;
		},
		toned = new Map();
	/* a shining thing that is switched off looks like glass */
	const OFF = {lamp: new THREE.Color("#e9dfcc"), win: new THREE.Color("#7d98ab")};
	/* the more people really study in a house, the brighter its windows, by day too; one with nobody inside keeps half of its evening light */
	const litBy = id => {
		const r = who(id).r,
			k = r ? Math.min(1, 0.25 + r * 0.15) : 0;
		return G4.win * (0.5 + 0.5 * k) + (1 - G4.win) * k * 0.6;
	};
	const setTone = m => {
		const k = m.userData.tone,
			[c, e] = toned.get(m);
		if (k === "sign") {
			/* the moon and the stars on a roof: their own colour by day, a light at night */
			m.color.copy(c);
			m.emissiveIntensity = Math.min(e, HQ ? SHINE : e) * G4.win;
		} else if (k === "lamp" || k === "win") {
			const on = m.userData.place ? litBy(m.userData.place) : G4[k];
			m.color.copy(OFF[k]).lerp(c, on);
			if (m.emissive) m.emissiveIntensity = Math.min(e, HQ ? SHINE : e) * on;
		} else m.color.setRGB(c.r * G4[k][0], c.g * G4[k][1], c.b * G4[k][2]);
	};
	const toneAll = () => {
		scene.traverse(o => {
			for (const m of [].concat(o.material || []))
				if (m.userData.tone && !toned.has(m)) {
					toned.set(m, [m.color.clone(), m.emissiveIntensity]);
					setTone(m);
				}
		});
	};
	bin.push(() => {
		for (const [m, [c, e]] of toned) {
			m.color.copy(c);
			if (m.emissive) m.emissiveIntensity = e;
		}
	});
	/* people in the town at night: the street lamps warm them a little, so that faces and clothes keep their colours */
	const uLamp = {value: new THREE.Vector3()},
		byLamp = (m, k = 1) => {
			if (m.userData.byLamp || !m.emissive) return m;
			m.userData.byLamp = true;
			const before = m.onBeforeCompile,
				key = m.customProgramCacheKey;
			m.onBeforeCompile = function (sh, ...more) {
				before.call(this, sh, ...more);
				sh.uniforms.uLamp = uLamp;
				sh.fragmentShader = sh.fragmentShader
					.replace("#include <common>", "#include <common>\nuniform vec3 uLamp;")
					.replace(
						"#include <emissivemap_fragment>",
						"#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*uLamp*" +
							k.toFixed(2) +
							";"
					);
			};
			m.customProgramCacheKey = function () {
				return key.call(this) + "|lamp" + k;
			};
			return m;
		};
	byHour(q => {
		uLamp.value.set(0.5, 0.36, 0.26).multiplyScalar(q.lamp * q.stars);
		CG?.CH?.LAMP.value.copy(uLamp.value);
	});
	/* light on the ground: brightest and a little warmer in the middle, fading to nothing. spots: [x, z, width, depth, turn, strength, colour]; one draw call for all */
	let poolTx = null;
	const poolMat = (o = {}) => {
		const m = new THREE.MeshBasicMaterial({
			map: (poolTx ||= ctex(64, 64, (g, w) => {
				const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
				for (let k = 0; k <= 8; k++) {
					const r = k / 8,
						a = Math.pow(1 - r * r, 2) * (0.8 + 0.2 * Math.exp(-r * r * 8));
					gr.addColorStop(
						r,
						`rgb(${Math.round(255 * a)},${Math.round((236 - 26 * r) * a)},${Math.round((205 - 70 * r) * a)})`
					);
				}
				g.fillStyle = gr;
				g.fillRect(0, 0, w, w);
			})),
			transparent: true,
			blending: THREE.AdditiveBlending,
			depthWrite: false,
			fog: false,
			...o
		});
		byHour(q => {
			m.opacity = q.lamp * (HQ ? 0.62 : 0.42) * (MY && q.lamp < 1 ? q.lamp ** 2 : 1);
			m.visible = q.lamp > 0;
		});
		return m;
	};
	const FLOOR = 5;
	/* light on a floor shows the colour of the floor: grass stays green, sand turns warm. (The light quality has no room for more than twice the brightness: there it is only added) */
	const floorLight = () => {
		const m = poolMat();
		if (!HQ) return m;
		m.blending = THREE.CustomBlending;
		m.blendSrc = THREE.DstColorFactor;
		m.blendDst = THREE.OneFactor;
		/* on the lawn that still lies in the sun of the evening a lamp is only a breath of warmth, or the grass turns yellow */
		byHour(q =>
			m.color.setRGB(1.25, 0.92, 0.62).multiplyScalar(q.lamp * (OUT && q.lamp < 1 ? q.lamp * 0.7 : 1) * FLOOR)
		);
		return m;
	};
	const pools = (list, y = 0.1) => {
		const im = new THREE.InstancedMesh(
				/* in the town it bends with the ground, or the kerbs come through */
				new THREE.PlaneGeometry(1, 1, P.city ? 4 : 1, P.city ? 4 : 1).rotateX(-Math.PI / 2),
				floorLight(),
				list.length
			),
			o = new THREE.Object3D(),
			c = new THREE.Color();
		list.forEach(([x, z, w, d = w, ry = 0, k = 1, col = "#ffd48c"], i) => {
			o.position.set(x, y + i * 0.0004, z);
			o.rotation.set(0, ry, 0);
			o.scale.set(w, 1, d);
			o.updateMatrix();
			im.setMatrixAt(i, o.matrix);
			im.setColorAt(i, c.set(col).multiplyScalar(k));
		});
		im.userData.noCast = 1;
		im.renderOrder = 1;
		scene.add(im);
		return im;
	};
	/* the sky over the town, My Home and the roof terrace (js/sky.js). The world bends down towards its edge; so that the moon stays above the hills when the
	   camera stands high, the ball sinks with the height of the camera (sink: how far, in parts of its radius; base: always, for a place behind high mountains) */
	let skyFollow = null;
	const skyDome = (sink = 0, high = 40, base = 0) => {
		const sky = heaven.sky(THREE, {lite: !HQ || !P.city, wait: letPaint}),
			R = sky.RADIUS,
			g = sky.mesh;
		scene.add(g);
		/* at home the sun and the moon stand between the hills behind the house; in the flat town the moon stands beside the trees on the hill, not behind them */
		byHour(q =>
			sky.set(
				MY && q.orb[4] < 20
					? {...q, orb: q.orb.with(3, -21).with(4, q.orb[4] + 0.6)}
					: P.city && REDUCED && q.orb[5] && innerWidth > innerHeight
						? {...q, orb: q.orb.with(3, -4)}
						: q
			)
		);
		sky.picture.then(tx => {
			if (dead) return tx.dispose();
			bin.push(() => tx.dispose());
			if (buildReady) request("sky"); /* before that the first frame shows it */
		});
		const eye = new THREE.Vector3();
		skyFollow = () => {
			const y = camera.position.y;
			/* in the town it follows the line of the hills, so that sun and moon stand above them from every height */
			let k = P.city
				? ((y + 28) / (camera.position.z + 159) - (REDUCED ? 0.045 : 0)) *
					Math.min(1, Math.max(0, (y - 3) / 30))
				: MY
					? /* at home the horizon of the sky lies on the line of the hills, from every height */
						0.045 - (8.5 - y) / (74 + Math.hypot(camera.position.x, camera.position.z))
					: base + sink * Math.min(1, Math.max(0, (y - 5) / high));
			/* a sun or moon cut by the upper edge comes down a little, at most 3 degrees */
			if (P.city) {
				const deg = Math.PI / 180,
					d = sky.at,
					top =
						Math.asin(camera.getWorldDirection(eye).y) +
						(camera.fov / 2 - (REDUCED ? 0.1 : 0.5) - sky.size()) * deg,
					over = Math.atan2(d.y - k, Math.hypot(d.x, d.z)) - top;
				k += Math.min(3 * deg, Math.max(0, over));
			}
			g.position.set(camera.position.x, y - R * k, camera.position.z);
		};
		/* where the sun or the moon stands on the screen, and its radius there (points) */
		Map3D.orb = () => {
			const v = sky.at.clone().multiplyScalar(R).add(g.position).project(camera),
				e = renderer.domElement.getBoundingClientRect();
			return v.z > 1
				? null
				: [
						e.left + ((v.x + 1) / 2) * e.width,
						e.top + ((1 - v.y) / 2) * e.height,
						((e.height / 2) * Math.tan((sky.size() * Math.PI) / 180)) / Math.tan((camera.fov * Math.PI) / 360)
					];
		};
		return g;
	};
	/* light, far haze and sky of a place under the open sky */
	const openAir = (near, far, sinkBy, high, shadowR, shadowFar, k = 1) => {
		scene.background = new THREE.Color();
		scene.fog = new THREE.Fog("#000", near, far);
		const he = new THREE.HemisphereLight(),
			su = new THREE.DirectionalLight();
		scene.add(he, su);
		if (shadowR) sunShadow(su, shadowR, shadowFar);
		byHour(q => {
			scene.background.set(q.fog);
			scene.fog.color.set(q.fog);
			he.color.set(q.hemi[0]);
			he.groundColor.set(q.hemi[1]);
			he.intensity = q.hemi[2];
			su.color.set(q.sun[0]);
			su.intensity = q.sun[1];
			su.position.set(q.sun[2] * k, q.sun[3] * k, q.sun[4] * k);
		});
		skyDome(sinkBy, high);
	};
	/* the view from a window, drawn in code with the colours of the time of day (GRADE.view): a clean gradient, heaped clouds in three tones, soft hills or the sea; at night
	   stars and a crescent moon. The left and right edges fit together. below: "hills", "sea" or "" (only sky). wide: how much wider than high one point is shown, so that
	   clouds and stars stay round. 512x256 points; 1024 wide only where the window fills the view (cafe, train, lighthouse), see docs/design/3d-budget.md */
	const row = s => {
		let r = s;
		return () => (r = (r * 16807) % 2147483647) / 2147483647;
	};
	const lightRow = (pts2, col = "#ffd9a0", k = 2.2, r = 0.05) => {
		const im = new THREE.InstancedMesh(new THREE.SphereGeometry(r, 8, 6), GM(col, k), pts2.length);
		const o2 = new THREE.Object3D();
		pts2.forEach((p, i) => {
			o2.position.set(...p);
			o2.updateMatrix();
			im.setMatrixAt(i, o2.matrix);
		});
		scene.add(im);
		return im;
	};
	/* what hangs from a ceiling: seen from the seat. From above there is no ceiling, and it would hang in the air; its light stays */
	const overhead = new THREE.Group();
	overhead.userData.wall = 1;
	scene.add(overhead);
	/* a string of lamps: a dark cord, under it round lamps in small caps; coloured glass by day, light in the evening */
	const garland = (a, b, n, sag, cols, parent = scene, size = 1) => {
		const at = t2 =>
				new THREE.Vector3(
					a[0] + (b[0] - a[0]) * t2,
					a[1] + (b[1] - a[1]) * t2 - Math.sin(t2 * Math.PI) * sag,
					a[2] + (b[2] - a[2]) * t2
				),
			cord = mesh(
				new THREE.TubeGeometry(
					new THREE.CatmullRomCurve3([...Array(9)].map((_, i) => at(i / 8))),
					24,
					0.014 * size,
					4
				),
				M("#5b4a78"),
				0,
				0,
				0,
				parent
			),
			o2 = new THREE.Object3D(),
			glass = new THREE.MeshBasicMaterial(),
			hang = (g, m, dy) => {
				const im = new THREE.InstancedMesh(g, m, n);
				im.userData.noCast = 1;
				/* a lamp nearer than that to the lens of a seat would be a disc as large as a house */
				im.userData.lens = 1.8;
				for (let i = 0; i < n; i++) {
					o2.position.copy(at((i + 0.5) / n));
					o2.position.y -= dy * size;
					o2.scale.setScalar(size);
					o2.updateMatrix();
					im.setMatrixAt(i, o2.matrix);
				}
				parent.add(im);
				return im;
			},
			bulbs = hang(new THREE.SphereGeometry(0.075, 10, 7).scale(1, 1.15, 1), glass, 0.13);
		cord.userData.noCast = 1;
		hang(new THREE.CylinderGeometry(0.03, 0.045, 0.07, 6), M("#5b4a78"), 0.04);
		cols.length = Math.min(cols.length, 3);
		for (let i = 0; i < n; i++) bulbs.setColorAt(i, new THREE.Color(cols[i % cols.length]));
		byHour(k => glass.color.setScalar(1 + 1.3 * k), "lamp");
	};
	/* ---------- small things that make a room somebody's ---------- */
	/* many small parts, one shape with their colours in its corners. parts: [shape, colour, x, y, z, turn] */
	const bake = parts =>
			mergeGeometries(
				parts.map(([geo, c, x = 0, y = 0, z = 0, ry = 0]) => {
					const g = geo.index ? geo.toNonIndexed() : geo,
						col = new THREE.Color(c),
						n = g.attributes.position.count;
					for (const k in g.attributes) if (k !== "position" && k !== "normal") g.deleteAttribute(k);
					g.setAttribute(
						"color",
						new THREE.Float32BufferAttribute(Array.from({length: n}, () => [col.r, col.g, col.b]).flat(), 3)
					);
					return g.rotateY(ry).translate(x, y, z);
				})
			),
		bakedM = M("#ffffff", {vertexColors: true, side: THREE.DoubleSide}),
		thing = (parts, x, y, z, ry = 0, parent = scene, s = 1) => {
			const m = mesh(bake(parts), bakedM, x, y, z, parent);
			m.rotation.y = ry;
			m.scale.setScalar(s);
			return m;
		},
		cyl = (a, b, h, n = 16) => new THREE.CylinderGeometry(a, b, h, n),
		ball = (r, n = 12) => new THREE.SphereGeometry(r, n, Math.ceil(n * 0.7)),
		star5 = (r, d = 0.04) => {
			const s = new THREE.Shape();
			for (let k = 0; k < 10; k++) {
				const a = (k / 10) * Math.PI * 2 + Math.PI / 2,
					q = k % 2 ? r * 0.52 : r;
				s[k ? "lineTo" : "moveTo"](Math.cos(a) * q, Math.sin(a) * q);
			}
			s.closePath();
			return new THREE.ExtrudeGeometry(s, {
				depth: d,
				bevelEnabled: true,
				bevelSize: r * 0.1,
				bevelThickness: r * 0.1,
				bevelSegments: 2
			}).translate(0, 0, -d / 2);
		};
	/* leaves: base, light tips, now and then a flower (more: 0 none to 1) */
	const LEAF = {
			fresh: ["#6cc65f", "#b4ec72"],
			lime: ["#93d457", "#d2f27c"],
			deep: ["#3fae78", "#8be0a0"],
			mint: ["#6fcfa0", "#b6f0cc"],
			pink: ["#ffb0cb", "#fff0f5"],
			sage: ["#8cc79c", "#c9ecc6"]
		},
		leafM = (kind = "fresh", flower = null, more = 0.3, s = 6.5) =>
			paint("leaf", {a: LEAF[kind][0], b: LEAF[kind][1], c: flower || K.white, k: flower ? 1 - more : 2, s}),
		bladeM = (kind = "fresh") => paint("blade", {a: LEAF[kind][0], b: LEAF[kind][1], c: "#e6fbb8"}),
		leafGeo = new Map();
	/* a pot plant. kind: "heap" a soft bush, "tall" two balls on a stem, "fan" broad leaves that arch out, "reed" upright leaves */
	const plant = (
		x,
		z,
		s = 1,
		{kind = "heap", leaf = "fresh", pot = K.coral, flower = null, parent = scene, y = 0} = {}
	) => {
		const key = kind + (Math.round(x * 7 + z * 13) % 3),
			n = Math.abs(Math.round(x * 7 + z * 13)) % 3;
		if (!leafGeo.has(key))
			leafGeo.set(
				key,
				kind === "heap"
					? heap(
							[
								[0, 0.6, 0, [0.34, 0.3, 0.34]],
								[0.2, 0.52, 0.12, 0.22],
								[-0.2, 0.54, 0.08, 0.23],
								[0.04, 0.55, -0.2, 0.22],
								[-0.05 + n * 0.05, 0.82, 0, 0.22]
							],
							2,
							n + 2
						)
					: kind === "tall"
						? heap(
								[
									[0, 1.02, 0, 0.3],
									[0, 1.44, 0, 0.22],
									[0, 0.48, 0, [0.2, 0.12, 0.2]]
								],
								2,
								n + 5
							)
						: kind === "fan"
							? blades(
									Array.from({length: 11}, (_, k) => [
										0,
										0.34,
										0,
										k * 2.4 + n,
										0.78 + (k % 3) * 0.12,
										0.24,
										0.5 + (k % 4) * 0.13,
										0.62
									])
								)
							: blades(
									Array.from({length: 12}, (_, k) => [
										0,
										0.34,
										0,
										k * 2.4 + n,
										0.72 + (k % 3) * 0.16,
										0.11,
										0.78 + (k % 3) * 0.07,
										0.2
									])
								)
			);
		const g = leafGeo.get(key),
			lm = kind === "fan" || kind === "reed" ? bladeM(leaf) : leafM(leaf, flower),
			l = mesh(g, lm, x, y, z, parent);
		l.userData.leaves = 1;
		l.scale.setScalar(s);
		l.rotation.y = n;
		const p = mesh(
			new THREE.LatheGeometry(
				[
					[0.001, 0],
					[0.17, 0],
					[0.235, 0.32],
					[0.265, 0.32],
					[0.27, 0.41],
					[0.225, 0.41],
					[0.21, 0.36],
					[0.001, 0.36]
				].map(q => new THREE.Vector2(q[0] * s, q[1] * s)),
				18
			),
			M(pot),
			x,
			y,
			z,
			parent
		);
		mesh(
			new THREE.CircleGeometry(0.21 * s, 14).rotateX(-Math.PI / 2),
			M(K.soil),
			x,
			y + 0.365 * s,
			z,
			parent
		);
		if (kind === "tall") mesh(cyl(0.03 * s, 0.04 * s, 0.9 * s, 8), M(K.wood), x, y + 0.75 * s, z, parent);
		return p;
	};
	/* in the room with straw mats everybody sits on the floor: tables, chairs, people and the cameras of the seats are this much lower than elsewhere */
	const SINK = P.map === "wa" ? 0.36 : 0;
	/* a colour as it is: the open air wears the clear colours of the new town, not the muted ones of the rooms */
	const pure = c => new THREE.MeshLambertMaterial({color: c});
	/* ---------- the ground around a place under the open sky (roof terrace, greenhouse) ----------
	   garden: lawn with soft patches, sand paths and the shade at the foot of the house, painted by the graphics chip (no picture). way.at / way.glsl: how far a point is
	   from the edge of the nearest path (below 0: on it), once for the page and once for the chip */
	const garden = (way, w, d, y, hill) => {
		const m = tone(M("#ffffff", {roughness: 1}), "land"),
			g = mesh(hill || new THREE.CircleGeometry(200, 40).rotateX(-Math.PI / 2), m, 0, y, 0);
		g.userData.noCast = 1;
		m.customProgramCacheKey = () => "garden" + way.glsl + w;
		m.onBeforeCompile = sh => {
			/* the colours of the lawn and the ways in the town (js/ground.js) */
			sh.uniforms.uL = {
				value: ["#92d565", "#a9e070", "#7cc65e", "#5fb258", "#f8e6c6"].map(c => new THREE.Color(c))
			};
			sh.vertexShader =
				"varying vec2 vG;\n" +
				sh.vertexShader.replace(
					"#include <begin_vertex>",
					"#include <begin_vertex>\nvG=(modelMatrix*vec4(position,1.)).xz;"
				);
			sh.fragmentShader =
				`varying vec2 vG;uniform vec3 uL[5];
float gh(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
float gn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(gh(i),gh(i+vec2(1.,0.)),f.x),mix(gh(i+vec2(0.,1.)),gh(i+vec2(1.,1.)),f.x),f.y);}
float way(vec2 p){return ${way.glsl};}
` +
				sh.fragmentShader.replace(
					"#include <map_fragment>",
					`{vec2 p=vG;float px=length(fwidth(p)),e=way(p),n=gn(p*.16)*.65+gn(p*.6)*.35;
 float w=fwidth(n)+.01,m=gn(p*.31+9.)*.7+gn(p*.9)*.3,v=fwidth(m)+.01;
 e+=(gn(p*1.35)-.5)*.3;
 vec3 c=mix(uL[0],uL[1],smoothstep(.52-w,.52+w,n));c=mix(c,uL[2],smoothstep(.62-v,.62+v,m)*.8);
 c=mix(c,uL[3],(1.-smoothstep(.14,.14+px+.02,e))*.85);
 c=mix(c,uL[4],1.-smoothstep(-px-.02,0.,e));
 vec2 a=abs(p)-vec2(${(w / 2).toFixed(2)},${(d / 2).toFixed(2)});float s=length(max(a,0.));
 ${w ? "c*=1.-.6*exp(-s*.75);" : ""}
 diffuseColor.rgb*=c;}`
				);
		};
		return g;
	};
	/* the country outside the town (js/meadow.js): meadow, hills, trees and small houses in the material of the town, lamps with a soft glow.
	   indoor: the lamps of a room must not light the ground outside, so everything there is brought back to the light of the open air */
	const country = ({
		way,
		bank,
		geometry = null,
		house = null,
		y = 0,
		near = 66,
		high = 1,
		back = 1,
		indoor = false
	}) => {
		const {parts, world, nature, meadow} = CG.land,
			clay = world.town(THREE, {lite: !HQ}),
			alive = nature.nature(THREE, {day: nature.plainDay(), bend: BEND, hq: HQ, reduced: REDUCED}),
			lamp = {value: 0},
			halo = {value: 0},
			air = {value: new THREE.Color(1, 1, 1)},
			c1 = new THREE.Color(),
			c2 = new THREE.Color(),
			outside = m => {
				if (!indoor) return m;
				const prev = m.onBeforeCompile,
					key = m.customProgramCacheKey();
				m.customProgramCacheKey = () => key + "|air";
				m.onBeforeCompile = (sh, rr) => {
					prev.call(m, sh, rr);
					sh.uniforms.uAir = air;
					sh.fragmentShader =
						"uniform vec3 uAir;\n" +
						sh.fragmentShader.replace(
							"#include <normal_fragment_begin>",
							"diffuseColor.rgb*=uAir;\n#include <normal_fragment_begin>"
						);
				};
				return m;
			},
			made = (o = {}, lamps = null) => {
				const m = alive.alive(clay.material({glow: lamp}), o);
				return outside(lamps ? world.lit(THREE, m, {lamps, on: lamp, lite: !HQ}) : m);
			},
			stone = made(),
			wind = made({wind: [y + 0.9, 2.4, 1]}),
			ground = meadow.lawn(THREE, {way, bank, geometry, house, lite: !HQ}),
			far = meadow.hills(THREE, {near, y: y - 3, high, back}),
			sum = (h, i, s, j) => c1.set(h).multiplyScalar(i).add(c2.set(s).multiplyScalar(j)).toArray();
		if (!geometry) ground.mesh.position.y = y;
		scene.add(ground.mesh, far.group);
		byHour(q => {
			lamp.value = q.lamp;
			halo.value = q.lamp * (HQ ? 1 : 0.6);
			alive.U.uLight.value.set(q.air);
			clay.green.value.set(...q.land);
			clay.warm.value = q.stars > 0.5 ? 1 : 0;
			if (indoor) {
				const a = sum(q.hemi[0], q.hemi[2], q.sun[0], q.sun[1]),
					b = sum(q.room[0], q.room[2], q.room[3], q.room[4]);
				air.value.setRGB(...a.map((v, i) => Math.min(1.15, v / b[i])));
			}
			ground.set(flow || [part, part, 0], air.value.toArray());
			far.set(q);
		});
		live = (t2, at) => {
			clay.time.value = t2;
			alive.step(t2, at);
		};
		return {
			parts,
			clay,
			alive,
			stone,
			ground,
			made,
			/* many of one kind in one draw call. list: [x, height, z, size, turn] */
			plant(kind, list, mat = /tree|sakura/.test(kind) ? wind : stone) {
				if (!list.length) return null;
				const im = new THREE.InstancedMesh(parts[kind].geometry, mat, list.length),
					o = new THREE.Object3D();
				list.forEach(([x, h, z, k = 1, ry = 0], i) => {
					o.position.set(x, h, z);
					o.scale.set(...[k].flat(), ...(Array.isArray(k) ? [] : [k, k]));
					o.rotation.y = ry;
					o.updateMatrix();
					im.setMatrixAt(i, o.matrix);
				});
				Object.assign(im.userData, {noCast: 1, fine: true});
				scene.add(im);
				return im;
			},
			/* list: [x, y, z, size, colour] */
			glow(list, parent = scene) {
				if (!list.length) return null;
				const h = world.halos(THREE, list, BEND, {strength: halo});
				parent.add(h);
				return h;
			},
			/* what moves in the air; when: at which hours */
			fly(o, when = () => true) {
				if (!o) return;
				scene.add(o);
				byHour(q => (o.visible = when(q)));
			}
		};
	};
	/* n places in a square of the given half width, always the same ones; [x, z, a number from 0 to 1] */
	const scatter = (n, half, ok) => {
		const out = [];
		let r = 17;
		const rr = () => (r = (r * 16807) % 2147483647) / 2147483647;
		for (let k = 0; k < n * 12 && out.length < n; k++) {
			const x = (rr() * 2 - 1) * half,
				z = (rr() * 2 - 1) * half,
				u = rr();
			if (ok(x, z) && !out.some(q => Math.hypot(q[0] - x, q[1] - z) < 2.6)) out.push([x, z, u]);
		}
		return out;
	};
	/* many shapes of one kind in one draw call. list: [x, y, z, width, height, depth, turn, colour] */
	const many = (geo, mat, list) => {
		const im = new THREE.InstancedMesh(geo, mat, list.length),
			o = new THREE.Object3D(),
			c = new THREE.Color();
		list.forEach(([x, y, z, w, h, d, ry, col], i) => {
			o.position.set(x, y, z);
			o.scale.set(w, h, d);
			o.rotation.y = ry;
			o.updateMatrix();
			im.setMatrixAt(i, o.matrix);
			if (col) im.setColorAt(i, c.set(col));
		});
		im.userData.noCast = 1;
		scene.add(im);
		return im;
	};
	/* the shade at the foot of things on a lawn: [x, z, width, depth, turn] */
	const shades = (list, y) => {
		const tx = ctex(64, 64, g => {
			const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
			for (let k = 0; k <= 8; k++)
				gr.addColorStop(k / 8, `rgba(8,24,22,${(0.62 * Math.pow(1 - (k / 8) ** 2, 1.6)).toFixed(3)})`);
			g.fillStyle = gr;
			g.fillRect(0, 0, 64, 64);
		});
		many(
			new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
			new THREE.MeshBasicMaterial({map: tx, transparent: true, depthWrite: false}),
			list.map(([x, z, w, d, ry = 0], i) => [
				x,
				(typeof y === "function" ? y(x, z) : y) + i * 0.0003,
				z,
				w,
				1,
				d,
				ry
			])
		);
	};
	/* round trees with a trunk, like those of the town */
	const trees = (list, y0) => {
		const crown = [],
			trunk = [],
			at = typeof y0 === "function" ? y0 : () => y0;
		for (const [x, z, u] of list) {
			const y = at(x, z),
				s = 0.85 + u * 0.6,
				c = ["#6cc65f", "#55b86c", "#97d65c"][Math.floor(u * 9) % 3];
			trunk.push([x, y + 0.7 * s, z, 0.3 * s, 1.4 * s, 0.3 * s, 0]);
			crown.push(
				[x, y + 2.1 * s, z, 1.25 * s, 1.15 * s, 1.25 * s, u * 9, c],
				[x + 0.75 * s, y + 1.75 * s, z + 0.35 * s, 0.8 * s, 0.75 * s, 0.8 * s, u * 5, c],
				[x - 0.7 * s, y + 1.8 * s, z - 0.3 * s, 0.75 * s, 0.7 * s, 0.75 * s, u * 7, c]
			);
		}
		shades(
			list.map(([x, z, u]) => [x, z, 4 + u * 2, 4 + u * 2]),
			(x, z) => at(x, z) + 0.03
		);
		many(new THREE.CylinderGeometry(0.4, 0.6, 1, 6), tone(pure("#a56c46"), "things"), trunk);
		many(new THREE.IcosahedronGeometry(1, 1), tone(pure("#ffffff"), "land"), crown);
	};

	/* ---------- the town: a seaside countryside village. Everything that sets the look lives in TOWN so a "town skin" can swap it later ---------- */
	const TOWN = {
		fog: [95, 230],
		ground: "#93d47a",
		ground2: "#a8df8b",
		ground3: "#7cc96c",
		road: "#f8e2b8",
		roadEdge: "#dcbf98",
		sea: "#59b9ee",
		mount: ["#7cc96c", "#93d47a", "#69bb7c", "#86cf8a"],
		tree: ["#58c398", "#7cc96c", "#4bb08a"],
		roofs: ["#5f7fc0", "#ff8d6e", "#58c398", "#f7c64e"],
		walls: ["#fff6e4", "#fffaf0", "#fdeccb"]
	};
	/* the lamps and windows of the 3D files, by the names of their materials */
	const WIN_MAT = /^(glow|blueglow|moon|shoji|t_win)$/,
		litWindows = m => {
			if (WIN_MAT.test(m.name)) tone(m, "win");
			else if (/^(lamp|t_lamp)$/.test(m.name)) globe(tone(m, "lamp"));
			else if (m.name === "bulb") tone(m, "lamp");
			else if (m.name === "neon") tone(m, "sign");
			else tone(m, "things");
		};
	/* a round lamp: brighter where one looks into it, darker and warmer at its edge, so that it stays a ball */
	const globe = m => {
		if (m.userData.globe) return;
		m.userData.globe = 1;
		m.customProgramCacheKey = () => "globe";
		m.onBeforeCompile = sh => {
			sh.fragmentShader = sh.fragmentShader.replace(
				"#include <emissivemap_fragment>",
				"totalEmissiveRadiance*=mix(vec3(.62,.4,.24),vec3(1.12,1.12,1.15),pow(abs(dot(normal,normalize(vViewPosition))),.9));"
			);
		};
		m.needsUpdate = true;
	};
	/* how the town bends down towards its edge: set further below, known to every material that stands in it */
	const BEND = (Map3D.bend ||= {uBend: {value: 0}, uBendC: {value: new THREE.Vector2()}});
	const CITY = !!P.city,
		MY = !CITY && !!P.mine,
		OUT = CITY || MY;
	let home,
		lim,
		round = 0 /* the radius of a round room */,
		walls,
		pts,
		picks = [],
		/* what never melts away before my figure: the houses */
		walled = null,
		spots = [],
		my = null,
		eyeOnly = [],
		cityCols = [],
		cityKind = "village",
		cityLay = null,
		live =
			null /* what moves by itself in the town: leaves, petals, water, hands of clocks (seconds, place one looks at) */,
		train = null,
		street =
			null; /* the people in the streets, the boards at the doors and the windows: follows the real numbers */
	let cityOut = (x, z) => Math.abs(x) > 58 || z > 31 || (z < -45.2 && Math.hypot(x - 22, z + 50) > 7.4);
	$("akari").hidden = $("myBar").hidden = $("myAct").hidden = true;
	Map3D.place = Map3D.unplace = Map3D.things = Map3D.hand = null;
	/* what a place is built with. The names with "get" change while it is shown (or are made further below): a place reads them as site.… when it needs them */
	const site = {
		bin,
		get dead() {
			return dead;
		},
		slice,
		THREE,
		PNT,
		mergeGeometries,
		chairOf,
		CG,
		HQ,
		stage,
		renderer,
		scene,
		camera,
		controls,
		frameOn,
		K,
		cloud,
		paint,
		heap,
		blades,
		snapC,
		M,
		SHINE,
		glowCol,
		rbox,
		box,
		kitGeo,
		soft,
		piece,
		brass,
		sunShadow,
		ptl,
		ctex,
		wordTex,
		GM,
		mesh,
		get part() {
			return part;
		},
		get G4() {
			return G4;
		},
		byHour,
		tone,
		toned,
		litBy,
		setTone,
		poolMat,
		pools,
		skyDome,
		openAir,
		row,
		lightRow,
		overhead,
		garland,
		bake,
		thing,
		cyl,
		ball,
		star5,
		leafM,
		bladeM,
		plant,
		pure,
		garden,
		country,
		scatter,
		trees,
		TOWN,
		WIN_MAT,
		litWindows,
		BEND,
		CITY,
		newShade: () => (shade = true),
		get home() {
			return home;
		},
		get live() {
			return live;
		},
		set live(v) {
			live = v;
		},
		get train() {
			return train;
		},
		set train(v) {
			train = v;
		},
		get street() {
			return street;
		},
		set street(v) {
			street = v;
		},
		get shTex() {
			return shTex;
		},
		bend,
		get TINY() {
			return TINY;
		},
		get TALL() {
			return TALL;
		},
		get named() {
			return named;
		},
		get bendY() {
			return bendY;
		},
		get request() {
			return request;
		},
		get trainTime() {
			return trainTime;
		},
		plainM,
		hourly,
		bakedM,
		SINK,
		many,
		shades,
		get eyeOn() {
			return eyeOn;
		}
	};
	if (CITY) {
		const cr = await buildPlace(site);
		if (dead) throw OVERTAKEN;
		({home, lim, walls, pts, picks, spots, cols: cityCols, walled} = cr);
		cityOut = cr.out || cityOut;
		cityKind = cr.kind || "village";
		cityLay = cr.lay || null;
	} else if (MY) {
		({home, lim, walls, pts, my} = buildPlace(site));
	} else {
		let eo;
		Object.assign(site, roomKit(site));
		({home, lim, walls, pts, eyeOnly: eo, round = 0} = buildPlace(site));
		eyeOnly = [...(eo || []), overhead];
	}
	if (!OUT) {
		/* the same direction as the room was built for; how far away follows from its size and the screen */
		home();
		const e = camera.position.clone().sub(controls.target).normalize(),
			az0 = Math.atan2(e.x, e.z),
			pol0 = Math.acos(e.y);
		home = () => {
			const up = upright(),
				long = P.map === "train";
			/* the long carriage: from its corner, on upright screens along it */
			const az = long ? (up ? Math.PI / 2 : 0.62) : up ? az0 * 0.35 : az0,
				pol = long ? (up ? 0.84 : 0.92) : up ? 0.66 : pol0;
			camera.fov = lens();
			const v = frameOn(
				roomPoints(up && !long),
				az,
				pol,
				up ? [12, 12, 124, 112] : stage.clientHeight < 480 ? [20, 20, 16, 40] : [28, 28, 44, 78]
			);
			controls.minAzimuthAngle = Math.min(-1, az);
			controls.maxAzimuthAngle = Math.max(1, az);
			controls.maxDistance = Math.max(controls.maxDistance, v.d * 1.25);
			reach = [Math.max(lim[0], Math.abs(v.tg.x)), Math.max(lim[1], Math.abs(v.tg.z))];
			camera.position.copy(v.pos);
			controls.target.copy(v.tg);
			controls.update();
		};
	}
	home();
	/* all of it stands still from here on, except what is marked */
	const still = new Set();
	if (!MY)
		scene.traverse(o => {
			if (o.isMesh) still.add(o);
		});
	await slice();
	const N = OUT ? 0 : SEATS.length,
		o = new THREE.Object3D(),
		col = new THREE.Color();
	/* people blink, breathe and write (about 8 updates a second; off with reduced motion or the light mode) */
	let LIFE = HQ && !REDUCED && !OUT && Quality.down < 4;
	const inst = (geo, mat, most = N) => {
		if (geo.attributes.color) mat.vertexColors = true; /* soft shade from Blender */
		const m = new THREE.InstancedMesh(geo, mat, most);
		m.userData.seat = [];
		m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
		m.frustumCulled = false;
		scene.add(m);
		return m;
	};
	/* chairs belong to the room, whoever sits there: a free one is shown by a ring on the floor while the student is choosing */
	const [cSeat, cBack, cLegs, cRing = "#ffe9c4"] = CHAIR[P.map] || CHAIR.cafe,
		/* the feet stand on a bar between the front legs, as high as the soles (js/people/poses.js, FOOT) */
		chairs = inst(
			N
				? chairOf(
						THREE,
						P.map,
						{seat: cSeat, back: cBack, legs: cLegs},
						{foot: SINK ? null : (CG?.CH?.FOOT ?? 0.185)}
					)
				: new THREE.BufferGeometry(),
			M("#ffffff", {card: 1})
		);
	/* soft contact shadow under every chair, so nothing floats */
	const shTex = (() => {
		const c = document.createElement("canvas");
		c.width = c.height = 64;
		const g = c.getContext("2d"),
			gr = g.createRadialGradient(32, 32, 2, 32, 32, 31);
		gr.addColorStop(0, "rgba(70,48,120,.42)");
		gr.addColorStop(1, "rgba(70,48,120,0)");
		g.fillStyle = gr;
		g.fillRect(0, 0, 64, 64);
		return new THREE.CanvasTexture(c);
	})();
	const blobs = inst(
		new THREE.PlaneGeometry(1.1, 1.1).rotateX(-Math.PI / 2),
		new THREE.MeshBasicMaterial({map: shTex, transparent: true, depthWrite: false}),
		N
	);
	/* a free chair, only while the student is choosing one: a soft pale ring on the floor (the chosen one has the orange ring) */
	const ringTex = (() => {
		const c = document.createElement("canvas");
		c.width = c.height = 128;
		const g = c.getContext("2d"),
			gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
		for (const [at, a] of [
			[0, 0.12],
			[0.66, 0.2],
			[0.78, 1],
			[0.88, 1],
			[1, 0]
		])
			gr.addColorStop(at, `rgba(255,255,255,${a})`);
		g.fillStyle = gr;
		g.fillRect(0, 0, 128, 128);
		return new THREE.CanvasTexture(c);
	})();
	/* rows behind screens hide the floor: there it lies like a hoop around the back of the chair, which can be seen from everywhere */
	const closed = P.map === "night" || P.map === "grand",
		/* in the library the chairs stand back to back: a flatter hoop keeps clear of the person behind */
		hoopZ = P.map === "grand" ? 0.3 : 0.38,
		hoopD = P.map === "grand" ? 0.34 : 0.62;
	const freeRing = inst(
		new THREE.PlaneGeometry(0.98, 0.98).rotateX(-Math.PI / 2),
		new THREE.MeshBasicMaterial({
			map: ringTex,
			color: cRing,
			transparent: true,
			/* a dark ring on a pale floor needs more colour than a pale one on wood */
			opacity: CHAIR[P.map]?.[3] ? 0.85 : 0.6,
			depthWrite: false
		})
	);
	freeRing.renderOrder = 1;
	freeRing.userData.noCast = 1;
	const CH = CG?.CH;
	/* desk things: open book or a laptop, and a stack of books (no desk lamp). Those of a 見本 person are as soft in colour as the person (paler in js/chibi.js) */
	const PALE = new Map(),
		pale = (c, k) => {
			if (!PALE.has(c)) PALE.set(c, new THREE.Color(c).lerp(new THREE.Color("#f7e6d2"), k));
			return PALE.get(c);
		};
	/* books: pages, lines and bands bring their own colour (alpha 1), the covers take the colour of the desk's owner (alpha 0). In a pile the two upper covers (alpha .25
	   and .5) take turns among four colours each by the place in the room, so that no two desks look copied */
	const cover = c => `vec3(${new THREE.Color(c).toArray().map(v => v.toFixed(3))})`;
	const bookMat = own => {
		const m = M("#ffffff", {roughness: 0.88});
		if (!own) return m;
		m.customProgramCacheKey = () => "book";
		m.onBeforeCompile = sh => {
			sh.vertexShader = sh.vertexShader.replace(
				"#include <color_vertex>",
				`#include <color_vertex>
#if defined(USE_INSTANCING_COLOR)&&defined(USE_COLOR_ALPHA)
{vec2 at=instanceMatrix[3].xz;float n=mod(floor(at.x*1.7+at.y*2.3+40.5),16.);bool mid=color.a<.4;
n=mid?mod(n,4.):floor(n/4.);
vec3 own=mid?(n<.5?${cover("#ffd76a")}:n<1.5?${cover("#ff9fb8")}:n<2.5?${cover("#9fdcc0")}:${cover("#fff1d6")}):(n<.5?${cover("#ff9a7c")}:n<1.5?${cover("#8ccdf5")}:n<2.5?${cover("#c3b0f5")}:${cover("#fffaf0")});
vColor=vec4(color.rgb*(color.a<.1?instanceColor.xyz:color.a<.7?own:vec3(1.)),1.);}
#endif`
			);
		};
		return m;
	};
	const PAPER = new THREE.Color("#f3f8ff"),
		INK = new THREE.Color("#8d9dc4");
	/* the open book: as large as two hands beside each other, its underside at 0 */
	const openBook = (CG?.books || new THREE.BoxGeometry(0.42, 0.03, 0.3)).clone();
	openBook.computeBoundingBox();
	{
		const {min, max} = openBook.boundingBox;
		openBook
			.translate(0, -min.y, 0)
			.scale(0.31 / (max.x - min.x), 0.022 / (max.y - min.y), 0.2 / (max.z - min.z));
	}
	{
		/* paper is whiter and cooler than a hand, the lines on it are a quiet blue: the light of the rooms is warm, and a cream page swallowed the hand that writes on it */
		const c = openBook.attributes.color,
			at = openBook.attributes.position;
		for (let i = 0; c && i < c.count; i++) {
			if (c.itemSize > 3 && c.getW(i) < 0.9) continue;
			const q = Math.min(c.getX(i), c.getY(i), c.getZ(i)) > 0.55 ? PAPER : INK;
			c.setXYZ(i, q.r, q.g, q.b);
			/* both pages meet in the fold: no strip of the cover between them */
			if (Math.abs(at.getX(i)) < 0.003) at.setX(i, 0);
		}
	}
	const books = inst(openBook, bookMat(CG?.books?.attributes.color));
	/* the tables under the hands, by seat: [height, from the middle of the desk to its edge before the person, away from them, to its free end at the side (less than 0: both sides)] */
	const TABLES = {
			win: [0.78, 0.143, 0.6, 0.314],
			hall: [0.7815, 0.163, 0.6, 9],
			booth: [0.78, 0.143, 0.6, 9],
			cwin: [0.78, 0.221, 0.223, -0.319],
			cmid: [0.78, 0.221, 0.223, -0.319],
			cdoor: [0.78, 0.221, 0.223, -0.319],
			blBar: [0.78, 0.233, 0.37, 9],
			blLong: [0.78, 0.561, 0.6, 9],
			blSofa: [0.775, 0.362, 0.5, -0.393],
			trWin: [0.78, 0.284, 0.6, 0.292],
			trAisle: [0.78, 0.284, 0.6, 0.292],
			cfWin: [0.78, 0.327, 0.327, 9],
			ltSea: [0.7725, 0.143, 0.6, 9],
			ltCity: [0.7725, 0.143, 0.6, 9],
			obIn: [0.78, 0.294, 0.29, 0.426],
			obOut: [0.78, 0.29, 0.288, 0.422],
			waFront: [0.775, 0.264, 0.264, -0.464],
			waBack: [0.775, 0.264, 0.264, -0.464],
			rfView: [0.78, 0.3, 0.3, 9],
			nsFront: [0.775, 0.292, 0.292, -0.632],
			nsBack: [0.775, 0.292, 0.292, -0.632]
		},
		/* -> height, then its edges as the person sees them (js/people/touch.js): towards them, away, left, right */
		tableOf = s =>
			(s.table ||= (() => {
				const [y, near, far, end] = TABLES[s.zone] || [0.78, 0.305, 0.6, /Table$/.test(s.zone) ? 0.292 : 9],
					mid = (CH?.BOOK[1] ?? -0.565) - 0.02,
					c = Math.cos(s.ry),
					sn = Math.sin(s.ry),
					/* two at one table: it goes on at the side where the other one sits */
					q = SEATS[SEATS.indexOf(s) ^ 1],
					other = q ? Math.sign((q.x - s.x) * c - (q.z - s.z) * sn) : 0,
					to = side => side * (end < 0 ? -end : other === side ? 9 : end);
				return [y, mid + near, mid - far, to(-1), to(1)];
			})()),
		/* the pile of books beside the left page: [x, z from the middle of the desk, size]; where the table ends there, in its far corner; on the small tables of the train there is no room for one */
		pileOf = s =>
			(s.pile ||= (left =>
				/^tr/.test(s.zone)
					? [0, 0, 0]
					: left > -0.4
						? [Math.max(-0.225, left + 0.086), -0.15, 0.7]
						: [Math.max(-0.37, left + 0.104), 0.1, 0.88])(tableOf(s)[3]));
	const scr = document.createElement("canvas");
	scr.width = 128;
	scr.height = 80;
	{
		const g = scr.getContext("2d");
		g.fillStyle = "#f4f6fb";
		g.fillRect(0, 0, 128, 80);
		g.fillStyle = "#3b6fd8";
		g.fillRect(0, 0, 128, 9);
		g.fillStyle = "#c9d2e4";
		for (let y = 16; y < 74; y += 8) g.fillRect(10, y, 30 + ((y * 37) % 70), 3);
		g.fillStyle = "#ffcf86";
		g.fillRect(84, 18, 34, 22);
	}
	const scrTx = new THREE.CanvasTexture(scr);
	scrTx.colorSpace = THREE.SRGBColorSpace;
	const lapBase = inst(
			new THREE.BoxGeometry(0.36, 0.02, 0.25),
			M("#9aa3b0", {metalness: HQ ? 0.5 : 0, roughness: 0.35})
		),
		lapLid = inst(
			new THREE.BoxGeometry(0.36, 0.24, 0.012),
			M("#9aa3b0", {metalness: HQ ? 0.5 : 0, roughness: 0.35})
		),
		lapScr = inst(
			new THREE.PlaneGeometry(0.33, 0.21),
			glowCol(new THREE.MeshBasicMaterial({map: scrTx}), 1.15)
		);
	const stack = inst(
		CG?.stack ||
			mergeGeometries([
				new THREE.BoxGeometry(0.22, 0.05, 0.16).translate(0, 0.025, 0),
				new THREE.BoxGeometry(0.2, 0.045, 0.15).rotateY(0.25).translate(0.01, 0.072, 0),
				new THREE.BoxGeometry(0.18, 0.04, 0.14).rotateY(-0.15).translate(-0.01, 0.114, 0)
			]),
		bookMat(CG?.stack?.attributes.color)
	);
	/* a soft pencil case with its zip and a star on the slider; the cloth takes the colour of its owner */
	const cases = inst(
			mergeGeometries(
				[
					[
						new THREE.CapsuleGeometry(0.036, 0.125, 3, 10).rotateZ(Math.PI / 2).scale(1, 0.86, 1),
						"#ffffff",
						0,
						0.031,
						0
					],
					[new THREE.BoxGeometry(0.15, 0.006, 0.012), "#fff3c8", 0, 0.062, 0],
					[star5(0.014, 0.006).rotateX(-Math.PI / 2), "#ffe08a", 0.085, 0.056, 0.014]
				].map(([g, c, x, y, z]) => {
					const q = (g.index ? g.toNonIndexed() : g).translate(x, y, z),
						k = new THREE.Color(c),
						n = q.attributes.position.count;
					q.deleteAttribute("uv");
					q.setAttribute(
						"color",
						new THREE.Float32BufferAttribute(Array.from({length: n}, () => k.toArray()).flat(), 3)
					);
					return q;
				})
			),
			M("#ffffff", {card: 1})
		),
		CASES = ["#7fc4f5", "#ff9d86", "#ffb0c8", "#b7a4f2", "#ffd36a", "#8fd8b4"];
	const CUPS = ["#f2e6cf", "#5a7ab0", "#c8553d", "#8fbf6a", "#ffd58e"],
		BOOK = ["#e4584f", "#4f86d8", "#4fa57c", "#f0b03c", "#9a7fd6"];
	const cards = inst(
		new THREE.BoxGeometry(0.22, 0.16, 0.02),
		new THREE.MeshBasicMaterial({color: "#b48cff"})
	);
	const ring = new THREE.Mesh(
		new THREE.RingGeometry(0.42, 0.52, 28),
		new THREE.MeshBasicMaterial({color: "#ffc46b", side: THREE.DoubleSide})
	);
	ring.rotation.x = -Math.PI / 2;
	ring.position.y = 0.02;
	/* it marks a chosen seat: there is none in the town and at home */
	ring.visible = !OUT;
	scene.add(ring);
	/* my own 灯り精 on the desk: the being of js/journey.js in 3D, with the same thing about it at each of its nine steps. Matte: company, not a lamp. One mesh for all of it, one for the eyes */
	const SPR = {
			scale: [0, 0.25, 0.28, 0.305, 0.33, 0.35, 0.365, 0.38, 0.4, 0.42],
			key: ""
		},
		spr = new THREE.Group();
	spr.visible = false;
	scene.add(spr);
	const sprShape = (n, col) => {
		/* one colour for the whole shape; every shape gets the same attributes, so that they can be put together. `turn` goes around the upright axis last */
		const part = (g, c, x = 0, y = 0, z = 0, rx = 0, rz = 0, sx = 1, sy = 1, sz = 1, turn = 0) => {
				const q = new THREE.BufferGeometry(),
					k = new THREE.Color(c),
					len = g.attributes.position.count;
				q.setAttribute("position", g.attributes.position.clone());
				q.setAttribute("normal", g.attributes.normal.clone());
				q.setIndex(g.index ? [...g.index.array] : [...Array(len).keys()]);
				q.setAttribute(
					"color",
					new THREE.Float32BufferAttribute(
						Array.from({length: len * 3}, (_, i) => [k.r, k.g, k.b][i % 3]),
						3
					)
				);
				return q
					.applyMatrix4(
						new THREE.Matrix4().compose(
							new THREE.Vector3(x, y, z),
							new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, rz)),
							new THREE.Vector3(sx, sy, sz)
						)
					)
					.rotateY(turn);
			},
			ball = (r, k = 10) => new THREE.SphereGeometry(r, k, Math.ceil(k * 0.7)),
			tube = (r0, r1, h, k = 16) => new THREE.CylinderGeometry(r0, r1, h, k),
			lathe = (list, k = 10) =>
				new THREE.LatheGeometry(
					list.map(q => new THREE.Vector2(...q)),
					k
				),
			body = new THREE.Color("#ffdca0"),
			GREEN = "#86bf6b",
			STEM = "#5f9a52",
			petal = col === "#ffa3c4" ? "#fff0cf" : "#ffb3c2",
			/* a leaf stands on its stalk, broad in the middle, flat from the front */
			blade = lathe([
				[0.001, 0],
				[0.034, 0.03],
				[0.05, 0.08],
				[0.034, 0.13],
				[0.001, 0.168]
			]),
			leaf = (rz, k, x = 0, y = 0.2, z = 0.01) => part(blade, GREEN, x, y, z, -0.12, rz, k, k, k * 0.3),
			/* five petals around a yellow middle, looking up and forward */
			flower = (x, y, z, k, c, rz = 0) => {
				const tilt = new THREE.Matrix4().compose(
						new THREE.Vector3(x, y, z),
						new THREE.Quaternion().setFromEuler(new THREE.Euler(0.42, 0, rz)),
						new THREE.Vector3(k, k, k)
					),
					g = mergeGeometries([
						...[0, 1, 2, 3, 4].map(i =>
							part(
								ball(0.05, 10),
								c,
								Math.sin(i * 1.2566) * 0.062,
								Math.cos(i * 1.2566) * 0.062,
								0,
								0,
								-i * 1.2566,
								0.86,
								1.05,
								0.36
							)
						),
						part(ball(0.036, 10), "#f2b13c", 0, 0, -0.014, 0, 0, 1, 1, 0.6)
					]);
				return g.applyMatrix4(tilt);
			},
			wings = (y, k, rz, c) => {
				for (const x of [-1, 1])
					a.push(part(ball(0.13, 12), c, x * 0.225 * k, y, 0.1, 0, -x * rz, 0.6 * k, 1.12 * k, 0.12));
			},
			a = [];
		if (n >= WAY.COLOUR_FROM) body.lerp(new THREE.Color(col), 0.62);
		const shade = body.clone().lerp(new THREE.Color("#4a2b22"), 0.14),
			air = body.clone().lerp(new THREE.Color("#d8f0ff"), 0.6);
		a.push(part(ball(0.2, 20), body));
		for (const x of [-1, 1])
			a.push(part(ball(0.026, 8), "#f0907c", x * 0.118, -0.022, -0.162, 0, 0, 1, 0.7, 0.4));
		a.push(
			part(new THREE.TorusGeometry(0.02, 0.0055, 5, 8, Math.PI), "#3a2a22", 0, -0.012, -0.2, 0, Math.PI)
		);
		if (n < 2)
			a.push(
				part(
					lathe(
						[
							[0.105, 0],
							[0.062, 0.045],
							[0.028, 0.09],
							[0.001, 0.13]
						],
						14
					),
					body,
					0,
					0.165
				)
			);
		else if (n < 9)
			a.push(part(tube(0.009, 0.012, n === 2 ? 0.08 : 0.05, 6), STEM, 0, n === 2 ? 0.225 : 0.21));
		if (n === 2) a.push(leaf(-0.85, 0.75, 0, 0.25));
		if (n === 3) for (const x of [-1, 1]) a.push(leaf(-x * 0.95, 0.85));
		if (n === 4) a.push(leaf(-1.1, 0.95), leaf(1.1, 0.95), leaf(0, 1.05, 0, 0.215, -0.01));
		if (n >= 5 && n < 9) for (const x of [-1, 1]) a.push(leaf(-x * 1.25, 1));
		if (n >= 3)
			for (const x of [-1, 1])
				a.push(part(ball(0.05, 10), shade, x * 0.078, -0.19, -0.05, 0, 0, 1, 0.55, 1.25));
		if (n >= 4)
			for (const x of [-1, 1])
				a.push(part(ball(0.036, 10), shade, x * 0.196, -0.055, -0.045, 0, x * 0.45, 0.72, 1.25, 0.8));
		if (n === 5)
			a.push(
				part(
					lathe(
						[
							[0.001, 0],
							[0.036, 0.02],
							[0.044, 0.055],
							[0.027, 0.1],
							[0.001, 0.135]
						],
						12
					),
					petal,
					0,
					0.225
				),
				...[0, 1, 2].map(i => part(blade, GREEN, 0, 0.222, 0.018, 0.34, 0, 0.5, 0.42, 0.3, i * 2.094))
			);
		/* a skirt of leaves from the bud on */
		if (n >= 5)
			for (let i = 0; i < 9; i++)
				a.push(
					part(
						blade,
						i % 2 ? GREEN : "#79b45f",
						0,
						-0.04,
						-0.186,
						2.86,
						0,
						1.3,
						0.9,
						0.3,
						(i * Math.PI * 2) / 9
					)
				);
		if (n >= 6 && n < 9) a.push(flower(0, 0.262, -0.02, 1, petal));
		if (n >= 7) wings(0.05, n > 7 ? 1.12 : 0.95, n > 7 ? 0.95 : 0.8, air);
		if (n >= 8) {
			wings(-0.085, 0.72, 1.75, air);
			const star = new THREE.Shape(
				Array.from({length: 10}, (_, i) => {
					const r = i % 2 ? 0.02 : 0.043;
					return new THREE.Vector2(Math.sin(i * 0.6283) * r, Math.cos(i * 0.6283) * r);
				})
			);
			a.push(
				part(
					new THREE.ExtrudeGeometry(star, {depth: 0.014, bevelEnabled: false}),
					"#ffe9ad",
					0,
					-0.085,
					-0.202,
					0.35
				)
			);
		}
		/* the last step: a wreath with three flowers and a sun of golden petals behind */
		if (n === 9) {
			for (const x of [-1, 1])
				a.push(
					leaf(-x * 1.35, 0.85, x * 0.1, 0.165),
					flower(x * 0.098, 0.2, -0.045, 0.72, "#fff4dc", -x * 0.35)
				);
			a.push(flower(0, 0.24, -0.04, 1, petal));
			for (let i = 0; i < 14; i++) {
				const w = (i * Math.PI) / 7;
				a.push(
					part(
						ball(0.05, 8),
						i % 2 ? "#f2c25e" : "#f7d184",
						Math.sin(w) * 0.262,
						0.02 + Math.cos(w) * 0.262,
						0.13,
						0,
						-w,
						0.8,
						1.35,
						0.28
					)
				);
			}
		}
		return mergeGeometries(a);
	};
	const sprBody = new THREE.Mesh(
			new THREE.BufferGeometry(),
			M("#ffffff", {vertexColors: true, roughness: 0.85, emissive: "#ff9a3c", emissiveIntensity: 0.12})
		),
		sprEyes = new THREE.Mesh(
			mergeGeometries(
				[-0.07, 0.07].map(x => new THREE.SphereGeometry(0.024, 8, 6).translate(x, 0.03, -0.188))
			),
			M("#3a2418", {roughness: 0.35})
		);
	spr.add(sprBody, sprEyes);
	/* its warmth: a wide soft shine around it and on the desk, both fading to nothing; by day hardly to be seen */
	const sprMat = (col, by) => {
			const m = poolMat({color: col});
			byHour(q => {
				m.visible = true;
				m.opacity =
					by *
					(HQ ? 1 : 0.6) *
					(0.35 +
						0.65 *
							q.lamp); /* かるい shows light without a film curve: the same shine would be a white blot */
			});
			return m;
		},
		/* the shine ends softly above the table: the top would cut it off in a straight line */
		sprTop = {value: 0},
		sprGlow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), sprMat("#ffb868", 0.2)),
		sprPool = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), sprMat("#ffb868", 0.3));
	sprGlow.userData.noCast = sprPool.userData.noCast = 1;
	sprGlow.visible = sprPool.visible = false;
	PNT.fadeAbove(sprGlow.material, sprTop);
	scene.add(sprGlow, sprPool);
	/* it breathes, sways a little and blinks now and then; stands still with less motion */
	const sprLive = T => {
		if (!spr.visible) return;
		const t2 = LIFE ? T / 1000 : 0,
			b = Math.sin(t2 * 1.7);
		spr.scale.set(SPR.k * (1 - b * 0.012), SPR.k * (1 + b * 0.022), SPR.k * (1 - b * 0.012));
		spr.rotation.z = Math.sin(t2 * 0.8) * 0.035;
		sprEyes.scale.y = LIFE && t2 % 5.3 < 0.16 ? 0.15 : 1;
		sprEyes.position.y = sprEyes.scale.y < 1 ? 0.026 : 0;
	};
	const marker = new THREE.Mesh(
		new THREE.ConeGeometry(0.18, 0.4, 12),
		new THREE.MeshBasicMaterial({color: "#ff8a3d"})
	);
	marker.rotation.x = Math.PI;
	scene.add(marker);
	o.rotation.order = "YXZ";
	/* what moves on the desks: the page that is being turned (its fold at 0) and a cup. The pencil belongs to the people (hold_pencil in assets/folk.glb) */
	const painted = (g, ...bands) => {
			/* bands: [up to this height, colour] from the bottom */
			const p = g.attributes.position,
				c = new Float32Array(p.count * 3);
			for (let i = 0; i < p.count; i++)
				new THREE.Color(bands.find(b => p.getY(i) <= b[0])[1]).toArray(c, i * 3);
			g.setAttribute("color", new THREE.BufferAttribute(c, 3));
			return g;
		},
		/* the page that is turned: exactly as large as a page of the open book (openBook), with the same lines on both sides */
		leaves = inst(
			mergeGeometries(
				[[0.147, 0.192, 0.0735, 0, 0, PAPER]]
					.concat(
						[-1, 1].flatMap(up =>
							[0, 1, 2, 3, 4].map(i => {
								const w = i < 4 ? 0.0965 : 0.0512;
								return [w, 0.0052, 0.0307 + w / 2, up * 0.0007, i * 0.0288 - 0.0641, INK];
							})
						)
					)
					.map(([w, d, x, y, z, c]) => {
						const g = new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(x, y, z),
							col = new Float32Array(g.attributes.position.count * 3);
						for (let i = 0; i < col.length; i += 3) c.toArray(col, i);
						return g.setAttribute("color", new THREE.BufferAttribute(col, 3));
					})
			),
			M("#ffffff", {side: THREE.DoubleSide, roughness: 0.95, card: 1})
		),
		cups = inst(
			mergeGeometries([
				painted(
					new THREE.LatheGeometry(
						[
							[0.001, 0],
							[0.034, 0],
							[0.04, 0.008],
							[0.044, 0.082],
							[0.04, 0.088],
							[0.037, 0.08],
							[0.036, 0.068],
							[0.001, 0.0679]
						].map(q => new THREE.Vector2(...q)),
						14
					),
					[1, "#ffffff"]
				),
				painted(new THREE.TorusGeometry(0.024, 0.0065, 5, 10).translate(-0.056, 0.045, 0), [1, "#ffffff"])
			]),
			M("#ffffff", {roughness: 0.5})
		);
	{
		/* the drink inside */
		const c = cups.geometry.attributes.color,
			q = cups.geometry.attributes.position;
		for (let i = 0; i < c.count; i++)
			if (Math.abs(q.getY(i) - 0.068) < 0.0005 && Math.hypot(q.getX(i), q.getZ(i)) < 0.0365)
				c.setXYZ(i, 0.16, 0.07, 0.03);
	}
	/* the round ground of the town: a material that lets everything sink a little the further away it is; also for what is made later (the crowd) */
	function bend(m) {
		if (!BEND.uBend.value || !m || m.userData.bent || m.isShaderMaterial) return m;
		m.userData.bent = 1;
		const before = m.onBeforeCompile,
			k0 = m.customProgramCacheKey();
		m.customProgramCacheKey = () => k0 + "|bend";
		m.onBeforeCompile = (sh, rr) => {
			before.call(m, sh, rr);
			Object.assign(sh.uniforms, BEND);
			sh.vertexShader =
				"uniform float uBend;uniform vec2 uBendC;\n" +
				sh.vertexShader.replace(
					"#include <project_vertex>",
					`vec4 mvPosition=vec4(transformed,1.0);
#ifdef USE_INSTANCING
mvPosition=instanceMatrix*mvPosition;
#endif
vec4 bw=modelMatrix*mvPosition;vec2 bd=bw.xz-uBendC;bw.y-=dot(bd,bd)*uBend;mvPosition=viewMatrix*bw;gl_Position=projectionMatrix*mvPosition;`
				);
		};
		m.needsUpdate = true;
		return m;
	}
	/* the people (js/chibi.js): everybody but me in one crowd, me as a figure of my own */
	const V2 = CG?.v2;
	Map3D.meTick = null;
	let meSeat = null;
	const crowd = V2 && N && !MY ? new CH.Crowd(V2, {hq: HQ, most: N, fit: bend}) : null,
		/* where the hips are, seen from the seat: so that book, hands and table meet in every room (the tables stand at different distances) */
		hips = s => s.bz + 0.02 - (CH?.BOOK[1] ?? -0.565),
		/* the chair stands under whoever sits on it */
		chairZ = s => hips(s) + 0.03,
		/* where somebody sits, for the crowd and for my own figure: o.position, o.matrix */
		spot = (s, z, up) => {
			o.position.set(s.x + z * Math.sin(s.ry), up - SINK, s.z + z * Math.cos(s.ry));
			o.rotation.set(0, s.ry, 0);
			o.scale.set(1, 1, 1);
			o.updateMatrix();
		},
		/* how everybody else looks: one of the looks of js/avatar.js by who they are, with the colour they chose; people of the 見本 kind are paler */
		seatLooks = new Map(),
		lookOfSeat = (p, h) => {
			const me = myLook(CH),
				key = p.id + p.kind + (p.color || "") + me.hairPart + me.hair;
			let L = seatLooks.get(key);
			if (!L) {
				const l = AVM.crowdLook(CH, h, {color: p.color});
				if (p.kind === "sample") CH.paler(l);
				seatLooks.set(key, (L = crowd.look(unshod(l))));
			}
			return L;
		};
	if (crowd) bin.push(() => crowd.dispose());
	/* no made-up look has my hair in my colour: right behind my own head they would look like me */
	if (V2)
		AVM.made.like = a => {
			const me = myLook(CH),
				l = AVM.lookOf(CH, a);
			return AVM.likeHair(l.hair, me.hair) && CH.piecesOf(V2, l).hair === CH.piecesOf(V2, me).hair;
		};
	/* the near shape of something that somebody wears has come (nearWant in js/app/files3d.js) */
	if (V2) {
		V2.came = () => Map3D.update?.();
		bin.push(() => (V2.came = null));
	}
	let pencil = null;
	if (crowd) {
		scene.add(crowd.group);
		pencil = crowd.thing("hold_pencil", {col: "#12827f", acc: "#ff9d8c"});
	}
	/* the soft shade where hands, arms and things touch the table and the page, and where somebody sits on the seat */
	let touch = null;
	const suns = [];
	if (crowd && CH.Touch) {
		const paper = openBook.attributes.color,
			seatAt = chairs.geometry.attributes.position,
			q = stack.geometry.attributes.position,
			b = new THREE.Box3(),
			v = new THREE.Vector3(),
			m = new THREE.Vector3();
		/* the lowest book of the pile */
		stack.geometry.computeBoundingBox();
		const {min, max} = stack.geometry.boundingBox;
		for (let i = 0; i < q.count; i++)
			if (q.getY(i) < min.y + 0.01) b.expandByPoint(v.fromBufferAttribute(q, i));
		b.getSize(v);
		b.getCenter(m);
		touch = new CH.Touch(
			CH.pageOf(
				openBook,
				i =>
					!paper ||
					(paper.itemSize > 3 &&
						paper.getW(i) > 0.9 &&
						Math.min(paper.getX(i), paper.getY(i), paper.getZ(i)) > 0.6)
			),
			{
				most: Math.min(N, 40),
				cushion: SINK
					? null
					: CH.pageOf(
							chairs.geometry,
							i =>
								Math.abs(seatAt.getY(i) - 0.5) < 0.07 &&
								Math.abs(seatAt.getX(i)) < 0.27 &&
								Math.abs(seatAt.getZ(i)) < 0.27,
							0.03
						),
				foot: [v.x / 2, v.z / 2, max.y, m.x, m.z]
			}
		);
		scene.traverse(q => q.isDirectionalLight && suns.push(q));
		scene.add(touch.mesh);
		bin.push(() => touch.dispose());
	}
	await slice();
	/* everything that belongs to a person. Only people who are there are in the buffers: count = how many, userData.seat[k] = whose seat instance k is */
	const PEOPLE = [chairs, blobs, freeRing, books, cards, leaves, cups, cases, lapBase, lapLid, lapScr, stack],
		FAR = 0.045 /* furniture so far away that this many metres are only two pixels is drawn with coarser shapes */,
		TINY = 82; /* people of whom a metre has fewer pixels than this are drawn as one simple shape: from about 115 pixels of height on nobody sees a difference */
	if (N)
		for (const m of [chairs, stack]) {
			const f = inst(coarse(THREE, m.geometry, FAR * 0.4), m.material, m.instanceMatrix.count);
			m.userData.far = f;
			PEOPLE.push(f);
			await slice();
		}
	for (const m of PEOPLE) m.count = 0;
	let eyeOn = false,
		yaw = 0,
		pitch = -0.16,
		cam = store.get("cam", "auto");
	const CAMS = ["auto", "eye", "shoulder", "front", "wide"];
	if (!CAMS.includes(cam)) cam = "auto";
	/* 自動: the good shots of the seat I have (goodShots), the best one first. Before a session it glides on to the next one now and then, while somebody is focusing it stands still */
	let ai = 0,
		glide = null,
		good = {key: "", list: []};
	const autoShot = () => good.list[ai % good.list.length] || null,
		shot = () => (cam === "auto" ? autoShot()?.k || "front" : cam);
	/* only my own figure is drawn, with nobody else and no sign: "pic" for one picture to pass on (Map3D.photo), "film" for さつえいモード (Map3D.film). stand: where the camera is then */
	let lone = "",
		stand = null;
	const place = (m, i, s, lx, ly, lz, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) => {
		const c = Math.cos(s.ry),
			sn = Math.sin(s.ry);
		o.position.set(s.x + lx * c + lz * sn, ly - SINK, s.z - lx * sn + lz * c);
		o.rotation.set(rx, s.ry + ry, rz);
		o.scale.set(sx, sy, sz);
		o.updateMatrix();
		m.setMatrixAt(i, o.matrix);
	};
	/* the next free instance of a part, for the person on seat i */
	let farNow = false;
	/* seats whose people are left out of the picture of now (people()): no sign hangs over an empty chair */
	const gone = new Set();
	const put = (m, i, color, s, ...at) => {
		if (m.userData.off) return;
		const q = (farNow && m.userData.far) || m,
			k = q.count++;
		q.userData.seat[k] = i;
		place(q, k, s, ...at);
		if (color) q.setColorAt(k, col.set(color));
	};
	/* how people study: js/people/desk.js. Without LIFE (かるい, less motion) everybody holds the pencil still over the page */
	const hasCup = p => p.kind !== "me" && hash(p.id) % 5 < 3;
	/* test hook (tools/chairtest.mjs): what person h does at the time T; life: as if motion were allowed */
	if (window.__ffTest) window.__ffDoing = (h, T, brk = false, life = LIFE) => CH.doing(h, T, {brk, life});
	/* ---------- walking around the town as your own character ---------- */
	const W = {x: 0, z: 13, ry: 0, tx: null, tz: null, keys: new Set(), jx: 0, jz: 0, ph: 0, busy: false};
	/* in the town one is as tall as a door and half a street lamp, so that hair and clothes can be seen on the way */
	const TALL = CITY ? 1.5 : 1;
	let me3 = null;
	if (CITY || !OUT) {
		if (!CITY) {
			W.x = 0;
			W.z = lim[1] * 0.85;
			W.ry = 0;
		} else if (P.walk && isFinite(P.walk.x) && isFinite(P.walk.z)) {
			W.x = P.walk.x;
			W.z = P.walk.z;
			W.ry = P.walk.ry || 0;
		}
		const g = new THREE.Group();
		scene.add(g);
		me3 = g;
		let AVT = null;
		g.scale.setScalar(TALL);
		let TMG = null,
			/* until when it floats there (s): it comes out when I arrive, say hello or stand before a door */
			gladTo = 0,
			gladK = 1,
			/* my eyes go to whoever looks at the picture now and then, when I stand still: from when, until when (s) */
			eyesAt = 2.5,
			eyesTo = 0,
			side = 1,
			/* how far my whole figure turns with the look, on top of W.ry: with its back to the lens a head alone cannot look round */
			round = 0;
		const secs = () => performance.now() / 1000,
			glad = s => (gladTo = Math.max(gladTo, secs() + s)),
			/* how far the head turns for it, + = to my left; the shoulders follow (round) */
			toLens = () => {
				const n = secs(),
					go = !CITY || REDUCED || W.mv || W.keys.size || W.jx || W.jz,
					turn = (to, k) => (round += (to - round) * Math.min(1, (W.dt || 0.016) * k));
				if (go) {
					eyesAt = n + 1.6;
					eyesTo = 0;
					turn(0, 12);
					return 0;
				}
				const a = Math.atan2(W.x - camera.position.x, W.z - camera.position.z) - W.ry,
					b = Math.atan2(Math.sin(a), Math.cos(a));
				if (n > eyesAt) {
					eyesTo = n + 3.8;
					eyesAt = n + 8 + Math.random() * 5;
					side = Math.sign(b) || 1;
				}
				if (n > eyesTo) {
					turn(0, 3);
					return 0;
				}
				/* right behind me the side stays the one it began with */
				const all = Math.abs(b) > 2.9 ? side * Math.abs(b) : b;
				turn(Math.sign(all) * Math.max(0, Math.abs(all) - 0.6) * 0.62, 3);
				return all - round;
			};
		if (V2) {
			AVT = CH.makeAvatar(V2, {}, {hq: HQ, look: unshod(myLook(CH)), id: P.id, ghost: CITY});
			g.add(AVT.root);
			bin.push(() => AVT.dispose());
			/* the 灯り精 that grows with the studies floats beside me in the town */
			if (CITY) {
				TMG = new THREE.Group();
				const k = WAY.stepOf(totalMin()) || 1,
					b = new THREE.Mesh(sprShape(k, spriteColor()), sprBody.material.clone());
				/* at night it shines by itself, in its own colours */
				b.material.emissive.set("#ffffff");
				b.material.emissiveMap = null;
				const own = b.material.onBeforeCompile;
				b.material.onBeforeCompile = function (sh, ...more) {
					own.call(this, sh, ...more);
					sh.fragmentShader = sh.fragmentShader.replace(
						"#include <emissivemap_fragment>",
						"totalEmissiveRadiance*=diffuseColor.rgb;"
					);
				};
				b.material.customProgramCacheKey = () => "spirit";
				byHour(q => (b.material.emissiveIntensity = 0.1 + 0.75 * q.lamp));
				b.castShadow = HQ;
				TMG.add(b, new THREE.Mesh(sprEyes.geometry, sprEyes.material));
				/* a little above the head: lower down it would hide the face from the side */
				TMG.position.set(0.46, 1.86, -0.15);
				TMG.scale.setScalar(0.42);
				g.add(TMG);
				AVT.wave(1.8);
				glad(6);
			}
		}
		const blob = new THREE.Mesh(
			CITY ? new THREE.PlaneGeometry(1.7, 1.7) : new THREE.CircleGeometry(0.4, 20),
			CITY
				? new THREE.MeshBasicMaterial({map: shTex, transparent: true, depthWrite: false})
				: new THREE.MeshBasicMaterial({color: "#000", transparent: true, opacity: 0.28, depthWrite: false})
		);
		blob.rotation.x = -Math.PI / 2;
		blob.position.y = CITY ? 0.09 : 0.03;
		scene.add(blob);
		if (HQ)
			g.traverse(m => {
				if (m.isMesh) m.castShadow = true;
			});
		/* metres a second. Nobody races through a room where others study: as fast as in the town, for somebody of that size */
		const pace = CITY ? 5.4 : 3.6;
		const pose = () => {
			if (AVT) {
				/* the legs go exactly as fast as the floor goes by, or the feet would slide. In the town everybody is one and a half times as large */
				AVT.tick(W.dt || 0.016, {
					moving: W.mv ? (pace * (W.slow || 1)) / TALL : 0,
					reduced: REDUCED || !HQ,
					to: toLens()
				});
				g.position.set(W.x, 0, W.z);
				if (TMG) {
					const t2 = secs(),
						on = t2 < gladTo ? 1 : 0;
					gladK = REDUCED ? on : gladK + (on - gladK) * Math.min(1, (W.dt || 0.016) * 5);
					TMG.visible = gladK > 0.03;
					TMG.scale.setScalar(0.42 * gladK);
					if (!REDUCED) {
						TMG.position.y = 1.86 + Math.sin(t2 * 2.1) * 0.05;
						TMG.rotation.y = Math.sin(t2 * 0.9) * 0.35;
					}
				}
			}
			g.rotation.y = W.ry + round;
			blob.position.x = W.x;
			blob.position.z = W.z;
		};
		pose();
		ring.visible = false;
		/* rooms: where nobody can walk, because something stands or somebody sits there (js/floor.js) */
		const at = SEATS.map(s => ({
				x: s.x + chairZ(s) * Math.sin(s.ry),
				z: s.z + chairZ(s) * Math.cos(s.ry),
				ry: s.ry
			})),
			floor =
				CITY || MY
					? null
					: site.floorOf({
							GR: 0.1,
							lim,
							seats: at,
							taken: i => occ[i] && occ[i].kind !== "me",
							chairs: at.map(s => [s.x, s.z]),
							skip: o => o === g || o === spr || o === ring || o.userData.person || PEOPLE.includes(o)
						});
		const R0 = 0.45,
			WALL = {},
			blocked = (x, z) => {
				if (!CITY) {
					if (floor) return floor.at(x, z) ? WALL : null;
					return Math.abs(x) > lim[0] || Math.abs(z) > lim[1] ? WALL : null;
				}
				if (cityOut(x, z)) return WALL;
				for (const c of cityCols) {
					if (c.r != null) {
						if (Math.hypot(x - c.x, z - c.z) < c.r + R0) return c;
					} else if (x > c.x0 - R0 && x < c.x1 + R0 && z > c.z0 - R0 && z < c.z1 + R0) return c;
				}
				return null;
			};
		/* a free standing spot near (x,z): rings outward until nothing is in the way (rooms only) */
		const open = (x, z) =>
				!blocked(x, z) &&
				[
					[0.6, 0],
					[-0.6, 0],
					[0, 0.6],
					[0, -0.6]
				].filter(([a, b]) => !blocked(x + a, z + b)).length >= 3,
			freeSpot = (x, z) => {
				if (CITY || open(x, z)) return [x, z];
				/* no wide place near by: the nearest where I fit */
				const to = floor?.next(x, z) || [x, z];
				for (let r = 0.3; r < Math.hypot(to[0] - x, to[1] - z) + 0.6; r += 0.3)
					for (let a = 0; a < 16; a++) {
						const nx = x + Math.sin((a / 16) * Math.PI * 2) * r,
							nz = z + Math.cos((a / 16) * Math.PI * 2) * r;
						if (open(nx, nz)) return [nx, nz];
					}
				return to;
			};
		if (!CITY && !MY) {
			[W.x, W.z] = freeSpot(W.x, W.z);
		}
		if (CITY && blocked(W.x, W.z)) {
			W.x = 0;
			W.z = cityKind === "plaza" ? 14 : 13;
			W.ry = 0;
		}
		W.blocked = blocked;
		W.furn = () => floor.furn();
		const enter = k => {
			W.busy = true;
			W.keys.clear();
			W.jx = W.jz = 0;
			W.tx = null;
			W.ry += Math.PI;
			setP({walk: {x: W.x, z: W.z, ry: W.ry}});
			act(k);
			setTimeout(() => {
				W.busy = false;
			}, 900);
		};
		/* js/lens.js */
		let over = null;
		const overTop = dt => (over ||= LENS.overTop(THREE, {camera, controls, ray: camRay, solids, W}))(dt);
		const step = dt => {
			W.dt = dt;
			W.mv = false;
			if (W.busy) return false;
			let ix = 0,
				iz = 0;
			const k = W.keys;
			if (k.has("f")) iz -= 1;
			if (k.has("b")) iz += 1;
			if (k.has("l")) ix -= 1;
			if (k.has("r")) ix += 1;
			ix += W.jx;
			iz += W.jz;
			let dx = 0,
				dz = 0,
				max = Infinity;
			let az = controls.getAzimuthalAngle();
			if (ix || iz) {
				if (CITY) az = town.hold(ix, iz);
				W.tx = null;
				W.arrive = null;
				const fx = -Math.sin(az),
					fz2 = -Math.cos(az),
					rx = Math.cos(az),
					rz = -Math.sin(az);
				dx = fx * -iz + rx * ix;
				dz = fz2 * -iz + rz * ix;
			} else if (W.tx != null) {
				/* round tables and people, corner by corner */
				while (W.way?.length > 1 && Math.hypot(W.way[0][0] - W.x, W.way[0][1] - W.z) < 0.02) W.way.shift();
				const [x, z] = W.way?.[0] || [W.tx, W.tz];
				dx = x - W.x;
				dz = z - W.z;
				max = Math.hypot(dx, dz);
				if (max < 0.12 && !(W.way?.length > 1)) {
					W.tx = null;
					dx = dz = 0;
					const a = W.arrive;
					W.arrive = null;
					if (a) setTimeout(a);
				}
			}
			const L = Math.hypot(dx, dz);
			if (!L) {
				W.ph = 0;
				pose();
				ring.visible = false;
				return false;
			}
			W.mv = true;
			W.slow = Math.min(1, Math.hypot(ix, iz) || 1);
			const sp = Math.min(max, W.slow * pace * dt);
			dx = (dx / L) * sp;
			dz = (dz / L) * sp;
			W.ry = Math.atan2(-dx, -dz);
			let nx = W.x + dx,
				nz = W.z + dz;
			const shut = (x, z) =>
				floor ? (floor.pass([W.x, W.z], [x, z], W.tx != null) ? null : WALL) : blocked(x, z);
			let c = shut(nx, nz);
			if (c && c.act) {
				W.tx = null;
				W.keys.clear();
				W.jx = W.jz = 0;
				ring.visible = false;
				W.ph = 0;
				pose();
				const bc = $("bcard");
				if (bc.hidden || bc.dataset.k !== c.act) openCard(c.act);
				glad(5);
				return false;
			}
			if (c) {
				/* along the wall, as long as that still leads somewhere */
				const far = d => W.tx == null || Math.abs(d) > 0.002;
				if (far(nx - W.x) && !shut(nx, W.z)) nz = W.z;
				else if (far(nz - W.z) && !shut(W.x, nz)) nx = W.x;
				else {
					W.tx = null;
					ring.visible = false;
					pose();
					const a = W.arrive;
					W.arrive = null;
					if (a && !CITY) setTimeout(a);
					return false;
				}
			}
			untouched = false;
			/* in the town the camera follows by itself (townCam) */
			if (!CITY) {
				camera.position.x += nx - W.x;
				camera.position.z += nz - W.z;
				controls.target.x += nx - W.x;
				controls.target.z += nz - W.z;
			}
			W.x = nx;
			W.z = nz;
			if (!CITY) {
				if (!MY) overTop(dt);
				controls.update();
			}
			W.ph += dt * 11;
			pose();
			return true;
		};
		let raf = 0,
			lt = 0;
		const tick = t => {
			raf = 0;
			const dt = lt ? Math.min(0.1, (t - lt) / 1000) : 0.016;
			lt = t;
			const mv = step(dt);
			request("walk");
			if (mv || W.keys.size || W.jx || W.jz) raf = requestAnimationFrame(tick);
			else {
				lt = 0;
				if (CITY) {
					setP({walk: {x: W.x, z: W.z, ry: W.ry}});
				}
			}
		};
		const go = () => {
			if (!raf && !W.busy) raf = requestAnimationFrame(tick);
		};
		W.go = go;
		W.hello = () => {
			AVT?.wave(1.6);
			glad(5);
		};
		W.glad = glad;
		/* the leaves between the lens and my figure melt away (js/world.js) */
		if (CITY) site.me = () => (g.visible && !W.away ? W : null);
		Map3D.W = W;
		if (AVT) {
			let lt0 = performance.now();
			Map3D.meTick = () => {
				const n = performance.now(),
					dt = Math.min(0.1, (n - lt0) / 1000);
				lt0 = n;
				if (raf || !g.visible) return;
				W.dt = dt;
				if (W.mv) shade = true; /* the shadow of the place where the walk ended */
				W.mv = false;
				pose();
			};
		}
		W.walkTo = (x, z) => {
			W.way = floor?.way([W.x, W.z], [x, z]);
			if (W.way) [x, z] = W.way.at(-1);
			W.tx = x;
			W.tz = z;
			ring.position.set(x, 0.05, z);
			ring.scale.setScalar(TALL);
			ring.visible = true;
			go();
		};
		const KEYS = {
			ArrowUp: "f",
			KeyW: "f",
			ArrowDown: "b",
			KeyS: "b",
			ArrowLeft: "l",
			KeyA: "l",
			ArrowRight: "r",
			KeyD: "r"
		};
		const kd = e => {
			if (
				curView !== "room" ||
				e.target.closest?.("input,textarea,select") ||
				document.querySelector("dialog[open]")
			)
				return;
			const k = KEYS[e.code];
			if (!k) return;
			e.preventDefault();
			W.keys.add(k);
			if (CITY && !closeUp()) zoomMe();
			go();
		};
		const ku = e => {
				const k = KEYS[e.code];
				if (k) W.keys.delete(k);
			},
			bl = () => W.keys.clear();
		addEventListener("keydown", kd);
		addEventListener("keyup", ku);
		addEventListener("blur", bl);
		const joy = $("joy"),
			knob = joy.firstElementChild;
		joy.hidden = true;
		let jid = null;
		const jm = e => {
			if (e.pointerId !== jid) return;
			const r = joy.getBoundingClientRect();
			let x = e.clientX - r.left - r.width / 2,
				y = e.clientY - r.top - r.height / 2;
			const d = Math.hypot(x, y),
				m = 40;
			if (d > m) {
				x = (x / d) * m;
				y = (y / d) * m;
			}
			knob.style.transform = `translate(${x}px,${y}px)`;
			W.jx = x / m;
			W.jz = y / m;
			go();
		};
		const jd = e => {
				jid = e.pointerId;
				joy.setPointerCapture(jid);
				jm(e);
			},
			ju = e => {
				if (e.pointerId !== jid) return;
				jid = null;
				W.jx = W.jz = 0;
				knob.style.transform = "";
			};
		joy.addEventListener("pointerdown", jd);
		joy.addEventListener("pointermove", jm);
		joy.addEventListener("pointerup", ju);
		joy.addEventListener("pointercancel", ju);
		Map3D.offWalk = () => {
			/* nobody sits down in the next room because of a chair tapped in this one */
			clearTimeout(W.sitT);
			W.arrive = null;
			removeEventListener("keydown", kd);
			removeEventListener("keyup", ku);
			removeEventListener("blur", bl);
			joy.removeEventListener("pointerdown", jd);
			joy.removeEventListener("pointermove", jm);
			joy.removeEventListener("pointerup", ju);
			joy.removeEventListener("pointercancel", ju);
			joy.hidden = true;
			if (raf) cancelAnimationFrame(raf);
		};
		/* my outline shows through a house or a train that stands before me */
		W.through = k => AVT?.through(k);
		W.show = v => {
			g.visible = blob.visible = v;
		};
		if (CITY) {
			home = () => town.home();
			Map3D.enter = enter;
			controls.minAzimuthAngle = -Infinity;
			controls.maxAzimuthAngle = Infinity;
		}
		/* rooms: walk up to a free chair and sit when you arrive; while seated your walker is hidden */
		else {
			const cl = (v, m) => Math.max(-m, Math.min(m, v));
			W.sitAt = i => {
				const s = SEATS[i],
					to = freeSpot(cl(s.x + 0.9 * Math.sin(s.ry), lim[0]), cl(s.z + 0.9 * Math.cos(s.ry), lim[1]));
				W.walkTo(...to);
				const fn = () => {
					clearTimeout(W.sitT);
					/* taken by somebody else on my way: sit() says so */
					if (P.seat < 0) sit(i);
				};
				W.arrive = fn;
				/* if something keeps you from reaching the chair, hop next to it after a few seconds and sit anyway */
				clearTimeout(W.sitT);
				W.sitT = setTimeout(
					() => {
						if (W.arrive !== fn || P.seat >= 0) return;
						W.arrive = null;
						W.tx = null;
						ring.visible = false;
						[W.x, W.z] = to;
						pose();
						request();
						fn();
					},
					Math.max(4000, 1000 + (floor.long([W.x, W.z], W.way) / pace) * 1000)
				);
			};
			Map3D.seatInfo = () => ({seats: SEATS, occ});
			W.syncSeat = () => {
				const sat = P.seat >= 0;
				if (sat) {
					W.seat = P.seat;
					W.tx = null;
					W.arrive = null;
				} else if (W.seat != null && SEATS[W.seat]) {
					const s = SEATS[W.seat];
					W.x = cl(s.x + 0.9 * Math.sin(s.ry), lim[0]);
					W.z = cl(s.z + 0.9 * Math.cos(s.ry), lim[1]);
					[W.x, W.z] = freeSpot(W.x, W.z);
					W.ry = s.ry;
					W.seat = null;
					pose();
				} else if (W.tx == null && !W.keys.size && !W.jx && !W.jz && blocked(W.x, W.z)) {
					/* somebody has sat down where I stand: a step aside */
					W.walkTo(W.x, W.z);
					ring.visible = false;
				}
				g.visible = blob.visible = !sat;
			};
		}
	}
	/* My Home: your character sits at the outdoor desk while you study there */
	if (MY && my && Visit.of) {
		if (V2) home = buildPair(site, my);
		home();
	} else if (MY && my && V2) {
		const g = new THREE.Group(),
			look = myLook(CH);
		scene.add(g);
		look.extras = [...look.extras, {part: "hold_pencil", col: "#12827f", acc: "#ff9d8c", hand: 1, pen: 1}];
		const A = CH.makeAvatar(V2, {}, {hq: HQ, look});
		g.add(A.root);
		bin.push(() => A.dispose());
		/* writes in the book on the desk. A still picture: My Home draws nothing by itself */
		A.pose(CH.doing(0, 0, {life: false}).p).mood("focus");
		g.position.set(my.desk.x, 0, my.desk.z - 0.015);
		g.visible = !!P.homeSit;
		Map3D.homeSit = v => {
			if (v) my.rest();
			g.visible = v;
			home();
			request();
		};
	}
	/* minimap of the town: tap it to walk there */
	const mini = $("mini"),
		mg = mini.getContext("2d"),
		/* points of the disc (300 wide) for one step in the town: the ring of houses fills it */
		MS = cityLay ? 112 / Math.max(...cityLay.slots.map(s => Math.hypot(s.x, s.z))) : 2.5,
		MX = x => 150 + x * MS,
		MZ = z => (cityLay ? 150 : 180) + z * MS;
	let miniBase = null;
	/* a round disc in the colours of the land (--sc-…), so that the evening comes by itself: meadow, paths, a dot for every house (green: open), your arrow */
	const miniDraw = () => {
		const c = document.createElement("canvas"),
			css = getComputedStyle(document.documentElement),
			col = n => css.getPropertyValue("--" + n).trim();
		c.width = c.height = 300;
		const g = c.getContext("2d"),
			dot = (x, z, r, fill) => {
				g.fillStyle = fill;
				g.beginPath();
				g.arc(MX(x), MZ(z), r, 0, 7);
				g.fill();
			},
			line = (w, ...at) => {
				g.strokeStyle = col("sc-wall2");
				g.lineWidth = w;
				g.lineCap = "round";
				g.beginPath();
				g.moveTo(MX(at[0]), MZ(at[1]));
				g.lineTo(MX(at[2]), MZ(at[3]));
				g.stroke();
			};
		g.fillStyle = cityLay?.snow ? "#eef4fc" : col("sc-grass");
		g.fillRect(0, 0, 300, 300);
		if (cityLay) {
			const L = cityLay;
			g.strokeStyle = col("sc-wall2");
			g.lineWidth = 13;
			g.beginPath();
			g.arc(MX(0), MZ(0), ((L.road[0] + L.road[1]) / 2) * MS, 0, 7);
			g.stroke();
			for (const s of L.slots) {
				const a = s.ry - Math.PI;
				line(9, Math.sin(a) * L.road[1], Math.cos(a) * L.road[1], s.x, s.z);
			}
			line(9, 0, L.road[1], 0, L.gate[1]);
			dot(0, 0, L.plaza * MS, col("sc-wall2"));
			dot(0, 0, 13, col("sc-water"));
		} else {
			line(11, 0, -40, 0, 28);
			dot(0, 4, 16, col("sc-wall2"));
		}
		for (const sp of spots) {
			dot(sp.x, sp.z, 22, col("knob"));
			dot(sp.x, sp.z, 15, !sp.map ? col("sun") : isOpen(sp.map) ? col("st-on") : col("off"));
		}
		c.night = document.documentElement.hasAttribute("data-night");
		return c;
	};
	if (CITY) {
		miniBase = miniDraw();
		mini.onclick = e => {
			const r = mini.getBoundingClientRect();
			W.walkTo?.(
				(((e.clientX - r.left) / r.width) * 300 - MX(0)) / MS,
				(((e.clientY - r.top) / r.height) * 300 - MZ(0)) / MS
			);
		};
	}
	const drawMini = () => {
		if (!miniBase) return;
		if (miniBase.night !== document.documentElement.hasAttribute("data-night")) miniBase = miniDraw();
		/* on a phone the opening view shows the whole town itself: the map would only cover a house */
		mini.classList.toggle("far", !closeUp());
		mg.drawImage(miniBase, 0, 0);
		/* in the evening and at night the map is in the same light as the town, so that it does not shine in the corner (the evening set of the colours is dark already) */
		if (cityLay && G4.lamp && !miniBase.night) {
			mg.globalCompositeOperation = "multiply";
			mg.fillStyle = G4.stars > 0.9 ? "#8b98dc" : "#d2dade";
			mg.fillRect(0, 0, 300, 300);
			mg.globalCompositeOperation = "source-over";
		}
		mg.save();
		/* outside the ring the arrow stays at the rim */
		const far = Math.min(1, 122 / Math.max(1, Math.hypot(MX(W.x) - 150, MZ(W.z) - 150)));
		mg.translate(150 + (MX(W.x) - 150) * far, 150 + (MZ(W.z) - 150) * far);
		mg.rotate(-W.ry);
		mg.scale(2.2, 2.2);
		mg.fillStyle = "#ff7f5f";
		mg.strokeStyle = "#fff";
		mg.lineWidth = 3.5;
		mg.lineJoin = "round";
		mg.beginPath();
		mg.moveTo(0, -13);
		mg.lineTo(9, 9);
		mg.lineTo(0, 4);
		mg.lineTo(-9, 9);
		mg.closePath();
		mg.stroke();
		mg.fill();
		mg.restore();
	};

	/* who sits where and what they are doing right now. Runs for every ambient frame, so only the people who are there cost anything */
	let drawnAll = false,
		seatKey = "",
		chairKey = "",
		focusN = 0;
	const seenFrom = new THREE.Matrix4(),
		inView = new THREE.Frustum(),
		person = new THREE.Sphere(new THREE.Vector3(), 1.1);
	/* all: also the people outside the picture, because their shadows may fall into it */
	const people = all => {
		if (OUT) return;
		camera.updateMatrixWorld();
		seenFrom.copy(camera.matrixWorld);
		inView.setFromProjectionMatrix(
			new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
		);
		const eyeClear = s =>
				myS && Math.cos(s.ry - myS.ry) > 0.5
					? 2.6
					: 1.5 /* someone facing the same way right in front of me (class rows) shows only the back of the head: hide from further away */,
			cpos = camera.position,
			myS = SEATS[P.seat],
			/* without a seat (somebody else has it) nobody is looked at from outside */
			thirdP = eyeOn && !!myS && shot() !== "eye",
			dMe = myS ? Math.hypot(myS.x - cpos.x, myS.z - cpos.z) : 0,
			perM = renderer.domElement.height / (2 * Math.tan((camera.fov * Math.PI) / 360)),
			/* the sharper picture of a session does not make more people large: what counts is their size on the glass */
			tiny = TINY * Math.max(1, renderer.getPixelRatio() / 1.5),
			farD = (FAR * renderer.domElement.height) / (2 * Math.tan((camera.fov * Math.PI) / 360) * 2.2) || 1e9,
			taken = SEATS.map(
				(s, i) => (i === sel ? 4 : 0) + (occ[i] ? (occ[i].phase !== "focus" ? 2 : 1) : blocked.has(i) ? 3 : 0)
			).join("");
		let key = me3?.visible ? "w" : "";
		const choosing = !eyeOn && (P.seat < 0 || (sel >= 0 && sel !== P.seat));
		focusN = 0;
		if (meSeat) meSeat.root.visible = false;
		crowd?.begin();
		touch?.begin();
		gone.clear();
		for (const m of PEOPLE) m.count = 0;
		if (taken !== chairKey) {
			chairKey = taken;
			shade = true;
		}
		SEATS.forEach((s, i) => {
			const p = lone && i !== P.seat ? null : occ[i],
				d = Math.hypot(s.x - cpos.x, s.z - cpos.z);
			person.center.set(s.x, 1, s.z);
			const near = inView.intersectsSphere(person),
				seen = all || near;
			/* coarser shapes far away, and for people of whom only the shadow can be seen */
			farNow = !near || Math.hypot(d, cpos.y - 1) > farD;
			/* steps out of a picture that shows me from outside */
			const asideNow = thirdP && i !== P.seat && (aside.has(i) || d < Math.max(1.6, dMe - 0.15)),
				/* an empty chair between the lens and me would only fill the foreground with its back */
				bare =
					thirdP &&
					i !== P.seat &&
					(!p || asideNow) &&
					((s.x - cpos.x) * (myS.x - cpos.x) + (s.z - cpos.z) * (myS.z - cpos.z)) / dMe < dMe - 0.5;
			if (seen && !bare) {
				/* the late study hall: a chair nobody sits on is drawn back, otherwise only its edge looks out from behind the desk */
				const cz = chairZ(s) + (P.map === "night" && !p ? 0.17 : 0);
				put(chairs, i, null, s, 0, 0, cz);
				if (choosing && !p && i !== sel && !blocked.has(i))
					closed
						? put(freeRing, i, null, s, 0, 0.98, cz + hoopZ - 0.12, 0.86, 1, hoopD)
						: put(freeRing, i, null, s, 0, SINK + 0.016, cz - 0.02);
				put(blobs, i, null, s, 0, SINK + 0.012, cz - 0.07, p ? 1 : 0.8, 1, p ? 1 : 0.8);
			}
			if (!p) return;
			const brk = p.phase !== "focus",
				lit = !brk,
				h = hash(p.id),
				T = performance.now(),
				ph = (h % 628) / 100,
				hop =
					LIFE && p.kind === "me" && Map3D.hopUntil > T
						? Math.sin((1 - (Map3D.hopUntil - T) / 900) * Math.PI) * 0.22
						: 0,
				lap = h % 3 === 0,
				blink = LIFE && (T / 1000 + (h % 97) / 9) % 4.3 < 0.14,
				cup = hasCup(p),
				tint = p.kind === "sample" ? pale : x => x,
				A = V2 ? CH.doing(h, T, {brk, lap, cup, life: LIFE, floor: !!SINK}) : null,
				pz = hips(s),
				face = hop ? "happy" : blink ? "blink" : A?.face,
				eyeMe = eyeOn && shot() === "eye" && i === P.seat,
				/* my own character is a figure of its own with its own face */
				meDressed = !!(V2 && p.kind === "me" && !eyeMe),
				/* nobody blocks the shot: people right next to a third-person camera step out of frame, with what is on their desk */
				away = i !== P.seat && (asideNow || (eyeOn && shot() === "eye" && d < eyeClear(s)));
			if (away) gone.add(i);
			if (lit) focusN++;
			key += i + p.id + p.phase + +away + +eyeMe + +meDressed + +!!p.solo + +!!hop + ";";
			if (!seen && !meDressed) return;
			if (A) A.p.puff = LIFE ? Math.sin(T / 573 + ph) * 0.006 : 0;
			/* joints and pencil of whoever sits there, for the shade on the table */
			let J = null,
				pen = null;
			const table = tableOf(s),
				ty = table[0],
				pile = pileOf(s),
				/* my own cup, never over the end of the table */
				myCup = Math.min(0.27, table[4] - 0.045);
			if (crowd && p.kind !== "me" && !away) {
				const big = near && perM / Math.hypot(d, cpos.y - 1) > tiny;
				spot(s, pz, hop);
				J = crowd.add(lookOfSeat(p, h), o.matrix, A.p, {
					mood: face,
					near: big,
					seen: near,
					hold: A.p.pen ? pencil : null
				});
				if (J && big && A.p.pen) pen = crowd.hands[crowd.used - 1];
			}
			if (!away) {
				if (lit && lap) {
					put(lapBase, i, null, s, 0, ty + 0.0105, s.bz + 0.04);
					put(lapLid, i, null, s, 0, ty + 0.1205, s.bz - 0.09, 1, 1, 1, -0.28);
					put(lapScr, i, null, s, 0, ty + 0.1205, s.bz - 0.0825, 1, 1, 1, -0.28);
				} else if (lit || p.kind === "me")
					put(books, i, tint(BOOK[(h >>> 14) % 5], 0.3), s, CH?.BOOK[0] || 0, ty, s.bz + 0.02);
				if (p.solo) put(cards, i, null, s, -0.3, 0.95, s.bz - 0.12);
			}
			/* its fold lies as deep as the edges of the paper: it lifts at the edge first and lies down there last, without a jump */
			if (!away && !eyeMe && A?.leaf != null)
				put(leaves, i, null, s, CH.BOOK[0], ty + 0.0086, s.bz + 0.02, 1, 1, 1, 0, 0, A.leaf);
			if (!away && A?.cup) {
				const [x, y, z] = A.cup;
				put(cups, i, CUPS[(h >>> 9) % CUPS.length], s, x, y, z + pz, 1, 1, 1, A.tip, A.turn);
			}
			/* the pile stands beside the left page, not between the hands and whoever looks from the front */
			if (!away && pile[2])
				put(stack, i, BOOK[(h >>> 11) % 5], s, pile[0], ty, s.bz + pile[1], pile[2], pile[2], pile[2], 0);
			/* a laptop stands where the pencil case would lie */
			if (!away && !(lit && lap))
				put(cases, i, tint(CASES[(h >>> 7) % 6], 0.3), s, 0.09, ty, s.bz - 0.17, 1, 1, 1, 0, 0.22);
			/* my own cup has its place at the right */
			if (p.kind === "me") put(cups, i, CUPS[4], s, myCup, ty, s.bz - 0.13, 1.1, 1.1, 1.1, 0, -0.5);
			if (meDressed) {
				if (!meSeat) {
					const look = unshod({...myLook(CH)});
					look.extras = [
						...look.extras,
						{part: "hold_pencil", col: "#12827f", acc: "#ff9d8c", hand: 1, pen: 1}
					];
					meSeat = CH.makeAvatar(V2, {}, {hq: HQ, look});
					scene.add(meSeat.root);
					bin.push(() => meSeat.dispose());
					meSeat.waveUntil = T + 1800;
				}
				spot(s, pz, hop);
				meSeat.root.position.copy(o.position);
				meSeat.root.rotation.y = s.ry;
				const left = lone === "pic" ? 1 : LIFE ? (meSeat.waveUntil - T) / 1000 : 0,
					/* in a picture the hand on the side of the lens: the other one would be behind the hair */
					hi = lone === "pic" && stand.left ? "L" : "R",
					w = CH.wave(lone === "pic" ? 0 : T / 1000, hi);
				meSeat
					.pose(
						left > 0
							? CH.blend(
									A.p,
									{
										...A.p,
										["arm" + hi]: w["arm" + hi],
										["to" + hi]: null,
										["hand" + hi]: "hand_open",
										["wrist" + hi]: w["wrist" + hi],
										["curl" + hi]: w["curl" + hi],
										["palm" + hi]: 0,
										pen: hi === "L" && A.p.pen,
										head: [0, 0, hi === "L" ? 0.06 : -0.06]
									},
									Math.min(1, left * 4)
								)
							: A.p
					)
					.mood(left > 0.2 ? "happy" : face)
					.mark(hop ? "sparkle" : null);
				meSeat.root.visible = true;
				J = meSeat.joints;
				if (J.pen) pen = meSeat.crowd.hands[0];
			}
			/* what stands or lies on the desk touches it: near enough to be seen */
			if (touch && !away && near && d < 6) {
				const me = p.kind === "me",
					c = A?.cup;
				spot(s, pz, 0);
				touch.add(o.matrix, J, {
					what: lit && lap ? 1 : lit || me ? 0 : 2,
					pen,
					cup: me ? [myCup, ty, s.bz - 0.13 - pz, 1.1] : c && [c[0], Math.max(ty, c[1]), c[2], 1],
					pal: me && spr.visible ? SPR.at : null,
					pile: [pile[0], s.bz + pile[1] - pz, pile[2]],
					table,
					seat: !J || SINK ? 0 : J.skirt ? 2 : 1
				});
			}
		});
		crowd?.end();
		if (touch) {
			/* the shade falls away from the window or the lamps */
			const q = suns[0]?.position;
			if (q) touch.away.set(-q.x, -q.z).divideScalar(Math.max(1, q.y)).clampLength(0, 0.9);
			touch.end();
		}
		const moved = key !== seatKey;
		if (moved) {
			seatKey = key;
			shade = true;
		}
		drawnAll = !!all;
		sprLive(performance.now());
		for (const m of PEOPLE) {
			m.visible = m.count > 0;
			m.boundingSphere = null;
			for (const [a, n] of [
				[m.instanceMatrix, 16],
				[m.instanceColor, 3]
			])
				if (a && m.count) {
					a.clearUpdateRanges();
					a.addUpdateRange(0, m.count * n);
					a.needsUpdate = true;
				}
		}
	};
	Map3D.update = () => {
		if (!buildReady) return;
		if (ratio && pixels() !== ratio) fit(); /* a session began or ended */
		if (eyeOn && P.seat >= 0 && !glide) eyeCam();
		if (me3 && !CITY) W.syncSeat();
		people();
		street?.news();
		for (const l of pts) l.intensity = l.userData.b + focusN * l.userData.k;
		if (!OUT) {
			ring.visible = sel >= 0 && !eyeOn;
			if (ring.visible) {
				const s = SEATS[sel],
					back = closed ? hoopZ : 0;
				ring.position.set(s.x + Math.sin(s.ry) * back, closed ? 0.98 : 0.02, s.z + Math.cos(s.ry) * back);
				ring.rotation.z = s.ry;
				ring.scale.set(closed ? 0.84 : 1, closed ? hoopD : 1, 1);
			}
		}
		{
			const m = totalMin(),
				on = !OUT && P.seat >= 0 && m > 0;
			spr.visible = sprGlow.visible = sprPool.visible = on;
			if (on) {
				const s = SEATS[P.seat],
					st = WAY.stepOf(m),
					col = spriteColor(),
					c = Math.cos(s.ry),
					sn = Math.sin(s.ry),
					/* its own place: beside the book, on the side the camera sees past my head. cp is the place of the camera in seat space (z above 0: behind me) */
					cp = eyeOn ? shotAt() : [0, 0, 1],
					/* the narrow picture of an upright phone through my own eyes ends beside the book: there it stands at the back behind the book, clear of the cup; left of a laptop */
					own = eyeOn && shot() === "eye" && stage.clientWidth < 560,
					face = cp[2] <= 0,
					wide = !face && cp[0] < 0,
					/* the desks of the classroom are narrow: the whole foot stays on the top */
					out = P.map === "class" ? 0.24 : 0.3,
					/* between the partitions of the late-night hall the sides are hidden from behind: there it stands at the back, near the middle. From the front it has its place beside the cup: the
					   partition between the lens and me is not drawn */
					stall = P.map === "night",
					/* the same places on the round sill of the lighthouse, whose edge curves away under the sides */
					sill = P.map === "light",
					/* where the lid of a laptop stands nobody else can */
					lid = occ[P.seat]?.phase === "focus" && hash(occ[P.seat].id) % 3 === 0,
					mid = (stall || sill) && !face && !lid,
					/* on the sill the pile of books would hide it from behind: it stands on the other side of them */
					lx0 = own ? (lid ? -0.25 : -0.06) : mid ? (wide ? 0.17 : 0.04) : wide ? (sill ? -0.56 : -out) : out,
					/* on my half of the table: the other half has the books of whoever sits opposite */
					lz =
						s.bz +
						(own
							? !lid
								? -0.24
								: pileOf(s)[1] < 0
									? 0
									: -0.2
							: mid
								? -0.14
								: wide
									? 0.1
									: sill
										? 0.02
										: 0.08),
					/* its foot stands on the table, also where that ends beside me */
					lx = Math.max(tableOf(s)[3] + 0.052, Math.min(tableOf(s)[4] - 0.052, lx0));
				if (SPR.key !== st + col) {
					SPR.key = st + col;
					SPR.k = SPR.scale[st];
					sprBody.geometry.dispose();
					sprBody.geometry = sprShape(st, col);
					shade = true;
				}
				spr.position.set(
					s.x + lx * c + lz * sn,
					tableOf(s)[0] - SINK + (st < 3 ? 0.2 : 0.215) * SPR.k,
					s.z - lx * sn + lz * c
				);
				/* its shade on the table belongs to the people: they are drawn once more when it has found another place */
				const at = [lx, lz - hips(s), SPR.k];
				if (String(at) !== String(SPR.at)) {
					SPR.at = at;
					people();
				}
				/* it looks at me; when the camera stands in front of the desk, it looks there too */
				spr.rotation.y = s.ry + (face ? -0.15 : Math.PI + (wide ? -0.3 : 0.3));
				sprPool.position.set(spr.position.x, 0.79 - SINK, spr.position.z);
				sprPool.scale.setScalar(SPR.k * (stall ? 1.5 : 2.3));
				/* the shine stands a little nearer to the camera, so that neither the desk nor the books cut it */
				sprGlow.position.copy(camera.position).sub(spr.position).setLength(0.24).add(spr.position);
				sprGlow.scale.setScalar(SPR.k * 2.6);
				sprGlow.quaternion.copy(camera.quaternion);
				sprTop.value = tableOf(s)[0] - SINK;
				sprLive(performance.now());
			}
		}
		marker.visible = !OUT && !eyeOn && P.seat >= 0;
		if (marker.visible) marker.position.set(SEATS[P.seat].x, 2.1 - SINK, SEATS[P.seat].z);
		if (eyeOn && P.seat < 0) Map3D.setEye(false);
		else if (eyeOn) eyeCam();
		$("b-chat").hidden = OUT;
		if (OUT) Chat.close();
		viewBtn();
		request();
	};
	/* finishing touches: soft shadows from the sun only for furniture and people, bloom around the lights */
	if (HQ) {
		scene.traverse(m => {
			if (!m.isMesh || m.material.isMeshBasicMaterial) return;
			m.receiveShadow = true;
			let p = m,
				wall = false;
			while (p) {
				if (p.userData.wall) wall = true;
				p = p.parent;
			}
			if (!wall && !m.userData.noCast) m.castShadow = true;
		});
	}
	let composer = null;
	if (HQ) {
		if (!host.post) {
			const c = new FX.EffectComposer(renderer),
				scenePass = new FX.RenderPass(scene, camera),
				glow = new FX.UnrealBloomPass(new THREE.Vector2(256, 256), 0.3, 0.4, 0.95);
			c.addPass(scenePass);
			c.addPass(glow);
			c.addPass(new FX.OutputPass());
			const gp = new FX.ShaderPass({
				uniforms: {tDiffuse: {value: null}, uT: {value: 0}},
				vertexShader:
					"varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
				fragmentShader: `uniform sampler2D tDiffuse;uniform float uT;varying vec2 vUv;
float bayer(vec2 p){ivec2 q=ivec2(mod(p,4.));int i=q.x+q.y*4;float m[16]=float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);return m[i]/16.-.47;}
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+uT)*43758.5453);}
void main(){vec4 c=texture2D(tDiffuse,vUv);vec2 px=gl_FragCoord.xy;
 c.rgb+=(h(px)-.5)*.018;                               // fine grain
 float L=64.;c.rgb=floor(c.rgb*L+.5+bayer(px)*.6)/L;   // slight colour steps with ordered dither (handheld-screen feel)
 gl_FragColor=vec4(clamp(c.rgb,0.,1.),1.);}`
			});
			gp.material.toneMapped = false;
			c.addPass(gp);
			/* the scene is always drawn into the second buffer, which smooths the edges; the first one only carries finished pictures */
			c.renderTarget1.depthBuffer = false;
			c.setPixelRatio(1);
			const gl = renderer.getContext(),
				most = gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES)?.[0] || 0;
			host.post = {
				composer: c,
				scenePass,
				glow,
				gp,
				render: () => {
					c.writeBuffer = c.renderTarget1;
					c.readBuffer = c.renderTarget2;
					c.render();
				},
				smooth: n => {
					const b = c.renderTarget2;
					n = Math.min(n, most);
					if (b.samples === n) return;
					b.samples = n;
					b.dispose();
				}
			};
		}
		const p = host.post;
		composer = p.composer;
		p.scenePass.scene = scene;
		p.scenePass.camera = camera;
		p.glow.enabled = Quality.down < 2;
		/* only what really shines glows: white walls, tables and paving stay clean */
		p.glow.threshold = OUT ? 1.12 : 1.3;
		p.gp.enabled = retro;
		bin.push(() => {
			p.scenePass.scene = p.scenePass.camera = null;
		});
	}
	const draw = () => {
		if (renderer.shadowMap.enabled) {
			const n = performance.now();
			if (
				(shade && !MY) ||
				(MY && [...whys].some(w => !["camera", "air", "life", "step"].includes(w))) ||
				(whys.has("step") && n - shT > 60) ||
				/* the shadow of a walker: in the town 4 times a second, because every tree and house is drawn again with it */
				(W.mv && n - shT > (CITY ? 250 : 60))
			) {
				renderer.shadowMap.needsUpdate = true;
				shT = n;
				shade = false;
			}
		}
		try {
			composer ? host.post.render() : renderer.render(scene, camera);
		} catch (e) {
			/* the context went away in the middle of the picture: drawn again when it comes back */
			if (!renderer.getContext().isContextLost()) throw e;
		}
	};
	/* floating labels: building tags in the city, status tags over people in a room */
	const tagBox = $("tags"),
		pv = new THREE.Vector3(),
		tagEls = [];
	tagBox.innerHTML = "";
	const tagItems = () => {
		if (visiting())
			return (my?.tags?.() || []).map(n => ({
				key: n.key,
				x: n.x,
				y: n.y,
				z: n.z,
				cls: n.cls,
				html: `<b>${esc(n.name)}</b>`
			}));
		if (MY)
			return [
				{
					key: "h:sit",
					x: -8,
					/* over the empty chair; over my head as soon as I sit there */
					y: P.homeSit ? 1.62 : 1.3,
					z: -5.2,
					cls: "big",
					html: `<b>${ic("sit", "cur")}${esc(t(P.homeSit ? "hmStand" : "hmSit"))}</b>`
				},
				{
					key: "h:closet",
					x: -10.15,
					y: 2.5,
					z: -6.9,
					cls: "big",
					html: `<b>${ic("person", "cur")}${esc(t("hmCloset"))}</b>`
				},
				{
					key: "h:out",
					x: -8.4,
					y: 2.15,
					z: -7.1,
					cls: "big",
					html: `<b>${ic("door", "cur")}${esc(t("hmOut"))}</b>`
				}
			];
		const myTag = cls => ({
			key: "me",
			x: W.x,
			/* the top of the head, or of a hat */
			y: (AV().ht ? 1.64 : 1.52) * TALL,
			z: W.z,
			cls,
			html: `<b>${esc(P.nick || t("you"))}</b>`
		});
		const back = camera.position.clone().sub(controls.target).setY(0).normalize();
		if (CITY)
			return [
				...(me3 && closeUp() ? [myTag("me")] : []),
				...spots.flatMap(sp => {
					const lk = sp.lock || (sp.map && !isOpen(sp.map)),
						far = camera.position.distanceTo(controls.target) > 64,
						people = sp.map ? whoShort(who(sp.map)) : "";
					/* close to my character: what stands between it and the camera (the gate, at the start) has no name, or a tap on the ground in front of my feet would open its card */
					if (closeUp() && (sp.x - W.x) * back.x + (sp.z - W.z) * back.z > 2.5) return [];
					return {
						key: sp.key,
						lock: lk,
						say: [t(sp.name), lk ? t("leftShort", {left: leftFor(sp.map)}) : people]
							.filter(Boolean)
							.join("、"),
						x: sp.x,
						y: sp.y,
						z: sp.z,
						aim: Coach.k === "coachTown" && sp.key === Coach.GOAL,
						cls:
							"big" +
							(lk ? " lock" : "") +
							(far ? " far" : "") +
							(Coach.k === "coachTown" && sp.key === Coach.GOAL ? " aim" : ""),
						html:
							`<b>${lk ? ic("lock", "lk") : sp.map ? "" : ic("home", "lk")}${sp.map ? signOf(sp.map) : ""}<span class="nm">${esc(t(sp.name))}</span>${far && !lk && sp.map && who(sp.map).r ? `<em>${esc(t("peopleN", {n: who(sp.map).r}))}</em>` : ""}</b>` +
							(x => (far || !x ? "" : `<small>${esc(x)}</small>`))(
								sp.map ? (lk ? t("leftShort", {left: leftFor(sp.map)}) : people) : t(sp.sub, sp.v)
							)
					};
				})
			];
		if (lone) return [];
		const cp = camera.position,
			list = [],
			/* on my feet in a room I am small among the chairs: my name says which one is me. Only a sign, nothing to press */
			afoot = me3?.visible && !eyeOn && !planOn ? [myTag("me sign")] : [];
		occ.forEach((p, i) => {
			if (!p || p.hidden) return;
			const s = SEATS[i];
			const d = Math.hypot(s.x - cp.x, s.z - cp.z);
			/* the views from the seat show no names, but a sample person carries the sign in every view */
			if (eyeOn && p.kind === "sample") {
				if (d < 11 && !gone.has(i)) list.push({d, i, p});
				return;
			}
			if (eyeOn && cam !== "eye") return;
			if (p.kind === "me") {
				if (!eyeOn) list.push({d: -1, i, p});
			} else if (
				(p.kind === "tab" && !planOn) ||
				(planOn ? i === sel || Friends.ids.has(p.id) : eyeOn ? d < 11 : d < 15 || i === sel)
			)
				list.push({d: i === sel ? -0.5 : p.kind === "tab" ? -0.4 + d / 1000 : d, i, p});
		});
		list.sort((a, b) => a.d - b.d);
		const names = list.slice(0, eyeOn ? 14 : 12).map(({i, p}) => {
			const s = SEATS[i],
				brk = p.phase !== "focus";
			if (eyeOn && p.kind === "sample")
				return {key: "s:" + i, x: s.x, y: 1.62 - SINK, z: s.z, cls: "smpl sign", html: esc(t("sample"))};
			return {
				key: "s:" + i,
				x: s.x,
				y: 1.62 - SINK,
				z: s.z + (brk ? 0.2 : 0) * Math.cos(s.ry),
				cls: p.kind === "me" ? "me" : p.kind === "tab" ? "real" + (p.friend ? " friend" : "") : "smpl",
				html:
					p.kind === "me"
						? `${p.phase === "focus" || p.phase === "break" ? `<i style="background:${brk ? "var(--sun)" : "var(--st-focus)"}"></i>` : ""}<b class="you">${esc(t("youTag"))}</b>${p.phase === "focus" && p.since ? ` ${esc(tagTime(p))}` : ""}`
						: p.kind === "sample"
							? `<i style="background:${p.solo ? "var(--purple)" : brk ? "var(--sun)" : "var(--st-focus)"}"></i>${esc(p.name)}${smpMark()}`
							: `<i style="background:${p.solo ? "var(--purple)" : brk ? "var(--sun)" : "var(--st-focus)"}"></i>${esc(p.name)} · ${p.solo ? esc(t("lbSolo")) : brk ? `<b class="brk">${esc(t(p.act === "wait" ? "shTag" : "breakTag"))}</b>` : esc(tagTime(p))}`
			};
		});
		return afoot.concat(names);
	};
	/* the safe frame: name tags stay clear of the bar at the bottom, 12 px at the sides and every chip, button and panel that floats (its own box, not its whole line). Measured again at most 4 times a second */
	let safe = null,
		safeAt = -1e9,
		/* where the names of the houses lie now */
		named = [];
	/* more names than this at once cover the town (on a phone fewer): the nearest have theirs, the others a dot (open: green, closed: a lock) */
	const NAMES = () => (!CITY || stage.clientWidth > 480 ? 6 : stage.clientHeight > 700 ? 4 : 3),
		EDGE = 12,
		STAY = [
			[0, true],
			[0, false]
		],
		ROAM = [0, 0.2, -0.2, 0.4, -0.4].flatMap(d => [
			[d, true],
			[d, false]
		]),
		safeFrame = (w, h) => {
			const n = performance.now();
			if (safe && n - safeAt < 250 && safe.w === w && safe.h === h) return safe;
			safeAt = n;
			const o = stage.getBoundingClientRect(),
				see = e => !e.hidden && e.getClientRects().length && getComputedStyle(e).visibility !== "hidden",
				box = e => {
					const r = e.getBoundingClientRect();
					return {
						l: r.left - o.left - 6,
						r: r.right - o.left + 6,
						t: r.top - o.top - 6,
						b: r.bottom - o.top + 6
					};
				};
			safe = {w, h, top: 8, end: h - 8, solid: []};
			if (see($("menu"))) safe.end = Math.min(safe.end, box($("menu")).t);
			for (const e of stage.querySelectorAll(
				".hud.tl .chip,.hud.tright .round,#fview:not([hidden]) :is(.fv-plate,.fv-sub,.fv-who,.fv-tip),#mini,#sessBar,#myBar,#coach,#hudL,#prof,#chatP,#spkP"
			))
				if (see(e)) safe.solid.push(box(e));
			return safe;
		};
	const drawTags = () => {
		const pos = [],
			items = tagItems(),
			W = renderer.domElement.clientWidth,
			H = renderer.domElement.clientHeight;
		while (tagEls.length < items.length) {
			const b = document.createElement("button");
			b.type = "button";
			b.className = "tag";
			tagBox.appendChild(b);
			tagEls.push(b);
		}
		tagEls.forEach((b, k) => {
			const it = items[k];
			if (!it) {
				b.hidden = true;
				return;
			}
			/* a building whose foot is on the screen has its name, even when the roof is above the edge or under a chip: the name may slide down its front as far as the foot */
			let foot = -1;
			if (CITY && it.key !== "me") {
				pv.set(it.x, 1 - bendY(it.x, it.z), it.z).project(camera);
				if (pv.z <= 1 && Math.abs(pv.x) <= 1 && Math.abs(pv.y) <= 1) foot = ((1 - pv.y) / 2) * H;
			}
			/* a sample person never sits there without the sign: under the clock of a session it slides down as far as the chest */
			const sign = it.cls.endsWith("sign"),
				chest = sign
					? ((1 - pv.set(it.x, 0.95 - SINK - bendY(it.x, it.z), it.z).project(camera).y) / 2) * H
					: 0;
			pv.set(it.x, it.y - bendY(it.x, it.z), it.z);
			const near0 = camera.position.distanceTo(pv);
			pv.project(camera);
			/* the sign also for whoever is only half in the picture */
			if (pv.z > 1 || (foot < 0 && (Math.abs(pv.x) > (sign ? 1.25 : 1.05) || Math.abs(pv.y) > 1.05))) {
				b.hidden = true;
				return;
			}
			b.hidden = false;
			/* what a tap on my own name does next is said in its spoken name */
			const near = it.key === "me" && CITY && isNear();
			if (b.dataset.k !== it.key + it.cls + near + it.html) {
				b.innerHTML = it.html;
				b.className = "tag " + it.cls;
				b.dataset.k = it.key + it.cls + near + it.html;
				b.dataset.act = it.key;
				if (it.key === "me")
					b.setAttribute("aria-label", t(near ? "meBack" : "meTap", {n: P.nick || t("defName")}));
				else if (it.say) b.setAttribute("aria-label", it.say);
				else b.removeAttribute("aria-label");
				/* only a sign, nothing to press: no button for a screen reader either */
				b.tabIndex = sign ? -1 : 0;
				if (sign) b.setAttribute("aria-hidden", "true");
				else b.removeAttribute("aria-hidden");
			}
			pos.push({
				b,
				me: it.key === "me",
				sign,
				chest,
				/* who has a name keeps it a little longer, or two houses at the same distance would take turns */
				/* a house half outside at the side comes after those one sees whole: its name would lie on another roof */
				d: it.aim ? -9 : near0 - (b.dataset.n ? 4 : 0) + (CITY && Math.abs(pv.x) > 0.8 ? 40 : 0),
				px: ((pv.x + 1) / 2) * W,
				/* my name: 6 points over the head, near and far */
				py: ((1 - pv.y) / 2) * H - (it.key === "me" ? 6 : 0),
				foot,
				lock: !it.aim && it.lock ? 1 : 0
			});
		});
		if (!pos.length) return;
		const F = safeFrame(W, H),
			done = [],
			/* a sign lies on nobody's face: where my head is in a view from the seat, and the heads of the sample people */
			headAt = (i, k) => {
				pv.copy(meAt(SEATS[i], 0, HEAD[0], HEAD[3]));
				const d = camera.position.distanceTo(pv);
				pv.project(camera);
				if (pv.z > 1) return null;
				const r = (k * H) / (2 * d * Math.tan((camera.fov * Math.PI) / 360)),
					x = ((pv.x + 1) / 2) * W,
					y = ((1 - pv.y) / 2) * H;
				return {l: x - r, r: x + r, t: y - r, b: y + r};
			},
			signed = eyeOn && pos.some(q => q.sign),
			mine = signed && shot() !== "eye" && SEATS[P.seat] ? [headAt(P.seat, 0.17)].filter(Boolean) : [],
			faces = signed
				? pos
						.filter(q => q.sign)
						.map(q => (q.head = headAt(+q.b.dataset.act.slice(2), 0.14)))
						.filter(Boolean)
				: [];
		/* town: the names of open places first; nearer labels keep their place, farther ones move out of the way: up while they stay near their roof, otherwise down the front */
		if (CITY) {
			pos.sort((a, c) => a.lock - c.lock || a.d - c.d);
			let n = 0;
			const most = NAMES();
			for (const q of pos) q.dot = !q.me && !q.sign && ++n > most;
		}
		const size = q => {
			q.b.classList.toggle("dot", !!q.dot);
			if (CITY) q.b.dataset.n = q.dot ? "" : "1";
			q.w = q.b.offsetWidth;
			q.h = q.b.offsetHeight;
		};
		pos.forEach(size);
		const lay = (q, clear = q.sign ? [...mine, ...faces] : []) => {
			const {w, h} = q,
				x0 = Math.max(EDGE + w / 2, Math.min(W - EDGE - w / 2, q.px)),
				high = Math.max(F.top + h, q.py - (q.dot ? 1.5 : 3) * h),
				low = Math.min(
					F.end,
					Math.max(q.py + h + 14, q.foot + 1.5 * h, q.chest, clear.length && q.head ? q.head.b + h + 2 : 0)
				),
				y0 = Math.min(Math.max(q.py, F.top + h), F.end);
			let x = x0,
				y = NaN,
				best = Infinity;
			const stop = y =>
				F.solid.find(s => x + w / 2 > s.l && x - w / 2 < s.r && y > s.t && y - h < s.b) ||
				clear.find(s => x + w / 2 > s.l && x - w / 2 < s.r && y > s.t && y - h < s.b) ||
				done.find(s => x + w / 2 > s.l && x - w / 2 < s.r && y > s.t && y - h < s.b);
			/* the free place nearest to its own: above or below, or a little to the side */
			if (!CITY || Math.abs(x0 - q.px) <= w / 2 + EDGE)
				for (const [dx, up] of CITY && q.foot < 0 ? STAY : ROAM) {
					const x1 = x;
					x = Math.max(EDGE + w / 2, Math.min(W - EDGE - w / 2, x0 + dx * w));
					let at = y0,
						hit;
					for (let n = 0; n < 9 && at >= high && at <= low && (hit = stop(at)); n++)
						at = up ? hit.t - 0.5 : hit.b + h + 0.5;
					const c = Math.abs(at - y0) + 1.5 * Math.abs(x - x0);
					if (c < best && at >= high && at <= low && !stop(at)) {
						y = at;
						best = c;
					} else x = x1;
					if (!best) break;
				}
			const ok = y === y;
			/* too many heads for a free place: only my own face stays clear, and the sign stands in any case */
			if (!ok && clear.length) return lay(q, clear.length > mine.length ? mine : []);
			/* no room for the name: a dot is still there and can be pressed */
			if (!ok && !q.dot && !q.me && !q.sign && !MY) {
				q.dot = true;
				size(q);
				return lay(q);
			}
			if (ok) done.push({l: x - w / 2 - 6, r: x + w / 2 + 6, t: y - h - 4, b: y + 4});
			q.b.style.visibility = ok ? "" : "hidden";
			if (ok) q.b.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`;
		};
		if (pos[0].me) lay(pos.shift());
		/* no name lies on a chair that is still free */
		if (choosing()) done.push(...finger.boxes(W, H));
		pos.forEach(q => lay(q));
		if (CITY) named = done;
	};
	Map3D.redraw = () => {
		if (dead || !buildReady) return; /* the first frame draws them anyway */
		safeAt = -1e9;
		drawTags();
	};
	tagBox.onclick = e => {
		const b = e.target.closest(".tag");
		if (!b) return;
		const k = b.dataset.act;
		if (CITY && k !== "me" && k !== "tower") return openCard(k);
		/* a free chair that looks out under a name is meant, not the name; with the keyboard (detail 0) always the name */
		const i = e.detail && choosing() ? meant(e, 0) : -1;
		if (i >= 0 && !occ[i]) take(i);
		else act(k);
	};
	/* town: with a mouse, resting on a building name shows a small banner (photo, people, how long until it opens); a click still opens the card */
	const tip = $("tagTip");
	tip.hidden = true;
	if (CITY && matchMedia("(hover:hover)").matches) {
		tagBox.onpointerover = e => {
			const b = e.target.closest(".tag"),
				k = b?.dataset.act || "";
			if (e.pointerType !== "mouse" || !(k.startsWith("m:") || k === "my")) return;
			const id = k === "my" ? "my" : k.slice(2);
			if (id !== "my" && !MAPS[id]) return;
			const op = isOpen(id);
			tip.innerHTML =
				`${photo(id)}<b>${esc(t(id === "my" ? "mapMy" : MAPS[id].name))}</b><small>${esc(t(id === "my" ? "myCityCard" : MAPS[id].name + "Sub"))}</small>` +
				(id === "my"
					? ""
					: op
						? (x => (x ? `<small class="live">${esc(x)}</small>` : ""))(whoShort(who(id)))
						: `<small class="live lk">${esc(t("unlockLeft", {left: leftFor(id)}))}</small>`) +
				`<small class="tg-h">${esc(t("tipClick"))}</small>`;
			tip.hidden = false;
			const st = stage.getBoundingClientRect(),
				r = b.getBoundingClientRect(),
				w = tip.offsetWidth,
				h = tip.offsetHeight;
			let x = r.left + r.width / 2 - st.left - w / 2,
				y = r.top - st.top - h - 8;
			if (y < 8) y = r.bottom - st.top + 8;
			x = Math.max(8, Math.min(st.width - w - 8, x));
			tip.style.left = x + "px";
			tip.style.top = y + "px";
		};
		tagBox.onpointerout = e => {
			if (!e.relatedTarget || !tip.contains(e.relatedTarget)) tip.hidden = true;
		};
		controls.addEventListener("start", () => (tip.hidden = true));
	}
	const act = k => {
		if (k === "me" && CITY) nearMe();
		if (!k || k === "me") return;
		if (k === "h:sit") {
			P.homeSit ? homeUp() : homeSit(true);
			return;
		}
		if (k === "h:closet") {
			openStore("closet");
			return;
		}
		if (k === "h:out") {
			goPlace("city");
			return;
		}
		if (k === "my") {
			goPlace("my");
			return;
		}
		if (k.startsWith("s:")) {
			select(+k.slice(2));
			return;
		}
		if (k.startsWith("m:")) {
			switchMap(k.slice(2));
			return;
		}
		if (k === "tower") {
			location.hash = "#story";
			return;
		}
		if (k.startsWith("lock:")) msg("m_cityLocked", {c: k.slice(5)});
		else if (k === "soon") msg("m_citySoon");
	};
	/* for the tests (tools/viewtest.mjs): where the camera stands, and where things are on the screen */
	Map3D.view = () => ({
		d: camera.position.distanceTo(controls.target),
		at: controls.target.toArray(),
		eye: camera.position.toArray(),
		me: [W.x, W.z],
		fov: camera.fov
	});
	Map3D.shown = () => {
		const e = renderer.domElement.getBoundingClientRect(),
			v = new THREE.Vector3(),
			at = (x, y, z) => {
				v.set(x, y - bendY(x, z), z).project(camera);
				return [e.left + ((v.x + 1) / 2) * e.width, e.top + ((1 - v.y) / 2) * e.height];
			},
			box = q => {
				const x = q.map(a => a[0]),
					y = q.map(a => a[1]);
				return {l: Math.min(...x), r: Math.max(...x), t: Math.min(...y), b: Math.max(...y)};
			},
			[x0, x1, z0, z1] = ROOM;
		return {
			middle: at(0, 0, 0),
			me: {
				t: at(W.x, 1.75 * TALL, W.z)[1],
				b: at(W.x, 0, W.z)[1],
				h: at(W.x, 0, W.z)[1] - at(W.x, 1.75 * TALL, W.z)[1]
			},
			houses: picks.map(p => {
				const {min: a, max: b} =
						p.geometry.boundingBox || (p.geometry.computeBoundingBox(), p.geometry.boundingBox),
					q = [];
				for (const x of [a.x, b.x])
					for (const y of [a.y, Math.min(b.y, 13 - p.position.y)])
						for (const z of [a.z, b.z]) q.push(at(...p.localToWorld(new THREE.Vector3(x, y, z)).toArray()));
				return {key: p.userData.act, ...box(q)};
			}),
			seats: SEATS.map(s => at(s.x, 0.6, s.z)).map(([x, y]) => ({x, y})),
			room: box([at(x0, 0, z0), at(x1, 0, z0), at(x0, 0, z1), at(x1, 0, z1)])
		};
	};
	const closeUp = () => !CITY || camera.position.distanceTo(controls.target) < town.NEAR;
	/* ---------- the camera of the town ----------
	   One number leads it: d, how far it is from the point it looks at. The wheel, two fingers and a tap change d, everything else follows.
	   far:  the opening view, the whole ring of houses (upright screens: the near half with the fountain), a strip of sky above the hills
	   WALK: my character with the street around it, from so low that faces are seen
	   HOLD: close to my character, nearly at eye height; it follows and looks from higher up when a house stands in the way
	   Coming nearer turns the view from the middle of the town to my character. Who has moved the map keeps the place they look at (lag), until they walk. */
	const town = (() => {
		const NEAR = 46,
			WALK = 17,
			HOLD = 6.8,
			RAD = Math.PI / 180,
			lag = new THREE.Vector3(),
			last = new THREE.Vector3(),
			base = new THREE.Vector3(),
			ss = (a, b, x) => THREE.MathUtils.smoothstep(x, a, b);
		let open = {d: 80, tg: new THREE.Vector3(), up: 29},
			d0 = 0,
			homing = false,
			fly = 0,
			settle = null,
			/* js/sight.js */
			eye = null;
		/* how far the camera looks down, in degrees */
		const slope = d =>
				9 +
				(17 - 9) * ss(Math.log(HOLD), Math.log(WALK), Math.log(d)) +
				(open.up - 17) * ss(Math.log(WALK), Math.log(open.d), Math.log(d)) +
				14 * ss(open.d, open.d * 1.6, d),
			/* the point it looks at when nobody moved the map */
			look = d =>
				base
					.set(W.x, 0, W.z)
					.lerp(open.tg, ss(Math.log(WALK), Math.log(open.d), Math.log(d)))
					.setY(0),
			/* the height of the point: the chest when close, the ground from further away */
			chest = d => 1.45 * (1 - ss(WALK, WALK * 2.2, d)),
			dir = (deg, d) => new THREE.Vector3(0, Math.sin(deg * RAD) * d, Math.cos(deg * RAD) * d),
			fit = () => {
				if (cityKind !== "plaza") {
					open = {d: 74, tg: new THREE.Vector3(W.x, 0, W.z), up: 29.4};
					return;
				}
				const up = upright(),
					h = stage.clientHeight,
					flat = h < 480,
					pts = [];
				for (const p of picks) {
					/* upright: what stands in the middle third; the houses at the sides come with a swipe */
					if (up && Math.abs(p.position.x) > 18) continue;
					p.updateMatrixWorld();
					if (!p.geometry.boundingBox) p.geometry.computeBoundingBox();
					const {min: a, max: b} = p.geometry.boundingBox,
						top = Math.min(b.y, 13 - p.position.y);
					for (const x of [a.x, b.x])
						for (const y of [a.y, top])
							for (const z of [a.z, b.z]) pts.push(p.localToWorld(new THREE.Vector3(x, y, z)));
				}
				/* with less motion the town lies flat and its hills stand higher in the picture: a little flatter, too */
				const pitch = (up ? 36 : 26.5) - (REDUCED ? 2.5 : 0);
				let v = {tg: new THREE.Vector3()};
				/* the ground bends away from the point looked at: three rounds are enough */
				for (let n = 0; n < 3; n++) {
					const {x, z} = v.tg;
					v = frameOn(
						pts.map(q => q.clone().setY(q.y - BEND.uBend.value * ((q.x - x) ** 2 + (q.z - z) ** 2))),
						0,
						(90 - pitch) * RAD,
						up ? [6, 6, h < 700 ? 120 : 150, 188] : flat ? [20, 20, 60, 70] : [20, 20, 128, 84],
						up ? 0.8 : 0.5
					);
				}
				open = {d: v.d, tg: v.tg, up: pitch};
				controls.maxDistance = Math.max(110, v.d * 1.3);
			},
			near = () => eye?.now.near ?? 1,
			dist = () => camera.position.distanceTo(controls.target) / near(),
			set = (d, tg) => {
				if (eye) Object.assign(eye.now, {turn: 0, up: 0, near: 1});
				controls.minDistance = HOLD;
				controls.target.copy(tg);
				camera.position.copy(tg).add(dir(slope(d), d));
				lag.copy(tg).sub(look(d));
				last.copy(tg);
				d0 = d;
			},
			home = () => {
				fit();
				lag.set(0, 0, 0);
				homing = false;
				fly++;
				set(open.d, look(open.d).clone());
				controls.update();
				camera.lookAt(controls.target);
			};
		/* where the lens goes when a house hides me. In the older village the boxes of its houses stand for them */
		const learn = async () =>
			(eye = await SIGHT.learn(
				THREE,
				walled || picks.filter(p => p.userData.act !== "my"),
				{slope, reduced: REDUCED, cars: () => train?.cars},
				slice
			));
		/* before every picture */
		const follow = dt => {
			if (!seenTown && !Draw.covered()) start();
			if (settle) return step(dt);
			const T = controls.target,
				d = dist(),
				moved = Math.hypot(T.x - last.x, T.z - last.z) > 0.02;
			look(d);
			if (moved) lag.set(T.x - base.x, 0, T.z - base.z);
			else if (homing || W.mv) lag.multiplyScalar(Math.exp(-dt * (homing ? 6 : 3)));
			else if (Math.abs(d - d0) > 1e-3 && lag.length() > 0.3) lag.set(last.x - base.x, 0, last.z - base.z);
			const tg = base.clone().add(lag).setY(chest(d)),
				/* close to my character: round me and a little up when a house is in the way */
				on = d < WALK * 1.3 && lag.length() < 4;
			if (eye?.step(dt, W, tg, d, on)) request("camera");
			controls.minDistance = HOLD * near();
			T.copy(tg);
			if (eye) camera.position.set(...eye.at(tg, d));
			else camera.position.copy(tg).add(dir(slope(d), d));
			camera.lookAt(tg);
			if (eye && d < NEAR) {
				W.through?.(eye.veil(dt, W, camera.position));
				if (eye.fades) request("camera");
			}
			last.copy(tg);
			d0 = d;
		};
		/* glide to another distance; my character comes to the middle */
		const go = to => {
			/* close: my character turns to me and says hello */
			const greet = to === HOLD && !W.mv,
				ry = W.ry;
			if (greet) W.hello?.();
			stop();
			untouched = false;
			aiming = false;
			homing = true;
			const me = ++fly,
				t0 = performance.now(),
				a = Math.log(dist()),
				b = Math.log(to),
				run = n => {
					if (me !== fly || dead) return;
					const k = REDUCED ? 1 : Math.min(1, Math.max(0, n - t0) / 900),
						e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2,
						off = camera.position
							.clone()
							.sub(controls.target)
							.setLength(Math.exp(a + (b - a) * e) * near());
					camera.position.copy(controls.target).add(off);
					if (greet && !W.mv && W.tx == null) W.ry = ry + eye.facing(ry) * Math.min(1, e * 1.6);
					if (k >= 1) {
						homing = false;
						if (!W.mv) lag.set(0, 0, 0);
					}
					request("camera");
					if (k < 1) requestAnimationFrame(run);
				};
			run(t0);
		};
		/* the first picture of a visit: the camera comes down slowly to its place, for 5.5 s. Any touch, key or turn of the wheel stops it where it is */
		const step = dt => {
			/* by the pictures, not by the clock: a slow first picture must not swallow the way */
			settle.k = Math.min(1, settle.k + dt / 5.5);
			const k = settle.k,
				e = 1 - Math.pow(1 - k, 3),
				to = settle.to,
				d = Math.exp(Math.log(settle.d) + (Math.log(to.d) - Math.log(settle.d)) * e);
			set(d, settle.tg.clone().lerp(to.tg, e));
			camera.lookAt(controls.target);
			if (k < 1) request("settle");
			else settle = null;
		};
		const stop = () => (settle = null);
		const start = () => {
			if (REDUCED || seenTown) return;
			setSeenTown(true);
			const to = {d: dist(), tg: controls.target.clone().setY(0)};
			settle = aiming
				? {k: 0, to, d: open.d, tg: open.tg.clone()}
				: {k: 0, to, d: to.d * 1.32, tg: to.tg.clone()};
		};
		if (CITY) controls.minDistance = HOLD;
		if (CITY)
			for (const ev of ["pointerdown", "wheel", "keydown", "touchstart"])
				addEventListener(ev, stop, {...life, capture: true, passive: true});
		return {
			NEAR,
			WALK,
			HOLD,
			dist,
			home,
			follow,
			/* close to my character, d away from it */
			back: d => {
				set(d, look(d).clone());
				eye?.jump();
			},
			learn,
			hold: (x, z) => eye.hold(x, z),
			/* where the camera stands, for the same town built anew (Map3D.again) */
			keep: () => (settle || dist() > NEAR ? null : dist()),
			go,
			slope,
			dir,
			/* a new size while it comes down: the same way to the new place */
			again: () =>
				settle &&
				(settle.to = {d: camera.position.distanceTo(controls.target), tg: controls.target.clone().setY(0)})
		};
	})();
	/* every square pointed roof or cap left in the scene becomes the soft Blender spire */
	if (CG?.spire) {
		const cache = new Map();
		scene.traverse(o => {
			const g = o.geometry;
			if (!o.isMesh || o.isInstancedMesh || g?.type !== "ConeGeometry" || g.parameters.radialSegments !== 4)
				return;
			const {radius: r, height: h} = g.parameters,
				k = r.toFixed(3) + "|" + h.toFixed(3);
			let ng = cache.get(k);
			if (!ng) {
				ng = CG.spire
					.clone()
					.rotateY(Math.PI / 4)
					.scale(r * Math.SQRT2, h, r * Math.SQRT2)
					.translate(0, -h / 2, 0);
				cache.set(k, ng);
			}
			o.geometry = ng;
		});
	}
	/* rooms: KayKit plants along the walls, only where the floor is truly empty (no floor lamps) */
	if (!OUT && CG?.kk) {
		const DEC = {
			grand: ["cactus_medium_A", "cactus_small_A", "cactus_small_A"],
			class: ["cactus_small_A", "cactus_medium_A"],
			bloom: ["cactus_medium_A", "jar_A_medium", "cactus_small_A"],
			/* these two have their plants at the walls and along the edge (cafeRoom, roofRoom), not on the open floor */
			cafe: [],
			train: ["cactus_small_A"],
			light: ["cactus_medium_A", "cactus_small_A"],
			obs: ["cactus_small_A", "cactus_medium_A"],
			green: ["cactus_medium_A", "cactus_small_A", "crate_carrots"],
			/* straw mats stay free */
			wa: [],
			roof: [],
			night: ["cactus_small_A", "cactus_medium_A"]
		}[P.map];
		const FIT = {
			cactus_medium_A: [0.55, 0.55],
			cactus_small_A: [0.38, 0.38],
			jar_A_medium: [0.3, 0.3],
			crate_carrots: [0.6, 0.6]
		};
		scene.updateMatrixWorld(true);
		const rc = new THREE.Raycaster(),
			down = new THREE.Vector3(0, -1, 0),
			solid = [];
		scene.traverse(o => {
			let v = o,
				ok = true;
			while (v) {
				if (!v.visible) {
					ok = false;
					break;
				}
				v = v.parent;
			}
			if (ok && o.isMesh && !o.isInstancedMesh && !o.material?.transparent) solid.push(o);
		});
		const empty = (x, z, r) => {
			for (const [dx, dz] of [
				[0, 0],
				[r, 0],
				[-r, 0],
				[0, r],
				[0, -r]
			]) {
				rc.set(new THREE.Vector3(x + dx, 2.2, z + dz), down);
				const h = rc.intersectObjects(solid, false)[0];
				if (!h || h.point.y > 0.12) return false;
			}
			return SEATS.every(t => Math.hypot(t.x - x, t.z - z) > 1.1);
		};
		const spots2 = [];
		for (const [w, h] of [
			[lim[0] + 0.3, lim[1] + 0.3],
			[lim[0] - 0.3, lim[1] - 0.3]
		])
			for (let k = 0; k < 26; k++) {
				const a = (k / 26) * Math.PI * 2,
					x = Math.max(-w, Math.min(w, Math.cos(a) * w * 1.4)),
					z = Math.max(-h, Math.min(h, Math.sin(a) * h * 1.4));
				spots2.push([x, z]);
			}
		let n = 0;
		const used = [];
		for (const [x, z] of spots2) {
			if (n >= 7) break;
			const name = DEC[n % DEC.length],
				k = CG.kk[name];
			if (!k) continue;
			const RS = P.map === "grand" ? 1.8 : 1,
				f = (FIT[name] || [0.5, 0.5]).map(v => v * RS);
			const r = Math.max(f[0], f[1]) * 0.6;
			if (
				(Math.abs(x) < 2.4 && z > 0) ||
				used.some(([ux, uz]) => Math.hypot(ux - x, uz - z) < 1.6 * RS) ||
				!empty(x, z, r)
			)
				continue;
			const b = k.geo.boundingBox,
				sc = Math.min(
					f[0] / (b.max.x - b.min.x),
					f[1] / (b.max.z - b.min.z),
					f[2] ? f[2] / (b.max.y - b.min.y) : 9
				);
			if (/^cactus/.test(name)) {
				/* a plant in the manner of the room */
				const c = CHAIR[P.map],
					had = scene.children.length;
				plant(x, z, (/small/.test(name) ? 0.62 : 0.85) * RS * 0.9, {
					kind: /small/.test(name) ? ["fan", "reed"][n % 2] : "heap",
					leaf: ["fresh", "lime"][n % 2],
					pot: n % 2 ? K.white : c[0],
					flower: n % 4 ? K.white : K.yellow
				});
				for (const o of scene.children.slice(had)) {
					o.castShadow = HQ;
					still.add(o);
				}
			} else {
				const me = new THREE.Mesh(k.geo, k.mat);
				me.scale.setScalar(sc);
				me.position.set(x, 0, z);
				me.rotation.y = Math.atan2(-x, -z);
				me.castShadow = HQ;
				scene.add(me);
				still.add(me);
			}
			used.push([x, z]);
			n++;
		}
	}
	/* ---------- where things stand on the floor ----------
	   a soft dark rim around the foot of everything that touches the ground, so that nothing floats. The places come from the shapes themselves. One draw call for all of it, 2 triangles each, no picture.
	   In a room the shade goes with its wall; in My Home it is made again when a thing is moved */
	/* the shade of one shape (null: it does not stand on the ground): x, height, z, turn, half width, half depth, round 0 to 1, how far it reaches, how dark, which wall */
	const feet = new WeakMap(),
		/* round like a pot, or with corners like a sofa: does its lowest part reach into a corner of its outline? */
		roundFoot = g => {
			if (/Box|Plane|Extrude/.test(g.type)) return false;
			if (/Cylinder|Sphere|Cone|Lathe|Capsule/.test(g.type)) return true;
			if (feet.has(g)) return feet.get(g);
			const b = g.boundingBox,
				p = g.attributes.position,
				low = b.min.y + (b.max.y - b.min.y) * 0.15,
				x = (b.max.x + b.min.x) / 2,
				z = (b.max.z + b.min.z) / 2,
				w = ((b.max.x - b.min.x) / 2) * 0.8,
				d = ((b.max.z - b.min.z) / 2) * 0.8;
			let round = true;
			for (let i = 0; round && i < p.count; i++)
				round = !(p.getY(i) <= low && Math.abs(p.getX(i) - x) > w && Math.abs(p.getZ(i) - z) > d);
			feet.set(g, round);
			return round;
		};
	const footOf = (g, mat, tops, [x0, x1, z0, z1], y0 = 0.009) => {
		/* the outline in the direction the thing stands in: turned back, then measured */
		const at = new THREE.Vector3(),
			q = new THREE.Quaternion(),
			b = new THREE.Box3();
		if (!g.boundingBox) g.computeBoundingBox();
		mat.decompose(at, q, new THREE.Vector3());
		const e = new THREE.Euler().setFromQuaternion(q, "YXZ");
		b.copy(g.boundingBox).applyMatrix4(new THREE.Matrix4().makeRotationY(-e.y).multiply(mat));
		const w = (b.max.x - b.min.x) / 2,
			d = (b.max.z - b.min.z) / 2,
			h = b.max.y - b.min.y,
			y = b.min.y,
			foot = !tops && y < 0.1 && b.max.y > 0.1 && h > 0.09,
			/* a table top or a seat above the floor throws a wide, weaker shade */
			over = y >= 0.25 && y < 1.1 && w > 0.2 && d > 0.2 && h < 0.5;
		if ((!foot && !over) || Math.min(w, d) > 2.2 || y < -1.2) return null;
		const c = new THREE.Vector3((b.min.x + b.max.x) / 2, 0, (b.min.z + b.max.z) / 2).applyAxisAngle(
			THREE.Object3D.DEFAULT_UP,
			e.y
		);
		if (c.x < x0 - 0.4 || c.x > x1 + 0.4 || c.z < z0 - 0.4 || c.z > z1 + 0.4) return null;
		return [
			c.x,
			y0,
			c.z,
			e.y,
			w,
			d,
			roundFoot(g) ? 1 : 0.15,
			over ? 0.5 : Math.min(0.5, 0.2 + h * 0.2),
			over ? 0.5 : Math.min(0.85, 0.55 + h * 0.25)
		];
	};
	async function standOn() {
		const list = [],
			walls = [];
		if (MY) {
			let old = null;
			my?.stands?.(groups => {
				if (old) {
					scene.remove(old);
					old.geometry.dispose();
					old.material.dispose();
				}
				const rows = [];
				for (const group of groups) {
					group.updateMatrixWorld(true);
					group.traverse(x => {
						if (!x.isMesh || x.userData.merged || !x.geometry.attributes.position || x.material.transparent)
							return;
						const row = footOf(x.geometry, x.matrixWorld, false, [-10, 10, -10, 10], 0.014);
						if (!row) return;
						/* on the bright grass wide things need a wider and darker rim than on a wooden floor */
						if (!CG.land && Math.min(row[4], row[5]) > 0.3) {
							row[7] *= 1.5;
							row[8] = Math.min(0.95, row[8] * 1.3);
						}
						rows.push(row);
					});
				}
				old = rims(rows, walls);
				if (!old) Map3D.feet = {n: 0, walls: 0, shown: []};
			});
			return;
		}
		if (CITY && cityLay) {
			for (const c of cityLay.cols) {
				const r = Math.hypot(c.x, c.z);
				if (r > 41 || (c.bed && cityLay.snow)) continue; /* in the snow no flowers stand in the beds */
				list.push([
					c.x,
					r < 11 ? 0.066 : 0.004,
					c.z,
					0,
					c.r * 0.72,
					c.r * 0.72,
					1,
					c.r < 1 ? 0.75 : 0.9,
					c.bed ? 0.4 : c.r < 0.4 ? 0.6 : 0.75,
					/* 0: a tree */
					cityLay.trees.some(t => Math.hypot(t[0] - c.x, t[1] - c.z) < 0.1) ? 0 : -1
				]);
			}
			for (const s of cityLay.slots) {
				const cz = (s.front - s.back) / 2,
					box = s.name !== "light" && s.name !== "obs";
				list.push([
					s.x + Math.sin(s.ry) * cz,
					0.056,
					s.z + Math.cos(s.ry) * cz,
					s.ry,
					s.half * 0.86,
					((s.front + s.back) / 2) * 0.86,
					box ? 0.12 : 1,
					1.6,
					0.8
				]);
			}
		} else if (!OUT) {
			scene.updateMatrixWorld(true);
			const look = (o, g, mat, tops) => {
				const row = footOf(g, mat, tops, ROOM);
				if (!row) return;
				let up = o.parent;
				while (up && up !== scene && !up.userData.wall) up = up.parent;
				if (up?.userData.wall && !walls.includes(up)) walls.push(up);
				list.push([...row, walls.indexOf(up)]);
			};
			for (const o of still) {
				const g = o.geometry;
				if (
					!o.parent ||
					!o.visible ||
					!g?.attributes.position ||
					!o.material.visible ||
					o.material.transparent
				)
					continue;
				await slice();
				/* the desks of a room are one mesh with many places */
				if (o.isInstancedMesh) {
					if (o.count > 80) continue;
					const one = new THREE.Matrix4();
					for (let k = 0; k < o.count; k++) {
						o.getMatrixAt(k, one);
						look(o, g, one.premultiply(o.matrixWorld), true);
					}
				} else look(o, g, o.matrixWorld);
			}
		}
		rims(list, walls);
	}
	/* at most six walls: a wall that is not shown takes its shade with it */
	function rims(list, walls) {
		if (!list.length) return null;
		const n = list.length,
			A = new Float32Array(n * 3),
			B = new Float32Array(n * 4),
			C = new Float32Array(n * 3),
			shown = [1, 1, 1, 1, 1, 1, 1],
			g = new THREE.InstancedBufferGeometry(),
			/* a tree or a lamp that is gone (js/world.js) takes its rim with it */
			gone = CITY && cityLay?.gone;
		list.forEach(([x, y, z, ry, w, d, round, far, k, wall = -1], i) => {
			A.set([x, y + (i % 16) * 0.0002, z], i * 3);
			B.set([w, d, ry, far], i * 4);
			C.set([round, k, wall + 1], i * 3);
		});
		g.setAttribute("position", new THREE.Float32BufferAttribute([-1, 0, -1, -1, 0, 1, 1, 0, 1, 1, 0, -1], 3));
		g.setIndex([0, 1, 2, 0, 2, 3]);
		g.setAttribute("aAt", new THREE.InstancedBufferAttribute(A, 3));
		g.setAttribute("aBox", new THREE.InstancedBufferAttribute(B, 4));
		g.setAttribute("aHow", new THREE.InstancedBufferAttribute(C, 3));
		g.instanceCount = n;
		const m = new THREE.Mesh(
			g,
			new THREE.ShaderMaterial({
				uniforms: {
					...BEND,
					...gone?.uniforms,
					uShown: {value: shown},
					uDark: {
						/* the light quality mixes the finished colours of the screen: the same shade would be a black blot there */
						value: !OUT
							? new THREE.Vector4(0.085, 0.045, 0.2, 0.55)
							: MY && CG.land
								? new THREE.Vector4(0.045, 0.065, 0.17, 0.5)
								: HQ
									? new THREE.Vector4(0.02, 0.012, 0.035, 1)
									: new THREE.Vector4(0.06, 0.16, 0.16, 0.5)
					}
				},
				transparent: true,
				depthWrite: false,
				vertexShader: `attribute vec3 aAt;attribute vec4 aBox;attribute vec3 aHow;uniform float uBend;uniform vec2 uBendC;uniform float uShown[7];
varying vec2 vP;varying vec2 vH;varying vec3 vK;${gone?.glsl || ""}
void main(){vH=aBox.xy;vK=vec3(aHow.xy,aBox.w);vK.y*=uShown[int(aHow.z+.5)];${gone ? "if(aHow.z>.5)vK.y*=1.-wGone(aAt.xz);for(int i=0;i<6;i++)if(distance(aAt.xz,uOff[i].xy)<.1)vK.y*=1.-uOff[i].w;" : ""}vP=position.xz*(aBox.xy+aBox.w);
 float c=cos(aBox.z),s=sin(aBox.z);vec3 w=aAt+vec3(vP.x*c+vP.y*s,0.,vP.y*c-vP.x*s);
 vec2 b=w.xz-uBendC;w.y-=dot(b,b)*uBend;vec4 v=viewMatrix*vec4(w,1.);vK.y*=1.-smoothstep(80.,170.,-v.z);gl_Position=projectionMatrix*v;}`,
				fragmentShader: `uniform vec4 uDark;varying vec2 vP;varying vec2 vH;varying vec3 vK;
void main(){float r=min(vH.x,vH.y)*vK.x;vec2 a=abs(vP)-vH+r;float d=length(max(a,0.))+min(max(a.x,a.y),0.)-r;
 float k=1.-smoothstep(-.4*vK.z,vK.z,d);gl_FragColor=vec4(uDark.rgb,k*k*vK.y*uDark.a);}`
			})
		);
		m.frustumCulled = false;
		m.userData.noCast = 1;
		m.renderOrder = -1;
		if (walls.length)
			m.onBeforeRender = () => {
				walls.forEach((w, i) => (shown[i + 1] = w.visible ? 1 : 0));
				m.material.uniformsNeedUpdate = true;
			};
		scene.add(m);
		/* for tools/chairtest.mjs */
		Map3D.feet = {n, walls: walls.length, shown, list};
		return m;
	}
	/* ---------- the ground around a room, seen from above ----------
	   a calm floor in the colour of the room: a little light near its walls, a soft shadow at their foot, and no edge anywhere (it ends in the colour of the background).
	   The fields pass below the night train for 20 s after the last touch. One draw call, no picture */
	/* clouds and stars for the sky under the islands: red how light, green how much cloud, blue the stars */
	function backdrop() {
		const N = 1024,
			tx = ctex(N, N, g => {
				const rr = row(23);
				g.fillStyle = "#000";
				g.fillRect(0, 0, N, N);
				for (const [x, y, w, h] of [
					[150, 190, 300, 92],
					[640, 120, 220, 62],
					[905, 330, 330, 100],
					[395, 420, 210, 60],
					[90, 600, 260, 78],
					[620, 640, 340, 104],
					[960, 760, 200, 58],
					[300, 860, 300, 90],
					[720, 960, 230, 66]
				]) {
					const seed = Math.floor(x + y);
					for (const dx of [-N, 0, N])
						for (const dy of [-N, 0, N])
							if (x + dx + w > 0 && x + dx - w < N && y + dy + 20 > 0 && y + dy - h * 1.6 < N)
								cloud(
									g,
									x + dx,
									y + dy,
									w,
									h,
									["rgb(20,255,0)", "rgb(150,255,0)", "rgb(255,255,0)"],
									row(seed),
									1
								);
				}
				g.globalCompositeOperation = "lighter";
				for (let k = 0; k < 230; k++) {
					const x = rr() * N,
						y = rr() * N,
						q = rr();
					g.fillStyle = `rgba(0,0,255,${(0.45 + rr() * 0.55).toFixed(2)})`;
					g.beginPath();
					if (q > 0.93)
						for (let j = 0; j < 8; j++) {
							const a = (j / 8) * Math.PI * 2,
								e = (j % 2 ? 0.26 : 1) * (6 + rr() * 4);
							g.lineTo(x + Math.sin(a) * e, y + Math.cos(a) * e);
						}
					else g.arc(x, y, 0.9 + q * 1.5, 0, 7);
					g.fill();
				}
			});
		tx.colorSpace = THREE.NoColorSpace;
		tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
		bin.push(() => tx.dispose());
		return tx;
	}
	function landUnder() {
		if (OUT || !scene.background?.isColor || !GROUND[HERE]) return null;
		const [x0, x1, z0, z1, , round] = ROOM,
			rides = HERE === "train",
			dark = scene.background.clone(),
			far = new THREE.Color(),
			kind = GROUND[HERE][4],
			grass = ["#ffffff", "#ffffff", "#ffffff"].map(() => new THREE.Color()),
			sky3 = ["#ffffff", "#ffffff", "#ffffff"].map(() => new THREE.Color()),
			tint = new THREE.Color(),
			u = {
				uF: {value: far},
				uB: {value: new THREE.Vector4((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2)},
				uX: {value: 0},
				uG: {value: grass},
				uS: {value: sky3},
				uT: {value: tint},
				uH: {value: 800},
				uK: {value: 0},
				uD: {value: kind === "sea" ? null : backdrop()},
				uO: {value: new THREE.Vector2()}
			},
			m = new THREE.Mesh(
				new THREE.PlaneGeometry(240, 240),
				new THREE.ShaderMaterial({
					uniforms: u,
					vertexShader:
						"varying vec2 vP;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xz;gl_Position=projectionMatrix*viewMatrix*w;}",
					fragmentShader:
						`uniform vec3 uF,uG[3],uS[3],uT;uniform vec4 uB;uniform float uX,uH,uK;uniform vec2 uO;uniform sampler2D uD;varying vec2 vP;
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+vec2(1.,1.)),f.x),f.y);}
` +
						(rides
							? `void main(){
 vec2 p=vec2(vP.x+uX,vP.y);float az=abs(p.y),px=fwidth(p.x)+fwidth(p.y),y=gl_FragCoord.y/uH;
 /* the night train goes through the open sky, with the clouds and stars that lie around the other places */
 vec3 c=mix(uS[1],uS[0],smoothstep(.05,1.,y)),t3=texture2D(uD,gl_FragCoord.xy/uH*.86+uO).rgb;
 c=mix(c,mix(mix(uS[2],uS[1],.55),uS[2],t3.r),t3.g*.5);
 c+=vec3(1.,.95,.80)*t3.b*(1.-t3.g*.8);
 /* its line: gold rails on round lilac sleepers, that end in the distance; a soft shine along it */
 float on=smoothstep(40.,17.,abs(vP.x)),sl=length(max(vec2(abs(fract(p.x/1.3)-.5)*1.3-.12,az-1.62),0.))-.13;
 c+=vec3(.16,.15,.42)*exp(-max(az-1.7,0.)*1.3)*on;
 c=mix(c,vec3(.36,.33,.74),smoothstep(px,-px,sl)*on);
 c=mix(c,vec3(.98,.70,.26),smoothstep(px,-px,abs(az-1.15)-.075)*on);
 /* the light of the windows and the shade of the carriage */
 float s2=max(abs(vP.x)-uB.z,az-uB.w);
 c+=vec3(1.,.66,.36)*.13*exp(-max(s2,0.)*.9);
 c*=mix(vec3(.42,.40,.62),vec3(1.),smoothstep(-.5,.5,s2));`
							: `/* how far from the walls of the room, and from the edge of the island (below 0: on it) */
float rm(vec2 p){vec2 q=p-uB.xy;` +
								(round
									? "return length(q)-uB.z;}"
									: "vec2 a=abs(q)-uB.zw;return length(max(a,0.))+min(max(a.x,a.y),0.);}") +
								`
float isle(vec2 p){return rm(p)-${GROUND[HERE][3].toFixed(1)}-.34*sin(p.x*.8+1.)*sin(p.y*.7+.4)-.5*(ns(p*.62)-.5);}
/* small round things in patches: flowers, or stones in the sand */
float spots(vec2 p,float g,float share,float r){vec2 q=p/g,i=floor(q);float d=length(fract(q)-.5-(vec2(h2(i+3.),h2(i+8.))-.5)*.55)*g,w=fwidth(p.x)+fwidth(p.y);return (1.-smoothstep(r,r+w*.7,d))*step(1.-share,h2(i+21.))*(1.-smoothstep(.12,.35,w));}
void main(){
 float d=rm(vP),e=isle(vP),w=fwidth(e)+.01;vec3 c;vec3 v=normalize(vec3(vP.x,-.04,vP.y)-cameraPosition);vec2 go=v.xz/max(.12,-v.y);
 if(e<w){
  float n=ns(vP*.55+3.);
  c=mix(uG[0],uG[1],smoothstep(.40,.72,n)*.7);
` +
								{
									grass: `  c=mix(c,uG[1]*1.03,spots(vP*vec2(1.,.55)+vP.yx*vec2(.4,0.),.62,.42,.13)*.55);
  c=mix(c,mix(vec3(1.),uG[2],step(.5,h2(floor(vP/1.7)+2.))),spots(vP,.46,.40,.062)*smoothstep(.45,.6,ns(vP*.5+11.)));
  vec2 q=vec2(vP.x-uB.x,vP.y-uB.y-uB.w);float k=abs(q.x+.22*sin(vP.y*1.6))-.95;
  if(q.y>-.2&&k<.2){vec2 b=vec2(q.x*1.15+.5*mod(floor(q.y*1.5),2.),q.y*1.5),f=abs(fract(b)-.5);float j=max(f.x,f.y),a=fwidth(b.y)+.02;
   vec3 s=mix(vec3(1.,.88,.68),vec3(.90,.70,.47),step(.55,h2(floor(b)+4.))*.45);c=mix(c,mix(s,s*vec3(.80,.72,.66),smoothstep(.41-a,.41+a,j)),1.-smoothstep(-.04,.04,k));}`,
									sea: `  c=mix(c,uG[2],spots(vP,1.05,.34,.30));c=mix(c,vec3(1.),spots(vP+3.,.6,.16,.05));
  c=mix(c,c*vec3(.86,.80,.74),smoothstep(-.42,-.10,e));`,
									garden: `  /* raked gravel in rings around mossy stones, stepping stones to the door */
  {vec2 g=vP/5.2,i=floor(g),o=(i+.5+(vec2(h2(i),h2(i+4.))-.5)*.4)*5.2;float a=length(vP-o),x=fwidth(a)*3.4+.03;
   float on=smoothstep(.1,-.1,ns(vP*.42+7.)-.56);vec3 s=vec3(.93,.90,.86)*mix(.90,1.,smoothstep(.5-x,.5+x,abs(fract(a*1.7)-.5)*2.));
   c=mix(c,s,on);c=mix(c,vec3(.52,.55,.66),(1.-smoothstep(.40,.44,a))*step(.35,h2(i+9.)));}
  {vec2 q=vec2(vP.x-uB.x-.18*(mod(floor(vP.y*1.15),2.)-.5)*2.,(fract(vP.y*1.15)-.5)/1.15);float a=length(q*vec2(.8,1.25));c=mix(c,vec3(.72,.72,.82),(1.-smoothstep(.34,.38,a))*step(uB.y+uB.w,vP.y));}`
								}[kind] +
								`
  /* a lighter lip at the edge, the shade of the walls on the ground */
  c=mix(c,uG[1]*1.12,smoothstep(-.20-w,-.20,e)*.8);
  c*=mix(vec3(.60,.58,.80),vec3(1.),smoothstep(-.1,1.1,d));
  c*=uT;
 }else{
  /* the side of the island: the same shape again further along the line of sight */
  float s=1.;vec2 far=go*1.5;
  if(e<length(far)+.3){for(int k=1;k<8;k++){if(isle(vP+far*float(k)/7.)<0.){s=float(k-1)/7.;break;}}}
  if(s<1.){
   float t=s+(ns(vP*1.6)-.5)*.22;
   c=t<.18?uG[0]*vec3(.74,.78,.80):t<.55?vec3(.62,.40,.30):vec3(.47,.29,.29);` +
								(kind === "sea" ? "c=t<.3?vec3(.80,.74,.72):vec3(.58,.58,.74);" : "") +
								`
   c*=uT;
  }else{
   vec2 q=vP+go*` +
								(kind === "sea" ? "1.4" : "13.") +
								`;float y=gl_FragCoord.y/uH;` +
								(kind === "sea"
									? `
   /* the sea: rings of foam around the island, small waves further out */
   float o=isle(q),x=fwidth(o)+.01,f=0.;c=mix(uS[1],uS[0],smoothstep(.0,1.,y));
   c=mix(c,mix(uS[1],vec3(1.),.35),exp(-max(o,0.)*.55)*.75);
   for(int k=0;k<3;k++){float g=float(k),l=o-.25-g*1.05-.35*(ns(q*.8+g*7.)-.5);f=max(f,(1.-smoothstep(.09-g*.02,.09-g*.02+x,abs(l)))*(1.-g*.28)*step(.30+g*.1,ns(q*.9+g*3.)));}
   vec2 g=q/vec2(3.2,1.7);g.x+=.5*mod(floor(g.y),2.);vec2 i=floor(g),z=fract(g)-.5;float a=abs(z.y+.9*z.x*z.x-.05);f=max(f,(1.-smoothstep(.025,.025+fwidth(g.y),a))*step(abs(z.x),.30)*step(.55,h2(i))*.5*smoothstep(3.,5.,o));
   c=mix(c,mix(vec3(1.),uS[1],uK*.5),f*(1.-uK*.35));`
									: `
   /* the open sky below: a painted backdrop that turns a little with the look; clouds of two tones by day, stars at night (one picture made here, see backdrop) */
   c=mix(uS[1],uS[0],smoothstep(.05,1.,y));
   vec3 t3=texture2D(uD,gl_FragCoord.xy/uH*.86+uO).rgb;
   c=mix(c,mix(mix(uS[2],uS[1],.55),uS[2],t3.r),t3.g*mix(.95,.34,uK));
   c+=vec3(1.,.95,.80)*t3.b*uK*(1.-t3.g*.8);`) +
								`
  }
 }`) +
						`
 c+=(h2(gl_FragCoord.xy*.71)-.5)*.004;gl_FragColor=vec4(max(c,0.),1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`
				})
			);
		byHour(q => {
			if (rides) {
				["#18245e", "#3a4fa6", "#8794e0"].forEach((c, i) => sky3[i].set(c));
				u.uK.value = 1;
				far.copy(sky3[0]);
			} else {
				grass.forEach((c, i) => c.set(GROUND[HERE][i]));
				/* red light on pure green would be olive: in the evening the meadow stays fresh green, only its light places turn gold */
				if (part === "evening" && kind === "grass") {
					grass[1].lerp(tint.set("#ffe27a"), 0.3);
					grass[2].lerp(tint.set("#fff3d8"), 0.4);
				}
				tint.set(
					{
						morning: "#fff6ea",
						day: "#ffffff",
						evening: kind === "sea" ? "#ffe0d2" : "#f7f3dc",
						night: "#7f8ee0"
					}[part]
				);
				/* rooms where it is always night have their own colours for it already */
				if (always) tint.set("#a9adf0");
				/* above, below, clouds */
				(kind === "sea"
					? {
							morning: ["#7cc6ec", "#a6e0f2", "#ffffff"],
							day: ["#5db4ea", "#8fdcf2", "#ffffff"],
							evening: ["#6a6cc8", "#e58fae", "#ffd9b0"],
							night: ["#1f3578", "#35559f", "#6f88d2"]
						}
					: {
							morning: ["#8fd0fb", "#d3f1ee", "#ffffff"],
							day: ["#7cc8fa", "#c2efee", "#ffffff"],
							evening: ["#6d68cc", "#f0a6bd", "#ffd8c4"],
							night: ["#18245e", "#36509c", "#6f86d6"]
						})[part].forEach((c, i) => sky3[i].set(c));
				if (HERE === "night") sky3.forEach((c, i) => c.set(["#241f5c", "#4b3f96", "#8f7fd8"][i]));
				u.uK.value = q.stars > 0.5 ? 1 : 0;
				far.copy(sky3[0]);
			}
			if (scene.background?.isColor && !eyeOn) scene.background.copy(far);
		});
		m.rotation.x = -Math.PI / 2;
		m.position.y = rides ? -1.38 : -0.04;
		m.userData.noCast = 1;
		scene.add(m);
		const L = {
			v: 0,
			at: 0,
			/* does it ask for the next picture itself? */
			rides: quiet => rides && HQ && !REDUCED && !eyeOn && Quality.down < 4 && (quiet < 20e3 || L.v > 0.05),
			step: n => {
				m.visible = !eyeOn;
				scene.background.copy(eyeOn ? dark : far);
				u.uH.value = renderer.domElement.height;
				if (u.uD.value && !eyeOn)
					u.uO.value.set(
						controls.getAzimuthalAngle() * -0.45 + u.uX.value * 0.004,
						controls.getPolarAngle() * 0.35
					);
				if (!rides) return;
				const slow = Math.min(1, Math.max(0, (n - L.at) / 1000)),
					dt = Math.min(0.1, slow),
					go = L.rides(performance.now() - Draw.touched) && performance.now() - Draw.touched < 20e3;
				L.at = n;
				L.v += ((go ? 6.5 : 0) - L.v) * Math.min(1, slow * (go ? 0.8 : 1.3));
				if (!go && L.v < 0.05) L.v = 0;
				u.uX.value += L.v * dt;
			}
		};
		return L;
	}
	/* the town bends gently away from the centre of view, so far streets drop toward the horizon */
	BEND.uBend.value =
		CITY && !REDUCED
			? 0.0008
			: 0; /* one pair for the whole visit: the materials of the loaded files keep pointing at it */
	const bendY = (x, z) => {
		const dx = x - BEND.uBendC.value.x,
			dz = z - BEND.uBendC.value.y;
		return (dx * dx + dz * dz) * BEND.uBend.value;
	};
	street?.fill();
	/* large surfaces (ground, plazas, roads, big walls) get extra vertices so they bend as smoothly as what stands on them */
	if (BEND.uBend.value) {
		try {
			const {TessellateModifier} = await import("three/addons/modifiers/TessellateModifier.js");
			const tm = new TessellateModifier(3.5, 7),
				done = new Map();
			const all = [];
			scene.traverse(o => all.push(o));
			for (const o of all) {
				/* fine: a house brings enough corners of its own */
				if (
					!o.isMesh ||
					o.isInstancedMesh ||
					o.userData.sky ||
					o.userData.fine ||
					!o.geometry?.attributes?.position
				)
					continue;
				const g = o.geometry;
				if (!g.boundingBox) g.computeBoundingBox();
				const b = g.boundingBox,
					sc = o.getWorldScale(new THREE.Vector3());
				const span = Math.max(
					(b.max.x - b.min.x) * sc.x,
					(b.max.y - b.min.y) * sc.y,
					(b.max.z - b.min.z) * sc.z
				);
				if (span < 6 || g.attributes.position.count > 6000) continue;
				await slice();
				let ng = done.get(g);
				if (!ng) {
					const k = 3.5 / Math.max(sc.x, sc.y, sc.z);
					const t = new TessellateModifier(k, 8);
					ng = t.modify(g);
					done.set(g, ng);
				}
				o.geometry = ng;
			}
		} catch (e) {
			if (e === OVERTAKEN) throw e;
			console.warn("tessellate", e);
		}
	}
	await standOn();
	const single = await mergeStill(THREE, scene, MY ? my.fixed() : still, slice);
	if (MY) {
		/* the shade on the ground still needs the single shapes of the house (layer 1 is not drawn) */
		my.keep(single);
		single.length = 0;
	}
	toneAll();
	const land = landUnder();
	if (BEND.uBend.value)
		scene.traverse(o => {
			if (o.isMesh) [].concat(o.material).forEach(bend);
		});
	await slice();
	if (CITY) await town.learn();
	/* the last thing drawn and what is still to come */
	let raf0 = 0,
		lastDraw = -1e9,
		skipped = 0,
		must = false,
		owed = false,
		whys = new Set(),
		tagsOld = true,
		tagsAt = 0,
		trainMoves = false,
		followAt = 0,
		lifeAt = 0,
		haze = null,
		compiled = false;
	const view0 = new THREE.Matrix4();
	/* a frame for a reason. "first", "resize" and "restored" are drawn even behind a dialog, because the canvas would be empty */
	const MUST = new Set(["first", "resize", "restored"]),
		/* only something in the picture moves: the labels stay as they are */
		STILL = new Set(["life", "town", "train", "land", "air"]);
	const request = (why = "event") => {
		if (dead || !compiled) return;
		whys.add(why);
		if (MUST.has(why)) must = true;
		if (!STILL.has(why)) tagsOld = true;
		if (!raf0) raf0 = requestAnimationFrame(frame);
	};
	redraw = request;
	bin.push(() => {
		cancelAnimationFrame(raf0);
		clearTimeout(heartT);
	});
	const frame = n => {
		raf0 = 0;
		if (dead) return;
		if (!must && Draw.covered()) {
			owed = true;
			return;
		}
		/* at most 30 a second, also on 120 Hz screens */
		if (n - lastDraw < 28 && skipped < 3) {
			skipped++;
			raf0 = requestAnimationFrame(frame);
			return;
		}
		lastDraw = n;
		skipped = 0;
		must = owed = false;
		if (CITY) town.follow(Math.min(0.1, Math.max(0.001, (n - followAt) / 1000)));
		followAt = n;
		if (BEND.uBend.value) BEND.uBendC.value.set(controls.target.x, controls.target.z);
		if (CITY) {
			W.show?.(closeUp());
			trainStep();
			live?.(breathe(n), controls.target);
		} else if (!OUT) {
			live?.(breathe(n), controls.target);
			camera.updateMatrixWorld();
			const shadow = shade && renderer.shadowMap.enabled;
			/* the night train draws more pictures for its landscape than its people need */
			const due = land?.v && n - lifeAt > 120;
			if (due) lifeAt = n;
			if (shadow || drawnAll || due || !seenFrom.equals(camera.matrixWorld)) people(shadow);
		}
		if (MY) live?.(breathe(n), controls.target);
		walls();
		/* the haze begins behind the room, also when the camera stands further back to see all of it */
		if (!OUT && scene.fog) {
			const back = eyeOn ? 0 : Math.max(0, camera.position.distanceTo(controls.target) - 24);
			haze ??= [scene.fog.near, scene.fog.far];
			scene.fog.near = haze[0] + back;
			scene.fog.far = haze[1] + back * 1.4;
		}
		land?.step(n);
		skyFollow?.();
		Map3D.meTick?.();
		for (const g of eyeOnly) g.visible = eyeOn;
		draw();
		/* labels: only when the view or something in them changed, and once a second for the minutes */
		if (tagsOld || n - tagsAt > 1000 || !view0.equals(camera.matrixWorld)) {
			tagsOld = false;
			tagsAt = n;
			view0.copy(camera.matrixWorld);
			drawTags();
			if (CITY) drawMini();
		}
		Draw.log.n++;
		for (const w of whys) Draw.log.by[w] = (Draw.log.by[w] || 0) + 1;
		whys = new Set();
		if (Quality.watching()) requestAnimationFrame(m => Quality.sample(m - n, m));
		wakeUp();
	};
	/* the train stands still while nobody looks, and goes on from there */
	let trainOff = 0,
		trainHeld = null;
	const trainTime = () => ((trainHeld ?? performance.now()) - trainOff) / 1000,
		frustum = new THREE.Frustum(),
		fm = new THREE.Matrix4(),
		nearIt = new THREE.Sphere(new THREE.Vector3(), 4.5);
	/* leaves, birds, petals and smoke go on only while pictures are drawn: after a rest they move on from where they stood */
	let airT = 3,
		airAt = 0;
	const breathe = n => {
		airT += Math.min(0.3, Math.max(0, (n - airAt) / 1000));
		airAt = n;
		return REDUCED ? 3 : airT;
	};
	/* the train and the people in the streets go by the same clock */
	const trainStep = () => {
		trainMoves = false;
		if (!train || REDUCED) return;
		frustum.setFromProjectionMatrix(fm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
		trainMoves = !!street?.step(trainTime(), frustum);
		const x = train.cars[0][0].position.x;
		train.at(trainTime());
		if (trainMoves || train.cars[0][0].position.x === x) return;
		trainMoves = train.cars.some(([m]) => {
			nearIt.center.set(m.position.x, 1 - bendY(m.position.x, m.position.z), m.position.z);
			return frustum.intersectsSphere(nearIt);
		});
	};
	street?.news(true);
	/* what in this scene moves by itself: [ms until the next frame, reason]; no reason = only look again; null = nothing until something happens */
	const beat = () => {
		if (Draw.covered()) return null;
		const quiet = performance.now() - Draw.touched;
		/* at home smoke, leaves and fireflies move for a while after the last touch, then everything rests */
		if (MY && my.beat) return my.beat(quiet);
		if (MY) return live && HQ && Quality.down < 4 && !REDUCED && quiet < 15e3 ? [100, "air"] : null;
		if (CITY) {
			if (REDUCED || quiet > 60e3) return null;
			trainStep();
			if (quiet < 20e3 && HQ && Quality.down < 4 && (trainMoves || closeUp())) return [30, "town"];
			return trainMoves ? [100, "train"] : [500, ""];
		}
		if (land?.rides(quiet)) return [30, "land"];
		return LIFE ? [quiet < 10e3 ? 100 : 250, "life"] : [5000, "rest"];
	};
	let heartT = 0,
		heartAt = 0;
	/* another time of day has begun: new light, windows and sky, in the same scene. Looked at when one begins, when the page comes back and after every picture */
	let hourT = 0,
		built = townDay().toDateString();
	Map3D.hour = to => {
		if (dead) return part;
		/* a time of day that was asked for by name (tests) is shown as it is */
		const f = to || !OUT ? null : flowOf();
		to ||= partNow();
		/* the town wears the season of the day it was built on: after midnight it is built again, unless somebody is studying */
		if (CITY && townDay().toDateString() !== built && S.phase === "idle" && !Draw.covered()) {
			built = townDay().toDateString();
			setTimeout(() => dead || Map3D.lowPower?.());
		}
		clearTimeout(hourT);
		hourT = setTimeout(() => Map3D.hour?.(), OUT ? Math.min(nextPart(), 18e4) : Math.min(nextPart(), 36e5));
		if (to === part && String(f) === String(flow)) return part;
		part = to;
		flow = f;
		G4 = f ? flowRow(f) : GRADE[to];
		for (const f of hourly) f(G4);
		for (const m of toned.keys()) setTone(m);
		shade = true;
		request("hour");
		return part;
	};
	bin.push(() => clearTimeout(hourT));
	Map3D.hour();
	const wakeUp = () => {
		if (dead) return;
		if (partNow() !== part || (OUT && String(flowOf()) !== String(flow))) Map3D.hour();
		if (owed && !Draw.covered()) request("back");
		const b = beat(),
			n = performance.now();
		if (!b) {
			clearTimeout(heartT);
			heartT = 0;
			trainHeld ??= n;
			return;
		}
		if (trainHeld != null) {
			trainOff += n - trainHeld;
			trainHeld = null;
		}
		if (b[0] <= 30) {
			clearTimeout(heartT);
			heartT = 0;
			request(b[1]);
			return;
		}
		if (heartT && heartAt <= n + b[0]) return;
		clearTimeout(heartT);
		heartAt = n + b[0];
		heartT = setTimeout(() => {
			heartT = 0;
			if (dead || Draw.covered()) return;
			if (b[1] === "life" || b[1] === "rest") people();
			if (b[1]) request(b[1]);
			else wakeUp();
		}, b[0]);
	};
	Map3D.wake = wakeUp;
	Map3D.shade = () => {
		shade = true;
	};
	Map3D.restored = () => {
		shade = true;
		request("restored");
	};
	/* steps of the watchdog in Quality: shadows, glow, pixel ratio, breathing */
	Map3D.applyLevel = () => {
		if (!HQ) return;
		if (Quality.down > 0 && renderer.shadowMap.enabled) {
			renderer.shadowMap.enabled = false;
			scene.traverse(l => {
				if (l.isLight) l.castShadow = false;
			});
		}
		if (Quality.down > 1) host.post.glow.enabled = false;
		if (Quality.down > 2) fit();
		if (Quality.down > 3) LIFE = false;
		request("level");
	};
	/* the view from my own seat: eye height, drag to look around */
	/* a head with its hair, over the book: height of its middle, radius, the highest hair or hat above the middle, and how far before the seat it is */
	const HEAD = [1.26, 0.21, 0.24, -0.17];
	/* how far my own hat stands above my hair (goodShots measures it anew when I have changed) */
	let myHat = 0;
	/* a point in seat space (x right, z back) in the room */
	const seatAt = (s, lx, y, lz) => {
		const c = Math.cos(s.ry),
			sn = Math.sin(s.ry);
		return new THREE.Vector3(s.x + lx * c + lz * sn, y - SINK, s.z - lx * sn + lz * c);
	};
	/* the same for whoever sits there. Lenses and HEAD are measured at the long tables of the library (bz -0.62); at other tables chair, person and picture go with them */
	const meAt = (s, lx, y, lz) => seatAt(s, lx, y, lz + s.bz + 0.62);
	/* the things a lens can bump into or be blocked by: everything solid but the people. Also the single shapes that mergeStill put on the layer that is not drawn */
	let camSolids = null,
		camParts =
			[] /* repeated things that can stand in front of my body or hang before the lens (userData.lens): the partitions of the night room, the lamps of a string */,
		camOnes =
			[] /* each single one of them: [its mesh, its number, its box, how near to the lens it may come] */,
		camSmall =
			null; /* leaves and other small things: large in the picture when they hang right in front of the lens */
	const camRay = new THREE.Raycaster(),
		camPick = {key: null, a: null};
	camRay.layers.enableAll();
	let camLow = []; /* small things under those of camBoxes, like the pot of a plant */
	let camBoxes =
		[]; /* [thing, its box]: what can be left out of a picture when it hangs or stands right in front of the lens */
	const solids = () => {
		if (camSolids) return camSolids;
		camSolids = [];
		camSmall = [];
		camParts = [];
		camOnes = [];
		camBoxes = [];
		camLow = [];
		const v = new THREE.Vector3(),
			all = new Set(single);
		scene.traverse(o => all.add(o));
		all.forEach(o => {
			if (o.userData.lens) camParts.push(o);
			if (o.userData.lens && o.isInstancedMesh) camOnes.push(...LENS.ones(THREE, o, CLEAR));
			if (
				!o.isMesh ||
				o.userData.merged ||
				o.isInstancedMesh ||
				!o.visible ||
				o.material?.transparent ||
				!o.geometry?.attributes?.position
			)
				return;
			if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
			o.getWorldScale(v);
			const r = o.geometry.boundingSphere.radius * Math.max(v.x, v.y, v.z);
			if (r < 0.05) return;
			/* nobody of the people, nor my companion: it moves with my seat, and would be left out because of where it stood before */
			for (let p = o; p; p = p.parent) if (p === me3 || p === meSeat?.root || p === spr) return;
			const b = new THREE.Box3().setFromObject(o);
			const wide = Math.max(b.max.x - b.min.x, b.max.z - b.min.z);
			/* of a plant on the floor the dense middle counts, not the tips of its longest leaves */
			const leaves = o.userData.leaves && b.min.y < 0.75 && b.max.y > 0.9;
			if (leaves)
				b.expandByVector(new THREE.Vector3(b.min.x - b.max.x, 0, b.min.z - b.max.z).multiplyScalar(0.12));
			/* screen: a partition between two places, as long as it may be */
			if (leaves || o.userData.screen || (wide < 2.6 && b.max.y - b.min.y < 2.2 && b.max.y > 0.9))
				camBoxes.push([o, b]);
			else if (wide < 0.9 && b.max.y < 0.72) camLow.push([o, b]);
			if (r >= 0.35) camSolids.push(o);
			else camSmall.push([o, o.geometry.boundingSphere.center.clone().applyMatrix4(o.matrixWorld)]);
		});
		return camSolids;
	};
	/* the camera of a seat has a clear metre in front of it: a lamp globe, a plant, a chair or a partition nearer than that is not drawn in this picture, nor a plant
	   that stands between the lens and me, nor a big lamp that hangs a little further away. Walls, shelves, pillars, long tables, floors and what stands on my own desk
	   always stay */
	const CLEAR = 1,
		/* from the lens to my head, my shoulders and my hands: is this box in the way? */
		between = (pos, s) => {
			const mid = new THREE.Vector3(),
				lines = [
					[0, HEAD[0], HEAD[3]],
					[-0.2, 0.98, -0.12],
					[0.2, 0.98, -0.12],
					[-0.24, 0.86, -0.4],
					[0.24, 0.86, -0.4]
				].map(q => {
					const v = meAt(s, ...q).sub(pos),
						far = v.length() - 0.35;
					return [new THREE.Ray(pos, v.normalize()), far];
				});
			return (b, less = 0) =>
				lines.some(([ray, far]) => ray.intersectBox(b, mid) && mid.distanceTo(pos) < far + less);
		},
		/* what of camOnes a picture leaves out: right before the lens, or between it and me (the one on my own table is close to my hands) */
		onesOut = (pos, s) => {
			solids();
			const cut = between(pos, s);
			return camOnes.filter(([, , b, near]) => b.distanceToPoint(pos) < near || cut(b, 0.3));
		},
		nearLens = (pos, s) => {
			solids();
			const desk = meAt(s, 0, 0.9, -0.55),
				cut = between(pos, s),
				out = camBoxes.filter(([o, b]) => {
					/* a tall plant whose leaves only reach over my desk is not a thing on it */
					if (b.distanceToPoint(desk) < 0.45 && !(o.userData.leaves && b.min.y < 0.75))
						return (
							!!o.userData.yields && cut(b.clone().expandByScalar(0.12))
						); /* flowers, also beside my hands: they cover an arm or the book */
					const d = b.distanceToPoint(pos);
					if (d < CLEAR) return true;
					/* a plant on the floor */
					if (b.min.y < 0.75 && b.max.y > 1.1 && b.max.x - b.min.x < 1.6 && d < 1.8) return true;
					if (b.min.y > 1.3 && d < 2.6 && (b.max.x - b.min.x) / d > 0.17) return true;
					return cut(b);
				}),
				set = new Set(out.map(q => q[0]));
			/* a lamp goes as a whole: shade, bulb and cord */
			const lamps = out.filter(q => q[1].min.y > 1.3).map(q => q[1].clone().expandByScalar(0.06));
			for (const [o, b] of camBoxes)
				if (
					b.min.y > 1.3 &&
					lamps.some(
						c =>
							c.intersectsBox(b) &&
							Math.hypot(c.min.x + c.max.x - b.min.x - b.max.x, c.min.z + c.max.z - b.min.z - b.max.z) < 0.5
					)
				)
					set.add(o);
			for (const [o, b] of camLow)
				if (
					out.some(
						([, c]) =>
							c.intersectsBox(b) &&
							Math.hypot(c.min.x + c.max.x - b.min.x - b.max.x, c.min.z + c.max.z - b.min.z - b.max.z) < 0.7
					)
				)
					set.add(o);
			return set;
		},
		veiled = {key: "", back: [], set: new Set()},
		unveil = () => {
			for (const f of veiled.back) f();
			if (veiled.back.length) shade = true;
			veiled.back = [];
			veiled.set = new Set();
			veiled.key = "";
		},
		veil = (pos, s) => {
			const key = P.seat + "|" + pos.toArray().map(v => v.toFixed(1));
			if (veiled.key === key) return;
			unveil();
			veiled.key = key;
			veiled.set = nearLens(pos, s);
			for (const o of veiled.set) {
				const q = o.userData.part;
				if (q) {
					const [big, from, n] = q,
						ix = big.geometry.index,
						was = ix.array.slice(from, from + n),
						up = () => {
							ix.addUpdateRange(from, n);
							ix.needsUpdate = true;
						};
					ix.array.fill(ix.array[from], from, from + n);
					up();
					veiled.back.push(() => {
						ix.array.set(was, from);
						up();
					});
				} else {
					o.visible = false;
					veiled.back.push(() => (o.visible = true));
				}
			}
			/* one shape many times: partitions, lamps of a string */
			for (const [im, i] of onesOut(pos, s)) {
				const was = new THREE.Matrix4();
				im.getMatrixAt(i, was);
				im.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0));
				im.instanceMatrix.needsUpdate = true;
				veiled.back.push(() => {
					im.setMatrixAt(i, was);
					im.instanceMatrix.needsUpdate = true;
				});
			}
			if (veiled.back.length) shade = true;
		};
	const UP = new THREE.Vector3(0, 1, 0);
	/* nothing solid between the lens and the person, right beside or in front of the lens, and the lens inside the room */
	const lensFree = (v, tg, skip) => {
		const m = 0.25,
			list = skip?.size ? solids().filter(o => !skip.has(o)) : solids(),
			/* the lens may hover over the sea and look in over the rail: a round wall is only seen from inside */
			far = Math.hypot(v.x, v.z) - round,
			out = round && far > 0;
		if (
			round
				? Math.abs(far) < m || far > 1.6
				: Math.abs(v.x) > lim[0] + 1 - m || Math.abs(v.z) > lim[1] + 1 - m
		)
			return false;
		const d = v.clone().sub(tg),
			L = d.length();
		camRay.near = 0;
		d.normalize();
		const f = d.clone().negate();
		camRay.set(out ? v : tg, out ? f : d);
		camRay.far = L;
		if (camRay.intersectObjects(list, false).length) return false;
		const r = new THREE.Vector3().crossVectors(f, UP).normalize();
		camRay.far = 0.6;
		for (const k of [-0.75, -0.4, 0.4, 0.75]) {
			camRay.set(v, f.clone().addScaledVector(r, k).normalize());
			if (camRay.intersectObjects(list, false).length) return false;
		}
		camRay.set(v, f.clone().addScaledVector(UP, -0.5).normalize());
		return !camRay.intersectObjects(list, false).length;
	};
	/* upright phones: less, the clock stands where the face across the table would be */
	const eyeDip = () => (stage.clientWidth < stage.clientHeight && !$("fview").hidden ? 0.1 : 0.22);
	const farBy = k => (k === "front" && stage.clientWidth < 560 ? 0.96 : 1);
	const onScreen = v => {
		const p = v.clone().project(camera);
		return [((p.x + 1) / 2) * stage.clientWidth, ((1 - p.y) / 2) * stage.clientHeight, p.z];
	};
	const headOf = q => {
		const c = meAt(q, 0, HEAD[0], HEAD[3]),
			d = c.distanceTo(camera.position),
			[x, y, z] = onScreen(c),
			/* the edge of a wide picture draws everything larger than its middle */
			mid = Math.max(0.3, -c.applyMatrix4(camera.matrixWorldInverse).z / d);
		return {
			x: z > 1 ? -1e6 : x,
			y,
			d,
			r: ((HEAD[1] / d / Math.tan((camera.fov * Math.PI) / 360)) * stage.clientHeight) / 2 / mid ** 1.5
		};
	};
	/* the seats whose people step out of a picture that shows me from outside: who sits between the lens and me, whose face would look out half from behind my head, and whom the
	   edge of the screen would cut through the face. For the camera as it stands now */
	const stepAside = s => {
		const out = new Set(),
			pos = camera.position,
			w = stage.clientWidth,
			dMe = Math.hypot(s.x - pos.x, s.z - pos.z),
			me = headOf(s);
		SEATS.forEach((q, i) => {
			if (q === s) return;
			const d = Math.hypot(q.x - pos.x, q.z - pos.z),
				h = headOf(q);
			if (
				d < Math.max(1.6, dMe - 0.15) ||
				h.r > me.r * 1.15 ||
				(h.d < 7.5 &&
					((h.d > me.d && Math.hypot(h.x - me.x, h.y - me.y) < me.r + h.r * 0.45) ||
						(h.x > -h.r * 1.2 && h.x < h.r * 1.4) ||
						(h.x > w - h.r * 1.4 && h.x < w + h.r * 1.2)))
			)
				out.add(i);
		});
		return out;
	};
	let aside = new Set(),
		asideFor = "";
	/* rooms without a roof: nothing behind the things is the sky, not a dark corner */
	const SKY = new Set(["roof", "green", "obs"]);
	/* partitions and shelves in front of my own shoulders, chest, face and hands: how many of these points they hide */
	const hiddenBy = (s, pos, list) => {
		const gone = onesOut(pos, s),
			all = list.concat(camParts);
		return [
			[-0.2, 0.93, -0.05],
			[0.2, 0.93, -0.05],
			[0, 0.86, -0.15],
			[0, 1.08, -0.28],
			[0, 0.84, -0.57]
		].filter(q => {
			const v = meAt(s, ...q).sub(pos);
			camRay.near = 0;
			camRay.far = v.length() - 0.05;
			camRay.set(pos, v.normalize());
			return camRay
				.intersectObjects(all, false)
				.some(h => !gone.some(([im, i]) => im === h.object && i === h.instanceId));
		}).length;
	};
	/* what a shot shows of the part of the picture that stays free beside the clock: other people (n; f of them with their face), the share of rays that end at a wall or
	   a chair close by or at the back of my own head (wall), and at a window or the sky (open) */
	const rateShot = (s, L) => {
		const at = L.k === "eye" ? seatAt : meAt,
			tg = at(s, ...L.t),
			R = freeRect(),
			w = stage.clientWidth,
			h = stage.clientHeight;
		let pos = at(s, ...L.c),
			skip = new Set(),
			zoom = 1,
			tight = 0;
		lean = [0, 0];
		camera.fov = fovOf(L.k);
		const aim = p => {
			camera.position.copy(p);
			camera.lookAt(tg);
			offCentre();
			camera.updateProjectionMatrix();
			camera.updateMatrixWorld();
		};
		if (L.k === "eye") aim(pos);
		else {
			/* as near as the free part of the picture allows: all of my head below the clock, my book above the buttons. Further away or nearer where something is in the way */
			let best = null;
			for (const z of [1, 1.12, 1.25, 1.4, 1.55, 0.86, 0.74]) {
				if (best && z < 1) break;
				const p = at(s, ...L.c)
						.sub(tg)
						.multiplyScalar(farBy(L.k) * z)
						.add(tg),
					/* what veil() will leave out */
					no = nearLens(p, s);
				if (!lensFree(p, tg, no)) {
					if (best) break;
					continue;
				}
				aim(p);
				/* a hat stands on a head that is bent over the book: 12 points of air below the line of the number of people (on a low screen freeRect leaves no room for that line) */
				const m = headOf(s),
					hair = m.y - (m.r * HEAD[2]) / HEAD[1],
					top =
						myHat > 0.015
							? Math.min(
									hair,
									onScreen(
										meAt(s, 0, HEAD[0] + 0.94 * (HEAD[2] + myHat), HEAD[3] - 0.34 * (HEAD[2] + myHat))
									)[1] - (h < 620 ? 44 : 12)
								)
							: hair,
					low = onScreen(seatAt(s, 0, 0.78, s.bz))[1],
					over = (Math.max(low, m.y + m.r) - top) / (R.y1 - R.y0);
				if (!best || over < best.over) best = {p, no, z, top, low: Math.max(low, m.y + m.r), over};
				if (over <= 1) break;
			}
			if (!best) return null;
			pos = best.p;
			skip = best.no;
			zoom = best.z;
			tight = Math.max(0, best.over - 1);
			/* in the middle of the free part; when it is too small my hair still keeps clear of the clock */
			const mid = (R.y0 + R.y1 - best.top - best.low) / 2;
			lean = [0, Math.max(mid, R.y0 - best.top) / h];
			aim(pos);
			/* a step to the side, when that brings a neighbour wholly into the picture whom the edge would cut */
			const m = headOf(s),
				near = SEATS.filter((q, i) => q !== s && occ[i])
					.map(headOf)
					.filter(q => q.d < 7.5 && q.d > m.d - 0.15),
				cut = ({x, r}) => (x > -r * 1.2 && x < r * 1.4) || (x > w - r * 1.4 && x < w + r * 1.2),
				worth = x =>
					near.reduce((a, q) => {
						const t = {...q, x: q.x + x};
						return a + (cut(t) ? -0.6 : t.x > 0 && t.x < w && Math.abs(t.x - m.x - x) > m.r ? 1 : 0);
					}, 0) -
					(Math.abs(x) / w) * 3;
			let dx = 0;
			for (const q of near) {
				const e = q.r * 1.4 + 4,
					x = q.x < e ? e - q.x : q.x > w - e ? w - e - q.x : 0;
				if (
					Math.abs(x) < w * (w < 560 ? 0.07 : 0.2) &&
					m.x + x > m.r * 1.5 &&
					m.x + x < w - m.r * 1.5 &&
					worth(x) > worth(dx)
				)
					dx = x;
			}
			if (dx) {
				lean[0] = dx / w;
				aim(pos);
			}
		}
		const off = L.k === "eye" ? new Set() : stepAside(s);
		const list = solids().filter(o => !skip.has(o)),
			all = list.concat(camSmall.filter(x => x[1].distanceTo(pos) < 2.4 && !skip.has(x[0])).map(x => x[0])),
			ndc = (x, y) => new THREE.Vector2((x / w) * 2 - 1, 1 - (y / h) * 2),
			head = q => meAt(q, 0, HEAD[0], HEAD[3]),
			dMe = Math.hypot(s.x - pos.x, s.z - pos.z),
			ux = (s.x - pos.x) / (dMe || 1),
			uz = (s.z - pos.z) / (dMe || 1),
			/* the same people people() leaves out of such a picture */
			gone = i =>
				L.k === "eye"
					? Math.hypot(SEATS[i].x - pos.x, SEATS[i].z - pos.z) <
						(Math.cos(SEATS[i].ry - s.ry) > 0.5 ? 2.6 : 1.5)
					: off.has(i),
			myHead = new THREE.Sphere(head(s), HEAD[1]),
			others = SEATS.map((q, i) => i)
				.filter(i => i !== SEATS.indexOf(s) && occ[i] && !gone(i))
				.map(i => SEATS[i]),
			hit = new THREE.Vector3(),
			nor = new THREE.Vector3(),
			nm = new THREE.Matrix3();
		let n = 0,
			f = 0,
			big = 0,
			wall = 0,
			open = 0,
			none = 0,
			N = 0;
		for (const q of others) {
			const c = head(q),
				d = c.distanceTo(pos),
				p = c.clone().project(camera),
				x = ((p.x + 1) / 2) * w,
				y = ((1 - p.y) / 2) * h;
			if (d > 8 || p.z > 1 || x < R.x0 - 4 || x > R.x1 + 4 || y < R.y0 || y > R.y1) continue;
			camRay.set(pos, c.clone().sub(pos).normalize());
			camRay.far = d - 0.3;
			if (L.k !== "eye" && dMe < d && camRay.ray.intersectSphere(myHead, hit)) continue;
			if (camRay.intersectObjects(list, false).length) continue;
			/* hidden behind somebody else */
			if (
				others.some(
					o =>
						o !== q &&
						camRay.ray.intersectSphere(new THREE.Sphere(head(o), 0.16), hit) &&
						hit.distanceTo(pos) < d - 0.4
				)
			)
				continue;
			n++;
			/* one face that fills most of the free part */
			if (
				((2 * HEAD[1]) / d / Math.tan((camera.fov * Math.PI) / 360) / 2) * h >
				(w < 560 ? 0.66 : 0.5) * Math.min(R.x1 - R.x0, R.y1 - R.y0)
			)
				big = 1;
			/* a person looks along -z of the seat */
			if ((pos.x - q.x) * -Math.sin(q.ry) + (pos.z - q.z) * -Math.cos(q.ry) > 0.1 * d) f++;
		}
		const behind = -ux * -Math.sin(s.ry) - uz * -Math.cos(s.ry) < -0.2;
		for (let a = 0; a < 8; a++)
			for (let b = 0; b < 8; b++) {
				N++;
				camRay.setFromCamera(
					ndc(R.x0 + ((a + 0.5) / 8) * (R.x1 - R.x0), R.y0 + ((b + 0.5) / 8) * (R.y1 - R.y0)),
					camera
				);
				camRay.near = 0;
				camRay.far = 60;
				const g = camRay.intersectObjects(all, false)[0],
					dg = g ? g.distance : 60;
				if (L.k !== "eye" && camRay.ray.intersectSphere(myHead, hit) && hit.distanceTo(pos) < dg) {
					if (behind) wall++;
					continue;
				}
				if (g ? g.object.material.isMeshBasicMaterial && !g.object.userData.back && dg > 1.5 : SKY.has(P.map))
					open++;
				else if (!g) none++;
				if (!g || g.object.material.isMeshBasicMaterial) continue;
				nor.copy(g.face.normal).applyMatrix3(nm.getNormalMatrix(g.object.matrixWorld)).normalize();
				/* close by, a wall, or a plant or shelf that stands higher than the tables in front of me */
				if (
					dg < 1.1 ||
					(dg < 2.8 && Math.abs(nor.y) < 0.6) ||
					(L.k !== "eye" && dg < dMe * 0.85 && g.point.y > 1)
				)
					wall++;
			}
		wall /= N;
		open /= N;
		none /= N;
		/* how much of the whole picture the back of my own head takes */
		const share =
			behind && L.k !== "eye"
				? (Math.PI *
						Math.pow(
							(HEAD[2] / head(s).distanceTo(pos) / Math.tan((camera.fov * Math.PI) / 360) / 2) * h,
							2
						)) /
					(w * h)
				: 0;
		const hid = L.k === "eye" ? 0 : hiddenBy(s, pos, all);
		return {
			...L,
			zoom,
			lean,
			big,
			hid,
			n,
			f,
			wall,
			open,
			none,
			share,
			/* my own face first (LENS.LOOKS), then people, faces, a window; a wall, a giant face, a partition before me or the end of the built
			   world takes away */
			mark:
				Math.min(4, n) +
				Math.min(3, f) * 0.7 +
				Math.min(1, open / 0.12) +
				(L.like || 0) -
				tight * 6 -
				/* pushed nearer than it was meant to be: my head fills the picture and the book leaves it */
				Math.max(0, 0.9 - zoom) * 10 -
				none * 4 -
				hid * 1.7 -
				big * 2 -
				wall * 6
		};
	};
	/* two lenses that see me from nearly the same side (within 30 degrees) make the same picture */
	const alike = (a, b) => {
		if (a.k === "eye" || b.k === "eye") return a.k === b.k;
		const d = Math.abs(Math.atan2(a.c[0], a.c[2]) - Math.atan2(b.c[0], b.c[2]));
		return Math.min(d, 2 * Math.PI - d) < 0.52;
	};
	/* a shot fits one seat, one size of the picture and one hat */
	const shotKey = () =>
			[
				P.seat,
				Math.round(stage.clientWidth / 40),
				Math.round(stage.clientHeight / 60),
				myHat.toFixed(2)
			].join("|"),
		/* trying shots moves the camera: afterwards it goes back to where it was */
		putBack = () => {
			const was = [camera.position.clone(), camera.quaternion.clone(), camera.fov];
			return () => {
				camera.position.copy(was[0]);
				camera.quaternion.copy(was[1]);
				camera.fov = was[2];
				offCentre(0);
			};
		};
	/* the good shots of a seat, best first: my face, or other people or a window in view, never more than 40 % wall, no face that fills the picture, my own body in sight.
	   Three that really are different */
	const goodShots = () => {
		myHat = V2 && !MY ? CH.tallOf(V2, myLook(CH)) : 0;
		const s = SEATS[P.seat],
			key = shotKey(),
			flat = stage.clientWidth > stage.clientHeight;
		if (!s || cam !== "auto" || good.key === key) return;
		/* on a page the room has no size: the shots stay as they are */
		if (!stage.clientWidth && good.list.length) return;
		const back = putBack();
		/* only the size has changed (the address line of the browser came or went) while a session runs: the same shot, fitted to the new size */
		if (
			!good.anew &&
			good.list.length &&
			good.seat === P.seat &&
			good.flat === flat &&
			!["idle", "break"].includes(S.phase)
		) {
			good.list = good.list.map(L => rateShot(s, L) || L);
			good.key = key;
			back();
			return;
		}
		const all = [...LENS.LOOKS, {k: "eye", c: [0, 1.42, 0.32], t: [0, 1.42 - eyeDip(), -0.68]}]
				.map(L => rateShot(s, L))
				.filter(Boolean)
				.sort((a, b) => b.mark - a.mark),
			ok = all.filter(
				x =>
					x.wall <= 0.4 &&
					!x.big &&
					x.hid < 2 &&
					x.share <= 0.15 &&
					(x.k === "front" || x.n > 0 || x.open >= 0.08)
			);
		good = {
			key,
			all,
			seat: P.seat,
			flat,
			list: ok.length
				? ok.reduce((l, x) => (l.length < 3 && !l.some(y => alike(x, y)) ? [...l, x] : l), [])
				: all.filter(x => x.wall <= 0.4).slice(0, 1)
		};
		ai = 0;
		back();
	};
	/* 正面 where the usual place has no room (a bar at a window, a booth): the best picture from the front that 自動 knows, else null */
	const faceShot = () => {
		const s = SEATS[P.seat],
			key = shotKey() + $("fview").hidden;
		if (!s || lone || !stage.clientWidth) return null;
		if (facing.key === key) return facing.L;
		const back = putBack(),
			[c, t] = LENS.SHOTS.front,
			tg = meAt(s, ...t),
			off = meAt(s, ...c)
				.sub(tg)
				.multiplyScalar(farBy("front")),
			/* eyeCam may still turn it a little */
			room = [0, 0.5, -0.5].some(a => lensFree(off.clone().applyAxisAngle(UP, a).add(tg), tg));
		/* here my face counts twice, the company half */
		facing = {
			key,
			L: room
				? null
				: LENS.LOOKS.filter(L => L.k === "front")
						.map(L => rateShot(s, L))
						.filter(x => x && x.hid < 2 && !x.big)
						.sort((a, b) => b.mark + b.like - a.mark - a.like)[0] || null
		};
		back();
		return facing.L;
	};
	let facing = {key: "", L: null};
	/* the picture that is fitted to this seat; null: a fixed place in seat space (LENS.SHOTS) */
	const fitted = () => (cam === "auto" ? autoShot() : cam === "front" ? faceShot() : null);
	/* where the camera of my seat stands, in seat space */
	const shotAt = () => {
		goodShots();
		return (
			fitted()?.c || Object.assign({}, LENS.SHOTS, LENS.ROOM_SHOTS[P.map])[shot()]?.[0] || [0, 1.42, 0.32]
		);
	};
	/* the part of the picture that stays free beside the clock (#fview) of a session: the shot is aimed at its middle. {x0, x1, y0, y1} in points */
	const freeRect = () => {
		const w = stage.clientWidth,
			h = stage.clientHeight,
			e = $("fview").hidden ? null : $("fview").getBoundingClientRect(),
			st = stage.getBoundingClientRect(),
			/* above the bar and the buttons of the session. A number and not the buttons themselves: they come and go, the picture stands still */
			low = h - (w < 600 ? 150 : 118);
		if (!e || !e.width) return {x0: 0, x1: w, y0: h * 0.12, y1: low, w, h};
		const side = e.height > h * 0.8;
		return side
			? {x0: Math.min(w * 0.45, e.right - st.left - 60), x1: w, y0: 0, y1: h, w, h}
			: {
					x0: 0,
					x1: w,
					y0: Math.min(
						h * 0.56,
						$("fview").querySelector(".fv-plate").getBoundingClientRect().bottom -
							st.top +
							/* room for the line under the clock (画面に触ると…), where the screen is high enough for it */
							(h < 620 ? 8 : 40)
					),
					y1: low,
					w,
					h
				};
	};
	/* lean: how far the shot is moved besides, as a part of the width and the height (rateShot).
	   moves the picture so that its middle lies in the middle of the free part; k: how much of the way (0 to 1) from the place it had (from) */
	let shifted = [0, 0],
		lean = [0, 0];
	const offCentre = (k = 1, from = shifted) => {
		const R = freeRect(),
			to = ($("fview").hidden ? [0, 0] : [(R.w - R.x0 - R.x1) / 2, (R.h - R.y0 - R.y1) / 2]).map(
				(x, i) => x - lean[i] * (i ? R.h : R.w)
			),
			at = to.map((x, i) => from[i] + (x - from[i]) * k);
		if (at[0] || at[1]) camera.setViewOffset(R.w, R.h, at[0], at[1], R.w, R.h);
		else camera.clearViewOffset();
		return at;
	};
	/* the camera of a picture of only me: from the front, as near to the side as the room allows. swing: how far it may go round me to both sides */
	const standAt = (far, swing) => {
		const s = SEATS[P.seat],
			free = (pos, tg) => lensFree(pos, tg, nearLens(pos, s));
		let best = null;
		/* low and nearly straight first; on the side where the 灯り精 does not stand before me */
		const list = LENS.LOOKS.filter(L => L.k === "front").sort(
			(a, b) => (a.c[1] > 1.7) - (b.c[1] > 1.7) || Math.abs(a.c[0]) - Math.abs(b.c[0]) || a.c[0] - b.c[0]
		);
		for (const {c, t: to} of list) {
			const tg = meAt(s, ...to),
				off = meAt(s, ...c)
					.sub(tg)
					.multiplyScalar(far),
				pos = off.clone().add(tg);
			if (!free(pos, tg)) continue;
			const skip = nearLens(pos, s),
				hid = hiddenBy(
					s,
					pos,
					solids().filter(o => !skip.has(o))
				);
			if (!best || hid < best.hid) best = {tg, off, hid, a: 0, b: 0, left: c[0] < 0};
			if (!hid) break;
		}
		/* boxed in: from above the table, as eyeCam does */
		best ||= {
			tg: meAt(s, 0, 1.02, 0),
			off: meAt(s, 0.2, 1.13, -1.38 * far).sub(meAt(s, 0, 0, 0)),
			a: 0,
			b: 0
		};
		if (swing)
			for (const [side, way] of [
				["a", -1],
				["b", 1]
			])
				for (let x = 0.05; x <= swing; x += 0.05) {
					const pos = best.off
						.clone()
						.applyAxisAngle(UP, x * way)
						.add(best.tg);
					/* never behind my shoulder */
					if (!free(pos, best.tg) || (pos.x - s.x) * -Math.sin(s.ry) + (pos.z - s.z) * -Math.cos(s.ry) < 0.5)
						break;
					best[side] = x * way;
				}
		return best;
	};
	const standCam = () => {
		const {tg, off, a, b, t0} = stand,
			mid = (a + b) / 2,
			half = (b - a) / 2,
			/* once there and back in 50 seconds, beginning where the picture is best */
			turn =
				half && !REDUCED
					? mid + half * Math.sin(Math.asin(-mid / half) + ((performance.now() - t0) / 50e3) * 2 * Math.PI)
					: 0,
			pos = off.clone().applyAxisAngle(UP, turn).add(tg);
		glide = null;
		shifted = [0, 0];
		camera.clearViewOffset();
		camera.position.copy(pos);
		camera.lookAt(tg);
		camera.userData.tg = tg;
		/* a phone held sideways: the time stands on the left, so I sit a little to the right */
		const w = stage.clientWidth,
			h = stage.clientHeight;
		if (lone === "film" && h < 500 && w > h) camera.setViewOffset(w, h, -0.14 * w, 0, w, h);
		veil(pos, SEATS[P.seat]);
	};
	/* one picture of me at my desk, happy, from the front, as a canvas of w × h (js/share.js); null where nobody sits. The view of the student is the same as before when it is done */
	Map3D.photo = (w, h) => {
		if (dead || OUT || !compiled || lone || !SEATS[P.seat] || renderer.getContext().isContextLost())
			return null;
		const was = {eyeOn, cam, near: camera.near, p: camera.position.clone(), q: camera.quaternion.clone()},
			fog = scene.fog,
			clip = renderer.clippingPlanes,
			out = document.createElement("canvas");
		out.width = w;
		out.height = h;
		try {
			lone = "pic";
			eyeOn = true;
			cam = "front";
			stand = standAt(1.12, 0);
			unveil();
			renderer.clippingPlanes = [];
			if (planOn) scene.fog = saved.fog;
			camera.near = 0.08;
			renderer.setPixelRatio(1);
			renderer.setSize(w, h, false);
			composer?.setSize(w, h);
			if (composer) {
				host.post.smooth(4);
				host.post.gp.enabled = false;
			}
			Map3D.update();
			camera.aspect = w / h;
			camera.fov = 46;
			standCam();
			camera.updateProjectionMatrix();
			people(true);
			walls();
			for (const g of eyeOnly) g.visible = true;
			skyFollow?.();
			shade = true;
			draw();
			out.getContext("2d").drawImage(renderer.domElement, 0, 0, w, h);
		} finally {
			lone = "";
			stand = null;
			({eyeOn, cam} = was);
			unveil();
			camera.near = was.near;
			renderer.clippingPlanes = clip;
			scene.fog = fog;
			if (composer) host.post.gp.enabled = retro;
			camera.position.copy(was.p);
			camera.quaternion.copy(was.q);
			sized = "";
			shade = true;
			fit();
			Map3D.update();
			request("resize");
			Quality.fresh();
		}
		return out;
	};
	/* さつえいモード: true when it runs. The seat stays, the timer is not touched */
	let filmed = null;
	Map3D.film = on => {
		if (!on) {
			if (!filmed) return false;
			lone = "";
			stand = null;
			unveil();
			cam = filmed.cam;
			good.key = "";
			if (!filmed.eyeOn) Map3D.setEye(false);
			filmed = null;
			fit();
			Map3D.update();
			request();
			return false;
		}
		if (dead || OUT || !compiled || filmed || !SEATS[P.seat]) return false;
		filmed = {eyeOn, cam};
		cam = "front";
		stand = {...standAt(stage.clientWidth < 560 ? 1.45 : 1.3, 1), t0: performance.now()};
		lone = "film";
		if (eyeOn) fit();
		else Map3D.setEye(true);
		Map3D.update();
		request();
		const run = () => {
			if (dead || !filmed) return;
			if (!SEATS[P.seat]) return void Map3D.film(false);
			if (!Draw.covered()) {
				standCam();
				request("film");
			}
			requestAnimationFrame(run);
		};
		if (!REDUCED) requestAnimationFrame(run);
		return true;
	};
	const eyeCam = () => {
		const s = SEATS[P.seat];
		if (!s) return;
		if (lone) return standCam();
		goodShots();
		const at = (...a) => meAt(s, ...a),
			L = fitted(),
			sh = shot(),
			SH = Object.assign({}, LENS.SHOTS, LENS.ROOM_SHOTS[P.map] || {});
		let pos, tg;
		if (L && L.k !== "eye") {
			tg = at(...L.t);
			pos = at(...L.c)
				.sub(tg)
				.multiplyScalar(farBy(L.k) * L.zoom)
				.applyAxisAngle(UP, yaw * 0.6);
			pos.y += (pitch + 0.16) * -1.2;
			pos.add(tg);
			pos.y = Math.max(0.6, pos.y);
		} else if (sh !== "eye" && SH[sh]) {
			const [cp, tp] = SH[sh];
			tg = at(...tp);
			const off = at(...cp).sub(tg),
				FAR = farBy(sh);
			off.multiplyScalar(FAR);
			off.applyAxisAngle(UP, yaw * 0.6);
			off.y += pitch * -1.2 - 0.19;
			/* a wall right behind the shot would push the camera into the face, and nothing solid (desks, shelves, walls) may stand between the camera and the person:
			   swing around the person until it fits; the choice is kept per seat and shot */
			const m = 0.25,
				Y = UP,
				key = P.seat + "|" + sh + "|" + yaw.toFixed(2) + "|" + pitch.toFixed(2),
				clear = v => lensFree(v, tg);
			/* stay in front of the person (never swing behind): try angles within ±85°, then come closer */
			/* never come much closer than the shot (that filled the screen with hair): swing around, then rise above the obstacle */
			if (camPick.key !== key) {
				camPick.key = key;
				camPick.a = 0;
				camPick.k = 1;
				camPick.up = 0;
				camPick.top = false;
				let found = false;
				out: for (const up of [0, 0.35, 0.7, 1.1])
					for (const k of [1, 0.85, 0.7])
						for (const a of [0, 0.5, -0.5, 1, -1, 1.45, -1.45]) {
							if (
								clear(
									off
										.clone()
										.multiplyScalar(k)
										.applyAxisAngle(Y, a)
										.add(tg)
										.add(new THREE.Vector3(0, up, 0))
								)
							) {
								camPick.a = a;
								camPick.k = k;
								camPick.up = up;
								found = true;
								break out;
							}
						}
				/* boxed in (booths, shelves on every side): look down at the face from above the table instead of sitting inside a wall */
				if (!found) camPick.top = true;
			}
			if (camPick.top) {
				pos = at(0.2, 2.15, -1.38 * FAR);
				tg = at(0, 1.02, 0);
			} else {
				pos = off.clone().multiplyScalar(camPick.k).applyAxisAngle(Y, camPick.a).add(tg);
				pos.y += camPick.up;
			}
			if (!pos) {
				pos = off.clone().add(tg);
				pos.x = Math.max(-lim[0] - 1 + m, Math.min(lim[0] + 1 - m, pos.x));
				pos.z = Math.max(-lim[1] - 1 + m, Math.min(lim[1] + 1 - m, pos.z));
			}
		} else {
			const a = s.ry + yaw,
				pt = pitch - eyeDip(); /* my eyes: tilted down a little so the desk and notebook are in view */
			pos = seatAt(s, 0, 1.42, 0.32);
			tg = new THREE.Vector3(
				pos.x - Math.sin(a) * Math.cos(pt),
				pos.y + Math.sin(pt),
				pos.z - Math.cos(a) * Math.cos(pt)
			);
		}
		lean = L?.lean || [0, 0];
		if (sh === "eye") unveil();
		else {
			veil(pos, s);
			/* who steps out of this picture, looked at once from where the camera will rest; turning the view with a finger changes nobody */
			const k = [
				P.seat,
				sh,
				...pos.toArray().map(v => v.toFixed(1)),
				...lean.map(v => v.toFixed(2)),
				stage.clientWidth,
				stage.clientHeight,
				$("fview").hidden
			].join();
			if (asideFor !== k && !yaw && pitch === -0.16) {
				const was = [camera.position.clone(), camera.quaternion.clone()];
				asideFor = k;
				camera.position.copy(pos);
				camera.lookAt(tg);
				camera.fov = fovOf(sh);
				offCentre();
				camera.updateProjectionMatrix();
				camera.updateMatrixWorld();
				aside = stepAside(s);
				camera.position.copy(was[0]);
				camera.quaternion.copy(was[1]);
			}
		}
		/* auto: ease from the previous shot to this one */
		if (glide) {
			const k = Math.min(1, (performance.now() - glide.t) / 2600),
				e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
			pos = glide.p.clone().lerp(pos, e);
			tg = glide.g.clone().lerp(tg, e);
			shifted = offCentre(e, glide.off);
			if (k >= 1) glide = null;
		} else shifted = offCentre();
		camera.position.copy(pos);
		camera.lookAt(tg);
		camera.userData.tg = tg;
	};
	/* test hook (tools/chairtest.mjs): what tells a free chair from a taken one */
	if (window.__ffTest)
		window.__ffChairs = () => ({
			free: Array.from(freeRing.userData.seat?.slice(0, freeRing.count) || []),
			mine: ring.visible
				? SEATS.findIndex(s => {
						const back = closed ? hoopZ : 0;
						return (
							Math.hypot(
								s.x + Math.sin(s.ry) * back - ring.position.x,
								s.z + Math.cos(s.ry) * back - ring.position.z
							) < 0.01
						);
					})
				: -1,
			painted: !!chairs.instanceColor,
			chairs: chairs.count + (chairs.userData.far?.count || 0),
			/* the height of the bar under the feet */
			feet: CH?.FOOT,
			people: crowd ? {drawn: crowd.used, outfits: crowd.shapes.size, places: crowd.places()} : null,
			/* the 灯り精 on my desk: its stage, how far it stands from the pile of books, how strongly it shines by itself, and the triangles of all nine steps */
			buddy: spr.visible && {
				stage: +SPR.key[0],
				pile: Math.hypot(
					spr.position.x - SEATS[P.seat].x + 0.3 * Math.cos(SEATS[P.seat].ry),
					spr.position.z - SEATS[P.seat].z - SEATS[P.seat].bz + 0.1
				),
				shine: sprBody.material.isMeshBasicMaterial ? 9 : sprBody.material.emissiveIntensity,
				all: [1, 2, 3, 4, 5, 6, 7, 8, 9].map(k => sprShape(k, "#7fb6ff").index.count / 3)
			}
		});
	/* test hook (tools/camall.mjs): is the lens blocked? share of a 9×7 grid of rays that hit something closer than 0.55 m, for every seat and shot */
	if (window.__ffTest)
		window.__ffCam = () => {
			const keep = [P.seat, cam, eyeOn],
				R = new THREE.Raycaster(),
				out = [],
				v2 = new THREE.Vector2(),
				solid = [];
			R.layers.enableAll();
			eyeOn = true;
			Map3D.eyeOn = true;
			const all = new Set(single);
			scene.traverse(o => all.add(o));
			all.forEach(o => {
				if (
					o.isMesh &&
					!o.userData.merged &&
					!o.isInstancedMesh &&
					!o.isSprite &&
					!o.material?.transparent &&
					o.geometry?.attributes?.position
				) {
					let p = o,
						me = false;
					while (p) {
						if (p === me3 || p === meSeat?.root) me = true;
						p = p.parent;
					}
					if (!me) solid.push(o);
				}
			});
			for (let i = 0; i < SEATS.length; i++)
				for (const c of ["eye", "shoulder", "front", "wide"]) {
					setPlace({seat: i}, {keep: false});
					cam = c;
					glide = null;
					yaw = 0;
					pitch = -0.16;
					fit();
					eyeCam();
					walls();
					for (const g of eyeOnly) g.visible = true;
					camera.updateMatrixWorld();
					const vis = solid.filter(o => {
						if (veiled.set.has(o)) return false;
						let p = o;
						while (p) {
							if (!p.visible) return false;
							p = p.parent;
						}
						return true;
					});
					let near = 0,
						n = 0;
					for (let x = -4; x <= 4; x++)
						for (let y = -3; y <= 3; y++) {
							v2.set(x / 4.4, y / 3.4);
							R.setFromCamera(v2, camera);
							R.near = camera.near;
							R.far = 0.55;
							n++;
							if (R.intersectObjects(vis, false).length) near++;
						}
					out.push([i, c, +(near / n).toFixed(2), camPick.top && c !== "eye" ? 1 : 0]);
				}
			setPlace({seat: keep[0]}, {keep: false});
			cam = keep[1];
			return out;
		};
	const moveOn = () => {
		glide = REDUCED
			? null
			: {
					p: camera.position.clone(),
					g: (camera.userData.tg || new THREE.Vector3()).clone(),
					off: shifted,
					t: performance.now()
				};
		yaw = 0;
		pitch = -0.16;
		camera.near = shot() === "eye" ? 0.08 : 0.3;
		fit();
		Map3D.update();
		if (REDUCED) {
			eyeCam();
			Map3D.update();
			request();
			return;
		}
		const run = () => {
			if (dead) return; /* the room was left while the camera was moving */
			if (!glide) {
				Map3D.update();
				return;
			}
			eyeCam();
			request("camera");
			requestAnimationFrame(run);
		};
		requestAnimationFrame(run);
	};
	const autoNext = () => {
		if (!eyeOn || cam !== "auto" || Draw.covered() || performance.now() - Draw.touched > 120e3) return;
		/* never move the picture while someone is focusing, unless it does not show my face, everybody in it has left and another shot shows more */
		if (myPhase() === "focus") {
			const was = [good, ai],
				L = autoShot(),
				same = x => x.c.join() === L.c.join();
			if (!L) return;
			good = {key: "", list: []};
			goodShots();
			const x = good.all?.find(same);
			if (!good.list[0] || same(good.list[0]) || (x && (x.k === "front" || x.n || x.open >= 0.08)))
				[good, ai] = was;
			else moveOn();
			return;
		}
		if (good.list.length < 2) return;
		ai++;
		moveOn();
	};
	/* a session starts or ends: the best shot for the people who sit here now, in the part of the screen beside the clock */
	let shotFor = 0;
	Map3D.compose = () => {
		if (!eyeOn || P.seat < 0) return;
		/* the block went for a panel or a page and is back: the picture of a running session stays the one it was */
		const run = S.phase !== "idle" && S.phase !== "break" ? S.start : 0;
		if (!run || shotFor !== run || !good.list.length) {
			good.key = "";
			good.anew = true;
			goodShots();
		}
		shotFor = run;
		moveOn();
	};
	const autoT = setInterval(autoNext, 22000);
	bin.push(() => clearInterval(autoT));
	/* 設定 → 席からの見え方 */
	Map3D.setCam = k => {
		if (dead || !CAMS.includes(k)) return;
		cam = k;
		glide = null;
		good.key = "";
		good.anew = true;
		yaw = 0;
		pitch = -0.16;
		fit();
		Map3D.update();
	};
	Map3D.setEye = on => {
		on = !!on && !OUT && P.seat >= 0;
		if (on && planOn) plan(false);
		if (on === eyeOn) return;
		eyeOn = on;
		Map3D.eyeOn = on;
		controls.enabled = !on;
		camera.near = on ? 0.08 : 0.3;
		yaw = 0;
		pitch = -0.16;
		if (on) eyeCam();
		else {
			unveil();
			glide = null;
			shifted = [0, 0];
			camera.clearViewOffset();
			home();
		}
		fit();
		Map3D.update();
	};
	controls.addEventListener("change", () => {
		if (CITY && scene.fog) {
			const d = Math.max(0, camera.position.distanceTo(controls.target) - 30);
			scene.fog.near = TOWN.fog[0] + d * 0.8;
			scene.fog.far = TOWN.fog[1] + d * 1.5;
		}
		const tg = controls.target;
		/* at the edge the map stops; the camera stays with the point it looks at. Not while the first visit is shown the library: that point lies behind the houses */
		if (!(CITY && aiming)) {
			const [rx, rz] = reach || lim,
				x = Math.max(-rx, Math.min(rx, tg.x)),
				z = Math.max(-rz, Math.min(rz, tg.z));
			camera.position.x += x - tg.x;
			camera.position.z += z - tg.z;
			tg.x = x;
			tg.z = z;
		}
		if (!CITY) tg.y = 0;
		request("camera");
	});
	const fovOf = k => {
		const slim = stage.clientWidth < 560;
		return k === "eye"
			? slim
				? 72
				: 60
			: k === "front"
				? slim
					? 70
					: 58
				: k === "wide" && slim
					? 62
					: slim
						? 60
						: 46;
	};
	let ratio = 0,
		planOn = false,
		untouched = !MY || visiting();
	controls.addEventListener("start", () => (untouched = false));
	/* first visit: the town opens on the library, its name tag in the middle of the screen, until the student moves the map */
	let aiming = CITY && !P.onboarded;
	const aimFirst = () => {
		const s = aiming && spots.find(x => x.key === Coach.GOAL);
		if (!s) return;
		const d = camera.aspect < 0.8 ? 92 : 70,
			off = town.dir(town.slope(d), d),
			at = new THREE.Vector3(),
			ray = new THREE.Raycaster();
		controls.target.set(s.x, 0, s.z);
		for (let n = 0; n < 4; n++) {
			BEND.uBendC.value.set(controls.target.x, controls.target.z);
			camera.position.copy(controls.target).add(off);
			camera.lookAt(controls.target);
			camera.updateMatrixWorld();
			ray.setFromCamera(new THREE.Vector2(0, 0.16), camera);
			if (!ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), bendY(s.x, s.z) - s.y), at))
				return;
			controls.target.x += s.x - at.x;
			controls.target.z += s.z - at.z;
		}
		camera.position.copy(controls.target).add(off);
		controls.update();
	};
	controls.addEventListener("start", () => (aiming = false));
	let sized = "";
	const fit = () => {
		const w = stage.clientWidth,
			h = stage.clientHeight;
		if (!w || !h) return;
		ratio = pixels();
		/* retro: a hair wider than the stage when its pixels do not divide evenly, so that no block is squeezed */
		const cv = renderer.domElement,
			whole = x => (retro ? Math.ceil(x * ratio - 0.01) / ratio : x),
			cw = whole(w),
			ch = whole(h);
		cv.classList.toggle("retro", retro);
		cv.style.width = retro ? cw + "px" : "";
		cv.style.height = retro ? ch + "px" : "";
		/* another size empties the canvas: only when it really is another one, and the picture is drawn in the same step (below) */
		const size = [ratio, cw, ch].join(),
			empty = size !== sized;
		sized = size;
		if (empty) {
			renderer.setPixelRatio(ratio);
			renderer.setSize(cw + 1e-3, ch + 1e-3, false);
		}
		if (composer) {
			composer.setSize(cv.width, cv.height);
			/* 4 samples a pixel; 2 when the picture is so big (or the phone so slow) that 4 would cost too much memory. Retro wants its steps */
			host.post.smooth(retro ? 0 : cv.width * cv.height > 2.5e6 || Quality.down > 2 ? 2 : 4);
		}
		camera.aspect = cw / ch;
		camera.fov = eyeOn ? fovOf(shot()) : lens();
		camera.updateProjectionMatrix();
		if (planOn) planFit();
		/* a new size of the screen: the view is made to fit again, as long as the student has not moved it */
		else if (untouched && !eyeOn) home();
		if (MY) my.look();
		aimFirst();
		if (CITY) town.again();
		request("resize");
		if (empty && raf0) {
			cancelAnimationFrame(raf0);
			lastDraw = -1e9;
			frame(performance.now());
		}
	};
	const ro = new ResizeObserver(fit);
	ro.observe(stage);
	bin.push(() => ro.disconnect());
	const ray = new THREE.Raycaster(),
		v = new THREE.Vector2(),
		aimAt = e => {
			const r = renderer.domElement.getBoundingClientRect();
			v.set(((e.clientX - r.left) / r.width) * 2 - 1, (-(e.clientY - r.top) / r.height) * 2 + 1);
			ray.setFromCamera(v, camera);
			return r;
		},
		/* rooms: which seat a finger means (js/lens.js); reach: so many points beside a chair or somebody still count */
		choosing = () => !CITY && !MY && P.seat < 0 && !eyeOn,
		finger = LENS.finger(THREE, {
			camera,
			ray,
			seats: SEATS,
			sink: SINK,
			chairZ,
			hips,
			chairs: [chairs, chairs.userData.far],
			kind: i => (occ[i] ? (gone.has(i) ? "" : "person") : blocked.has(i) ? "" : "free")
		}),
		meant = (e, reach) => finger.at(v, aimAt(e), reach, choosing(), tagBox),
		take = i => {
			/* kept free by somebody's solo card: sit() says so */
			if (choosing() && !occ[i]) blocked.has(i) ? sit(i) : W.sitAt?.(i);
			select(i);
		};
	/* a phone gives a finger up to 12 points beside a button to that button, so a name took the taps next to it: not when the picture can be clicked too */
	renderer.domElement.onclick = CITY ? null : () => {};
	let down = null;
	let last = null;
	renderer.domElement.addEventListener(
		"pointerdown",
		e => {
			down = [e.clientX, e.clientY];
			last = [e.clientX, e.clientY];
		},
		life
	);
	renderer.domElement.addEventListener(
		"pointermove",
		e => {
			if (MY && !(e.buttons & 1)) {
				aimAt(e);
				my.move(ray);
				return;
			}
			if (!eyeOn || !last || !(e.buttons & 1 || e.pointerType === "touch")) return;
			yaw = Math.max(-1.4, Math.min(1.4, yaw + (e.clientX - last[0]) * 0.005));
			pitch = Math.max(-0.8, Math.min(0.35, pitch + (e.clientY - last[1]) * 0.004));
			last = [e.clientX, e.clientY];
			eyeCam();
			request("camera");
		},
		life
	);
	addEventListener(
		"pointerup",
		() => {
			last = null;
		},
		life
	);
	renderer.domElement.addEventListener(
		"pointerup",
		e => {
			if (!down || Calm.ate || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
			aimAt(e);
			if (CITY) {
				const h = ray.intersectObjects(picks, false)[0];
				/* a tap on my character: close to it, and back */
				if (closeUp()) {
					meBall.center.set(W.x, 0.9, W.z);
					meBall.radius = isNear() ? 0.75 : 1.25;
					const at = ray.ray.intersectSphere(meBall, new THREE.Vector3());
					if (at && !(h?.distance < at.distanceTo(camera.position))) return nearMe();
				}
				if (h && h.object.userData.act) {
					openCard(h.object.userData.act);
					return;
				}
				if (!closeUp()) zoomMe();
				if (h) {
					W.walkTo(h.point.x, h.point.z);
					return;
				}
				const gp = new THREE.Vector3();
				if (ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), gp)) W.walkTo(gp.x, gp.z);
				return;
			}
			if (MY) {
				my.move(ray);
				my.click(ray);
				return;
			}
			const i = meant(e, e.pointerType === "touch" ? 24 : 14);
			if (i >= 0) {
				if (!eyeOn || i !== P.seat) take(i);
				return;
			}
			if (P.seat < 0 && !eyeOn && W.walkTo) {
				const gp = new THREE.Vector3();
				if (ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), gp)) W.walkTo(gp.x, gp.z);
			}
		},
		life
	);
	const meBall = new THREE.Sphere(new THREE.Vector3(), 1.25),
		isNear = () => town.dist() < town.HOLD * 1.35,
		nearMe = () => town.go(isNear() ? town.WALK : town.HOLD);
	/* from the overview: glide in until your own character fills a fair part of the screen */
	function zoomMe() {
		town.go(town.WALK);
	}
	Map3D.focus = i => {
		const s = SEATS[i];
		if (!s || OUT) return;
		/* the plan stays whole: the own seat is marked in it */
		if (eyeOn || planOn) {
			Map3D.update();
			return;
		}
		untouched = false;
		const off = camera.position.clone().sub(controls.target).setLength(16);
		controls.target.set(s.x, 0, s.z);
		camera.position.copy(controls.target).add(off);
		controls.update();
	};
	/* little stars rise from the desk and are gone: a short animation that stops by itself. However near the camera is, none is larger than a coin on the screen */
	const starMat = glowCol(
			new THREE.MeshBasicMaterial({
				color: "#ffc93c",
				transparent: true,
				depthWrite: false,
				side: THREE.DoubleSide,
				fog: false
			}),
			1.35
		),
		starGeo = new THREE.ShapeGeometry(
			new THREE.Shape(
				[...Array(10)].map((_, k) => {
					const a = Math.PI / 2 + (k * Math.PI) / 5,
						r = k % 2 ? 0.56 : 1;
					return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r);
				})
			)
		);
	life.signal.addEventListener("abort", () => (starGeo.dispose(), starMat.dispose()));
	const rise = (i, n, dur) => {
		const s = SEATS[i];
		if (!s || OUT || Draw.covered()) return;
		const stars = [...Array(n)].map((_, k) => {
			const m = new THREE.Mesh(starGeo, starMat.clone()),
				a = k * 2.4;
			m.userData = {
				dx: Math.cos(a) * (0.35 + (k % 3) * 0.16),
				dz: Math.sin(a) * (0.35 + (k % 3) * 0.16),
				d: k * 0.1,
				big: k % 2 ? 0.75 : 1,
				turn: k % 2 ? 1.6 : -1.6
			};
			m.renderOrder = 5;
			scene.add(m);
			return m;
		});
		const t0 = performance.now();
		const step = () => {
			const p = (performance.now() - t0) / dur;
			for (const m of stars) {
				const u = m.userData,
					q = Math.max(0, Math.min(1, p - u.d)),
					out = 1 - (1 - q) * (1 - q);
				m.position.set(s.x + u.dx * (0.6 + out), 1 + out * 1.9, s.z + u.dz * (0.6 + out));
				m.quaternion.copy(camera.quaternion);
				m.rotateZ(u.turn * q);
				m.scale.setScalar(
					Math.min(0.11, camera.position.distanceTo(m.position) * 0.022) * u.big * Math.min(1, q / 0.12)
				);
				m.material.opacity = q <= 0 ? 0 : Math.min(1, (1 - q) * 2.2);
			}
			request("glow");
			if (dead) return;
			if (p < 1.8) requestAnimationFrame(step);
			else {
				for (const m of stars) {
					scene.remove(m);
					m.material.dispose();
				}
				request();
			}
		};
		requestAnimationFrame(step);
	};
	Map3D.celebrate = i => {
		Map3D.hopUntil = performance.now() + 900;
		rise(i, 8, 2200);
	};
	Map3D.glowUp = i => rise(i, 3, 1400);
	/* the end of a shared session: a light rises from everybody who began with me */
	Map3D.cheer = l => l.slice(0, 6).forEach(i => rise(i, 4, 2200));
	/* 全体: the floor plan, seen straight from above. The room is turned so that it fills the free part of the screen (between the chips and the bar) best: on a phone its long side runs down the screen */
	let saved = null;
	/* the part of the screen between the chips and the bar */
	const planFree = () => {
		const y0 = stage.getBoundingClientRect().top,
			at = (sel, k) =>
				[...document.querySelectorAll(sel)]
					.filter(e => e.getClientRects().length)
					.map(e => e.getBoundingClientRect()[k] - y0);
		return {
			top: Math.max(0, ...at("#stage .hud.tl .chip,#stage .hud.tright .round,#fview .fv-sub", "bottom")) + 8,
			end: Math.min(stage.clientHeight, ...at("#menu,#sessBar", "top")) - 8
		};
	};
	const planFit = () => {
		const w = stage.clientWidth,
			h = stage.clientHeight,
			{top, end} = planFree(),
			free = Math.max(120, end - top),
			hx = lim[0] + 1.4,
			hz = lim[1] + 1.4,
			tan = Math.tan((camera.fov * Math.PI) / 360),
			/* the height at which this much (half the width, half the depth) fits; the walls are cut at 2.3 m and stand nearer to the lens than the floor */
			up = (a, b) => Math.max((b * h) / (free * tan), (a * h) / ((w - 16) * tan)) + 2.3,
			turn = up(hz, hx) < up(hx, hz) ? Math.PI / 2 : 0,
			H = turn ? up(hz, hx) : up(hx, hz),
			down = ((h - top - end) / h) * H * tan;
		controls.minAzimuthAngle = controls.maxAzimuthAngle = turn;
		controls.maxDistance = H * 1.3;
		controls.target.set(Math.sin(turn) * down, 0, Math.cos(turn) * down);
		camera.position
			.copy(controls.target)
			.add(new THREE.Vector3(Math.sin(turn) * 0.001, H, Math.cos(turn) * 0.001));
		controls.update();
	};
	const plan = on => {
		if (OUT || on === planOn) return;
		planOn = on;
		if (on) {
			saved = {
				a: [
					controls.minPolarAngle,
					controls.maxPolarAngle,
					controls.minAzimuthAngle,
					controls.maxAzimuthAngle,
					controls.maxDistance,
					controls.enableRotate
				],
				fog: scene.fog
			};
			renderer.clippingPlanes = [new THREE.Plane(new THREE.Vector3(0, -1, 0), 2.3)];
			controls.minPolarAngle = controls.maxPolarAngle = 0;
			controls.enableRotate = false;
			scene.fog = null;
			planFit();
		} else {
			renderer.clippingPlanes = [];
			const a = saved.a;
			[
				controls.minPolarAngle,
				controls.maxPolarAngle,
				controls.minAzimuthAngle,
				controls.maxAzimuthAngle,
				controls.maxDistance,
				controls.enableRotate
			] = a;
			scene.fog = saved.fog;
			home();
		}
		viewBtn();
		request();
	};
	/* one button for the three views of a room. It shows the view of now; without a seat there are two */
	const VIEW = {seat: ["myseat", "vwSeat"], all: ["overview", "vwAll"], walk: ["view", "vwWalk"]},
		viewNow = () => (eyeOn ? "seat" : planOn ? "all" : "walk"),
		viewNext = () => {
			const L = P.seat >= 0 ? ["seat", "all", "walk"] : ["walk", "all"];
			return L[(L.indexOf(viewNow()) + 1) % L.length];
		};
	function viewBtn() {
		if (OUT) return;
		const b = $("b-view"),
			k = viewNow(),
			say = t("vwSay", {a: t(VIEW[k][1]), b: t(VIEW[viewNext()][1])});
		if (b.getAttribute("aria-label") === say) return;
		b.setAttribute("aria-label", say);
		b.dataset.v = k;
		b.innerHTML = ic(VIEW[k][0]) + `<b>${esc(t(VIEW[k][1]))}</b>`;
	}
	Map3D.setView = k => {
		/* until the next room stands, the button still belongs to the one before */
		if (dead || OUT) return;
		Map3D.wantEye = k === "seat";
		if (k === "seat") return Map3D.setEye(true);
		if (eyeOn) Map3D.setEye(false);
		plan(k === "all");
		if (k === "walk" && P.seat >= 0) Map3D.focus(P.seat);
		viewBtn();
	};
	$("b-view").onclick = () => Map3D.setView(viewNext());
	/* tools/navtest.mjs: where the corners of the room lie on the screen, and the part of it that is free */
	if (window.__ff)
		Map3D.planBox = () => {
			const at = [-1, 1].flatMap(i =>
					[-1, 1].map(j => new THREE.Vector3(i * (lim[0] + 1), 0, j * (lim[1] + 1)).project(camera))
				),
				w = stage.clientWidth,
				h = stage.clientHeight,
				xs = at.map(q => ((q.x + 1) / 2) * w),
				ys = at.map(q => ((1 - q.y) / 2) * h);
			return {
				x0: Math.min(...xs),
				x1: Math.max(...xs),
				y0: Math.min(...ys),
				y1: Math.max(...ys),
				w,
				h,
				...planFree()
			};
		};
	/* tools/camall.mjs: what 自動 chooses for every seat, with the people the app would show there */
	if (window.__ff)
		Map3D.rated = () =>
			good.all?.map(x =>
				[
					x.k,
					x.c.join(),
					x.n,
					x.f,
					+x.wall.toFixed(2),
					+x.open.toFixed(2),
					+x.mark.toFixed(1),
					"giant " + x.big,
					"hidden " + x.hid
				].join(" ")
			);
	/* test hooks (tools/edgetest.mjs): where the camera stands; as if other people had come and gone */
	if (window.__ff) {
		Map3D.camAt = () =>
			[...camera.position.toArray(), ...camera.quaternion.toArray()].map(x => +x.toFixed(3));
		Map3D.stir = () => {
			for (let i = 0; i < occ.length; i += 2) if (i !== P.seat) occ[i] = null;
		};
	}
	if (window.__ff)
		Map3D.shots = () => {
			const was = [P.seat, good];
			const out = SEATS.map((s, i) => {
				setPlace({seat: i}, {keep: false});
				seating();
				good = {key: "", list: []};
				goodShots();
				const n = Math.min(good.list.length, 3),
					L = good.list[0];
				return L
					? [
							i,
							s.zone,
							L.k,
							L.n,
							L.f,
							+L.wall.toFixed(2),
							+L.open.toFixed(2),
							n,
							L.big,
							L.hid,
							+L.share.toFixed(3),
							+L.none.toFixed(2)
						]
					: [i, s.zone, "none"];
			});
			setPlace({seat: was[0]}, {keep: false});
			good = was[1];
			seating();
			return out;
		};
	if (CITY) {
		home();
		controls.zoomSpeed = 1.6;
		/* the same town built anew, because I wear something else: I am looked at from where I was before */
		const d = Map3D.again;
		if (d) {
			untouched = false;
			setSeenTown(true);
			town.back(d);
		}
	}
	Map3D.again = null;
	Map3D.standing = () => {
		if (!CITY) return null;
		const d = town.keep();
		if (d) setP({walk: {x: W.x, z: W.z, ry: W.ry}});
		return d;
	};
	bin.push(() => (Map3D.standing = null));
	Map3D.lowPower = () => draw3D();
	/* the look changes on the spot: only the size of the picture and the last effect differ */
	Map3D.look = () => {
		retro = P.look === "retro";
		if (composer) host.post.gp.enabled = retro;
		fit();
	};
	/* compile the shaders before the first frame needs them, where the browser can do that beside the page */
	setBuildReady(true);
	fit();
	Map3D.update();
	/* only a head start: when the context goes away meanwhile (another app was opened), the first frame after its return does all of this itself */
	const gl = renderer.getContext();
	try {
		const into = composer ? composer.renderTarget1 : null;
		renderer.setRenderTarget(into);
		const mats = [...renderer.compile(scene, camera)];
		renderer.setRenderTarget(null);
		await slice();
		const end = performance.now() + 4000;
		for (
			let k = 0;
			k++ < 200 &&
			performance.now() < end &&
			!gl.isContextLost() &&
			mats.some(m => renderer.properties.get(m).currentProgram?.isReady() === false);
		)
			await new Promise(r => setTimeout(r, 20));
		/* a browser that cannot compile beside the page stops at the first use of each shader: here one after the other, not all in the first frame */
		for (const m of mats)
			for (const g of renderer.properties.get(m).programs?.values() || []) {
				await slice();
				if (!gl.isContextLost()) g.getUniforms();
			}
		/* pictures travel to the graphics chip one by one as well */
		for (const x of new Set(
			mats.flatMap(m => [m.map, m.emissiveMap, m.normalMap, m.roughnessMap, m.faceMap])
		))
			if (x?.image) {
				await slice();
				if (!gl.isContextLost()) renderer.initTexture(x);
			}
		/* the same for the glow and the last touches, once per visit: an empty picture behind the loading card */
		if (composer && !host.post.warm) {
			await slice();
			host.post.warm = true;
			host.post.scenePass.scene = new THREE.Scene();
			composer.render();
		}
		await slice();
	} catch (e) {
		if (dead || e === OVERTAKEN) throw OVERTAKEN;
		console.warn("3D head start stopped:", e.message);
	} finally {
		if (!dead) {
			renderer.setRenderTarget(null);
			if (composer) host.post.scenePass.scene = scene;
		}
	}
	compiled = true;
	{
		/* the drawing gives way softly to the real place */
		const l = $("loading");
		if (l) {
			l.removeAttribute("id");
			l.classList.add("out");
			setTimeout(() => l.remove(), REDUCED ? 0 : 400);
		}
	}
	No3D.clear();
	if (CITY)
		fetchRoomsAhead(() => ["kit", "my", ...ROOMS.filter(isOpen)].map(k => PLACES[k]().catch(() => {})));
	Letters.more();
	keepFiles();
	if (!$("bcard").classList.contains("hello")) $("bcard").hidden = true;
	Music.sync();
	Quality.fresh();
	Map3D.update();
	request("first");
	track3D(performance.now() - t00);
	setTimeout(() => {
		Friends.invited1();
		Ch1.offer();
		Hint.show();
		if (!dead) pictureStands();
	}, 60);
	/* chosen in the settings while this room was being built */
	if (!OUT && store.get("cam", "auto") !== cam) Map3D.setCam(store.get("cam", "auto"));
	if (!OUT && P.seat >= 0 && Map3D.wantEye !== false) Map3D.setEye(true);
	/* the plain village: only when a file of the town did not come. Its colours are named for dark wood and stone; clear() brings them into the light of the new town, so that it is bright at noon and
	   blue at night like everything else */
	function clear(c) {
		if (typeof c !== "string" || c[0] !== "#") return c;
		const h = {},
			q = new THREE.Color(c);
		q.getHSL(h);
		return "#" + q.setHSL(h.h, Math.min(1, h.s * 1.15), Math.max(h.l, 0.42 + h.l * 0.5)).getHexString();
	}
	function plainM(c, o) {
		return M(o?.map ? c : clear(c), o);
	}
}
