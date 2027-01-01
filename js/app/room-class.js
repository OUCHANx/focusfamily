/* 教室 */
/* ---- links: written by tools/fmt.mjs ---- */
import {t} from "./prefs.js";
import {SEATS} from "./seats.js";
export {classroom};
/* ---- end of links ---- */
function classroom(site) {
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
		kitGeo,
		soft,
		piece,
		counterAt,
		roomAir,
		beams,
		shaft,
		motes,
		ptl,
		wordTex,
		mesh,
		floorP,
		edge,
		byHour,
		row,
		skyTex,
		skyPane,
		skyPart,
		thing,
		cyl,
		ball,
		star5,
		plant,
		bunting,
		framed,
		dado,
		onWall,
		frameAt,
		curtain,
		vaseP,
		bagP,
		bookcase
	} = site;
	/* 放課後の教室: cream and light wood, mint along the walls, pale yellow curtains, the sky in four windows */
	scene.background = new THREE.Color("#e6f5e2");
	controls.minDistance = 4.5;
	controls.maxDistance = 22;
	const W = 6.4,
		F = -5.2,
		B = 5.8,
		H = 3.6,
		Z = (F + B) / 2,
		wall = M("#fff3da", {card: 1}),
		wood = WM(K.woodL),
		woodD = WM("#c98f5e"),
		metal = M("#8fa9c9"),
		white = M(K.white);
	const sun = roomAir({sun: [-12, 7.5, -1.5], r: 9.5});
	sun.target.position.set(0, 0, Z);
	scene.add(sun.target);
	floorP(2 * W, B - F, paint("parquet", {a: "#f0c48e", b: "#c98f5e"}), 0, Z);
	const frontWall = new THREE.Group(),
		leftWall = new THREE.Group(),
		rightWall = new THREE.Group(),
		/* the back wall and the ceiling: only in the view from a seat */
		seatSide = new THREE.Group();
	scene.add(frontWall, leftWall, rightWall, seatSide);
	for (const g of [frontWall, leftWall, rightWall, seatSide]) g.userData.wall = 1;
	box(2 * W + 0.4, H, 0.2, wall, 0, H / 2, F - 0.1, frontWall);
	box(0.2, H, B - F, wall, -W - 0.1, H / 2, Z, leftWall);
	box(0.2, H, B - F, wall, W + 0.1, H / 2, Z, rightWall);
	box(2 * W + 0.4, H, 0.2, wall, 0, H / 2, B + 0.1, seatSide);
	box(2 * W + 0.4, 0.2, B - F + 0.4, M(K.milk), 0, H + 0.1, Z, seatSide);
	{
		/* the same light edge as in the other rooms, around the middle of this one */
		const n0 = new Set(scene.children),
			g3 = [frontWall, leftWall, rightWall].map(g => {
				const q = new THREE.Group();
				q.position.z = Z;
				g.add(q);
				return q;
			});
		edge(2 * W, B - F, H, g3);
		for (const o of scene.children) if (!n0.has(o)) o.position.z += Z;
		const mint = paint("panels", {a: "#a5e0c2", b: "#74c79e"}),
			d3 = [...g3, new THREE.Group()];
		d3[3].position.z = Z;
		seatSide.add(d3[3]);
		dado({back: d3[0], left: d3[1], right: d3[2], front: d3[3]}, 2 * W, B - F, 0.86, mint, wood);
	}
	/* the blackboard with today's date and a chalk message */
	{
		const d = new Date(),
			tx = wordTex(
				1024,
				256,
				["Voice", "board", t("board1") + t("board2") + t("boardDuty") + "0123456789月日"],
				(g, w, h, f) => {
					g.fillStyle = "#3b8a6c";
					g.fillRect(0, 0, w, h);
					const rr = row(9);
					g.fillStyle = "rgba(255,255,255,.05)";
					for (let k = 0; k < 26; k++) {
						g.beginPath();
						g.ellipse(rr() * w, rr() * h, 90, 12, -0.12, 0, 7);
						g.fill();
					}
					g.fillStyle = "#fffdf2";
					g.font = "800 60px " + f;
					g.textAlign = "center";
					g.fillText(t("board1"), w * 0.44, h * 0.47);
					g.font = "700 36px " + f;
					g.fillStyle = "#fff0a8";
					g.fillText(t("board2"), w * 0.44, h * 0.74);
					g.fillStyle = "#fffdf2";
					g.textAlign = "right";
					g.font = "700 30px " + f;
					g.fillText(t("boardDate", {m: d.getMonth() + 1, d: d.getDate()}), w - 28, 52);
					g.fillText(t("boardDuty"), w - 28, 96);
					/* drawn in chalk: a star, a flower, a cloud */
					const chalk = (c, f) => {
						g.strokeStyle = c;
						g.lineWidth = 5;
						g.lineJoin = g.lineCap = "round";
						g.beginPath();
						f();
						g.stroke();
					};
					chalk("#ffe58a", () => {
						for (let k = 0; k <= 10; k++) {
							const a = (k / 10) * Math.PI * 2 - Math.PI / 2,
								r = k % 2 ? 20 : 42;
							g.lineTo(100 + Math.cos(a) * r, 120 + Math.sin(a) * r);
						}
					});
					for (let k = 0; k < 5; k++)
						chalk("#ffb7cb", () =>
							g.arc(w - 120 + Math.cos(k * 1.2566) * 20, 184 + Math.sin(k * 1.2566) * 20, 14, 0, 7)
						);
					chalk("#fff0a8", () => g.arc(w - 120, 184, 7, 0, 7));
					chalk("#bfe6ff", () => {
						g.arc(66, 214, 15, Math.PI * 0.6, Math.PI * 1.6);
						g.arc(92, 200, 20, Math.PI * 1.1, Math.PI * 1.9);
						g.arc(122, 212, 16, Math.PI * 1.4, Math.PI * 0.4);
						g.closePath();
					});
				}
			);
		mesh(new THREE.PlaneGeometry(6.4, 1.6), M("#ffffff", {map: tx}), 0, 1.85, F + 0.06, frontWall);
		for (const y of [2.7, 1.0])
			box(6.76, 0.12, y < 2 ? 0.18 : 0.1, wood, 0, y, F + (y < 2 ? 0.1 : 0.06), frontWall);
		for (const x of [-3.3, 3.3]) box(0.14, 1.8, 0.1, wood, x, 1.85, F + 0.06, frontWall);
		for (let k = 0; k < 5; k++)
			box(
				0.08,
				0.03,
				0.03,
				M([K.white, K.yellow, K.pink, K.sky, K.white][k]),
				-2.6 + k * 0.14,
				1.08,
				F + 0.14,
				frontWall
			);
		box(0.3, 0.07, 0.13, M(K.navy), 1.6, 1.1, F + 0.13, frontWall);
		box(0.3, 0.03, 0.13, M(K.yellow), 1.6, 1.07, F + 0.13, frontWall);
		const flags = [K.coral, K.yellow, K.mint, K.white, K.sky];
		bunting([-6.3, 3.42, F + 0.1], [-0.5, 3.42, F + 0.1], 12, 0.26, flags, frontWall);
		bunting([0.5, 3.42, F + 0.1], [6.3, 3.42, F + 0.1], 12, 0.26, flags, frontWall);
	}
	/* wall clock: the student's own time when the room was entered, like the clock of the late-night study hall */
	{
		const now = new Date(),
			min = now.getMinutes(),
			g = onWall(frontWall, 0, 0, 3.12, F);
		mesh(cyl(0.29, 0.29, 0.06, 28).rotateX(Math.PI / 2), white, 0, 0, 0.04, g);
		mesh(new THREE.TorusGeometry(0.29, 0.04, 8, 28), M(K.coral), 0, 0, 0.06, g);
		for (const [len, a] of [
			[0.13, (-((now.getHours() % 12) + min / 60) / 12) * Math.PI * 2],
			[0.2, (-min / 60) * Math.PI * 2]
		]) {
			const hnd = mesh(
				new THREE.BoxGeometry(0.03, len, 0.012).translate(0, len / 2, 0),
				M(K.navy),
				0,
				0,
				0.085,
				g
			);
			hnd.rotation.z = a;
		}
	}
	/* the teacher's platform, desk and chair; flowers and a globe */
	box(7.4, 0.16, 1.3, woodD, 0, 0.08, F + 0.75);
	counterAt(1.3, 0.965, 0.62, wood, WM(K.woodP), 0, F + 1.1, scene, 0, M("#f4cf9d")).position.y = 0.16;
	box(0.46, 0.06, 0.44, wood, 0, 0.62, F + 1.75);
	box(0.46, 0.5, 0.05, wood, 0, 0.92, F + 1.97);
	thing(
		[
			...vaseP(0.42, 0, 0, K.sky, [K.pink, K.white, K.yellow], 1.35),
			[cyl(0.07, 0.09, 0.03, 16), K.woodD, -0.4, 0.015, 0],
			[ball(0.13, 18), K.sky, -0.4, 0.21, 0],
			[ball(0.07, 10).scale(1, 0.8, 0.5), K.mint, -0.37, 0.24, 0.092],
			[ball(0.05, 10).scale(1, 1.2, 0.5), K.mint, -0.46, 0.18, 0.09],
			[new THREE.TorusGeometry(0.152, 0.011, 6, 24, Math.PI * 1.1).rotateZ(-1.9), K.gold, -0.4, 0.21, 0]
		],
		0,
		1.125,
		F + 1.1
	);
	/* four windows on the left: the sky, curtains that move a little in the wind */
	{
		const sky = skyPane(skyTex("hills")),
			cur = M("#fff0b8", {card: 1, side: THREE.DoubleSide});
		for (const [k, z] of [-3.5, -1.1, 1.3, 3.7].entries()) {
			const g = onWall(leftWall, 1, -W, 2.05, z);
			mesh(skyPart(new THREE.PlaneGeometry(1.9, 1.95), k, 0.55), sky, 0, 0, 0.02, g);
			frameAt(g, 1.9, 1.95, {cols: 2, rows: 3, sill: 0.1, t: 0.08});
			for (const s of [-1, 1]) curtain(g, s * 1.17, 1.14, s, 0.5, 2.25, cur, 0.4);
			box(2.5, 0.05, 0.05, wood, 0, 1.17, 0.13, g);
			shaft(
				[-W + 0.1, 3.05, z - 0.95],
				[-W + 0.1, 3.05, z + 0.95],
				[0.6, 0.03, z + 1.5],
				[0.6, 0.03, z - 0.4]
			);
		}
		motes(110, [-6, 0.5, -4.6, 0, 3.1, 5], "#fff0c4");
		const beam = new THREE.MeshBasicMaterial({
			transparent: true,
			blending: THREE.AdditiveBlending,
			depthWrite: false
		});
		byHour(q => beams(q, beam, q.beam[2]));
		for (const z of [-3.5, -1.1, 1.3, 3.7])
			mesh(new THREE.PlaneGeometry(4.6, 1.7).rotateX(-Math.PI / 2), beam, -3.7, 0.012, z + 0.35);
		/* the class library under the windows, with things on top */
		const g = onWall(leftWall, 1, -W, 0, 0);
		bookcase(g, 0, 0, 4.6, 2, [K.coral, K.sky, K.yellow, K.mint, K.peri, K.white, K.pink], {
			c: K.woodL,
			rowH: 0.38,
			d: 0.32,
			seed: 11
		});
		thing(
			[
				...vaseP(-1.9, 0, 0, K.coral, [K.yellow, K.white], 1.25),
				/* a goldfish in its bowl */
				[ball(0.15, 18).scale(1, 0.86, 1), "#c3ecfb", 1.55, 0.13, 0],
				[new THREE.TorusGeometry(0.095, 0.018, 6, 20).rotateX(Math.PI / 2), K.white, 1.55, 0.25, 0],
				[ball(0.045, 10).scale(1.4, 0.9, 0.6), K.coral, 1.53, 0.13, 0.125],
				[new THREE.ConeGeometry(0.035, 0.06, 5).rotateZ(-Math.PI / 2), K.coralD, 1.61, 0.13, 0.12]
			],
			0,
			0.875,
			0.17,
			0,
			g
		);
	}
	/* corridor side: two sliding doors, a board with the pictures of the class */
	for (const z of [F + 1.1, B - 1.1]) {
		const g = onWall(rightWall, 2, W, 0, z);
		box(1.02, 2.1, 0.07, M(K.sky), 0, 1.05, 0.05, g);
		frameAt(g, 1.02, 2.06, {c: wood, cols: 1, rows: 1, sill: 0, y: 1.04, t: 0.09});
		mesh(new THREE.PlaneGeometry(0.62, 0.7), M("#e2f5fd"), 0, 1.5, 0.092, g);
		frameAt(g, 0.62, 0.7, {cols: 1, rows: 1, sill: 0, y: 1.5, t: 0.05});
		mesh(ball(0.045, 10), M(K.gold), -0.38, 0.98, 0.1, g);
	}
	const pinned = (g, x, y, w, h) => {
		box(w, h, 0.05, M("#f2c78e"), x, y, 0.03, g);
		frameAt(g, w, h, {c: wood, cols: 1, rows: 1, sill: 0, x, y, t: 0.07});
		const P = [],
			n = Math.floor(w / 0.5);
		for (let k = 0; k < n * 2; k++) {
			const px = x - w / 2 + ((k % n) + 0.5) * (w / n) + ((k * 7) % 3) * 0.02,
				py = y + (k < n ? 0.23 : -0.24) + ((k * 5) % 3) * 0.02,
				c = [K.white, K.yellow, K.pink, K.sky, K.mintL, K.white, K.lilac][(k * 3) % 7];
			P.push([new THREE.BoxGeometry(0.36, 0.34 - (k % 3) * 0.04, 0.012), c, px, py, 0.066]);
			P.push([ball(0.02, 6), k % 2 ? K.red : K.blue, px, py + 0.14, 0.08]);
			P.push(
				...(k % 4 === 0
					? [[star5(0.08, 0.004), K.gold, px, py - 0.02, 0.077]]
					: k % 4 === 1
						? [0, 1, 2, 3, 4].map(q => [
								new THREE.CircleGeometry(0.03, 10),
								K.rose,
								px + Math.cos(q * 1.2566) * 0.04,
								py - 0.02 + Math.sin(q * 1.2566) * 0.04,
								0.074
							])
						: k % 4 === 2
							? [
									[new THREE.CircleGeometry(0.1, 16, 0, Math.PI), K.mint, px, py - 0.12, 0.075],
									[new THREE.CircleGeometry(0.035, 12), K.coral, px + 0.08, py + 0.04, 0.075]
								]
							: [0, 1, 2].map(q => [
									new THREE.PlaneGeometry(q === 2 ? 0.14 : 0.24, 0.018),
									K.stoneD,
									px - (q === 2 ? 0.05 : 0),
									py + 0.04 - q * 0.05,
									0.075
								]))
			);
		}
		thing(P, 0, 0, 0, 0, g).userData.noCast = 1;
	};
	pinned(onWall(rightWall, 2, W, 0, 0.4), 0, 1.85, 2.6, 1.05);
	pinned(onWall(seatSide, 3, 0, 0, B), -0.4, 1.95, 4.24, 1.05);
	/* the timetable beside the blackboard, a loudspeaker */
	{
		const tx = wordTex(512, 256, ["Voice", "note", t("timetable")], (g, w, h, f) => {
			g.fillStyle = "#fffdf4";
			g.fillRect(0, 0, w, h);
			g.strokeStyle = K.gold;
			g.lineWidth = 12;
			g.strokeRect(6, 6, w - 12, h - 12);
			g.fillStyle = K.navy;
			g.font = "800 40px " + f;
			g.textAlign = "center";
			g.fillText(t("timetable"), w / 2, 56);
			/* five days, four lessons: every subject has its colour */
			const cols = ["#ffb09a", "#ffe08a", "#a5e0c2", "#9fd6f7", "#d3c4f5", "#ffc0d0"];
			for (let x = 0; x < 5; x++)
				for (let y = 0; y < 4; y++) {
					g.fillStyle = cols[(x * 2 + y * 3 + ((x * y) % 2)) % 6];
					g.beginPath();
					g.roundRect(34 + x * 90, 76 + y * 40, 82, 32, 9);
					g.fill();
				}
		});
		mesh(new THREE.PlaneGeometry(1.5, 0.75), M("#ffffff", {map: tx}), 4.9, 2.62, F + 0.02, frontWall);
		framed(4.9, 1.72, F + 0.03, 0, 0.9, 0.66, 0, frontWall);
		framed(-4.9, 1.95, F + 0.03, 0, 0.62, 0.78, 1, frontWall);
		box(0.46, 0.3, 0.22, white, -W + 0.45, H - 0.75, F + 0.13, frontWall);
		mesh(new THREE.CircleGeometry(0.1, 18), M(K.stoneD), -W + 0.45, H - 0.75, F + 0.245, frontWall);
	}
	/* lockers at the back, with a way in between: small doors with name tags on both sides, so that they look like lockers from outside too; bags and flowers on them */
	{
		const P = [],
			tags = [],
			cols = ["#ffa48c", "#ffe08a", "#a5e0c2", "#9fd6f7", "#d3c4f5", "#ffc0d0"],
			dots = [K.coral, K.blue, K.gold, K.rose, K.teal];
		for (const s of [-1, 1]) {
			const x0 = s * 3.55;
			box(4.5, 0.98, 0.4, wood, x0, 0.49, B - 0.24);
			piece("top", 4.62, 0.08, 0.54, WM(K.woodP), x0, 1.015, B - 0.24);
			box(4.4, 0.08, 0.36, woodD, x0, 0.04, B - 0.24);
			for (const z of [-1, 1])
				for (let c = 0; c < 6; c++)
					for (let r = 0; r < 2; r++) {
						const x = x0 - 1.84 + c * 0.735,
							y = 0.31 + r * 0.43;
						P.push([
							rbox(0.66, 0.38, 0.05).clone(),
							cols[(c + r * 2 + (s > 0 ? 3 : 0)) % 6],
							x,
							y,
							z * 0.205
						]);
						P.push([ball(0.028, 7), K.white, x + z * 0.23, y - 0.02, z * 0.245]);
						tags.push([
							new THREE.BoxGeometry(0.24, 0.1, 0.012),
							"#fffdf4",
							x - z * 0.08,
							y + 0.08,
							z * 0.234
						]);
						tags.push([
							new THREE.CircleGeometry(0.026, 10).rotateY(z > 0 ? 0 : Math.PI),
							dots[(c * 2 + r) % 5],
							x - z * 0.155,
							y + 0.08,
							z * 0.2415
						]);
						tags.push([
							new THREE.PlaneGeometry(0.12, 0.02).rotateY(z > 0 ? 0 : Math.PI),
							K.stoneD,
							x - z * 0.055,
							y + 0.08,
							z * 0.2415
						]);
					}
		}
		thing(P, 0, 0, B - 0.24);
		thing(tags, 0, 0, B - 0.24).userData.noCast = 1;
		thing(
			[
				...bagP(-5.2, 0, 0, K.coral, 0.2),
				...bagP(-4.5, 0, 0.02, K.navy, -0.15),
				...vaseP(-3.6, 0, 0, K.white, [K.yellow, K.pink, K.white], 1.5),
				...bagP(-2.2, 0, 0, K.teal, 0.1),
				...bagP(2.1, 0, 0, "#ffd257", -0.1),
				...bagP(2.8, 0, 0.02, K.rose, 0.16),
				[ball(0.17, 16), "#ffffff", 3.6, 0.17, 0],
				[new THREE.TorusGeometry(0.168, 0.012, 6, 22), K.coral, 3.6, 0.17, 0],
				[new THREE.TorusGeometry(0.168, 0.012, 6, 22).rotateY(1.57), K.coral, 3.6, 0.17, 0],
				...bagP(4.5, 0, 0, K.peri, 0.05)
			],
			0,
			1.055,
			B - 0.24,
			0
		);
		/* the locker for broom and bucket, with its door, a handle and slits for the air */
		for (const z of [-1, 1]) {
			piece(
				"frame",
				0.52,
				1.5,
				0.05,
				M("#bfe3f7"),
				W - 0.36,
				0.86,
				B - 0.28 + z * 0.24,
				scene,
				z > 0 ? 0 : Math.PI
			);
			box(0.05, 0.2, 0.05, M(K.gold), W - 0.36 + z * 0.17, 0.86, B - 0.28 + z * 0.26);
			for (const y of [1.3, 1.37, 1.44])
				box(0.26, 0.025, 0.02, M("#6fb0d8"), W - 0.36, y, B - 0.28 + z * 0.245);
		}
		box(0.6, 1.66, 0.46, M("#9fd6f7", {card: 1}), W - 0.36, 0.83, B - 0.28);
		box(0.66, 0.06, 0.52, white, W - 0.36, 1.68, B - 0.28);
		/* the mat at the way in */
		box(1.9, 0.03, 0.66, M(K.coral), 0, 0.017, B - 0.36).userData.noCast = 1;
		box(1.7, 0.034, 0.48, M("#ffd9b8", {card: 1}), 0, 0.018, B - 0.36).userData.noCast = 1;
	}
	plant(-W + 0.55, B - 0.95, 1.1, {kind: "tall", pot: K.yellow});
	/* school desks, one for every seat, and bags at their side */
	{
		const N = SEATS.length,
			o = new THREE.Object3D(),
			mk = (geo, mat) => {
				const m = new THREE.InstancedMesh(geo, mat, N);
				scene.add(m);
				return m;
			},
			kit = (name, w, h, d, mat) => mk(kitGeo(name, w, h, d), soft(mat, kitGeo(name, w, h, d))),
			top = kit("top", 0.65, 0.065, 0.46, WM(K.woodP)),
			shelf = mk(rbox(0.5, 0.11, 0.36), M("#a9c1dd")),
			legs = kit("legs", 0.62, 0.716, 0.44, metal),
			bag = mk(rbox(0.1, 0.3, 0.34), M("#ffffff")),
			put = (m, i, s, lx, ly, lz) => {
				const c = Math.cos(s.ry),
					sn = Math.sin(s.ry);
				o.position.set(s.x + lx * c + lz * sn, ly, s.z - lx * sn + lz * c);
				o.rotation.set(0, s.ry, 0);
				o.updateMatrix();
				m.setMatrixAt(i, o.matrix);
			},
			bc = new THREE.Color(),
			bags = [K.navy, K.coral, K.teal, K.yellow, K.peri];
		SEATS.forEach((s, i) => {
			put(top, i, s, 0, 0.7475, s.bz);
			put(shelf, i, s, 0, 0.62, s.bz);
			put(legs, i, s, 0, 0.358, s.bz);
			put(bag, i, s, 0.35, i % 3 !== 1 ? 0.48 : -9, s.bz);
			bag.setColorAt(i, bc.set(bags[i % 5]));
		});
	}
	const lt = [ptl("#ffd2a0", 3.5, 0.35, 16, 0, 3.3, 0.5)];
	return {
		home: () => {
			camera.position.set(5.2, 10.2, 12.6);
			controls.target.set(-0.2, 0, 0.6);
			controls.update();
		},
		lim: [5, 4.6],
		eyeOnly: [seatSide],
		pts: lt,
		walls: () => {
			rightWall.visible = camera.position.x < W - 0.3;
			leftWall.visible = camera.position.x > -W + 0.3;
		}
	};
}
