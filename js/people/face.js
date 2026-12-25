/* The drawing of the face. One picture holds a row for every eye shape and a cell for every mood. A cell does not hold colours but amounts, so one picture serves every skin, every eye
   colour and every hair: red = white (light in the eye, teeth), green = middle colour of the iris (below the nose: the tongue), blue = light colour of the iris, covered but none of
   them = ink. look.js puts the colours in. Everything is given in the measures of the head as it is modelled (x to the right of the picture, y up), so the drawing follows the model. */
export const FACE = {w: 0.5, h: 0.39, y0: -0.272}; /* the window of the head that a cell covers */
export const SHADE = {w: 0.66, h: 0.44, y0: -0.17}; /* the window of the shade that a hair throws on the forehead */
export const MOODS = ["open", "blink", "focus", "happy", "calm", "surprised", "sleepy"],
	SHAPES = 6,
	STRIP = 16; /* hairs whose shade has room in one picture */
/* where the eyes stand and how large they are, one entry per shape, in the order of the saved numbers: まるい, たれ目, すっきり, ぱっちり, ねこ目, ねむたげ.
   lid 0 = high round lid, 1 = flat calm lid; droop = outer corner down (+) or up (-); down = lid a little lower; side = lashes at the outer corner (0 none … 3 long ones);
   wing = how far the lash line runs out beyond the eye; w = strength of the lash line; bow = height of the closed eye; brow = [height, inner end up (+) or down (-), thickness] */
export const EYES = {
	x: 0.133,
	y: -0.083,
	mouth: -0.204,
	shapes: [
		{rx: 0.069, ry: 0.083, lid: 0, droop: 0, down: 0, side: 1, wing: 0.7, w: 1, bow: 1.08, brow: [0.031, 0.002, 0.0066]},
		{rx: 0.073, ry: 0.069, lid: 0, droop: 0.64, down: 0.1, side: 0, wing: 0.3, w: 0.75, bow: 0.8, brow: [0.028, 0.017, 0.0062]},
		{rx: 0.069, ry: 0.058, lid: 1, droop: -0.1, down: 0.05, side: 0, wing: 0, w: 1, bow: 0.66, brow: [0.012, 0.003, 0.0094]},
		{rx: 0.067, ry: 0.078, lid: 0, droop: -0.26, down: 0, side: 3, wing: 1.25, w: 1.35, bow: 0.95, brow: [0.034, -0.002, 0.0056]},
		{rx: 0.073, ry: 0.071, lid: 0, droop: -0.34, down: 0, side: 1, wing: 1.6, w: 1.05, bow: 0.78, brow: [0.032, 0.006, 0.006]},
		{rx: 0.073, ry: 0.073, lid: 0, droop: 0.2, down: 0.42, side: 0, wing: 0.15, w: 1.15, bow: 0.7, brow: [0.036, 0.006, 0.0062]}
	]
};
const INK = "#000",
	WHITE = "#f00",
	hex2 = v => Math.round(Math.max(0, Math.min(1, v)) * 255),
	mid = v => `rgb(0,${hex2(v)},0)`,
	both = (m, l) => `rgb(0,${hex2(m)},${hex2(l)})`,
	white = v => `rgb(${hex2(v)},0,0)`;
/* amounts are mixed as light, eyes see them bent: a veil of ink that looks `a` strong needs more of it */
const veil = a => `rgba(0,0,0,${(1 - (1 - a) ** 2.2).toFixed(3)})`;
const step = (a, b, x) => {
	const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
	return t * t * (3 - 2 * t);
};

/* o: {shape 0..5, mood, brow 0..2, mouth 0..2, eyes: other measures (for trials)}; draws into g, whose units are already those of the head */
export function drawFace(g, {shape = 0, mood = "open", brow = 0, mouth = 0, eyes = EYES} = {}) {
	const S = eyes.shapes[shape],
		{rx, ry} = S,
		cool = S.lid > 0.5,
		ex = S.x ?? eyes.x,
		ey = S.y ?? eyes.y;
	g.lineCap = g.lineJoin = "round";
	const path = f => {
			g.beginPath();
			f();
		},
		fill = (f, c) => {
			path(f);
			g.fillStyle = c;
			g.fill();
		},
		line = (f, w, c = INK) => {
			path(f);
			g.lineWidth = w;
			g.strokeStyle = c;
			g.stroke();
		};
	/* what a mood does with the lids: low = upper lid down, lift = lower lid up, fall = outer corner down */
	const low = S.down + ({focus: 0.22, sleepy: 0.58, calm: 0.1, surprised: -0.05}[mood] || 0),
		lift = {calm: 0.26, sleepy: 0.04}[mood] || 0,
		/* who writes is mostly seen from above, and there the curve of the face lifts the outer corners: a level lid would look cross */
		fall = S.droop + (mood === "focus" ? 0.66 * (1 - Math.max(0, S.droop)) : mood === "sleepy" ? 0.14 : 0),
		rise = mood === "focus" ? 0.16 : 0;
	for (const s of [-1, 1]) {
		g.save();
		g.translate(s * ex, ey);
		g.scale(s, -1); /* +x is outward for both eyes, y runs down; light stays on one side of both (use s) */
		if (mood === "surprised") g.scale(1.03, 1.05);
		const W = (x, y) => [x * rx, (y + low * step(0.12, -0.55, y) - lift * step(0.15, 0.95, y) + fall * Math.max(0, x) ** 1.4 * (0.9 - 0.3 * step(0.2, 1, y)) - rise * Math.max(0, -x) ** 1.4 * step(0.4, -0.4, y)) * ry],
			R = (x, y) => [x * rx, y * ry];
		let T = W;
		const M = (x, y) => g.moveTo(...T(x, y)),
			L = (x, y) => g.lineTo(...T(x, y)),
			B = (...a) => {
				for (let i = 0; i < a.length; i += 6) g.bezierCurveTo(...T(a[i], a[i + 1]), ...T(a[i + 2], a[i + 3]), ...T(a[i + 4], a[i + 5]));
			};
		if (mood === "happy" || mood === "blink") {
			/* closed: one full bow */
			const d = S.droop * 0.75,
				h = S.bow;
			T = (x, y) => R(x, (y - 0.3) * h + 0.3);
			if (mood === "happy")
				fill(() => {
					M(-1.02, 0.42);
					B(-0.8, -0.34, -0.34, -0.62, 0.06, -0.62, 0.54, -0.62, 0.9, -0.26 + d, 1.1, 0.4 + d);
					B(1.16, 0.5 + d, 1.1, 0.58 + d, 1.02, 0.52 + d, 0.8, 0.02 + d, 0.48, -0.32, 0.06, -0.32, -0.34, -0.32, -0.7, -0.02, -0.92, 0.46);
					B(-0.96, 0.54, -1.05, 0.5, -1.02, 0.42);
				}, INK);
			else
				fill(() => {
					M(-1.0, 0.1);
					B(-0.6, 0.58, -0.22, 0.7, 0.08, 0.7, 0.52, 0.7, 0.88, 0.46 + d, 1.06, 0.02 + d);
					B(1.12, -0.02 + d, 1.18, 0.06 + d, 1.14, 0.14 + d, 0.96, 0.7 + d, 0.56, 1.0, 0.08, 1.0, -0.34, 1.0, -0.78, 0.7, -1.06, 0.22);
					B(-1.1, 0.12, -1.04, 0.06, -1.0, 0.1);
				}, INK);
			if (S.side) {
				const n = S.side >= 3 ? 3 : 1,
					far = S.side >= 3 ? 1.12 : 1;
				for (let i = 0; i < n; i++)
					line(
						() =>
							mood === "happy"
								? (M(1.02 - 0.22 * i, 0.16 - 0.24 * i + d), L((1.3 - 0.2 * i) * far, 0.0 - 0.32 * i + d))
								: (M(0.98 - 0.24 * i, 0.44 + 0.2 * i + d), L((1.2 - 0.22 * i) * far, 0.66 + 0.28 * i + d)),
						0.0056
					);
			}
			g.restore();
			continue;
		}
		const lid = () => {
			if (cool) {
				M(-0.9, 0.02);
				B(-0.8, -0.5, -0.4, -0.9, 0.1, -0.92, 0.6, -0.94, 0.94, -0.62, 1.0, -0.1);
				B(1.0, 0.4, 0.72, 0.86, 0.2, 0.94, -0.24, 0.98, -0.8, 0.66, -0.9, 0.02);
			} else {
				M(-0.9, 0.1);
				B(-0.86, -0.52, -0.42, -0.96, 0.08, -0.98, 0.56, -1.0, 0.94, -0.66, 1.0, -0.06);
				B(1.0, 0.4, 0.72, 0.88, 0.22, 0.96, -0.22, 1.02, -0.78, 0.72, -0.9, 0.1);
			}
			g.closePath();
		};
		/* white of the eye with the shade of the lid */
		g.save();
		path(lid);
		g.clip();
		let w = g.createLinearGradient(0, -ry, 0, ry);
		w.addColorStop(0, white(0.55));
		w.addColorStop(0.34, white(0.82));
		w.addColorStop(0.62, white(1));
		g.fillStyle = w;
		g.fillRect(-rx * 1.3, -ry * 1.3, rx * 2.6, ry * 2.6);
		/* iris: dark above, light below, a ring, rays, a bow of light */
		const k = mood === "surprised" ? 0.86 : 1,
			ix = 0.03 * rx,
			iy = (0.07 + low * 0.1 + (mood === "focus" ? 0.3 : 0)) * ry,
			ax = rx * (cool ? 0.73 : 0.79) * k,
			ay = ry * 0.94 * k,
			E = (a, b = a) => {
				g.beginPath();
				g.ellipse(ix, iy, ax * a, ay * b, 0, 0, 7);
			};
		E(1);
		g.fillStyle = mid(0.11);
		g.fill();
		g.save();
		E(0.93, 0.945);
		g.clip();
		w = g.createLinearGradient(0, iy - ay, 0, iy + ay);
		w.addColorStop(0.08, mid(0.11));
		w.addColorStop(0.2, mid(0.24));
		w.addColorStop(0.32, mid(0.44));
		w.addColorStop(0.44, mid(0.72));
		w.addColorStop(0.64, mid(1));
		w.addColorStop(1, both(0.55, 0.45));
		g.fillStyle = w;
		g.fillRect(-rx * 2, -ry * 2, rx * 4, ry * 4);
		w = g.createRadialGradient(ix, iy + ay * 0.72, 0, ix, iy + ay * 0.72, ax * 0.95);
		w.addColorStop(0, "rgba(0,0,255,.95)");
		w.addColorStop(0.45, "rgba(0,30,225,.55)");
		w.addColorStop(1, "rgba(0,120,120,0)");
		g.fillStyle = w;
		g.beginPath();
		g.ellipse(ix, iy + ay * 0.74, ax * 0.86, ay * 0.4, 0, 0, 7);
		g.fill();
		for (let i = -4; i <= 4; i++) {
			const a = Math.PI / 2 + i * 0.24;
			line(
				() => {
					g.moveTo(ix + Math.cos(a) * ax * 0.56, iy + Math.sin(a) * ay * 0.56);
					g.lineTo(ix + Math.cos(a) * ax * 0.78, iy + Math.sin(a) * ay * 0.78);
				},
				0.0032,
				"rgba(0,0,255,.5)"
			);
		}
		line(() => g.ellipse(ix, iy, ax * 0.52, ay * 0.5, 0, 0.12 * Math.PI, 0.88 * Math.PI), 0.004, "rgba(0,100,150,.85)");
		g.restore();
		w = g.createLinearGradient(0, iy - ay * 0.4, 0, iy + ay * 0.4);
		w.addColorStop(0, mid(0.03));
		w.addColorStop(1, mid(0.22));
		g.fillStyle = w;
		E(0.4);
		g.fill();
		const up = -ry * (1 - low * 0.9);
		w = g.createLinearGradient(0, up, 0, up + ry * 0.88);
		for (let i = 0; i <= 8; i++) w.addColorStop(i / 8, veil(0.86 * (1 - i / 8) ** 1.5));
		g.save();
		E(1);
		g.clip();
		g.fillStyle = w;
		g.fillRect(-rx * 1.2, -ry * 1.2, rx * 2.4, ry * 2.4);
		g.fillStyle = "rgba(120,0,70,.42)";
		g.beginPath();
		g.ellipse(ix - s * ax * 0.42, iy - ay * 0.42 + low * ry * 0.5, ax * 0.26, ay * 0.26, s * 0.5, 0, 7);
		g.fill();
		g.restore();
		/* lights: always on the same side of both eyes */
		const tired = mood === "sleepy" ? 0.86 : 1;
		fill(() => g.ellipse(ix + s * ax * 0.34, iy - ay * 0.4 + low * ry * 0.72, ax * 0.33 * tired, ay * 0.27 * tired, s * 0.35, 0, 7), WHITE);
		fill(() => g.ellipse(ix - s * ax * 0.38, iy + ay * 0.36, ax * 0.15, ay * 0.12, 0, 0, 7), WHITE);
		fill(() => g.arc(ix + s * ax * 0.5, iy + ay * 0.06 + low * ry * 0.3, ax * 0.075, 0, 7), "rgba(255,0,0,.85)");
		g.restore();
		/* lash line with a small wing */
		fill(() => {
			if (cool) {
				M(-1.0, 0.08);
				B(-0.92, -0.62, -0.46, -1.08, 0.1, -1.13, 0.66, -1.17, 1.02, -0.86, 1.12, -0.42);
				B(1.14, -0.26, 1.09, -0.06, 1.02, 0.1, 0.98, -0.38, 0.66, -0.76, 0.1, -0.76, -0.4, -0.76, -0.74, -0.42, -1.0, 0.08);
			} else {
				const t = -0.02 * (S.w - 1) * 10,
					q = S.wing;
				M(-1.0, 0.16);
				B(-0.95, -0.62, -0.48, -1.17 + t, 0.08, -1.2 + t, 0.64, -1.23 + t, 1.06, -0.9 + t, 1.14, -0.38);
				B(1.22, -0.36, 1.34, -0.4, 1.14 + 0.28 * q, -0.38 - 0.12 * q);
				B(1.38, -0.22, 1.2, 0.02, 1.04, 0.14, 0.99, -0.42, 0.64, -0.83, 0.08, -0.84, -0.4, -0.85, -0.78, -0.44, -1.0, 0.16);
			}
			g.closePath();
		}, INK);
		if (S.side >= 1)
			fill(() => {
				M(1.1, -0.12);
				B(1.22, -0.08, 1.32, -0.1, 1.4, -0.16, 1.34, 0.02, 1.2, 0.12, 1.04, 0.14);
				g.closePath();
			}, INK);
		if (S.side >= 3) {
			fill(() => {
				M(0.92, -0.8);
				B(1.02, -0.92, 1.14, -0.98, 1.3, -0.98, 1.22, -0.84, 1.16, -0.72, 1.06, -0.56);
				g.closePath();
			}, INK);
			fill(() => {
				M(0.62, -1.06);
				B(0.7, -1.18, 0.8, -1.26, 0.94, -1.3, 0.92, -1.14, 0.9, -1.02, 0.84, -0.88);
				g.closePath();
			}, INK);
		}
		/* a breath of the lower lid, fold of the upper one */
		line(
			() => {
				M(0.98, 0.3);
				B(0.9, 0.66, 0.68, 0.92, 0.26, 1.0);
			},
			cool ? 0.0045 : 0.005,
			"rgba(0,0,0,.72)"
		);
		if (S.side >= 1)
			line(
				() => {
					M(0.82, 0.72);
					L(0.95, 0.86);
				},
				0.0048,
				"rgba(0,0,0,.72)"
			);
		line(
			() => {
				M(-0.62, -1.14 - 0.02 * low);
				B(-0.3, -1.38, 0.52, -1.46, 0.98, -1.02);
			},
			0.0042,
			"rgba(0,0,0,.42)"
		);
		g.restore();
	}
	/* brows: a stroke that begins thick and runs out thin; they say most of the mood */
	const up = {happy: 0.013, calm: 0.008, focus: -0.006, blink: 0.002, surprised: 0.022, sleepy: 0.004}[mood] || 0,
		/* who writes looks calm: the inner ends of the brows never go down */
		tilt = Math.max(mood === "focus" ? 0.012 : -1, ({focus: 0.003, happy: 0.004, calm: 0.004, surprised: 0.003, sleepy: 0.021}[mood] || 0) + S.brow[1]),
		by = S.brow[0] + (ey + 0.082) + up,
		t = S.brow[2] * [1.28, 1.8, 0.9][brow],
		end = cool ? 0.198 : 0.188;
	for (const s of [-1, 1]) {
		const P = (x, y) => [s * (x + ex - 0.131), by + y];
		fill(() => {
			g.moveTo(...P(0.074, tilt - t * 0.6));
			g.quadraticCurveTo(...P(0.126, 0.022 + tilt * 0.2 - t * 0.4), ...P(end, (cool ? 0.004 : -0.002) - S.brow[1] * 0.6));
			g.quadraticCurveTo(...P(0.126, 0.022 + tilt * 0.2 + t * 1.5), ...P(0.072, tilt + t));
			g.quadraticCurveTo(...P(0.066, tilt), ...P(0.074, tilt - t * 0.6));
		}, "rgba(0,0,0,.95)");
	}
	/* mouth */
	const my = eyes.mouth,
		lip = (...p) =>
			line(() => {
				g.moveTo(p[0], my + p[1]);
				for (let i = 2; i < p.length; i += 4) g.quadraticCurveTo(p[i], my + p[i + 1], p[i + 2], my + p[i + 3]);
			}, 0.0096);
	const laugh = (w, h, teeth = 1) => {
		const p = () => {
			g.moveTo(-w, my + 0.01);
			g.quadraticCurveTo(0, my + 0.001, w, my + 0.01);
			g.bezierCurveTo(w * 0.98, my - h * 0.55, w * 0.55, my - h, 0, my - h);
			g.bezierCurveTo(-w * 0.55, my - h, -w * 0.98, my - h * 0.55, -w, my + 0.01);
			g.closePath();
		};
		g.save();
		path(p);
		g.clip();
		g.fillStyle = INK;
		g.fillRect(-0.1, my - 0.1, 0.2, 0.2);
		fill(() => g.ellipse(0, my - h * 0.98, w * 0.72, h * 0.46, 0, 0, 7), "#0f0");
		if (teeth)
			fill(() => {
				g.moveTo(-w, my + 0.02);
				g.lineTo(w, my + 0.02);
				g.lineTo(w * 0.8, my - 0.002);
				g.quadraticCurveTo(0, my - 0.01, -w * 0.8, my - 0.002);
			}, WHITE);
		g.restore();
		lip(-w - 0.003, 0.012, 0, 0, w + 0.003, 0.012);
	};
	if (mood === "happy") laugh(0.047, 0.054);
	else if (mood === "surprised") {
		fill(() => g.ellipse(0, my - 0.008, 0.02, 0.026, 0, 0, 7), INK);
		fill(() => g.ellipse(0, my - 0.021, 0.0125, 0.01, 0, 0, 7), "rgba(0,255,0,.85)");
	} else if (mood === "sleepy") lip(-0.03, -0.006, -0.015, 0.01, 0, -0.003, 0.015, -0.015, 0.03, 0.002); /* a small wave: tired, not sad */
	else if (mood === "focus") lip(-0.024, -0.001, 0, -0.01, 0.025, 0.001); /* short and nearly level: busy, content */
	else if (mouth === 1)
		line(() => {
			g.moveTo(-0.036, my + 0.004);
			g.bezierCurveTo(-0.031, my - 0.017, -0.005, my - 0.017, 0, my + 0.001);
			g.bezierCurveTo(0.005, my - 0.017, 0.031, my - 0.017, 0.036, my + 0.004);
		}, 0.0092);
	else if (mouth === 2 && mood === "open") laugh(0.038, 0.043);
	else
		lip(
			...(mood === "calm" ? [-0.045, 0.01, 0, -0.035, 0.045, 0.01] : cool ? [-0.035, 0.003, -0.002, -0.021, 0.038, 0.008] : [-0.042, 0.009, 0, -0.032, 0.042, 0.009])
		);
}
const eyesOf = e => e || EYES;
/* the picture: rows of eye shapes, columns of moods, px = points across a cell; the last strip holds the shade of every hair (white = shade) */
export function drawAtlas({rows = [0, 1, 2, 3], px = 448, brow = 0, mouth = 0, eyes, fringe = []} = {}) {
	const c = document.createElement("canvas"),
		n = MOODS.length,
		H = Math.round((px * FACE.h) / FACE.w),
		w = (px * n) / STRIP,
		st = Math.round((w * SHADE.h) / SHADE.w);
	c.width = px * n;
	c.height = H * rows.length + st;
	const g = c.getContext("2d"),
		k = px / FACE.w;
	rows.forEach((shape, r) =>
		MOODS.forEach((mood, i) => {
			g.save();
			g.beginPath();
			g.rect(i * px, r * H, px, H);
			g.clip();
			g.translate((i + 0.5) * px, (r + 1) * H);
			g.scale(k, -k);
			g.translate(0, -FACE.y0);
			drawFace(g, {shape, mood, brow, mouth, eyes});
			g.restore();
		})
	);
	const y = H * rows.length,
		q = w / SHADE.w;
	g.fillStyle = "#000";
	g.fillRect(0, y, c.width, st);
	fringe.forEach((polys, i) => {
		if (!polys) return;
		g.save();
		g.beginPath();
		g.rect(i * w, y, w, st);
		g.clip();
		g.translate((i + 0.5) * w, y + st);
		g.scale(q, -q);
		g.translate(0, -SHADE.y0);
		g.filter = `blur(${(w * 0.008).toFixed(2)}px)`;
		g.fillStyle = "#fff";
		for (const p of polys) {
			g.beginPath();
			p.forEach(([a, b], j) => g[j ? "lineTo" : "moveTo"](-a, b));
			g.closePath();
			g.fill();
		}
		g.restore();
	});
	/* `split`: above this height ink belongs to a brow, below it to the lashes */
	return {
		canvas: c,
		split: rows.map(i => {
			const S = eyesOf(eyes).shapes[i];
			return (S.y ?? eyesOf(eyes).y) + S.ry * (S.lid > 0.5 ? 1.16 : 1.22) + 0.003;
		}),
		rows: rows.length,
		cell: H / c.height,
		strip: st / c.height
	};
}
