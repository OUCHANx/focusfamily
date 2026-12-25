/* カフェ */
/* ---- links: written by tools/fmt.mjs ---- */
export {cafeRoom};
/* ---- end of links ---- */
function cafeRoom(site) {
	const {
		THREE,
		scene,
		camera,
		controls,
		K,
		paint,
		M,
		WM,
		rbox,
		box,
		piece,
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
		garland,
		thing,
		cyl,
		ball,
		plant,
		bunting,
		cat,
		pouf,
		basket,
		framed,
		rug,
		dado,
		onWall,
		frameAt,
		blind,
		cupP,
		cakeP,
		jarP,
		vaseP,
		bookcase,
		pendant,
		table
	} = site;
	/* カフェ・よあけ: cream walls, coral and teal like the house outside */
	scene.background = new THREE.Color("#ffe6d2");
	controls.minDistance = 5;
	controls.maxDistance = 30;
	roomAir({sun: [-5, 9, -4.5], r: 9.5});
	const pts2 = [ptl("#ffc079", 7, 0.25, 11, -3.6, 2.5, 1.3), ptl("#ffc079", 7, 0.25, 11, 3.6, 2.5, 1.3)];
	const W = 15,
		D = 11,
		H = 3.4,
		white = M(K.white),
		teal = paint("panels", {a: K.teal, b: K.tealD}),
		top = WM(K.woodP);
	const sh = shell(W, D, H, paint("brick", {a: "#fff0d8", b: "#f6b999", k: 0.6}), M(K.milk));
	floorP(W, D, paint("boards", {a: "#eec191", b: "#c98d5f"}));
	dado(sh, W, D, 0.86, teal, white);
	/* four windows over the long counter, under a striped blind like the one at the door */
	const sky = skyPane(skyTex("hills", 1024, 512));
	for (let k = 0; k < 4; k++) {
		const x = -5.4 + k * 3.6,
			g = onWall(sh.back, 0, x, 1.93, -D / 2);
		mesh(skyPart(new THREE.PlaneGeometry(3.1, 1.9), k), sky, 0, 0, 0.02, g);
		frameAt(g, 3.1, 1.9, {cols: 3, rows: 2, sill: 0});
		blind(g, 0, 1.12, 3.5, 0.26, 0.2, 9, [K.teal, K.white]);
	}
	piece("top", 14.6, 0.085, 0.67, top, 0, 0.7525, -4.95);
	box(14.5, 0.71, 0.06, M(K.coral), 0, 0.355, -4.68);
	for (let k = 0; k < 8; k++) piece("frame", 1.42, 0.52, 0.022, M("#ffb79c"), (k - 3.5) * 1.5, 0.37, -4.64);
	thing(
		[
			...vaseP(-6.75, 0, 0, K.coral, [K.white, K.yellow, K.pink]),
			...vaseP(-1.5, 0, 0, K.teal, [K.yellow, K.white]),
			...vaseP(4.5, 0, 0, K.coral, [K.pink, K.white, K.yellow])
		],
		0,
		0.795,
		-5.18
	);
	rug(0, 1, 1.25, K.cream, K.coral, K.teal, 26);
	const leg = M(K.white);
	for (const [cx, cz, c] of [
		[-3.05, -0.75, K.coral],
		[3.05, -0.75, K.teal],
		[-3.05, 2.75, K.teal],
		[3.05, 2.75, K.coral]
	]) {
		/* every table has its own rug: four small rooms in the hall */
		rug(cx, cz, 1.62, c === K.coral ? "#ffd9c4" : "#c9ebe6", c, K.cream, 30);
		table(cx, cz, 1.5, 0.95, top, leg);
		pendant(cx, 2.05, cz, H, c, 0.3);
	}
	/* the bar: cakes under glass, the coffee machine, a striped roof above it */
	{
		const X = 6.9,
			g = sh.right;
		counterAt(5, 1.1, 0.8, M(K.teal), top, X, 1.8, g, -Math.PI / 2, M("#6fd0d6"));
		box(0.5, 0.42, 0.72, M(K.coral), X, 1.33, 0.1, g);
		box(0.56, 0.08, 0.78, white, X, 1.56, 0.1, g);
		thing(
			[
				[new THREE.BoxGeometry(0.06, 0.16, 0.5), K.milk, -0.27, 0.25, 0],
				...[-0.16, 0.16].flatMap(z => [
					[cyl(0.035, 0.05, 0.1, 10), K.metal, -0.32, 0.24, z],
					[ball(0.03, 8), K.gold, -0.27, 0.42, z],
					...cupP(-0.33, 0.02, z, K.white, 0.8)
				]),
				...cupP(-0.05, 0.5, -0.2, K.coral),
				...cupP(-0.05, 0.5, 0.02, K.white),
				...cupP(-0.05, 0.5, 0.24, K.yellow)
			],
			X,
			1.1,
			0.1,
			0,
			g
		);
		box(0.5, 0.04, 1.5, white, X, 1.12, 2.4, g);
		thing(
			[K.pink, K.yellow, K.cream, K.mintL, K.peach].flatMap((c, k) =>
				cakeP(0, 0, -0.56 + k * 0.28, c, k % 2 ? K.red : K.coralD, 0.95)
			),
			X,
			1.14,
			2.4,
			0,
			g
		);
		mesh(
			new THREE.BoxGeometry(0.52, 0.36, 1.5),
			new THREE.MeshBasicMaterial({color: "#e4f6ff", transparent: true, opacity: 0.24, depthWrite: false}),
			X,
			1.32,
			2.4,
			g
		);
		box(0.54, 0.035, 1.54, white, X, 1.51, 2.4, g);
		thing(
			[
				...jarP(0, 0, 0, "#f6d9a4", K.coral, 1.2),
				...jarP(0, 0, 0.24, "#c98b63", K.teal, 1.2),
				...vaseP(0, 0, 0.55, K.white, [K.coral, K.yellow, K.white], 1.1)
			],
			X,
			1.1,
			3.4,
			0,
			g
		);
		const q = onWall(g, 2, W / 2, 0, 1.8);
		blind(q, 0, 3.1, 5, 0.62, 0.34, 15, [K.coral, K.white]);
		const mb = wordTex(
			512,
			384,
			["Voice", "board", "メニューコーヒーカフェラテココアケーキ"],
			(g, w, h, f) => {
				g.fillStyle = K.navy;
				g.fillRect(0, 0, w, h);
				g.textAlign = "center";
				g.fillStyle = K.yellow;
				g.font = "800 58px " + f;
				g.fillText("メニュー", w / 2, 78);
				g.textAlign = "left";
				g.font = "700 42px " + f;
				["コーヒー", "カフェラテ", "ココア", "ケーキ"].forEach((x, i) => {
					g.fillStyle = [K.coral, K.mint, K.pink, K.yellow][i];
					g.beginPath();
					g.arc(88, 140 + i * 62, 13, 0, 7);
					g.fill();
					g.fillStyle = "#ffffff";
					g.fillText(x, 124, 155 + i * 62, w - 150);
				});
			}
		);
		mesh(new THREE.PlaneGeometry(1.44, 1.08), M("#ffffff", {map: mb}), 0.95, 1.95, 0.05, q);
		frameAt(q, 1.44, 1.08, {c: M(K.woodL), cols: 1, rows: 1, sill: 0, t: 0.07, x: 0.95, y: 1.95});
		box(2.3, 0.05, 0.26, top, -1.1, 1.72, 0.14, q);
		box(2.3, 0.05, 0.26, top, -1.1, 2.2, 0.14, q);
		thing(
			[
				...[K.coral, K.white, K.teal, K.white, K.yellow, K.white, K.coral].flatMap((c, k) =>
					cupP(-2.05 + k * 0.32, 1.745, 0.14, c, 1.05)
				),
				...["#c98b63", "#f6d9a4", "#8fd3a0", "#f7b7a0", "#ffe08a"].flatMap((c, k) =>
					jarP(-1.98 + k * 0.42, 2.225, 0.14, c, k % 2 ? K.teal : K.coral, 1.1)
				)
			],
			0,
			0,
			0,
			0,
			q
		);
	}
	/* the quiet corner on the left: books, pictures, a cushion with the cat of the house */
	{
		const q = onWall(sh.left, 1, -W / 2, 0, 0);
		bookcase(q, -1.9, 0, 2.3, 3, [K.coral, K.teal, K.yellow, K.white, K.mint, K.peri], {
			c: K.woodL,
			seed: 7
		});
		framed(1.2, 2.05, 0.03, 0, 0.92, 0.7, 0, q);
		framed(2.35, 1.95, 0.03, 0, 0.56, 0.72, 2, q, K.white);
		framed(0.1, 1.95, 0.03, 0, 0.56, 0.72, 1, q, K.white);
		thing(
			[
				...cupP(-2.5, 1.38, 0.16, K.coral, 1.2),
				...vaseP(-1.3, 1.38, 0.16, K.teal, [K.white, K.yellow, K.pink], 1.3)
			],
			0,
			0,
			0,
			0,
			q
		);
		pouf(-6.75, 0.25, K.teal, K.white, 1.15);
		cat(-6.75, 0.36, 0.25, 1.1, 1.15);
		basket(-6.85, -0.72, [K.coral, K.cream, K.teal], 0.85);
		/* a soft sofa under the pictures, with a low round table */
		const P = [
			[rbox(1.96, 0.28, 0.8).clone(), K.teal, 0, 0.26, 0.5],
			[rbox(1.96, 0.66, 0.26).clone(), K.teal, 0, 0.55, 0.19],
			...[-1, 1].flatMap(e => [
				[rbox(0.26, 0.52, 0.84).clone(), K.tealD, e * 0.98, 0.37, 0.5],
				[rbox(0.8, 0.17, 0.62).clone(), "#bfe9e4", e * 0.42, 0.46, 0.57],
				[cyl(0.035, 0.028, 0.14, 8), K.woodD, e * 0.9, 0.06, 0.82]
			]),
			[rbox(0.4, 0.36, 0.14).clone(), K.coral, -0.62, 0.7, 0.42, 0.25],
			[rbox(0.36, 0.32, 0.14).clone(), K.yellow, 0.6, 0.68, 0.42, -0.2],
			[cyl(0.44, 0.44, 0.055, 28), K.woodP, 0.1, 0.42, 1.42],
			[cyl(0.05, 0.05, 0.4, 10), K.white, 0.1, 0.21, 1.42],
			[cyl(0.24, 0.27, 0.035, 20), K.white, 0.1, 0.02, 1.42],
			...cupP(-0.08, 0.45, 1.5, K.coral, 1),
			...cupP(0.24, 0.45, 1.32, K.yellow, 1)
		];
		thing(P, 2.3, 0, 0, 0, q);
	}
	plant(-6.8, 4.85, 1.35, {kind: "tall", pot: K.coral});
	plant(6.75, -4.75, 1.2, {kind: "tall", pot: K.coral});
	plant(-6.85, -3.9, 1.35, {kind: "fan", pot: K.white});
	plant(-6.95, 3.75, 0.8, {kind: "heap", leaf: "fresh", pot: K.teal, flower: K.white});
	plant(6.85, 4.95, 1.1, {kind: "heap", leaf: "mint", pot: K.coral, flower: K.white, more: 0.4});
	garland([-7.3, 3.28, -5.05], [7.3, 3.28, -5.05], 18, 0.12, ["#ffd05c", "#ff9b7a", "#ffe9a0"]);
	bunting([-7.35, 3.16, 4.9], [-7.35, 3.16, -4.6], 17, 0.28, [K.coral, K.white, K.teal, K.yellow], sh.left);
	return {
		home: () => {
			camera.position.set(5, 12, 13);
			controls.target.set(0, 0, 0.2);
			controls.update();
		},
		lim: [6, 4.5],
		walls: sh.walls,
		pts: pts2,
		eyeOnly: sh.eyeOnly
	};
}
