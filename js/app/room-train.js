/* 列車 */
/* ---- links: written by tools/fmt.mjs ---- */
export {trainRoom};
/* ---- end of links ---- */
function trainRoom(site) {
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
		roomAir,
		ptl,
		GM,
		shadeM,
		mesh,
		floorP,
		shell,
		skyTex,
		skyPane,
		skyPart,
		thing,
		cyl,
		ball,
		star5,
		plant,
		cat,
		framed,
		dado,
		onWall,
		curtain,
		vaseP
	} = site;
	/* 夜行列車ほしぞら号: navy, gold and cream with red velvet; the moonlit hills go by */
	scene.background = new THREE.Color("#232a63");
	controls.minDistance = 5;
	controls.maxDistance = 30;
	roomAir({r: 11});
	const pts2 = [-6, 0, 6].map(x => ptl("#ffcf98", 4, 0.2, 8, x, 2.2, 0));
	const W = 20,
		D = 4.4,
		H = 2.7,
		gold = M(K.gold),
		white = M(K.white),
		navy = M("#4a5cb4"),
		top = WM(K.woodP),
		wood = WM(K.woodL),
		velvet = M("#ff8d7c", {side: THREE.DoubleSide}),
		sh = shell(
			W,
			D,
			H,
			paint("stars", {a: "#fff0d2", b: "#f9cf86", s: 0.8, k: 0.55}),
			M("#fff4de", {card: 1})
		);
	floorP(W, D, paint("carpet", {a: "#4a5cb4", b: "#ffe08a", s: 0.7}));
	{
		const c = mesh(
			new THREE.PlaneGeometry(0.92, W - 0.2).rotateX(-Math.PI / 2).rotateY(Math.PI / 2),
			paint("runner", {a: "#f27a6c", b: "#f7c64e", c: "#fff2cf", k: (W - 0.2) / 0.92, uv: 1}),
			0,
			0.012,
			0
		);
		c.userData.noCast = 1;
	}
	dado(sh, W, D, 0.86, paint("panels", {a: "#6072cc", b: "#4453a6", s: 1.3}), gold);
	/* big windows with round corners, each with its two curtains */
	const sky = skyPane(skyTex("hills", 1024, 512)),
		round = (w, h, r, o = 0) => {
			const s = new THREE.Shape(),
				a = w / 2 + o,
				b = h / 2 + o,
				q = r + o;
			s.moveTo(-a + q, -b);
			s.lineTo(a - q, -b);
			s.absarc(a - q, -b + q, q, -Math.PI / 2, 0, false);
			s.absarc(a - q, b - q, q, 0, Math.PI / 2, false);
			s.absarc(-a + q, b - q, q, Math.PI / 2, Math.PI, false);
			s.absarc(-a + q, -b + q, q, Math.PI, Math.PI * 1.5, false);
			return s;
		},
		pane = new THREE.ShapeGeometry(round(3.4, 1.25, 0.24), 10),
		ringS = round(3.4, 1.25, 0.24, 0.09);
	{
		const uv = pane.attributes.uv,
			p = pane.attributes.position;
		for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / 3.4 + 0.5, p.getY(i) / 1.25 + 0.5);
		ringS.holes.push(new THREE.Path(round(3.4, 1.25, 0.24).getPoints(10)));
	}
	const ring = new THREE.ExtrudeGeometry(ringS, {depth: 0.07, bevelEnabled: false, curveSegments: 10});
	for (const x of [-6, 0, 6])
		for (const [g, s] of [
			[sh.back, 0],
			[sh.front, 3]
		]) {
			const q = onWall(g, s, x, 1.6, s ? D / 2 : -D / 2);
			mesh(skyPart(pane.clone(), x / 6 + (s ? 0.5 : 0), 0.95), sky, 0, 0, 0.02, q);
			mesh(ring, gold, 0, 0, 0, q);
			box(0.05, 1.25, 0.05, gold, 0, 0, 0.03, q);
			for (const e of [-1, 1]) curtain(q, e * 2.02, 0.8, e, 0.62, 1.5, velvet, 0.45);
			box(4.3, 0.045, 0.045, gold, 0, 0.82, 0.14, q);
		}
	/* between the windows: a gold lamp like a flower, a small picture, the rack with the bags of the travellers above */
	const lampM = shadeM("#ffe3ae");
	for (const [g, s] of [
		[sh.back, 0],
		[sh.front, 3]
	]) {
		const z = s ? D / 2 : -D / 2;
		for (const [k, x] of [-3, 3].entries()) {
			const q = onWall(g, s, x, 1.62, z);
			framed(0, -0.16, 0.03, 0, 0.5, 0.42, (k + (s ? 0 : 3)) % 5, q, K.gold);
			mesh(ball(0.1, 14), lampM, 0, 0.36, 0.15, q);
			mesh(cyl(0.05, 0.02, 0.07, 10), gold, 0, 0.26, 0.15, q);
			mesh(cyl(0.012, 0.012, 0.15, 6).rotateX(Math.PI / 2), gold, 0, 0.25, 0.08, q);
		}
		const r = onWall(g, s, 0, 2.42, z);
		for (const e of [0.12, 0.25, 0.38]) box(W - 0.5, 0.03, 0.05, gold, 0, 0, e, r).userData.noCast = 1;
		for (let x = -9; x <= 9; x += 3) box(0.05, 0.1, 0.42, gold, x, -0.05, 0.21, r).userData.noCast = 1;
		thing(
			(s ? [-8.6, -4.4, 1.7, 7.9] : [-7.7, -2, 3.8, 8.8]).flatMap((x, k) => {
				const c = [K.coral, K.teal, K.yellow, "#8a78dc"][(k + s) % 4];
				return [
					[rbox(0.62, 0.24, 0.32).clone(), c, x, 0.13, 0.24],
					...[-0.17, 0.17].map(d => [new THREE.BoxGeometry(0.05, 0.25, 0.33), K.woodP, x + d, 0.13, 0.24]),
					[rbox(0.34, 0.15, 0.28).clone(), [K.white, K.pink, K.mintL, K.yellow][k], x + 0.62, 0.09, 0.24]
				];
			}),
			0,
			0,
			0,
			0,
			r
		).userData.noCast = 1;
	}
	/* tables for four at every window */
	for (const xb of [-6, 0, 6])
		for (const sd of [-1, 1]) {
			piece("top", 0.9, 0.07, 1.3, top, xb, 0.745, sd * 1.15);
			piece("foot", 0.6, 0.71, 0.6, gold, xb, 0.355, sd * 1.15);
		}
	/* each vase by itself: between the lens and the hands of whoever studies there it steps out of the picture */
	for (const [k, x] of [-6, 0, 6].entries())
		for (const s of [-1, 1])
			thing(
				vaseP(
					0,
					0,
					0,
					[K.white, K.coral, K.white][k],
					[
						[K.coral, K.yellow],
						[K.white, K.yellow, K.white],
						[K.pink, K.white]
					][k],
					1.05
				),
				x,
				0.78,
				s * 1.7
			).userData.yields = true;
	/* both ends: a door with a round window and a gold star */
	for (const [g, s, x] of [
		[sh.left, 1, -W / 2],
		[sh.right, 2, W / 2]
	]) {
		const q = onWall(g, s, x, 0, 0);
		box(1.16, 2.26, 0.07, gold, 0, 1.13, 0.05, q);
		box(1, 2.18, 0.1, wood, 0, 1.09, 0.07, q);
		mesh(new THREE.CircleGeometry(0.28, 28), M("#ffe9b8"), 0, 1.55, 0.125, q);
		mesh(new THREE.TorusGeometry(0.29, 0.045, 8, 28), gold, 0, 1.55, 0.125, q);
		mesh(star5(0.16, 0.02), gold, 0, 0.75, 0.13, q);
		mesh(ball(0.04, 8), gold, 0.38, 1.02, 0.15, q);
		framed(-1.35, 1.6, 0.03, 0, 0.66, 0.5, s === 1 ? 3 : 1, q, K.gold);
		framed(1.35, 1.6, 0.03, 0, 0.66, 0.5, s === 1 ? 0 : 4, q, K.gold);
	}
	for (const [k, [x, z]] of [
		[-9.5, -1.75],
		[9.5, 1.75],
		[3, -1.85],
		[-3, 1.85]
	].entries())
		plant(x, z, 0.85, {
			kind: k % 2 ? "heap" : "fan",
			leaf: k % 2 ? "mint" : "fresh",
			pot: [K.coral, K.white, K.white, K.coral][k],
			flower: k % 2 ? K.white : null
		});
	cat(9.35, 0.02, -1.6, -0.9, 1.05, ["#8f86c9", "#fff6e6", "#7469b4"]);
	{
		const row1 = [-8, -4, 0, 4, 8],
			lid = new THREE.Group();
		scene.add(lid);
		lid.userData.wall = 1;
		for (const x of row1) {
			mesh(ball(0.15, 16), GM("#ffe2b0", 1.35), x, H - 0.13, 0, lid);
			mesh(cyl(0.19, 0.19, 0.05, 20), gold, x, H - 0.02, 0, lid);
		}
		box(W, 0.05, 0.12, gold, 0, H - 0.02, -0.75, lid);
		box(W, 0.05, 0.12, gold, 0, H - 0.02, 0.75, lid);
		sh.eyeOnly.push(lid);
	}
	/* the outside of the carriage below the floor: a gold line, a row of stars, wheels */
	box(W + 0.6, 0.72, D + 0.5, navy, 0, -0.42, 0);
	box(W + 0.62, 0.07, D + 0.52, gold, 0, -0.62, 0);
	thing(
		Array.from({length: 13}, (_, k) => [
			star5(k % 2 ? 0.07 : 0.12, 0.02),
			k % 2 ? K.white : K.gold,
			-9 + k * 1.5,
			0,
			0
		]),
		0,
		-0.33,
		D / 2 + 0.255
	);
	for (const x of [-7.5, 7.5]) {
		box(2.6, 0.4, D - 0.4, M("#3a4688"), x, -0.95, 0);
		for (const dx of [-0.8, 0.8])
			for (const s of [-1, 1]) {
				mesh(cyl(0.42, 0.42, 0.12, 20).rotateX(Math.PI / 2), M("#5d6cc0"), x + dx, -0.95, s * (D / 2 + 0.05));
				mesh(cyl(0.16, 0.16, 0.05, 14).rotateX(Math.PI / 2), gold, x + dx, -0.95, s * (D / 2 + 0.13));
			}
	}
	return {
		home: () => {
			camera.position.set(0, 12.5, 13.5);
			controls.target.set(0, -0.2, 0.4);
			controls.update();
		},
		lim: [9, 1.5],
		walls: sh.walls,
		pts: pts2,
		eyeOnly: sh.eyeOnly
	};
}
