/* Small pictures of people and of what can be worn, made on the device from the real 3D character (js/chibi.js): the faces of friends, the strips of the creator, the grid of the closet.
   One small stage draws them one after the other, each only while something on the page waits for it; then the picture stays (as an <img>) until the page is closed, and the stage is given back.
   Where there is no 3D, and until a picture is ready, a drawn face stands in its place (faceSVG). js/app/friends.js (`Faces`) gives in what it knows: three.js, the parts of the characters, whether 3D works. */

import {EYES, FACE, drawFace} from "./people/face.js";

const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
/* the drawn face: four forms of hair (short, bob, long, bun), everything else by colour. FORM: which of them stands for the hair of js/avatar.js */
const FORM = [0, 1, 2, 3, 0, 2, 2, 2, 1, 0, 3, 3, 0, 0, 1, 2];
const BACK = ["", "M9.500 24c0-11 5.500-17 14.500-17s14.500 6 14.500 17c0 5-.5 8-2 10.500h-25c-1.500-2.500-2-5.500-2-10.500z", "M9 24c0-11 6-17 15-17s15 6 15 17c0 7 1 13 1.500 18h-33c.5-5 1.500-11 1.500-18z", ""],
	TOP = "M10.500 25C9 13.500 14.500 7 24 7s15 6.500 13.500 18c-1.500-4.500-3.500-7-6-8.500-5 1.700-11 1.700-15 0-2.500 1.500-4.500 4-6 8.500z";
export function faceSVG({hair = 0, skin = "#f9d3b4", hairC = "#3d2a28", cloth = "#c3b0f0"} = {}) {
	const k = FORM[hair] ?? 0,
		c = x => (/^#[\da-f]{3,8}$/i.test(x) ? x : "#888888"),
		eye = x => `<ellipse cx="${x}" cy="25" rx="1.900" ry="2.600" fill="#43302f"/><circle cx="${x - 0.6}" cy="24" r=".8" fill="#fff"/>`,
		blush = x => `<ellipse cx="${x}" cy="29" rx="2.300" ry="1.400" fill="#ff8f7a" opacity=".5"/>`;
	return `<svg viewBox="0 0 48 48" aria-hidden="true">${k === 3 ? `<circle cx="24" cy="7" r="5.500" fill="${c(hairC)}"/>` : ""}${BACK[k] ? `<path d="${BACK[k]}" fill="${c(hairC)}"/><path d="${BACK[k]}" fill="#2b1d3a" opacity=".16"/>` : ""}<path d="M7 48c0-8.500 7-12.500 17-12.500S41 39.500 41 48z" fill="${c(cloth)}"/><path d="M20 32h8v3.500a4 4 0 0 1-8 0z" fill="${c(skin)}"/><ellipse cx="24" cy="23.500" rx="12.700" ry="11.700" fill="${c(skin)}"/>${eye(18.6)}${eye(29.4)}${blush(15.5)}${blush(32.5)}<path d="M22 29.500q2 1.700 4 0" fill="none" stroke="#a24a4a" stroke-width="1.300" stroke-linecap="round"/><path d="${TOP}" fill="${c(hairC)}"/></svg>`;
}

const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)),
	mix = (a, b, k) => a.map((v, i) => v * (1 - k) + b[i] * k);
const dotOn = g => (x, y, rx, ry, col, a = 1) => {
	g.globalAlpha = a;
	g.fillStyle = col;
	g.beginPath();
	g.ellipse(x, y, rx, ry, 0, 0, 7);
	g.fill();
	g.globalAlpha = 1;
};
/* the real drawing of the face (amounts of light, see people/face.js) with an eye of this colour, K points for a metre of the head */
function faceInk({shape = 0, brow = 0, mouth = 0, eye = "#7a4a2a"}, K) {
	const f = document.createElement("canvas"),
		w = Math.round(FACE.w * K),
		h = Math.round(FACE.h * K),
		q = ((f.width = w), (f.height = h), f.getContext("2d", {willReadFrequently: true}));
	q.translate(w / 2, h);
	q.scale(K, -K);
	q.translate(0, -FACE.y0);
	drawFace(q, {shape, brow, mouth});
	const d = q.getImageData(0, 0, w, h),
		p = d.data,
		mid = rgb(eye),
		light = mix(mid, [255, 255, 255], 0.45),
		ink = [58, 36, 44];
	for (let i = 0; i < p.length; i += 4) {
		if (!p[i + 3]) continue;
		const r = p[i] / 255,
			m = p[i + 1] / 255,
			b = p[i + 2] / 255,
			rest = Math.max(0, 1 - Math.max(r, m, b)),
			sum = r + m + b + rest || 1;
		for (let j = 0; j < 3; j++) p[i + j] = (r * 255 + m * mid[j] + b * light[j] + rest * ink[j]) / sum;
	}
	q.putImageData(d, 0, 0);
	return f;
}
/* one card of 目の形, まゆ, 口, ほっぺ before the real picture is ready: the real face in the own colours, on a simple head */
export function faceCard({cheek = 0, skin = "#f9d3b4", hair = "#3d2a28", ...face} = {}) {
	const N = 160,
		c = document.createElement("canvas"),
		g = c.getContext("2d"),
		dot = dotOn(g),
		f = faceInk(face, 292);
	c.width = c.height = N;
	dot(N / 2, 74, 78, 80, hair);
	dot(N / 2, 86, 69, 65, skin);
	if (cheek !== 1)
		for (const x of [-1, 1])
			if (cheek === 3) for (const [a, b] of [[-8, 0], [0, 4], [8, 0]]) dot(N / 2 + x * 46 + a, 112 + b, 1.8, 1.8, "#b06a4a");
			else dot(N / 2 + x * 46, 113, 12, 7, cheek === 2 ? "#ff9a4d" : "#ff7f8e", 0.42);
	g.drawImage(f, (N - f.width) / 2, 143 - f.height);
	/* the fringe */
	g.fillStyle = hair;
	g.beginPath();
	g.moveTo(8, 84);
	for (const [a, b, x, y] of [[10, 14, 80, 4], [150, 14, 152, 84], [142, 58, 122, 46], [110, 62, 92, 52], [80, 62, 66, 48], [50, 62, 36, 50], [22, 62, 8, 84]]) g.quadraticCurveTo(a, b, x, y);
	g.fill();
	return `<img class="fp" src="${c.toDataURL("image/webp", 0.9)}" alt="">`;
}
/* one card of 身長 and 体型 before the real picture is ready: a small figure, as high and as broad as the choice, beside a line at the height of ふつう */
export const figureSVG = ({ht = 1, bd = 1, skin = "#f9d3b4", hair = "#3d2a28", cloth = "#c3b0f0"} = {}) => {
	const c = x => (/^#[\da-f]{3,8}$/i.test(x) ? x : "#888888"),
		k = [0.82, 1, 1.18][ht] ?? 1,
		b = [0.8, 1, 1.26][bd] ?? 1;
	return `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M5 9.500h38M5 45h38" stroke="${c(hair)}" stroke-width="1" stroke-dasharray="2 2.500" opacity=".35"/><g transform="translate(24 45) scale(${k})"><path d="M${-5 * b} 0v-9h${4 * b}v9zM${b} 0v-9h${4 * b}v9z" fill="${c(skin)}"/><path d="M${-5.6 * b}-7h${11.2 * b}l${-1.4 * b}-11h${-8.4 * b}z" fill="${c(cloth)}"/><circle cx="0" cy="-25" r="10.500" fill="${c(hair)}"/><ellipse cx="0" cy="-23" rx="8.600" ry="7.600" fill="${c(skin)}"/><path d="M-8.800-24c1-6 4-8 8.800-8s7.800 2 8.800 8c-2-3-4-4-5.500-4-3 1.500-5 1.500-7 0-2 .5-4 2-5.100 4z" fill="${c(hair)}"/><ellipse cx="-3.600" cy="-21.500" rx="1.200" ry="1.700" fill="#43302f"/><ellipse cx="3.600" cy="-21.500" rx="1.200" ry="1.700" fill="#43302f"/></g></svg>`;
};

/* The whole character without 3D, in the measures of the real one on its stage (canvas 400 x 480, soles at 428): for a device that cannot draw it, and for a line on which its files take long.
   Hair in ten forms, the real face, the real colours, a skirt or trousers, hats and glasses; the rest of what is worn is only seen in 3D. HAIR: which form stands for the hair of js/avatar.js */
const HAIR = {short: 0, messy: 1, spiky: 1, wolf: 1, center: 2, curls: 3, bob: 4, long: 5, halfup: 5, loose: 6, curly: 6, wave: 6, braids: 7, bun: 8, ponytail: 9, twintails: 10};
export function flatFigure(cv, {hair = "hair_short", hairC = "#3d2a28", skin = "#f9d3b4", cheek = 0, top = "#c3b0f0", bottom = "#4f5d86", skirt = false, shoes = "#5b3324", hat = "", hatC = "#c8553d", glasses = "", glassesC = "#2b2a3c", ht = 1, bd = 1, ...face} = {}) {
	const g = cv.getContext("2d"),
		dot = dotOn(g),
		form = HAIR[hair.replace("hair_", "")] ?? 0,
		hex = (c, to, k) => `rgb(${mix(rgb(c), to, k).map(Math.round)})`,
		dark = c => hex(c, [70, 40, 110], 0.2),
		light = c => hex(c, [255, 255, 255], 0.28),
		k = [0.94, 1, 1.06][ht] ?? 1,
		b = [0.9, 1, 1.12][bd] ?? 1,
		/* a closed form out of curves: [start x, y, then control x, y, end x, y ...]; both: once more on the other side */
		shape = (c, p, both) => {
			for (const m of both ? [1, -1] : [1]) {
				g.fillStyle = c;
				g.beginPath();
				g.moveTo(p[0] * m, p[1]);
				for (let i = 2; i < p.length; i += 4) g.quadraticCurveTo(p[i] * m, p[i + 1], p[i + 2] * m, p[i + 3]);
				g.closePath();
				g.fill();
			}
		},
		box = (c, x, y, w, h, r) => {
			g.fillStyle = c;
			g.beginPath();
			g.roundRect(x, y, w, h, r);
			g.fill();
		};
	g.setTransform(1, 0, 0, 1, 0, 0);
	g.clearRect(0, 0, cv.width, cv.height);
	g.scale(cv.width / 400, cv.height / 480);
	/* 0, 0 is the middle between the soles */
	g.translate(200, 428);
	g.scale(k, k);
	dot(0, 1, 58, 9, "#3b4678", 0.18);
	/* the middle of the head; it is drawn a little larger than its numbers, from the chin up */
	const H = -262,
		back = dark(hairC),
		big = () => (g.save(), g.translate(0, H + 66), g.scale(1.1, 1.1), g.translate(0, -H - 66));
	big();
	/* what hangs behind the body */
	if (form === 4) shape(back, [0, H - 74, -92, H - 72, -86, H + 20, -84, H + 66, -56, H + 76, 0, H + 84, 56, H + 76, 84, H + 66, 86, H + 20, 92, H - 72, 0, H - 74]);
	if (form === 5) shape(back, [0, H - 74, -92, H - 72, -84, H + 20, -84, H + 110, -72, H + 158, 0, H + 172, 72, H + 158, 84, H + 110, 84, H + 20, 92, H - 72, 0, H - 74]);
	if (form === 6) for (const [x, y, r] of [[60, 20, 30], [72, 52, 26], [58, 80, 26], [70, 106, 22]]) for (const m of [1, -1]) dot(x * m, H + y, r, r + 4, back);
	if (form === 7) for (const [y, r] of [[52, 17], [76, 16], [98, 15], [118, 13], [136, 9]]) for (const m of [1, -1]) dot(66 * m, H + y, r, r + 1, y === 136 ? "#ff8f9e" : back);
	if (form === 8) dot(8, H - 84, 34, 32, back);
	if (form === 9) shape(back, [40, H - 60, 118, H - 74, 118, H - 6, 120, H + 60, 88, H + 96, 92, H + 30, 60, H - 10, 48, H - 30, 40, H - 60]);
	if (form === 10) shape(back, [62, H - 52, 132, H - 62, 124, H + 20, 122, H + 96, 92, H + 138, 88, H + 60, 70, H + 10, 60, H - 20, 62, H - 52], true);
	if (form < 4 || form > 6) shape(back, [0, H - 70, -80, H - 66, -76, H + 10, -70, H + 52, -40, H + 62, 0, H + 68, 40, H + 62, 70, H + 52, 76, H + 10, 80, H - 66, 0, H - 70]);
	g.restore();
	/* legs and shoes */
	for (const m of [-1, 1]) {
		box(skirt ? skin : bottom, m * 16 * b - 10 * b, -72, 20 * b, 66, 8);
		if (skirt) box("#ffffff", m * 16 * b - 10 * b, -34, 20 * b, 26, 5);
		shape(shoes, [m * 16 * b - 14 * b, 0, m * 16 * b - 17 * b, -17, m * 16 * b, -17, m * 16 * b + 17 * b, -17, m * 16 * b + 14 * b, 0]);
	}
	if (skirt) {
		shape(bottom, [-30 * b, -102, -44 * b, -62, -47 * b, -54, 0, -44, 47 * b, -54, 44 * b, -62, 30 * b, -102]);
		for (const x of [-22, -7, 8, 23]) shape(dark(bottom), [x * 0.8 * b, -96, x * b, -70, x * 1.3 * b, -51, x * 1.15 * b, -70, x * 0.8 * b + 2, -96]);
	} else box(bottom, -30 * b, -104, 60 * b, 44, 14);
	/* arms, body, a collar */
	for (const m of [-1, 1]) {
		dot(m * 49 * b, -104, 9.5, 10, skin);
		shape(dark(top), [m * 22 * b, -180, m * 44 * b, -178, m * 50 * b, -146, m * 58 * b, -120, m * 57 * b, -108, m * 48 * b, -102, m * 40 * b, -108, m * 38 * b, -140, m * 22 * b, -160]);
	}
	shape(top, [-20 * b, -186, -36 * b, -180, -35 * b, -150, -40 * b, -110, -38 * b, -94, 0, -86, 38 * b, -94, 40 * b, -110, 35 * b, -150, 36 * b, -180, 20 * b, -186]);
	box(hex(skin, [150, 70, 60], 0.14), -11, -200, 22, 20, 8);
	shape(light(top), [2, -168, 12, -184, 22 * b, -186, 26 * b, -176, 18, -166, 8, -162, 2, -168], true);
	big();
	/* head, cheeks, the real face */
	shape(skin, [0, H - 60, -72, H - 58, -67, H + 6, -62, H + 46, -22, H + 58, 0, H + 64, 22, H + 58, 62, H + 46, 67, H + 6, 72, H - 58, 0, H - 60]);
	if (cheek !== 1)
		for (const m of [-1, 1])
			if (cheek === 3) for (const [x, y] of [[-7, 0], [0, 4], [7, 0]]) dot(m * 42 + x, H + 32 + y, 1.8, 1.8, "#b06a4a");
			else dot(m * 42, H + 33, 12, 7, cheek === 2 ? "#ff9a4d" : "#ff7f8e", 0.42);
	const f = faceInk(face, 540);
	g.drawImage(f, -f.width / 4, H + 58 - f.height / 2, f.width / 2, f.height / 2);
	/* the fringe: locks that end between and beside the eyes, a soft shine over them, a lock before each ear */
	const front = {
		0: [-78, H + 14, -66, H - 6, -60, H - 26, -46, H - 4, -36, H - 24, -20, H - 2, -8, H - 28, 10, H - 4, 22, H - 26, 40, H - 4, 52, H - 26, 66, H - 6, 78, H + 14],
		2: [-78, H + 16, -70, H - 12, -48, H - 22, -20, H - 34, -4, H - 58, 22, H - 34, 48, H - 22, 70, H - 12, 78, H + 16]
	};
	for (const m of [1, -1]) shape(hairC, form >= 4 ? [m * 58, H - 30, m * 80, H + 10, m * 70, H + 58, m * 60, H + 40, m * 58, H - 30] : [m * 60, H - 30, m * 82, H, m * 70, H + 30, m * 62, H + 14, m * 60, H - 30]);
	const p = front[form === 2 || form === 5 ? 2 : 0];
	shape(hairC, [...p, 96, H - 78, 0, H - 80, -96, H - 78, p[0], p[1]]);
	if (form === 1) for (const [x, y, u, v] of [[-60, -30, -98, -44], [-52, -52, -74, -84], [-22, -62, -34, -100], [14, -62, 12, -104], [44, -54, 58, -92], [62, -32, 96, -52]]) shape(hairC, [x - 24, H + y + 14, (x + u) / 2 - 18, H + (y + v) / 2, u, H + v, (x + u) / 2 + 22, H + (y + v) / 2 + 6, x + 26, H + y + 16]);
	if (form === 3) for (const [x, y, r] of [[-66, -22, 22], [-52, -52, 24], [-22, -70, 25], [14, -72, 25], [46, -56, 24], [66, -24, 22], [-34, -30, 17], [0, -34, 18], [34, -30, 17]]) dot(x, H + y, r, r, hairC);
	if (form === 10 || form === 9) for (const m of form === 9 ? [1] : [1, -1]) dot(m * 64, H - 46, 10, 12, "#8a6fe0");
	g.strokeStyle = light(hairC);
	g.globalAlpha = 0.7;
	g.lineWidth = 7;
	g.lineCap = "round";
	g.beginPath();
	g.arc(0, H + 6, 66, Math.PI * 1.2, Math.PI * 1.42);
	g.stroke();
	g.beginPath();
	g.arc(0, H + 6, 66, Math.PI * 1.47, Math.PI * 1.52);
	g.stroke();
	g.globalAlpha = 1;
	if (glasses) {
		g.strokeStyle = glassesC;
		g.lineWidth = 3.4;
		for (const m of [-1, 1]) {
			const x = m * EYES.x * 270,
				y = H + 58 - (EYES.y - FACE.y0) * 270;
			g.beginPath();
			if (/star/.test(glasses)) for (let i = 0; i < 10; i++) g.lineTo(x + Math.sin((i * Math.PI) / 5) * (i % 2 ? 15 : 27), y - Math.cos((i * Math.PI) / 5) * (i % 2 ? 15 : 27));
			else g.arc(x, y, 23, 0, 7);
			g.closePath();
			g.stroke();
		}
	}
	const kind = hat.replace("headwear_", "");
	if (kind === "beret") {
		dot(8, H - 64, 82, 27, hatC);
		dot(12, H - 92, 5, 9, dark(hatC));
	} else if (kind === "crown") shape(hatC, [-34, H - 66, -40, H - 96, -44, H - 112, -28, H - 98, -20, H - 88, -8, H - 104, 0, H - 122, 8, H - 104, 20, H - 88, 28, H - 98, 44, H - 112, 40, H - 96, 34, H - 66, 0, H - 58, -34, H - 66]);
	else if (kind === "headphones") {
		g.strokeStyle = hatC;
		g.lineWidth = 10;
		g.beginPath();
		g.arc(0, H - 2, 82, Math.PI * 1.02, Math.PI * 1.98);
		g.stroke();
		for (const m of [-1, 1]) box(dark(hatC), m * 82 - 13, H - 18, 26, 44, 12);
	} else if (kind) {
		/* a cap over the hair, and what makes it a hat with a brim, a cap, a witch's hat … */
		if (kind === "hood_cat") shape(hatC, [30, H - 72, 48, H - 118, 58, H - 120, 74, H - 90, 78, H - 46], true);
		if (kind === "witch") shape(hatC, [-60, H - 60, -14, H - 100, 26, H - 156, 34, H - 100, 60, H - 60]);
		shape(hatC, [-86, H - 30, -92, H - 92, 0, H - 96, 92, H - 92, 86, H - 30, 0, H - 58, -86, H - 30]);
		if (/knit|nightcap/.test(kind)) dot(kind === "knit" ? 0 : 58, H - (kind === "knit" ? 100 : 92), 14, 14, light(hatC));
		if (/straw|bucket|witch|rainhood/.test(kind)) dot(0, H - 42, kind === "bucket" ? 96 : 116, 17, dark(hatC));
		else if (kind === "cap") shape(dark(hatC), [-60, H - 42, -20, H - 22, 40, H - 22, 104, H - 20, 98, H - 34, 60, H - 52, 0, H - 58, -40, H - 54, -60, H - 42]);
		else shape(dark(hatC), [-88, H - 26, 0, H - 56, 88, H - 26, 90, H - 38, 88, H - 46, 0, H - 76, -88, H - 46, -90, H - 38, -88, H - 26]);
	}
	g.restore();
}

/* where the stage stands: the height that is in the middle, how many metres are to be seen, how far the figure is turned, and what is in the middle from left to right */
const VIEW = {
	bust: [1.14, 0.9, 0.22],
	head: [1.15, 1.06, 0.32],
	face: [1.1, 0.72, 0],
	body: [0.68, 0.72, 0.32],
	legs: [0.35, 0.7, 0.32],
	feet: [0.11, 0.42, 0.62],
	back: [0.74, 1.02, 2.6],
	hand: [0.65, 0.72, 0.32, -0.07],
	full: [0.8, 1.72, 0.28]
};
const SIZE = 176,
	FOV = 24;

/* the light on a figure in a picture or on a stage: soft from the front, a warm key a little from above, the shade is lilac (the materials of js/toon.js) */
export const lightUp = (T, sc) => {
	const sun = new T.DirectionalLight("#ffeed8", 1.25);
	sun.position.set(-1.3, 2.1, -4.4);
	sc.add(new T.HemisphereLight("#f3edff", "#ffdcd6", 2.5), sun);
};

/* three: () => three.js, parts: all => {CH, v2} (all: with the wardrobe), off: () => true where 3D does not work, wait: () => true while more pictures are likely */
export function studio({three, parts, off, wait = () => false}) {
	const done = new Map(),
		jobs = new Map();
	let stage = null,
		busy = false,
		bin = 0;
	const at = key => document.querySelectorAll(`[data-fp="${CSS.escape(key)}"]`),
		img = url => `<img class="fp" src="${url}" alt="">`,
		drop = () => {
			if (!stage) return;
			/* a new stage costs time and leaves traces in the shapes: it stays as long as somebody chooses clothes or looks at friends */
			if (wait()) return void (bin = setTimeout(drop, 6000));
			stage.last?.dispose();
			stage.r.dispose();
			stage.r.forceContextLoss();
			stage = null;
		};
	async function open() {
		const [T, C] = [await three(), await parts()];
		if (!C?.v2) throw new Error("no figures");
		if (stage) return stage;
		const r = new T.WebGLRenderer({antialias: true, alpha: true, preserveDrawingBuffer: true});
		r.setPixelRatio(1);
		r.setSize(SIZE, SIZE, false);
		r.toneMapping = T.ACESFilmicToneMapping;
		const sc = new T.Scene();
		lightUp(T, sc);
		return (stage = {T, C, r, sc, cam: new T.PerspectiveCamera(FOV, 1, 0.1, 20)});
	}
	/* look: (CH) => what makeAvatar of js/chibi.js wants */
	async function shoot({look, view = "bust"}) {
		const {T, C, r, sc, cam} = stage,
			o = look(C.CH),
			[mid, high, turn, x = 0] = VIEW[view];
		/* something from the wardrobe; without it (no connection) the drawn picture stays, and the next drawing of the page asks again */
		if (C.CH.lacks(C.v2, o)) {
			await parts(true);
			if (C.CH.lacks(C.v2, o)) return null;
		}
		const a = C.CH.makeAvatar(C.v2, {}, {look: {...o, tall: view === "full" ? o.tall : 1}}),
			d = high / 2 / Math.tan((FOV * Math.PI) / 360);
		sc.add(a.root);
		a.tick(0, {reduced: true});
		a.root.rotation.y = turn;
		cam.position.set(x, mid + d * 0.05, -d);
		cam.lookAt(new T.Vector3(x, mid, 0));
		r.render(sc, cam);
		const url = r.domElement.toDataURL("image/webp", 0.9);
		/* the telephone took the graphics away: the picture is empty. The drawn one stays, nothing is kept, the next job opens a new stage */
		if (r.getContext().isContextLost()) {
			a.dispose();
			stage.last?.dispose();
			r.dispose();
			stage = null;
			return null;
		}
		/* the figure before this one goes only now: its programs were used again */
		stage.last?.dispose();
		stage.last = a;
		sc.remove(a.root);
		return url;
	}
	async function run() {
		if (busy) return;
		busy = true;
		clearTimeout(bin);
		try {
			/* the words of the page come first */
			await new Promise(z => requestAnimationFrame(() => setTimeout(z)));
			while (jobs.size && !off()) {
				const [key, job] = jobs.entries().next().value;
				jobs.delete(key);
				if (done.has(key) || !at(key).length) continue;
				if (!stage) await open();
				const url = await shoot(job());
				if (!url) continue;
				done.set(key, url);
				/* pictures of clothes tried on long ago make room */
				if (done.size > 260) done.delete(done.keys().next().value);
				for (const e of at(key)) e.outerHTML = img(done.get(key));
				await new Promise(z => setTimeout(z));
			}
		} catch (e) {
			console.warn("faces", e);
			jobs.clear();
		}
		busy = false;
		bin = setTimeout(drop, 6000);
	}
	return {
		/* one large picture with nothing behind it, as a canvas (js/share.js): the figure stands, happy, with a hand up. look: as for shoot */
		async large({look}, w, h) {
			while (busy) await new Promise(z => setTimeout(z, 60));
			busy = true;
			clearTimeout(bin);
			try {
				const {T, C, r, sc} = stage || (await open()),
					o = look(C.CH);
				if (C.CH.lacks(C.v2, o)) await parts(true);
				const a = C.CH.makeAvatar(C.v2, {}, {look: o}),
					cam = new T.PerspectiveCamera(FOV, w / h, 0.1, 20),
					d = 0.97 / Math.tan((FOV * Math.PI) / 360),
					out = document.createElement("canvas");
				sc.add(a.root);
				a.pose("waveR").mood("happy").mark(null);
				a.root.rotation.y = 0.2;
				cam.position.set(0, 0.95, -d);
				cam.lookAt(new T.Vector3(0, 0.85, 0));
				r.setSize(w, h, false);
				r.render(sc, cam);
				out.width = w;
				out.height = h;
				out.getContext("2d").drawImage(r.domElement, 0, 0);
				r.setSize(SIZE, SIZE, false);
				a.dispose();
				return out;
			} finally {
				busy = false;
				bin = setTimeout(drop, 6000);
				if (jobs.size) run();
			}
		},
		/* the picture as text for innerHTML. key: the same look, the same key; job: () => {look, view} for shoot; draft: what stands there until it is ready */
		pic(key, job, draft = "") {
			const url = done.get(key);
			if (url) return img(url);
			if (!off()) {
				jobs.set(key, job);
				run();
			}
			return `<span class="fp" data-fp="${esc(key)}">${draft}</span>`;
		}
	};
}
