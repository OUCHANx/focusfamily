/* What stands in several study rooms: shelves, tables, curtains, cups, plants on the sill, the cat, and the view from the windows. */
/* ---- links: written by tools/fmt.mjs ---- */
import {SEATS} from "./seats.js";
import {roomFloor, walkPlan} from "../floor.js";
export {roomKit};
/* ---- end of links ---- */
/* site: what buildScene gives to every place (scene3d.js) */
function roomKit(site) {
	const {
		THREE,
		CG,
		HQ,
		scene,
		camera,
		K,
		cloud,
		paint,
		M,
		SHINE,
		glowCol,
		rbox,
		box,
		kitGeo,
		soft,
		piece,
		sunShadow,
		ctex,
		GM,
		mesh,
		hourly,
		byHour,
		tone,
		pools,
		row,
		overhead,
		bakedM,
		thing,
		cyl,
		ball,
		star5,
		SINK,
		pure,
		garden,
		country,
		scatter,
		many,
		shades,
		trees,
		litWindows
	} = site;
	/* wood: warm and light, with a few clean lines of grain */
	const WM = (c = K.wood, k = {}) =>
		paint("wood", {
			a: c,
			b: "#" + new THREE.Color(c).multiply(new THREE.Color("#c98f7c")).getHexString(),
			...k
		});
	/* a counter that students see from the front (+z before it is turned): body, a row of frames, a top that stands out. h: height of the upper side */
	/* a round top with a soft edge */
	const discGeo = (r, h) => {
		const e = Math.min(0.03, h / 2),
			q = [
				[0, -h / 2],
				[r - e, -h / 2],
				[r - e * 0.3, -h / 2 + e * 0.3],
				[r, 0],
				[r - e * 0.3, h / 2 - e * 0.3],
				[r - e, h / 2],
				[0, h / 2]
			],
			g = new THREE.LatheGeometry(
				q.map(p => new THREE.Vector2(...p)),
				28
			),
			p = g.attributes.position,
			uv = g.attributes.uv;
		for (let i = 0; i < p.count; i++) {
			uv.setXY(i, p.getX(i) / r / 2 + 0.5, p.getZ(i) / r / 2 + 0.5);
			/* the round edge must not make the flat side look bent */
			if (Math.hypot(p.getX(i), p.getZ(i)) < r - e * 0.9)
				g.attributes.normal.setXYZ(i, 0, Math.sign(p.getY(i)), 0);
		}
		return g;
	};
	const counterAt = (w, h, d, body, top, x, z, parent = scene, ry = 0, trim = body) => {
		const g = new THREE.Group(),
			n = Math.max(1, Math.round(w / 1.1)),
			f = (w - 0.12) / n;
		g.position.set(x, 0, z);
		g.rotation.y = ry;
		parent.add(g);
		piece("counter", w, h - 0.05, d, body, 0, (h - 0.05) / 2, 0, g);
		if (trim)
			for (let k = 0; k < n; k++)
				piece("frame", f - 0.08, h - 0.36, 0.022, trim, (k - (n - 1) / 2) * f, h / 2 + 0.02, d / 2 + 0.01, g);
		piece("top", w + 0.1, 0.075, d + 0.1, top, 0, h - 0.0375, 0, g);
		return g;
	};
	/* the light of a room: one main light with a direction (by day the sun through its windows, at night the lamps under its ceiling, straight from above) and the coloured
	   shade. sun: where it comes from; r: how far the shadows reach; tint: this room's own share of colour, how much */
	const roomAir = ({sun = [-6, 9, 5], r = 9, tint = null, k = 1, key = 1} = {}) => {
		const he = new THREE.HemisphereLight(),
			su = new THREE.DirectionalLight(),
			own = tint && new THREE.Color(tint[0]);
		sunShadow(su, r, 50);
		byHour(([up, down, n, col, m]) => {
			const [x, y, z] =
					site.part === "night"
						? [2.2, 12, 3.4]
						: site.part === "evening"
							? [sun[0], sun[1] * 0.72, sun[2]]
							: sun,
				q = 24 / Math.hypot(x, y, z);
			he.color.set(up);
			he.groundColor.set(down);
			if (own) he.color.lerp(own, tint[1]);
			he.intensity = n * k;
			su.color.set(col);
			su.intensity = m * key;
			su.position.set(x * q, y * q, z * q);
		}, "room");
		scene.add(he, su);
		return su;
	};
	/* light shafts: a quad from the window to the floor, bright at the glass and fading out */
	const beams = (q, m, op) => {
		m.color.set(q.beam[0]);
		m.opacity = op * (HQ ? 1 : 0.7);
	};
	const shaft = (a, b, c, d) => {
		const g = new THREE.BufferGeometry();
		g.setAttribute("position", new THREE.Float32BufferAttribute([...a, ...b, ...c, ...d], 3));
		g.setAttribute("color", new THREE.Float32BufferAttribute([1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0], 3));
		g.setIndex([0, 1, 2, 0, 2, 3]);
		const m = new THREE.Mesh(
			g,
			new THREE.MeshBasicMaterial({
				vertexColors: true,
				transparent: true,
				blending: THREE.AdditiveBlending,
				depthWrite: false,
				side: THREE.DoubleSide
			})
		);
		scene.add(m);
		byHour(q => beams(q, m.material, q.beam[1]));
		return m;
	};
	let dot = null;
	const dotTx = () =>
		(dot ||= ctex(16, 16, g => {
			const gr = g.createRadialGradient(8, 8, 0, 8, 8, 8);
			gr.addColorStop(0, "#ffffff");
			gr.addColorStop(0.5, "#b0b0b0");
			gr.addColorStop(1, "#000000");
			g.fillStyle = gr;
			g.fillRect(0, 0, 16, 16);
		}));
	/* soft light on a wall or a floor: quads [a, b, c, d], bright along a-b and fading to nothing towards c-d. One draw call, no picture */
	const wash = (quads, col, op, parent = scene) => {
		const p = [],
			c = [],
			N = 6,
			mix = (u, v, k) => u.map((x, i) => x + (v[i] - x) * k);
		for (const [a, b, e, d] of quads)
			for (let k = 0; k < N; k++) {
				const at = n => [mix(a, d, n / N), mix(b, e, n / N), Math.pow(1 - n / N, 2.2)],
					[a0, b0, l0] = at(k),
					[a1, b1, l1] = at(k + 1);
				p.push(...a0, ...b0, ...b1, ...a0, ...b1, ...a1);
				for (const l of [l0, l0, l1, l0, l1, l1]) c.push(l, l, l);
			}
		const g = new THREE.BufferGeometry();
		g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
		g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3));
		const m = new THREE.Mesh(
			g,
			new THREE.MeshBasicMaterial({
				color: col,
				opacity: op,
				vertexColors: true,
				transparent: true,
				blending: THREE.AdditiveBlending,
				depthWrite: false,
				side: THREE.DoubleSide
			})
		);
		m.userData.noCast = 1;
		parent.add(m);
		return m;
	};
	const motes = (n, box3, col) => {
		const p = [];
		let r = 3;
		const rr = () => (r = (r * 16807) % 2147483647) / 2147483647;
		for (let i = 0; i < n; i++)
			p.push(
				box3[0] + rr() * (box3[3] - box3[0]),
				box3[1] + rr() * (box3[4] - box3[1]),
				box3[2] + rr() * (box3[5] - box3[2])
			);
		const g = new THREE.BufferGeometry();
		g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
		const m = new THREE.PointsMaterial({
			color: col,
			size: 0.055,
			map: dotTx(),
			transparent: true,
			opacity: 0.75,
			blending: THREE.AdditiveBlending,
			depthWrite: false
		});
		/* none hangs right before the lens: there it would lie on the face of whoever sits in the picture */
		m.onBeforeCompile = s =>
			(s.vertexShader = s.vertexShader.replace(
				"#include <fog_vertex>",
				"#include <fog_vertex>\n	if (-mvPosition.z < 3.2) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);"
			));
		m.customProgramCacheKey = () => "motes";
		scene.add(new THREE.Points(g, m));
	};
	/* a shade with a light inside: brightest a little below the middle, darker and warmer at both ends, so that a globe stays round and a paper lantern stays paper */
	let shadeTx = null;
	const shadeM = c =>
		glowCol(
			new THREE.MeshBasicMaterial({
				color: c,
				map: (shadeTx ||= ctex(4, 64, (g, w, h) => {
					const gr = g.createLinearGradient(0, 0, 0, h);
					gr.addColorStop(0, "#a8764c");
					gr.addColorStop(0.3, "#e6c4a0");
					gr.addColorStop(0.6, "#ffffff");
					gr.addColorStop(0.82, "#f0d6b8");
					gr.addColorStop(1, "#c89a70");
					g.fillStyle = gr;
					g.fillRect(0, 0, w, h);
				}))
			}),
			SHINE
		);
	const floorP = (w, d, mat, x = 0, z = 0) => {
		const f = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
		f.rotation.x = -Math.PI / 2;
		f.position.set(x, 0.002, z);
		scene.add(f);
		return f;
	};
	/* seen from above a room is a small model: a light edge on top of its walls and around its floor */
	const edge = (w, d, h, [back, left, right], c = K.white) => {
		const m = M(c);
		box(w + 0.5, 0.09, 0.3, m, 0, h + 0.03, -d / 2 - 0.1, back).userData.noCast = 1;
		box(0.3, 0.09, d + 0.08, m, -w / 2 - 0.1, h + 0.03, 0.04, left).userData.noCast = 1;
		box(0.3, 0.09, d + 0.08, m, w / 2 + 0.1, h + 0.03, 0.04, right).userData.noCast = 1;
		for (const [bw, bd, x, z] of [
			[w + 0.44, 0.22, 0, d / 2 + 0.11],
			[0.22, d + 0.22, -w / 2 - 0.11, 0],
			[0.22, d + 0.22, w / 2 + 0.11, 0]
		])
			box(bw, 0.3, bd, m, x, -0.148, z).userData.noCast = 1;
	};
	/* a box-shaped room: back/left/right walls hide when the camera is behind them; front wall and ceiling only in the seat view */
	function shell(w, d, h, wallMat, ceilMat, cap = K.white) {
		const back = new THREE.Group(),
			left = new THREE.Group(),
			right = new THREE.Group(),
			front = new THREE.Group(),
			ceil = new THREE.Group();
		scene.add(back, left, right, front, ceil);
		for (const g of [back, left, right, front, ceil]) g.userData.wall = 1;
		box(w + 0.4, h, 0.2, wallMat, 0, h / 2, -d / 2 - 0.1, back);
		box(0.2, h, d, wallMat, -w / 2 - 0.1, h / 2, 0, left);
		box(0.2, h, d, wallMat, w / 2 + 0.1, h / 2, 0, right);
		box(w + 0.4, h, 0.2, wallMat, 0, h / 2, d / 2 + 0.1, front);
		box(w + 0.4, 0.2, d + 0.4, ceilMat || wallMat, 0, h + 0.1, 0, ceil);
		edge(w, d, h, [back, left, right], cap);
		return {
			back,
			left,
			right,
			front,
			ceil,
			eyeOnly: [front, ceil],
			walls: () => {
				left.visible = camera.position.x > -w / 2 + 0.2;
				right.visible = camera.position.x < w / 2 - 0.2;
				back.visible = camera.position.z > -d / 2 + 0.2;
			}
		};
	}
	const drawView = (g, w, h, below = "hills", wide = 1, seed = 3) => {
		const TAU = Math.PI * 2,
			V = site.G4.view,
			px = h / 256,
			flat = 1 / wide,
			dark = site.G4.stars > 0.5,
			rr = row(seed),
			gr = g.createLinearGradient(0, 0, 0, h),
			foot = below === "sea" ? 0.72 : 0.86,
			around = f => [-w, 0, w].forEach(f),
			disc = (x, y, r, c, a = 1) => {
				g.globalAlpha = a;
				g.fillStyle = c;
				around(o => {
					if (x + o + r < 0 || x + o - r > w) return;
					g.beginPath();
					g.ellipse(x + o, y, r * flat, r, 0, 0, TAU);
					g.fill();
				});
				g.globalAlpha = 1;
			};
		(below ? [0, 0.36, 0.66, 0.9] : [0, 0.4, 0.8, 1]).forEach((y, k) =>
			gr.addColorStop(y, V[below ? k : Math.min(k, 2)])
		);
		g.fillStyle = gr;
		g.fillRect(0, 0, w, h);
		if (site.G4.stars > 0.1) {
			/* a soft band of light, small stars, and a few that twinkle with four rays */
			if (dark)
				for (let k = 0; k < 26; k++) {
					const u = (k + rr()) / 26,
						r = h * (0.07 + rr() * 0.08),
						x = u * w,
						y = h * (0.3 + 0.16 * Math.sin(u * TAU - 0.9));
					around(o => {
						const c = g.createRadialGradient(0, 0, 0, 0, 0, r);
						c.addColorStop(0, "rgba(150,140,240,.20)");
						c.addColorStop(1, "rgba(150,140,240,0)");
						g.save();
						g.translate(x + o, y);
						g.scale(1.7 * flat, 1);
						g.fillStyle = c;
						g.fillRect(-r, -r, r * 2, r * 2);
						g.restore();
					});
				}
			for (let k = 0, n = Math.round((w / px / 512) * wide * 150 * site.G4.stars); k < n; k++) {
				const y = Math.pow(rr(), 1.25) * h * (below ? 0.74 : 1),
					x = rr() * w,
					q = rr();
				if (q > 0.93) {
					const r = (3.4 + rr() * 2.6) * px;
					g.fillStyle = k % 2 ? "#fff3c8" : "#ffffff";
					around(o => {
						g.beginPath();
						for (let j = 0; j < 8; j++) {
							const a = (j / 8) * TAU,
								e = j % 2 ? r * 0.24 : r;
							g.lineTo(x + o + Math.cos(a) * e * flat, y + Math.sin(a) * e);
						}
						g.fill();
					});
				} else
					disc(x, y, (0.55 + q * 0.75) * px, ["#ffffff", "#dfe8ff", "#fff0cc"][k % 3], 0.55 + rr() * 0.45);
			}
		}
		if (dark && below) {
			/* a crescent with a soft shine */
			const x = w * 0.7,
				y = h * 0.24,
				r = 15 * px;
			for (const [k, a] of [
				[3.4, 0.05],
				[2.5, 0.07],
				[1.7, 0.1]
			])
				disc(x, y, r * k, "#fff0c4", a);
			g.save();
			g.translate(x, y);
			g.scale(flat, 1);
			g.rotate(-0.5);
			g.fillStyle = "#fff4d2";
			g.beginPath();
			g.arc(0, 0, r, 0.5 * Math.PI, 1.5 * Math.PI);
			g.quadraticCurveTo(-r * 0.62, 0, 0, r);
			g.fill();
			g.restore();
		}
		/* clouds: a low far row, then two or three great heaps */
		const tones = [V[6], V[5], V[4]],
			heapAt = (x, y, cw, ch, s) => around(o => cloud(g, x + o, y, cw * flat, ch, tones, row(s), flat));
		if (below) {
			const n = Math.max(3, Math.round((w * wide) / h / 0.42));
			for (let k = 0; k < n; k++)
				heapAt(
					((k + 0.2 + rr() * 0.6) / n) * w,
					h * (foot - 0.07 - rr() * 0.06),
					h * (0.3 + rr() * 0.22),
					h * (0.09 + rr() * 0.05),
					seed * 31 + k
				);
			const m = Math.max(1, Math.round((w * wide) / h / 0.95));
			for (let k = 0; k < m; k++)
				heapAt(
					((k + 0.25 + rr() * 0.4) / m) * w,
					h * (0.44 + rr() * 0.14),
					h * (0.42 + rr() * 0.2),
					h * (0.2 + rr() * 0.09),
					seed * 77 + k
				);
			/* far away everything sinks into the light of the horizon */
			g.globalAlpha = 1;
			const hz = g.createLinearGradient(0, h * (foot - 0.24), 0, h * foot);
			hz.addColorStop(0, V[3] + "00");
			hz.addColorStop(1, V[3] + (dark ? "88" : "a8"));
			g.fillStyle = hz;
			g.fillRect(0, h * (foot - 0.24), w, h * 0.24 + 1);
		}
		g.globalAlpha = 1;
		if (below === "sea") {
			const y0 = h * foot,
				wg = g.createLinearGradient(0, y0, 0, h);
			wg.addColorStop(0, site.G4.sea[0]);
			wg.addColorStop(1, site.G4.sea[1]);
			g.fillStyle = wg;
			g.fillRect(0, y0, w, h - y0);
			/* short bright waves, longer in front */
			g.fillStyle = site.G4.sea[2];
			for (let k = 0; k < (54 * wide * w) / px / 512; k++) {
				const v = rr() * rr(),
					l = (5 + v * 34 + rr() * 8) * px * flat,
					x = rr() * w;
				g.globalAlpha = (0.25 + rr() * 0.45) * site.G4.sea[3];
				around(o => {
					g.beginPath();
					g.ellipse(x + o, y0 + h * (0.015 + v * 0.25), l / 2, (0.7 + v * 1.4) * px, 0, 0, TAU);
					g.fill();
				});
			}
			g.globalAlpha = 1;
		} else if (below) {
			/* two rows of round hills with little trees along them, and at night a few lit farmhouses */
			for (const [c, c2, b, a, n, q] of [
				[site.G4.hills[0], site.G4.hills[0], 0.2, 0.055, 2, 0],
				[site.G4.hills[1], site.G4.hills[0], 0.105, 0.035, 3, 1]
			]) {
				const ridge = x => {
					const u = (x / w) * TAU;
					return h * (1 - b - Math.sin(u * n + a * 40 + seed) * a - Math.sin(u * n * 2 + 1) * a * 0.35);
				};
				g.fillStyle = c;
				if (q)
					for (let k = 0; k < (26 * w * wide) / px / 512; k++) {
						const x = rr() * w,
							r = (4 + rr() * 6) * px;
						disc(x, ridge(x) - r * 0.4, r, c);
						disc(x + r * 0.9 * flat, ridge(x) - r * 0.1, r * 0.7, c);
					}
				g.beginPath();
				g.moveTo(0, h);
				for (let x = 0; x <= w; x += 4) g.lineTo(x, ridge(x));
				g.lineTo(w, h);
				g.fill();
				/* a lighter back, as if the sun lay on it */
				g.globalAlpha = q ? 0.32 : 0;
				g.fillStyle = c2;
				g.beginPath();
				g.moveTo(0, ridge(0));
				for (let x = 0; x <= w; x += 4) g.lineTo(x, ridge(x));
				for (let x = w; x >= 0; x -= 4)
					g.lineTo(x, ridge(x) + h * (0.022 + 0.014 * Math.sin((x / w) * TAU * 5)));
				g.fill();
				g.globalAlpha = 1;
			}
			for (let k = 0; k < ((20 * w) / px / 512) * site.G4.lamp; k++)
				disc(rr() * w, h * (0.915 + rr() * 0.075), 1.5 * px, "#ffd98e", 0.7 + rr() * 0.3);
		}
	};
	/* even: the lowest lines are one plain colour, for a wall that goes on below the picture (a star there would become a long white stroke) */
	const skyTex = (below, w = 512, h = 256, wide = 1, rx = 1, even = false) => {
		const paintIt = g => {
				drawView(g, w, h, below, wide);
				if (!even) return;
				const d = g.getImageData(0, h - 4, w, 1).data,
					mid = [...Array(w)]
						.map((_, i) => [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]])
						.sort((a, b) => a[0] + a[1] + a[2] - b[0] - b[1] - b[2])[w >> 1];
				g.setTransform(1, 0, 0, 1, 0, 0);
				g.globalAlpha = 1;
				g.fillStyle = `rgb(${mid})`;
				g.fillRect(0, h - 4, w, 4);
			},
			tx = ctex(w, h, paintIt, rx);
		hourly.push(() => {
			paintIt(tx.image.getContext("2d"));
			tx.needsUpdate = true;
		});
		return tx;
	};
	/* a picture drawn in code that is drawn again when another time of day begins */
	const hourTex = (w, h, draw) => {
		const paint = g => {
				g.setTransform(1, 0, 0, 1, 0, 0);
				g.globalAlpha = 1;
				g.clearRect(0, 0, w, h);
				draw(g);
			},
			tx = ctex(w, h, paint);
		hourly.push(() => {
			paint(tx.image.getContext("2d"));
			tx.needsUpdate = true;
		});
		return tx;
	};
	/* the glass of a window */
	const skyPane = (tx, k = 1) => {
		const m = new THREE.MeshBasicMaterial({map: tx});
		byHour(q => m.color.set("#ffffff").multiplyScalar(q.pane * k));
		return m;
	};
	/* the k-th window shows another part of the same sky */
	const skyPart = (geo, k, share = 0.8) => {
		const uv = geo.attributes.uv;
		for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * share + k * 0.37);
		return geo;
	};
	/* little flags on a string */
	const bunting = (a, b, n, sag, cols, parent = scene) => {
		const at = t => [
				a[0] + (b[0] - a[0]) * t,
				a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * sag,
				a[2] + (b[2] - a[2]) * t
			],
			P = [],
			C = [],
			N = [],
			L = Math.hypot(b[0] - a[0], b[2] - a[2]),
			nx = -(b[2] - a[2]) / L,
			nz = (b[0] - a[0]) / L,
			tri = (q, c) => {
				const k = new THREE.Color(c);
				for (const v of q) {
					P.push(...v);
					C.push(k.r, k.g, k.b);
					N.push(nx * 0.8, 0.6, nz * 0.8);
				}
			};
		for (let k = 0; k < n; k++) {
			const p = at((k + 0.12) / n),
				q = at((k + 0.88) / n),
				m = at((k + 0.5) / n),
				e = at(k / n),
				f = at((k + 1) / n),
				d = (L / n) * 0.95;
			tri([p, [m[0], m[1] - d, m[2]], q], cols[k % cols.length]);
			tri([e, [e[0], e[1] + 0.02, e[2]], f], K.milk);
			tri([f, [e[0], e[1] + 0.02, e[2]], [f[0], f[1] + 0.02, f[2]]], K.milk);
		}
		const g = new THREE.BufferGeometry();
		for (const [k, v] of [
			["position", P],
			["normal", N],
			["color", C]
		])
			g.setAttribute(k, new THREE.Float32BufferAttribute(v, 3));
		const m = mesh(g, bakedM, 0, 0, 0, parent);
		m.userData.noCast = 1;
		return m;
	};
	/* white with an orange and a grey patch */
	const CALICO = ["#ffffff", "#ffe9d2", "#ffb266", "#7f7299"];
	/* a cat that sleeps, curled up; its head towards +z. mark: its stripes; with mark2 it is a cat of three colours with patches */
	const cat = (
		x,
		y,
		z,
		ry = 0,
		s = 1,
		[fur, belly, mark, mark2] = ["#ffc27d", "#fff6e6", "#ee9a52"],
		parent = scene
	) => {
		const ear = (k, r, h) =>
				new THREE.ConeGeometry(r, h, 4)
					.rotateY(Math.PI / 4)
					.scale(1, 1, 0.62)
					.rotateZ(-k * 0.3),
			/* how high the back and the head are at a place beside their middle */
			back = (u, w = 0) => 0.125 + 0.132 * Math.sqrt(Math.max(0, 1 - (u / 0.236) ** 2 - (w / 0.19) ** 2)),
			brow = u => 0.118 + 0.116 * Math.sqrt(1 - (u / 0.149) ** 2 - 0.09),
			tail = mark2 ? mark : fur;
		return thing(
			[
				[ball(0.2, 18).scale(1.18, 0.66, 0.95), fur, 0, 0.125, 0],
				[ball(0.12, 12).scale(1.1, 0.7, 1), fur, -0.13, 0.1, 0.09],
				[ball(0.135, 16).scale(1.1, 0.86, 0.96), fur, 0.09, 0.118, 0.165],
				...[-1, 1].flatMap(k => [
					[ear(k, 0.07, 0.1), mark2 ? (k > 0 ? mark : mark2) : fur, 0.09 + k * 0.077, 0.232, 0.15],
					[ear(k, 0.043, 0.064), K.rose, 0.09 + k * 0.077, 0.226, 0.172],
					/* the soft mouth, a sleeping eye, a warm cheek */
					[ball(0.034, 10).scale(1, 0.74, 0.7), belly, 0.09 + k * 0.022, 0.091, 0.283],
					[
						new THREE.TorusGeometry(0.021, 0.0058, 5, 10, Math.PI)
							.rotateZ(Math.PI)
							.rotateX(-0.2)
							.rotateY(k * 0.38),
						K.ink,
						0.09 + k * 0.055,
						0.132,
						0.289
					],
					[
						ball(0.02, 8)
							.scale(1, 0.62, 0.4)
							.rotateY(k * 0.7),
						K.rose,
						0.09 + k * 0.092,
						0.1,
						0.256
					]
				]),
				[ball(0.011, 8).scale(1.25, 0.8, 0.8), K.rose, 0.09, 0.107, 0.306],
				[new THREE.TorusGeometry(0.19, 0.044, 8, 18, 2.6).rotateX(Math.PI / 2), tail, 0.0, 0.05, 0.04, 2.2],
				[ball(0.048, 10), mark2 || belly, -0.115, 0.05, 0.195],
				...(mark2
					? [
							[ball(0.12, 14).scale(1.15, 0.5, 0.95), mark, 0.0, back(0.0, 0.05) - 0.053, -0.05],
							[ball(0.085, 12).scale(1.05, 0.6, 1.1), mark2, -0.15, back(0.15, 0.04) - 0.042, 0.03],
							[ball(0.07, 12).scale(1.05, 0.55, 0.95), mark, 0.15, brow(0.06) - 0.027, 0.15]
						]
					: [
							...[-1, 0, 1].map(k => [
								ball(0.2, 14).scale(0.125, 0.34, 0.76),
								mark,
								k * 0.085 - 0.02,
								back(k * 0.085 - 0.02) - 0.063,
								-0.01
							]),
							...[-1, 0, 1].map(k => [
								ball(0.1, 10).scale(0.09, 0.3, k ? 0.3 : 0.4),
								mark,
								0.09 + k * 0.03,
								brow(k * 0.03) - 0.025,
								0.2
							])
						])
			],
			x,
			y,
			z,
			ry,
			parent,
			s
		);
	};
	/* a pile of books lying down */
	const bookPile = (x, y, z, cols, ry = 0, s = 1, parent = scene) =>
		thing(
			cols.flatMap((c, k) => {
				const w = 0.34 - (k % 3) * 0.025,
					d = 0.24 - (k % 2) * 0.015,
					t = (k * 1.7) % 0.6;
				return [
					[rbox(w, 0.055, d).clone(), c, 0, 0.03 + k * 0.06, 0, t],
					[new THREE.BoxGeometry(w - 0.012, 0.036, d - 0.014), K.milk, 0.012, 0.03 + k * 0.06, 0.006, t]
				];
			}),
			x,
			y,
			z,
			ry,
			parent,
			s
		);
	/* a round cushion to sit on */
	const pouf = (x, z, c, c2, s = 1) =>
		thing(
			[
				[ball(0.32, 20).scale(1, 0.55, 1), c, 0, 0.17, 0],
				[new THREE.TorusGeometry(0.315, 0.022, 6, 24).rotateX(Math.PI / 2), c2, 0, 0.17, 0],
				[ball(0.035, 8), c2, 0, 0.345, 0]
			],
			x,
			0,
			z,
			0,
			scene,
			s
		);
	/* a woven basket with things in it */
	const basket = (x, z, cols, s = 1) =>
		thing(
			[
				[cyl(0.27, 0.22, 0.32, 18), "#e2b070", 0, 0.16, 0],
				[new THREE.TorusGeometry(0.27, 0.03, 6, 20).rotateX(Math.PI / 2), "#c98f55", 0, 0.32, 0],
				...cols.map((c, k) => [
					ball(0.105, 10),
					c,
					Math.cos(k * 2.4) * 0.13,
					0.33 + (k % 2) * 0.04,
					Math.sin(k * 2.4) * 0.13
				])
			],
			x,
			0,
			z,
			0,
			scene,
			s
		);
	/* a framed picture without words: kind 0 hills and sun, 1 a star, 2 a leaf, 3 the moon, 4 a boat */
	const framed = (x, y, z, ry, w, h, kind, parent, wood = K.woodL) => {
		const F = [K.sky, K.navy, K.cream, K.plum, K.mintL][kind],
			disc = (r, a = 0, b = Math.PI * 2) => new THREE.CircleGeometry(r, 24, a, b),
			m = Math.min(w, h),
			P = [
				[rbox(w + 0.12, h + 0.12, 0.05).clone(), wood],
				[new THREE.PlaneGeometry(w, h), F, 0, 0, 0.028]
			];
		if (kind === 0)
			P.push(
				[disc(m * 0.16), K.yellow, w * 0.2, h * 0.16, 0.03],
				[disc(m * 0.42, 0, Math.PI), K.mint, -w * 0.12, -h / 2, 0.032],
				[disc(m * 0.3, 0, Math.PI), K.leaf1, w * 0.2, -h / 2, 0.034]
			);
		if (kind === 1)
			P.push(
				[star5(m * 0.3, 0.004), K.gold, 0, 0, 0.032],
				[disc(m * 0.03), K.yellow, w * 0.32, h * 0.28, 0.03],
				[disc(m * 0.03), K.yellow, -w * 0.33, -h * 0.24, 0.03]
			);
		if (kind === 2)
			for (const [a, l] of [
				[-0.7, 0.36],
				[0.7, 0.36],
				[0, 0.42],
				[-1.3, 0.26],
				[1.3, 0.26]
			])
				P.push([
					disc(m * l * 0.5)
						.scale(0.42, 1, 1)
						.translate(0, m * l * 0.5, 0)
						.rotateZ(a),
					a ? K.leaf3 : K.leaf1,
					0,
					-h * 0.22,
					0.03 + (a ? 0 : 0.003)
				]);
		if (kind === 3)
			P.push([disc(m * 0.3), K.yellow, 0, 0, 0.03], [disc(m * 0.27), F, m * 0.12, m * 0.06, 0.032]);
		if (kind === 4)
			P.push(
				[disc(m * 0.24, Math.PI, Math.PI), K.coral, 0, -h * 0.14, 0.032],
				[new THREE.CircleGeometry(m * 0.3, 3).rotateZ(Math.PI / 2 + 0.5), K.white, m * 0.04, h * 0.1, 0.031],
				[new THREE.PlaneGeometry(w, h * 0.24), K.teal, 0, -h * 0.38, 0.033]
			);
		const q = thing(P, x, y, z, ry, parent);
		q.userData.noCast = 1;
		return q;
	};
	/* a round rug with a star in its middle */
	const rug = (x, z, r, a, b, c = K.milk, n = 24, y = 0.012) => {
		const m = mesh(
			new THREE.CircleGeometry(r, 48).rotateX(-Math.PI / 2),
			paint("rug", {a, b, c, k: n}),
			x,
			y,
			z
		);
		m.userData.noCast = 1;
		return m;
	};
	/* a painted panel of boards along the foot of a wall with a rail on top. side: 0 back, 1 left, 2 right, 3 front */
	const dado = (sh, w, d, h, mat, rail) => {
		for (const [g, len, x, z, ry] of [
			[sh.back, w, 0, -d / 2, 0],
			[sh.left, d, -w / 2, 0, 1],
			[sh.right, d, w / 2, 0, 1],
			[sh.front, w, 0, d / 2, 0]
		]) {
			if (!g) continue;
			box(ry ? 0.06 : len, h, ry ? len : 0.06, mat, x, h / 2, z, g);
			box(ry ? 0.13 : len, 0.07, ry ? len : 0.13, rail, x, h + 0.02, z, g);
			box(ry ? 0.1 : len, 0.12, ry ? len : 0.1, rail, x, 0.06, z, g);
		}
	};
	/* a place on a wall: a group whose front looks into the room. side: 0 back, 1 left, 2 right, 3 front */
	const onWall = (g, side, x, y, z) => {
		const q = new THREE.Group();
		q.position.set(x, y, z);
		q.rotation.y = [0, 1, -1, 2][side] * (Math.PI / 2);
		g.add(q);
		return q;
	};
	/* a round wall as an unrolled sheet: its corners count in metres, for paint(..., {uv: 1}). side -1: seen from inside */
	const roundWall = (r, h, n = 64) => {
		const g = new THREE.CylinderGeometry(r, r, h, n, 1, true),
			uv = g.attributes.uv;
		for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.PI * 2 * r, uv.getY(i) * h);
		return g;
	};
	/* the upper edge and the posts of a round room stand only on its far side, in steps of one post, wherever the camera is; in the view from a seat all round */
	const farHalf = (R, y, n, put, rim = null) => {
		const half = new THREE.Group(),
			rest = new THREE.Group(),
			step = (Math.PI * 2) / n;
		for (const g of [half, rest]) {
			g.userData.wall = 1;
			scene.add(g);
		}
		const white = rim || M(K.white),
			edge = new THREE.TorusGeometry(R + (rim ? 0.09 : 0.05), rim ? 0.05 : 0.1, 8, 48, Math.PI).rotateX(
				Math.PI / 2
			);
		/* rim: the painted sky itself; the edge takes the colour of its lowest line */
		if (rim)
			for (let i = 0, uv = edge.attributes.uv; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * 0.5) % 1, 0.004);
		for (let k = 0; k < n; k++) put(k * step, Math.abs(k - n / 2) <= n / 4 ? half : rest);
		mesh(edge.clone().rotateY(Math.PI), white, 0, y, 0, half);
		mesh(edge, white, 0, y, 0, rest);
		return {
			rest,
			turn: () =>
				(half.rotation.y = site.eyeOn
					? 0
					: Math.round(Math.atan2(camera.position.x, camera.position.z) / step) * step)
		};
	};
	/* flowers on bushes: beds: lists of balls [x, y, z, radius(es)], cols: one colour for each list */
	const flowersOn = (beds, cols, seed, parent) => {
		const rr = row(seed),
			P = [];
		beds.forEach((q, j) =>
			q.forEach(([x, y, z, r]) => {
				const rad = r.length ? r[0] : r;
				for (let n = 0; n < 2; n++) {
					const a = rr() * 6.28,
						t = 0.25 + rr() * 0.75,
						d = [Math.sin(t) * Math.cos(a), Math.cos(t), Math.sin(t) * Math.sin(a)],
						s = 0.045 + rr() * 0.018,
						at = geo =>
							geo
								.rotateX(-Math.PI / 2)
								.applyQuaternion(
									new THREE.Quaternion().setFromUnitVectors(
										new THREE.Vector3(0, 1, 0),
										new THREE.Vector3(...d)
									)
								),
						p = [x + d[0] * rad * 1.04, y + d[1] * rad * 1.04, z + d[2] * rad * 1.04];
					for (let k = 0; k < 5; k++)
						P.push([
							at(
								new THREE.CircleGeometry(s, 7).translate(
									Math.cos(k * 1.2566) * s,
									Math.sin(k * 1.2566) * s,
									0.01
								)
							),
							cols[j],
							...p
						]);
					P.push([
						at(new THREE.CircleGeometry(s * 0.62, 7).translate(0, 0, 0.018)),
						cols[j] === "#ffd257" ? "#ff9d5c" : K.gold,
						...p
					]);
				}
			})
		);
		thing(P, 0, 0, 0, 0, parent).userData.noCast = 1;
	};
	/* round hills in the haze around a place under the open sky: two rows in the colours of the time of day */
	const farHills = (n, r0, spread, [w, h, d], y) => {
		const g = new THREE.SphereGeometry(1, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2);
		for (const s of [0, 1]) {
			const list = [];
			for (let k = 0; k < n; k++) {
				const a = ((k + s * 0.5) / n) * Math.PI * 2,
					r = r0 + ((k * 5) % 7) * (spread / 7) + (s ? 0 : spread * 0.7);
				list.push([
					Math.sin(a) * r,
					y,
					Math.cos(a) * r,
					w * (s ? 0.8 : 1.25),
					(h + ((k * 3) % 5) * 1.6) * (s ? 0.72 : 1.35),
					d,
					a
				]);
			}
			const m = new THREE.MeshLambertMaterial();
			byHour(q => m.color.set(q.hills[s]));
			many(g, m, list);
		}
	};
	/* the frame of a window (x, y: its middle) with bars and a sill */
	const frameAt = (g, w, h, {c = M(K.white), cols = 2, rows = 2, sill = 0.2, t = 0.1, x = 0, y = 0} = {}) => {
		for (const s of [-1, 1]) {
			box(t, h + t * 2, 0.1, c, x + s * (w / 2 + t / 2), y, 0.03, g);
			box(w + t * 2, t, 0.1, c, x, y + s * (h / 2 + t / 2), 0.03, g);
		}
		for (let k = 1; k < cols; k++) box(0.05, h, 0.06, c, x - w / 2 + (k * w) / cols, y, 0.03, g);
		for (let k = 1; k < rows; k++) box(w, 0.05, 0.06, c, x, y - h / 2 + (k * h) / rows, 0.03, g);
		if (sill) box(w + t * 2 + 0.14, 0.07, sill + 0.06, c, x, y - h / 2 - t - 0.02, sill / 2, g);
	};
	/* one half of a curtain with soft folds, held back at its outer side. s: -1 the left half, 1 the right one; x: its outer edge, y: its upper edge */
	const curtain = (g, x, y, s, w, h, mat, hold = 0.45) => {
		const n = 22,
			m = 10,
			P = [],
			U = [],
			I = [];
		for (let j = 0; j <= m; j++)
			for (let i = 0; i <= n; i++) {
				const v = j / m,
					u = i / n,
					q = 1 - hold * Math.exp(-(((v - 0.64) / 0.2) ** 2)) - 0.12 * v * hold;
				P.push(x - s * u * w * q, y - v * h, 0.13 + 0.045 * Math.sin(u * 19 + v) * (0.6 + 0.4 * v));
				U.push(u, 1 - v);
				if (i < n && j < m) {
					const a = j * (n + 1) + i;
					I.push(
						...(s < 0
							? [a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2]
							: [a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1])
					);
				}
			}
		const geo = new THREE.BufferGeometry();
		geo.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
		geo.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2));
		geo.setIndex(I);
		geo.computeVertexNormals();
		const q = mesh(geo, mat, 0, 0, 0, g);
		q.userData.noCast = 1;
		if (hold)
			mesh(
				new THREE.TorusGeometry(0.075, 0.022, 6, 14).scale(1.7, 0.7, 1),
				M(K.gold),
				x - s * w * (1 - hold) * 0.5,
				y - h * 0.64,
				0.14,
				g
			);
		return q;
	};
	/* a striped blind with round tongues along its lower edge: d how far it stands out, h how far it comes down. Its upper edge lies at y */
	const blind = (g, x, y, w, d, h, n, cols) => {
		const P = [],
			C = [],
			N = [],
			l = Math.hypot(d, h),
			nor = [0, d / l, h / l],
			put = (list, c, no) => {
				const k = new THREE.Color(c);
				for (const v of list) {
					P.push(...v);
					C.push(k.r, k.g, k.b);
					N.push(...no);
				}
			};
		for (let i = 0; i < n; i++) {
			const a = x - w / 2 + (i * w) / n,
				b = a + w / n,
				m = (a + b) / 2,
				r = (b - a) / 2,
				c = cols[i % cols.length],
				z = d + 0.02,
				yy = y - h;
			put(
				[
					[a, y, 0.02],
					[a, yy, z],
					[b, yy, z],
					[a, y, 0.02],
					[b, yy, z],
					[b, y, 0.02]
				],
				c,
				nor
			);
			put(
				[
					[a, yy, z],
					[a, yy - 0.06, z],
					[b, yy - 0.06, z],
					[a, yy, z],
					[b, yy - 0.06, z],
					[b, yy, z]
				],
				c,
				[0, 0.35, 0.94]
			);
			for (let k = 0; k < 6; k++) {
				const p = q => [
					m - Math.cos((q / 6) * Math.PI) * r,
					yy - 0.06 - Math.sin((q / 6) * Math.PI) * r * 0.8,
					z
				];
				put([[m, yy - 0.06, z], p(k), p(k + 1)], c, [0, 0.35, 0.94]);
			}
		}
		const geo = new THREE.BufferGeometry();
		for (const [k, v] of [
			["position", P],
			["normal", N],
			["color", C]
		])
			geo.setAttribute(k, new THREE.Float32BufferAttribute(v, 3));
		const q = mesh(geo, bakedM, 0, 0, 0, g);
		q.userData.noCast = 1;
		return q;
	};
	/* small parts for thing(): a cup with its handle, a cake with a cherry, a jar with a lid, a flower in a vase */
	const cupP = (x, y, z, c, s = 1) => [
			[cyl(0.055 * s, 0.042 * s, 0.1 * s, 14), c, x, y + 0.05 * s, z],
			[new THREE.TorusGeometry(0.03 * s, 0.01 * s, 6, 12), c, x + 0.062 * s, y + 0.052 * s, z],
			[cyl(0.066 * s, 0.05 * s, 0.012 * s, 14), K.white, x, y + 0.004, z]
		],
		cakeP = (x, y, z, c, top, s = 1) => [
			[cyl(0.115 * s, 0.115 * s, 0.1 * s, 18), c, x, y + 0.05 * s, z],
			[new THREE.TorusGeometry(0.085 * s, 0.032 * s, 8, 18).rotateX(Math.PI / 2), K.white, x, y + 0.1 * s, z],
			[ball(0.036 * s, 8), top, x, y + 0.135 * s, z]
		],
		jarP = (x, y, z, c, lid, s = 1) => [
			[cyl(0.075 * s, 0.075 * s, 0.17 * s, 16), c, x, y + 0.085 * s, z],
			[cyl(0.08 * s, 0.08 * s, 0.035 * s, 16), lid, x, y + 0.185 * s, z],
			[ball(0.02 * s, 6), lid, x, y + 0.215 * s, z]
		],
		vaseP = (x, y, z, pot, cols, s = 1) => [
			[
				new THREE.LatheGeometry(
					[
						[0.001, 0],
						[0.045, 0],
						[0.06, 0.06],
						[0.03, 0.13],
						[0.04, 0.16]
					].map(q => new THREE.Vector2(q[0] * s, q[1] * s)),
					14
				),
				pot,
				x,
				y,
				z
			],
			...cols.flatMap((c, k) => {
				const a = k * 2.4,
					r = cols.length > 1 ? 0.055 * s : 0,
					fx = x + Math.cos(a) * r,
					fz = z + Math.sin(a) * r,
					fy = y + (0.26 + (k % 2) * 0.05) * s;
				return [
					[
						cyl(0.006 * s, 0.006 * s, 0.14 * s, 4),
						K.leafD,
						fx * 0.6 + x * 0.4,
						fy - 0.07 * s,
						fz * 0.6 + z * 0.4
					],
					...[0, 1, 2, 3, 4].map(p => [
						ball(0.029 * s, 7)
							.scale(1, 0.85, 0.7)
							.rotateX(-0.7),
						c,
						fx + Math.cos(p * 1.2566 + 0.3) * 0.036 * s,
						fy + Math.sin(p * 1.2566 + 0.3) * 0.028 * s,
						fz - Math.sin(p * 1.2566 + 0.3) * 0.022 * s
					]),
					[ball(0.021 * s, 7), K.gold, fx, fy + 0.012 * s, fz + 0.016 * s]
				];
			})
		];
	/* a school bag that stands: body, flap, pocket, handle */
	const bagP = (x, y, z, c, ry = 0) => [
		[rbox(0.42, 0.36, 0.2).clone(), c, x, y + 0.18, z, ry],
		[rbox(0.43, 0.2, 0.215).clone(), c, x, y + 0.27, z, ry],
		[rbox(0.24, 0.13, 0.05).clone(), K.white, x + Math.sin(ry) * 0.1, y + 0.1, z + Math.cos(ry) * 0.1, ry],
		[star5(0.035, 0.01), K.gold, x + Math.sin(ry) * 0.12, y + 0.26, z + Math.cos(ry) * 0.12, ry],
		[new THREE.TorusGeometry(0.06, 0.014, 6, 12, Math.PI), K.woodD, x, y + 0.36, z, ry]
	];
	/* a bookcase: books of different height in the given colours, now and then a gap with something small in it. Its back stands on the wall */
	const bookcase = (
		g,
		x,
		y,
		w,
		rows,
		cols,
		{c = K.woodL, rowH = 0.42, d = 0.3, seed = 5, boards = true} = {}
	) => {
		const rr = row(seed),
			P = [],
			b = (bw, bh, bd, col, bx, by, bz) => P.push([new THREE.BoxGeometry(bw, bh, bd), col, bx, by, bz]),
			H = rows * rowH + 0.06;
		if (boards) {
			const wd = WM(c);
			for (const s of [-1, 1])
				box(0.07, H + 0.04, d + 0.03, wd, x + s * (w / 2 + 0.035), y + H / 2, d / 2, g);
			box(w + 0.24, 0.07, d + 0.09, wd, x, y + H + 0.04, d / 2 + 0.01, g);
			box(w, H, 0.03, M(c), x, y + H / 2, 0.015, g);
			for (let r = 0; r < rows; r++) box(w, 0.045, d, wd, x, y + 0.04 + r * rowH, d / 2, g);
		}
		/* two to four neighbours are volumes of one series: the same colour and nearly the same height */
		let left = 0,
			col = cols[0],
			tall = 0;
		for (let r = 0; r < rows; r++)
			for (let q = -w / 2 + 0.03; q < w / 2 - 0.09;) {
				const y0 = y + 0.063 + r * rowH,
					u = rr();
				if (u < 0.07 && q < w / 2 - 0.4) {
					P.push(
						...(u < 0.035
							? vaseP(x + q + 0.12, y0, d * 0.55, K.white, [cols[0]], 0.9)
							: [
									[ball(0.07, 10), K.gold, x + q + 0.12, y0 + 0.09, d * 0.55],
									[cyl(0.03, 0.055, 0.03, 10), K.woodD, x + q + 0.12, y0 + 0.015, d * 0.55]
								])
					);
					q += 0.25;
					continue;
				}
				if (left-- < 1) {
					left = 1 + Math.floor(rr() * 3);
					col = cols[(cols.indexOf(col) + 1 + Math.floor(rr() * (cols.length - 1))) % cols.length];
					tall = 0.56 + rr() * 0.2;
				}
				const bw = 0.055 + rr() * 0.045,
					bh = rowH * (tall + rr() * 0.04);
				b(bw * 0.94, bh, d * 0.72, col, x + q + bw / 2, y0 + bh / 2, d * 0.46);
				/* a light band on some backs */
				if (rr() < 0.45) b(bw * 0.95, 0.03, 0.008, K.milk, x + q + bw / 2, y0 + bh * 0.72, d * 0.825);
				q += bw;
			}
		return thing(P, 0, 0, 0, 0, g);
	};
	/* a lamp that hangs from the ceiling: cord, shade, bulb. y: the lower edge of the shade */
	const pendant = (x, y, z, top, c, r = 0.27, parent = overhead) => {
		mesh(cyl(0.007, 0.007, top - y - r * 0.8, 5), M(K.ink), x, (top + y + r * 0.8) / 2, z, parent);
		mesh(
			new THREE.LatheGeometry(
				[
					[r, 0],
					[r * 0.97, r * 0.22],
					[r * 0.72, r * 0.62],
					[r * 0.3, r * 0.88],
					[0.03, r * 0.95]
				].map(q => new THREE.Vector2(...q)),
				22
			),
			M(c, {side: THREE.DoubleSide, card: 1}),
			x,
			y,
			z,
			parent
		);
		mesh(new THREE.TorusGeometry(r, 0.014, 6, 22).rotateX(Math.PI / 2), M(K.white), x, y, z, parent);
		mesh(new THREE.SphereGeometry(r * 0.42, 14, 10), GM("#ffe3a6", 1.5), x, y + r * 0.12, z, parent);
	};
	const deskEach = (top, leg, w = 0.8, dd = 0.5) => {
		const N2 = SEATS.length,
			o2 = new THREE.Object3D(),
			tg = kitGeo("top", w, 0.075, dd),
			lg = kitGeo("legs", w - 0.04, 0.71 - SINK, dd - 0.04),
			T = new THREE.InstancedMesh(tg, soft(top, tg), N2),
			L = new THREE.InstancedMesh(lg, soft(leg, lg), N2);
		SEATS.forEach((s, i) => {
			const c = Math.cos(s.ry),
				sn = Math.sin(s.ry);
			o2.position.set(s.x + s.bz * sn, (0.71 - SINK) / 2, s.z + s.bz * c);
			o2.rotation.set(0, s.ry, 0);
			o2.updateMatrix();
			L.setMatrixAt(i, o2.matrix);
			o2.position.y = 0.7375 - SINK;
			o2.updateMatrix();
			T.setMatrixAt(i, o2.matrix);
		});
		scene.add(T, L);
		return T;
	};
	/* a table whose upper side is 0.78 high; a long one stands on ends and a middle board, joined by a beam near the floor */
	const table = (x, z, w, d, top, leg, ry = 0) => {
		const g = new THREE.Group();
		g.position.set(x, 0, z);
		g.rotation.y = ry;
		scene.add(g);
		piece("top", w, 0.08, d, top, 0, 0.74, 0, g);
		if (w < 3) piece("legs", w - 0.06, 0.71, d - 0.06, leg, 0, 0.355, 0, g);
		else {
			for (const k of [-1, 0, 1]) piece("trestle", 0.2, 0.71, d - 0.1, leg, k * (w / 2 - 0.35), 0.355, 0, g);
			box(w - 0.8, 0.09, 0.07, leg, 0, 0.32, 0, g);
		}
		return g;
	};
	/* the town below the roof terrace: the same houses as in the walkable town around a square with a fountain, streets with small houses, trees, hills */
	const overTown = () => {
		const Y = -6,
			Z = [-37.5, -14.5, 14.5, 37],
			X = [-41, -16, 16, 41],
			sz = (x, k) => Z[k] + 1.2 * Math.sin(x * 0.07 + k * 2),
			sx = (z, k) => X[k] + 0.9 * Math.sin(z * 0.08 + k * 2),
			PZ = -20.6,
			lines = [
				...Z.map((v, k) => `abs(p.y-(${v.toFixed(1)})-1.2*sin(p.x*.07+${k * 2}.))-1.5`),
				...X.map((v, k) => `abs(p.x-(${v.toFixed(1)})-.9*sin(p.y*.08+${k * 2}.))-1.2`),
				`length(p-vec2(0.,${PZ}))-4.7`,
				"max(abs(p.x)-1.3,abs(p.y-9.5)-4.5)"
			],
			at = (x, z) =>
				Math.min(
					...Z.map((_, k) => Math.abs(z - sz(x, k)) - 1.5),
					...X.map((_, k) => Math.abs(x - sx(z, k)) - 1.2),
					Math.hypot(x, z - PZ) - 4.7
				),
			c = country({
				way: lines.reduce((a, b) => `min(${a},${b})`),
				house: [15.5, 12.5],
				y: Y,
				near: 84,
				high: 1.5
			}),
			{parts, plant, stone} = c,
			shine = [],
			put = (src, x, z, ry, k = 1) => {
				const m = new THREE.Mesh(src.geometry, stone);
				const [u, v, w] = src.userData.at || [0, 0, 0];
				m.position.set(
					x + Math.cos(ry) * u + Math.sin(ry) * w,
					Y + v,
					z - Math.sin(ry) * u + Math.cos(ry) * w
				);
				m.rotation.y = ry;
				m.scale.setScalar(k);
				Object.assign(m.userData, {fine: true, noCast: 1});
				scene.add(m);
				m.updateMatrixWorld();
				for (const [a, b, d, q = 0.5, col] of src.userData.lamps || [])
					shine.push([...m.localToWorld(new THREE.Vector3(a, b, d)).toArray(), q * k * 7, col]);
				return m;
			};
		put(parts.under, 0, 0, 0);
		put(parts.fountain, 0, PZ, 0, 1.7);
		put(parts.clock, 10.2, -31.5, -0.2, 2.1);
		/* [house, x, z, turn, half of its width] */
		const marks = [
			["cafe", -9.6, -21.6, 0.75, 4.6],
			["bloom", 9.6, -21.8, -0.75, 4.4],
			["station", -28, -25, 0.35, 6.8],
			["school", 28.5, -25.5, -0.35, 9.3],
			["light", -10.8, -46, 0, 3],
			["wa", 27, -47, -0.2, 5.2]
		];
		for (const [n, x, z, ry] of marks) {
			put(CG.bld[n], x, z, ry);
			for (const o of CG.moving) if (o.name.startsWith(n + "__")) put(o, x, z, ry);
		}
		/* the library in the middle, in its own colours */
		{
			const lib = CG.bld.library.clone(true),
				own = new Map();
			lib.traverse(m => {
				if (!m.isMesh) return;
				const f = m.material,
					key = f.name + f.color.getHex();
				if (!own.has(key)) {
					const q = new THREE.MeshLambertMaterial({
						name: f.name,
						color: f.color,
						vertexColors: f.vertexColors,
						side: f.side,
						emissive: f.name === "glow" ? "#ffab2c" : f.emissive,
						emissiveIntensity: f.emissiveIntensity
					});
					litWindows(q);
					own.set(key, q);
				}
				m.material = own.get(key);
				Object.assign(m.userData, {fine: true, noCast: 1});
			});
			lib.position.set(0, Y, -30.4);
			scene.add(lib);
			shine.push([0, Y + 9.3, -31.2, 6], [-2.2, Y + 2.6, -26.6, 3.5], [2.2, Y + 2.6, -26.6, 3.5]);
		}
		/* small houses along the streets, their doors to the street */
		let q = 17;
		const rr = () => (q = (q * 16807) % 2147483647) / 2147483647,
			by = {cottage_a: [], cottage_b: [], cottage_c: [], flat: []},
			homes = [],
			solid = [...marks, ["library", 0, -30.4, 0, 8.4], ["clock", 10.2, -31.5, 0, 2.4]];
		for (let k = 0; k < 4; k++)
			for (const side of [-1, 1])
				for (let x = -66 + side * 2; x < 67; x += 7.9) {
					const u = rr(),
						z = sz(x, k) + side * 4.9;
					if (
						u < 0.1 ||
						(Math.abs(x) < 12 && Math.abs(z) < 11) ||
						solid.some(m => Math.hypot(x - m[1], z - m[2]) < m[4] + 3.4) ||
						X.some((_, j) => Math.abs(x - sx(z, j)) < 4.3)
					)
						continue;
					homes.push([x, z]);
					const kind =
						u > 0.86 && (z > 0 || Math.abs(x) > 26) ? "flat" : "cottage_" + "abc"[Math.floor(u * 97) % 3];
					by[kind].push([
						x,
						Y,
						z,
						0.94 + rr() * 0.14,
						(side < 0 ? 0 : Math.PI) - 0.084 * Math.cos(x * 0.07 + k * 2)
					]);
				}
		for (const k in by) plant(k, by[k]);
		/* trees between the houses, street lamps around the square and along the first street */
		const wood = {tree: [], sakura: [], tree_far: []};
		for (const [x, z, u] of scatter(
			HQ ? 96 : 60,
			64,
			(x, z) =>
				(Math.abs(x) > 9.4 || Math.abs(z) > 8) &&
				at(x, z) > 1.3 &&
				!solid.some(m => Math.hypot(x - m[1], z - m[2]) < m[4] + 0.6) &&
				!homes.some(h => Math.hypot(h[0] - x, h[1] - z) < 4.3)
		)) {
			const k = u < 0.26 ? "sakura" : u < 0.55 ? "tree" : "tree_far";
			wood[k].push([x, Y, z, (k === "tree_far" ? 1 : 1.55) * (0.9 + u * 0.35), u * 9]);
		}
		for (const k in wood) plant(k, wood[k]);
		const lamps = [
			...[0.7, 2.4, 3.9, 5.6].map(a => [Math.sin(a) * 4.9, PZ + Math.cos(a) * 4.9]),
			...[-22, -8, 8, 22].map(x => [x, sz(x, 1) + 1.9])
		];
		plant(
			"lamp",
			lamps.map(([x, z]) => [x, Y, z, 1.25])
		);
		for (const [x, z] of lamps) shine.push([x, Y + 2.56, z, 4]);
		pools(
			[
				...lamps.map(([x, z]) => [x, z, 9, 9, 0, 0.8]),
				...marks.map(([, x, z, ry, h]) => [
					x + Math.sin(ry) * 4.6,
					z + Math.cos(ry) * 4.6,
					h * 2 + 4,
					9,
					ry,
					0.8
				]),
				[0, -24, 16, 9, 0, 0.8],
				[0, 0, 26, 23, 0, 0.7],
				...homes.map(([x, z]) => [x, z, 11, 11, 0, 0.4])
			],
			Y + 0.06
		);
		c.glow(shine);
		c.fly(c.alive.birds(6, [0, 9, -34, 16]), q2 => q2.lamp < 1);
	};
	/* under the roof terrace: two floors of its house, streets with houses and trees, and mountains in the haze */
	const village = (w, d) => {
		const Y = -6,
			Z = [-37, -14.5, 14.5, 37],
			X = [-41, -15.5, 15.5, 41],
			sz = (x, k) => Z[k] + 1.6 * Math.sin(x * 0.07 + k * 2),
			sx = (z, k) => X[k] + 1.2 * Math.sin(z * 0.08 + k * 2),
			way = {
				at: (x, z) =>
					Math.min(
						...Z.map((_, k) => Math.abs(z - sz(x, k)) - 1.5),
						...X.map((_, k) => Math.abs(x - sx(z, k)) - 1.2)
					),
				glsl: `min(${[
					[0, 1],
					[2, 3]
				]
					.map(
						q =>
							`min(${q
								.map(
									k =>
										`min(abs(p.y-(${Z[k].toFixed(1)})-1.6*sin(p.x*.07+${k * 2}.))-1.5,abs(p.x-(${X[k].toFixed(1)})-1.2*sin(p.y*.08+${k * 2}.))-1.2)`
								)
								.join()})`
					)
					.join()})`
			},
			homes = [];
		let r = 17;
		const rr = () => (r = (r * 16807) % 2147483647) / 2147483647;
		box(w, 5.6, d, tone(pure("#fbeed3"), "things"), 0, -3.2, 0);
		garden(way, w, d, Y);
		for (let k = 0; k < 4; k++)
			for (const side of [-1, 1])
				for (let x = -62 + side * 2; x < 63; x += 8.6) {
					const u = rr(),
						W = 4.4 + rr() * 1.6,
						D = 3.8 + rr() * 0.8,
						z = sz(x, k) + side * (3.4 + D / 2);
					if (
						u < 0.2 ||
						(Math.abs(x) < 12 && Math.abs(z) < 12) ||
						(Math.abs(x + 6) < 6 && z < -38) ||
						X.some((_, j) => Math.abs(x - sx(z, j)) < W / 2 + 1.7)
					)
						continue;
					homes.push({
						x,
						z,
						W,
						D,
						H: 2.3 + rr() * 0.5,
						side,
						u,
						ry: Math.atan(-0.112 * Math.cos(x * 0.07 + k * 2))
					});
				}
		const wall = [],
			roof = [],
			win = [],
			lit = [],
			at = (h, a, b) => [
				h.x + Math.cos(h.ry) * a + Math.sin(h.ry) * b,
				h.z - Math.sin(h.ry) * a + Math.cos(h.ry) * b
			];
		homes.forEach((h, i) => {
			const {x, z, W, D, H, side, ry} = h;
			wall.push([x, Y + H / 2, z, W, H, D, ry, ["#fff6e4", "#ffe6cd", "#e8f2f6"][i % 3]]);
			roof.push([
				x,
				Y + H - 0.08,
				z,
				W + 0.7,
				1.5,
				D + 0.9,
				ry,
				["#ff8d6e", "#6f9be6", "#f7c64e", "#58c398"][(i * 7) % 4]
			]);
			/* a door to the street, windows on both long sides */
			for (const s of [-1, 1])
				for (const a of s === -side ? [-0.31, 0.31] : [-0.27, 0.27]) {
					const [wx, wz] = at(h, a * W, s * (D / 2 + 0.02));
					win.push([
						wx,
						Y + H * 0.56,
						wz,
						0.95,
						0.85,
						1,
						ry + (s < 0 ? Math.PI : 0),
						i % 4 ? "#ffffff" : "#7d8292"
					]);
				}
			const [dx, dz] = at(h, 0, -side * (D / 2));
			wall.push([dx, Y + 0.75, dz, 0.8, 1.5, 0.12, ry, "#7a5238"]);
			const [lx, lz] = at(h, 0, -side * (D / 2 + 1.1));
			lit.push([lx, lz, W + 2, 5, ry, 0.5]);
		});
		/* windows on both floors of the house below the terrace, with a sill */
		for (const [n, half, turn] of [
			[5, d / 2, 0],
			[5, d / 2, Math.PI],
			[4, w / 2, Math.PI / 2],
			[4, w / 2, -Math.PI / 2]
		])
			for (let k = 0; k < n; k++)
				for (const y of [-1.9, -4.5]) {
					const a = (k - (n - 1) / 2) * 2.7,
						on = b => [Math.cos(turn) * a + Math.sin(turn) * b, -Math.sin(turn) * a + Math.cos(turn) * b],
						put = (h, w, ph, dep, c) => {
							const [px, pz] = on(half + dep / 2);
							wall.push([px, h, pz, w, ph, dep, turn, c]);
						},
						[px, pz] = on(half + 0.12);
					/* some rooms are dark */
					win.push([
						px,
						y,
						pz,
						1.2,
						1.4,
						1,
						turn,
						(k * 3 + (y < -3 ? 1 : 0) + n) % 5 < 2 ? "#ffffff" : "#7d8292"
					]);
					put(y, 1.42, 1.62, 0.1, "#fff8ea");
					put(y, 0.07, 1.4, 0.2, "#fff8ea");
					put(y + 0.15, 1.2, 0.07, 0.2, "#fff8ea");
					put(y - 0.84, 1.7, 0.12, 0.34, "#c9b592");
				}
		const gable = new THREE.BufferGeometry();
		{
			/* a ridge roof 1 wide, 1 high, 1 deep, with flat sides */
			const A = [-0.5, 0, -0.5],
				B = [0.5, 0, -0.5],
				C = [0.5, 0, 0.5],
				E = [-0.5, 0, 0.5],
				F = [-0.5, 1, 0],
				G = [0.5, 1, 0];
			gable.setAttribute(
				"position",
				new THREE.Float32BufferAttribute([E, C, G, E, G, F, B, A, F, B, F, G, A, E, F, C, B, G].flat(), 3)
			);
			gable.computeVertexNormals();
		}
		shades(
			homes.map(h => [h.x, h.z, h.W + 4.2, h.D + 4.2, h.ry]),
			Y + 0.02
		);
		many(new THREE.BoxGeometry(1, 1, 1), tone(pure("#ffffff"), "things"), wall);
		many(gable, tone(pure("#ffffff"), "things"), roof);
		many(new THREE.PlaneGeometry(1, 1), tone(GM("#ffcf86", 1.6), "win"), win);
		pools(lit, Y + 0.08);
		trees(
			scatter(
				90,
				60,
				(x, z) =>
					(Math.abs(x) > w / 2 + 1.8 || Math.abs(z) > d / 2 + 1.8) &&
					way.at(x, z) > 1.5 &&
					!(Math.abs(x + 6) < 3.5 && Math.abs(z + 40) < 3) &&
					!homes.some(h => Math.abs(h.x - x) < h.W / 2 + 1.5 && Math.abs(h.z - z) < h.D / 2 + 1.5)
			),
			Y
		);
		for (let k = 0; k < 14; k++) {
			const a = (k / 14) * Math.PI * 2;
			mesh(
				new THREE.ConeGeometry(30 + rr() * 16, 16 + rr() * 18, 7),
				tone(pure(["#6fbf86", "#7cc87a", "#5fb08c"][k % 3]), "land"),
				Math.sin(a) * 95,
				-2,
				Math.cos(a) * 95
			).userData.noCast = 1;
		}
	};
	return {
		WM,
		/* the floor for whoever walks in this room (js/floor.js) */
		floorOf: o => roomFloor({...o, walk: () => walkPlan({THREE, scene, ...o})}),
		discGeo,
		counterAt,
		roomAir,
		beams,
		shaft,
		dotTx,
		wash,
		motes,
		shadeM,
		floorP,
		edge,
		shell,
		drawView,
		skyTex,
		hourTex,
		skyPane,
		skyPart,
		bunting,
		CALICO,
		cat,
		bookPile,
		pouf,
		basket,
		framed,
		rug,
		dado,
		onWall,
		roundWall,
		farHalf,
		flowersOn,
		farHills,
		frameAt,
		curtain,
		blind,
		cupP,
		cakeP,
		jarP,
		vaseP,
		bagP,
		bookcase,
		pendant,
		deskEach,
		table,
		overTown,
		village
	};
}
