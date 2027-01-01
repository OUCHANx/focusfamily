/* 灯台 */
/* ---- links: written by tools/fmt.mjs ---- */
export {lightRoom};
/* ---- end of links ---- */
function lightRoom(site) {
	const {
		THREE,
		scene,
		camera,
		controls,
		K,
		paint,
		M,
		WM,
		SHINE,
		rbox,
		box,
		piece,
		roomAir,
		dotTx,
		ptl,
		ctex,
		GM,
		mesh,
		byHour,
		skyTex,
		skyPane,
		thing,
		cyl,
		ball,
		star5,
		CALICO,
		cat,
		rug,
		roundWall,
		farHalf,
		vaseP
	} = site;
	/* 大灯台の展望室: white, sea blue and coral around the great golden lens, the sea on every side */
	scene.background = new THREE.Color("#d2ecfa");
	controls.minDistance = 5;
	controls.maxDistance = 26;
	roomAir({sun: [-6, 11, 4], r: 7});
	const pts2 = [ptl("#ffc56a", 14, 0.4, 11, 0, 2.3, 0)];
	const R = 5.7,
		white = M(K.white),
		gold = M(K.gold),
		top = WM(K.woodP),
		lathe = (pts3, n = 28) =>
			new THREE.LatheGeometry(
				pts3.map(q => new THREE.Vector2(...q)),
				n
			);
	mesh(
		new THREE.CircleGeometry(R, 64).rotateX(-Math.PI / 2),
		paint("boards", {a: "#f1cc9a", b: "#cd9a68"}),
		0,
		0,
		0
	);
	/* small enough that no lens of a seat stands over its edge */
	rug(0, 0, 2.3, "#5fb2e4", K.white, K.yellow, 32);
	/* the round sill: a thick board with a soft edge towards the students */
	{
		const e = R - 0.75;
		mesh(
			lathe(
				[
					[R - 0.05, 0.7725],
					[e + 0.035, 0.7725],
					[e + 0.016, 0.767],
					[e + 0.004, 0.752],
					[e, 0.725],
					[e + 0.006, 0.7],
					[e + 0.03, 0.685],
					[R - 0.05, 0.685]
				],
				72
			),
			top,
			0,
			0,
			0
		);
		for (let k = 0; k < 8; k++) {
			const a = (k / 8) * Math.PI * 2;
			piece(
				"trestle",
				0.2,
				0.7,
				0.56,
				top,
				Math.sin(a) * (R - 0.43),
				0.35,
				Math.cos(a) * (R - 0.43),
				scene,
				a
			);
		}
		/* small finds from the beach where nobody sits */
		const P = [],
			at = (k, y) => [
				Math.sin((k / 8) * Math.PI * 2) * (R - 0.33),
				y,
				Math.cos((k / 8) * Math.PI * 2) * (R - 0.33)
			];
		const boat = (x, y, z, c) => [
			[ball(0.14, 14).scale(1.3, 0.55, 0.62), c, x, y + 0.075, z],
			[rbox(0.3, 0.03, 0.14).clone(), K.woodP, x, y + 0.12, z],
			[cyl(0.008, 0.008, 0.36, 5), K.woodD, x, y + 0.29, z],
			[new THREE.ConeGeometry(0.11, 0.27, 3).scale(1, 1, 0.12), K.white, x + 0.06, y + 0.31, z],
			[star5(0.03, 0.01), c, x + 0.06, y + 0.27, z + 0.01]
		];
		for (const [k, f] of [
			q => boat(...q, K.coral),
			q => vaseP(...q, K.white, [K.yellow, K.white, K.sky], 1.25),
			([x, y, z]) => [
				[star5(0.13, 0.05).rotateX(-Math.PI / 2), "#ffab7a", x, y + 0.02, z],
				[ball(0.07, 12).scale(1.2, 0.7, 1), "#ffd3de", x + 0.2, y + 0.04, z]
			],
			q => vaseP(...q, K.coral, [K.white, K.yellow, K.white], 1.25),
			q => boat(...q, K.teal),
			q => vaseP(...q, K.sky, [K.pink, K.white], 1.25),
			([x, y, z]) => [
				[ball(0.1, 14).scale(1, 0.8, 1), "#fff0e4", x, y + 0.07, z],
				[star5(0.09, 0.04).rotateX(-Math.PI / 2), "#ffc1a0", x - 0.05, y + 0.02, z + 0.18]
			],
			q => vaseP(...q, K.white, [K.coral, K.white, K.yellow], 1.25)
		].entries())
			P.push(...f(at(k, 0.7725)));
		thing(P, 0, 0, 0);
	}
	/* the foot of the wall: sea blue boards and a coral line inside, white outside like the tower */
	mesh(
		roundWall(R, 0.98),
		paint("panels", {a: "#7cc4ee", b: "#57a5d8", uv: 1, side: THREE.BackSide}),
		0,
		0.49,
		0
	);
	mesh(new THREE.TorusGeometry(R - 0.03, 0.05, 6, 64).rotateX(Math.PI / 2), M(K.coral), 0, 0.98, 0);
	mesh(cyl(R + 0.16, R + 0.2, 0.62, 64), white, 0, -0.33, 0);
	mesh(cyl(R + 0.19, R + 0.19, 0.2, 64), M(K.coral), 0, -0.3, 0);
	{
		const c = mesh(new THREE.RingGeometry(R - 0.02, R + 0.16, 64).rotateX(-Math.PI / 2), white, 0, 0.005, 0);
		c.userData.noCast = 1;
	}
	const sea = skyPane(skyTex("sea", 1024, 256, 1.86, 2));
	sea.side = THREE.BackSide;
	mesh(new THREE.CylinderGeometry(R, R, 2.4, 64, 1, true), sea, 0, 2.15, 0);
	const far = farHalf(R, 3.4, 16, (a, g) => {
		box(0.09, 2.42, 0.09, white, Math.sin(a) * (R - 0.05), 2.18, Math.cos(a) * (R - 0.05), g).rotation.y = a;
		g.children.at(-1).userData.noCast = 1;
		/* not drawn where it stands between the lens and me */
		g.children.at(-1).userData.screen = 1;
	});
	/* the roof, only in the view from a seat: cream boards between white ribs */
	const roof = new THREE.Group();
	scene.add(roof);
	roof.userData.wall = 1;
	mesh(
		new THREE.ConeGeometry(R + 0.2, 2.2, 48, 1, true),
		M("#ffd9c4", {card: 1, side: THREE.BackSide}),
		0,
		4.45,
		0,
		roof
	);
	for (let k = 0; k < 16; k++) {
		const a = (k / 16) * Math.PI * 2,
			r = mesh(
				cyl(0.05, 0.05, 6.2, 6)
					.rotateX(-Math.atan2(R, 2.1))
					.translate(0, 4.42, R / 2),
				white,
				0,
				0,
				0,
				roof
			);
		r.rotation.y = a;
	}
	/* and the outside of the foot of the wall, for a lens that looks in over the rail */
	mesh(
		new THREE.CylinderGeometry(R + 0.04, R + 0.04, 0.96, 32, 1, true),
		paint("panels", {a: "#7cc4ee", b: "#57a5d8", uv: 1}),
		0,
		0.49,
		0,
		roof
	);
	/* the great lens in the middle */
	mesh(
		lathe(
			[
				[1.18, 0],
				[1.18, 0.1],
				[1.08, 0.16],
				[1, 0.8],
				[1.1, 0.86],
				[1.1, 0.95],
				[0.001, 0.95]
			],
			36
		),
		white,
		0,
		0,
		0
	);
	mesh(
		lathe(
			[
				[1.19, 0.02],
				[1.19, 0.09]
			],
			36
		),
		M(K.coral, {side: THREE.DoubleSide}),
		0,
		0,
		0
	);
	mesh(
		lathe(
			[
				[1.11, 0.87],
				[1.11, 0.94]
			],
			36
		),
		M(K.gold, {side: THREE.DoubleSide}),
		0,
		0,
		0
	);
	for (let k = 0; k < 4; k++) {
		const a = (k / 4) * Math.PI * 2 + Math.PI / 4,
			q = new THREE.Group();
		q.rotation.y = a;
		scene.add(q);
		/* a lifebuoy on every side */
		for (let j = 0; j < 8; j++) {
			const m = mesh(
				new THREE.TorusGeometry(0.21, 0.068, 10, 8, Math.PI / 4),
				j % 2 ? white : M(K.coral),
				0,
				0.5,
				1.07,
				q
			);
			m.rotation.set(-0.12, 0, (j * Math.PI) / 4);
		}
	}
	/* twelve panes of ribbed glass: every pane is brightest in its middle, every rib has a darker edge */
	const lens = GM("#ffe2a0", SHINE);
	lens.map = ctex(
		64,
		128,
		(g, w, h) => {
			const side = g.createLinearGradient(0, 0, w, 0);
			side.addColorStop(0, "#d89a48");
			side.addColorStop(0.22, "#ffd998");
			side.addColorStop(0.5, "#ffffff");
			side.addColorStop(0.78, "#ffd998");
			side.addColorStop(1, "#d89a48");
			g.fillStyle = side;
			g.fillRect(0, 0, w, h);
			for (let y = 0; y < h; y += 16) {
				g.fillStyle = "rgba(206,128,40,.30)";
				g.fillRect(0, y, w, 3);
			}
		},
		12
	);
	mesh(
		lathe(
			[
				[0.62, 0.98],
				[0.72, 1.3],
				[0.78, 1.72],
				[0.72, 2.14],
				[0.62, 2.46]
			],
			24
		),
		lens,
		0,
		0,
		0
	);
	mesh(
		lathe(
			[
				[0.76, 2.44],
				[0.76, 2.54],
				[0.5, 2.68],
				[0.12, 2.76],
				[0.001, 2.76]
			],
			28
		),
		M(K.coral),
		0,
		0,
		0
	);
	mesh(ball(0.11, 14), gold, 0, 2.84, 0);
	for (const [y, r] of [
		[1, 0.66],
		[2.46, 0.7]
	])
		mesh(new THREE.TorusGeometry(r, 0.05, 6, 32).rotateX(Math.PI / 2), gold, 0, y, 0);
	for (let k = 0; k < 6; k++) {
		const a = (k / 6) * Math.PI * 2;
		mesh(cyl(0.028, 0.028, 1.5, 8), gold, Math.sin(a) * 0.82, 1.73, Math.cos(a) * 0.82);
	}
	/* its light on the floor */
	const glow = mesh(
		new THREE.CircleGeometry(3.4, 40).rotateX(-Math.PI / 2),
		new THREE.MeshBasicMaterial({
			color: "#ffb95c",
			transparent: true,
			blending: THREE.AdditiveBlending,
			depthWrite: false,
			map: dotTx()
		}),
		0,
		0.02,
		0
	);
	glow.userData.noCast = 1;
	byHour(q => (glow.material.opacity = 0.06 + 0.3 * q.room[5]));
	cat(1.75, 0.02, 1.35, 0.6, 1.15, CALICO);
	return {
		home: () => {
			camera.position.set(0, 11, 10);
			controls.target.set(0, 0, 0);
			controls.update();
		},
		lim: [3, 3],
		/* the lens of a seat may stand anywhere inside the round wall */
		round: R,
		walls: far.turn,
		pts: pts2,
		eyeOnly: [roof, far.rest]
	};
}
