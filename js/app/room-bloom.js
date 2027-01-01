/* 花の自習室 */
/* ---- links: written by tools/fmt.mjs ---- */
export {bloomRoom};
/* ---- end of links ---- */
function bloomRoom(site) {
	const {
		THREE,
		scene,
		camera,
		controls,
		K,
		paint,
		heap,
		M,
		WM,
		box,
		piece,
		discGeo,
		counterAt,
		roomAir,
		ptl,
		wordTex,
		mesh,
		floorP,
		shell,
		skyTex,
		skyPane,
		skyPart,
		overhead,
		garland,
		thing,
		cyl,
		leafM,
		plant,
		framed,
		dado,
		onWall,
		curtain,
		blind,
		cupP,
		cakeP,
		jarP,
		vaseP,
		pendant
	} = site;
	/* カフェ・ブルーム: a flower shop with a long table; pink and mint, a little gold */
	scene.background = new THREE.Color("#ffe3ea");
	controls.minDistance = 5;
	controls.maxDistance = 28;
	roomAir({sun: [-6, 9, -4], r: 9});
	const pts2 = [
		ptl("#ffc48f", 6, 0.1, 12, -2.4, 2.6, 0.2),
		ptl("#ffc48f", 6, 0.1, 12, 2.4, 2.6, 0.2),
		ptl("#ffa98f", 3, 0.2, 8, 0, 2.6, -4.6)
	];
	const W = 14,
		D = 11,
		H = 3.6,
		white = M(K.white),
		gold = M(K.gold),
		top = WM(K.woodP),
		cloth = M("#fff6ee");
	const sh = shell(W, D, H, paint("dots", {a: "#ffe4ea", b: "#ffc6d5", s: 1.1}), M(K.milk));
	floorP(W, D, paint("check", {a: "#fff6ec", b: "#ffd9df"}));
	dado(sh, W, D, 0.82, paint("panels", {a: "#9fe0c0", b: "#6cc39b"}), white);
	/* three round-topped windows with curtains */
	const sky = skyPane(skyTex("hills")),
		veil = paint("stripe", {a: "#ffb3c8", b: "#ffd9e2", s: 0.22, uv: 1});
	for (let k = 0; k < 3; k++) {
		const arch = (r, h) => {
				const sa = new THREE.Shape();
				sa.moveTo(-r, 0);
				sa.lineTo(r, 0);
				sa.lineTo(r, h);
				sa.absarc(0, h, r, 0, Math.PI, false);
				sa.closePath();
				return sa;
			},
			g = onWall(sh.back, 0, -4.2 + k * 4.2, 0.42, -D / 2),
			g2 = new THREE.ShapeGeometry(arch(1.45, 1.55), 24),
			uv = g2.attributes.uv,
			pp = g2.attributes.position;
		for (let i = 0; i < uv.count; i++) uv.setXY(i, (pp.getX(i) + 1.45) / 2.9, pp.getY(i) / 3);
		skyPart(g2, k, 0.5);
		mesh(g2, sky, 0, 0, 0.02, g);
		const ring = arch(1.6, 1.55);
		ring.holes.push(new THREE.Path(arch(1.45, 1.55).getPoints(24)));
		mesh(
			new THREE.ExtrudeGeometry(ring, {depth: 0.09, bevelEnabled: false, curveSegments: 24}),
			white,
			0,
			0,
			0,
			g
		);
		for (const x of [-0.73, 0, 0.73]) box(0.05, x ? 2.75 : 3, 0.05, white, x, x ? 1.4 : 1.5, 0.03, g);
		for (const y of [0.75, 1.55]) box(2.9, 0.05, 0.05, white, 0, y, 0.03, g);
		box(3.4, 0.09, 0.2, white, 0, -0.02, 0.1, g);
		for (const s of [-1, 1]) curtain(g, s * 1.72, 2.55, s, 0.75, 2.5, veil, 0.5);
	}
	/* the bar under the windows */
	piece("top", 9.6, 0.085, 0.62, top, 0, 0.7375, -4.82);
	for (const x of [-4.5, -1.5, 1.5, 4.5]) piece("trestle", 0.2, 0.71, 0.54, white, x, 0.355, -4.82);
	box(9.6, 0.04, 0.04, gold, 0, 0.18, -4.5);
	/* each one by itself: the one right before the lens of a seat steps out of the picture */
	for (const [k, x] of [-4.5, -3, 0, 3, 4.5].entries())
		thing(
			vaseP(
				0,
				0,
				0,
				[K.mint, K.white, K.rose][k % 3],
				[
					[K.pink, K.white, K.yellow],
					[K.rose, K.yellow],
					[K.white, K.pink, K.lilac]
				][k % 3],
				1.15
			),
			x,
			0.78,
			-5
		);
	/* the long table */
	piece("top", 7.8, 0.09, 1.5, top, 0, 0.735, 0);
	box(7.0, 0.012, 0.42, paint("dots", {a: "#fff6ee", b: "#ffb3c8", s: 0.45}), 0, 0.7755, 0);
	for (const x of [-2.6, 0, 2.6]) piece("foot", 0.82, 0.72, 0.82, gold, x, 0.36, 0);
	thing(
		[
			...vaseP(-2.25, 0, 0, K.white, [K.pink, K.rose, K.white, K.yellow], 1.3),
			...vaseP(2.25, 0, 0, K.white, [K.yellow, K.pink, K.lilac, K.white], 1.3)
		],
		0,
		0.781,
		0
	);
	/* lamps like bellflowers */
	for (let k = 0; k < 5; k++) pendant(-3 + k * 1.5, 2.18, 0, H, k % 2 ? "#8fdcb4" : "#ff9db8", 0.25);
	/* the sofa along the front: a shell for every two people */
	const velvet = M("#ff9db5", {card: 1}),
		velvet2 = M("#ffb7c8", {card: 1});
	box(12.4, 0.27, 0.66, top, 0, 0.135, 4.95);
	for (let k = 0; k < 8; k++) {
		piece("cushion", 1.54, 0.21, 0.74, k % 2 ? velvet : velvet2, (k - 3.5) * 1.55, 0.35, 4.93);
		piece("cushion", 1.54, 0.72, 0.24, k % 2 ? velvet : velvet2, (k - 3.5) * 1.55, 0.78, 5.24);
	}
	for (const [k, x] of [-5.7, -3, 0, 3, 5.8].entries())
		piece(
			"cushion",
			0.42,
			0.42,
			0.17,
			M([K.mintL, K.white, K.yellow][k % 3]),
			x,
			0.66,
			5.02,
			scene,
			k * 0.3 - 0.5
		).rotation.x = -0.25;
	[-4.5, -1.5, 1.5, 4.5].forEach((x, k) => {
		mesh(discGeo(0.44, 0.075), cloth, x, 0.7375, 3.6);
		piece("foot", 0.54, 0.71, 0.54, gold, x, 0.355, 3.6);
		thing(
			vaseP(0.27, 0, 0.16, [K.mint, K.white][k % 2], [[K.rose], [K.yellow], [K.white], [K.pink]][k], 0.95),
			x,
			0.775,
			3.6
		);
	});
	/* the counter: petals of tile, a striped blind above */
	{
		const X = W / 2 - 0.6,
			g = sh.right;
		counterAt(
			5.6,
			1.1,
			0.9,
			paint("petals", {a: "#ffb7c8", b: "#ffe2e8", c: K.white}),
			top,
			X,
			0.6,
			g,
			-Math.PI / 2,
			null
		);
		box(0.5, 0.42, 0.72, M(K.mint), X, 1.33, -1.1, g);
		box(0.56, 0.08, 0.78, white, X, 1.56, -1.1, g);
		thing(
			[
				[new THREE.BoxGeometry(0.06, 0.16, 0.5), K.milk, -0.27, 0.25, 0],
				...[-0.16, 0.16].flatMap(z => [
					[cyl(0.035, 0.05, 0.1, 10), K.gold, -0.32, 0.24, z],
					...cupP(-0.33, 0.02, z, K.white, 0.8)
				]),
				...cupP(-0.05, 0.5, -0.2, K.pink),
				...cupP(-0.05, 0.5, 0.02, K.white),
				...cupP(-0.05, 0.5, 0.24, K.mintL)
			],
			X,
			1.1,
			-1.1,
			0,
			g
		);
		box(0.5, 0.04, 1.5, white, X, 1.12, 1.2, g);
		thing(
			[K.pink, K.cream, K.mintL, K.yellow, K.pinkL].flatMap((c, k) =>
				cakeP(0, 0, -0.56 + k * 0.28, c, k % 2 ? K.rose : K.red, 0.95)
			),
			X,
			1.14,
			1.2,
			0,
			g
		);
		mesh(
			new THREE.BoxGeometry(0.52, 0.36, 1.5),
			new THREE.MeshBasicMaterial({color: "#eafcff", transparent: true, opacity: 0.24, depthWrite: false}),
			X,
			1.32,
			1.2,
			g
		);
		box(0.54, 0.035, 1.54, white, X, 1.51, 1.2, g);
		thing(
			[
				...vaseP(0, 0, 0, K.white, [K.rose, K.white, K.pink, K.yellow], 1.7),
				...vaseP(0.05, 0, 0.42, K.mint, [K.white, K.yellow, K.white], 1.4)
			],
			X,
			1.1,
			2.5,
			0,
			g
		);
		const q = onWall(g, 2, W / 2, 0, 0.6);
		blind(q, 0, 3.2, 5.6, 0.62, 0.34, 17, ["#8fdcb4", K.white]);
		for (const y of [1.75, 2.25]) box(4.4, 0.05, 0.26, top, 0, y, 0.14, q);
		thing(
			[
				...[K.pink, K.white, K.mintL, K.white, K.rose, K.white, K.yellow, K.white].flatMap((c, k) =>
					cupP(-2 + k * 0.32, 1.775, 0.14, c, 1.05)
				),
				...["#f6a9bd", "#f6d9a4", "#a9e2c4", "#d6c4f5", "#ffe08a"].flatMap((c, k) =>
					jarP(-1.95 + k * 0.42, 2.275, 0.14, c, k % 2 ? K.white : K.gold, 1.1)
				),
				...[0.75, 1.25, 1.75].flatMap((x, k) =>
					vaseP(
						x,
						k % 2 ? 1.775 : 2.275,
						0.14,
						[K.white, K.mint, K.rose][k],
						[K.pink, K.yellow, K.white],
						1.05
					)
				),
				...jarP(1.0, 1.775, 0.14, "#f6a9bd", K.white),
				...jarP(1.55, 1.775, 0.14, "#f6d9a4", K.gold)
			],
			0,
			0,
			0,
			0,
			q
		);
	}
	/* left: the name in light, a round shelf full of flowers */
	{
		const q = onWall(sh.left, 1, -W / 2, 0, 0),
			tx = wordTex(512, 160, ["Place", "bloom", "ブルーム"], (g, w, h, f) => {
				g.font = "800 104px " + f;
				g.textAlign = "center";
				g.lineJoin = "round";
				g.shadowColor = "#ff7fa6";
				g.shadowBlur = 26;
				g.strokeStyle = "#ff86aa";
				g.lineWidth = 15;
				g.strokeText("ブルーム", w / 2, 116, w - 40);
				g.shadowBlur = 0;
				g.fillStyle = "#fff6ea";
				g.fillText("ブルーム", w / 2, 116, w - 40);
			});
		mesh(
			new THREE.PlaneGeometry(2.3, 0.72),
			new THREE.MeshBasicMaterial({map: tx, transparent: true, depthWrite: false}),
			1.1,
			2.75,
			0.06,
			q
		);
		mesh(new THREE.CircleGeometry(1.02, 40), M("#c5f0d8"), -2.2, 1.95, 0.02, q);
		mesh(new THREE.TorusGeometry(1.03, 0.07, 8, 44), WM(K.woodL), -2.2, 1.95, 0.05, q);
		for (const [y, w] of [
			[1.42, 1.74],
			[2.02, 1.98]
		])
			box(w, 0.05, 0.24, top, -2.2, y, 0.13, q);
		thing(
			[
				...vaseP(-2.75, 1.445, 0.14, K.white, [K.pink, K.white, K.rose], 1.35),
				...vaseP(-2.2, 1.445, 0.14, K.rose, [K.yellow, K.white, K.yellow], 1.2),
				...vaseP(-1.65, 1.445, 0.14, K.mint, [K.lilac, K.white], 1.3),
				...vaseP(-2.95, 2.045, 0.14, K.gold, [K.white, K.pink], 1.15),
				...vaseP(-2.45, 2.045, 0.14, K.mint, [K.rose, K.pink, K.white, K.yellow], 1.45),
				...vaseP(-1.95, 2.045, 0.14, K.white, [K.yellow, K.pink], 1.2),
				...jarP(-1.55, 2.045, 0.14, "#f6a9bd", K.white, 1.1)
			],
			0,
			0,
			0,
			0,
			q
		);
		framed(1.1, 1.6, 0.03, 0, 1.0, 0.74, 0, q, K.white);
		framed(3, 1.95, 0.03, 0, 0.6, 0.8, 2, q, K.gold);
	}
	/* plants everywhere, some of them hang */
	plant(-6.35, -4.65, 1.5, {kind: "tall", leaf: "pink", pot: K.mint});
	plant(6.2, -4.6, 1.4, {kind: "fan", leaf: "fresh", pot: K.rose});
	plant(-6.4, 4.1, 1.2, {kind: "heap", leaf: "fresh", pot: K.white, flower: K.pink});
	plant(-6.4, 0.5, 1.1, {kind: "heap", leaf: "mint", pot: K.rose, flower: K.white});
	for (const [k, [x, z]] of [
		[-5.2, -3],
		[5.2, -3],
		[-3.4, 3],
		[3.4, 3]
	].entries()) {
		mesh(cyl(0.012, 0.012, 0.7, 5), white, x, H - 0.35, z, overhead);
		mesh(
			new THREE.LatheGeometry(
				[
					[0.001, 0],
					[0.12, 0.01],
					[0.2, 0.1],
					[0.21, 0.2]
				].map(q => new THREE.Vector2(...q)),
				18
			),
			k % 2 ? M(K.mint) : white,
			x,
			H - 0.92,
			z,
			overhead
		);
		mesh(
			heap(
				[
					[0, 0.02, 0, [0.27, 0.16, 0.27]],
					[0.2, -0.13, 0.08, [0.13, 0.2, 0.13]],
					[-0.16, -0.17, 0.12, [0.12, 0.24, 0.12]],
					[0.02, -0.11, -0.2, [0.13, 0.19, 0.13]]
				],
				2,
				k + 3
			),
			leafM(k % 2 ? "fresh" : "mint", k % 2 ? K.pink : K.white, 0.45),
			x,
			H - 0.7,
			z,
			overhead
		);
	}
	garland([-6.8, 3.35, 4.6], [6.8, 3.35, 4.6], 16, 0.2, ["#ffd76a", "#ff9fb8"], overhead);
	return {
		home: () => {
			camera.position.set(4.5, 12.5, 13.5);
			controls.target.set(0, 0, 0.2);
			controls.update();
		},
		lim: [5.5, 4.5],
		walls: sh.walls,
		pts: pts2,
		eyeOnly: sh.eyeOnly
	};
}
