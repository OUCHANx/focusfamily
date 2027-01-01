/* 中央図書館 */
/* ---- links: written by tools/fmt.mjs ---- */
export {grandRoom};
/* ---- end of links ---- */
function grandRoom(site) {
	const {
		THREE,
		mergeGeometries,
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
		shaft,
		motes,
		ptl,
		GM,
		mesh,
		floorP,
		edge,
		byHour,
		row,
		drawView,
		skyTex,
		hourTex,
		skyPane,
		overhead,
		thing,
		cyl,
		ball,
		star5,
		plant,
		CALICO,
		cat,
		framed,
		onWall,
		vaseP,
		table
	} = site;
	/* 中央図書館: a tall cream hall behind the columns of the house outside; light wood, long green tables, a teal carpet, gold; the windows reach up to the roof */
	scene.background = new THREE.Color("#dff1ea");
	controls.minDistance = 7;
	controls.maxDistance = 44;
	const wood = WM(K.woodP),
		woodL = WM(K.woodL),
		woodD = WM("#c98f5e"),
		green = M("#55bd93", {card: 1}),
		stone = M(K.white),
		gold = M(K.gold),
		wallM = M("#fff1d6", {card: 1});
	const sun = roomAir({sun: [-7, 13, -9], r: 19});
	sun.shadow.camera.far = 60;
	const pts2 = [-2, 5].map(z => ptl("#ffc58a", 14, 0.5, 22, -1.75, 6.3, z));
	floorP(30, 20.5, paint("parquet", {a: "#f1c994", b: "#cf9762", s: 1.5}));
	{
		const c = mesh(
			new THREE.PlaneGeometry(2.7, 15.2).rotateX(-Math.PI / 2),
			paint("runner", {a: "#2fa7a8", b: "#f7c64e", c: "#e9fbf2", k: 15.2 / 2.7, uv: 1}),
			-1.75,
			0.012,
			2.6
		);
		c.userData.noCast = 1;
	}
	const backWall = new THREE.Group(),
		leftWall = new THREE.Group(),
		rightWall = new THREE.Group();
	scene.add(backWall, leftWall, rightWall);
	for (const g of [backWall, leftWall, rightWall]) g.userData.wall = 1;
	box(30.6, 11, 0.4, wallM, 0, 5.5, -10.45, backWall);
	box(0.4, 11, 21, wallM, -15.2, 5.5, 0, leftWall);
	box(0.4, 11, 21, wallM, 15.2, 5.5, 0, rightWall);
	edge(30.4, 21, 11, [backWall, leftWall, rightWall]);
	/* shelves full of books: three quiet colours for each shelf, close to the wood they stand on, so that a wall of them is a calm pattern behind who studies */
	const QUIET = [
			["#e79a82", "#f3d9ab", "#8fb9b4"],
			["#8fb2cf", "#f3e3c6", "#e3b06c"],
			["#a9c79a", "#f0cfa6", "#d98f8c"],
			["#a9a3cf", "#f3e3c6", "#7fb5b3"]
		],
		bookSpots = [],
		rnd = row(5);
	let shelves = 0;
	const shelf = (x0, z0, x1, z1, y0, y1, nx, nz, parent) => {
			const len = Math.hypot(x1 - x0, z1 - z0),
				ux = (x1 - x0) / len,
				uz = (z1 - z0) / len,
				ang = Math.atan2(-uz, ux),
				mx = (x0 + x1) / 2,
				mz = (z0 + z1) / 2,
				put = (w, h, d, m, y, off) =>
					(box(w, h, d, m, mx + nx * off, y, mz + nz * off, parent).rotation.y = ang);
			put(len, y1 - y0, 0.34, M("#dba673", {card: 1}), (y0 + y1) / 2, -0.09);
			put(len + 0.1, 0.12, 0.56, wood, y1, 0.02);
			/* every bay (2.4 m between two uprights) has one quiet colour, two boards high: a wall of large calm fields instead of a thousand dots. In it three to seven books stand
			   together with nearly the same height and tone, now and then a hand's breadth of air. In every third bay of a long shelf the two middle boards make room for a
			   picture or a clock */
			const kinds = QUIET[shelves % QUIET.length],
				bay = d => Math.floor((d / len) * Math.max(1, Math.round(len / 2.4))),
				bayW = len / Math.max(1, Math.round(len / 2.4)),
				nook = len > 5 && y1 - y0 > 3 ? [y0 + 1.58, y0 + 2.58] : null;
			shelves++;
			for (let y = y0 + 0.08, r = 0; y < y1 - 0.4; y += 0.5, r++) {
				const open = nook && y > nook[0] - 0.02 && y < nook[1] - 0.4;
				if (!(open && y > nook[0] + 0.3)) put(len, 0.07, 0.47, wood, y, 0);
				for (let d = 0.12; d < len - 0.2;) {
					const tone = 0.93 + rnd() * 0.1,
						tall = 0.27 + rnd() * 0.12;
					for (let n = 3 + Math.floor(rnd() * 5); n-- && d < len - 0.2;) {
						const w = 0.085 + rnd() * 0.07,
							h = tall + rnd() * 0.025,
							q = bay(d);
						if (!(open && q % 3 === 1 && Math.abs(d - (q + 0.5) * bayW) < 0.62))
							bookSpots.push({
								x: x0 + ux * (d + w / 2) + nx * 0.17,
								z: z0 + uz * (d + w / 2) + nz * 0.17,
								y: y + 0.025 + h / 2,
								w,
								h,
								ang,
								lean: 0,
								c: kinds[(q + 2 * (r >> 1)) % 3],
								tone: tone + rnd() * 0.05,
								wall: parent
							});
						d += w + 0.004;
					}
					if (rnd() < 0.3) d += 0.12 + rnd() * 0.16;
				}
			}
			if (nook)
				for (let q = 1; q * bayW < len - bayW * 0.5; q += 3) {
					const d = (q + 0.5) * bayW,
						at = [x0 + ux * d + nx * 0.2, (nook[0] + nook[1]) / 2 - 0.03, z0 + uz * d + nz * 0.2];
					if (q % 2)
						framed(...at, Math.atan2(nx, nz), 0.86, 0.66, [0, 2, 4, 1][(q >> 1) % 4], parent, K.gold);
					else {
						const g = onWall(parent, nz > 0 ? 0 : nx > 0 ? 1 : 2, ...at);
						thing(
							[
								[cyl(0.36, 0.36, 0.06, 28).rotateX(Math.PI / 2), K.gold, 0, 0, 0.02],
								[cyl(0.3, 0.3, 0.02, 28).rotateX(Math.PI / 2), K.milk, 0, 0, 0.056],
								[
									new THREE.BoxGeometry(0.03, 0.17, 0.015).translate(0, 0.075, 0).rotateZ(0.9),
									K.navy,
									0,
									0,
									0.075
								],
								[
									new THREE.BoxGeometry(0.024, 0.23, 0.015).translate(0, 0.105, 0).rotateZ(-0.7),
									K.navy,
									0,
									0,
									0.078
								],
								[ball(0.03, 8), K.coral, 0, 0, 0.08]
							],
							0,
							0,
							0,
							0,
							g
						);
					}
				}
			/* uprights */
			const n = Math.max(1, Math.round(len / 2.4));
			for (let k = 0; k <= n; k++) {
				const d = (k / n) * len;
				box(0.1, y1 - y0, 0.48, woodL, x0 + ux * d, (y0 + y1) / 2, z0 + uz * d, parent).rotation.y = ang;
			}
		},
		winX = [0, 1, 2, 3, 4, 5].map(b => (130 + b * 155 - 600) / 40);
	/* tall windows with round tops and the shelves between them */
	{
		const sky = skyPane(skyTex("hills", 512, 256, 1)),
			arch = (r, h) => {
				const s = new THREE.Shape();
				s.moveTo(-r, 0);
				s.lineTo(r, 0);
				s.lineTo(r, h);
				s.absarc(0, h, r, 0, Math.PI, false);
				s.closePath();
				return s;
			},
			GH = 7.6,
			glass = new THREE.ShapeGeometry(arch(1.22, GH - 1.22), 24),
			frame = arch(1.42, GH - 1.22);
		frame.holes.push(new THREE.Path(arch(1.22, GH - 1.22).getPoints(24)));
		const fg = new THREE.ExtrudeGeometry(frame, {depth: 0.14, bevelEnabled: false, curveSegments: 24});
		let prev = -14.95;
		for (const [k, wx] of winX.entries()) {
			const q = onWall(backWall, 0, wx, 0.55, -10.25),
				g2 = glass.clone(),
				uv = g2.attributes.uv,
				p = g2.attributes.position;
			/* one wide view behind all six */
			for (let i = 0; i < uv.count; i++)
				uv.setXY(i, (wx + p.getX(i) + 15) / 15.5, 0.09 + (0.91 * p.getY(i)) / GH);
			mesh(g2, sky, 0, 0, 0.02, q);
			mesh(fg, stone, 0, 0, 0, q);
			for (const x of [-0.41, 0.41]) box(0.06, GH - 0.15, 0.07, stone, x, GH / 2 - 0.05, 0.04, q);
			for (const y of [1.25, 2.5, 3.75, 5, 6.25]) box(2.44, 0.06, 0.07, stone, 0, y, 0.04, q);
			box(3, 0.16, 0.42, stone, 0, -0.06, 0.16, q);
			mesh(star5(0.24, 0.06), gold, 0, GH + 0.5, 0.12, q);
			if (wx - 1.45 - prev > 0.5) shelf(prev, -10.05, wx - 1.45, -10.05, 0, 4.1, 0, 1, backWall);
			prev = wx + 1.45;
		}
		shelf(prev, -10.05, 14.95, -10.05, 0, 4.1, 0, 1, backWall);
		/* columns between them, and the beam they carry */
		for (const x of [-13.7, -9.81, -5.94, -2.06, 1.81, 5.69, 9.56, 13.6]) {
			const c = mesh(cyl(0.3, 0.34, 5.1, 18), stone, x, 6.75, -10.05, backWall);
			c.userData.noCast = 1;
			for (const [y, r] of [
				[4.28, 0.42],
				[9.3, 0.44]
			])
				mesh(cyl(r, r, 0.16, 18), gold, x, y, -10.05, backWall);
		}
		box(30, 0.5, 0.62, stone, 0, 9.65, -10.05, backWall);
		box(30, 0.1, 0.7, gold, 0, 9.95, -10.05, backWall);
		for (const wx of winX)
			shaft([wx - 1.1, 7.6, -10], [wx + 1.1, 7.6, -10], [wx + 4.2, 0.03, -3.4], [wx + 1.9, 0.03, -3.4]);
	}
	motes(160, [-13, 0.6, -10, 14, 5.6, -3], "#fff0c4");
	shelf(-14.9, -10, -14.9, 10, 0, 4.1, 1, 0, leftWall);
	shelf(-14.9, -10, -14.9, 10, 4.9, 8.9, 1, 0, leftWall);
	shelf(14.9, 10, 14.9, -10, 4.9, 8.9, -1, 0, rightWall);
	shelf(14.95, 10, 14.95, -10, 0, 1.2, -1, 0, rightWall);
	shelf(10.1, -9.6, 10.1, -0.2, 0, 2.2, -1, 0, scene);
	shelf(10.1, 1.6, 10.1, 10, 0, 2.2, -1, 0, scene);
	{
		const shape = new THREE.BoxGeometry(1, 1, 0.2),
			paper = new THREE.MeshLambertMaterial(),
			o = new THREE.Object3D(),
			col = new THREE.Color(),
			shade = new THREE.Color("#e3b684");
		/* the books of a side wall go away with it, when the camera stands behind it */
		for (const wall of [leftWall, rightWall, scene]) {
			const list = bookSpots.filter(
					b => (b.wall === leftWall || b.wall === rightWall ? b.wall : scene) === wall
				),
				im = new THREE.InstancedMesh(shape, paper, list.length);
			list.forEach((b, i) => {
				o.position.set(b.x, b.y, b.z);
				o.rotation.set(0, b.ang, b.lean);
				o.scale.set(b.w, b.h, 1);
				o.updateMatrix();
				im.setMatrixAt(i, o.matrix);
				im.setColorAt(i, col.set(b.c).lerp(shade, 0.12).multiplyScalar(b.tone));
			});
			wall.add(im);
		}
	}
	/* the gallery on both sides */
	for (const [s, par] of [
		[-1, leftWall],
		[1, rightWall]
	]) {
		const x = s * 14.4;
		box(1.3, 0.28, 20.4, stone, x, 4.5, 0, par);
		box(1.36, 0.07, 20.44, gold, x, 4.36, 0, par);
		box(0.09, 0.09, 20.4, wood, x - s * 0.6, 5.45, 0, par);
		for (let z = -10; z <= 10; z += 0.8) mesh(cyl(0.035, 0.05, 0.8, 6), stone, x - s * 0.6, 5.04, z, par);
		for (const z of [-9.9, -3.3, 3.3, 9.9])
			mesh(cyl(0.2, 0.24, 4.36, 14), stone, x - s * 0.42, 2.18, z, par).userData.noCast = 1;
	}
	for (const [k, z] of [-6.2, -2.9, 0.5, 3.8, 7.1].entries())
		framed(14.98, 2.75, z, -Math.PI / 2, 1.5, 1.05, [0, 4, 2, 3, 1][k], rightWall, K.gold);
	/* long green tables */
	const T = [];
	for (const [j, cy] of [230, 335, 440, 545, 650].entries())
		for (const tx of [80, 620]) {
			const x = (tx + 180 - 600) / 40,
				z = (cy - 400) / 40;
			table(x, z, 9, 1.1, wood, woodL);
			box(8.8, 0.03, 0.86, green, x, 0.7665, z).userData.noCast = 1;
			const f = (j + (tx > 100 ? 1 : 0)) % 3;
			T.push(
				...vaseP(
					x,
					0.7815,
					z,
					[K.white, K.coral, K.gold][f],
					[
						[K.white, K.yellow, K.white],
						[K.white, K.pink],
						[K.coral, K.white, K.yellow]
					][f],
					1.25
				)
			);
		}
	thing(T, 0, 0, 0);
	for (const wx of winX) table(wx, -7.4, 2.4, 0.7, wood, woodL);
	for (let k = 0; k < 8; k++) table(13.75, (160 + k * 80 - 400) / 40, 0.7, 1.6, wood, woodL);
	/* screens between the booths: wood with round corners, felt on both sides */
	const felt = M("#6fc7c3");
	for (let k = 0; k <= 8; k++) {
		const z = (120 + k * 80 - 400) / 40;
		/* the one between the lens and whoever studies there steps out of the picture (solids in scene3d.js) */
		for (const m of [
			piece("board", 3.6, 1.6, 0.09, woodL, 12.5, 0.8, z),
			piece("board", 3.36, 0.68, 0.11, felt, 12.5, 1.14, z)
		])
			m.userData.screen = true;
	}
	/* the great globe at the end of the carpet */
	thing(
		[
			[cyl(0.5, 0.62, 0.16, 24), K.woodL, 0, 0.08, 0],
			[cyl(0.09, 0.2, 0.75, 14), K.gold, 0, 0.5, 0],
			[ball(0.62, 26), "#74c7f0", 0, 1.55, 0],
			...[
				[0.3, 0.25, 0.42, 0.3],
				[-0.32, 0.12, 0.44, 0.27],
				[0.05, -0.32, 0.46, 0.24],
				[-0.45, 0.3, -0.1, 0.3],
				[0.5, -0.1, 0.05, 0.27],
				[0.1, 0.5, 0.05, 0.28],
				[0.1, 0.1, -0.5, 0.32]
			].map(([x, y, z, r]) => [ball(r, 12), "#8fdc8f", x * 0.72, 1.55 + y * 0.72, z * 0.72]),
			[new THREE.TorusGeometry(0.74, 0.045, 8, 36).rotateZ(0.4).rotateY(0.5), K.gold, 0, 1.55, 0]
		],
		-1.75,
		0,
		-2.9
	);
	/* three round lamps, brighter when more people study */
	const bulb = GM("#ffe0a0", 1.45);
	for (const z of [-4, 1.5, 7]) {
		const y = 6.1;
		mesh(cyl(0.025, 0.025, 4, 6), gold, -1.75, y + 2.5, z, overhead);
		mesh(new THREE.TorusGeometry(1.15, 0.055, 8, 40).rotateX(Math.PI / 2), gold, -1.75, y, z, overhead);
		mesh(ball(0.2, 14), gold, -1.75, y + 0.5, z, overhead);
		for (let k = 0; k < 6; k++) {
			const a = (k / 6) * Math.PI * 2,
				c = Math.cos(a),
				s = Math.sin(a);
			const arm = mesh(
				cyl(0.022, 0.022, 1.25, 5)
					.rotateZ(Math.PI / 2 - 0.42)
					.translate(0.575, 0, 0),
				gold,
				-1.75,
				y + 0.26,
				z,
				overhead
			);
			arm.rotation.y = -a;
			mesh(ball(0.17, 14), bulb, -1.75 + c * 1.15, y + 0.2, z + s * 1.15, overhead);
			mesh(cyl(0.1, 0.06, 0.08, 10), gold, -1.75 + c * 1.15, y + 0.05, z + s * 1.15, overhead);
		}
	}
	/* one palm by the windows, where it grows out of nobody's head at a seat; ladders on rails, carts with books */
	plant(9.3, -8.7, 2.1, {kind: "fan", leaf: "fresh", pot: K.coral});
	for (const z of [-5.5, 3.2]) {
		const g = new THREE.Group();
		g.position.set(-14.2, 0, z);
		g.rotation.z = -0.13;
		scene.add(g);
		for (const dz of [-0.28, 0.28]) box(0.08, 4.2, 0.08, wood, 0, 2.1, dz, g);
		for (let y = 0.35; y < 4.1; y += 0.38) box(0.06, 0.06, 0.56, gold, 0, y, 0, g);
	}
	for (const [x, z] of [
		[8.4, 9.45],
		[-12.6, 7.6]
	]) {
		/* one piece: when it stands right before the lens it steps out of the picture as a whole, and no single leg is left standing there */
		const P = [],
			cols = [...QUIET[0], ...QUIET[1]].flatMap(c => [c, c]);
		for (let k = 0; k < 9; k++)
			P.push([
				new THREE.BoxGeometry(0.1, 0.27 + ((k * 5) % 3) * 0.03, 0.26),
				cols[k],
				-0.48 + k * 0.118,
				0.94,
				0
			]);
		for (let k = 0; k < 6; k++)
			P.push([new THREE.BoxGeometry(0.15, 0.25, 0.32), cols[k + 6], -0.45 + k * 0.18, 0.52, 0]);
		for (const y of [0.75, 0.35]) P.push([rbox(1.3, 0.08, 0.55).clone(), K.woodP, 0, y, 0]);
		for (const dx of [-0.6, 0.6])
			for (const dz of [-0.24, 0.24]) P.push([new THREE.BoxGeometry(0.06, 0.92, 0.06), K.teal, dx, 0.5, dz]);
		thing(P, x, 0, z);
	}
	/* it looks away from the two chairs, towards the picture a student gets there */
	cat(3.75, 0.79, -7.4, Math.PI - 0.35, 0.7, CALICO);
	/* the steps and the balustrade in front */
	box(3, 0.12, 1, stone, -1.75, 0.06, 10.6);
	box(3.4, 0.06, 0.6, stone, -1.75, 0.03, 11.3);
	const post = new THREE.LatheGeometry(
		[
			[0.07, 0],
			[0.09, 0.05],
			[0.05, 0.14],
			[0.095, 0.34],
			[0.05, 0.6],
			[0.08, 0.74],
			[0.08, 0.8]
		].map(q => new THREE.Vector2(...q)),
		8
	);
	for (const [x0, x1] of [
		[-15, -3.3],
		[-0.2, 15]
	]) {
		box(x1 - x0, 0.14, 0.3, stone, (x0 + x1) / 2, 0.91, 10.1);
		box(x1 - x0, 0.1, 0.34, stone, (x0 + x1) / 2, 0.05, 10.1);
		for (let x = x0 + 0.3; x < x1; x += 0.5) mesh(post, stone, x, 0.07, 10.1);
	}
	for (const x of [-3.3, -0.2]) {
		box(0.42, 1.12, 0.42, stone, x, 0.56, 10.1);
		mesh(ball(0.2, 14), gold, x, 1.3, 10.1);
	}
	/* seen from a seat the hall goes on behind the balustrade: shelves and tall windows far away, in the light of the time of day; above it a ceiling with a dome like the
	   one outside. Not in the view from above */
	const hall = new THREE.Group();
	{
		const W = 512,
			tx = hourTex(W, 256, g => {
				const dark = site.part === "night",
					rr = row(11),
					air = new THREE.Color(site.G4.view[2])
						.lerp(new THREE.Color(dark ? "#6b5aa8" : "#fff1d6"), 0.72)
						.getStyle();
				g.fillStyle = "#fff1d6";
				g.fillRect(0, 0, W, 256);
				g.fillStyle = "#e0ae7a";
				g.fillRect(0, 118, W, 138);
				for (let y = 124; y < 232; y += 14)
					for (let x = 0; x < W;) {
						/* rows of one series, like on the shelves near by */
						const w = 14 + Math.floor(rr() * 22);
						g.fillStyle = QUIET[(x >> 7) % 4][Math.floor(rr() * 3)];
						g.fillRect(x, y + rr() * 3, w, 11);
						x += w + 3 + rr() * 4;
					}
				g.fillStyle = "#f0cd9c";
				for (let y = 121; y < 236; y += 14) g.fillRect(0, y + 13, W, 2.5);
				for (let x = 0; x <= W; x += 64) g.fillRect(x - 3, 112, 6, 128);
				g.fillStyle = "#ffffff";
				g.fillRect(0, 110, W, 9);
				for (const x of [64, 192, 320, 448]) {
					const arch = r => {
						g.beginPath();
						g.moveTo(x - r, 222);
						g.lineTo(x - r, 62);
						g.arc(x, 62, r, Math.PI, 0);
						g.lineTo(x + r, 222);
						g.closePath();
					};
					g.fillStyle = "#ffffff";
					arch(31);
					g.fill();
					g.save();
					arch(26);
					g.clip();
					g.translate(x - 26, 36);
					drawView(g, 372, 186, "hills", 1, x);
					g.restore();
					g.strokeStyle = "#ffffff";
					g.lineWidth = 2;
					g.beginPath();
					for (const d of [-9, 9]) {
						g.moveTo(x + d, 38);
						g.lineTo(x + d, 222);
					}
					for (const y of [70, 100, 130, 160, 190]) {
						g.moveTo(x - 26, y);
						g.lineTo(x + 26, y);
					}
					g.stroke();
				}
				/* far away: haze */
				g.globalAlpha = 0.36;
				g.fillStyle = air;
				g.fillRect(0, 0, W, 256);
				g.globalAlpha = 1;
			}),
			far = mesh(
				new THREE.PlaneGeometry(31, 11).rotateY(Math.PI),
				new THREE.MeshBasicMaterial({map: tx}),
				0,
				5.5,
				16.4,
				hall
			),
			restM = new THREE.MeshBasicMaterial({color: "#e3bd92"}),
			rest = mesh(
				mergeGeometries([
					new THREE.PlaneGeometry(31, 6.2).rotateX(-Math.PI / 2).translate(0, -0.01, 13.3),
					new THREE.PlaneGeometry(6.2, 11).rotateY(Math.PI / 2).translate(-15.2, 5.5, 13.3),
					new THREE.PlaneGeometry(6.2, 11).rotateY(-Math.PI / 2).translate(15.2, 5.5, 13.3)
				]),
				restM,
				0,
				0,
				0,
				hall
			);
		byHour(() =>
			restM.color.set(site.part === "night" ? "#a3839f" : site.part === "evening" ? "#e0a07c" : "#e9cba0")
		);
		for (const m of [far, rest]) m.userData.back = m.userData.noCast = 1;
		const R = 5.6,
			top = new THREE.Shape();
		top.moveTo(-15.4, -10.6);
		top.lineTo(15.4, -10.6);
		top.lineTo(15.4, 16.4);
		top.lineTo(-15.4, 16.4);
		top.closePath();
		top.holes.push(new THREE.Path().absarc(-1.75, 1.5, R, 0, Math.PI * 2, true));
		mesh(
			new THREE.ShapeGeometry(top, 40).rotateX(Math.PI / 2),
			M("#fff3dc", {card: 1, side: THREE.DoubleSide}),
			0,
			11,
			0,
			hall
		);
		mesh(
			new THREE.SphereGeometry(R, 40, 12, 0, Math.PI * 2, 0, Math.PI / 2),
			M("#3fae9c", {side: THREE.BackSide}),
			-1.75,
			11,
			1.5,
			hall
		);
		mesh(new THREE.TorusGeometry(R, 0.14, 8, 60).rotateX(Math.PI / 2), gold, -1.75, 11, 1.5, hall);
		for (let k = 0; k < 6; k++)
			mesh(
				new THREE.TorusGeometry(R - 0.04, 0.05, 5, 30, Math.PI).rotateY((k / 6) * Math.PI),
				gold,
				-1.75,
				11,
				1.5,
				hall
			);
	}
	hall.userData.wall = 1;
	scene.add(hall);
	return {
		home: () => {
			camera.position.set(9, 21, 27);
			controls.target.set(-0.5, 0, 1.5);
			controls.update();
		},
		lim: [13, 9],
		pts: pts2,
		eyeOnly: [hall],
		walls: () => {
			rightWall.visible = camera.position.x < 14;
			leftWall.visible = camera.position.x > -14;
		}
	};
}
