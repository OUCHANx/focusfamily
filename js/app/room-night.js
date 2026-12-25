/* 深夜の自習室 */
/* ---- links: written by tools/fmt.mjs ---- */
import {t} from "./prefs.js";
import {SEATS} from "./seats.js";
export {nightRoom};
/* ---- end of links ---- */
function nightRoom(site) {
	const {
		THREE,
		mergeGeometries,
		scene,
		camera,
		controls,
		K,
		cloud,
		paint,
		M,
		WM,
		rbox,
		box,
		counterAt,
		roomAir,
		wash,
		ptl,
		ctex,
		wordTex,
		GM,
		shadeM,
		mesh,
		floorP,
		shell,
		row,
		skyPane,
		thing,
		cyl,
		ball,
		star5,
		plant,
		cat,
		bookPile,
		dado,
		onWall,
		frameAt,
		curtain,
		cupP,
		jarP,
		bookcase,
		deskEach
	} = site;
	/* 深夜の自習室: lilac and night blue, gold stars on the walls, light wood; the town at night in the windows */
	scene.background = new THREE.Color("#2a2a66");
	controls.minDistance = 5;
	controls.maxDistance = 34;
	roomAir({r: 10.5, tint: ["#8f8af0", 0.3]});
	const pts2 = [-4.2, 4.2].map(x => ptl("#ffcf98", 6, 0.15, 13, x, 2.6, 0.2));
	const W = 17,
		D = 12,
		H = 3,
		white = M(K.white),
		wood = WM(K.woodL),
		top = WM(K.woodP),
		gold = M(K.gold);
	floorP(W, D, paint("carpet", {a: "#6a64b8", b: "#ffe08a", s: 0.9}));
	const sh = shell(W, D, H, paint("stars", {a: "#c3b6f0", b: "#fff0b8", s: 1.15, k: 0.4}), M("#e6defc"));
	dado(sh, W, D, 0.9, paint("panels", {a: "#7d74d2", b: "#5f58b2"}), wood);
	/* the window wall: the town at night, one wide picture behind four windows. Many of its windows are still lit */
	const town = ctex(1536, 160, (g, w, h) => {
		const rr = row(21),
			gr = g.createLinearGradient(0, 0, 0, h);
		[0, 0.35, 0.65, 0.9].forEach((y, k) => gr.addColorStop(y, site.G4.view[k]));
		g.fillStyle = gr;
		g.fillRect(0, 0, w, h);
		const star = (x, y, r, c) => {
			g.fillStyle = c;
			g.beginPath();
			for (let j = 0; j < 8; j++) {
				const a = (j / 8) * Math.PI * 2,
					e = j % 2 ? r * 0.26 : r;
				g.lineTo(x + Math.cos(a) * e, y + Math.sin(a) * e);
			}
			g.fill();
		};
		for (let k = 0; k < 120; k++) {
			const x = rr() * w,
				y = rr() * h * 0.6;
			if (k % 9) {
				g.globalAlpha = 0.5 + rr() * 0.5;
				g.fillStyle = k % 4 ? "#ffffff" : "#ffeccc";
				g.beginPath();
				g.arc(x, y, 0.6 + rr() * 0.7, 0, 7);
				g.fill();
			} else star(x, y, 3 + rr() * 2.5, k % 2 ? "#fff3c8" : "#ffffff");
			g.globalAlpha = 1;
		}
		const tones = [site.G4.view[6], site.G4.view[5], site.G4.view[4]];
		for (const [x, y, cw, ch] of [
			[70, 92, 190, 40],
			[420, 78, 220, 46],
			[760, 96, 200, 34],
			[1010, 70, 240, 44],
			[1440, 90, 230, 42]
		])
			cloud(g, x, y, cw, ch, tones, row(x), 1);
		/* the moon: a crescent */
		const mx = w * 0.82,
			my = h * 0.27;
		for (const [r, a] of [
			[46, 0.1],
			[32, 0.14],
			[22, 0.18]
		]) {
			g.globalAlpha = a;
			g.fillStyle = "#fff0c4";
			g.beginPath();
			g.arc(mx, my, r, 0, 7);
			g.fill();
		}
		g.globalAlpha = 1;
		g.save();
		g.translate(mx, my);
		g.rotate(-0.5);
		g.fillStyle = "#fff4d2";
		g.beginPath();
		g.arc(0, 0, 14, 0.5 * Math.PI, 1.5 * Math.PI);
		g.quadraticCurveTo(-8.7, 0, 0, 14);
		g.fill();
		g.restore();
		/* round hills, then three rows of little houses with coloured roofs, nearer and nearer */
		g.fillStyle = "#3f5cae";
		g.beginPath();
		g.moveTo(0, h);
		for (let x = 0; x <= w; x += 6)
			g.lineTo(x, h * (0.62 + 0.07 * Math.sin(x / 90) + 0.035 * Math.sin(x / 37 + 1)));
		g.lineTo(w, h);
		g.fill();
		for (const [c, roofs, y0, big, lit] of [
			["#5a6cc0", ["#7a62b6", "#5b53a6"], 0.78, 0.72, 0.5],
			["#6f7bd0", ["#a5629f", "#4b5cb0", "#7c5cb4"], 0.93, 1, 0.6],
			["#8a90e0", ["#c8648e", "#4a6cc4", "#8d62c4"], 1.1, 1.35, 0.68]
		])
			for (let x = -10; x < w;) {
				const bw = (22 + rr() * 22) * big,
					bh = (15 + rr() * 22) * big,
					y = h * y0 - bh,
					r = (9 + rr() * 6) * big;
				g.fillStyle = c;
				g.fillRect(x, y, bw, h - y);
				g.fillStyle = roofs[Math.floor(rr() * roofs.length)];
				g.beginPath();
				g.moveTo(x - 4, y + 1);
				g.quadraticCurveTo(x + bw * 0.35, y - r * 0.5, x + bw / 2, y - r);
				g.quadraticCurveTo(x + bw * 0.65, y - r * 0.5, x + bw + 4, y + 1);
				g.fill();
				for (let a = x + 5 * big; a < x + bw - 7 * big; a += 10 * big)
					for (let b = y + 5 * big; b < h * y0 - 4; b += 11 * big)
						if (rr() < lit) {
							g.fillStyle = ["#ffe08a", "#ffc97a", "#fff0b8"][Math.floor(rr() * 3)];
							g.beginPath();
							g.roundRect(a, b, 5 * big, 6.5 * big, [2.5 * big, 2.5 * big, 0, 0]);
							g.fill();
						}
				if (rr() < 0.5) {
					g.fillStyle = "#4d8a9a";
					g.beginPath();
					g.arc(x + bw + 2, h * y0 - 4 * big, 7 * big, 0, 7);
					g.fill();
				}
				x += bw + 2 + rr() * 7;
			}
		/* the lighthouse of the story, far away on the left */
		g.fillStyle = "#e9e6ff";
		g.beginPath();
		g.moveTo(w * 0.183, h * 0.82);
		g.lineTo(w * 0.186, h * 0.34);
		g.lineTo(w * 0.194, h * 0.34);
		g.lineTo(w * 0.197, h * 0.82);
		g.fill();
		g.fillStyle = "#e0708e";
		for (const y of [0.42, 0.56, 0.7]) g.fillRect(w * 0.1845, h * y, w * 0.011, h * 0.06);
		g.fillStyle = "#ffe9a6";
		g.fillRect(w * 0.187, h * 0.27, w * 0.006, h * 0.07);
		g.fillStyle = "#e0708e";
		g.beginPath();
		g.moveTo(w * 0.1845, h * 0.275);
		g.lineTo(w * 0.19, h * 0.2);
		g.lineTo(w * 0.1955, h * 0.275);
		g.fill();
	});
	const pane = skyPane(town),
		cur = M("#8d7fe0", {side: THREE.DoubleSide});
	for (const x of [-6.2, -2.72, 2.72, 6.2]) {
		const gw = new THREE.PlaneGeometry(3.1, 1.6),
			uv = gw.attributes.uv,
			g = onWall(sh.back, 0, x, 1.82, -D / 2);
		for (let i = 0; i < uv.count; i++) uv.setX(i, (x + (uv.getX(i) - 0.5) * 3.1) / W + 0.5);
		mesh(gw, pane, 0, 0, 0.02, g);
		frameAt(g, 3.1, 1.6, {c: white, cols: 3, rows: 2, sill: 0.14});
		for (const s of [-1, 1]) curtain(g, s * 1.68, 0.95, s, 0.62, 1.95, cur, 0.5);
		box(3.55, 0.05, 0.05, gold, 0, 0.98, 0.14, g);
	}
	/* a round clock between the windows */
	{
		const g = onWall(sh.back, 0, 0, 1.98, -D / 2),
			face = ctex(128, 128, (g, w) => {
				g.fillStyle = "#fffaf0";
				g.fillRect(0, 0, w, w);
				g.translate(w / 2, w / 2);
				g.strokeStyle = K.navy;
				g.lineCap = "round";
				const hand = (turn, a, b, lw) => {
					g.save();
					g.rotate(turn * Math.PI * 2);
					g.lineWidth = lw;
					g.beginPath();
					g.moveTo(0, a);
					g.lineTo(0, b);
					g.stroke();
					g.restore();
				};
				for (let k = 0; k < 12; k++) hand(k / 12, -52, k % 3 ? -50 : -44, k % 3 ? 3 : 6);
				const d = new Date(),
					mi = d.getMinutes() / 60;
				hand((d.getHours() + mi) / 12, 4, -26, 8);
				hand(mi, 6, -40, 5);
			});
		mesh(new THREE.CircleGeometry(0.4, 32), M("#ffffff", {map: face}), 0, 0, 0.05, g);
		mesh(new THREE.TorusGeometry(0.42, 0.06, 8, 32), gold, 0, 0, 0.05, g);
	}
	/* pin boards: cork, paper and pins */
	const board = (draw, x, z, g0) => {
		const tx = wordTex(
			512,
			224,
			["Voice", "note", t("nsBoard1") + t("nsBoard2") + t("nsBoard3")],
			(g, w, h, font) => {
				g.fillStyle = "#f0c890";
				g.fillRect(0, 0, w, h);
				const rr = row(11);
				for (let k = 0; k < 260; k++) {
					g.fillStyle = k % 2 ? "rgba(200,140,90,.35)" : "rgba(255,240,205,.5)";
					g.beginPath();
					g.arc(rr() * w, rr() * h, 1.6, 0, 7);
					g.fill();
				}
				draw((x0, y0, pw, ph, turn, col, pin, f) => {
					g.save();
					g.translate(x0 + pw / 2, y0 + ph / 2);
					g.rotate(turn);
					g.fillStyle = "rgba(120,80,120,.25)";
					g.beginPath();
					g.roundRect(-pw / 2 + 3, -ph / 2 + 5, pw, ph, 7);
					g.fill();
					g.fillStyle = col;
					g.beginPath();
					g.roundRect(-pw / 2, -ph / 2, pw, ph, 7);
					g.fill();
					g.fillStyle = K.navy;
					g.textAlign = "center";
					g.textBaseline = "middle";
					f?.(g, pw, ph, font);
					g.fillStyle = pin;
					g.beginPath();
					g.arc(0, -ph / 2 + 8, 6, 0, 7);
					g.fill();
					g.restore();
				});
			}
		);
		const g = onWall(g0, x < 0 ? 1 : 2, x, 1.85, z);
		mesh(new THREE.PlaneGeometry(2.9, 1.27), M("#ffffff", {map: tx}), 0, 0, 0.05, g);
		frameAt(g, 2.9, 1.27, {c: wood, cols: 1, rows: 1, sill: 0, t: 0.08});
	};
	const say = (key, px) => (g, w, h, f) => {
			g.font = `700 ${px}px ${f}`;
			g.fillText(t(key), 0, 4, w - 16);
		},
		lines = n => (g, w, h) => {
			g.fillStyle = "#a9a6d8";
			for (let k = 0; k < n; k++)
				g.fillRect(-w / 2 + 10, -h / 2 + 24 + k * 13, (w - 20) * (k % 3 === 2 ? 0.6 : 1), 4);
		};
	board(
		put => {
			put(22, 24, 300, 62, -0.02, "#ffffff", K.red, say("nsBoard1", 27));
			put(40, 116, 330, 58, 0.015, "#fff2c0", K.blue, say("nsBoard2", 21));
			put(392, 28, 96, 104, 0.05, "#cfe8fb", K.blue, lines(5));
			put(404, 146, 78, 62, -0.06, "#ffd0dc", K.red, lines(3));
		},
		-W / 2,
		-2.6,
		sh.left
	);
	board(
		put => {
			put(20, 26, 120, 150, -0.03, "#ffffff", K.blue, (g, w, h) => {
				/* a timetable, ticked off */
				g.strokeStyle = "#a9a6d8";
				g.lineWidth = 2;
				for (let k = 0; k <= 5; k++) {
					g.strokeRect(-w / 2 + 12, -h / 2 + 22 + k * 19, w - 24, 19);
					if (k < 4) {
						g.fillStyle = [K.gold, K.pink, K.mint, K.sky][k];
						g.fillRect(-w / 2 + 18, -h / 2 + 27 + k * 19, 30 + ((k * 17) % 40), 9);
					}
				}
			});
			put(166, 34, 290, 58, 0.02, "#fff2c0", K.red, say("nsBoard3", 25));
			put(176, 114, 92, 88, -0.05, K.navy, K.gold, g => {
				g.fillStyle = "#ffe9a6";
				g.beginPath();
				g.arc(-4, 6, 24, 0, 7);
				g.fill();
				g.fillStyle = K.navy;
				g.beginPath();
				g.arc(8, 0, 21, 0, 7);
				g.fill();
			});
			put(296, 116, 84, 76, 0.06, "#c9f0d9", K.blue, lines(4));
			put(402, 112, 84, 88, -0.03, "#ffd0dc", K.red, lines(5));
		},
		W / 2,
		-2.6,
		sh.right
	);
	/* desks in rows of four */
	deskEach(top, white, 1.28, 0.6);
	/* screens between the places: felt with round corners and a rail of wood along the top; two neighbours share one */
	{
		const felt = new THREE.Color("#a79bea"),
			rail = new THREE.Color("#e0ac78"),
			dye = (g, c) => {
				const a = new Float32Array(g.attributes.position.count * 3);
				for (let i = 0; i < a.length; i += 3) c.toArray(a, i);
				g.setAttribute("color", new THREE.BufferAttribute(a, 3));
				for (const k in g.attributes) if (!/^(position|normal|color)$/.test(k)) g.deleteAttribute(k);
				return g;
			},
			/* outline from the lower left over the top to the lower right */
			screen = out => {
				const n = out.length,
					p = [],
					ix = [],
					body = new THREE.ExtrudeGeometry(new THREE.Shape(out.map(q => new THREE.Vector2(...q))), {
						depth: 0.036,
						bevelEnabled: false
					}).translate(0, 0, -0.018);
				out.forEach(([x, y], i) => {
					const a = out[Math.max(0, i - 1)],
						b = out[Math.min(n - 1, i + 1)],
						l = Math.hypot(b[0] - a[0], b[1] - a[1]),
						nx = -(b[1] - a[1]) / l,
						ny = (b[0] - a[0]) / l;
					for (const [u, z] of [
						[-0.012, -0.03],
						[0.026, -0.024],
						[0.026, 0.024],
						[-0.012, 0.03]
					])
						p.push(x + nx * u, y + ny * u, z);
					if (i)
						for (let k = 0; k < 4; k++) {
							const c = (i - 1) * 4 + k,
								d = (i - 1) * 4 + ((k + 1) % 4);
							ix.push(c, c + 4, d, d, c + 4, d + 4);
						}
				});
				const top = new THREE.BufferGeometry();
				top.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
				top.setIndex(ix);
				top.computeVertexNormals();
				return mergeGeometries([dye(body, felt), dye(top.toNonIndexed(), rail)]);
			},
			arc = (cx, cy, r, a, b, n = 4) =>
				Array.from({length: n + 1}, (_, k) => {
					const w = a + ((b - a) * k) / n;
					return [cx + Math.cos(w) * r, cy + Math.sin(w) * r];
				}),
			front = screen([
				[-0.64, 0],
				...arc(-0.49, 0.4, 0.15, Math.PI, Math.PI / 2),
				...arc(0.49, 0.4, 0.15, Math.PI / 2, 0),
				[0.64, 0]
			]),
			/* seen from the side: high towards the front, sinking softly towards the student */
			side = screen([
				[-0.33, 0],
				...arc(-0.21, 0.42, 0.12, Math.PI, Math.PI / 2, 3),
				[-0.05, 0.525],
				[0.1, 0.46],
				...arc(0.21, 0.32, 0.11, Math.PI / 2 - 0.35, 0, 3),
				[0.32, 0]
			]).rotateY(-Math.PI / 2),
			mat = M("#ffffff", {vertexColors: true, roughness: 0.95}),
			at = [];
		SEATS.forEach((s, i) => {
			at.push([s.x - 0.65, s.z + s.bz]);
			if (i % 4 === 3) at.push([s.x + 0.65, s.z + s.bz]);
		});
		const o2 = new THREE.Object3D(),
			row = (g, list, y) => {
				const im = new THREE.InstancedMesh(g, mat, list.length);
				list.forEach(([x, z], k) => {
					o2.position.set(x, y, z);
					o2.updateMatrix();
					im.setMatrixAt(k, o2.matrix);
				});
				im.userData.lens = true;
				scene.add(im);
			};
		row(side, at, 0.7);
		row(
			front,
			SEATS.map(s => [s.x, s.z + s.bz - 0.31]),
			0.64
		);
		/* notes on the felt, no two places alike */
		const notes = [];
		SEATS.forEach((s, i) => {
			for (let k = 0; k < [2, 1, 3, 0, 2][(i * 7) % 5]; k++)
				notes.push([
					s.x - 0.42 + ((i * 5 + k * 3) % 8) * 0.12,
					0.98 + ((i + k * 2) % 3) * 0.045,
					s.z + s.bz - 0.288,
					i + k
				]);
		});
		const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.085, 0.085), M("#ffffff"), notes.length),
			c = new THREE.Color();
		notes.forEach(([x, y, z, n], k) => {
			o2.position.set(x, y, z);
			o2.rotation.set(0, 0, ((n % 5) - 2) * 0.06);
			o2.updateMatrix();
			im.setMatrixAt(k, o2.matrix);
			im.setColorAt(k, c.set(["#ffe08a", "#ffffff", "#ffb3c8", "#a9e2c4"][n % 4]));
		});
		im.userData.noCast = 1;
		scene.add(im);
	}
	/* the corner with the kettle: a low cupboard, cups on a tray, tins of tea */
	{
		const X = W / 2 - 0.33,
			Z = 2.9,
			g = sh.right;
		counterAt(2.1, 0.89, 0.56, M(K.peri), top, X, Z, g, -Math.PI / 2, M("#aab6f6"));
		for (const dz of [-0.13, 0.13]) mesh(ball(0.03, 10), gold, X - 0.31, 0.5, Z + dz, g);
		thing(
			[
				[cyl(0.13, 0.14, 0.03, 20), K.woodD, 0, 0.015, 0.62],
				[
					new THREE.LatheGeometry(
						[
							[0.001, 0],
							[0.13, 0],
							[0.15, 0.06],
							[0.13, 0.17],
							[0.085, 0.23],
							[0.03, 0.25],
							[0.001, 0.25]
						].map(q => new THREE.Vector2(...q)),
						22
					),
					K.coral,
					0,
					0.03,
					0.62
				],
				[ball(0.024, 8), K.gold, 0, 0.295, 0.62],
				[new THREE.TorusGeometry(0.1, 0.014, 6, 16, Math.PI).rotateY(Math.PI / 2), K.woodD, 0, 0.24, 0.62],
				[cyl(0.014, 0.034, 0.15, 10).rotateX(-0.75), K.coral, 0, 0.18, 0.46],
				[rbox(0.4, 0.03, 0.62).clone(), K.woodL, 0, 0.015, -0.08],
				...[K.white, K.yellow, K.pink, K.white].flatMap((c, n) =>
					cupP(-0.09 + (n % 2) * 0.18, 0.03, -0.28 + (n >> 1) * 0.26 + (n % 2) * 0.06, c, 1.05)
				),
				...["#8fd3a0", "#ffb68a", "#9fc6f7"].flatMap((c, n) =>
					jarP(0.1, 0, -0.86 + n * 0.18, c, K.white, 0.95)
				)
			],
			X,
			0.89,
			Z,
			0,
			g
		);
		const q = onWall(g, 2, W / 2, 0, Z);
		box(1.9, 0.05, 0.24, top, 0, 1.62, 0.12, q);
		thing(
			[K.gold, K.white, K.coral, K.white, K.mint].flatMap((c, n) =>
				cupP(-0.75 + n * 0.3, 1.645, 0.13, c, 1.1)
			),
			0,
			0,
			0,
			0,
			q
		);
		/* a paper moon that shines */
		mesh(ball(0.3, 22), shadeM("#ffe9b0"), 0, 2.42, 0.3, q);
		mesh(star5(0.12, 0.03), gold, 0.55, 2.55, 0.06, q);
		mesh(star5(0.08, 0.03), gold, -0.52, 2.3, 0.06, q);
	}
	/* books on the left, a cushion beside them */
	{
		const g = onWall(sh.left, 1, -W / 2, 0, 0);
		bookcase(g, -2.7, 0, 3.5, 4, [K.coral, K.peri, K.yellow, K.white, K.mint, K.pink, K.sky], {
			rowH: 0.46,
			seed: 5
		});
		cat(-W / 2 + 0.17, 1.97, 1.9, 1.2, 1.05, ["#6d6aa8", "#fff6e6", "#57548f"], sh.left);
		bookPile(-W / 2 + 0.2, 1.97, 3.7, [K.teal, K.yellow, K.coral], 0.3, 0.9, sh.left);
	}
	plant(-7.75, -4.7, 1.25, {kind: "fan", leaf: "deep", pot: K.white});
	plant(7.75, -4.7, 1.25, {kind: "fan", leaf: "fresh", pot: K.yellow});
	plant(-7.8, 5.2, 1.1, {kind: "heap", leaf: "mint", pot: K.coral, flower: K.white});
	/* warm light along the foot of the walls: a thin line, and its glow on the wood and on the carpet */
	const line = GM("#ffd79a", 1.3),
		foot = "#ff9f5c";
	for (const [w, x, z, ry, g] of [
		[W - 0.3, 0, -D / 2, 0, sh.back],
		[D - 0.3, -W / 2, 0, 1, sh.left],
		[D - 0.3, W / 2, 0, -1, sh.right],
		[W - 0.3, 0, D / 2, 2, sh.front]
	]) {
		const a = (ry * Math.PI) / 2,
			/* along the wall, up, out into the room */
			at = (u, y, v) => [x + Math.cos(a) * u + Math.sin(a) * v, y, z - Math.sin(a) * u + Math.cos(a) * v],
			h = w / 2;
		box(ry % 2 ? 0.04 : w, 0.04, ry % 2 ? w : 0.04, line, ...at(0, 0.14, 0.07), g).userData.noCast = 1;
		wash(
			[
				[at(-h, 0.15, 0.035), at(h, 0.15, 0.035), at(h, 0.8, 0.035), at(-h, 0.8, 0.035)],
				[at(h, 0.014, 0.06), at(-h, 0.014, 0.06), at(-h + 0.6, 0.014, 1.5), at(h - 0.6, 0.014, 1.5)]
			],
			foot,
			0.34,
			g
		).material.side = THREE.FrontSide;
	}
	const lid = new THREE.Group();
	scene.add(lid);
	lid.userData.wall = 1;
	for (const x of [-4.4, 4.4])
		for (const z of [-3, 1]) {
			mesh(cyl(0.62, 0.62, 0.07, 32), GM("#fff0cc", 1.12), x, H - 0.03, z, lid);
			mesh(new THREE.TorusGeometry(0.64, 0.05, 8, 36).rotateX(Math.PI / 2), white, x, H - 0.03, z, lid);
		}
	return {
		home: () => {
			camera.position.set(5, 13, 13.5);
			controls.target.set(0, 0, 0);
			controls.update();
		},
		lim: [7, 5],
		walls: sh.walls,
		pts: pts2,
		eyeOnly: [...sh.eyeOnly, lid]
	};
}
