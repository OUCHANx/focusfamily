/* 天文台 */
/* ---- links: written by tools/fmt.mjs ---- */
import {SEATS} from "./seats.js";
export {obsRoom};
/* ---- end of links ---- */
function obsRoom(site) {
	const {
		THREE,
		renderer,
		scene,
		camera,
		controls,
		K,
		paint,
		M,
		WM,
		box,
		piece,
		roomAir,
		dotTx,
		ptl,
		ctex,
		GM,
		mesh,
		row,
		skyTex,
		skyPane,
		bake,
		thing,
		cyl,
		ball,
		star5,
		cat,
		rug,
		roundWall,
		farHalf,
		table
	} = site;
	/* 天文台: lilac and night blue under a dome full of stars, a white and gold telescope, planets on threads */
	scene.background = new THREE.Color("#33387c");
	controls.minDistance = 5;
	controls.maxDistance = 30;
	roomAir({r: 9, k: 1.18, tint: ["#a9aefa", 0.45]});
	const pts2 = [ptl("#ffd0a0", 6, 0.2, 13, 0, 3, 0)];
	const R = 7.3,
		white = M(K.white),
		gold = M(K.gold),
		lathe = (pts3, n = 28) =>
			new THREE.LatheGeometry(
				pts3.map(q => new THREE.Vector2(...q)),
				n
			);
	mesh(
		new THREE.CircleGeometry(R, 64).rotateX(-Math.PI / 2),
		paint("carpet", {a: "#6f78d4", b: "#ffe9a8", s: 0.85}),
		0,
		0,
		0
	);
	rug(0, 0, 2.7, "#4c57b4", K.gold, "#fff0c0", 36);
	/* the round wall: lilac boards, a gold rail, paper with stars */
	mesh(
		roundWall(R, 0.95),
		paint("panels", {a: "#d3c2ff", b: "#a996ea", s: 1.4, uv: 1, side: THREE.BackSide}),
		0,
		0.475,
		0
	).userData.noCast = 1; /* the near side would throw the saw-tooth edge of its shadow on the far one */
	/* above the rail begins the sky: the wall has the colour of the lowest line of the painted dome and grows lighter only downwards, so that no edge is seen where they meet */
	const st = skyPane(skyTex("", 512, 256, 1, 2, true)),
		up = roundWall(R, 1.47),
		upM = st.clone(),
		stRim = st.clone(),
		frame = M("#6f79d6");
	st.side = upM.side = THREE.BackSide;
	stRim.color = st.color;
	upM.color = st.color;
	upM.vertexColors = true;
	{
		const uv = up.attributes.uv,
			c = [];
		for (let i = 0; i < uv.count; i++) {
			const low = uv.getY(i) < 0.7 ? 1 : 0;
			c.push(1 + 0.75 * low, 1 + 0.55 * low, 1 + 0.4 * low);
			uv.setXY(i, uv.getX(i) / (Math.PI * 2 * R), 0.004);
		}
		up.setAttribute("color", new THREE.Float32BufferAttribute(c, 3));
	}
	mesh(up, upM, 0, 1.685, 0).userData.noCast = 1;
	mesh(
		new THREE.TorusGeometry(R - 0.03, 0.05, 8, 72).rotateX(Math.PI / 2),
		gold,
		0,
		0.96,
		0
	).userData.noCast = 1;
	mesh(cyl(R + 0.16, R + 0.2, 0.62, 64), white, 0, -0.33, 0);
	mesh(cyl(R + 0.19, R + 0.19, 0.16, 64), gold, 0, -0.3, 0);
	mesh(
		new THREE.RingGeometry(R - 0.02, R + 0.16, 64).rotateX(-Math.PI / 2),
		white,
		0,
		0.005,
		0
	).userData.noCast = 1;
	const shine = new THREE.MeshBasicMaterial({vertexColors: true, side: THREE.DoubleSide}),
		moons = [],
		dome = new THREE.Group();
	scene.add(dome);
	dome.userData.wall = 1;
	/* on the far wall: moon phases and little constellations in gold */
	const far = farHalf(
		R,
		2.45,
		16,
		(a, g) => {
			const k = Math.round((a / Math.PI) * 8),
				q = new THREE.Group();
			q.position.set(Math.sin(a) * (R - 0.06), 0, Math.cos(a) * (R - 0.06));
			q.rotation.y = a + Math.PI;
			g.add(q);
			box(0.05, 1.42, 0.05, frame, 0, 1.68, 0, q).userData.noCast = 1;
			mesh(ball(0.075, 10), gold, 0, 1.0, 0.04, q);
			/* the ornaments of a field lie in its middle, flat before the round wall */
			const mid = new THREE.Group(),
				h = a + Math.PI / 16,
				P = [],
				r = 0.26,
				x0 = 0;
			mid.position.set(Math.sin(h) * (R - 0.22), 0, Math.cos(h) * (R - 0.22));
			mid.rotation.y = h + Math.PI;
			g.add(mid);
			if (k % 2) {
				/* a moon that shines by itself: more and more of it is bright */
				const t = [-0.45, 0.1, 0.55, 1][(k >> 1) % 4],
					m = new THREE.Shape(
						[...Array(33)].map((_, i) => {
							const a = (i / 16) * Math.PI,
								w = i <= 16 ? -1 : t;
							return new THREE.Vector2(
								Math.sin(i <= 16 ? a : a - Math.PI) * r * w,
								Math.cos(i <= 16 ? a : Math.PI * 2 - a) * r
							);
						})
					);
				P.push([new THREE.ShapeGeometry(m).rotateZ(-0.35), "#fff0bd", x0, 1.75, 0.08]);
				moons.push([Math.sin(h) * (R - 0.16), 1.75, Math.cos(h) * (R - 0.16)]);
			} else {
				const pts3 = [
					[
						[-0.5, 0.2],
						[-0.25, 0.34],
						[0.02, 0.2],
						[0.22, 0.02],
						[0.52, 0.06],
						[0.44, -0.24],
						[0.16, -0.22]
					],
					[
						[-0.45, 0.22],
						[-0.2, -0.05],
						[0.05, 0.16],
						[0.28, -0.14],
						[0.5, 0.12]
					],
					[
						[-0.4, -0.2],
						[-0.1, 0.08],
						[0.32, 0.2],
						[0.42, -0.12],
						[-0.1, 0.08],
						[0.02, -0.3]
					]
				][(k >> 1) % 3];
				pts3.forEach(([x, y], i) => {
					P.push([star5(i % 3 ? 0.055 : 0.085, 0.01), K.yellow, x0 + x, 1.75 + y, 0.08]);
					if (i) {
						const [u, v] = pts3[i - 1],
							l = Math.hypot(x - u, y - v);
						P.push([
							new THREE.PlaneGeometry(l, 0.012).rotateZ(Math.atan2(y - v, x - u)),
							"#d7d2ff",
							x0 + (x + u) / 2,
							1.75 + (y + v) / 2,
							0.075
						]);
					}
				});
			}
			mesh(bake(P), shine, 0, 0, 0, mid).userData.noCast = 1;
		},
		stRim
	);
	/* the dome, only from a seat: a painted night, sharp stars, white ribs, planets on threads */
	{
		/* one piece from the rail to the top: where wall and dome were two, a dark line stood between them */
		const ring = [
			[R - 0.03, 0.95],
			[R - 0.03, 1.6],
			[R - 0.03, 2.3]
		];
		for (let i = 0; i <= 24; i++)
			ring.push([
				Math.max(0.001, Math.cos((i / 24) * (Math.PI / 2)) * (R - 0.03)),
				2.4 + Math.sin((i / 24) * (Math.PI / 2)) * R
			]);
		const g = lathe(ring, 64),
			{position: p, uv} = g.attributes,
			c = [];
		for (let i = 0; i < p.count; i++) {
			const low = Math.min(1, Math.max(0, (2.3 - p.getY(i)) / 1.35));
			c.push(1 + 0.75 * low, 1 + 0.55 * low, 1 + 0.4 * low);
			uv.setY(i, Math.max(0.004, (Math.asin(Math.min(1, Math.max(0, (p.getY(i) - 2.4) / R))) / Math.PI) * 2));
		}
		g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3));
		const m = upM.clone();
		m.color = st.color;
		m.side = THREE.DoubleSide;
		mesh(g, m, 0, 0, 0, dome).userData.noCast = 1;
	}
	{
		/* soft shining points of light: many small stars, some larger, a few large ones, from the rail up to the top, and a glow around the moons */
		const rr = row(5),
			spots = (n, size, bright, on, far = false) => {
				const p = [],
					c = [];
				for (let k = 0; k < n; k++) {
					const a = rr() * Math.PI * 2,
						u = rr(),
						y = u < 0.3 ? 0 : 0.015 + Math.pow((u - 0.3) / 0.7, 1.5) * 0.95,
						q = Math.sqrt(1 - y * y) * (R - 0.15),
						b = bright * (0.45 + rr() * rr() * 0.55),
						warm = rr() < 0.35 ? 0.72 : 1;
					if (far) p.push(...moons[k]);
					else p.push(Math.sin(a) * q, u < 0.3 ? 1.08 + rr() * 1.32 : 2.4 + y * (R - 0.15), Math.cos(a) * q);
					c.push(b, b * 0.95, b * warm);
				}
				const g = new THREE.BufferGeometry();
				g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
				g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3));
				const m = new THREE.PointsMaterial({
					map: dotTx(),
					size: far ? size : size * Math.max(1, renderer.getPixelRatio()),
					sizeAttenuation: far,
					vertexColors: true,
					transparent: true,
					blending: THREE.AdditiveBlending,
					depthWrite: false
				});
				/* half a metre nearer in depth only, so that the round wall cuts no star in two */
				m.onBeforeCompile = q =>
					(q.vertexShader = q.vertexShader.replace(
						"#include <project_vertex>",
						"#include <project_vertex>\nvec4 near = projectionMatrix * vec4(mvPosition.xyz * max(0.3, 1.0 + 0.6 / mvPosition.z), 1.0);\ngl_Position.z = near.z / near.w * gl_Position.w;"
					));
				on.add(new THREE.Points(g, m));
			};
		spots(520, 4, 1, dome);
		spots(90, 9, 1, dome);
		spots(26, 17, 0.9, dome);
		spots(moons.length, 1.5, 0.5, dome, true);
	}
	for (let k = 0; k < 8; k++)
		mesh(
			new THREE.TorusGeometry(R, 0.035, 6, 48, Math.PI).rotateY((k / 8) * Math.PI),
			frame,
			0,
			2.4,
			0,
			dome
		).userData.noCast = 1;
	thing(
		[
			[3.1, 3.7, -1.9, 0.42, "#ffb27a", "#ffe3b0"],
			[-3.3, 3.9, -1.4, 0.34, "#8fdcc4", null],
			[1.9, 4.2, 3.2, 0.3, "#ff9fb8", null],
			[-2.6, 3.6, 2.9, 0.4, "#9fc8ff", "#fff0c0"],
			[-0.4, 4.4, -3.6, 0.26, "#ffe08a", null]
		].flatMap(([x, y, z, r, c, ring]) => [
			[ball(r, 22), c, x, y, z],
			[cyl(0.008, 0.008, 5, 4), "#cfd0f4", x, y + 2.5 + r, z],
			...(ring
				? [[new THREE.TorusGeometry(r * 1.55, r * 0.1, 6, 36).scale(1, 1, 0.5).rotateX(1.25), ring, x, y, z]]
				: [[new THREE.TorusGeometry(r * 0.985, r * 0.06, 6, 28).rotateX(1.4), K.white, x, y, z]])
		]),
		0,
		0,
		0,
		0,
		dome
	).userData.noCast = 1;
	/* the telescope: a round foot with a step, a fork, and between its arms the long tube that looks up at the stars */
	mesh(
		lathe([
			[1.02, 0],
			[1.02, 0.09],
			[0.98, 0.12],
			[0.74, 0.12],
			[0.74, 0.2],
			[0.7, 0.23],
			[0.36, 0.34],
			[0.27, 0.6],
			[0.3, 0.82],
			[0.001, 0.82]
		]),
		white,
		0,
		0,
		0
	);
	for (const [y, r] of [
		[0.1, 1.01],
		[0.215, 0.725],
		[0.8, 0.3]
	])
		mesh(new THREE.TorusGeometry(r, 0.035, 8, 40).rotateX(Math.PI / 2), gold, 0, y, 0);
	{
		const t = new THREE.Group(),
			tube = new THREE.Group(),
			side = new THREE.Shape();
		t.position.set(0, 0.84, 0);
		t.rotation.y = -0.42;
		scene.add(t);
		/* the fork: a broad foot and two arms with round ends, seen from the side */
		for (const [x, y] of [
			[-0.34, 0],
			[0.34, 0],
			[0.2, 0.72]
		])
			side[x < 0 ? "moveTo" : "lineTo"](x, y);
		side.absarc(0, 1.0, 0.24, -0.6, Math.PI + 0.6);
		side.lineTo(-0.34, 0);
		const arm = new THREE.ExtrudeGeometry(side, {
			depth: 0.1,
			bevelEnabled: true,
			bevelSize: 0.025,
			bevelThickness: 0.025,
			bevelSegments: 2,
			curveSegments: 14
		}).translate(0, 0, -0.05);
		mesh(cyl(0.36, 0.42, 0.14, 28), M("#8f98f2"), 0, 0.02, 0, t);
		piece("top", 0.9, 0.12, 1.14, M("#8f98f2"), 0, 0.12, 0, t);
		for (const z of [-0.5, 0.5]) {
			mesh(arm, M("#8f98f2"), 0, 0.14, z, t);
			mesh(cyl(0.13, 0.13, 0.08, 20).rotateX(Math.PI / 2), gold, 0, 1.14, z + Math.sign(z) * 0.09, t);
		}
		tube.position.set(0, 1.14, 0);
		tube.rotation.z = 0.82;
		t.add(tube);
		mesh(
			lathe(
				[
					[0.001, -1.12],
					[0.2, -1.12],
					[0.26, -1.06],
					[0.3, -0.92],
					[0.37, -0.86],
					[0.37, 1.32],
					[0.45, 1.38],
					[0.45, 2.0],
					[0.41, 2.0],
					[0.4, 1.9]
				],
				32
			),
			M(K.white, {side: THREE.DoubleSide}),
			0,
			0,
			0,
			tube
		);
		for (const [y, r] of [
			[-0.88, 0.36],
			[0.36, 0.375],
			[-0.36, 0.375],
			[1.36, 0.43],
			[2.0, 0.43]
		])
			mesh(new THREE.TorusGeometry(r, 0.04, 8, 32).rotateX(Math.PI / 2), gold, 0, y, 0, tube);
		mesh(cyl(0.385, 0.385, 0.3, 32), M(K.coral), 0, 0.98, 0, tube);
		mesh(new THREE.CircleGeometry(0.4, 28).rotateX(-Math.PI / 2), GM("#bfe0ff", 1.1), 0, 1.93, 0, tube);
		for (const z of [-1, 1]) mesh(star5(0.12, 0.02), gold, 0, 0.68, z * 0.375, tube).rotation.z = -0.82;
		/* a small second telescope on its back, and the part one looks into */
		mesh(cyl(0.075, 0.075, 0.86, 16), M("#ffd76a"), 0.47, 0.2, 0, tube);
		mesh(cyl(0.1, 0.1, 0.16, 16), M(K.coral), 0.47, 0.62, 0, tube);
		for (const y of [-0.08, 0.44])
			mesh(cyl(0.03, 0.03, 0.2, 8).rotateZ(Math.PI / 2), white, 0.39, y, 0, tube);
		mesh(cyl(0.1, 0.12, 0.2, 18), gold, 0, -1.2, 0, tube);
		mesh(cyl(0.075, 0.075, 0.22, 16), M(K.navy), 0, -1.38, 0, tube);
		mesh(cyl(0.12, 0.1, 0.07, 18), M(K.coral), 0, -1.52, 0, tube);
		/* wheels to turn it with */
		for (const z of [-0.36, 0.36])
			mesh(new THREE.TorusGeometry(0.1, 0.025, 8, 20), gold, 0.18, -0.72, z * 1.05, tube);
	}
	/* a small table with the map of the stars, and a step to stand on */
	{
		const g = new THREE.Group(),
			tilt = new THREE.Group();
		g.position.set(1.62, 0, -0.95);
		g.rotation.y = -1.1;
		scene.add(g);
		mesh(cyl(0.05, 0.06, 0.78, 12), gold, 0, 0.4, 0, g);
		mesh(cyl(0.26, 0.3, 0.07, 24), white, 0, 0.035, 0, g);
		tilt.position.set(0, 0.86, 0);
		tilt.rotation.x = 0.5;
		g.add(tilt);
		piece("top", 0.9, 0.06, 0.66, WM(K.woodP), 0, 0, 0, tilt);
		const chart = ctex(256, 180, (g, w, h) => {
			g.fillStyle = "#3f4aa8";
			g.beginPath();
			g.roundRect(0, 0, w, h, 14);
			g.fill();
			g.strokeStyle = "#8f98f2";
			g.lineWidth = 2;
			for (const r of [34, 60, 84]) {
				g.beginPath();
				g.arc(w / 2, h / 2, r, 0, 7);
				g.stroke();
			}
			const P = [
				[56, 60],
				[86, 40],
				[118, 58],
				[140, 92],
				[182, 96],
				[204, 128],
				[164, 136]
			];
			g.strokeStyle = "#ffe9a8";
			g.lineWidth = 3;
			g.beginPath();
			P.forEach(q => g.lineTo(...q));
			g.lineTo(...P[3]);
			g.stroke();
			g.fillStyle = "#ffd76a";
			for (const [x, y] of [...P, [40, 130], [214, 40], [90, 140]]) {
				g.beginPath();
				for (let k = 0; k < 10; k++) {
					const a = (k / 10) * Math.PI * 2 - Math.PI / 2,
						r = k % 2 ? 5 : 10;
					g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
				}
				g.fill();
			}
		});
		const m = mesh(
			new THREE.PlaneGeometry(0.76, 0.53).rotateX(-Math.PI / 2),
			M("#ffffff", {map: chart}),
			0,
			0.034,
			0,
			tilt
		);
		m.userData.noCast = 1;
	}
	for (const [y, d] of [
		[0.09, 0.62],
		[0.24, 0.34]
	])
		piece("top", 0.62, 0.08, d, WM(K.woodL), 1.42, y, 0.62 + (0.62 - d) / 2);
	/* one table for every two neighbours, in two calm rings around the telescope */
	for (let i = 0; i + 1 < SEATS.length; i++) {
		const [a, b] = [SEATS[i], SEATS[i + 1]],
			near = (a.x - b.x) ** 2 + (a.z - b.z) ** 2 < 2.4;
		if (!near) continue;
		const at = s => [s.x + Math.sin(s.ry) * s.bz, s.z + Math.cos(s.ry) * s.bz],
			[p, q] = [at(a), at(b)],
			x = (p[0] + q[0]) / 2,
			z = (p[1] + q[1]) / 2;
		table(
			x,
			z,
			Math.hypot(p[0] - q[0], p[1] - q[1]) + 0.86,
			0.6,
			WM(K.woodP),
			M("#e6d9ff"),
			Math.atan2(x, z)
		);
		i++;
	}
	cat(-1.5, 0.02, 1.35, 0.5, 1.15, ["#f2ecff", "#fff6e6", "#c9b8ee"]);
	return {
		home: () => {
			camera.position.set(0, 14, 12);
			controls.target.set(0, 0, 0);
			controls.update();
		},
		lim: [4, 4],
		walls: far.turn,
		pts: pts2,
		eyeOnly: [dome, far.rest]
	};
}
