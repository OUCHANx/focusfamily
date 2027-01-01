/* The town: square, fountain, houses, railway, the people who walk there. */
/* ---- links: written by tools/fmt.mjs ---- */
import {dayKey} from "./base.js";
import {P, hash, now, t} from "./prefs.js";
import {SIGN} from "./seats.js";
import {Ambient} from "./seating.js";
import {isOpen, leftFor, who, whoTown} from "./places.js";
import {REDUCED} from "./shop.js";
import {Map3D, townDay} from "./map3d.js";
import * as AVM from "../avatar.js";
export {plazaCity};
/* ---- end of links ---- */
/* ---------- Focusfamily at night: every lit window is someone studying ---------- */
/* the plaza town (tools/blender/town/houses/ → assets/plaza.glb, plaza.json, houses.glb): a round square with a fountain, the study buildings in a ring
     around it facing the square, and a little train that circles the whole town and stops at the station. Falls back to city() if it did not load */
/* what shows that others study: figures who walk from house to house (as many as really study now), a board with the number at every door, windows that are brighter where more
   people are. Nothing in it is made up: 見本 people are pale, carry their sign and are in no number */
function townLife(site, L, F, light) {
	const {bin, THREE, mergeGeometries, CG, HQ, renderer, scene, camera, byHour, toned, litBy, setTone, bend} =
		site;
	const at = L.slots.map(s => {
			/* beside the path, left of the door as one comes from the square, turned to whoever comes */
			const a = Math.atan2(s.x, s.z),
				r = Math.hypot(s.x, s.z) - s.front - 1.1,
				side = s.half > 6 && s.map !== "grand" ? -3.7 : -2.9;
			return {
				map: s.map,
				x: Math.sin(a) * r + Math.cos(a) * side,
				z: Math.cos(a) * r - Math.sin(a) * side,
				ry: s.ry
			};
		}),
		/* one picture for all boards: twelve fields */
		c = document.createElement("canvas"),
		boardWarm = new THREE.Color("#e2cdb0"),
		CW = 256,
		CH2 = 128;
	/* drawn as if 1024 points wide, kept at three quarters of it: nobody comes nearer than a few metres */
	c.width = CW * 3;
	c.height = CH2 * 2.25;
	const g = c.getContext("2d"),
		tx = new THREE.CanvasTexture(c);
	tx.colorSpace = THREE.SRGBColorSpace;
	tx.anisotropy = 4;
	g.scale(0.75, 0.75);
	const words = (s, x, y, px, col, w) => {
		g.font = `700 ${px}px ${Letters.all()}"FF Maru","Hiragino Maru Gothic ProN",sans-serif`;
		g.textAlign = "center";
		g.textBaseline = "middle";
		g.fillStyle = col;
		g.fillText(s, x, y, w);
	};
	const field = (i, id) => {
		const x = (i % 4) * CW,
			y = Math.floor(i / 4) * CH2,
			w = who(id);
		g.fillStyle = "#c98a5a";
		g.fillRect(x, y, CW, CH2);
		g.fillStyle = "#fffaf0";
		g.beginPath();
		g.roundRect(x + 9, y + 9, CW - 18, CH2 - 18, 26);
		g.fill();
		const open = w.r || isOpen(id),
			[col, d] = SIGN[id] || SIGN.cafe;
		g.save();
		g.translate(x + 20, y + 36);
		g.scale(1.2, 1.2);
		g.fillStyle = open ? col : "#c3b6aa";
		g.fill(new Path2D(d));
		g.restore();
		if (w.r) words(t("whoReal", w), x + 162, y + 66, 44, "#3b2a22", 156);
		else if (!open) {
			/* a closed lock, and how much is still to do */
			g.strokeStyle = g.fillStyle = "#8a7566";
			g.lineWidth = 6;
			g.beginPath();
			g.arc(x + 166, y + 38, 10, Math.PI, 0);
			g.stroke();
			g.beginPath();
			g.roundRect(x + 149, y + 38, 34, 23, 5);
			g.fill();
			words(t("leftShort", {left: leftFor(id)}), x + 162, y + 86, 25, "#6a5648", 158);
		} else words(t("doorOpen"), x + 161, y + 66, 26.5, "#3b2a22", 162);
	};
	/* the board: a rounded frame on two short legs, leaning back a little. The legs take their colour from the frame in the picture */
	const BW = 1.44,
		BH = 0.72,
		face = new THREE.Shape();
	{
		const [x, y, q] = [BW / 2, BH / 2, 0.17];
		face.moveTo(-x + q, -y);
		for (const [a, b] of [
			[1, -1],
			[1, 1],
			[-1, 1],
			[-1, -1]
		])
			face.absarc(
				a * (x - q),
				b * (y - q),
				q,
				Math.atan2(b, a) - Math.PI / 4,
				Math.atan2(b, a) + Math.PI / 4
			);
	}
	const parts = at.flatMap((d, i) => {
		const put = (geo, x, y, z, u) => {
				const q = geo.index ? geo.toNonIndexed() : geo,
					uv = q.attributes.uv,
					n = q.attributes.normal,
					p = q.attributes.position,
					dim = new Float32Array(uv.count * 3);
				for (let k = 0; k < uv.count; k++) {
					const f = u && n.getZ(k) > 0.9;
					uv.setXY(
						k,
						((i % 4) + (f ? 0.5 + p.getX(k) / BW : 0.02)) / 4,
						1 - (Math.floor(i / 4) + (f ? 0.5 - p.getY(k) / BH : 0.03)) / 3
					);
					/* its own light and shade: the face is always the brightest side */
					dim.fill(f ? 1 : 0.8 + 0.12 * n.getY(k), k * 3, k * 3 + 3);
				}
				q.setAttribute("color", new THREE.BufferAttribute(dim, 3));
				return q
					.translate(x, y, z)
					.rotateX(u ? -0.12 : 0)
					.rotateY(d.ry)
					.translate(d.x, 0, d.z);
			},
			leg = () => new THREE.CylinderGeometry(0.045, 0.05, 0.8, 8);
		return [
			put(
				new THREE.ExtrudeGeometry(face, {depth: 0.09, bevelEnabled: false, curveSegments: 5}),
				0,
				1.02,
				0.07,
				true
			),
			put(leg(), -0.5, 0.4, -0.03),
			put(leg(), 0.5, 0.4, -0.03)
		];
	});
	/* most doors look away from the sun: in the light of the place the words would be grey on grey. So the board has a light of its own, a little warmer in the evening and
	   at night, when the lamp at the door shines on it */
	const boardM = new THREE.MeshBasicMaterial({map: tx, vertexColors: true}),
		boards = new THREE.Mesh(mergeGeometries(parts), boardM);
	byHour(q => boardM.color.set("#f7f7f7").lerp(boardWarm, Math.min(1, q.lamp)));
	boards.userData.fine = true;
	boards.castShadow = HQ;
	scene.add(boards);
	let shown = "";
	const paint = () => {
		const k = JSON.stringify(at.map(d => [who(d.map).r, isOpen(d.map) || leftFor(d.map)]));
		if (k === shown) return;
		shown = k;
		at.forEach((d, i) => field(i, d.map));
		tx.needsUpdate = true;
	};
	/* the figures. In the light quality at most twelve */
	const most = HQ ? 24 : 12,
		letters = [() => ((shown = ""), paint())]; /* what is drawn again once the round letters are here */
	let crowd = null,
		step = () => false;
	/* later than the town itself: it needs the materials and sizes of the people */
	const fill = () => {
		if (!F) return;
		crowd = F.crowd(L, {seed: hash(dayKey(now()) + "folk") % 1e6, weigh: id => who(id).r});
		const folks =
				CG.v2 &&
				new CG.CH.Crowd(CG.v2, {hq: HQ, most: F.MOST + 6, px: HQ ? 320 : 192, fit: bend, shades: false}),
			/* whoever sits on a bench reads: from the front one sees the cover */
			books = ["#2aa79b", "#ffc445", "#5a78d6", "#ee6f8e"].map(col =>
				folks?.thing("desk_book", {col}, new THREE.Matrix4().makeRotationX(1.02).setPosition(0, 0.735, -0.35))
			),
			shades = new THREE.InstancedMesh(
				new THREE.PlaneGeometry(1.7, 1.7).rotateX(-Math.PI / 2),
				new THREE.MeshBasicMaterial({map: site.shTex, transparent: true, depthWrite: false}),
				F.MOST + 6
			),
			mk = document.createElement("canvas"),
			sg3 = new THREE.Vector3(),
			laid = [] /* where the signs of this picture lie: never one over the other */,
			/* the word stands over the head; where the name of a house lies there, at the feet. Never half under a name */
			signAt = (f, y) => {
				sg3.set(f.x, y - site.bendY(f.x, f.z), f.z).project(camera);
				const px = ((sg3.x + 1) / 2) * renderer.domElement.clientWidth,
					py = ((1 - sg3.y) / 2) * renderer.domElement.clientHeight;
				if ([...site.named, ...laid].some(b => px + 18 > b.l && px - 18 < b.r && py > b.t && py - 24 < b.b))
					return false;
				sgAt = {l: px - 22, r: px + 22, t: py - 25, b: py + 1};
				return true;
			},
			m4 = new THREE.Matrix4(),
			q4 = new THREE.Quaternion(),
			up = new THREE.Vector3(0, 1, 0),
			p3 = new THREE.Vector3(),
			s3 = new THREE.Vector3();
		let markNight, sgAt;
		mk.width = 144;
		mk.height = 80;
		const mg = mk.getContext("2d");
		const mt = new THREE.CanvasTexture(mk),
			mark = () => {
				mg.clearRect(0, 0, 144, 80);
				const css = getComputedStyle(document.documentElement);
				mg.fillStyle = css.getPropertyValue("--card");
				mg.strokeStyle = css.getPropertyValue("--edge");
				mg.lineWidth = 4;
				mg.beginPath();
				mg.roundRect(3, 3, 138, 66, 33);
				mg.fill();
				mg.stroke();
				mg.font = `700 43px ${Letters.all()}"FF Maru","Hiragino Maru Gothic ProN",sans-serif`;
				mg.textAlign = "center";
				mg.textBaseline = "middle";
				mg.fillStyle = css.getPropertyValue("--soft");
				mg.fillText(t("sample"), 72, 38);
				mt.needsUpdate = true;
				markNight = document.documentElement.hasAttribute("data-night");
			};
		mt.colorSpace = THREE.SRGBColorSpace;
		mark();
		letters.push(mark);
		const signs = F.signMesh(THREE, mt, [43, 24], 6);
		shades.frustumCulled = false;
		shades.userData.noCast = true;
		scene.add(shades, signs);
		if (folks) {
			scene.add(folks.group);
			bin.push(() => folks.dispose());
		}
		const looks = f => {
				/* one outfit after the other, so that nobody meets their double; the few 見本 people wear the colourful ones */
				const n = AVM.CROWD.length,
					own = f.n * 5 + hash(dayKey(now()) + "wear"),
					l = AVM.crowdLook(
						CG.CH,
						Math.floor(f.look[0] * 1e4) * n + (f.sample ? [3, 8, 10, 1, 7, 9][own % 6] : own % n)
					);
				if (f.sample) CG.CH.paler(l);
				return folks.look(l);
			},
			/* legs that swing a little from the bench, both hands at the book */
			bench = CG.v2 && {
				...CG.CH.poseOf({
					sit: 1,
					torso: [-0.04, 0, 0],
					head: [-0.16, 0.03, 0.04],
					toR: [0.105, 0.7, -0.3, 0.9, [0.9, -0.3, 0.2]],
					toL: [-0.105, 0.7, -0.3, 0.9, [0.9, -0.3, 0.2]],
					handR: "hand_grip",
					handL: "hand_grip"
				})
			},
			perM = () => renderer.domElement.height / (2 * Math.tan((camera.fov * Math.PI) / 360)),
			see = new THREE.Sphere(new THREE.Vector3(), 1.8),
			/* how large somebody is in the picture (1: large enough for their fine shape). Whoever stands far outside of it is not; whoever is fine already stays so a little longer */
			about = new THREE.Sphere(new THREE.Vector3(), 7),
			sized = (f, big, view) => {
				about.center.set(f.x, 1.2 - site.bendY(f.x, f.z), f.z);
				if (view && !view.intersectsSphere(about)) return 0;
				const way = Math.hypot(f.x - camera.position.x, 1.3 - camera.position.y, f.z - camera.position.z);
				return ((big * site.TALL) / way / (site.TINY * 1.1)) * (f.fine ? 1.08 : 1);
			},
			FINE = HQ ? 8 : 4;
		/* everybody at the time s; says whether somebody who walks is in the picture */
		step = (s, view) => {
			crowd.at(s);
			if (markNight !== document.documentElement.hasAttribute("data-night")) mark();
			if (!folks) return false;
			folks.begin();
			laid.length = 0;
			let k = 0,
				l = 0,
				moves = false;
			const big = perM(),
				me = site.me?.();
			signs.userData.size(renderer.domElement.clientWidth || 1, renderer.domElement.clientHeight || 1);
			/* the fine shapes go to the largest eight (light quality: four) */
			for (const f of crowd.all) f.large = f.k ? sized(f, big, view) : 0;
			const least = Math.max(1, crowd.all.map(f => f.large).sort((a, b) => b - a)[FINE] || 0);
			for (const f of crowd.all) {
				if (!f.k) continue;
				/* nobody walks through my figure: they go round it, on the side they came from */
				if (me && f.walk) {
					const c = Math.cos(f.ry),
						n = Math.sin(f.ry),
						x = f.x - me.x,
						z = f.z - me.z,
						side = x * c - z * n,
						near = 1 - THREE.MathUtils.smoothstep(Math.abs(x * n + z * c), 0.8, 5);
					if (!near || !f.hand) f.hand = side < 0 ? -1 : 1;
					/* whoever has got far to the other side meanwhile (a path round the square) goes on there and is not pulled across */
					const w = Math.max(0, 0.95 - f.hand * side),
						by = f.hand * w * near * (1 - THREE.MathUtils.smoothstep(w, 1.1, 2.1));
					f.x += c * by;
					f.z -= n * by;
					/* and never into the basin of the fountain */
					const r = Math.hypot(f.x, f.z);
					if (by && r < 3.6) {
						f.x *= 3.6 / Math.max(r, 0.1);
						f.z *= 3.6 / Math.max(r, 0.1);
					}
				}
				f.dress ||= looks(f);
				q4.setFromAxisAngle(up, f.ry);
				const size = site.TALL * (0.94 + f.look[3] * 0.1);
				s3.setScalar(size * f.k);
				/* the seat of a bench is .45 high, for small and for tall people */
				p3.set(f.x, (0.45 - 0.505 * size) * f.sit, f.z);
				const sits = f.sit > 0.5,
					rest = CG.CH.restOf(f.n, CG.CH.wears(f.dress.o, CG.v2)),
					p = sits
						? CG.CH.dangle(bench, -p3.y / size, REDUCED ? 0 : s * 1.7 + f.n * 2)
						: f.walk
							? CG.CH.carry(
									CG.CH.poseOf(CG.CH.walk((f.ph / 3.9) * (8.727 / size), 1)),
									rest
								) /* a step of .36 for a figure 1 high: the feet stay where they stand */
							: CG.CH.poseOf(rest);
				const near = f.large > least;
				/* whoever comes nearer finds their clothes ready when they are large in the picture */
				if (f.large > least * 0.7 && !folks.ready(f.dress) && near && !f.shown) {
					/* right in front of the lens nobody is first a simple shape and then a fine one: whoever is there when the town opens comes as soon as their clothes are here (six seconds at the most) */
					f.since ||= performance.now();
					if (performance.now() - f.since < 6e3) {
						moves = true;
						continue;
					}
				}
				f.shown = true;
				f.fine = near;
				folks.add(f.dress, m4.compose(p3, q4, s3), p, {
					mood: (s + f.n * 1.3) % 4.7 < 0.15 && !REDUCED ? "blink" : "open",
					near,
					hold: sits ? books[f.n % books.length] : null
				});
				shades.setMatrixAt(k++, m4.makeScale(f.k, 1, f.k).setPosition(f.x, 0.09, f.z));
				if (f.sample) {
					const y = 1.68 * site.TALL - 0.32 * f.sit;
					let seen = signAt(f, y);
					if (seen) m4.makeTranslation(f.x, y, f.z);
					else {
						const dx = camera.position.x - f.x,
							dz = camera.position.z - f.z,
							k = (3 * site.TALL) / Math.hypot(dx, dz, 1),
							g = {x: f.x + dx * k, z: f.z + dz * k};
						/* under the name altogether: who stands there is not seen either */
						seen = signAt(g, 0.1);
						m4.makeTranslation(g.x, 0.1, g.z);
					}
					if (seen) {
						signs.setMatrixAt(l++, m4);
						laid.push(sgAt);
					}
				}
				if (f.walk && view && !moves) {
					see.center.set(f.x, 1.2 - site.bendY(f.x, f.z), f.z);
					moves = view.intersectsSphere(see);
				}
			}
			folks.end();
			shades.count = k;
			shades.visible = k > 0;
			shades.instanceMatrix.needsUpdate = true;
			signs.count = l;
			signs.visible = l > 0;
			signs.instanceMatrix.needsUpdate = true;
			return moves;
		};
	};
	/* the numbers of the server have come or changed. first: the picture begins with everybody on their way, not all in the doors */
	const news = first => {
		paint();
		if (first)
			document.fonts?.load?.(`700 50px ${Letters.all()}"FF Maru"`, "いまあと0見本").then(
				() => {
					if (site.dead) return;
					letters.forEach(f => f());
					site.request();
				},
				() => {}
			);
		for (const m of toned.keys()) if (m.userData.place) setTone(m);
		light?.();
		if (!crowd) return;
		const r = whoTown().r,
			s = site.trainTime();
		/* the same rule as in a room: three at most, fewer as soon as somebody real is there */
		crowd.set(Math.min(most, r), Math.max(0, Ambient.MAX - 2 * r), s, first || REDUCED);
		step(s);
	};
	/* for the tests (tools/folktest.mjs) */
	Map3D.folk = () => ({
		all: (crowd?.all || []).map(f => ({sample: f.sample, x: f.x, z: f.z, k: f.k, sit: f.sit})),
		board: JSON.parse(shown || "[]"),
		light: Object.fromEntries(at.map(d => [d.map, litBy(d.map)]))
	});
	return {
		fill,
		news,
		step: (s, view) => step(s, view),
		/* does somebody sit here? (a bench) */
		taken: (x, z) => !!crowd?.all.some(f => f.k && f.sit > 0.3 && Math.hypot(f.x - x, f.z - z) < 1),
		cols: at.map(d => ({x: d.x, z: d.z, r: 0.5}))
	};
}
async function plazaCity(site) {
	const {
		bin,
		slice,
		THREE,
		mergeGeometries,
		CG,
		HQ,
		stage,
		scene,
		camera,
		controls,
		byHour,
		litBy,
		poolMat,
		pools,
		openAir,
		TOWN,
		WIN_MAT,
		litWindows,
		BEND
	} = site;
	const {lay: L, parts: T, folk, world, ground, nature} = CG.plaza,
		/* somebody who switched the seasons off (settings) sees a day in May, all year */
		calm = P.season === false,
		day = calm ? nature.plainDay() : nature.dayOf(townDay()),
		/* one material for all houses and things, one for the ground, one clock for everything that moves (js/world.js, js/ground.js, js/nature.js) */
		clay = world.town(THREE, {lite: !HQ}),
		alive = nature.nature(THREE, {day, bend: BEND, hq: HQ, reduced: REDUCED || calm}),
		lamp = {value: 0},
		halo = {value: 0},
		wearSnow = {snow: "cap", haze: 0.45},
		made = (glow, o = wearSnow, more = {}) => alive.alive(clay.material({glow, ...more}), o),
		stone = made(lamp),
		moving = [],
		/* what is drawn many times and thinned out before every picture */
		sparse = [],
		frustum = new THREE.Frustum(),
		c3 = new THREE.Vector3(),
		m4 = new THREE.Matrix4(),
		lights = [],
		smoke = [];
	openAir(TOWN.fog[0], TOWN.fog[1], 0.5, 24, 52, 130);
	controls.minDistance = 7;
	controls.maxDistance = 110;
	controls.maxPolarAngle = 1.25;
	camera.far = 420;
	camera.updateProjectionMatrix();
	const picks = [],
		spots = [],
		/* what stands still before my figure (js/sight.js) */
		walled = [],
		cols = L.cols.map(c => ({...c}));
	clay.colours(day.S.world);
	byHour(q => {
		lamp.value = q.lamp;
		halo.value = q.lamp * (HQ ? 1 : 0.5);
		alive.U.uLight.value.set(q.air);
		/* the haze comes after the colours are ready for the screen (three.js does the same with its fog) */
		alive.U.uHaze.value.set(q.haze[0]);
		if (!HQ) alive.U.uHaze.value.convertLinearToSRGB();
		alive.U.uEdge.value = q.haze[1];
		clay.green.value.set(...q.land);
		clay.warm.value = q.lamp;
	});
	/* shapes of the town files bring enough corners for the bent world; big, flat or small ones throw no shadow */
	const stand = (o, mat, cast = true, parent = scene) => {
		const m = new THREE.Mesh(o.geometry, mat);
		Object.assign(m.userData, {fine: true, noCast: !cast});
		if (o.userData.at) {
			m.position.set(...o.userData.at);
			/* a shadow map is not drawn again for the hand of a clock */
			m.userData.noCast = true;
			moving.push([m, o.userData]);
		}
		parent.add(m);
		if (!mat.userData.melts && !parent.userData.moves) walled.push(m);
		return m;
	};
	{
		const g = ground.ground(THREE, L, {lite: !HQ, green: clay.green});
		g.colours(day.S.ground);
		alive.alive(g.material, {cloud: HQ && !calm, snow: "field", bare: "gOn", haze: 0.45});
		Object.assign(g.mesh.userData, {fine: true, noCast: true});
		scene.add(g.mesh);
	}
	for (const [name, o] of Object.entries(T)) {
		if (/^(tree|train)_/.test(name)) continue;
		const m = stand(
			o,
			name === "water" || name === "rail"
				? made(lamp, {haze: 0.45}, {fade: name === "water"})
				: /* what stands on the square (lamps, garlands, signposts, benches, fountain, the arch of the gate) is around the walker: right in front of the eye it melts away, and so does what hides my figure */
					/^square(__lamps)?$/.test(name)
					? made(lamp, wearSnow, {fade: true, whole: "thing"})
					: /* the star on the fountain turns: its corners are not where the others are, it only melts */
						name === "square__star"
						? made(lamp, wearSnow, {fade: true})
						: stone,
			/^square/.test(name)
		);
		if (/^square(__lamps)?$/.test(name) && HQ) m.customDepthMaterial = clay.dark("thing");
		for (const p of o.userData.lamps || []) lights.push(p);
	}
	/* trees: every kind is one shape drawn many times. The seasons colour the near ones one by one */
	{
		const kinds = L.trees.reduce((a, t) => ((a[t[4]] ||= []).push(t), a), {}),
			wind = made(lamp, {wind: [0.9, 2.4, 1], snow: "cap", haze: 0.3}, {fade: HQ, whole: HQ ? "tree" : ""}),
			/* the trees on the square must never hide my own figure, in the light quality neither */
			clear = HQ
				? wind
				: made(lamp, {wind: [0.9, 2.4, 1], snow: "cap", haze: 0.3}, {fade: true, whole: "tree"}),
			/* flowers and tufts of grass bend, but no snow lies on them: what blossoms is not there in winter */
			low = made(lamp, {wind: [0.05, 0.8, 0.7]}, {fade: HQ}),
			noTree = clay.dark("tree"),
			o = new THREE.Object3D(),
			c = new THREE.Color(),
			/* a tree keeps its number between 0 and 1 all year */
			own = t => (Math.sin(t[0] * 12.9 + t[1] * 78.2) * 43758.5) % 1,
			green = ["leaf1", "leaf2", "leaf1"],
			ball = new THREE.Sphere();
		for (const [kind, list] of Object.entries(kinds)) {
			/* the light quality takes the simple tree for the big ones at the roads too, as high as they are: a quarter of the corners */
			const plain = !HQ && /^tree_[abc]$/.test(kind) && T.tree_far && T[kind],
				src = plain ? T.tree_far : T[kind],
				high = o =>
					(o.geometry.boundingBox || (o.geometry.computeBoundingBox(), o.geometry.boundingBox)).max.y,
				up = plain ? high(plain) / high(src) : 1;
			/* what blossoms stays away in the snow; the light quality has no small plants */
			if (
				!src ||
				(/pink|sky|tulip|petals|grass/.test(kind) && (day.snow || (/petals/.test(kind) && !day.S.air)))
			)
				continue;
			const plant = kind.startsWith("tuft_"),
				near = !/far|pine|grass|petals/.test(kind),
				g = new THREE.BufferGeometry(),
				leaf = new Float32Array(list.length * 3);
			for (const k in src.geometry.attributes) g.setAttribute(k, src.geometry.attributes[k]);
			g.setIndex(src.geometry.index);
			const im = new THREE.InstancedMesh(g, plant ? low : near ? clear : wind, list.length);
			list.forEach((t, i) => {
				/* some stand on the hills */
				o.position.set(t[0], t[5] || 0, t[1]);
				o.rotation.y = t[3];
				o.scale.setScalar(t[2] * up);
				o.updateMatrix();
				im.setMatrixAt(i, o.matrix);
				if (kind === "tree_pine" || plant) return;
				/* the wide trees are the ones that blossom first */
				let u = Math.abs(own(t)) * (kind === "tree_c" ? 0.4 : 1),
					col = day.S.world[green[Math.floor(u * 99) % 3]];
				for (const [share, k] of day.S.trees) {
					if (u < share) {
						col = k;
						break;
					}
					u -= share;
				}
				c.set(col).toArray(leaf, i * 3);
			});
			if (kind !== "tree_pine" && !plant) g.setAttribute("leaf", new THREE.InstancedBufferAttribute(leaf, 3));
			Object.assign(im.userData, {fine: true, noCast: !near});
			if (near && HQ) im.customDepthMaterial = noTree;
			scene.add(im);
			/* the hundreds of far trees and little plants: only those in the picture are drawn, and a flower only where it is more than a few points of the screen high. [matrix,
			   colour, middle, how far it reaches, its size now (0: too far away), in the picture] */
			if (plant || !near) {
				src.geometry.computeBoundingSphere();
				const {center, radius} = src.geometry.boundingSphere,
					all = list.map((t, i) => {
						const m = new THREE.Matrix4();
						im.getMatrixAt(i, m);
						return {
							m,
							leaf: leaf.slice(i * 3, i * 3 + 3),
							at: center.clone().applyMatrix4(m),
							r: radius * t[2] + 0.6,
							k: 1,
							on: true
						};
					}),
					tint = g.attributes.leaf;
				let shown = 0,
					cast = 0,
					was = "";
				im.frustumCulled = false;
				im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
				im.onBeforeShadow = () => (im.count = cast);
				im.onAfterShadow = im.onBeforeRender = () => (im.count = shown);
				sparse.push((frame, metre) => {
					let key = "";
					for (const q of all) {
						const px = plant ? metre / camera.position.distanceTo(q.at) : 99;
						q.k = Math.round(12 * Math.min(1, Math.max(0, (px - 12) / 4))) / 12;
						ball.set(q.at, q.r).center.y -= site.bendY(q.at.x, q.at.z);
						q.on = q.k > 0 && frame.intersectsSphere(ball);
						key += q.on ? String.fromCharCode(48 + q.k * 12) : q.k ? "+" : "-";
					}
					if (key === was) return;
					was = key;
					/* first those in the picture, then those that only throw a shadow into it */
					const row = [...all.filter(q => q.on), ...all.filter(q => !q.on && q.k)];
					shown = im.count = all.filter(q => q.on).length;
					cast = row.length;
					im.visible = cast > 0;
					row.forEach((q, i) => {
						im.setMatrixAt(i, q.k < 1 ? o.matrix.copy(q.m).scale(c3.setScalar(q.k)) : q.m);
						if (tint) tint.set(q.leaf, i * 3);
					});
					im.instanceMatrix.needsUpdate = true;
					if (tint) tint.needsUpdate = true;
				});
			}
		}
	}
	await slice();
	/* buildings stand in a ring and face the square; each one is a tap target and a row of solid circles you walk into to enter */
	const NAME = {
		cafe: "cityCafe",
		bloom: "mapBloom",
		class: "cityClass",
		green: "mapGreen",
		light: "mapLight",
		train: "cityTrain",
		grand: "cityLib",
		wa: "mapWa",
		roof: "mapRoof",
		night: "mapNight",
		obs: "mapObs"
	};
	const GLOW = {
		cafe: "#ffc07a",
		bloom: "#ff9ad0",
		class: "#ffcf9a",
		green: "#c8ffd0",
		light: "#ffc27a",
		train: "#ffcf86",
		grand: "#ffbe7a",
		wa: "#ffc890",
		roof: "#ffcf8a",
		night: "#a8c8ff",
		obs: "#bcd0ff"
	};
	const bb = new THREE.Box3(),
		light = [],
		/* how bright the windows of a house are says how many study inside */
		panes = [],
		relight = () => {
			/* on a day with snow somebody has switched the light on in every house */
			for (const [glow, map] of panes) glow.value = Math.max(litBy(map), day.snow ? 0.3 : 0);
		};
	/* the light at the front of a house: its lamps warm its walls, and the bright square throws light back at it (js/world.js) */
	const front = (m, ry, lamps = []) => {
		const v = new THREE.Vector3();
		byHour(q => {
			const to = (Math.sin(ry) * q.sun[2] + Math.cos(ry) * q.sun[4]) / Math.hypot(q.sun[2], q.sun[4]);
			v.set(Math.sin(ry), 0, Math.cos(ry)).multiplyScalar(q.fill * Math.min(1, Math.max(0, 0.6 - to)));
		});
		return world.lit(THREE, m, {lamps, on: lamp, fill: {value: v}, lite: !HQ});
	};
	/* the library brings colours of its own; it stands in the same light as everything else, and its windows shine as warm as those of the others */
	const mattes = new Map(),
		matt = (from, map, ry, lamps) => {
			const win = WIN_MAT.test(from.name),
				key = from.name + (win ? map : "") + from.color.getHex();
			if (!mattes.has(key)) {
				const m = new THREE.MeshLambertMaterial({
					name: from.name,
					color: from.color,
					vertexColors: from.vertexColors,
					side: from.side,
					transparent: from.transparent,
					opacity: from.opacity,
					depthWrite: from.depthWrite,
					emissive: from.name === "glow" ? "#ffab2c" : from.emissive,
					emissiveIntensity: from.emissiveIntensity
				});
				if (win) m.userData.place = map;
				else front(alive.alive(m, wearSnow), ry, lamps);
				bin.push(() => m.dispose());
				mattes.set(key, m);
			}
			return mattes.get(key);
		};
	for (const s of L.slots) {
		const src = CG.bld[s.name],
			g = new THREE.Group(),
			/* the library brings materials of its own */
			old = !src.geometry?.attributes.clay,
			put = ([x, y, z, ...more]) => [...g.localToWorld(new THREE.Vector3(x, y, z)).toArray(), ...more];
		g.position.set(s.x, 0, s.z);
		g.rotation.y = s.ry;
		g.userData.unit = 1;
		scene.add(g);
		g.updateMatrixWorld(true);
		if (old) {
			const b = src.clone(true),
				/* the two lanterns at the door, light from below on the gable with the three books, the little tower on the dome */
				wash = [
					[-2.2, 2.6, 3.8, 1.15],
					[2.2, 2.6, 3.8, 1.15],
					[-2.6, 4.9, 5.4, 0.9],
					[0, 4.9, 5.6, 1],
					[2.6, 4.9, 5.4, 0.9],
					[0, 9.3, -0.8, 0.8]
				].map(put);
			b.traverse(m => {
				if (!m.isMesh) return;
				m.material = matt(m.material, s.map, s.ry, wash);
				litWindows(m.material);
				m.userData.fine = true;
				walled.push(m);
			});
			g.add(b);
			for (const [p, r] of [
				[0, 0.5],
				[1, 0.5],
				[5, 0.8]
			])
				lights.push([...wash[p].slice(0, 3), r]);
		} else {
			const glow = {value: 0},
				mat = front(made(glow), s.ry, (src.userData.lamps || []).map(put));
			panes.push([glow, s.map]);
			/* the turning light of the lighthouse, in the evening and at night */
			if (HQ && !REDUCED)
				for (const b of src.userData.beams || []) {
					const m = world.beams(THREE, b, lamp);
					moving.push([m, {spin: [0, b[8], 0]}]);
					g.add(m);
					byHour(q => (m.visible = q.lamp > 0));
				}
			for (const o of [src, ...CG.moving.filter(o => o.name.startsWith(s.name + "__"))])
				stand(o, mat, true, g);
			for (const p of src.userData.lamps || []) lights.push(put(p));
			if (src.userData.smoke) smoke.push(put(src.userData.smoke));
		}
		await slice();
		bb.setFromObject(g);
		const h = src.userData.top || bb.max.y,
			act = "m:" + s.map,
			fx = Math.sin(s.ry),
			fz = Math.cos(s.ry),
			cz = (s.front - s.back) / 2,
			dep = s.front + s.back;
		const pk = new THREE.Mesh(
			new THREE.BoxGeometry(s.half * 2, h, dep),
			new THREE.MeshBasicMaterial({visible: false})
		);
		pk.position.set(s.x + fx * cz, h / 2, s.z + fz * cz);
		pk.rotation.y = s.ry;
		pk.userData.act = act;
		scene.add(pk);
		picks.push(pk);
		const r = (dep / 2) * 0.92,
			n = Math.max(1, Math.ceil((s.half * 2 - r * 0.6) / (r * 1.4)));
		for (let i = 0; i < n; i++) {
			const u = n < 2 ? 0 : (i / (n - 1) - 0.5) * (s.half * 2 - r * 1.6);
			cols.push({x: s.x + fx * cz + Math.cos(s.ry) * u, z: s.z + fz * cz - Math.sin(s.ry) * u, r, act});
		}
		/* light from the windows all round, and a brighter pool in front of the door */
		light.push([s.x + fx * cz, s.z + fz * cz, s.half * 2 + 7, dep + 7, s.ry, 0.5, GLOW[s.map]]);
		light.push([
			s.x + fx * (s.front + 0.9),
			s.z + fz * (s.front + 0.9),
			Math.min(8, s.half + 3),
			5.4,
			s.ry,
			0.9,
			GLOW[s.map]
		]);
		spots.push({
			key: act,
			map: s.map,
			name: NAME[s.map],
			x: s.x + fx * cz,
			y: h + 1.6,
			half: s.half,
			z: s.z + fz * cz
		});
	}
	byHour(relight);
	/* the gate to My Home on the south path */
	{
		const [x, z] = L.gate,
			pk = new THREE.Mesh(new THREE.BoxGeometry(5.2, 4.6, 1), new THREE.MeshBasicMaterial({visible: false}));
		pk.position.set(x, 2.3, z);
		pk.userData.act = "my";
		scene.add(pk);
		picks.push(pk);
		cols.push({x0: x - 2.2, x1: x + 2.2, z0: z - 0.3, z1: z + 0.3, act: "my"});
		const v = new THREE.Mesh(
			new THREE.PlaneGeometry(5, 4.4),
			poolMat({color: "#c99a60", side: THREE.DoubleSide})
		);
		v.position.set(x, 1.9, z);
		scene.add(v);
		spots.push({key: "my", name: "mapMy", sub: "mapMySub", x, y: 4.9, z});
	}
	/* warm pools of light under the street lamps and on both sides of the gate, and a soft halo around everything that shines */
	for (const [x, z, y = 3] of L.lamps) {
		light.push([x, z, 10.5, 10.5, 0, 0.75]);
		lights.push([x, y, z, 0.5]);
	}
	for (const d of [-2.4, 2.4]) light.push([L.gate[0] + d, L.gate[1], 6.5, 6.5, 0, 0.6]);
	pools(light);
	{
		const h = world.halos(
			THREE,
			lights.map(([x, y, z, r, c]) => [x, y, z, Math.min(6.5, r * 7), c]),
			BEND,
			{strength: halo}
		);
		byHour(q => (h.visible = q.lamp > 0));
		scene.add(h);
	}
	/* in the air, by day and by night */
	{
		const beds = [45, 135, 225, 315].map(a => [
				Math.sin((a * Math.PI) / 180) * 12,
				Math.cos((a * Math.PI) / 180) * 12,
				2.5
			]),
			[px, pz] = L.pond || [-5.69, 21.25],
			add = (o, when = () => true) => {
				if (!o) return;
				scene.add(o);
				byHour(q => (o.visible = when(q)));
			};
		add(alive.smoke(smoke));
		add(alive.air());
		add(alive.butterflies(beds), q => q.lamp < 0.5);
		add(alive.birds(), q => q.lamp < 1);
		add(alive.fireflies([[px, pz, 4.5]]), q => q.lamp > 0.5);
		site.fairy = {};
		/* December: lights wound around the trees at the ring road */
		if (day.lights) {
			const f = alive.fairy(
				L.trees
					.filter(t => /_[abc]$/.test(t[4]) && Math.hypot(t[0], t[1]) < 26)
					.map(([x, z, k, , kind]) => {
						const b =
								T[kind].geometry.boundingBox ||
								(T[kind].geometry.computeBoundingBox(), T[kind].geometry.boundingBox),
							top = b.max.y * k,
							w = ((b.max.x - b.min.x + b.max.z - b.min.z) / 4) * k;
						return [x, top * 0.42, z, w * 1.02, top * 0.55];
					})
			);
			add(f);
			site.fairy = f.userData.clear;
			byHour(q => f.userData.on(0.25 + 0.75 * q.lamp));
		}
		/* the first week of the year: pine and bamboo on both sides of every door */
		if (day.pine) {
			const bits = [],
				bit = (g, x, y, z, c, pat, open = 1) => bits.push(clay.paint(g.translate(x, y, z), c, pat, open)),
				rod = (h, x, z, c) => {
					const g = new THREE.CylinderGeometry(0.1, 0.1, h, 10),
						p = g.attributes.position;
					/* cut at a slant */
					for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setY(i, p.getY(i) - p.getZ(i) * 1.5);
					bit(g, x, 0.3 + h / 2, z, c, "plain");
				};
			rod(1.35, 0, -0.03, "mint");
			rod(1.0, -0.17, 0.1, "sage");
			rod(0.75, 0.17, 0.12, "mint");
			bit(new THREE.CylinderGeometry(0.33, 0.36, 0.5, 18), 0, 0.25, 0.04, "sand", "thatch");
			bit(new THREE.TorusGeometry(0.35, 0.035, 6, 20).rotateX(Math.PI / 2), 0, 0.36, 0.04, "red", "shine");
			bit(new THREE.TorusGeometry(0.355, 0.03, 6, 20).rotateX(Math.PI / 2), 0, 0.28, 0.04, "white", "plain");
			for (const [x, y, z, q] of [
				[-0.24, 0.62, 0.1, 0.2],
				[0.25, 0.6, 0.06, 0.19],
				[0, 0.6, 0.27, 0.21],
				[0.02, 0.62, -0.2, 0.2]
			])
				bit(new THREE.IcosahedronGeometry(q, 2), x, y, z, "leafD", "fluff");
			for (const [x, z] of [
				[-0.12, 0.42],
				[0.14, 0.4],
				[0.02, 0.47]
			])
				bit(new THREE.SphereGeometry(0.055, 8, 6), x, 0.66, z, "red", "shine");
			const im = new THREE.InstancedMesh(
					mergeGeometries(bits.map(g => (g.index ? g.toNonIndexed() : g))),
					stone,
					L.slots.length * 2
				),
				o = new THREE.Object3D();
			L.slots.forEach((s, i) => {
				for (const k of [0, 1]) {
					const /* the library has wide steps: there they stand at their foot */
						steps = s.name === "library",
						u = (k ? 1 : -1) * (steps ? 3.4 : 1.75),
						d = s.front + (steps ? 1.1 : 0.15);
					o.position.set(
						s.x + Math.sin(s.ry) * d + Math.cos(s.ry) * u,
						0,
						s.z + Math.cos(s.ry) * d - Math.sin(s.ry) * u
					);
					o.rotation.y = s.ry;
					o.updateMatrix();
					im.setMatrixAt(i * 2 + k, o.matrix);
				}
			});
			im.userData.fine = true;
			scene.add(im);
		}
	}
	/* the train: a locomotive and three cars on the ring track. It runs once round the town and waits at the station */
	{
		const R = L.track,
			stopA = Math.PI + 0.2,
			rail = made(lamp, {}),
			parts = [[T.train_loco, 0]];
		let off = 2.6;
		for (let k = 0; k < 3; k++) {
			off += 0.5 + 3.3;
			parts.push([T.train_car, off]);
			off += 3.3;
		}
		const cars = parts.map(([src, o]) => {
			/* throws no shadow: it would be a dark strip on dark gravel, and the whole town would be drawn a second time for it four times a second */
			const car = new THREE.Group();
			car.userData.moves = 1;
			stand(src, rail, false, car);
			scene.add(car);
			return [car, o];
		});
		const glow = new THREE.Mesh(new THREE.PlaneGeometry(5, 5), poolMat({color: "#ffe2b0"}));
		glow.rotation.x = -Math.PI / 2;
		scene.add(glow);
		const run = (2 * Math.PI * R) / 4.2,
			wait = 7,
			cyc = run + wait;
		const at = t => {
			const u = t % cyc,
				x = u < wait ? 0 : (u - wait) / run,
				a = stopA + 2 * Math.PI * (x - Math.sin(2 * Math.PI * x) / (2 * Math.PI));
			for (const [m, o] of cars) {
				const b = a - o / R;
				m.position.set(Math.sin(b) * R, 0.22, Math.cos(b) * R);
				m.rotation.y = b;
			}
			const b = a + 3.4 / R;
			glow.position.set(Math.sin(b) * R, 0.3, Math.cos(b) * R);
		};
		at(REDUCED ? 0 : performance.now() / 1000);
		site.train = {cars, at};
	}
	site.street = townLife(site, L, folk, relight);
	/* The small things of the square: half a signpost looks broken, so each goes as a whole while it stands between the lens and my figure. How wide its body is,
	   how far it reaches with everything on it and how high it is (m), by the circle it has in plaza.json */
	const SMALL = {
			0.35: [0.6, 1.25, 2.7],
			0.4: [0.35, 0.55, 1.3],
			0.6: [0.8, 1, 1.1],
			0.7: [1, 1.6, 1],
			0.8: [1, 1.6, 1],
			0.95: [1.3, 1.45, 2.6],
			1.15: [1.1, 1.45, 2.9]
		},
		small = [
			...L.lamps.map(([x, z, h]) => ({x, z, size: [0.3, 0.62, h + 0.3]})),
			...L.cols
				.filter(
					c => SMALL[c.r] && !L.trees.concat(L.lamps).some(t => Math.hypot(t[0] - c.x, t[1] - c.z) < 0.1)
				)
				.map(c => ({x: c.x, z: c.z, size: SMALL[c.r]}))
		];
	let seenAt = 0,
		went = "";
	L.gone = clay.gone;
	const near3 = L.trees.filter(t => /_[abc]$/.test(t[4]));
	/* a new shadow when a tree or a thing goes or comes back */
	const newShade = () => {
		const {x, y} = clay.eye.value,
			{x: a, y: b, z: n} = clay.way.value,
			u = a - x,
			v = b - y,
			l = Math.max(u * u + v * v, 0.01),
			s = [...near3, ...small.filter(o => o.away > 0.5).map(o => [o.x, o.z])]
				.filter(([p, q], i) => {
					const k = ((p - x) * u + (q - y) * v) / l;
					return (
						i >= near3.length ||
						(n > 0.5 && k > -0.23 && k < 0.81 && Math.abs((p - x) * v - (q - y) * u) < 3.9 * Math.sqrt(l))
					);
				})
				.join();
		if (s !== went) site.newShade();
		went = s;
	};
	/* lens: where it is; me: where I stand, or nobody */
	const stepAside = (lens, me) => {
		const t = performance.now(),
			step = Math.min(1, (t - seenAt) / 260);
		seenAt = t;
		for (const o of small) {
			o.far = 99;
			let hides = false;
			if (me) {
				const [wide, , tall] = o.size,
					x = me.x - lens.x,
					z = me.z - lens.z,
					l = Math.hypot(x, z) || 1,
					u = o.x - lens.x,
					v = o.z - lens.z,
					k = (u * x + v * z) / (l * l),
					/* what the lens sees of my figure gets narrower towards the lens; what hides me stays hidden a little longer: no flicker */
					room = wide + 0.5 * Math.max(0, k) + (o.on ? 0.35 : 0.1);
				o.far = Math.abs(u * z - v * x) / l - wide;
				hides = k > -0.05 && k * l < l - 0.25 && o.far + wide < room && tall > lens.y * (1 - k) - 0.1;
				/* right in front of the eye too */
				hides ||= k > 0 && Math.hypot(u, v) < Math.min(wide, 0.6) + (o.on ? 2.4 : 2) && tall > lens.y - 1.5;
				/* a bench with somebody on it stays: nobody sits in the air */
				if (l > 30 || (hides && site.street.taken(o.x, o.z))) hides = false;
			}
			o.on = hides;
			o.away = Math.max(0, Math.min(1, (o.away || 0) + (hides ? step : -step)));
		}
		small.sort((a, b) => b.away - a.away || a.far - b.far);
		clay.off.value.forEach((q, i) => q.set(small[i].x, small[i].z, small[i].size[1], small[i].away));
	};
	site.live = (s, at) => {
		clay.time.value = s;
		alive.step(s, at);
		camera.updateMatrixWorld();
		const me = site.me?.();
		clay.eye.value.set(camera.position.x, camera.position.z);
		stepAside(camera.position, me);
		clay.me.value.w = clay.way.value.z = clay.arch.value.z = site.fairy.value = 0;
		if (me) {
			const v = c3
				.set(me.x, 0.82 * site.TALL - site.bendY(me.x, me.z), me.z)
				.applyMatrix4(camera.matrixWorldInverse);
			const d = v.length(),
				soft = THREE.MathUtils.smoothstep,
				near = 1 - soft(d, 22, 30),
				[x, z] = L.gate,
				{x: a, z: b} = camera.position;
			if (near) clay.me.value.set(v.x, v.y, v.z, site.TALL);
			clay.way.value.set(me.x, me.z, near);
			/* no lights in the air where a tree before my figure is gone */
			site.fairy.value = near * d * 0.9;
			/* the arch of the gate and its little house fill the picture when the lens stands behind them */
			clay.arch.value.set(
				x,
				z,
				near * soft(b - z, 0.3, 2.5) * (1 - soft(Math.abs(a - x), 5, 9)) * soft(z - me.z, 0, 2)
			);
		}
		if (HQ) newShade();
		frustum.setFromProjectionMatrix(m4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
		const metre = stage.clientHeight / (2 * Math.tan((camera.fov * Math.PI) / 360));
		for (const f of sparse) f(frustum, metre);
		for (const [o, {spin, sway}] of moving) {
			if (spin) o.rotation.set(...spin.map(v => v * s));
			if (sway)
				o.rotation["xyz"[sway[0]] || sway[0]] =
					((sway[1] * Math.PI) / 180) * Math.sin((s / sway[2]) * Math.PI * 2);
		}
	};
	for (const c of site.street.cols) cols.push(c);
	const W0 = L.walk;
	return {
		home: () => {
			camera.position.set(0, 52, 58);
			controls.target.set(0, 0, 0);
			controls.update();
		},
		lim: [W0, W0],
		walls: () => {},
		pts: [],
		picks,
		spots,
		cols,
		walled,
		out: (x, z) => Math.hypot(x, z) > W0,
		kind: "plaza",
		lay: {...L, snow: day.snow > 0}
	};
}
