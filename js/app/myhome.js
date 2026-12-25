/* My Home: the house, the garden with the things of the student, the ground around it. */
/* ---- links: written by tools/fmt.mjs ---- */
import {$, esc} from "./base.js";
import {P, now, t} from "./prefs.js";
import {msg} from "./toast.js";
import {CATALOG, MC, REDUCED, TWICE, itemName, onHouse, openShop, renderAkari, saveMC, thumb} from "./shop.js";
import {Visit} from "./visit.js";
import {updateMenu} from "./bar.js";
import {Map3D} from "./map3d.js";
import {icon as ic} from "../icons.js";
export {myCity};
/* ---- end of links ---- */
/* ---------- My City: a little island you decorate with what you earned ---------- */
function myCity(site) {
	const {
		THREE,
		mergeGeometries,
		chairOf,
		CG,
		HQ,
		stage,
		scene,
		camera,
		controls,
		frameOn,
		paint,
		snapC,
		M,
		glowCol,
		rbox,
		box,
		piece,
		mesh,
		tone,
		toned,
		setTone,
		poolMat,
		openAir,
		garland,
		pure,
		garden,
		country,
		scatter,
		trees
	} = site;
	openAir(60, 130, 0.45, 12, 16, 70, 0.5);
	controls.minDistance = 3;
	controls.maxDistance = 46;
	controls.maxPolarAngle = 1.25;
	const G = 20,
		glowM = (c, k) => glowCol(new THREE.MeshBasicMaterial({color: c}), k),
		o = new THREE.Object3D(),
		/* a visit shows the things of the friend. Nothing in it can be moved, and the own things (MC) are never touched */
		host = Visit.of,
		things = () => (host ? host.items : MC.items);
	/* the plot is the flat top of a soft hill in the country outside the town: the same grass, light and trees as in the town, a path that comes up from the front */
	const LOW = -2.4,
		outside = (x, z) => {
			const a = Math.max(Math.abs(x) - 8.2, 0),
				b = Math.max(Math.abs(z) - 8.2, 0);
			return Math.hypot(a, b) - 3.4;
		},
		ease = v => ((v = Math.max(0, Math.min(1, v))), v * v * (3 - 2 * v)),
		/* no hill is a perfect circle: its foot runs out further in some directions */
		hillY = (x, z) => LOW * ease(outside(x, z) / (8 + 2.2 * Math.sin(Math.atan2(x, z) * 3 + 1))),
		way = {
			at: (x, z) => (z > 10.4 ? Math.abs(x - 2.6 * Math.sin((z - 10.4) * 0.13)) - 1 : 99),
			glsl: "(p.y>10.4?abs(p.x-2.6*sin((p.y-10.4)*.13))-1.:99.)"
		},
		/* from the gate a path of flat stones leads to the door and to the desk */
		inside = [
			[0, 10.6],
			[-0.9, 6.2],
			[-3.1, 1.4],
			[-4.1, -2.6],
			[-5.6, -4.9],
			[-8.72, -6.4]
		],
		num = v => v.toFixed(2);
	let land3 = null;
	{
		const g = new THREE.CircleGeometry(1, 72, 0, Math.PI * 2).rotateX(-Math.PI / 2),
			rings = [0, 8, 10.6, 11.6, 12.6, 13.6, 14.8, 16.2, 17.8, 19.6, 21.6, 24, 28, 200],
			n = 72,
			pos = [],
			ix = [];
		g.dispose();
		for (const q of rings)
			for (let k = 0; k < n; k++) {
				const a = (k / n) * Math.PI * 2,
					x = Math.sin(a) * q,
					z = Math.cos(a) * q;
				pos.push(x, hillY(x, z), z);
			}
		for (let i = 0; i + 1 < rings.length; i++)
			for (let k = 0; k < n; k++) {
				const a = i * n + k,
					b = i * n + ((k + 1) % n);
				ix.push(a, a + n, b, b, a + n, b + n);
			}
		const hill = new THREE.BufferGeometry();
		hill.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
		hill.setIndex(ix);
		hill.computeVertexNormals();
		if (CG.land) {
			const seg = inside
				.slice(1)
				.map((b, i) => `gSeg(p,vec2(${inside[i].map(num)}),vec2(${b.map(num)}))-.62`)
				.reduce((a, b) => `min(${a},${b})`);
			land3 = country({
				way: `min(${way.glsl},min(length((p-vec2(-8.,-5.45))*vec2(1.,1.3))-1.55,${seg}))`,
				/* small flowers grow thickest beside the path and along the fence */
				bank: `max(1.-smoothstep(.25,1.5,abs(${seg}-.35)),max(1.-smoothstep(.2,1.9,abs(max(abs(p.x),abs(p.y))-9.7)),1.-smoothstep(.3,1.3,abs(${way.glsl}-.5))))`,
				back: 0.42,
				geometry: hill,
				near: 60
			});
			land3.ground.mesh.receiveShadow = HQ;
		} else garden(way, 0, 0, 0, hill).receiveShadow = HQ;
	}
	/* where a finger points at on the plot */
	const ground = new THREE.Mesh(
		new THREE.PlaneGeometry(G, G).rotateX(-Math.PI / 2),
		new THREE.MeshBasicMaterial({visible: false})
	);
	ground.updateMatrixWorld();
	if (land3) {
		const {plant} = land3,
			at = (x, z, k, ry) => [x, hillY(x, z), z, k, ry],
			/* trees in groups, not one by one: a tall one and two or three small ones beside it */
			groups = scatter(
				26,
				52,
				(x, z) => outside(x, z) > 10 && way.at(x, z) > 4.5 && !(z > 12 && Math.abs(x) < 15)
			).flatMap(([x, z, u], i) =>
				[
					[0, 0, 1.75],
					[2.1, 0.9, 1.25],
					[-1.5, 1.7, 1.05],
					[0.6, -2.1, 1.35]
				]
					.slice(0, 2 + (i % 3))
					.map(([a, b, k], j) => [x + a, z + b, k * (0.9 + u * 0.35), u * 9 + j * 2, (i * 5 + j) % 7])
			),
			kind = n => (n === 0 ? "sakura" : n === 3 ? "tree_pine" : n < 3 ? "tree" : "tree_far"),
			size = {tree: 1.35, sakura: 1.5, tree_far: 1, tree_pine: 1},
			by = {tree: [], sakura: [], tree_far: [], tree_pine: []};
		for (const [x, z, k, ry, n] of groups) by[kind(n)].push(at(x, z, k * size[kind(n)], ry));
		/* near the house: the old cherry tree at its side, leafy trees behind it */
		by.sakura.push(at(-12.7, -5.6, 2.35, 0.6), at(12.9, -11.6, 2, 2), at(12.6, 6.4, 1.5, 4));
		by.tree.push(
			at(-12.4, -11.2, 2.2, 1),
			at(-7.2, -13.6, 2.4, 3),
			at(-3.4, -13, 1.8, 5),
			at(10.4, -13.4, 2.1, 0),
			at(13.6, -7.6, 1.7, 2),
			at(-13.2, 2.4, 1.7, 4)
		);
		by.tree_far.push(at(3.4, -15, 1.25, 1), at(-15.8, -8, 1.3, 2), at(15.6, 0.6, 1.1, 3));
		for (const k in by) plant(k, by[k]);
		/* a white fence around the plot, a gate with two lanterns, the letter box beside it */
		const rail = [],
			E = 10.42;
		for (let k = 0; k < 10; k++) {
			const u = (k - 4.5) * 2.084;
			rail.push(
				[u, 0, -E, [1.042, 1.12, 1], 0],
				[-E, 0, u, [1.042, 1.12, 1], Math.PI / 2],
				[E, 0, u, [1.042, 1.12, 1], Math.PI / 2]
			);
			if (k < 5)
				for (const s of [-1, 1]) rail.push([s * (1.35 + (k + 0.5) * 1.814), 0, E, [0.907, 1.12, 1], 0]);
		}
		plant("pickets", rail);
		plant(
			"gatepost",
			[-1.3, 1.3].map(x => [x, 0, E, 1.05])
		);
		plant("letterbox", [[2, 0, E + 0.55, 1.1, -0.2]]);
		/* flowers and bushes outside along the fence, always in small groups */
		const bushes = [],
			beds = [];
		for (const [x, z, n] of [
			[-11.3, -8.4, 3],
			[-11.2, -2.2, 2],
			[-11.3, 5.6, 3],
			[-6.4, 11.3, 3],
			[-3, 11.2, 2],
			[4.4, 11.3, 3],
			[8.8, 11.2, 2],
			[11.3, 8.6, 2],
			[11.2, 2.6, 3],
			[11.3, -4.8, 2],
			[6.2, -11.3, 3],
			[0.8, -11.2, 2],
			[-10.6, -11.2, 2]
		])
			for (let k = 0; k < n; k++) {
				const long = Math.abs(z) > 11 ? 1 : 0,
					d = (k - (n - 1) / 2) * 0.86,
					q = [x + d * long, 0, z + d * (1 - long), k % 2 ? 1.15 : 1.4, k * 2 + x];
				(k === 1 && n === 3 ? beds : bushes).push(q);
			}
		plant("shrub", bushes);
		plant("flower", beds);
		land3.glow([-1.3, 1.3].map(x => [x, 1.19, E, 2.6]));
		land3.fly(
			land3.alive.butterflies([
				[-3, 4, 3],
				[5, -3, 4],
				[3, 11, 2]
			]),
			q => q.lamp < 0.5
		);
		land3.fly(land3.alive.birds(5, [-6, 13, -26, 14]), q => q.lamp < 1);
		land3.fly(
			land3.alive.fireflies(
				[
					[-3, -2, 3],
					[4, 3, 5],
					[-6, 5, 4],
					[6, -6, 4]
				],
				HQ ? 34 : 14
			),
			q => q.lamp > 0.5
		);
	} else
		trees(
			[
				...scatter(
					44,
					54,
					(x, z) => outside(x, z) > 11 && way.at(x, z) > 2.4 && !(z > 12 && Math.abs(x) < 13)
				),
				[-13.4, -9.5, 0.75],
				[-12.6, -13, 0.3],
				[-7.5, -14.2, 0.55],
				[13.6, -8.2, 0.4],
				[12.4, -12.8, 0.85],
				[4.2, -14.6, 0.2],
				[-15, 1.6, 0.5]
			],
			hillY
		);
	if (!land3) {
		const far = tone(pure("#6cc696"), "land");
		for (let k = 0; k < 13; k++) {
			const a = (k / 13) * Math.PI * 2 + 0.2,
				q = 66 + ((k * 5) % 7) * 4,
				h = mesh(
					new THREE.SphereGeometry(1, 20, 6, 0, Math.PI * 2, 0, Math.PI / 2),
					far,
					Math.sin(a) * q,
					LOW - 2,
					Math.cos(a) * q
				);
			h.scale.set(25, 8 + ((k * 3) % 5) * 1.7, 21);
			h.rotation.y = a;
			h.userData.noCast = 1;
		}
	}
	const grid = new THREE.GridHelper(G, G, "#ffffff", "#ffffff");
	grid.material.transparent = true;
	grid.material.opacity = 0.28;
	grid.position.y = 0.02;
	grid.visible = false;
	scene.add(grid);
	/* what shines follows the time of day; one material for all things of a kind, because things are built again after every change */
	const lits = {},
		homeLit = (k, c, n) => {
			if (lits[k + c]) return lits[k + c];
			const x = (lits[k + c] = tone(glowM(c, n), k));
			toned.set(x, [x.color.clone(), 1]);
			setTone(x);
			return x;
		};
	let homePoolM = null;
	const homePool = (g, x, z, w, d = w) => {
		const p = new THREE.Mesh(
			new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2),
			(homePoolM ||= poolMat({color: land3 ? "#e0a052" : "#ffcf96"}))
		);
		p.position.set(x, 0.035, z);
		p.userData.noCast = 1;
		g.add(p);
	};
	/* builders: every item is drawn in code */
	const mats = {};
	const m = (c, o2) => mats[c + JSON.stringify(o2 || {})] || (mats[c + JSON.stringify(o2 || {})] = M(c, o2));
	const add = (g, geo, mat, x, y, z, ry = 0) => {
		const me = new THREE.Mesh(geo, mat);
		me.position.set(x, y, z);
		me.rotation.y = ry;
		g.add(me);
		return me;
	};
	const B = (g, w, h, d, c, x, y, z, o2) => add(g, rbox(w, h, d), m(c, o2), x, y, z),
		K = (g, name, w, h, d, c, x, y, z, ry = 0, o2) => piece(name, w, h, d, m(c, o2), x, y, z, g, ry),
		/* a book of the study rooms in the colours given here (there each place colours its own) */
		bookOf = (geo, cover, mid, top) => {
			const g = geo.clone(),
				c = g.attributes.color,
				by = [cover, mid, top].map(h => new THREE.Color(h));
			for (let i = 0; i < c.count; i++) {
				const a = c.getW(i),
					q = a < 0.1 ? by[0] : a < 0.4 ? by[1] : a < 0.7 ? by[2] : null;
				if (q) c.setXYZW(i, c.getX(i) * q.r, c.getY(i) * q.g, c.getZ(i) * q.b, 1);
			}
			return g;
		},
		seats = new Map(),
		/* desk and chair of the study rooms. x, z: the middle of the desk; the chair stands in front of it (+z) */
		deskSet = (g, x, z, w, d, seat) => {
			K(g, "top", w, 0.08, d, "#f0cd9c", x, 0.735, z);
			K(g, "legs", w - 0.06, 0.7, d - 0.06, "#b97c50", x, 0.35, z);
			if (!seats.has(seat))
				seats.set(seat, chairOf(THREE, "home", {seat, back: "#e0ac78", legs: "#b97c50"}, {foot: null}));
			add(g, seats.get(seat), m("#ffffff", {vertexColors: true}), x, 0, z + 0.7);
			if (CG?.books?.attributes.color?.itemSize === 4) {
				const pm = m("#ffffff", {vertexColors: true});
				add(g, bookOf(CG.books, "#5f8fe0"), pm, x, 0.795, z + 0.05);
				add(g, bookOf(CG.stack, "#ff8d6e", "#f7c64e", "#35b3c2"), pm, x + w / 2 - 0.2, 0.775, z - 0.08);
			} else B(g, 0.42, 0.04, 0.3, "#fffaf0", x, 0.795, z);
		};
	const crown = (g, c, x, y, z, s) => {
		for (const [dx, dy, dz, r] of [
			[0, 0, 0, 0.55],
			[0.3, -0.12, 0.15, 0.38],
			[-0.28, -0.1, -0.12, 0.4],
			[0, 0.32, 0, 0.36]
		])
			add(g, new THREE.SphereGeometry(r * s, 12, 10), m(c), x + dx * s, y + dy * s, z + dz * s);
	};
	const prism = (g, w, h, d, c, x, y, z) => {
		const sh = new THREE.Shape();
		sh.moveTo(-w / 2, 0);
		sh.lineTo(w / 2, 0);
		sh.lineTo(0, h);
		sh.closePath();
		if (CG?.roof) {
			const me = new THREE.Mesh(CG.roof, m(c));
			me.position.set(x, y, z);
			me.scale.set(w, h, d);
			g.add(me);
			return me;
		}
		const me = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, {depth: d, bevelEnabled: false}), m(c));
		me.position.set(x, y, z - d / 2);
		g.add(me);
		return me;
	};
	const win = (g, w, h, x, y, z, ry = 0) => {
		const me = new THREE.Mesh(new THREE.PlaneGeometry(w, h), homeLit("win", "#ffd58e", 1.6));
		me.position.set(x, y, z);
		me.rotation.y = ry;
		g.add(me);
	};
	/* KayKit (CC0) furniture and street things, scaled to the 1-tile grid */
	const KK =
		(name, fit, y = 0, ry = 0) =>
		g => {
			const k = CG?.kk?.[name];
			if (!k) {
				B(g, 0.6, 0.4, 0.6, "#e0ac78", 0, 0.2, 0);
				return;
			}
			const b = k.geo.boundingBox,
				sx = b.max.x - b.min.x,
				sz = b.max.z - b.min.z,
				sc = Math.min(fit[0] / sx, fit[1] / sz, fit[2] ? fit[2] / (b.max.y - b.min.y) : 9);
			const me = new THREE.Mesh(k.geo, k.mat);
			me.scale.setScalar(sc);
			me.position.y = y;
			me.rotation.y = ry;
			g.add(me);
		};
	/* the large goals: many small parts, but one drawing. parts: [shape, colour, x, y, z, turn] */
	const oneOf = (g, parts) => {
		const geo = mergeGeometries(
			parts.map(([geo, c, x = 0, y = 0, z = 0, ry = 0]) => {
				const q = geo.index ? geo.toNonIndexed() : geo,
					col = new THREE.Color(snapC(c)),
					n = q.attributes.position.count;
				q.deleteAttribute("uv");
				q.setAttribute(
					"color",
					new THREE.Float32BufferAttribute(Array.from({length: n}, () => [col.r, col.g, col.b]).flat(), 3)
				);
				return q.rotateY(ry).translate(x, y, z);
			})
		);
		g.add(new THREE.Mesh(geo, m("#ffffff", {vertexColors: true})));
	};
	const cyl = (a, b, h, n = 12) => new THREE.CylinderGeometry(a, b, h, n),
		ball = (R, n = 10) => new THREE.SphereGeometry(R, n + 2, n),
		brick = (w, h, d) => new THREE.BoxGeometry(w, h, d),
		ring = (n, R, f, from = 0) =>
			Array.from({length: n}, (_, i) => {
				const a = from + (i / n) * Math.PI * 2;
				return f(Math.cos(a) * R, Math.sin(a) * R, a, i);
			});
	const BUILD = {
		/* a round garden house to sit in: six posts, a low rail that is open in front, a red roof in two steps, a table and two stools */
		gazebo: g => {
			const SIX = Math.PI / 3;
			oneOf(g, [
				[cyl(1.46, 1.5, 0.12, 6), "#d9d4ec", 0, 0.06, 0, SIX / 2],
				[cyl(1.34, 1.38, 0.1, 6), "#f0cd9c", 0, 0.17, 0, SIX / 2],
				...ring(6, 1.16, (x, z) => [cyl(0.06, 0.07, 1.75, 8), "#fff6e6", x, 1.08, z], SIX),
				...ring(
					6,
					1.0,
					(x, z, a, i) => [brick(1.1, 0.07, 0.07), "#fff6e6", x, 0.72, z, Math.PI / 2 - a],
					SIX / 2
				).filter((_, i) => i !== 1),
				...ring(
					6,
					1.0,
					(x, z, a, i) => [brick(1.1, 0.07, 0.07), "#fff6e6", x, 0.42, z, Math.PI / 2 - a],
					SIX / 2
				).filter((_, i) => i !== 1),
				...ring(
					6,
					1.02,
					(x, z, a) => [brick(1.16, 0.12, 0.08), "#e0ac78", x, 1.94, z, Math.PI / 2 - a],
					SIX / 2
				),
				[cyl(0.62, 1.62, 0.62, 6), "#ff8d6e", 0, 2.3, 0, SIX / 2],
				[cyl(0.02, 0.7, 0.5, 6), "#ff8d6e", 0, 2.84, 0, SIX / 2],
				[ball(0.1), "#f7c64e", 0, 3.12, 0],
				[cyl(0.4, 0.4, 0.06, 20), "#e0ac78", 0, 0.7, 0],
				[cyl(0.06, 0.1, 0.5, 10), "#b97c50", 0, 0.45, 0],
				[cyl(0.19, 0.17, 0.26, 14), "#f77f9f", -0.62, 0.35, 0.1],
				[cyl(0.19, 0.17, 0.26, 14), "#f77f9f", 0.62, 0.35, 0.1],
				[brick(0.24, 0.05, 0.18), "#5f8fe0", 0.06, 0.755, -0.05, 0.3],
				...ring(
					6,
					1.36,
					(x, z, a, i) => [ball(0.15, 7), ["#6cc65f", "#9ad65a"][i % 2], x, 0.18, z],
					SIX
				).filter((_, i) => i !== 0 && i !== 1),
				...ring(
					6,
					1.36,
					(x, z, a, i) => [ball(0.06, 6), i % 2 ? "#ffb3c8" : "#ffd58e", x + 0.05, 0.31, z + 0.06],
					SIX
				).filter((_, i) => i !== 0 && i !== 1)
			]);
		},
		/* a little house in an old tree: thick trunk, platform with a rail, a ladder, a round crown */
		treehouse: g => {
			oneOf(g, [
				[cyl(0.36, 0.56, 3.1, 10), "#a06a45", 0, 1.55, -0.1],
				...ring(4, 0.55, (x, z) => [ball(0.2, 6).scale(1.3, 0.6, 1.3), "#a06a45", x, 0.05, z - 0.1], 0.6),
				[brick(2.5, 0.12, 2.3), "#e0ac78", 0, 1.72, 0.1],
				...[-0.95, -0.32, 0.32, 0.95].map(x => [brick(0.03, 0.02, 2.3), "#b97c50", x, 1.785, 0.1]),
				...[-1, 1].map(k => [brick(0.12, 0.9, 0.12).rotateZ(k * 0.62), "#b97c50", k * 0.62, 1.4, 0.35]),
				[brick(1.5, 1.05, 1.15), "#ffdfc0", -0.32, 2.3, -0.2],
				[brick(0.42, 0.78, 0.05), "#b97c50", -0.66, 2.17, 0.39],
				[ball(0.035, 6), "#f7c64e", -0.53, 2.15, 0.43],
				[brick(0.5, 0.46, 0.04), "#b97c50", 0.04, 2.36, 0.385],
				...[-1, 1].map(k => [
					brick(0.92, 0.1, 1.5).rotateZ(k * -0.62),
					"#ff8d6e",
					-0.32 + k * 0.42,
					3.04,
					-0.2
				]),
				[brick(0.12, 0.12, 1.52), "#e8674f", -0.32, 3.31, -0.2],
				...[-1.18, -0.4, 0.4, 1.18]
					.map(x => [brick(0.07, 0.42, 0.07), "#b97c50", x, 1.98, 1.18])
					.filter((_, i) => i !== 3),
				[brick(1.66, 0.06, 0.07), "#b97c50", -0.39, 2.17, 1.18],
				...[-0.9, -0.1, 0.55].map(z => [brick(0.07, 0.42, 0.07), "#b97c50", 1.18, 1.98, z]),
				[brick(0.07, 0.06, 1.55), "#b97c50", 1.18, 2.17, -0.18],
				...[0.62, 0.98].map(x => [brick(0.06, 2.1, 0.06).rotateX(-0.2), "#e0ac78", x, 0.95, 1.42]),
				...[0.3, 0.6, 0.9, 1.2, 1.5].map(y => [brick(0.36, 0.05, 0.06), "#f0cd9c", 0.8, y, 1.55 - y * 0.2]),
				[ball(0.95, 12), "#6cc65f", 0.15, 3.75, -0.55],
				[ball(0.72, 11), "#3fae78", -0.95, 3.45, -0.75],
				[ball(0.74, 11), "#3fae78", 1.0, 3.35, -0.5],
				[ball(0.62, 11), "#9ad65a", 0.62, 4.15, -0.35],
				[ball(0.55, 11), "#9ad65a", -0.55, 4.05, -0.6]
			]);
			win(g, 0.4, 0.36, 0.04, 2.36, 0.412);
		},
		/* the lighthouse of the story, small enough for a garden: rock, white tower with two red bands, a gallery, a light that is on when the windows of the house are */
		beacon: g => {
			oneOf(g, [
				...ring(
					7,
					0.95,
					(x, z, a, i) => [
						ball(0.4 + (i % 3) * 0.06, 6).scale(1, 0.62, 1),
						i % 2 ? "#a5a8c4" : "#d9d4ec",
						x,
						0.1,
						z
					],
					0.2
				),
				[cyl(1.02, 1.16, 0.34, 20), "#a5a8c4", 0, 0.17, 0],
				[cyl(0.56, 0.86, 3.5, 20), "#fff6e6", 0, 2.05, 0],
				[cyl(0.77, 0.818, 0.56, 20), "#ff8d6e", 0, 1.28, 0],
				[cyl(0.65, 0.698, 0.56, 20), "#ff8d6e", 0, 2.68, 0],
				[cyl(0.86, 0.7, 0.16, 20), "#6f80cc", 0, 3.86, 0],
				...ring(10, 0.8, (x, z) => [cyl(0.02, 0.02, 0.3, 5), "#6f80cc", x, 4.08, z]),
				[new THREE.TorusGeometry(0.8, 0.028, 5, 28).rotateX(Math.PI / 2), "#6f80cc", 0, 4.23, 0],
				[cyl(0.46, 0.46, 0.1, 16), "#fff6e6", 0, 3.98, 0],
				...ring(6, 0.41, (x, z) => [cyl(0.025, 0.025, 0.62, 5), "#6f80cc", x, 4.32, z]),
				[cyl(0.03, 0.62, 0.5, 20), "#ff8d6e", 0, 4.86, 0],
				[ball(0.09), "#f7c64e", 0, 5.14, 0],
				[brick(0.46, 0.78, 0.14), "#b97c50", 0, 0.72, 0.79],
				[cyl(0.23, 0.23, 0.14, 14).rotateX(Math.PI / 2), "#b97c50", 0, 1.1, 0.77],
				[ball(0.035, 6), "#f7c64e", 0.14, 0.72, 0.875],
				[brick(0.66, 0.14, 0.36), "#d9d4ec", 0, 0.3, 1.02],
				[brick(0.8, 0.14, 0.4), "#d9d4ec", 0, 0.14, 1.18],
				...[1.95, 3.25].map(y => [
					cyl(0.17, 0.17, 0.06, 16).rotateX(Math.PI / 2),
					"#6f80cc",
					0,
					y,
					y < 2 ? 0.72 : 0.625
				])
			]);
			for (const y of [1.95, 3.25])
				add(
					g,
					new THREE.CircleGeometry(0.125, 16),
					homeLit("win", "#ffd58e", 1.6),
					0,
					y,
					y < 2 ? 0.752 : 0.657
				);
			add(g, cyl(0.36, 0.36, 0.56, 16), homeLit("win", "#ffd58e", 1.6), 0, 4.32, 0);
		},
		path: g => {
			B(g, 0.98, 0.06, 0.98, "#f1dcb6", 0, 0.03, 0);
			for (const [x, z] of [
				[-0.22, -0.2],
				[0.2, 0.18],
				[0.22, -0.24],
				[-0.2, 0.22]
			])
				B(g, 0.4, 0.07, 0.4, "#e6cda4", x, 0.035, z);
		},
		flower: g => {
			B(g, 0.9, 0.18, 0.9, "#d98a63", 0, 0.09, 0);
			B(g, 0.8, 0.04, 0.8, "#8a5c44", 0, 0.19, 0);
			const cs = ["#ff7a9a", "#ffd25a", "#ffffff", "#b48cff"];
			for (let k = 0; k < 9; k++) {
				const x = -0.27 + (k % 3) * 0.27,
					z = -0.27 + Math.floor(k / 3) * 0.27;
				add(g, new THREE.CylinderGeometry(0.015, 0.015, 0.18, 4), m("#3f9d6c"), x, 0.3, z);
				add(g, new THREE.SphereGeometry(0.08, 8, 6), m(cs[k % 4]), x, 0.42, z);
			}
		},
		bush: g => {
			add(g, new THREE.SphereGeometry(0.5, 12, 10).scale(1, 0.75, 1), m("#6cc65f"), 0, 0.38, 0);
			add(g, new THREE.SphereGeometry(0.3, 10, 8), m("#9ad65a"), 0.2, 0.55, 0.1);
		},
		fence: g => {
			for (const x of [-0.45, 0.45]) B(g, 0.1, 0.7, 0.1, "#e0ac78", x, 0.35, 0);
			for (const y of [0.25, 0.55]) B(g, 1, 0.08, 0.06, "#ffffff", 0, y, 0);
		},
		tree: g => {
			add(g, new THREE.CylinderGeometry(0.1, 0.15, 1.1, 8), m("#a06a45"), 0, 0.55, 0);
			crown(g, "#6cc65f", 0, 1.45, 0, 1);
		},
		sakura: g => {
			add(g, new THREE.CylinderGeometry(0.1, 0.16, 1.1, 8), m("#a06a45"), 0, 0.55, 0);
			crown(g, "#ffb3c8", 0, 1.5, 0, 1.05);
			for (let k = 0; k < 6; k++)
				add(
					g,
					new THREE.CircleGeometry(0.06, 5).rotateX(-Math.PI / 2),
					m("#f8c8d8"),
					((k % 3) - 1) * 0.4,
					0.02,
					k > 2 ? 0.3 : -0.3
				);
		},
		lamp: g => {
			add(g, new THREE.CylinderGeometry(0.05, 0.08, 2, 8), m("#6f80cc"), 0, 1, 0);
			B(g, 0.24, 0.32, 0.24, "#6f80cc", 0, 2.1, 0);
			add(g, new THREE.BoxGeometry(0.18, 0.24, 0.18), homeLit("lamp", "#ffd58e", 2.4), 0, 2.1, 0);
			add(g, new THREE.ConeGeometry(0.2, 0.16, 4).rotateY(Math.PI / 4), m("#6f80cc"), 0, 2.33, 0);
			homePool(g, 0, 0, 3.6);
		},
		vending: g => {
			B(g, 0.7, 1.5, 0.5, "#ea5463", 0, 0.75, 0);
			add(g, new THREE.PlaneGeometry(0.5, 0.8), glowM("#cfe8ff", 1.5), 0, 0.95, 0.255);
			for (let k = 0; k < 4; k++)
				B(g, 0.08, 0.14, 0.04, ["#ff6a5a", "#5ab0ff", "#ffd25a", "#6ad87a"][k], -0.15 + k * 0.1, 1.05, 0.27);
		},
		...(() => {
			return {
				sofa: KK("couch_pillows", [1.8, 0.9]),
				armchair: KK("armchair_pillows", [0.85, 0.85]),
				bed: KK("bed_single_A", [0.9, 1.85]),
				shelf: KK("cabinet_medium_decorated", [0.9, 0.6]),
				floorlamp: KK("lamp_standing", [0.5, 0.5, 1.5]),
				lowtable: KK("table_low", [1.7, 0.8]),
				cactus: KK("cactus_medium_A", [0.6, 0.6]),
				rug: KK("rug_oval_A", [1.9, 0.95]),
				frame: KK("pictureframe_standing_A", [0.45, 0.45]),
				crate: KK("crate_carrots", [0.75, 0.75]),
				ctable: KK("table_round_A_small_decorated", [0.85, 0.85]),
				hydrant: KK("firehydrant", [0.4, 0.4]),
				watertower: KK("watertower", [1.8, 1.8])
			};
		})(),
		bench: g => {
			for (const x of [-0.75, 0.75]) {
				B(g, 0.08, 0.42, 0.4, "#6f80cc", x, 0.21, 0);
			}
			for (let k = 0; k < 3; k++) B(g, 1.7, 0.05, 0.12, "#e0ac78", 0, 0.44, -0.13 + k * 0.13);
			for (let k = 0; k < 2; k++) B(g, 1.7, 0.1, 0.04, "#e0ac78", 0, 0.62 + k * 0.14, 0.2);
		},
		desk: g => deskSet(g, 0, -0.2, 1.2, 0.66, "#ff8d6e"),
		pond: g => {
			const w = new THREE.Mesh(
				new THREE.CircleGeometry(1, 32).scale(1.4, 0.9, 1).rotateX(-Math.PI / 2),
				m("#5fc0f0")
			);
			w.position.y = 0.04;
			g.add(w);
			for (let k = 0; k < 14; k++) {
				const a = (k / 14) * Math.PI * 2;
				add(
					g,
					new THREE.SphereGeometry(0.17, 8, 6).scale(1, 0.6, 1),
					m("#d9d4ec"),
					Math.cos(a) * 1.45,
					0.07,
					Math.sin(a) * 0.95
				);
			}
			add(g, new THREE.CircleGeometry(0.18, 10).rotateX(-Math.PI / 2), m("#9ad65a"), 0.4, 0.05, 0.2);
		},
		fountain: g => {
			add(g, new THREE.CylinderGeometry(1.35, 1.45, 0.45, 28), m("#ffffff"), 0, 0.22, 0);
			const w = new THREE.Mesh(
				new THREE.CircleGeometry(1.2, 28).rotateX(-Math.PI / 2),
				glowM("#7ac8ff", 1.1)
			);
			w.position.y = 0.42;
			g.add(w);
			add(g, new THREE.CylinderGeometry(0.14, 0.2, 1, 12), m("#ffffff"), 0, 0.9, 0);
			add(g, new THREE.CylinderGeometry(0.55, 0.3, 0.18, 20), m("#ffffff"), 0, 1.45, 0);
			add(g, new THREE.SphereGeometry(0.16, 12, 10), glowM("#bfe6ff", 1.6), 0, 1.7, 0);
		},
		statue: g => {
			B(g, 1.2, 0.5, 1.2, "#ffffff", 0, 0.25, 0);
			B(g, 0.9, 0.2, 0.9, "#cfd0e0", 0, 0.6, 0);
			add(g, new THREE.SphereGeometry(0.4, 20, 16), glowM("#ffe2a0", 2.2), 0, 1.25, 0);
			const halo = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.03, 6, 32), glowM("#ffd27a", 1.8));
			halo.position.y = 1.25;
			halo.rotation.x = Math.PI / 2.4;
			g.add(halo);
		},
		house: g => {
			B(g, 2.6, 1.9, 2.4, "#fff6e6", 0, 0.95, 0);
			prism(g, 3, 1.2, 2.8, "#ff8d6e", 0, 1.9, 0);
			B(g, 0.3, 0.8, 0.3, "#e8674f", 0.8, 2.6, -0.3);
			B(g, 0.6, 1.1, 0.05, "#b97c50", 0, 0.55, 1.21);
			for (const x of [-0.8, 0.8]) win(g, 0.5, 0.5, x, 1.15, 1.215);
			win(g, 0.5, 0.5, 1.31, 1.15, 0, Math.PI / 2);
			B(g, 2.8, 0.1, 0.4, "#e0ac78", 0, 0.05, 1.5);
		},
		cafe: g => {
			B(g, 3.6, 2.1, 2.6, "#ffe9cc", 0, 1.05, 0);
			B(g, 3.8, 0.25, 2.8, "#35b3c2", 0, 2.2, 0);
			for (let k = 0; k < 3; k++) win(g, 0.9, 1, -1.1 + k * 1.1, 1.1, 1.31);
			const c = document.createElement("canvas");
			c.width = 64;
			c.height = 16;
			const x2 = c.getContext("2d");
			for (let k = 0; k < 8; k++) {
				x2.fillStyle = k % 2 ? "#ffffff" : "#35b3c2";
				x2.fillRect(k * 8, 0, 8, 16);
			}
			const tx = new THREE.CanvasTexture(c);
			tx.colorSpace = THREE.SRGBColorSpace;
			const aw = new THREE.Mesh(
				new THREE.PlaneGeometry(3.6, 0.9),
				M("#ffffff", {map: tx, side: THREE.DoubleSide})
			);
			aw.position.set(0, 1.85, 1.6);
			aw.rotation.x = -1;
			g.add(aw);
			for (const x of [-1, 1]) {
				add(g, new THREE.CylinderGeometry(0.3, 0.3, 0.05, 12), m("#ffffff"), x, 0.7, 2.2);
				B(g, 0.05, 0.7, 0.05, "#333", x, 0.35, 2.2);
			}
		},
		books: g => {
			B(g, 3.6, 2.6, 2.6, "#7fb2ec", 0, 1.3, 0);
			B(g, 3.8, 0.3, 2.8, "#4f74c8", 0, 2.75, 0);
			add(g, new THREE.PlaneGeometry(2.6, 1.2), glowM("#ffe3b0", 1.3), 0, 1.2, 1.305);
			const pal = ["#ff8d6e", "#74cf93", "#f7c64e", "#8a63b8", "#ffffff"];
			for (let r = 0; r < 2; r++)
				for (let k = 0; k < 12; k++)
					B(g, 0.16, 0.36, 0.08, pal[(k + r * 2) % 5], -1.1 + k * 0.2, 0.85 + r * 0.5, 1.33);
			B(g, 2, 0.4, 0.08, "#fffaf0", 0, 2.25, 1.33);
		},
		clock: g => {
			B(g, 1.6, 4.2, 1.6, "#fff0d8", 0, 2.1, 0);
			add(g, new THREE.ConeGeometry(1.3, 1.2, 4).rotateY(Math.PI / 4), m("#4f74c8"), 0, 4.8, 0);
			add(g, new THREE.CircleGeometry(0.5, 24), glowM("#fff5dc", 1.4), 0, 3.4, 0.81);
			const h1 = B(g, 0.05, 0.32, 0.02, "#34407a", 0, 3.4, 0.83);
			h1.geometry = h1.geometry.clone().translate(0, 0.16, 0);
			h1.rotation.z = -0.9;
			const h2 = B(g, 0.05, 0.42, 0.02, "#34407a", 0, 3.4, 0.83);
			h2.geometry = h2.geometry.clone().translate(0, 0.21, 0);
			B(g, 0.7, 1.2, 0.05, "#b97c50", 0, 0.6, 0.81);
		}
	};
	if (CG?.kk)
		Object.assign(BUILD, {
			bench: KK("bench", [1.8, 0.8]),
			lamp: g => {
				KK("streetlight", [0.6, 0.6, 2.4])(g);
				homePool(g, 0, 0, 3.6);
			},
			bush: KK("bush", [0.9, 0.9])
		});
	/* the shapes of the new town, one per thing (tools/blender/town/houses/home.py) */
	/* light on the lawn: how wide around it, and of a house how far in front of its door */
	const POOL = {
		lamp: [6.4],
		floorlamp: [4.6],
		vending: [4, 0.6],
		statue: [6],
		beacon: [8],
		gazebo: [7],
		house: [7.4, 1.9],
		cafe: [8.4, 1.9],
		books: [8.4, 1.9],
		clock: [6, 1.2],
		treehouse: [6]
	};
	if (land3)
		for (const t of Object.keys(CATALOG)) {
			const src = land3.parts[t];
			if (!src) continue;
			BUILD[t] = g => {
				const me = new THREE.Mesh(src.geometry, land3.stone);
				me.userData.fine = me.userData.shared = true;
				g.add(me);
				if (POOL[t]) homePool(g, 0, POOL[t][1] || 0, POOL[t][0]);
			};
		}
	const itemsG = new THREE.Group(),
		/* things of the living room stand on a terrace of boards: every cell under them, and the gaps between them */
		LIVING = new Set(["sofa", "armchair", "bed", "shelf", "floorlamp", "lowtable", "rug", "frame", "desk"]),
		/* these may stand on the boards as well, but bring none */
		POTS = new Set(["cactus", "crate", "ctable", "vending", "lamp"]),
		DECK = 0.1,
		deckG = new THREE.Group();
	scene.add(itemsG, deckG);
	const deckOf = () => {
		const own = new Set(),
			others = new Set(),
			near = (set, x, z, all) => {
				for (let a = -1; a < 2; a++)
					for (let b = -1; b < 2; b++) if (set.has(x + a + "," + (z + b)) !== all) return !all;
				return all;
			};
		for (const it of things()) {
			const [w, d] = fp(it.t, it.r);
			for (let a = 0; a < w; a++)
				for (let b = 0; b < d; b++) {
					const c = it.x + a + "," + (it.z + b);
					if (LIVING.has(it.t)) own.add(c);
					else if (!POTS.has(it.t)) others.add(c);
				}
		}
		if (!own.size) return own;
		const wide = new Set();
		for (let x = -2; x < G + 2; x++)
			for (let z = -2; z < G + 2; z++) if (near(own, x, z, false)) wide.add(x + "," + z);
		for (const c of wide) {
			const [x, z] = c.split(",").map(Number);
			if (!others.has(c) && !onHouse(x, z) && near(wide, x, z, true)) own.add(c);
		}
		return own;
	};
	const buildDeck = shine => {
		for (const o of deckG.children.splice(0)) o.geometry.dispose();
		const cells = land3 ? deckOf() : new Set();
		if (!cells.size) return cells;
		const list = [],
			bit = (w, h, d, x, y, z, c, pat, open) => {
				const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(),
					uv = g.attributes.uv,
					p = g.attributes.position;
				g.translate(x, y, z);
				/* the boards run on from cell to cell */
				for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) + 20, p.getZ(i) + 20 + p.getY(i));
				list.push(land3.clay.paint(g, c, pat, open));
			};
		for (const c of cells) {
			const [x, z] = c.split(",").map(Number),
				cx = x - G / 2 + 0.5,
				cz = z - G / 2 + 0.5;
			bit(1, DECK, 1, cx, DECK / 2, cz, "woodL", "boards", 1);
			for (const [a, b] of [
				[1, 0],
				[-1, 0],
				[0, 1],
				[0, -1]
			])
				if (!cells.has(x + a + "," + (z + b)))
					bit(
						a ? 0.09 : 1.09,
						DECK + 0.03,
						a ? 1.09 : 0.09,
						cx + a * 0.5,
						(DECK + 0.03) / 2,
						cz + b * 0.5,
						"white",
						"plain",
						1
					);
		}
		/* over the largest square of boards a light frame of wood, a cloth roof along its back and a chain of lamps in front: a room without walls, not a house that has lost
		   them. The cloth covers only the back edge: from the camera it lies behind the furniture */
		let best = null;
		for (const c of cells) {
			const [x, z] = c.split(",").map(Number);
			let wide = 99;
			for (let d = 1; cells.has(x + "," + (z + d - 1)); d++) {
				let w = 0;
				while (w < wide && cells.has(x + w + "," + (z + d - 1))) w++;
				wide = w;
				if (w >= 3 && d >= 2 && w * d > (best?.a || 0)) best = {a: w * d, x, z, w, d};
			}
		}
		if (best) {
			const x0 = best.x - G / 2,
				x1 = x0 + best.w,
				z0 = best.z - G / 2,
				z1 = z0 + best.d,
				back = 2.42,
				front = 2.12,
				n = Math.max(3, Math.round(best.w / 0.62)),
				w = (x1 - x0 + 0.3) / n,
				strip = (q, y0, y1, u0, u1, c) => {
					const g = new THREE.PlaneGeometry(1, 1, 1, q.length - 1).toNonIndexed(),
						p = g.attributes.position;
					for (let i = 0; i < p.count; i++) {
						const [z, y] = q[Math.round((0.5 - p.getY(i)) * (q.length - 1))];
						p.setXYZ(i, p.getX(i) < 0 ? u0 : u1, y, z);
					}
					g.computeVertexNormals();
					list.push(land3.clay.paint(g, c, "plain", 1));
				};
			for (const [x, z, h] of [
				[x0, z0, back],
				[x1, z0, back],
				[x0, z1, front],
				[x1, z1, front]
			]) {
				bit(0.12, h, 0.12, x, h / 2, z, "woodL", "plain", 1);
				bit(0.2, 0.1, 0.2, x, DECK + 0.05, z, "white", "plain", 1);
			}
			bit(x1 - x0 + 0.5, 0.1, 0.1, (x0 + x1) / 2, back, z0, "woodL", "plain", 1);
			bit(x1 - x0 + 0.5, 0.1, 0.1, (x0 + x1) / 2, front, z1, "woodL", "plain", 1);
			for (const x of [x0, x1]) {
				const L = Math.hypot(z1 - z0, back - front) + 0.36,
					g = new THREE.BoxGeometry(0.1, 0.1, L).toNonIndexed();
				g.rotateX(Math.atan2(back - front, z1 - z0)).translate(x, (back + front) / 2 + 0.08, (z0 + z1) / 2);
				list.push(land3.clay.paint(g, "woodL", "plain", 1));
			}
			/* the cloth: stripes that hang down a little, with a short edge in front */
			const y = z => back + 0.16 - ((back - front) * (z - z0)) / (z1 - z0),
				deep = Math.min(1.25, (z1 - z0) * 0.42),
				q = [
					[z0 - 0.16, y(z0 - 0.16)],
					[z0 + deep * 0.5, y(z0 + deep * 0.5) - 0.07],
					[z0 + deep, y(z0 + deep)],
					[z0 + deep + 0.03, y(z0 + deep) - 0.2]
				];
			for (let i = 0; i < n; i++)
				strip(q, 0, 0, x0 - 0.15 + i * w, x0 - 0.15 + (i + 1) * w, i % 2 ? "white" : "coral");
			/* the lamps */
			const m = Math.max(5, Math.round((x1 - x0) * 1.5));
			for (let i = 0; i < m; i++) {
				const u = (i + 0.5) / m,
					yy = front - 0.1 - 0.34 * 4 * u * (1 - u),
					x = x0 + (x1 - x0) * u,
					b = new THREE.IcosahedronGeometry(0.062, 1);
				if (b.attributes.uv.count) b.translate(x, yy, z1);
				list.push(land3.clay.paint(b, ["lamp", "gold", "lamp", "yellow"][i % 4], "lamp", 1));
				const u2 = (i + 1.5) / m,
					a = i + 1 < m ? [x0 + (x1 - x0) * u2, front - 0.1 - 0.34 * 4 * u2 * (1 - u2)] : [x1, front],
					L = Math.hypot(a[0] - x, a[1] - yy),
					cord = new THREE.BoxGeometry(L, 0.014, 0.014).toNonIndexed();
				cord.rotateZ(Math.atan2(a[1] - yy, a[0] - x)).translate((x + a[0]) / 2, (yy + a[1]) / 2 + 0.05, z1);
				list.push(land3.clay.paint(cord, "navy", "plain", 1));
				if (i % 2) shine.push([x, yy, z1 + 0.05, 0.9]);
			}
		}
		const me = new THREE.Mesh(mergeGeometries(list), land3.stone);
		me.receiveShadow = HQ;
		me.castShadow = HQ && !!best;
		me.userData.fine = true;
		deckG.add(me);
		return cells;
	};
	const byKey = new Map();
	const fp = (t, r) => {
		const [, w, d] = CATALOG[t];
		return r % 2 ? [d, w] : [w, d];
	};
	const toWorld = it => {
		const [w, d] = fp(it.t, it.r);
		return [it.x - G / 2 + w / 2, it.z - G / 2 + d / 2];
	};
	/* tools/itemshots.mjs takes the pictures of the shop from these */
	if (location.search.includes("ff-test")) window.__ffBuild = {BUILD, THREE, land: !!land3};
	const makeItem = it => {
		const g = new THREE.Group();
		BUILD[it.t](g);
		g.rotation.y = (-it.r * Math.PI) / 2;
		const [x, z] = toWorld(it);
		g.position.set(x, 0, z);
		g.userData.key = it.k;
		g.traverse(me => {
			if (me.isMesh) {
				me.userData.key = it.k;
				if (HQ && !me.material.isMeshBasicMaterial && !me.material.isShaderMaterial) {
					me.castShadow = true;
					me.receiveShadow = true;
				}
			}
		});
		return g;
	};
	/* the soft shade at the foot of everything (standOn) follows every change */
	let stood = null,
		halos3 = null;
	const homeG = new THREE.Group();
	scene.add(homeG);
	/* a bank of flowers along the fence and the path, so that an empty garden is pretty too. It takes no room: where a thing stands, or is put down, the flowers give way */
	const posies = [];
	if (land3) {
		let r4 = 41;
		const rr = () => (r4 = (r4 * 16807) % 2147483647) / 2147483647,
			list = [[], []],
			put = (x, z, k = 1) =>
				list[posies.length++ % 5 < 3 ? 0 : 1].push([x, 0, z, k * (0.85 + rr() * 0.4), rr() * 6]);
		posies.length = 0;
		/* [first, last] along each side: north, west, east, south */
		for (const [side, a, b] of [
			["n", -3.6, 0.6],
			["n", 3.2, 9.4],
			["w", -1.4, 2.4],
			["w", 4.6, 9.4],
			["e", -8.6, -4.6],
			["e", -1.8, 3.2],
			["e", 6.2, 9.2],
			["s", -8.8, -5],
			["s", -3.4, -1.9],
			["s", 1.9, 5.4],
			["s", 7.2, 9.4]
		])
			for (let u = a; u <= b; u += 0.62 + rr() * 0.2) {
				const e = 9.98 - rr() * 0.16;
				put(...(side === "n" ? [u, -e] : side === "s" ? [u, e] : side === "w" ? [-e, u] : [e, u]));
			}
		for (let i = 0; i + 1 < inside.length - 1; i++) {
			const [ax, az] = inside[i],
				[bx, bz] = inside[i + 1],
				L = Math.hypot(bx - ax, bz - az);
			for (let u = 0.5; u < L; u += 0.72)
				for (const q of [-1, 1]) {
					if (rr() < 0.42) continue;
					const w = q * (1.02 + rr() * 0.16),
						t = u / L;
					put(ax + (bx - ax) * t + ((bz - az) / L) * w, az + (bz - az) * t - ((bx - ax) / L) * w, 0.9);
				}
		}
		posies.length = 0;
		/* the light quality has half of them */
		if (!HQ) list.forEach((l, i) => (list[i] = l.filter((_, k) => k % 2)));
		list.forEach((l, i) => {
			const im = land3.plant(i ? "posy_b" : "posy_a", l);
			if (im) posies.push([im, l, l.map((_, k) => (im.getMatrixAt(k, o.matrix), o.matrix.clone()))]);
		});
	}
	const bloomAround = full => {
		for (const [im, l, ms] of posies) {
			let n = 0;
			l.forEach(([x, , z], k) => {
				const a = Math.min(G - 1, Math.max(0, Math.floor(x + G / 2))),
					b = Math.min(G - 1, Math.max(0, Math.floor(z + G / 2)));
				if (!full.has(a + "," + b)) im.setMatrixAt(n++, ms[k]);
			});
			im.count = n;
			im.instanceMatrix.needsUpdate = true;
		}
	};
	/* what belongs to the things and is drawn in one piece for all of them: the glow of the lamps [thing, light] and the dark rim at the foot. away: things that give way for a moment (guests.js) */
	let shine = [];
	const around = (away = new Set()) => {
		if (halos3) {
			scene.remove(halos3);
			halos3.geometry.dispose();
			halos3.material.dispose();
		}
		halos3 = land3 ? land3.glow(shine.filter(([g]) => !away.has(g)).map(([, l]) => l)) : null;
		stood?.([...itemsG.children.filter(g => !away.has(g)), homeG]);
	};
	const draw = () => {
		for (const g of byKey.values()) {
			itemsG.remove(g);
			g.traverse(me => !me.userData.shared && me.geometry?.dispose());
		}
		byKey.clear();
		const lit = [],
			deck = buildDeck(lit),
			full = new Set(deck);
		shine = lit.map(l => [null, l]);
		for (const it of things()) {
			const g = makeItem(it);
			if (deck.has(it.x + "," + it.z)) g.position.y = DECK;
			itemsG.add(g);
			byKey.set(it.k, g);
			g.updateMatrixWorld(true);
			const [w, d] = fp(it.t, it.r);
			for (let a = 0; a < w; a++) for (let b = 0; b < d; b++) full.add(it.x + a + "," + (it.z + b));
			for (const [x, y, z, k, c] of land3?.parts[it.t]?.userData.lamps || [])
				shine.push([g, [...g.localToWorld(new THREE.Vector3(x, y, z)).toArray(), k * 6.5, c]]);
		}
		bloomAround(full);
		around();
	};
	draw();
	const occupied = skip => {
		const set = new Set();
		for (const it of MC.items) {
			if (it.k === skip) continue;
			const [w, d] = fp(it.t, it.r);
			for (let a = 0; a < w; a++) for (let b = 0; b < d; b++) set.add(it.x + a + "," + (it.z + b));
		}
		return set;
	};
	const fits = (t, x, z, r, skip) => {
		const [w, d] = fp(t, r);
		if (x < 0 || z < 0 || x + w > G || z + d > G) return false;
		for (let a = 0; a < w; a++) for (let b = 0; b < d; b++) if (onHouse(x + a, z + b)) return false;
		const occ2 = occupied(skip);
		for (let a = 0; a < w; a++) for (let b = 0; b < d; b++) if (occ2.has(x + a + "," + (z + b))) return false;
		return true;
	};
	/* editing state: placing a new thing, or moving one that is already out */
	let mode = null,
		ghost = null,
		foot = null,
		hover = null,
		selKey = null;
	const footMat = new THREE.MeshBasicMaterial({
		color: "#6ad87a",
		transparent: true,
		opacity: 0.35,
		depthWrite: false
	});
	const clearGhost = () => {
		if (ghost) {
			scene.remove(ghost);
			ghost = null;
		}
		if (foot) {
			scene.remove(foot);
			foot = null;
		}
	};
	const startGhost = (t, r) => {
		clearGhost();
		ghost = new THREE.Group();
		BUILD[t](ghost);
		ghost.traverse(me => {
			if (me.isMesh) {
				const from = me.material;
				me.material = from.clone();
				me.material.onBeforeCompile = from.onBeforeCompile;
				me.material.customProgramCacheKey = from.customProgramCacheKey;
				me.material.transparent = true;
				me.material.opacity = 0.6;
				me.material.depthWrite = false;
			}
		});
		ghost.rotation.y = (-r * Math.PI) / 2;
		scene.add(ghost);
		foot = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), footMat);
		foot.position.y = 0.03;
		scene.add(foot);
		ghost.visible = foot.visible = false;
	};
	const bar = $("myAct");
	/* tray: the bar shows the things that wait to be placed */
	let tray = false;
	const btn = (a, i, k, main) =>
			`<button type="button" class="btn${main ? " main" : ""}" data-a="${a}">${ic(i)}<span>${esc(t(k))}</span></button>`,
		head = (k, x) => `<p class="lbl">${k ? thumb(k) : ""}<b>${esc(x)}</b></p>`;
	const showBar = () => {
		if (mode) {
			bar.innerHTML =
				head(mode.t, t(mode.move ? "myMove" : "myPlace")) +
				`<div class="mya">${btn("rot", "turn", "rot")}${btn("cancel", "back", "cancel")}</div>`;
			bar.hidden = false;
		} else if (selKey != null) {
			const it = MC.items.find(i => i.k === selKey);
			if (!it) {
				selKey = null;
				return showBar();
			}
			bar.innerHTML =
				head(it.t, itemName(it.t)) +
				`<div class="mya">${btn("rot", "turn", "rot")}${btn("move", "move", "move")}${btn("stash", "box", "stash")}${btn("done", "check", "hmOk")}</div>`;
			bar.hidden = false;
		} else if (tray) {
			const list = Object.entries(MC.inv).filter(([, n]) => n > 0);
			bar.innerHTML =
				`<p class="lbl"><b>${esc(t(list.length ? "hmPick" : "invEmpty"))}</b><button type="button" class="close" data-a="shut" aria-label="閉じる">✕</button></p><div class="myt">` +
				list
					.map(
						([k, n]) =>
							`<button type="button" data-put="${esc(k)}">${thumb(k)}<b>${esc(itemName(k))}</b>${n > 1 ? `<em>×${esc(n)}</em>` : ""}</button>`
					)
					.join("") +
				`<button type="button" data-a="shop">${ic("store")}<b>${esc(t("shop"))}</b></button></div>`;
			bar.hidden = false;
		} else {
			bar.hidden = true;
			goBack();
		}
		$("myBar").hidden = !!mode;
		grid.visible = !!mode || selKey != null;
		showHand();
		site.request();
	};
	/* the thing in the hand, or the chosen one, never stands behind the bar or outside the picture: the garden comes into sight from above, with it in the middle of
	   what is free. A garden that shows it already stays as it is, and a finger on the garden stops the way.
	   When the bar closes, the camera sinks: it looks as flat as the student had it before, with the same place of the garden in the middle, now with the house and the
	   sky behind it */
	let flight = 0,
		/* away: the garden is seen from above; tilt: how the student saw it before; homeward: on the way back, which a finger does not stop */
		away = false,
		tilt = 0,
		homeward = false;
	const mid = new THREE.Vector2();
	controls.addEventListener("start", () => {
		if (!homeward) flight++;
	});
	const glide = (to, end) => {
		const c0 = camera.position.clone(),
			t0 = controls.target.clone(),
			from = performance.now(),
			me = ++flight,
			run = n => {
				if (me !== flight || site.dead) return;
				const k = REDUCED ? 1 : Math.min(1, Math.max(0, n - from) / 600),
					e = 1 - Math.pow(1 - k, 3);
				camera.position.lerpVectors(c0, to.pos, e);
				controls.target.lerpVectors(t0, to.tg, e);
				controls.update();
				site.request("camera");
				if (k < 1) requestAnimationFrame(run);
				else end?.();
			};
		run(from);
	};
	const goBack = () => {
		/* no size: another page is open. The garden is looked at again when it is shown (look) */
		if (!away || !stage.clientWidth) return;
		away = false;
		if (P.homeSit) return site.home();
		camera.updateMatrixWorld();
		const ray = new THREE.Raycaster(),
			at = new THREE.Vector3();
		ray.setFromCamera(mid, camera);
		if (!ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), at)) return;
		const h = stage.clientHeight,
			/* the free part ends over the button 飾る */
			end = $("menu").getBoundingClientRect().top - stage.getBoundingClientRect().top - 70,
			up = (1 - (64 + end) / h) * Math.tan((camera.fov * Math.PI) / 360),
			az = controls.getAzimuthalAngle(),
			/* how far under the horizon the camera looks, and how far under it the place is seen */
			dip = Math.PI / 2 - tilt,
			low = Math.max(0.12, dip - Math.atan(up)),
			ray0 = (a, d) =>
				new THREE.Vector3(Math.sin(az) * Math.cos(a), Math.sin(a), Math.cos(az) * Math.cos(a)).multiplyScalar(
					d
				),
			pos = ray0(low, Math.max(9, camera.position.distanceTo(at) * 0.85)).add(at);
		homeward = true;
		glide({pos, tg: pos.clone().sub(ray0(dip, pos.y / Math.sin(dip)))}, () => (homeward = false));
	};
	/* where a thing of the garden stands, or the one in the hand */
	const spotOf = k => {
		if (k == null) return mode ? ghost?.position.clone() : null;
		const it = MC.items.find(i => i.k === k);
		if (!it) return null;
		const [w, d] = fp(it.t, it.r);
		return new THREE.Vector3(it.x + w / 2 - G / 2, 0, it.z + d / 2 - G / 2);
	};
	const showHand = () => {
		const at = spotOf(mode ? null : selKey);
		/* no size: another page is open. It is looked for when the garden is shown again (fit) */
		if (!at || bar.hidden || !stage.clientWidth) return;
		if (homeward) {
			homeward = false;
			away = true;
			flight++;
		}
		camera.updateMatrixWorld();
		const s = stage.getBoundingClientRect(),
			b = bar.getBoundingClientRect(),
			p = at.clone().project(camera),
			x = ((p.x + 1) / 2) * s.width,
			y = ((1 - p.y) / 2) * s.height,
			/* the bar stands on the bar of the app or, on a phone on its side, right of the free part */
			aside = b.left - s.left > s.width * 0.45,
			tray = $("menu").getBoundingClientRect().top - s.top,
			beside = x < b.left - s.left - 50 || x > b.right - s.left + 50,
			head = 64;
		/* a message may stand on the bar. A very low picture has no room for it, and in one lower still nothing moves */
		let low = (aside ? tray : b.top - s.top) - 84;
		if (low < head + 90) low += 76;
		if (low < head + 90) return;
		if (p.z < 1 && x > 40 && x < s.width - 40 && y > head + 36 && y < (beside ? tray - 24 : low)) return;
		if (!away) tilt = controls.getPolarAngle();
		away = true;
		const r = s.height < 500 ? 3.4 : 4.5,
			right = aside ? s.right - b.left + 16 : 16;
		mid.set((16 + s.width - right) / s.width - 1, 1 - (head + low) / s.height);
		glide(
			frameOn(
				[-r, r].flatMap(a => [-r, r].map(c => new THREE.Vector3(at.x + a, 0, at.z + c))),
				controls.getAzimuthalAngle(),
				0.7,
				[16, right, head, s.height - low]
			)
		);
	};
	const setHover = (x, z) => {
		if (!mode) return;
		hover = [x, z];
		const [w, d] = fp(mode.t, mode.r);
		const ok = fits(mode.t, x, z, mode.r, mode.move);
		const wx = x - G / 2 + w / 2,
			wz = z - G / 2 + d / 2;
		ghost.position.set(wx, 0, wz);
		ghost.rotation.y = (-mode.r * Math.PI) / 2;
		foot.position.set(wx, 0.03, wz);
		foot.scale.set(w, 1, d);
		footMat.color.set(ok ? "#6ad87a" : "#ff6a5a");
		ghost.visible = foot.visible = true;
		site.request();
	};
	const tileAt = ray => {
		const h = ray.intersectObject(ground, false)[0];
		if (!h) return null;
		const [w, d] = mode ? fp(mode.t, mode.r) : [1, 1];
		return [Math.round(h.point.x + G / 2 - w / 2), Math.round(h.point.z + G / 2 - d / 2)];
	};
	const commit = () => {
		saveMC();
		draw();
		updateMenu();
		site.request();
	};
	const my = {
		/* the house, the desk and the wardrobe never change: few draw calls. What shines by itself follows the hour on its own */
		fixed() {
			const out = new Set();
			homeG.userData.unit = 1;
			homeG.traverse(o => {
				if (o.isMesh && !o.material.isMeshBasicMaterial) out.add(o);
			});
			return out;
		},
		keep(list) {
			for (const o of list) {
				o.parent = null;
				homeG.add(o);
				o.layers.set(1);
			}
		},
		around,
		stands(f) {
			stood = f;
			f([itemsG, homeG]);
		},
		place(t) {
			if (!(MC.inv[t] > 0)) return;
			selKey = null;
			mode = {t, r: 0};
			startGhost(t, 0);
			if (hover) setHover(...hover);
			else setHover(G / 2 - 1, G / 2 - 1);
			showBar();
		},
		look: () => (bar.hidden ? goBack() : showHand()),
		/* at the desk nobody decorates: what was in the hand is in もちもの again */
		rest() {
			mode = selKey = null;
			tray = away = false;
			clearGhost();
			showBar();
		},
		/* a purchase was given back: the thing in the hand or in the garden is gone */
		unplace(t) {
			if (mode && (mode.move == null ? mode.t === t : !MC.items.some(i => i.k === mode.move))) {
				mode = null;
				clearGhost();
			}
			selKey = null;
			draw();
			showBar();
		},
		move(ray) {
			if (!mode) return;
			const tl = tileAt(ray);
			if (tl) setHover(...tl);
		},
		click(ray) {
			if (mode) {
				/* the second half of a double tap on the price or in もちもの */
				if (performance.now() - mode.at < TWICE) return;
				const it = MC.items.find(i => i.k === mode.move);
				/* given back meanwhile, or used up in another tab */
				if (mode.move != null ? !it : !(MC.inv[mode.t] > 0)) return my.act("cancel");
				const tl = tileAt(ray) || hover;
				if (!tl) return;
				const [x, z] = tl;
				if (!fits(mode.t, x, z, mode.r, mode.move)) {
					msg("m_noRoom");
					return;
				}
				if (it) Object.assign(it, {x, z, r: mode.r});
				else {
					/* p: when it was put down, for the quests (js/quests.js) */
					MC.items.push({k: MC.nk++, t: mode.t, x, z, r: mode.r, p: now()});
					MC.inv[mode.t]--;
					msg("m_placed", {n: itemName(mode.t)});
				}
				const keep = mode.move == null && MC.inv[mode.t] > 0 && mode.t === "path" ? mode.t : null;
				mode = null;
				clearGhost();
				commit();
				if (keep) my.place(keep);
				else showBar();
				return;
			}
			const h = ray.intersectObjects(itemsG.children, true)[0];
			selKey = h ? h.object.userData.key : null;
			showBar();
		},
		act(a) {
			if (a === "cancel") {
				mode = null;
				clearGhost();
				showBar();
				return;
			}
			if (a === "rot") {
				if (mode) {
					mode.r = (mode.r + 1) % 4;
					if (hover) setHover(...hover);
					return;
				}
				const it = MC.items.find(i => i.k === selKey);
				if (!it) return;
				const r = (it.r + 1) % 4;
				if (fits(it.t, it.x, it.z, r, it.k)) {
					it.r = r;
					commit();
				} else msg("m_noRoom");
				return;
			}
			if (a === "move") {
				const it = MC.items.find(i => i.k === selKey);
				if (!it) return;
				mode = {t: it.t, r: it.r, move: it.k};
				selKey = null;
				startGhost(it.t, it.r);
				setHover(it.x, it.z);
				showBar();
				return;
			}
			if (a === "stash") {
				const i = MC.items.findIndex(i => i.k === selKey);
				if (i < 0) return;
				const it = MC.items.splice(i, 1)[0];
				MC.inv[it.t] = (MC.inv[it.t] || 0) + 1;
				selKey = null;
				commit();
				showBar();
				return;
			}
			if (a === "done") {
				selKey = null;
				showBar();
				return;
			}
			if (a === "shop") return openShop();
			if (a === "shut") my.tray(false);
		},
		tray(v) {
			tray = v;
			showBar();
			(v ? bar.querySelector(".myt button") : $("b-inv"))?.focus({preventScroll: true});
		}
	};
	if (host) {
		const no = () => {};
		Object.assign(my, {
			place: no,
			look: no,
			rest: no,
			unplace: no,
			move: no,
			click: no,
			act: no,
			tray: no,
			itemsG
		});
		/* where nobody can walk: a stone of a path, a rug and the boards are no obstacle */
		my.full = () => {
			const set = new Set();
			for (const it of host.items) {
				if (it.t === "path" || it.t === "rug") continue;
				const [w, d] = fp(it.t, it.r);
				for (let a = 0; a < w; a++) for (let b = 0; b < d; b++) set.add(it.x + a + "," + (it.z + b));
			}
			return set;
		};
	}
	bar.onclick = e => {
		const b = e.target.closest("[data-a],[data-put]");
		if (b?.dataset.put) Map3D.place(b.dataset.put);
		else if (b) my.act(b.dataset.a);
	};
	{
		const hg = homeG,
			HX = -7.5,
			HZ = -8.6;
		if (land3) {
			const {home} = land3.parts,
				at = ([x, y, z, ...more]) => [HX + x, y, HZ + z, ...more],
				me = new THREE.Mesh(home.geometry, land3.made({}, home.userData.lamps.map(at)));
			me.position.set(HX, 0, HZ);
			Object.assign(me, {castShadow: HQ, receiveShadow: HQ});
			me.userData.fine = true;
			hg.add(me);
			land3.glow(home.userData.lamps.map(([x, y, z, k]) => at([x, y, z, k * 6.5])));
			land3.fly(land3.alive.smoke([at(home.userData.smoke)]));
			/* strings of small lamps over the desk */
			const L3 = [
				[-5.1, 2.25, -7],
				[-4.75, 2.4, -3.95],
				[-10.1, 2.4, -3.95],
				[-9.95, 2.25, -7]
			];
			for (const [x, y, z] of L3.slice(1, 3)) {
				box(0.07, y, 0.07, M("#fff7ea"), x, y / 2, z);
				mesh(ball(0.075, 10), M("#ffd257"), x, y + 0.05, z);
			}
			for (const [i, n] of [7, 11, 7].entries())
				garland(L3[i], L3[i + 1], n, 0.32, ["#ffd05c", "#ff9f7e", "#ffe9a0", "#8fd6f2"]);
			homePool(hg, HX + 0.9, -5.4, 9.4, 7.4);
			/* what falls out of the windows */
			homePool(hg, HX + 1.2, HZ + 3.4, 4.4, 3.6);
			homePool(hg, HX + 3.6, HZ, 3.6, 4);
		} else homeOld(hg, HX, HZ);
		/* my study desk outside, facing the house: the desk of the study rooms (no lamp) */
		deskSet(hg, -8, -5.75, 1.4, 0.75, "#ff8d6e");
	}
	/* the older house, only when the file of the new one did not come */
	function homeOld(hg, HX, HZ) {
		const FZ = HZ + 1.3,
			wall = "#fff6e6",
			trim = "#fff8ea";
		B(hg, 4, 2.4, 2.6, wall, HX, 1.2, HZ);
		B(hg, 4.12, 0.42, 2.72, "#d9d4ec", HX, 0.21, HZ);
		B(hg, 4.04, 0.62, 2.64, "#ffdfc0", HX, 0.72, HZ);
		B(hg, 4.1, 0.09, 2.7, trim, HX, 1.05, HZ);
		B(hg, 4.3, 0.14, 2.9, trim, HX, 2.4, HZ);
		for (const x of [-1.95, 1.95])
			for (const z of [-1.25, 1.25]) B(hg, 0.2, 2.3, 0.2, trim, HX + x, 1.2, HZ + z);
		const frameAt = (x, y, z, w, h, ry) => {
			if (CG?.window) {
				const wf = add(hg, CG.window, m("#fff8ea"), x, y, z, ry);
				wf.scale.set(w, h, 1);
			}
		};
		if (CG?.roof) {
			const r2 = add(
				hg,
				CG.roof,
				paint("petals", {a: "#ff9a7c", b: "#f27a5e", c: "#ffb79c", s: 0.8}),
				HX,
				2.44,
				HZ
			);
			r2.scale.set(4.8, 1.6, 3.2);
		} else prism(hg, 4.6, 1.5, 3, "#ff8d6e", HX, 2.4, HZ);
		/* chimney */
		B(hg, 0.5, 1, 0.5, "#e58a6a", HX + 1.15, 3.3, HZ - 0.6);
		B(hg, 0.62, 0.14, 0.62, "#d9d4ec", HX + 1.15, 3.84, HZ - 0.6);
		/* door with a small round window, a step and a porch */
		const DX = -8.75;
		K(hg, "board", 1.12, 1.72, 0.12, trim, DX, 0.86, FZ + 0.03);
		K(hg, "board", 0.9, 1.56, 0.12, "#4f74c8", DX, 0.82, FZ + 0.07);
		K(hg, "frame", 0.68, 0.62, 0.02, "#7f9be6", DX, 0.52, FZ + 0.14);
		add(
			hg,
			new THREE.CylinderGeometry(0.19, 0.19, 0.03, 20).rotateX(Math.PI / 2),
			m("#f7c64e"),
			DX,
			1.24,
			FZ + 0.13
		);
		add(hg, new THREE.CircleGeometry(0.145, 20), homeLit("win", "#ffd58e", 1.6), DX, 1.24, FZ + 0.15);
		add(hg, new THREE.SphereGeometry(0.05, 10, 8), m("#f7c64e"), DX + 0.34, 0.8, FZ + 0.16);
		B(hg, 1.3, 0.14, 0.5, "#d9d4ec", DX, 0.07, FZ + 0.3);
		{
			const cover = B(hg, 1.5, 0.1, 0.72, "#ff8d6e", DX, 1.98, FZ + 0.32);
			cover.rotation.x = 0.28;
			for (const x of [-0.6, 0.6]) {
				const arm = B(hg, 0.08, 0.5, 0.08, trim, DX + x, 1.8, FZ + 0.18);
				arm.rotation.x = 0.75;
			}
		}
		/* windows in front and on the side, with flowers */
		for (const [x, z, ry] of [
			[-6.45, FZ + 0.03, 0],
			[HX + 2.03, HZ, Math.PI / 2]
		]) {
			frameAt(x, 1.55, z, 0.95, 0.85, ry);
			win(hg, 0.95, 0.85, x - (ry ? 0.01 : 0), 1.55, z - (ry ? 0 : 0.01), ry);
			const out = (a, b) => (ry ? [x + b, z - a] : [x + a, z + b]),
				[bx, bz] = out(0, 0.14);
			const pot = B(hg, 1.1, 0.2, 0.24, "#d98a63", bx, 1, bz);
			pot.rotation.y = ry;
			for (let k = 0; k < 6; k++) {
				const [fx, fz] = out((k - 2.5) * 0.18, 0.14 + (k % 2) * 0.05);
				add(hg, new THREE.SphereGeometry(0.1, 8, 6), m("#6cc65f"), fx, 1.13, fz);
				add(
					hg,
					new THREE.SphereGeometry(0.055, 8, 6),
					m(["#ffb3c8", "#ffd58e", "#fff8ea"][k % 3]),
					fx,
					1.23,
					fz + 0.03
				);
			}
		}
		homePool(hg, -7.3, -6.3, 4.6, 3.4);
		/* wardrobe by the house */
		K(hg, "counter", 1, 1.72, 0.52, "#e0ac78", -10.15, 0.86, -7.1);
		K(hg, "top", 1.12, 0.09, 0.62, "#b97c50", -10.15, 1.75, -7.1);
		for (const x of [-0.235, 0.235]) {
			K(hg, "frame", 0.45, 1.5, 0.024, "#f0cd9c", -10.15 + x, 0.88, -6.83);
			add(hg, new THREE.SphereGeometry(0.035, 10, 8), m("#f7c64e"), -10.15 + x * 0.35, 0.92, -6.8);
		}
	}
	my.desk = {x: -8, z: -5.05};
	if (!host)
		Map3D.place = t => {
			my.place(t);
			if (mode) mode.at = performance.now();
		};
	Map3D.things = v => {
		if (host) return;
		if (v !== false) return my.tray(true);
		if (!tray) return;
		tray = false;
		showBar();
	};
	Map3D.unplace = t => my.unplace(t);
	/* for the tests (tools/questtest.mjs): where the thing in the hand, or thing k of the garden, is seen on the screen */
	Map3D.hand = k => {
		const p = spotOf(k),
			s = stage.getBoundingClientRect();
		if (!p) return null;
		camera.updateMatrixWorld();
		p.setY(0.25).project(camera);
		return [s.left + ((p.x + 1) / 2) * s.width, s.top + ((1 - p.y) / 2) * s.height];
	};
	/* test hook (tools/chairtest.mjs): the home with only the first n things */
	if (window.__ffTest)
		window.__ffHome = n => {
			const all = MC.items;
			MC.items = all.slice(0, n);
			draw();
			MC.items = all;
		};
	renderAkari();
	$("akari").hidden = false;
	$("myBar").hidden = false;
	return {
		home: () => {
			flight++;
			away = homeward = false;
			if (P.homeSit) {
				controls.minAzimuthAngle = -1;
				controls.maxAzimuthAngle = 2.6;
				/* from the side of the house: my face, the garden and the trees behind me */
				camera.position.set(-5.35, 2.05, land3 ? -6.35 : -6.75);
				controls.target.set(-7.8, 1.25, -5.2);
			} else {
				controls.minAzimuthAngle = -1;
				controls.maxAzimuthAngle = 1;
				/* low enough that the hills and the sky stand behind the house */
				camera.position.set(1.6, 5.9, 7.6);
				controls.target.set(-5.6, 1.9, -6);
			}
			controls.update();
		},
		lim: [11, 11],
		walls: () => {},
		pts: [],
		my
	};
}
