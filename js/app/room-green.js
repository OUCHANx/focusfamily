/* 温室 */
/* ---- links: written by tools/fmt.mjs ---- */
import {GRADE} from "./map3d.js";
export {greenRoom};
/* ---- end of links ---- */
function greenRoom(site) {
	const {
		THREE,
		CG,
		HQ,
		scene,
		camera,
		controls,
		K,
		paint,
		heap,
		blades,
		M,
		WM,
		box,
		roomAir,
		motes,
		ptl,
		ctex,
		mesh,
		floorP,
		byHour,
		tone,
		pools,
		skyDome,
		row,
		garland,
		thing,
		cyl,
		ball,
		star5,
		leafM,
		bladeM,
		cat,
		basket,
		onWall,
		flowersOn,
		farHills,
		vaseP,
		table,
		garden,
		country,
		scatter,
		trees
	} = site;
	/* 温室: white arches and glass, flowers in long boxes along the walls, tiles in cream and terracotta; outside the open sky over low hills */
	scene.background = new THREE.Color();
	scene.fog = new THREE.Fog("#000", 30, 130);
	byHour(q => {
		scene.background.set(q.fog);
		scene.fog.color.set(q.fog);
	});
	camera.far = 420;
	camera.updateProjectionMatrix();
	skyDome(0.12, 10, 0.05);
	controls.minDistance = 5;
	controls.maxDistance = 32;
	roomAir({sun: [-6, 10, -3], r: 10.5, tint: ["#d8f7dc", 0.25]});
	const pts2 = [-3, 0.7, 4.4].map(z => ptl("#ffcf8a", 6, 0.2, 10, 0, 2.8, z));
	const W = 16,
		D = 12,
		H = 3.6,
		white = M(K.white),
		gold = M(K.gold),
		top = WM(K.woodP),
		terra = M("#f0a07c");
	floorP(W, D, paint("check", {a: "#fff3df", b: "#f7c3a2", s: 1.25}));
	/* panes: a breath of colour and slanting streaks in which the sky is mirrored: white by day, gold in the evening */
	const streaks = ctex(256, 256, g => {
			g.clearRect(0, 0, 256, 256);
			g.fillStyle = "rgba(255,255,255,.13)";
			g.fillRect(0, 0, 256, 256);
			g.fillStyle = "rgba(255,255,255,.34)";
			for (const [x, w] of [
				[-170, 42],
				[-112, 14],
				[86, 42],
				[144, 14]
			]) {
				g.beginPath();
				g.moveTo(x, 256);
				g.lineTo(x + w, 256);
				g.lineTo(x + w + 200, 0);
				g.lineTo(x + 200, 0);
				g.fill();
			}
		}),
		glass = new THREE.MeshBasicMaterial({
			map: streaks,
			transparent: true,
			opacity: 0.85,
			depthWrite: false,
			side: THREE.DoubleSide
		}),
		/* one streak for every pane of two metres */
		paneGeo = (w, h) => {
			const g = new THREE.PlaneGeometry(w, h),
				uv = g.attributes.uv;
			for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / 2, (uv.getY(i) * h) / 3.6);
			return g;
		},
		back = new THREE.Group(),
		left = new THREE.Group(),
		right = new THREE.Group(),
		front = new THREE.Group(),
		roof = new THREE.Group();
	scene.add(back, left, right, front, roof);
	for (const g of [back, left, right, front, roof]) g.userData.wall = 1;
	/* four glass walls: a low foot, posts every two metres, an arch in every field */
	for (const [g, s, len, x, z] of [
		[back, 0, W, 0, -D / 2],
		[front, 3, W, 0, D / 2],
		[left, 1, D, -W / 2, 0],
		[right, 2, D, W / 2, 0]
	]) {
		const q = onWall(g, s, x, 0, z);
		mesh(paneGeo(len, H), glass, 0, H / 2, 0, q).userData.noCast = 1;
		box(len, 0.5, 0.16, white, 0, 0.25, 0, q);
		box(len + 0.2, 0.08, 0.24, terra, 0, 0.52, 0, q);
		box(len + 0.16, 0.12, 0.16, white, 0, H, 0, q);
		box(len, 0.05, 0.06, white, 0, 2.3, 0, q);
		for (let k = 0; k <= len / 2; k++) {
			const u = -len / 2 + k * 2;
			box(0.1, H, 0.1, white, u, H / 2, 0, q);
			if (k === len / 2) break;
			box(0.045, 1.78, 0.05, white, u + 1, 1.42, 0, q);
			mesh(new THREE.TorusGeometry(0.93, 0.035, 6, 20, Math.PI), white, u + 1, 2.3, 0, q).userData.noCast = 1;
			for (const a of [0.9, Math.PI - 0.9]) {
				const r = mesh(
					new THREE.BoxGeometry(0.92, 0.035, 0.04).translate(0.46, 0, 0),
					white,
					u + 1,
					2.3,
					0,
					q
				);
				r.rotation.z = a;
				r.userData.noCast = 1;
			}
			mesh(ball(0.07, 8), gold, u, H + 0.12, 0, q);
		}
	}
	/* the glass roof, only from a seat, with baskets that hang from its beams */
	for (const s of [-1, 1]) {
		const p = mesh(paneGeo(W, (D / 2) * 1.12), glass, 0, H + 0.9, (s * D) / 4, roof);
		p.rotation.x = -Math.PI / 2 + s * 0.33;
		p.userData.noCast = 1;
		for (let x = -8; x <= 8; x += 2) {
			const b = box(0.08, 0.1, 6.4, white, x, H + 0.95, (s * D) / 4, roof);
			b.rotation.x = s * 0.33;
			b.userData.noCast = 1;
		}
	}
	box(W, 0.14, 0.14, white, 0, H + 1.92, 0, roof).userData.noCast = 1;
	const woven = WM("#d9a468"),
		bowl = new THREE.LatheGeometry(
			[
				[0.001, -0.25],
				[0.12, -0.24],
				[0.23, -0.17],
				[0.29, -0.08],
				[0.31, 0]
			].map(q => new THREE.Vector2(...q)),
			20
		);
	for (const [k, x] of [-6, -2, 2, 6].entries())
		for (const z of [-1.2, 2.6]) {
			/* a wide woven bowl on three cords that meet in a ring under the beam; the leaves lie in it and hang over its edge a little */
			const y = H - 0.12;
			mesh(cyl(0.012, 0.012, 1.02, 5), gold, x, y + 1.2, z, roof).userData.noCast = 1;
			mesh(new THREE.TorusGeometry(0.04, 0.012, 5, 12), gold, x, y + 0.68, z, roof).userData.noCast = 1;
			for (let i = 0; i < 3; i++) {
				const a = (i / 3) * Math.PI * 2 + k,
					c = mesh(cyl(0.011, 0.011, 0.72, 5).translate(0, -0.36, 0), gold, x, y + 0.66, z, roof);
				c.rotation.set(0, -a, 0.43);
				c.userData.noCast = 1;
			}
			mesh(bowl, k % 2 ? terra : woven, x, y, z, roof);
			mesh(new THREE.TorusGeometry(0.31, 0.026, 6, 22).rotateX(Math.PI / 2), white, x, y, z, roof);
			mesh(
				heap(
					[
						[0, 0.05, 0, [0.27, 0.13, 0.27]],
						[0.3, -0.1, 0.1, [0.1, 0.16, 0.12]],
						[-0.24, -0.13, 0.2, [0.12, 0.2, 0.1]],
						[0.02, -0.08, -0.31, [0.13, 0.15, 0.1]]
					],
					2,
					k + 3
				),
				leafM(k % 2 ? "fresh" : "lime", k % 2 ? K.pink : K.yellow, 0.4),
				x,
				y,
				z,
				roof
			).userData.noCast = 1;
		}
	/* it stands on a stone base in a garden: a path to the door and one that passes by, trees, and hills all round */
	box(W + 0.7, 0.4, D + 0.7, tone(M("#fff4e2"), "things"), 0, -0.215, 0);
	const way = {
		at: (x, z) =>
			Math.min(Math.abs(z - 13 - 2.2 * Math.sin(x * 0.09)) - 1.2, z > 0 && z < 13 ? Math.abs(x) - 1.1 : 99),
		glsl: "min(abs(p.y-13.-2.2*sin(p.x*.09))-1.2,p.y>0.&&p.y<13.?abs(p.x)-1.1:99.)"
	};
	byHour(q => glass.color.set(q === GRADE.evening ? "#ffd9a0" : q === GRADE.night ? "#9fb4ff" : "#f2fcff"));
	if (CG.land) {
		const Y = -0.35,
			c = country({way: way.glsl, house: [W + 0.7, D + 0.7], y: Y, near: 64, indoor: true}),
			{plant} = c,
			rand = row(29),
			/* the edge of the town in the distance, behind the back wall */
			homes = [
				["cottage_a", -25, -36, 0.5],
				["cottage_b", -18, -40, 0.3],
				["cottage_c", -10.5, -42, 0.15],
				["flat", -4, -46, 0],
				["cottage_b", 4, -43, -0.1],
				["cottage_a", 12, -41, -0.3],
				["cottage_c", 20, -39, -0.4],
				["cottage_a", -31, -28, 0.9],
				["cottage_b", 28, -34, -0.7]
			],
			free = (x, z) =>
				(Math.abs(x) > 12.5 || Math.abs(z) > 11) &&
				way.at(x, z) > 2 &&
				!(z > 8 && Math.abs(x) < 24) &&
				!homes.some(h => Math.hypot(h[1] - x, h[2] - z) < 5),
			wood = {tree: [], sakura: [], tree_far: [], tree_pine: []};
		for (const k of ["cottage_a", "cottage_b", "cottage_c", "flat"])
			plant(
				k,
				homes.filter(h => h[0] === k).map(([, x, z, ry]) => [x, Y, z, 1, ry])
			);
		c.glow([
			...homes.map(([, x, z, ry]) => [x + Math.sin(ry) * 3, Y + 1.4, z + Math.cos(ry) * 3, 7]),
			...[-4, 0, 4].map(z => [0, 3.1, z, 9])
		]);
		for (const [i, [x, z, u]] of scatter(24, 54, free).entries())
			for (const [a, b, k, n] of [
				[0, 0, 1.9, "tree"],
				[2.6, 0.9, 1.15, "tree_far"],
				[-1.7, 2.1, 1.35, i % 3 ? "tree" : "sakura"],
				[0.6, -2.4, 1.1, i % 2 ? "tree_pine" : "tree_far"]
			].slice(0, 2 + (i % 3)))
				if (free(x + a, z + b)) wood[n].push([x + a, Y, z + b, k * (0.85 + u * 0.4), u * 9 + a]);
		/* cherry trees near the house, so that one sees them from every seat */
		for (const [x, z, k] of [
			[-13.2, -9.4, 2.3],
			[12.8, -10.2, 2],
			[-14.6, 4.6, 1.9],
			[14.4, 2.4, 2.2],
			[3.6, -13.6, 1.8]
		])
			wood.sakura.push([x, Y, z, k, x]);
		for (const k in wood) plant(k, wood[k]);
		/* flowers and low bushes around the foot of the house and in the meadow, in groups */
		const bush = [],
			bed = [];
		for (let k = 0; k < 11; k++) {
			const x = -7.6 + k * 1.52;
			bush.push([x, Y, -D / 2 - 0.95, 1.15 + rand() * 0.4, rand() * 6]);
			if (Math.abs(x) > 1.6)
				(k % 3 ? bush : bed).push([x, Y, D / 2 + 0.95, 1.1 + rand() * 0.4, k % 3 ? rand() * 6 : 0]);
		}
		for (let k = 0; k < 8; k++)
			for (const s of [-1, 1])
				(k % 3 ? bush : bed).push([
					s * (W / 2 + 0.95),
					Y,
					-5 + k * 1.45,
					1.1 + rand() * 0.4,
					k % 3 ? rand() * 6 : 0
				]);
		for (let k = 0; k < 14; k++) {
			const a = rand() * 6.28,
				q = 15 + rand() * 14,
				x = Math.sin(a) * q,
				z = Math.cos(a) * q;
			if (way.at(x, z) > 1)
				for (let j = 0; j < 3; j++)
					bush.push([x + (rand() - 0.5) * 2.4, Y, z + (rand() - 0.5) * 2.4, 1 + rand() * 0.7, rand() * 6]);
		}
		plant("shrub", bush);
		plant("flower", bed);
		/* at night the light of the house falls out on the grass on all sides */
		pools(
			[
				[0, 0, W + 17, D + 17, 0, 1.25, "#ffb765"],
				[0, 0, W + 9, D + 9, 0, 0.9, "#ffc27a"]
			],
			Y + 0.05
		);
		c.fly(
			c.alive.butterflies([
				[-11, 3, 3],
				[11, -2, 3],
				[0, 9, 3]
			]),
			q => q.lamp < 0.5
		);
		c.fly(c.alive.birds(5, [0, 12, -30, 15]), q => q.lamp < 1);
		c.fly(
			c.alive.fireflies(
				[
					[-13, 2, 4],
					[13, 0, 4],
					[-6, 11, 4],
					[8, 11, 4],
					[0, -11, 4]
				],
				HQ ? 40 : 14
			),
			q => q.lamp > 0.5
		);
	} else {
		garden(way, W + 0.7, D + 0.7, -0.35);
		trees(
			scatter(
				44,
				62,
				(x, z) =>
					(Math.abs(x) > 13 || Math.abs(z) > 11.5) && way.at(x, z) > 1.8 && !(z > 8 && Math.abs(x) < 26)
			),
			-0.35
		);
		farHills(14, 62, 28, [24, 7, 20], -3);
	}
	/* long tables with a runner of cloth */
	for (const [k, tz] of [-3, 0.7, 4.4].entries()) {
		table(0, tz, 7.6, 0.95, top, white);
		box(7.1, 0.012, 0.26, M([K.mintL, "#ffd0bd", "#fff0b8"][k]), 0, 0.7755, tz).userData.noCast = 1;
		thing(
			[-3.35, 0, 3.35].flatMap((x, j) =>
				vaseP(
					x,
					0,
					0,
					[K.white, "#f0a07c", K.mint][(j + k) % 3],
					[
						[K.pink, K.white, K.yellow],
						[K.yellow, K.white],
						[K.coral, K.white, K.pink]
					][(j + k) % 3],
					1.3
				)
			),
			0,
			0.781,
			tz
		);
	}
	/* long boxes full of flowers on three sides; higher leaves come up behind them */
	const bedOf = (x, z, len, ry, kinds, seed) => {
		const g = new THREE.Group();
		g.position.set(x, 0, z);
		g.rotation.y = ry;
		scene.add(g);
		box(len, 0.44, 0.66, terra, 0, 0.22, 0, g);
		box(len + 0.08, 0.08, 0.74, white, 0, 0.45, 0, g);
		for (let u = -len / 2 + 0.6; u < len / 2 - 0.3; u += 1.2) mesh(star5(0.1, 0.02), white, u, 0.22, 0.34, g);
		const rr = row(seed),
			n = Math.round(len / 0.36),
			of = kinds.map(() => []);
		for (let k = 0; k < n; k++) {
			const u = -len / 2 + ((k + 0.5) / n) * len,
				r = 0.23 + rr() * 0.1;
			of[Math.floor((k / n) * kinds.length * 2) % kinds.length].push([
				u,
				0.52 + rr() * 0.14,
				(rr() - 0.5) * 0.18 + 0.04,
				[r, r * 0.95, r]
			]);
		}
		kinds.forEach(([leaf, fl, more], j) => mesh(heap(of[j], 2, seed + j), leafM(leaf, fl, more), 0, 0, 0, g));
		const B = [];
		for (let k = 0; k < Math.round(len / 1.7); k++)
			for (let j = 0; j < 7; j++)
				B.push([
					-len / 2 + 0.75 + k * 1.7,
					0.46,
					-0.2,
					j * 2.4 + k,
					0.78 + (j % 3) * 0.14,
					0.2,
					0.62 + (j % 3) * 0.12,
					0.5
				]);
		flowersOn(
			of,
			kinds.map(q => q[1]),
			seed,
			g
		);
		mesh(blades(B), bladeM(seed % 2 ? "fresh" : "deep"), 0, 0, 0, g);
	};
	bedOf(
		-7.45,
		-0.4,
		9.2,
		Math.PI / 2,
		[
			["fresh", "#ff9fb8", 0.5],
			["lime", K.white, 0.4],
			["fresh", "#ffd257", 0.5]
		],
		3
	);
	bedOf(
		7.45,
		-0.4,
		9.2,
		-Math.PI / 2,
		[
			["mint", K.white, 0.4],
			["fresh", "#ff8d6e", 0.45],
			["lime", "#c9a6f5", 0.5]
		],
		4
	);
	bedOf(
		0,
		-5.5,
		11.6,
		0,
		[
			["fresh", K.white, 0.4],
			["lime", "#ff9fb8", 0.5],
			["fresh", "#ffd257", 0.5],
			["mint", "#c9a6f5", 0.45]
		],
		7
	);
	/* in the corners little orange trees */
	for (const [k, [x, z]] of [
		[-7.1, 5.2],
		[7.1, 5.2],
		[-7.1, -5.2],
		[7.1, -5.2]
	].entries()) {
		mesh(cyl(0.36, 0.28, 0.5, 20), k % 2 ? M(K.teal) : terra, x, 0.25, z);
		mesh(new THREE.TorusGeometry(0.36, 0.05, 8, 22).rotateX(Math.PI / 2), white, x, 0.5, z);
		mesh(cyl(0.08, 0.1, 1.2, 10), WM(K.wood), x, 1, z);
		mesh(
			heap(
				[
					[0, 1.95, 0, 0.58],
					[0.36, 1.72, 0.18, 0.4],
					[-0.36, 1.76, -0.1, 0.42],
					[0.02, 1.7, -0.36, 0.38],
					[-0.05, 1.72, 0.38, 0.36]
				],
				2,
				k + 9
			),
			leafM("fresh", "#ffab3d", 0.18, 4),
			x,
			0,
			z
		);
	}
	/* a watering can, a basket of oranges, the cat in the sun */
	thing(
		[
			[cyl(0.17, 0.19, 0.3, 20), K.teal, 0, 0.15, 0],
			[cyl(0.17, 0.17, 0.02, 20), K.tealD, 0, 0.3, 0],
			[new THREE.TorusGeometry(0.15, 0.022, 6, 16, Math.PI), K.gold, 0, 0.3, 0],
			[cyl(0.028, 0.045, 0.4, 8).rotateZ(-0.9), K.teal, 0.3, 0.24, 0],
			[cyl(0.08, 0.04, 0.05, 12).rotateZ(-0.9), K.gold, 0.47, 0.37, 0]
		],
		-6.35,
		0,
		2.3,
		0.6
	);
	basket(6.3, 1.7, ["#ffab3d", "#ffc05c", "#ffab3d", "#ff9a4a", "#ffc05c"], 1.05);
	cat(5.9, 0.02, -2.2, -0.8, 1.15);
	/* from post to post */
	for (const z of [-4, 0, 4])
		garland([-7.94, 3.5, z], [7.94, 3.5, z], 15, 0.45, ["#ffd05c", "#ffb27a", "#ffe9a0"]);
	motes(120, [-7, 0.5, -5, 7, 3.2, 5], "#fff3c4");
	return {
		home: () => {
			camera.position.set(6, 13, 14);
			controls.target.set(0, 0, 0.4);
			controls.update();
		},
		lim: [6, 5],
		walls: () => {
			left.visible = camera.position.x > -W / 2 + 0.2;
			right.visible = camera.position.x < W / 2 - 0.2;
		},
		pts: pts2,
		eyeOnly: [front, roof]
	};
}
