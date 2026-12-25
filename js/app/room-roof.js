/* 屋上テラス */
/* ---- links: written by tools/fmt.mjs ---- */
export {roofRoom};
/* ---- end of links ---- */
function roofRoom(site) {
	const {
		THREE,
		CG,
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
		sunShadow,
		ptl,
		GM,
		mesh,
		floorP,
		byHour,
		tone,
		skyDome,
		row,
		garland,
		thing,
		cyl,
		ball,
		leafM,
		plant,
		bunting,
		CALICO,
		cat,
		bookPile,
		pouf,
		rug,
		flowersOn,
		vaseP,
		table,
		overTown,
		village
	} = site;
	/* 屋上テラス: light boards, white and gold, yellow and navy; flowers along the rail, strings of lamps over the tables, the town far below */
	scene.background = new THREE.Color();
	scene.fog = new THREE.Fog("#000", 48, 170);
	camera.far = 420;
	camera.updateProjectionMatrix();
	skyDome(0.15, 10, 0.09);
	controls.minDistance = 5;
	controls.maxDistance = 32;
	{
		const l = new THREE.HemisphereLight(),
			su = new THREE.DirectionalLight();
		sunShadow(su, 11, 110);
		scene.add(l, su);
		byHour(q => {
			su.color.set(q.sun[0]);
			su.intensity = q.sun[1];
			su.position.set(q.sun[2], q.sun[3], q.sun[4]);
			scene.background.set(q.fog);
			scene.fog.color.set(q.fog);
			l.color.set(q.hemi[0]);
			l.groundColor.set(q.hemi[1]);
			l.intensity = q.hemi[2];
		});
	}
	const pts2 = [-4.6, 4.6].map(x => ptl("#ffb066", 20, 0.1, 17, x, 3.1, 0));
	const W = 15,
		D = 12,
		white = M(K.white),
		gold = M(K.gold),
		navy = M("#5b78c8"),
		top = WM(K.woodP);
	floorP(W, D, paint("boards", {a: "#f0cd9c", b: "#cb9a69"}));
	box(W + 0.6, 0.5, D + 0.6, white, 0, -0.262, 0);
	box(W + 0.64, 0.12, D + 0.64, navy, 0, -0.44, 0);
	const glass = new THREE.MeshBasicMaterial({
		color: "#dff6ff",
		transparent: true,
		opacity: 0.2,
		depthWrite: false,
		side: THREE.DoubleSide
	});
	for (const [x, z, w, ry] of [
		[0, -D / 2, W, 0],
		[-W / 2, 0, D, 1],
		[W / 2, 0, D, 1]
	]) {
		const p = mesh(new THREE.PlaneGeometry(w, 1), glass, x, 0.55, z);
		p.rotation.y = (ry * Math.PI) / 2;
		p.userData.noCast = 1;
		box(ry ? 0.1 : w, 0.07, ry ? w : 0.1, gold, x, 1.1, z);
		for (let k = 0; k <= w / 1.5; k++) {
			const u = -w / 2 + k * 1.5;
			box(0.06, 1.08, 0.06, white, ry ? x : u, 0.54, ry ? u : z).userData.noCast = 1;
		}
	}
	/* the long counter with the view */
	{
		const front = M("#ffd76a");
		piece("top", 13.4, 0.085, 0.62, top, 0, 0.7525, -5.15);
		box(13.3, 0.71, 0.06, front, 0, 0.355, -4.9);
		for (let k = 0; k < 9; k++) piece("frame", 1.36, 0.52, 0.022, M("#ffe8a6"), (k - 4) * 1.46, 0.37, -4.86);
		thing(
			[-6.55, -2.75, 1.65, 6.55].flatMap((x, k) =>
				vaseP(
					x,
					0,
					0,
					[K.white, "#5b78c8", K.coral, K.white][k],
					[
						[K.yellow, K.white, K.yellow],
						[K.white, K.yellow],
						[K.white, K.pink],
						[K.coral, K.white, K.yellow]
					][k],
					1.2
				)
			),
			0,
			0.795,
			-5.3
		);
	}
	for (const [k, cx] of [-4.5, 0, 4.5].entries()) {
		table(cx, 2, 1.5, 0.95, top, white);
		thing(
			vaseP(
				0,
				0,
				0,
				[K.coral, K.white, "#5b78c8"][k],
				[
					[K.white, K.yellow],
					[K.coral, K.yellow, K.white],
					[K.white, K.pink]
				][k],
				1.15
			),
			cx,
			0.78,
			2
		);
	}
	/* a round rug with a star, cushions and a low table: a place to look at the sky; the cat was there first */
	rug(0, -1.9, 1.45, "#5b78c8", K.white, "#ffd76a", 26);
	pouf(-1.5, -2.35, "#ffd76a", K.white, 1.1);
	pouf(1.5, -2.35, K.coral, K.white, 1.1);
	cat(1.5, 0.35, -2.35, 0.3, 1.05, CALICO);
	bookPile(-0.75, 0.02, -2.75, [K.coral, K.yellow, K.teal], 0.4, 1.1);
	/* a telescope for the stars */
	{
		const g = new THREE.Group();
		g.position.set(6.15, 0, -1.3);
		g.rotation.y = -0.7;
		scene.add(g);
		for (let k = 0; k < 3; k++) {
			const l = mesh(cyl(0.025, 0.035, 1.25, 8).translate(0, -0.6, 0), M(K.woodL), 0, 1.2, 0, g);
			l.rotation.set(0.32 * Math.cos((k / 3) * Math.PI * 2), 0, 0.32 * Math.sin((k / 3) * Math.PI * 2));
		}
		const t = new THREE.Group();
		t.position.set(0, 1.28, 0);
		t.rotation.x = -1;
		g.add(t);
		mesh(cyl(0.12, 0.09, 1, 18), white, 0, 0.12, 0, t);
		mesh(cyl(0.145, 0.145, 0.14, 18), gold, 0, 0.62, 0, t);
		mesh(cyl(0.05, 0.05, 0.18, 12), navy, 0, -0.45, 0, t);
		mesh(cyl(0.1, 0.1, 0.07, 14), gold, 0, -0.35, 0, t);
	}
	/* boxes full of flowers along both sides */
	for (const s of [-1, 1])
		for (const [j, [z, len]] of [
			[3.6, 3.4],
			[-3.4, 2]
		].entries()) {
			const x = s * 7.08,
				rr = row(7 + j * 3 + s),
				n = Math.round(len / 0.33);
			box(0.6, 0.44, len, white, x, 0.22, z);
			box(0.66, 0.07, len + 0.06, gold, x, 0.44, z);
			const at = Array.from({length: n}, (_, k) => [
				x + (rr() - 0.5) * 0.16,
				0.52 + rr() * 0.12,
				z - len / 2 + ((k + 0.5) / n) * len,
				0.23 + rr() * 0.09
			]);
			const two = [at.filter((_, k) => k % 4 < 2), at.filter((_, k) => k % 4 > 1)],
				cols = s > 0 ? [K.white, "#ff8d6e"] : ["#ffd257", "#ff9fb8"];
			two.forEach((q, i) =>
				mesh(heap(q, 2, 5 + j + i * 3), leafM(i ? "lime" : "fresh", cols[i], 0.4), 0, 0, 0)
			);
			flowersOn(two, cols, 11 + j + s, scene);
		}
	/* the front edge: a low hedge with flowers at both corners and a pair of pots beside it, the middle stays open */
	for (const s of [-1, 1]) {
		const rr = row(31 + s),
			len = 3.3,
			x0 = s * 5.55;
		box(len, 0.34, 0.5, white, x0, 0.17, 5.66);
		box(len + 0.06, 0.06, 0.56, gold, x0, 0.34, 5.66);
		const at = Array.from({length: 10}, (_, k) => [
				x0 - len / 2 + ((k + 0.5) / 10) * len,
				0.42 + rr() * 0.08,
				5.66 + (rr() - 0.5) * 0.12,
				0.21 + rr() * 0.07
			]),
			two = [at.filter((_, k) => k % 4 < 2), at.filter((_, k) => k % 4 > 1)],
			cols = s > 0 ? ["#ffd257", K.white] : [K.white, "#ff8d6e"];
		two.forEach((q, i) =>
			mesh(heap(q, 2, 41 + i * 3 + s), leafM(i ? "lime" : "fresh", cols[i], 0.4), 0, 0, 0)
		);
		flowersOn(two, cols, 51 + s, scene);
		plant(s * 3.5, 5.5, 0.72, {
			kind: "heap",
			leaf: "mint",
			pot: s > 0 ? K.coral : "#5b78c8",
			flower: K.white
		});
	}
	plant(-6.7, 0.9, 1.3, {kind: "tall", leaf: "fresh", pot: "#5b78c8"});
	plant(6.7, 0.9, 1.3, {kind: "tall", leaf: "fresh", pot: K.coral});
	/* strings of lamps, and little flags along the counter */
	for (let k = 0; k < 4; k++)
		garland([-7.4, 3, -5.8 + k * 3.6], [7.4, 3, -5.8 + k * 3.6 + (k < 3 ? 1.8 : 0.8)], 15, 0.4, [
			"#ffd05c",
			"#ffb27a",
			"#ffe9a0"
		]);
	for (const [x, z] of [
		[-7.4, -5.8],
		[7.4, -5.8],
		[-7.4, 5.8],
		[7.4, 5.8]
	]) {
		mesh(cyl(0.05, 0.06, 3.1, 10), white, x, 1.55, z);
		mesh(ball(0.1, 12), gold, x, 3.14, z);
	}
	for (const s of [-1, 1])
		bunting([s * 7.4, 2.98, 5.7], [s * 7.4, 2.98, -5.7], 18, 0.34, [
			K.coral,
			K.white,
			"#ffd76a",
			K.mint,
			"#7f9be6"
		]);
	if (CG.land && CG.bld) overTown(W, D);
	else village(W, D);
	if (!CG.land || !CG.bld) {
		const lh = new THREE.Group();
		lh.position.set(-6, 0, -40);
		scene.add(lh);
		mesh(new THREE.CylinderGeometry(0.9, 1.4, 16, 20), tone(M(K.white), "things"), 0, 2, 0, lh);
		for (const y of [-2, 2, 6])
			mesh(
				new THREE.CylinderGeometry(1.42 - (y + 7) * 0.031, 1.42 - (y + 4.6) * 0.031, 2.2, 20),
				tone(M(K.coral), "things"),
				0,
				y,
				0,
				lh
			);
		mesh(new THREE.CylinderGeometry(0.7, 0.7, 1.4, 12), tone(GM("#ffd27a", 2.6), "lamp"), 0, 10.6, 0, lh);
		mesh(new THREE.ConeGeometry(1.05, 1.1, 20), tone(M(K.coral), "things"), 0, 11.8, 0, lh);
	}
	return {
		home: () => {
			camera.position.set(5, 12, 14);
			controls.target.set(0, 0, 0);
			controls.update();
		},
		lim: [6, 5],
		walls: () => {},
		pts: pts2,
		eyeOnly: []
	};
}
