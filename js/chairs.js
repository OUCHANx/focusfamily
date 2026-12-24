/* The chairs of the study rooms, drawn by code: every room has its own kind. One shape with its colours in the corners (attribute "color"), so that a whole room of chairs is drawn at once.
   Seen from whoever sits there: x to the right, z back, the floor at 0, the upper side of the seat at .505, the back rest .24 to .3 behind the middle.
     chair(THREE, room, {seat, back, legs}, {foot}) -> a geometry of 650 to 950 triangles; foot: how high the soles stand (js/people/poses.js), null = no bar for them */
const TAU = Math.PI * 2,
	{sin, cos, sqrt, abs, min, max} = Math;
/* ---------- outlines: points [x, y] counter-clockwise ---------- */
/* a rounded square; r: [upper corners, lower corners] */
const block = (w, h, [r1, r2], n = 4, y0 = 0) => {
	const P = [];
	[
		[1, 1, r1],
		[-1, 1, r1],
		[-1, -1, r2],
		[1, -1, r2]
	].forEach(([sx, sy, r], k) => {
		for (let i = 0; i <= n; i++) {
			const a = ((k + i / n) * TAU) / 4;
			P.push([sx * (w / 2 - r) + cos(a) * r, y0 + sy * (h / 2 - r) + sin(a) * r]);
		}
	});
	return P;
};
const around = (n, f, x = 0, y = 0) =>
	Array.from({length: n}, (_, i) => {
		const a = (i / n) * TAU + TAU / 4,
			r = f(a, i);
		return [x + cos(a) * r, y + sin(a) * r];
	});
const disc = (r, n = 14, x = 0, y = 0) => around(n, () => r, x, y),
	star = (r, x = 0, y = 0, n = 20) => around(n, (a, i) => r * (n > 10 ? [1, 0.76, 0.56, 0.76][i % 4] : [1, 0.52][i % 2]), x, y),
	flower = (r, x = 0, y = 0) => around(25, a => r * (0.78 + 0.22 * cos((a - TAU / 4) * 5)), x, y),
	heart = (s, x = 0, y = 0, n = 22) =>
		Array.from({length: n}, (_, i) => {
			/* from the notch down the left side to the point and up again */
			const a = -(i / n) * TAU,
				q = sin(a);
			return [x + s * 1.02 * q * q * q, y + (s * (13 * cos(a) - 5 * cos(2 * a) - 2 * cos(3 * a) - cos(4 * a))) / 16.5];
		}),
	moon = (r, x = 0, y = 0) => {
		const P = [];
		for (let i = 0; i <= 9; i++) {
			const a = 0.75 + (i / 9) * (TAU - 1.5);
			P.push([x + cos(a) * r, y + sin(a) * r]);
		}
		for (let i = 1; i < 6; i++) {
			const a = TAU - 0.95 - (i / 6) * (TAU - 1.9);
			P.push([x + r * 0.36 + cos(a) * r * 0.79, y + sin(a) * r * 0.79]);
		}
		return P;
	},
	/* an open book seen from the front: one half (s = 1 the right one) */
	page = (s, w, h, x = 0, y = 0) => {
		const P = [
			[0.09, -0.42],
			[0.4, -0.3],
			[0.75, -0.3],
			[1, -0.4],
			[1, 0.42],
			[0.75, 0.52],
			[0.4, 0.52],
			[0.09, 0.4]
		].map(([a, b]) => [x + s * a * w, y + b * h]);
		return s > 0 ? P : P.reverse();
	};

export function chair(THREE, room, {seat, back, legs}, {foot = 0.327} = {}) {
	const P = [],
		N = [],
		C = [],
		I = [],
		c = new THREE.Color(),
		put = (p, n, col, k = 1) => {
			P.push(...p);
			N.push(...n);
			c.set(col);
			/* corners near the floor and under the seat lie in soft, bluish shade */
			C.push(c.r * k, c.g * (k * 0.9 + 0.1 * k * k), c.b * min(1, k * 1.04));
			return P.length / 3 - 1;
		},
		unit = v => {
			const l = Math.hypot(...v) || 1;
			return v.map(x => x / l);
		},
		dark = y => (y < 0.42 ? 0.78 + 0.22 * min(1, abs(y - 0.4) / 0.22) : 1);
	/* a net of points, smooth all over: rows of equal length, each closed to a ring; ends: [first, last] are filled; col: a colour or one for each row */
	const net = (rows, col, {ends = [0, 0], k} = {}) => {
		const m = rows[0].length,
			nn = rows.map(r => r.map(() => [0, 0, 0])),
			F = [],
			tri = (a, b, d) => {
				const [p, q, r] = [a, b, d].map(([i, j]) => rows[i][j]),
					u = q.map((v, i) => v - p[i]),
					w = r.map((v, i) => v - p[i]),
					n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
				F.push([a, b, d]);
				for (const [i, j] of [a, b, d]) for (let e = 0; e < 3; e++) nn[i][j][e] += n[e];
			};
		for (let i = 0; i + 1 < rows.length; i++)
			for (let j = 0; j < m; j++) {
				const q = (j + 1) % m;
				tri([i, j], [i, q], [i + 1, q]);
				tri([i, j], [i + 1, q], [i + 1, j]);
			}
		if (ends[0]) for (let j = 2; j < m; j++) tri([0, 0], [0, j], [0, j - 1]);
		if (ends[1]) for (let j = 2; j < m; j++) tri([rows.length - 1, 0], [rows.length - 1, j - 1], [rows.length - 1, j]);
		const id = rows.map((r, i) => r.map((p, j) => put(p, unit(nn[i][j]), Array.isArray(col) ? col[i] : col, k?.(i, j, p) ?? dark(p[1]))));
		for (const f of F) I.push(...f.map(([i, j]) => id[i][j]));
	};
	/* a round bar along points; r: how thick (or [across, up]), at each point if it is a list of lists */
	const bar = (pts, r, col, {n = 5, shut = 0, k} = {}) => {
		const L = pts.length,
			rows = pts.map((p, i) => {
				const a = pts[shut ? (i + L - 1) % L : max(0, i - 1)],
					b = pts[shut ? (i + 1) % L : min(L - 1, i + 1)],
					d = unit(b.map((v, e) => v - a[e])),
					h = abs(d[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0],
					u = unit([h[1] * d[2] - h[2] * d[1], h[2] * d[0] - h[0] * d[2], h[0] * d[1] - h[1] * d[0]]),
					v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]],
					q = Array.isArray(r) ? (Array.isArray(r[0]) ? r[i] : r) : [r, r];
				return Array.from({length: n}, (_, j) => {
					const t = (j / n) * TAU;
					return p.map((x, e) => x + u[e] * cos(t) * q[0] + v[e] * sin(t) * q[1]);
				});
			});
		if (shut) rows.push(rows[0]);
		net(rows, col, {ends: shut ? [0, 0] : [1, 1], k});
	};
	/* a board with round edges and holes, standing upright (x, y), t thick, bent by z = f(x, y); face: another colour for its front */
	const board = (out, holes, t, f, col, {rim = col} = {}) => {
		const r = t / 2,
			dx = 0.004,
			set = (x, y, z, n, q) => {
				const b = f(x, y),
					bx = (f(x + dx, y) - f(x - dx, y)) / (2 * dx),
					by = (f(x, y + dx) - f(x, y - dx)) / (2 * dx);
				return put([x, y, z + b], unit([n[0] - n[2] * bx, n[1] - n[2] * by, n[2]]), q, dark(y));
			},
			/* outward direction at each corner of an outline; hole: the other way round */
			ways = (o, s) =>
				o.map((p, i) => {
					const a = o[(i + o.length - 1) % o.length],
						b = o[(i + 1) % o.length];
					return unit([(b[1] - a[1]) * s, (a[0] - b[0]) * s]);
				}),
			edge = (o, s, q) => {
				const w = ways(o, s),
					A = [-1, -0.34, 0.34, 1].map(k => (k * TAU) / 4),
					id = A.map(a => o.map((p, i) => set(p[0] - w[i][0] * r * (1 - cos(a)), p[1] - w[i][1] * r * (1 - cos(a)), sin(a) * r, [w[i][0] * cos(a), w[i][1] * cos(a), sin(a)], q)));
				for (let e = 0; e < 3; e++)
					for (let i = 0; i < o.length; i++) {
						const j = (i + 1) % o.length,
							[a, b, d, g] = [id[e][i], id[e][j], id[e + 1][j], id[e + 1][i]];
						s > 0 ? I.push(a, b, d, a, d, g) : I.push(a, d, b, a, g, d);
					}
				return o.map((p, i) => [p[0] - w[i][0] * r, p[1] - w[i][1] * r]);
			},
			o2 = edge(out, 1, rim),
			h2 = holes.map(h => edge(h, -1, rim)),
			all = [o2, ...h2].flat(),
			T = THREE.ShapeUtils.triangulateShape(
				o2.map(p => new THREE.Vector2(...p)),
				h2.map(h => h.map(p => new THREE.Vector2(...p)))
			);
		for (const s of [1, -1]) {
			const id = all.map(p => set(p[0], p[1], s * r, [0, 0, s], col));
			for (const [a, b, d] of T) {
				const [p, q, w] = [all[a], all[b], all[d]],
					ccw = (q[0] - p[0]) * (w[1] - p[1]) - (q[1] - p[1]) * (w[0] - p[0]) > 0;
				ccw === s > 0 ? I.push(id[a], id[b], id[d]) : I.push(id[a], id[d], id[b]);
			}
		}
	};
	/* a soft cushion with a cord round its edge, lying flat: o = its outline (x, -z), y = its upper side */
	const cushion = (o, y, h, col, cord, z0 = 0) => {
		const R = max(...o.map(p => Math.hypot(...p))),
			ring = (g, yy) => o.map(([a, b]) => [a * (1 - g / R), yy, z0 - b * (1 - g / R)]);
		net([ring(0.05, y - h), ring(0.004, y - h * 0.72), ring(0, y - h * 0.42)], col, {ends: [1, 0]});
		net([ring(0.002, y - h * 0.46), ring(-0.011, y - h * 0.34), ring(0.004, y - h * 0.2)], cord);
		net([ring(0.004, y - h * 0.22), ring(0.035, y - h * 0.04), ring(0.11, y + 0.004)], col, {ends: [0, 1]});
	};
	/* four round legs that stand a little apart */
	const four = (x, z, r, col, {top = 0.45, out = 0.025} = {}) => {
		for (const a of [-1, 1])
			for (const b of [-1, 1])
				bar(
					[
						[a * x, top, b * z],
						[a * (x + out), 0.03, b * (z + out)],
						[a * (x + out), 0, b * (z + out)]
					],
					[
						[r, r],
						[r * 0.78, r * 0.78],
						[r * 0.6, r * 0.6]
					],
					col
				);
	};
	/* the bar for the feet, with its arms to the front legs */
	const rest = (x, z, col) => {
		if (foot == null) return;
		const y = foot - 0.015;
		bar(
			[
				[-x - 0.015, y, -0.285],
				[x + 0.015, y, -0.285]
			],
			[0.036, 0.015],
			col,
			{n: 8}
		);
		for (const s of [-1, 1])
			bar(
				[
					[s * x, y - 0.004, -0.28],
					[s * x, y - 0.004, -z]
				],
				0.013,
				col,
				{n: 5}
			);
	};
	const square = (w = 0.5, d = 0.47, r = 0.12) => block(w, d, [r, r], 4),
		/* a back rest leans back a little and holds whoever sits like two open hands */
		hug = (z = 0.27, k = 0.55, lean = 0.08) => (x, y) => z - k * x * x + (y - 0.6) * lean,
		posts = (x, y0, y1, r, col, f) => {
			for (const s of [-1, 1])
				bar(
					[
						[s * x * 0.94, 0.4, 0.2],
						[s * x, y0, f(s * x, y0) - 0.004],
						[s * x, y1, f(s * x, y1)]
					],
					r,
					col
				);
		},
		wood = (hole, {w = 0.47, h = 0.4, y = 0.79, r = [0.17, 0.09], cord = "#f7c64e", z = 0.27} = {}) => {
			const f = hug(z);
			four(0.185, 0.175, 0.026, legs);
			rest(0.2, 0.2, legs);
			posts(0.15, 0.55, 0.64, 0.02, legs, f);
			board(block(w, h, r, 5, y), hole, 0.052, f, back);
			cushion(square(), 0.505, 0.1, seat, cord);
		};
	const KIND = {
		/* library: an open book */
		grand: () => wood([page(1, 0.135, 0.17, 0, 0.815), page(-1, 0.135, 0.17, 0, 0.815)], {cord: "#ffd98a"}),
		/* My Home and the things for its garden: a star */
		home: () => wood([star(0.07, 0, 0.82)]),
		/* the school chair: bent boards on a frame of steel */
		class: () => {
			const f = hug(0.275, 0.7, 0.1);
			for (const s of [-1, 1]) {
				bar(
					[
						[s * 0.19, 0.455, -0.17],
						[s * 0.2, 0.03, -0.2],
						[s * 0.2, 0.018, -0.17],
						[s * 0.2, 0.018, 0.2],
						[s * 0.2, 0.04, 0.215],
						[s * 0.195, 0.46, 0.2],
						[s * 0.18, 0.7, f(0.18, 0.7) + 0.022],
						[s * 0.17, 0.92, f(0.17, 0.92) + 0.022]
					],
					0.0165,
					legs,
					{n: 4}
				);
			}
			rest(0.19, 0.18, legs);
			board(block(0.46, 0.25, [0.11, 0.09], 4, 0.86), [star(0.052, 0, 0.862)], 0.034, f, back);
			/* the seat: a board with a soft dip and a thin cushion tied on */
			net(
				[
					[0.02, 0.432],
					[0, 0.444],
					[0, 0.456],
					[0.014, 0.466]
				].map(([g, y]) => square(0.47, 0.45, 0.09).map(([x, z]) => [x * (1 - g * 4), y, -z * (1 - g * 4)])),
				back,
				{ends: [1, 1]}
			);
			cushion(square(0.42, 0.4, 0.1), 0.507, 0.05, seat, "#ffffff");
		},
		/* the flower café: a heart */
		bloom: () => {
			const f = hug(0.265, 0.5);
			four(0.15, 0.15, 0.02, legs, {out: 0.05});
			rest(0.18, 0.18, legs);
			posts(0.085, 0.52, 0.62, 0.017, legs, f);
			board(heart(0.235, 0, 0.8, 30), [heart(0.095, 0, 0.815, 18)], 0.052, f, back);
			cushion(disc(0.25, 22), 0.505, 0.105, seat, "#ffffff");
		},
		/* the night train: a deep seat with a white cloth over its head end and a gold star */
		train: () => {
			const f = hug(0.255, 0.32, 0.1);
			four(0.18, 0.17, 0.026, legs, {out: 0.01});
			rest(0.19, 0.19, legs);
			board(block(0.5, 0.52, [0.2, 0.08], 5, 0.765), [], 0.09, f, seat, {rim: "#7f98ea"});
			board(block(0.34, 0.15, [0.09, 0.03], 4, 0.945), [], 0.104, (x, y) => f(x, y), "#fff6e6");
			board(star(0.05, 0, 0.94, 10), [], 0.112, f, "#f7c64e");
			cushion(square(0.5, 0.47, 0.11), 0.505, 0.115, seat, "#f7c64e");
		},
		/* the café: a round hoop with slim spindles */
		cafe: () => {
			const f = hug(0.262, 0.6),
				hoop = [];
			for (let i = 0; i <= 10; i++) {
				const a = (i / 10) * (TAU / 2),
					x = cos(a) * 0.215,
					y = 0.77 + sin(a) * 0.225;
				hoop.push([x, y, f(x, y)]);
			}
			four(0.16, 0.16, 0.025, legs, {out: 0.045});
			rest(0.19, 0.19, legs);
			bar([[0.2, 0.44, 0.15], [0.21, 0.6, f(0.21, 0.6)], ...hoop, [-0.21, 0.6, f(0.21, 0.6)], [-0.2, 0.44, 0.15]], [0.026, 0.026], back);
			for (const x of [-0.12, 0, 0.12]) {
				const y = 0.77 + sqrt(0.225 ** 2 * (1 - (x / 0.215) ** 2));
				bar(
					[
						[x * 0.8, 0.45, 0.19],
						[x, 0.7, f(x, 0.7)],
						[x, y, f(x, y)]
					],
					[
						[0.012, 0.012],
						[0.019, 0.019],
						[0.012, 0.012]
					],
					back,
					{n: 5}
				);
			}
			board(heart(0.062, 0, 0.79, 14), [], 0.05, f, seat);
			net(
				[
					[0.03, 0.418],
					[0, 0.432],
					[0, 0.45],
					[0.02, 0.46]
				].map(([g, y]) => disc(0.245 - g, 16).map(([x, z]) => [x, y, -z])),
				back,
				{ends: [1, 1]}
			);
			cushion(disc(0.232, 16), 0.507, 0.055, seat, "#fff0d8");
		},
		/* the lighthouse: a life belt */
		light: () => {
			const f = hug(0.262, 0.5),
				n = 24,
				ring = Array.from({length: n + 1}, (_, i) => {
					const a = (i / n) * TAU + TAU / 16;
					return [cos(a) * 0.168, 0.775 + sin(a) * 0.168];
				});
			four(0.18, 0.175, 0.025, legs);
			rest(0.2, 0.2, legs);
			posts(0.12, 0.52, 0.66, 0.02, legs, f);
			/* white with four red bands */
			for (let k = 0; k < 8; k++)
				bar(
					ring.slice(k * 3, k * 3 + 4).map(([x, y]) => [x, y, f(x, y)]),
					k % 2 ? [0.056, 0.036] : [0.062, 0.041],
					k % 2 ? back : "#ff7d66",
					{n: 6}
				);
			cushion(square(), 0.505, 0.1, seat, "#ffffff");
		},
		/* the observatory: a crescent in a round moon */
		obs: () => {
			const f = hug(0.268, 0.55);
			four(0.17, 0.17, 0.024, legs, {out: 0.04});
			rest(0.195, 0.2, legs);
			posts(0.1, 0.5, 0.62, 0.02, legs, f);
			board(disc(0.225, 22, 0, 0.785), [moon(0.115, -0.02, 0.785)], 0.054, f, back);
			board(star(0.05, 0.085, 0.815, 10), [], 0.05, f, "#ffd76a");
			cushion(disc(0.252, 18), 0.505, 0.105, seat, "#ffe08a");
		},
		/* the greenhouse: a flower */
		green: () => wood([flower(0.085, 0, 0.82)], {r: [0.2, 0.1], cord: "#ffffff"}),
		/* the terrace: slats that let the evening wind through, and a star */
		roof: () => {
			const f = hug(0.268, 0.6, 0.12);
			four(0.185, 0.175, 0.025, legs);
			rest(0.2, 0.2, legs);
			posts(0.17, 0.56, 0.9, 0.019, legs, f);
			board(block(0.46, 0.2, [0.1, 0.06], 4, 0.885), [star(0.062, 0, 0.885)], 0.044, f, back);
			board(block(0.44, 0.085, [0.04, 0.04], 2, 0.69), [], 0.04, f, back);
			cushion(square(), 0.505, 0.095, seat, "#ffffff");
		},
		/* the late study hall: a small armchair that goes round whoever sits in it */
		night: () => {
			const n = 14,
				arc = (r, y, up) =>
					Array.from({length: n + 1}, (_, i) => {
						const t = i / n,
							a = -0.42 + t * (TAU / 2 + 0.84),
							e = 1 - abs(t - 0.5) * 2,
							h = up ? 0.68 + 0.27 * (e * e * (3 - 2 * e)) : y;
						return [cos(a) * r[0], h, 0.02 + sin(a) * r[1]];
					});
			four(0.17, 0.17, 0.028, legs, {top: 0.42, out: 0.02});
			rest(0.2, 0.2, legs);
			/* the wall of the chair: outside up, over the round edge, inside down */
			const O = [arc([0.262, 0.262], 0.4), arc([0.285, 0.285], 0.5), arc([0.292, 0.295], 0, 1).map(p => [p[0], p[1] - 0.03, p[2]]), arc([0.268, 0.27], 0, 1), arc([0.238, 0.238], 0, 1).map(p => [p[0], p[1] - 0.028, p[2]]), arc([0.232, 0.232], 0.46)];
			/* one ring for each place along the wall */
			net(
				Array.from({length: n + 1}, (_, i) => O.map(r => r[n - i])),
				back,
				{ends: [1, 1]}
			);
			/* a cord on its edge */
			bar(
				arc([0.27, 0.272], 0, 1).map(p => [p[0], p[1] + 0.004, p[2]]),
				0.012,
				"#ffd76a",
				{n: 4}
			);
			cushion(square(0.45, 0.46, 0.13), 0.505, 0.11, seat, "#ffd76a", -0.015);
		},
		/* the room with straw mats: a chair without legs, a flat cushion on it. The floor lies .36 higher than under the other chairs */
		wa: () => {
			const f = hug(0.265, 0.5, 0.2);
			board(block(0.44, 0.44, [0.17, 0.07], 5, 0.695), [star(0.055, 0, 0.79)], 0.036, (x, y) => f(x, y) - 0.09 * max(0, (0.56 - y) / 0.08) ** 2 * 0.4, back);
			net(
				[
					[0.02, 0.362],
					[0, 0.37],
					[0, 0.396],
					[0.014, 0.406]
				].map(([g, y]) => square(0.5, 0.48, 0.1).map(([x, z]) => [x * (1 - g * 4), y, -z * (1 - g * 4) + 0.02])),
				legs,
				{ends: [0, 1], k: () => 0.94}
			);
			cushion(square(0.56, 0.54, 0.09), 0.505, 0.115, seat, "#ffffff", -0.02);
		}
	};
	(KIND[room] || KIND.cafe)();
	const g = new THREE.BufferGeometry();
	g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
	g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3));
	g.setAttribute("color", new THREE.Float32BufferAttribute(C, 3));
	g.setIndex(I);
	return g;
}
