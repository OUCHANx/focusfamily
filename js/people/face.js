/* The drawing of the face, by code only. One picture holds a cell for every eye shape and every mood. A cell holds amounts, not colours: one picture serves every skin, every
   eye colour and every hair. The four numbers of a point (covered: red + green + blue <= alpha):
     red    white: of the eye, lights, teeth
     green  how bright the iris is there; the rest up to alpha is dark (deep iris → iris → glow)
     blue   warmth: a little = blush, much = lips and tongue
     green and blue together, half each = brow
     alpha without the three = line: thin it is a deeper skin (fold of the lid, nose), full it is ink (lashes)
   FACE_GLSL puts the colours in (paintFace does the same without a graphics chip). Metres of the figure in the rest pose, x to the right of the picture, y up. */
export const FACE = {x0: -0.15, y0: 1.155, w: 0.3, h: 0.3}; /* the window of the head that a cell covers, seen from the front */
export const MOODS = ["open", "blink", "focus", "happy", "calm", "surprised", "sleepy"],
	SHAPES = 6;
/* One entry per eye shape, in the order of the saved numbers: まるい, たれ目, すっきり, ぱっちり, ねこ目, ねむたげ. Whoever has never chosen has まるい, girls and boys alike: a clean lid, no single lashes
   (nor in すっきり and ねむたげ); lashes belong to the shapes that are asked for. Millimetres from the middle of the eye, +x to the ear, +y up. What each word means: docs/character/people.md, "The numbers of an eye" */
export const EYES = {
	x: 0.06,
	y: 1.307,
	mouth: 1.234,
	shapes: [
		{
			iris: [2.2, 0.4, 19.6, 22.4],
			lid: [[-23, 6.6, 1.6], [-17, 14.2, 4.8], [-6, 19.2, 7.8], [6, 20.4, 9.2], [17.6, 17.6, 10], [27, 11, 9], [32.4, 3.6, 4.4]],
			low: [[32.4, 3.6], [31.6, -5], [26.6, -12.8], [17.8, -18.6], [6, -21.4], [-6, -20.4], [-16, -14.4], [-21.5, -5], [-23, 6.6]],
			wing: [34.4, 2.8],
			flick: [],
			tick: [],
			fold: 5.5,
			tail: 0.7,
			brow: [58, -26, 25, 4.4, -0.6, 4.3],
			hatch: 0
		},
		{
			iris: [2.4, -0.8, 19.4, 22],
			lid: [[-23, 9, 1.4], [-17, 16, 4], [-6, 20.4, 6.6], [6, 20.4, 7.8], [18, 16.2, 8.2], [29, 7.5, 7.8], [36, -4, 5.4]],
			low: [[36, -4], [33.5, -11], [27, -17], [17, -20.8], [5, -21.8], [-7, -20], [-16.5, -13.5], [-21.5, -4], [-23, 9]],
			wing: [45, -5.5],
			flick: [[0.84, 4, 1.8]],
			tick: [[22, 3.4], [16, 3.2]],
			fold: 6,
			tail: 0.7,
			brow: [58, -26, 24, 4, 3.4, 3.6],
			hatch: 1
		},
		{
			side: -1.5,
			iris: [3, -0.8, 19.4, 20.4],
			lid: [[-23, 4.4, 1.8], [-16, 12.4, 5], [-5, 16, 7.6], [8, 15.8, 8.8], [20, 13, 9], [29.6, 8.2, 7.4], [36, 2.2, 3.4]],
			low: [[36, 2.2], [33.6, -6.6], [27.5, -13.2], [18, -17.6], [7, -19.4], [-5, -18.4], [-15, -13], [-21, -4], [-23, 4.4]],
			wing: [37.6, 1.2],
			flick: [],
			tick: [],
			fold: 5,
			tail: 0.7,
			brow: [48, -27, 26, 3.4, -2.6, 5.4],
			hatch: 0
		},
		{
			iris: [2.4, 0.6, 19.4, 22.8],
			lid: [[-23, 7, 1.4], [-17, 14.4, 5], [-6, 19.4, 9], [6, 20.6, 11], [18, 18, 11.6], [28, 11.2, 10.8], [33.5, 3, 7.6]],
			low: [[33.5, 3], [32, -5.5], [27, -13], [18, -18.8], [6, -21.6], [-6, -20.6], [-16, -14.5], [-21.5, -5], [-23, 7]],
			wing: [44, 7.4],
			flick: [[0.72, 4.4, 1.5], [0.9, 5.4, 2.4]],
			tick: [[23, 3.6], [17.5, 4], [12, 3.4]],
			fold: 5.5,
			tail: 1,
			brow: [59, -26, 25, 5, 0, 3.8],
			hatch: 1
		},
		{
			iris: [2.4, 0.4, 18.4, 21.4],
			lid: [[-25, 1.5, 1.4], [-18, 11.5, 4], [-7, 18.5, 6.6], [6, 21.2, 8.2], [18.5, 20.4, 8.8], [29, 16, 8.6], [37, 9, 6.6]],
			low: [[37, 9], [34, -1.5], [27.5, -10.5], [18, -16.8], [6, -20], [-6, -19.4], [-16, -14], [-22, -6.5], [-25, 1.5]],
			wing: [51, 20],
			flick: [[0.86, 5.5, 1.3]],
			tick: [[24, 3], [19, 2.8]],
			fold: 5,
			tail: 1,
			brow: [57, -25, 26, 6, -3, 3.8],
			hatch: 0
		},
		{
			iris: [2.4, -3, 19.4, 21.4],
			lid: [[-23.5, 3, 1.6], [-17, 9, 4.6], [-6, 12, 7], [6, 12.4, 8.4], [18, 10.4, 8.6], [28.5, 5.8, 7], [36, -1, 3.2]],
			low: [[36, -1], [33.5, -8.5], [27, -15.5], [18, -20.6], [6, -23], [-6, -22], [-16, -16], [-21.5, -7.5], [-23.5, 3]],
			wing: [37.6, -2],
			flick: [],
			tick: [],
			fold: 8.5,
			tail: 0.7,
			brow: [57, -26, 25, 4.5, 2.5, 3.7],
			hatch: 0
		}
	]
};
/* what a mood does: shut = upper lid down (1 = closed), lift = lower lid up, look = the iris goes down, fall = the outer corner down (who writes is seen from above, and there the bow of the face lifts it: a level lid would look cross), up/tilt = the brows, round = size of the iris */
const DO = {
	open: {},
	focus: {shut: 0.3, look: 6, up: -3, tilt: 3, fall: 9},
	calm: {shut: 0.1, lift: 0.2, up: 2, tilt: 2},
	surprised: {shut: -0.09, up: 14, tilt: 1.5, round: 0.88},
	sleepy: {shut: 0.5, look: 2.5, up: 6, tilt: 4.5, fall: 2},
	blink: {up: 0.5, tilt: 0.5},
	happy: {up: 11, tilt: 2.5}
};
const INK = "#000",
	WHITE = "#f00",
	BROW = "rgb(0,128,127)",
	n2 = v => Math.round(Math.max(0, Math.min(1, v)) * 255),
	ink = a => `rgba(0,0,0,${a})`,
	white = a => `rgba(255,0,0,${a})`,
	warm = a => `rgba(0,0,255,${a})`,
	iris = (v, a = 1) => `rgba(0,${n2(v)},0,${a})`,
	mix = (a, b, k) => a + (b - a) * k,
	ease = (a, b, x) => {
		const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
		return t * t * (3 - 2 * t);
	};
/* a smooth curve through points; every number of a point (thickness too) goes along */
function curve(p, n = 12) {
	const o = [];
	for (let i = 0; i < p.length - 1; i++) {
		const [a, b, c, d] = [p[Math.max(0, i - 1)], p[i], p[i + 1], p[Math.min(p.length - 1, i + 2)]];
		for (let j = 0; j < n; j++) {
			const t = j / n;
			o.push(b.map((v, k) => v + 0.5 * t * (c[k] - a[k] + t * (2 * a[k] - 5 * v + 4 * c[k] - d[k] + t * (3 * (v - c[k]) + d[k] - a[k])))));
		}
	}
	o.push(p[p.length - 1]);
	return o;
}
/* the height of a curve at a place x */
const at = (c, x) => {
	for (let i = 1; i < c.length; i++) {
		const [a, b] = [c[i - 1], c[i]];
		if ((a[0] - x) * (b[0] - x) <= 0 && a[0] !== b[0]) return mix(a[1], b[1], (x - a[0]) / (b[0] - a[0]));
	}
	return x < Math.min(c[0][0], c[c.length - 1][0]) === c[0][0] < c[c.length - 1][0] ? c[0][1] : c[c.length - 1][1];
};
/* the other side of a line that is thicker here and thinner there */
const beside = (c, k = 1, n = 2) =>
	c.map((p, i) => {
		const a = c[Math.max(0, i - 1)],
			b = c[Math.min(c.length - 1, i + 1)],
			l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
		return [p[0] - ((b[1] - a[1]) / l) * p[n] * k, p[1] + ((b[0] - a[0]) / l) * p[n] * k];
	});

/* o: {shape 0..5, mood, brow 0..2, mouth 0..2, cheek 1 = none, 3 = freckles, eyes: other measures (for trials), bold: 0 = as painted, 1 = for a face of about 90 points on the screen: fewer and thicker lines, larger lights}; draws into g, whose units are metres of the figure (x to the right, y up) */
export function drawFace(g, {shape = 0, mood = "open", brow = 0, mouth = 0, cheek = 0, eyes = EYES, bold = 0} = {}) {
	const S = eyes.shapes[shape],
		D = DO[mood] || DO.open,
		few = bold > 0.4;
	g.save();
	g.scale(0.001, 0.001); /* millimetres from here on */
	g.lineCap = g.lineJoin = "round";
	const poly = (p, close = true) => {
			g.beginPath();
			p.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])));
			if (close) g.closePath();
		},
		fill = (p, c) => {
			poly(p);
			g.fillStyle = c;
			g.fill();
		},
		oval = (x, y, a, b, c, turn = 0) => {
			g.beginPath();
			g.ellipse(x, y, a, b, turn, 0, 7);
			g.fillStyle = c;
			g.fill();
		},
		/* a line with two thin ends: points [x, y, thickness] */
		stroke = (p, c) => {
			const d = p.length > 2 ? curve(p) : p;
			fill([...beside(d, 0.5), ...beside(d, -0.5).reverse()], c);
		},
		/* a soft spot */
		glow = (x, y, a, b, stops) => {
			g.save();
			g.translate(x, y);
			g.scale(a, b);
			const r = g.createRadialGradient(0, 0, 0, 0, 0, 1);
			stops.forEach(([k, c]) => r.addColorStop(k, c));
			g.fillStyle = r;
			g.beginPath();
			g.arc(0, 0, 1, 0, 7);
			g.fill();
			g.restore();
		},
		soft = (f, a, n = 6) => Array.from({length: n + 1}, (_, i) => [i / n, f(a * (1 - ease(0, 1, i / n)))]),
		down = (y0, y1, ...stops) => {
			const r = g.createLinearGradient(0, y0, 0, y1);
			stops.forEach(([k, c]) => r.addColorStop(k, c));
			return r;
		};
	const ex = eyes.x * 1000,
		ey = eyes.y * 1000,
		my = eyes.mouth * 1000,
		shut = D.shut || 0;

	/* eyes without single lashes (0, 2, 5): half the pink, no warm line round the eye. With it a boy looked made up */
	const bare = !S.flick.length,
		pink = bare ? 0.5 : 1;
	/* blush, and the breath of warmth on the nose */
	for (const s of [-1, 1]) {
		const cx = s * 70,
			cy = ey - (S.hatch ? 33 : 36);
		glow(cx, cy, 40, 21, soft(warm, (mood === "happy" ? 0.4 : 0.34) * pink));
		if (S.hatch && !few && cheek !== 3 && cheek !== 1) for (let i = 0; i < 6; i++) stroke([[cx + s * (i * 5 - 13) + 1.6, cy + 6 - (i % 2), 0.3], [cx + s * (i * 5 - 13), cy, 0.9], [cx + s * (i * 5 - 13) - 1.6, cy - 6 - (i % 2) * 1.5, 0.3]], ink(0.13));
		if (cheek === 3) for (const [a, b, r] of [[-15, 3, 1.5], [-5, 6, 1.7], [-9, -4, 1.4], [5, 1, 1.6], [13, 5, 1.4], [1, -7, 1.3]]) oval(cx + s * a, cy + b, r, r, ink(0.42));
	}
	glow(0, ey - 26, 122, 46, soft(warm, 0.13 * pink));
	glow(0, my + 39, 19, 15, soft(warm, 0.22 * pink));
	glow(1, my + 33, 5.5, 2.4, soft(ink, 0.09));
	glow(-1, my + 39.5, 2.8, 2.3, soft(white, 0.6));

	for (const s of [-1, 1]) {
		g.save();
		g.translate(s * (ex + (S.side || 0)), ey);
		g.scale(s, 1);
		if (mood === "blink" || mood === "happy") {
			closed(s);
			g.restore();
			continue;
		}
		/* the opening: the upper lid comes down to the lower one, each point at its own place */
		const low0 = curve(S.low),
			lift = D.lift || 0,
			droop = Math.max(0.4, Math.min(1.15, (S.lid[S.lid.length - 1][1] + 14) / 17)) /* eyes that fall by themselves need less of it */,
			fall = x => (D.fall || 0) * droop * (x > 0 ? (x / 36) ** 1.5 : -0.35 * (-x / 24) ** 1.5),
			low = low0.map(([x, y]) => [x, y + (y < 0 ? lift * (-y) * 0.55 : 0) - fall(x) * 0.92]),
			/* a lowered lid stays a bow: its corners go down with it */
			lid = curve(S.lid.map(([x, y, w], i) => [x, mix(y, -9 + 9 * Math.sin((i / (S.lid.length - 1)) * Math.PI), shut) - fall(x), w * (1 + bold * 0.16)])),
			full = [...(shut > 0 ? curve(S.lid).map(([x, y]) => [x, Math.max(y, at(low, x))]) : lid), ...low],
			corner = lid[lid.length - 1],
			drop = S.lid[S.lid.length - 1][1] - corner[1],
			[ix, iy0, rx0, ry0] = S.iris,
			k = D.round || 1,
			iy = iy0 - (D.look || 0),
			rx = rx0 * k,
			ry = ry0 * k,
			mid = lid[Math.round(lid.length * 0.5)][1]; /* height of the lid over the iris */
		/* warmth of the lid between lashes and fold, a soft shade below the eye */
		glow(4, mid + 8, 40, 15, bare ? soft(ink, 0.07) : soft(warm, 0.2));
		/* white of the eye: a breath of shade from the lid, more at the outer corner */
		g.save();
		poly(full);
		g.clip();
		if (shut > 0) {
			poly([[-60, lid[0][1]], ...lid, [60, corner[1]], [60, -60], [-60, -60]]);
			g.clip();
		}
		g.fillStyle = WHITE;
		g.fillRect(-60, -60, 120, 120);
		g.fillStyle = down(mid + 2, mid - 24, [0, ink(0.36 - bold * 0.1)], [0.46, ink(0.24 - bold * 0.1)], [0.7, ink(0.09)], [1, ink(0.055)]);
		g.fillRect(-60, -60, 120, 120);
		glow(37, 6, 25, 27, soft(ink, 0.36 - bold * 0.1));
		/* iris */
		const E = (a, b = a, y = 0, x = 0) => {
				g.beginPath();
				g.ellipse(ix + x, iy + y, rx * a, ry * b, 0, 0, 7);
			},
			part = (c, ...e) => {
				E(...e);
				g.fillStyle = c;
				g.fill();
			};
		part(down(iy + ry * 0.2, iy - ry, [0, iris(0.13)], [1, iris(0.42)]), 1);
		g.save();
		E(0.94, 0.95);
		g.clip();
		/* above dark, below light: a cup of light that is brightest at the bottom */
		g.fillStyle = down(iy + ry, iy - ry, [0, iris(0.05)], [0.3, iris(0.1)], [0.44, iris(0.22)], [0.56, iris(0.42)], [1, iris(0.62)]);
		g.fillRect(-60, -60, 120, 120);
		g.save();
		g.beginPath();
		g.ellipse(ix, iy - ry * 0.37, rx * 0.9, ry * 0.62, 0, 0, 7);
		g.clip();
		g.fillStyle = down(iy + ry * 0.25, iy - ry * 0.95, [0, iris(0.24)], [0.2, iris(0.42)], [0.5, iris(0.7)], [0.78, iris(0.92)], [1, iris(1)]);
		g.fillRect(-60, -60, 120, 120);
		g.restore();
		glow(ix, iy - ry * 0.74, rx * 0.72, ry * 0.42, soft(a => iris(1, a), 0.95));
		g.lineWidth = 2.4 + bold;
		g.strokeStyle = white(0.42);
		g.beginPath();
		g.ellipse(ix, iy, rx * 0.78, ry * 0.8, 0, Math.PI * 1.24, Math.PI * 1.76);
		g.stroke();
		/* a fine bow round the pupil */
		if (!few) {
			g.lineWidth = 0.75;
			g.strokeStyle = iris(0.2, 0.55);
			for (const [a, b] of [[1.08, 1.3], [1.7, 1.92]]) {
				g.beginPath();
				g.ellipse(ix, iy, rx * 0.6, ry * 0.62, 0, Math.PI * a, Math.PI * b);
				g.stroke();
			}
		}
		g.restore();
		/* pupil: tall */
		part(down(iy + ry * 0.3, iy - ry * 0.4, [0, iris(0.13, 0)], [0.35, iris(0.1)], [1, iris(0.16)]), 0.38, 0.45, ry * 0.02);
		part(down(iy + ry * 0.42, iy - ry * 0.36, [0, iris(0.04)], [1, iris(0.05)]), 0.31, 0.39, ry * 0.02);
		/* the lid throws its shade on the iris */
		g.save();
		E(1);
		g.clip();
		g.fillStyle = down(mid + 1, mid - ry * 0.75, [0, iris(0.05, 0.85)], [0.4, iris(0.07, 0.5)], [1, iris(0.1, 0)]);
		g.fillRect(-60, -60, 120, 120);
		g.restore();
		/* the sky in the dark half */
		g.save();
		E(0.9);
		g.clip();
		glow(ix - s * rx * 0.16, mid - ry * 0.3, rx * 0.72, ry * 0.26, soft(a => `rgba(90,60,70,${a})`, few ? 0.12 : 0.34));
		g.restore();
		/* lights: on the same side of both eyes */
		const hy = Math.min(iy + ry * 0.46, mid - ry * 0.34),
			half = (shut > 0.3 ? 0.85 : 1) * (1 + Math.min(bold, 1.5) * 0.2);
		oval(ix + s * rx * 0.2, hy, rx * 0.25 * half, ry * 0.21 * half, WHITE);
		oval(ix - s * rx * 0.5, iy - ry * 0.44, rx * 0.15 * half, ry * 0.1 * half, white(0.95), -s * 0.5);
		if (!few) oval(ix - s * rx * 0.32, hy - ry * 0.1, rx * 0.065, ry * 0.06, white(0.75));
		g.restore();

		/* outer corner: the line runs down a little and fades */
		if (S.tail) {
			const a = low.filter(([, y]) => y <= corner[1] + 0.5).slice(0, Math.round(low.length * (shut > 0.3 ? 0.17 : 0.24))),
				b = a.map(([x, y], i) => [x, y, 7.2 * S.tail * pink ** 0.6 * (1 - Math.max(0, shut) * 1.3) * (1 - i / (a.length - 1)) ** 0.8]);
			poly([...a, ...beside(b, 1).reverse()]);
			g.fillStyle = down(corner[1], a[a.length - 1][1], [0, ink(0.95)], [0.45, ink(0.7)], [1, ink(0.28)]);
			g.fill();
		}
		/* lashes: one thick line that tapers to the nose and runs out in a wing */
		const up = beside(lid),
			tip = [S.wing[0] - Math.max(0, shut) * 2, S.wing[1] - drop * 1.15],
			last = up[up.length - 1];
		g.beginPath();
		lid.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0] - 2.5, q[1] - 3)));
		g.quadraticCurveTo(corner[0] + 3, corner[1] - 1.5, tip[0], tip[1]);
		g.quadraticCurveTo(last[0] + 3, last[1] - 0.5, up[up.length - 7][0], up[up.length - 7][1]);
		up.slice(0, -7)
			.reverse()
			.forEach(q => g.lineTo(q[0], q[1]));
		g.closePath();
		g.fillStyle = INK;
		g.fill();
		for (const [t, len, lean] of S.flick) {
			const i = Math.round(t * (up.length - 1)),
				a = up[Math.max(0, i - 6)],
				b = up[Math.min(up.length - 1, i + 2)],
				z = Math.hypot(lean, 1),
				p = [b[0] + (lean / z) * len, b[1] + (1 / z) * len];
			g.beginPath();
			g.moveTo(a[0], a[1] - 1.2);
			g.quadraticCurveTo(mix(a[0], b[0], 0.75), mix(a[1], b[1], 0.6) + 0.7, ...p);
			g.quadraticCurveTo(b[0] + 0.6, b[1] + 0.4, b[0] + 0.8, b[1] - 1.6);
			g.closePath();
			g.fill();
		}
		/* a warm gleam in the lower half of the lashes */
		g.save();
		poly([...lid, ...beside(lid, 0.55).reverse()]);
		g.clip();
		glow(24, corner[1] + 12, 24, 14, soft(warm, bare ? 0 : 0.2));
		g.restore();
		/* lower lid and its lashes */
		stroke([...low].filter((_, i) => i > low.length * 0.24 && i < low.length * 0.78 && i % 6 === 0).map(([x, y], i, a) => [x, y - 0.4, 1.5 * Math.sin((Math.PI * (i + 0.4)) / (a.length - 0.2)) ** 0.7]), ink(0.62));
		for (const [x, len] of few ? [] : S.tick) {
			const y = at(low.slice(Math.round(low.length * 0.1)), x);
			fill([[x - 1, y + 0.4], [x + 1.1, y + 0.6], [x + len * 0.55, y - len]], ink(0.8));
		}
		/* fold of the lid */
		const f = beside(lid.map(([x, y, w]) => [x, y, w + S.fold + shut * 7])),
			q = f.filter((_, i) => i % 9 === 0 && i > f.length * 0.2 && i < f.length * 0.86);
		if (!few) stroke(q.map(([x, y], i) => [x, y, 2.3 * Math.sin((Math.PI * (i + 0.15)) / (q.length - 0.7)) ** 0.8]), ink(0.32));
		g.restore();
	}
	/* closed eyes: one bow, down when they are shut, up when they laugh */
	function closed() {
		const laugh = mood === "happy",
			out = S.wing[1] * 0.35 + S.lid[S.lid.length - 1][1] * 0.3,
			h = (S.lid[3][1] - S.low[4][1]) * 0.36,
			c = curve(
				laugh
					? [[-24, -7, 1.2], [-17, 1, 3.6], [-6, h * 0.5, 5.4], [5, h * 0.62, 6.2], [17, h * 0.42, 6.4], [28, h * 0.02 - 1.5, 5.4], [36, -10.5 + out * 0.45, 2.6]]
					: [[-23, 0, 1.2], [-16, -5.5, 3.2], [-5, -9.8, 4.6], [6, -11, 5.4], [18, -8.8, 6.2], [29, -4.6, 6], [36, -0.5 + out * 0.4, 4.4]]
			),
			up = beside(c, 1 + bold * 0.35),
			e = c[c.length - 1],
			t = laugh ? [e[0] + 4, e[1] - 4.5] : bare ? [e[0] + 3.6, e[1] + 1] : [e[0] + 8.5, e[1] + 3];
		glow(5, laugh ? 0 : -2, 38, 22, soft(warm, 0.14));
		g.beginPath();
		c.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0] - 2, q[1] + (laugh ? -2.5 : 2))));
		g.lineTo(...t);
		up.slice(0, -5)
			.reverse()
			.forEach(q => g.lineTo(q[0], q[1]));
		g.closePath();
		g.fillStyle = INK;
		g.fill();
		/* lashes lie on the cheek when the eye is shut */
		if (!laugh && !bare)
			for (let i = 0; i < 1 + Math.min(2, S.flick.length); i++) {
				const [x, y] = c[Math.round((0.84 - i * 0.13) * (c.length - 1))],
					len = 4 - i * 0.6;
				fill([[x - 1.8, y + 1.2], [x + 1.2, y + 1.4], [x + len * 0.9, y - len * 0.9]], INK);
			}
		const f = c.filter((_, i) => i % 9 === 0 && i > c.length * 0.16 && i < c.length * 0.86).map(([x, y], i, a) => [x, y + (laugh ? 13 : 21) + (laugh ? 0 : (-11 - y) * 1.55), 1.6 * Math.sin((Math.PI * (i + 0.15)) / (a.length - 0.7)) ** 0.8]);
		if (!few) stroke(f, ink(0.36));
	}

	/* brows: thickest near the nose, running out to the ear */
	{
		const [h, a, b, bow, slope, w] = S.brow,
			t = w * [1.22, 1.6, 0.8][brow] * (1 + bold * 0.45),
			lift = D.up || 0,
			tilt = slope + (D.tilt || 0),
			d = Array.from({length: 9}, (_, i) => {
				const u = i / 8;
				return [mix(a, b, u), h + lift + tilt * (0.5 - u) * 2 - 3.5 * u * u + bow * (4 * u * (1 - u)) * 0.55, t * (0.55 + 1.1 * u) * (1 - ease(0.45, 1, u) * 0.93) * 1.25 * (0.35 + 0.65 * ease(-0.02, 0.16, u))];
			});
		for (const s of [-1, 1]) {
			g.save();
			g.translate(s * ex, ey);
			g.scale(s, 1);
			stroke(d, BROW);
			g.restore();
		}
	}

	/* mouth */
	const wide = 1 + Math.min(bold, 1.2) * 0.24,
		thick = 1 + bold * 0.85,
		line = (p, c = `rgba(0,0,${Math.round(60 - 26 * Math.min(1, bold))},${0.86 + 0.1 * Math.min(1, bold)})`) => stroke(p.map(([x, y, w]) => [x * wide, my + y, w * thick]), c),
		lip = (w, y, a = 0.24) => glow(0, my + y, w, 5.6, soft(warm, a)),
		wide_ = (p, c) => stroke(p.map(([x, y, w]) => [x, my + y, w * thick]), c),
		laugh = (w, h) => {
			const o = curve([[-w, 2], [-w * 0.5, 0.7], [0, 0.2], [w * 0.5, 0.7], [w, 2]]),
				u = curve([[w, 2], [w * 0.9, -h * 0.42], [w * 0.5, -h * 0.9], [0, -h], [-w * 0.5, -h * 0.9], [-w * 0.9, -h * 0.42], [-w, 2]]);
			g.save();
			g.translate(0, my);
			poly([...o, ...u]);
			g.save();
			g.clip();
			g.fillStyle = "rgb(0,0,70)";
			g.fillRect(-60, -60, 120, 120);
			oval(0, -h * 1.02, w * 0.72, h * 0.5, "rgb(0,0,235)");
			fill([...o.map(([x, y]) => [x, y + 1]), [w * 0.84, -h * 0.08], [w * 0.4, -h * 0.17], [0, -h * 0.2], [-w * 0.4, -h * 0.17], [-w * 0.84, -h * 0.08]], white(0.97));
			g.restore();
			g.restore();
			wide_([[-w - 1.6, 3.2, 0.6], [-w * 0.5, 0.9, 2], [0, 0.4, 1.9], [w * 0.5, 0.9, 2], [w + 1.6, 3.2, 0.6]], "rgba(0,0,40,.95)");
			wide_([[w * 0.8, -h * 0.62, 0.4], [w * 0.4, -h * 0.95, 1.4], [0, -h, 1.5], [-w * 0.4, -h * 0.95, 1.4], [-w * 0.8, -h * 0.62, 0.4]], "rgba(0,0,50,.75)");
		};
	if (mood === "happy") laugh(18.5 + bold * 2, 15.5 + bold * 2);
	else if (mood === "surprised") {
		oval(0, my - 2, 7.4 + bold * 1.6, 8.8 + bold * 1.6, ink(0.85));
		oval(0, my - 2, 5.8 + bold, 7.2 + bold, "rgb(0,0,80)");
		oval(0, my - 6.6, 4.2, 3, "rgb(0,0,210)");
	} else if (mood === "sleepy") {
		line([[-14, -1, 0.8], [-6, 0.8, 1.9], [0, -0.6, 2.1], [6, -1.6, 1.9], [14, 0.6, 0.8]]);
		lip(11, -3.8, 0.24);
	} else if (mood === "focus") {
		line([[-17, 1.9, 0.6], [-15, 1, 2.2], [-8, -1, 1.8], [0, -1.7, 2], [8, -1, 1.8], [15, 1, 2.2], [17, 1.9, 0.6]]);
		lip(13, -4.8, 0.26);
	} else if (mouth === 1) line([[-20, 3.6, 0.7], [-16, -1.4, 2.1], [-9.4, -3.8, 2.3], [-3, -1.8, 2.1], [0, 1.2, 1.6], [3, -1.8, 2.1], [9.4, -3.8, 2.3], [16, -1.4, 2.1], [20, 3.6, 0.7]]);
	else if (mouth === 2 && mood === "open") laugh(14 + bold * 2, 10 + bold * 2);
	else {
		const w = shape === 2 ? 23.5 : 22.5,
			d = shape === 2 ? 2.8 : mood === "calm" ? 4.6 : 3.8;
		line([[-w, 3, 0.5], [-w * 0.92, 1.7, 2.6], [-w * 0.56, -d * 0.6, 1.7], [0, -d, 1.9], [w * 0.56, -d * 0.6, 1.7], [w * 0.92, 1.7, 2.6], [w, 3, 0.5]]);
		lip(17, -d - 3.4, 0.32);
	}
	g.restore();
}

/* the place of a cell in the picture: [left, below, width, height] in 0..1. One figure alone has its moods in two lines of four, a picture for everybody one line for each shape */
export const cellAt = (row, mood, rows) => {
	const i = typeof mood === "number" ? mood : MOODS.indexOf(mood),
		n = rows > 1 ? MOODS.length : 4,
		lines = rows > 1 ? rows : 2,
		c = rows > 1 ? row * n + i : i;
	return [(c % n) / n, 1 - (Math.floor(c / n) + 1) / lines, 1 / n, 1 / lines];
};
/* the picture. rows: the eye shapes in it; px: points across a cell: 256 for everybody (a neighbour's face is about 150 points wide on the screen), 512 for one figure alone (in the creator, the largest view, 768 looks the same but takes 25 MB instead of 11) */
export function drawAtlas({rows = [0, 1, 2, 3, 4, 5], px = rows.length > 1 ? 256 : 512, brow = 0, mouth = 0, cheek = 0, eyes} = {}) {
	const [, , w, h] = cellAt(0, 0, rows.length),
		levels = [];
	/* a face that is small on the screen is not the large one made smaller, or mouth and brows melt into the skin: down to 40 points every size has its own drawing with bolder lines. The graphics chip takes the one that fits */
	for (let p = px; p >= 10; p /= 2) {
		const c = document.createElement("canvas"),
			g = ((c.width = Math.round(p / w)), (c.height = Math.round(p / h)), c.getContext("2d")),
			k = p / FACE.w;
		if (p < 40) g.drawImage(levels[levels.length - 1], 0, 0, c.width, c.height);
		else
			rows.forEach((shape, r) =>
				MOODS.forEach((mood, i) => {
					const [x, y] = cellAt(r, i, rows.length);
					g.save();
					g.beginPath();
					g.rect(x * c.width, (1 - y) * c.height - p, p, p);
					g.clip();
					g.translate(x * c.width, (1 - y) * c.height);
					g.scale(k, -k);
					g.translate(-FACE.x0, -FACE.y0);
					drawFace(g, {shape, mood, brow, mouth, cheek, eyes: eyes || EYES, bold: boldOf(p)});
					g.restore();
				})
			);
		levels.push(c);
	}
	return {canvas: levels[0], levels, rows: rows.length, px};
}
/* how bold a face is drawn that is so many points wide (the window FACE) */
export const boldOf = px => Math.max(0, Math.min(2.1, Math.log2(400 / px) * 0.62));

/* the colours. t: a point of the picture (premultiplied); skin, iris, ink (lashes), brow: linear colours, as three.js has them; blush 0..1, 2..3 = the same in orange.
   -> rgb: linear colour of the point; a: how much of the shade of the scene falls on it (white, lights and iris keep nearly all their light). */
export const FACE_GLSL = `
vec4 ffFace(vec4 t,vec3 skin,vec3 iris,vec3 ink,vec3 brow,float blush){
const vec3 G=vec3(.4545),Y=vec3(.299,.587,.114);
vec3 S=pow(max(skin,0.),G),I=pow(max(iris,0.),G),K=pow(max(ink,0.),G),B=pow(max(brow,0.),G);
float dk=1.-smoothstep(.38,.80,dot(S,Y));B*=min(1.,mix(.50,.34,dk)*dot(S,Y)/max(dot(B,Y),.01));
float br=2.*min(t.g,t.b),w=t.r,g=max(t.g-br*.5,0.),m=max(t.b-br*.5,0.),k=max(t.a-t.r-t.g-t.b,0.),v=g/(g+k+.002);
/* iris: pupil, deep, middle, glow */
float mx=max(I.r,max(I.g,I.b));float dn=1.-smoothstep(.42,.64,mx);vec3 n=I/max(mx,.05),mid=n*mix(mx,.94,.65-.40*dn),deep=I*.26+vec3(.14,.075,.17),gl;float wm=smoothstep(.0,.25,n.r-n.b);gl=mix(n,vec3(1.),mix(.24,.15,wm))*mix(mx,1.,.9-.42*dn);gl.g=mix(gl.g,max(gl.r,gl.b),mix(.22,.07,wm));mid.g=mix(mid.g,max(mid.r,mid.b),mix(.13,.04,wm));
vec3 ir=mix(mix(deep*.86,deep,smoothstep(.04,.13,v)),mix(mid,gl,clamp(v*2.-1.,0.,1.)),smoothstep(.10,.52,v));
/* line: thin a deeper skin, full the ink; on the white the shade of the lid */
vec3 ln=mix(S*mix(vec3(.62,.40,.40),vec3(.25,.13,.17),dk),K*mix(1.,.5,dk),smoothstep(.40,.88,k+w));
ln=mix(ln,mix(vec3(.40,.38,.56),vec3(.30,.20,.18),dk),smoothstep(.2,.6,w)*(1.-smoothstep(.16,.45,k)));
ir=mix(vec3(dot(ir,Y)),ir,.94);ln=mix(ln,ir,smoothstep(0.,.035,v));
/* warmth: blush, or lips and tongue. On dark skin the blush is warmer and there is more of it, so that it is seen there as well */
float o=step(1.5,blush),lip=smoothstep(.36,.60,m+k);
vec3 wa=mix(S*mix(mix(vec3(1.,.55,.56),vec3(1.02,.66,.42),o),mix(vec3(1.52,.74,.74),vec3(1.56,.94,.58),o),dk),mix(vec3(.86,.38,.39),vec3(.62,.25,.25),dk),lip);m*=mix((blush-o*2.)*(1.+.8*dk),1.,lip);
vec3 c=S*(1.-w-g-k-m-br)+wa*m+B*br+ln*(g+k)+mix(mix(vec3(.965,.955,.97),vec3(.872,.822,.79),dk),vec3(1.),smoothstep(.955,.985,w))*w;
return vec4(pow(max(c,0.),vec3(2.2)),1.-.85*w-smoothstep(0.,.05,v)*.7*(g+k)-.3*k*(1.-smoothstep(0.,.05,v)));}
`;

/* the two colours of the lines, from the colour of the hair (hex -> hex): lashes nearly dark, brows a deeper tone of the hair */
export function linesOf(hair) {
	const c = [1, 3, 5].map(i => parseInt(String(hair).slice(i, i + 2), 16) / 255),
		hi = Math.max(...c, 0.05),
		hex = a => "#" + a.map(v => n2(v).toString(16).padStart(2, "0")).join(""),
		dark = c.map((v, i) => mix((v / hi) ** 1.3 * 0.25, [0.2, 0.11, 0.15][i], 0.55)),
		k = Math.min(1, 0.56 / hi);
	return {ink: hex(dark), brow: hex(c.map((v, i) => mix((v / hi) ** 1.05 * hi * k, dark[i], hi > 0.6 ? 0.25 : 0.45)))};
}

/* FACE_GLSL without a graphics chip: takes what getImageData gives of a drawn face and puts the colours in (hex; blush as in the shader); where nothing is drawn it stays clear */
export function paintFace(d, {skin = "#f9d3b4", iris = "#a8622f", hair = "#3d2a28", blush = 0.85} = {}) {
	const p = d.data,
		rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255),
		luma = c => c[0] * 0.299 + c[1] * 0.587 + c[2] * 0.114,
		each = (a, b, k) => a.map((v, i) => mix(v, b[i], k)),
		{ink: inkHex, brow: browHex} = linesOf(hair),
		[S, I, K, B0] = [skin, iris, inkHex, browHex].map(rgb),
		dk = 1 - ease(0.38, 0.8, luma(S)),
		B = B0.map(v => v * Math.min(1, (mix(0.5, 0.34, dk) * luma(S)) / Math.max(luma(B0), 0.01))),
		mx = Math.max(...I, 0.05),
		n = I.map(v => v / mx),
		down_ = 1 - ease(0.42, 0.64, mx),
		mid = n.map(v => v * mix(mx, 0.94, 0.65 - 0.4 * down_)),
		warmth = ease(0, 0.25, n[0] - n[2]),
		glow = n.map(v => mix(v, 1, mix(0.24, 0.15, warmth)) * mix(mx, 1, 0.9 - 0.42 * down_)),
		deep = I.map((v, i) => v * 0.26 + [0.14, 0.075, 0.17][i]),
		orange = blush >= 1.5,
		thin = S.map((v, i) => v * mix([0.62, 0.4, 0.4][i], [0.25, 0.13, 0.17][i], dk)),
		rosy = S.map((v, i) => v * mix((orange ? [1.02, 0.66, 0.42] : [1, 0.55, 0.56])[i], (orange ? [1.56, 0.94, 0.58] : [1.52, 0.74, 0.74])[i], dk));
	glow[1] = mix(glow[1], Math.max(glow[0], glow[2]), mix(0.22, 0.07, warmth));
	mid[1] = mix(mid[1], Math.max(mid[0], mid[2]), mix(0.13, 0.04, warmth));
	for (let i = 0; i < p.length; i += 4) {
		const a = p[i + 3] / 255;
		if (!a) continue;
		const w = (p[i] / 255) * a,
			g0 = (p[i + 1] / 255) * a,
			m0 = (p[i + 2] / 255) * a,
			b = 2 * Math.min(g0, m0),
			g = g0 - b / 2,
			k = Math.max(0, a - w - g0 - m0),
			v = g / (g + k + 0.002),
			raw = m0 - b / 2,
			lip = ease(0.36, 0.6, raw + k),
			m = raw * mix((orange ? blush - 2 : blush) * (1 + 0.8 * dk), 1, lip);
		let c = each(each(deep.map(x => x * 0.86), deep, ease(0.04, 0.13, v)), each(mid, glow, Math.max(0, Math.min(1, v * 2 - 1))), ease(0.1, 0.52, v)),
			l = each(thin, K.map(x => x * mix(1, 0.5, dk)), ease(0.4, 0.88, k + w));
		c = each([luma(c), luma(c), luma(c)], c, 0.94);
		l = each(each(l, each([0.4, 0.38, 0.56], [0.3, 0.2, 0.18], dk), ease(0.2, 0.6, w) * (1 - ease(0.16, 0.45, k))), c, ease(0, 0.035, v));
		const wa = each(rosy, each([0.86, 0.38, 0.39], [0.62, 0.25, 0.25], dk), lip),
			wh = each(each([0.965, 0.955, 0.97], [0.872, 0.822, 0.79], dk), [1, 1, 1], ease(0.955, 0.985, w)),
			out = w + g + k + m + b;
		for (let j = 0; j < 3; j++) p[i + j] = (255 * (wa[j] * m + B[j] * b + l[j] * (g + k) + wh[j] * w)) / (out || 1);
		p[i + 3] = 255 * out;
	}
	return d;
}
