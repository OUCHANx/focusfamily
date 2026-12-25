/* 和の自習室 */
/* ---- links: written by tools/fmt.mjs ---- */
export {waRoom};
/* ---- end of links ---- */
function waRoom(site) {
	const {
		THREE,
		PNT,
		HQ,
		scene,
		camera,
		controls,
		K,
		M,
		WM,
		rbox,
		box,
		roomAir,
		wash,
		ptl,
		ctex,
		wordTex,
		mesh,
		floorP,
		shell,
		byHour,
		row,
		skyTex,
		hourTex,
		skyPane,
		thing,
		cyl,
		ball,
		star5,
		plant,
		CALICO,
		cat,
		bookPile,
		onWall,
		jarP,
		vaseP,
		deskEach
	} = site;
	/* 和の自習室: fresh straw mats with low tables and flat cushions, light wood, white paper windows with the shade of the bamboo, and in front the open doors to the garden; a little indigo and red */
	scene.background = new THREE.Color("#e9f0d0");
	controls.minDistance = 5;
	controls.maxDistance = 28;
	roomAir({sun: [-7, 9, 4], r: 8.5});
	const W = 13,
		D = 10,
		H = 3,
		wood = WM("#cf9763"),
		top = WM(K.woodP),
		clay = M("#f8ecc6", {card: 1});
	/* outside the paper it is day; at night the light of the wooden walkway around the room shines in */
	const inside = (q, col) => (site.part === "night" ? "#ffcf94" : col(q)),
		pts2 = [-1, 1].map(x => ptl("#ffd8a0", 5, 0.15, 11, x * 4.6, 1.7, 0));
	byHour(q => {
		for (const l of pts2) l.color.set(inside(q, q => q.paper[0]));
	});
	/* rush mats with their cloth edge */
	const tat = ctex(
		512,
		512,
		g => {
			g.scale(2, 2);
			const mat = (x, y, w, h, c) => {
				g.fillStyle = c;
				g.fillRect(x, y, w, h);
				g.strokeStyle = "rgba(140,155,80,.20)";
				g.lineWidth = 0.8;
				for (let k = 3; k < (w > h ? h : w); k += 4) {
					g.beginPath();
					if (w > h) {
						g.moveTo(x, y + k);
						g.lineTo(x + w, y + k);
					} else {
						g.moveTo(x + k, y);
						g.lineTo(x + k, y + h);
					}
					g.stroke();
				}
				g.fillStyle = "#b3b283";
				if (w > h) {
					g.fillRect(x, y, w, 1.5);
					g.fillRect(x, y + h - 1.5, w, 1.5);
				} else {
					g.fillRect(x, y, 1.5, h);
					g.fillRect(x + w - 1.5, y, 1.5, h);
				}
			};
			const A = "#e9e8b0",
				B = "#dfe2a6";
			mat(0, 0, 128, 64, A);
			mat(128, 0, 64, 128, B);
			mat(192, 0, 64, 128, A);
			mat(0, 64, 64, 128, B);
			mat(64, 64, 64, 128, A);
			mat(128, 128, 128, 64, A);
			mat(0, 192, 128, 64, B);
			mat(128, 192, 128, 64, B);
		},
		3,
		2.5
	);
	floorP(W, D, M("#ffffff", {map: tat}));
	const sh = shell(W, D, H, clay, WM("#e6bd8a"));
	/* shoji along both sides: paper in a fine lattice, a board at the foot, and on the paper the soft shade of the bamboo in the garden */
	const paperTex = ctex(1024, 220, (g, w, h) => {
			g.fillStyle = "#fffaec";
			g.fillRect(0, 0, w, h);
			const rr = row(13),
				leaf = (x, y, a, l) => {
					g.save();
					g.translate(x, y);
					g.rotate(a);
					g.beginPath();
					g.moveTo(0, 0);
					g.quadraticCurveTo(l * 0.45, -l * 0.15, l, 0);
					g.quadraticCurveTo(l * 0.45, l * 0.15, 0, 0);
					g.fill();
					g.restore();
				};
			for (const [x0, lean, c] of [
				[90, 0.12, "#d3e8b8"],
				[150, 0.2, "#e2efcb"],
				[420, -0.1, "#dcecc4"],
				[700, 0.14, "#d3e8b8"],
				[745, 0.05, "#e4f0cf"],
				[950, -0.16, "#d8eabf"]
			]) {
				g.fillStyle = g.strokeStyle = c;
				g.lineWidth = 7;
				for (let k = 0; k < 6; k++) {
					/* the stem in joints */
					g.beginPath();
					g.moveTo(x0 + lean * ((k * h) / 6 + 2), h - (k * h) / 6 - 2);
					g.lineTo(x0 + lean * (((k + 1) * h) / 6 - 2), h - ((k + 1) * h) / 6 + 2);
					g.stroke();
				}
				for (let k = 0; k < 9; k++) {
					const y = 8 + rr() * h * 0.62,
						x = x0 + lean * (h - y),
						s = rr() < 0.5 ? -1 : 1;
					for (let n = 0; n < 4; n++)
						leaf(
							x + s * (12 + n * 9),
							y + n * 6,
							(s > 0 ? 0 : Math.PI) + s * (0.35 + n * 0.22),
							30 + rr() * 22
						);
				}
			}
			/* five panels of two metres */
			const pw = w / 5;
			g.fillStyle = "#cf9763";
			for (let p = 0; p < 5; p++) {
				for (let k = 1; k < 4; k++) g.fillRect(p * pw + (k * pw) / 4 - 1.5, 0, 3, h * 0.84);
				for (let k = 1; k < 6; k++) g.fillRect(p * pw, (k * h * 0.84) / 6 - 1.5, pw, 3);
			}
			g.fillStyle = "#dca873";
			g.fillRect(0, h * 0.84, w, h * 0.16);
			g.fillStyle = "#c48a58";
			g.fillRect(0, h * 0.84, w, 3);
		}),
		paper = new THREE.MeshBasicMaterial({map: paperTex});
	byHour(q => paper.color.set(inside(q, q => q.paper[0])));
	const looks = [];
	for (const [s, g] of [
		[-1, sh.left],
		[1, sh.right]
	]) {
		const X = (s * W) / 2;
		mesh(new THREE.PlaneGeometry(D - 0.14, 2.14), paper, X - s * 0.02, 1.13, 0, g).rotation.y =
			(-s * Math.PI) / 2;
		looks.push([s, X, g]);
		for (let k = 0; k <= 5; k++)
			box(
				k % 5 ? 0.07 : 0.16,
				k % 5 ? 2.14 : H,
				k % 5 ? 0.09 : 0.16,
				wood,
				X - s * 0.03,
				k % 5 ? 1.13 : H / 2,
				-D / 2 + k * 2,
				g
			);
		box(0.12, 0.06, D, wood, X - s * 0.04, 0.03, 0, g);
		box(0.14, 0.1, D, wood, X - s * 0.04, 2.24, 0, g);
		box(0.05, 0.05, D, wood, X - s * 0.02, 2.62, 0, g);
	}
	/* the light that falls through the paper onto the mats */
	const falls = wash(
		[-1, 1].map(s => {
			const x = (s * W) / 2 - s * 0.06;
			return [
				[x, 0.013, -D / 2 + 0.1],
				[x, 0.013, D / 2 - 0.1],
				[x - s * 3.4, 0.013, D / 2 - 0.9],
				[x - s * 3.4, 0.013, -D / 2 + 0.9]
			];
		}),
		"#ffffff",
		0.3
	);
	byHour(q => {
		falls.material.color.set(inside(q, q => q.beam[0]));
		falls.material.opacity = (site.part === "night" ? 0.22 : 0.06 + q.beam[2] * 0.6) * (HQ ? 1 : 0.6);
	});
	/* back wall: a round window, the alcove with scroll and flowers, a staggered shelf */
	const B = -D / 2;
	for (const x of [-1.6, 1.6]) box(0.16, H, 0.16, wood, x, H / 2, B + 0.06, sh.back);
	for (const x of [-4.05, 4.05]) box(4.75, 0.1, 0.12, wood, x, 2.4, B + 0.04, sh.back);
	box(W, 0.06, 0.1, wood, 0, 0.03, B + 0.05, sh.back);
	{
		/* the round window looks into the garden: by night the moon, by day the sky */
		const g = onWall(sh.back, 0, -4.05, 1.36, B),
			disc = new THREE.CircleGeometry(0.82, 40),
			uv = disc.attributes.uv;
		for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.47 + uv.getX(i) * 0.46, 0.06 + uv.getY(i) * 0.9);
		mesh(disc, skyPane(skyTex("hills", 256, 128)), 0, 0, 0.02, g);
		mesh(new THREE.TorusGeometry(0.85, 0.075, 8, 44), wood, 0, 0, 0.04, g);
		for (const d of [-0.28, 0.28]) {
			box(0.035, 1.56, 0.035, wood, d, 0, 0.04, g);
			box(1.56, 0.035, 0.035, wood, 0, d, 0.04, g);
		}
		/* a branch of blossoms in front of it */
		thing(
			[
				[cyl(0.018, 0.03, 0.9, 6).rotateZ(-1.0), K.woodD, -0.5, 0.42, 0.07],
				[cyl(0.012, 0.018, 0.5, 6).rotateZ(-0.35), K.woodD, -0.28, 0.68, 0.07],
				...[
					[-0.78, 0.3],
					[-0.55, 0.52],
					[-0.3, 0.52],
					[-0.12, 0.72],
					[-0.34, 0.86],
					[-0.62, 0.2],
					[-0.2, 0.44],
					[-0.45, 0.72]
				].flatMap(([x, y], k) => [
					...[0, 1, 2, 3, 4].map(p => [
						ball(0.045, 7).scale(1, 1, 0.45),
						k % 3 ? "#ffb3c8" : "#fff0f4",
						x + Math.cos(p * 1.2566 + k) * 0.05,
						y + Math.sin(p * 1.2566 + k) * 0.05,
						0.1
					]),
					[ball(0.022, 6), K.gold, x, y, 0.125]
				])
			],
			0,
			0,
			0,
			0,
			g
		).userData.noCast = 1;
	}
	{
		const g = onWall(sh.back, 0, 4.05, 0, B);
		box(3.2, 0.36, 0.42, wood, 0, 0.18, 0.24, g);
		for (let k = 0; k < 2; k++) box(1.5, 0.26, 0.02, M("#fff3d8"), -0.78 + k * 1.56, 0.18, 0.455, g);
		box(1.75, 0.05, 0.36, top, -0.72, 1.12, 0.2, g);
		box(1.75, 0.05, 0.36, top, 0.72, 1.46, 0.2, g);
		box(0.05, 0.36, 0.3, top, 0, 1.29, 0.18, g);
		bookPile(-1.05, 1.145, 0.2, ["#5a76c8", K.red, K.yellow], 0.1, 0.95, g);
		thing(
			[
				/* a round red doll that always stands up again */
				[ball(0.17, 18).scale(1, 0.98, 0.95), K.red, -0.35, 1.31, 0.2],
				[ball(0.11, 14).scale(1.05, 0.85, 0.5), "#ffe9d6", -0.35, 1.345, 0.305],
				...[-1, 1].flatMap(s => [
					[ball(0.03, 8).scale(1, 1, 0.4), K.white, -0.35 + s * 0.042, 1.355, 0.357],
					[ball(0.013, 6).scale(1, 1, 0.4), K.ink, -0.35 + s * 0.042, 1.355, 0.37],
					[new THREE.BoxGeometry(0.05, 0.014, 0.01).rotateZ(s * -0.3), K.ink, -0.35 + s * 0.045, 1.4, 0.352]
				]),
				[star5(0.045, 0.01), K.gold, -0.35, 1.225, 0.352],
				/* tea things */
				[
					new THREE.LatheGeometry(
						[
							[0.001, 0],
							[0.1, 0],
							[0.13, 0.07],
							[0.1, 0.16],
							[0.04, 0.19],
							[0.001, 0.19]
						].map(q => new THREE.Vector2(...q)),
						18
					),
					"#5a76c8",
					1.0,
					1.485,
					0.2
				],
				[ball(0.02, 6), K.gold, 1.0, 1.69, 0.2],
				[cyl(0.012, 0.026, 0.13, 8).rotateZ(0.9), "#5a76c8", 0.86, 1.6, 0.2],
				...[0.3, 0.52].map((x, k) => [cyl(0.06, 0.045, 0.1, 14), k ? "#8fdcb0" : K.white, x, 1.535, 0.2]),
				...vaseP(-1.1, 0.36, 0.24, "#5a76c8", [K.white, K.yellow], 1.3),
				...jarP(1.0, 0.36, 0.24, "#ffd873", K.red, 1.2),
				...jarP(0.72, 0.36, 0.24, "#8fdcb0", K.white, 1.05)
			],
			0,
			0,
			0,
			0,
			g
		);
	}
	box(3.04, 0.22, 0.95, top, 0, 0.11, B + 0.5, sh.back);
	box(3.04, 2.75, 0.06, M("#bfe0c0", {card: 1}), 0, 1.6, B + 0.03, sh.back);
	box(3.04, 0.14, 0.14, wood, 0, 2.5, B + 0.4, sh.back);
	{
		const sc = wordTex(256, 768, ["Place", "wa", "一歩"], (g, w, h, f) => {
			g.fillStyle = "#fffdf4";
			g.fillRect(0, 0, w, h);
			g.fillStyle = "#5a76c8";
			g.fillRect(0, 0, w, 60);
			g.fillRect(0, h - 60, w, 60);
			g.fillStyle = K.gold;
			g.fillRect(0, 60, w, 8);
			g.fillRect(0, h - 68, w, 8);
			g.fillStyle = K.navy;
			g.font = "800 150px " + f;
			g.textAlign = "center";
			g.fillText("一", 128, 270);
			g.fillText("歩", 128, 450);
			g.fillStyle = K.red;
			g.beginPath();
			g.arc(178, 600, 24, 0, 7);
			g.fill();
			g.fillStyle = "#ffffff";
			g.beginPath();
			for (let k = 0; k < 10; k++) {
				const a = (k / 10) * Math.PI * 2 - Math.PI / 2,
					r = k % 2 ? 7 : 15;
				g.lineTo(178 + Math.cos(a) * r, 600 + Math.sin(a) * r);
			}
			g.fill();
		});
		mesh(new THREE.PlaneGeometry(0.62, 1.86), M("#ffffff", {map: sc}), -0.55, 1.5, B + 0.075, sh.back);
		mesh(cyl(0.03, 0.03, 0.74, 10).rotateZ(Math.PI / 2), wood, -0.55, 0.56, B + 0.09, sh.back);
		mesh(cyl(0.024, 0.024, 0.7, 10).rotateZ(Math.PI / 2), wood, -0.55, 2.44, B + 0.09, sh.back);
	}
	thing(
		[
			[
				new THREE.LatheGeometry(
					[
						[0.001, 0],
						[0.1, 0],
						[0.19, 0.12],
						[0.17, 0.26],
						[0.09, 0.33],
						[0.11, 0.38]
					].map(q => new THREE.Vector2(...q)),
					20
				),
				"#5a76c8",
				0,
				0,
				0
			],
			...[-2, -1, 0, 1, 2].flatMap(k => [
				[
					cyl(0.012, 0.014, 0.8, 5)
						.translate(0, 0.4, 0)
						.rotateZ(-k * 0.23),
					K.leafD,
					0,
					0.32,
					0
				],
				...[0.55, 0.78].flatMap((l, j) => {
					const x = Math.sin(k * 0.23) * l,
						y = 0.32 + Math.cos(k * 0.23) * l,
						c = (k + j) % 2 ? "#ff8fae" : "#fff2f5";
					return [
						...[0, 1, 2, 3, 4].map(p => [
							ball(0.045, 7).scale(1, 1, 0.55),
							c,
							x + Math.cos(p * 1.2566 + k) * 0.052,
							y + Math.sin(p * 1.2566 + k) * 0.052,
							0.02
						]),
						[ball(0.024, 6), K.gold, x, y, 0.05]
					];
				})
			])
		],
		0.72,
		0.22,
		B + 0.5
	);
	/* the garden behind the open doors: bamboo, a round pond with two carps, clipped bushes, a red maple, stones to walk on. Drawn anew when the light changes */
	const gardenTx = hourTex(1024, 360, g => {
			const V = site.G4.view,
				rr = row(29),
				w = 1024,
				h = 360,
				light = new THREE.Color(
					{morning: "#fff4e4", day: "#ffffff", evening: "#ffdcc4", night: "#6d7fc8"}[site.part]
				),
				T = c => "#" + new THREE.Color(c).multiply(light).getHexString(),
				oval = (c, x, y, a, b, r = 0) => {
					g.fillStyle = T(c);
					g.beginPath();
					g.ellipse(x, y, a, b, r, 0, 7);
					g.fill();
				},
				/* leaves like a cloud: every ball with its light side, the front ones last */
				bush = (balls, [dark, mid, lit], tips) => {
					for (const [x, y, r] of balls) oval(dark, x, y, r, r * 0.94);
					for (const [x, y, r] of balls) {
						oval(mid, x - r * 0.08, y - r * 0.1, r * 0.88, r * 0.8);
						oval(lit, x - r * 0.2, y - r * 0.3, r * 0.56, r * 0.42);
					}
					if (tips)
						for (const [x, y, r] of balls)
							for (let k = 0; k < 7; k++)
								oval(tips, x + (rr() - 0.5) * r * 1.5, y + (rr() - 0.6) * r * 1.2, r * 0.09, r * 0.09);
				},
				G1 = ["#4fa964", "#74c76a", "#a9e07c"],
				G2 = ["#3b9470", "#5bb787", "#8fdba0"],
				sky = g.createLinearGradient(0, 0, 0, h * 0.62);
			[0, 0.4, 0.75, 1].forEach((y, k) => sky.addColorStop(y, V[k]));
			g.fillStyle = sky;
			g.fillRect(0, 0, w, h);
			const tones = [V[6], V[5], V[4]];
			for (const [x, y, cw, ch] of [
				[250, 78, 190, 46],
				[620, 58, 150, 34],
				[880, 104, 200, 50]
			])
				PNT.cloud(g, x, y, cw, ch, tones, row(x), 1);
			/* trees far behind, then a fence of bamboo */
			for (let k = 0; k < 24; k++) oval("#8fcfa6", k * 46 + rr() * 20, 176 + rr() * 14, 34, 36 + rr() * 16);
			g.fillStyle = T("#8fcfa6");
			g.fillRect(0, 178, w, 60);
			for (let k = 0; k < 86; k++) {
				g.fillStyle = T(k % 2 ? "#ecd08c" : "#dfbd74");
				g.beginPath();
				g.roundRect(k * 12, 158 + (k % 3), 11, 80, 5);
				g.fill();
			}
			for (const y of [174, 212]) {
				g.fillStyle = T("#a9794f");
				g.fillRect(0, y, w, 6);
			}
			/* lawn in two shades, raked sand with its rings */
			g.fillStyle = T("#9fdb74");
			g.fillRect(0, 232, w, h);
			oval("#b9e985", 220, 268, 300, 26);
			oval("#b9e985", 830, 300, 260, 24);
			oval("#fbf1da", 700, 306, 250, 46);
			g.strokeStyle = T("#e6d6b6");
			g.lineWidth = 3;
			for (let k = 1; k < 5; k++) {
				g.beginPath();
				g.ellipse(790, 300, 34 + k * 36, 8 + k * 8, 0, 0, 7);
				g.stroke();
			}
			for (const [x, y, a, b] of [
				[790, 290, 34, 24],
				[826, 300, 20, 13]
			]) {
				oval("#8f93b4", x, y, a, b);
				oval("#b9bdd8", x - a * 0.15, y - b * 0.25, a * 0.7, b * 0.55);
			}
			/* the pond with its stones and two carps */
			oval("#6f9fd0", 330, 304, 172, 42);
			oval("#86d2f0", 330, 300, 164, 36);
			oval("#b9ebfa", 296, 291, 104, 15);
			for (let k = 0; k < 17; k++) {
				const a = (k / 17) * Math.PI * 2;
				oval(
					k % 3 ? "#b4b8d2" : "#d6d8ea",
					330 + Math.cos(a) * 168,
					304 + Math.sin(a) * 40,
					15 + (k % 3) * 3,
					10
				);
			}
			for (const [x, y, a, c] of [
				[300, 304, 0.25, "#ff8a62"],
				[384, 298, -0.5, "#ffffff"]
			]) {
				oval(c, x, y, 19, 6.5, a);
				oval(c === "#ffffff" ? "#ff8a62" : "#ffffff", x + 3, y - 1, 7, 4, a);
				oval(c, x - Math.cos(a) * 21, y - Math.sin(a) * 21, 8, 4, a + 0.9);
			}
			for (const [x, y] of [
				[226, 300],
				[424, 312]
			]) {
				oval("#5bb787", x, y, 20, 8);
				oval("#ffb3cb", x + 4, y - 5, 7, 6);
			}
			/* bamboo at the left */
			for (const [x, lean] of [
				[34, 0.06],
				[74, -0.03],
				[116, 0.09],
				[158, 0.02]
			]) {
				for (let k = 0; k < 7; k++) {
					g.strokeStyle = T(k % 2 ? "#86cf6c" : "#78c463");
					g.lineWidth = 13;
					g.lineCap = "round";
					g.beginPath();
					g.moveTo(x + lean * k * 42, 262 - k * 42);
					g.lineTo(x + lean * (k + 1) * 42, 262 - (k + 1) * 42 + 13);
					g.stroke();
				}
				for (let k = 0; k < 13; k++) {
					const d = rr() < 0.5 ? -1 : 1;
					oval(
						k % 3 ? "#5cb765" : "#a5e07a",
						x + d * (16 + rr() * 26),
						16 + rr() * 150,
						24,
						5.5,
						d * (0.35 + rr() * 0.5)
					);
				}
			}
			/* a pine in soft storeys, a maple in red, clipped bushes with flowers */
			g.strokeStyle = T("#a1694b");
			g.lineCap = "round";
			g.lineWidth = 17;
			for (const q of [
				[548, 250, 566, 190, 532, 140],
				[938, 262, 924, 200, 944, 150]
			]) {
				g.beginPath();
				g.moveTo(q[0], q[1]);
				g.quadraticCurveTo(q[2], q[3], q[4], q[5]);
				g.stroke();
			}
			for (const [x, y, r] of [
				[600, 196, 30],
				[492, 164, 30],
				[548, 118, 34]
			])
				bush(
					[
						[x - r, y + 4, r * 0.62],
						[x + r, y + 4, r * 0.62],
						[x, y - 4, r * 0.82]
					],
					G2
				);
			bush(
				[
					[880, 156, 40],
					[1000, 150, 44],
					[910, 104, 44],
					[972, 96, 42],
					[942, 142, 50]
				],
				["#e8674f", "#ff8d6e", "#ffc08a"]
			);
			bush(
				[
					[470, 262, 24],
					[512, 256, 30],
					[556, 264, 24]
				],
				G1,
				"#ff9fc0"
			);
			bush(
				[
					[1006, 288, 34],
					[958, 298, 26]
				],
				G1,
				"#ffffff"
			);
			bush(
				[
					[20, 296, 34],
					[72, 306, 27],
					[118, 300, 20]
				],
				G2,
				"#ffd76a"
			);
			/* the wooden walk around the house */
			g.fillStyle = T("#e9b680");
			g.fillRect(0, 332, w, 28);
			g.fillStyle = T("#c48a58");
			g.fillRect(0, 332, w, 3);
			g.fillRect(0, 346, w, 2);
			if (site.part === "night")
				for (let k = 0; k < 26; k++) {
					g.fillStyle = "rgba(255,240,150,.85)";
					g.beginPath();
					g.arc(rr() * w, 190 + rr() * 130, 2.4, 0, 7);
					g.fill();
				}
		}),
		gardenM = skyPane(gardenTx);
	/* on both sides the third and the fourth door stand open as well */
	for (const [s, X, g] of looks) {
		const q = mesh(new THREE.PlaneGeometry(3.9, 2.12), gardenM, X - s * 0.035, 1.13, -1, g),
			uv = q.geometry.attributes.uv;
		q.rotation.y = (-s * Math.PI) / 2;
		for (let i = 0; i < uv.count; i++) uv.setX(i, (s < 0 ? 0.38 : 0) + uv.getX(i) * 0.62);
	}
	/* front wall, only seen from a seat: two doors stand open to the garden, on the two others waves of gold and a sun */
	{
		/* painted doors in the light of the garden */
		const door = ctex(1024, 220, (g, w, h) => {
			g.fillStyle = "#fff6de";
			g.fillRect(0, 0, w, h);
			g.fillStyle = "#ffb09a";
			g.beginPath();
			g.arc(w * 0.86, h * 0.36, 40, 0, 7);
			g.fill();
			for (const [y, a, c, q] of [
				[0.6, 0.1, "#bfe0c0", 9],
				[0.74, 0.07, "#ffd873", 12],
				[0.86, 0.05, "#8fc3e0", 16]
			]) {
				g.fillStyle = c;
				g.beginPath();
				g.moveTo(0, h);
				for (let x = 0; x <= w; x += 8)
					g.lineTo(x, h * (y - a * Math.sin((x / w) * q + y * 20) - a * 0.4 * Math.sin((x / w) * 23)));
				g.lineTo(w, h);
				g.fill();
			}
		});
		const doorM = new THREE.MeshBasicMaterial({map: door});
		byHour(q => doorM.color.set(inside(q, q => q.paper[0])).multiplyScalar(0.96));
		mesh(new THREE.PlaneGeometry(W - 0.1, 2.14), doorM, 0, 1.13, D / 2 - 0.02, sh.front).rotation.y = Math.PI;
		mesh(new THREE.PlaneGeometry(W * 0.62, 2.14), gardenM, 0, 1.13, D / 2 - 0.03, sh.front).rotation.y =
			Math.PI;
		for (const x of [-1, -0.62, 0.62, 1])
			box(
				Math.abs(x) === 1 ? 0.16 : 0.09,
				Math.abs(x) === 1 ? H : 2.14,
				0.1,
				wood,
				(x * W) / 2,
				Math.abs(x) === 1 ? H / 2 : 1.13,
				D / 2 - 0.05,
				sh.front
			);
		/* the paper doors that were pushed aside */
		for (const s of [-1, 1]) {
			const q = mesh(
					new THREE.PlaneGeometry(0.95, 2.1),
					new THREE.MeshBasicMaterial({map: paperTex.clone(), color: "#ffffff"}),
					s * (W * 0.31 - 0.5),
					1.13,
					D / 2 - 0.07,
					sh.front
				),
				uv = q.geometry.attributes.uv;
			q.rotation.y = Math.PI;
			for (let i = 0; i < uv.count; i++) uv.setX(i, 0.5 + s * 0.2 + uv.getX(i) * 0.1);
			byHour(k => q.material.color.set(inside(k, k => k.paper[0])));
			box(0.06, 2.1, 0.06, wood, s * (W * 0.31 - 0.99), 1.13, D / 2 - 0.08, sh.front);
		}
		box(W, 0.1, 0.14, wood, 0, 2.24, D / 2 - 0.05, sh.front);
		box(W, 0.06, 0.12, wood, 0, 0.03, D / 2 - 0.05, sh.front);
		for (const x of [-4.4, 4.4])
			mesh(cyl(0.07, 0.07, 0.02, 18).rotateX(Math.PI / 2), M(K.gold), x, 1.05, D / 2 - 0.04, sh.front);
		/* over the doors a row of slats, as in old houses */
		thing(
			Array.from({length: 46}, (_, k) => [
				new THREE.BoxGeometry(0.045, 0.42, 0.04),
				"#cf9763",
				(k - 22.5) * 0.28,
				2.56,
				D / 2 - 0.04
			]),
			0,
			0,
			0,
			0,
			sh.front
		);
		box(W, 0.06, 0.08, wood, 0, 2.8, D / 2 - 0.04, sh.front);
	}
	deskEach(top, wood, 0.95, 0.55);
	plant(5.85, -4.1, 1.1, {kind: "heap", leaf: "fresh", pot: "#5a76c8", flower: K.pink});
	/* flat cushions, and the cat that owns one of them */
	thing(
		[
			[rbox(0.62, 0.13, 0.62).clone(), "#5a76c8", 0, 0.065, 0, 0.1],
			[ball(0.03, 6), K.white, 0, 0.13, 0],
			[rbox(0.62, 0.13, 0.62).clone(), "#ff8d7a", 0, 0.065, 0.95, -0.15]
		],
		5.8,
		0,
		1.3
	);
	cat(5.8, 0.13, 2.25, -1.3, 1.1, CALICO);
	return {
		home: () => {
			camera.position.set(4.5, 11, 12);
			controls.target.set(0, 0, 0.2);
			controls.update();
		},
		lim: [5, 4],
		walls: sh.walls,
		pts: pts2,
		eyeOnly: sh.eyeOnly
	};
}
