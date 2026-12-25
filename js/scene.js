/* The drawn world: small landscapes with the houses of the town, for the head of a page or a tall sheet, for empty places and for the way without 3D.
   sceneSVG("record") gives one drawing, 1440 wide and 132 high. It is cut at the sides, never at the ground: a phone sees the 490 points in the middle, a wide screen the whole street.
   The left part of the sky stays empty (there stands the title). Colours are the tokens --sc-… of js/app/app.css, so the evening comes by itself: stars, a moon, lit windows.
   A thing is drawn around its foot: x = 0 is its middle, y = 0 the ground. put(x, y, size, thing) places it. */
const c = n => `fill="var(--sc-${n})"`,
	p = (n, d) => `<path ${c(n)} d="${d}"/>`,
	o = (n, x, y, r, q = r) => `<ellipse ${c(n)} cx="${x}" cy="${y}" rx="${r}" ry="${q}"/>`,
	b = (n, x, y, w, h, r = 0) => `<rect ${c(n)} x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/>`,
	l = (n, w, d) => `<path fill="none" stroke="var(--sc-${n})" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" d="${d}"/>`,
	put = (x, y, s, t) => `<g transform="translate(${x} ${y})${s === 1 ? "" : ` scale(${s})`}">${t}</g>`,
	turn = (a, t) => `<g transform="rotate(${a})">${t}</g>`,
	many = (n, f) => Array.from({length: n}, (_, i) => f(i)).join("");
const star = (n, x, y, r) =>
	`<path ${c(n)} stroke="var(--sc-${n})" stroke-width="${r * 0.4}" stroke-linejoin="round" d="M${many(10, i => {
		const a = (i / 5 - 0.5) * Math.PI,
			q = i % 2 ? r * 0.5 : r;
		return (i ? "L" : "") + (x + Math.cos(a) * q).toFixed(1) + " " + (y + Math.sin(a) * q).toFixed(1);
	})}z"/>`;
/* a window or a door with a round top; windows are lit in the evening */
const arch = (n, x, y, w, h) => p(n, `M${x - w / 2} ${y}v${w / 2 - h}a${w / 2} ${w / 2} 0 0 1 ${w} 0v${h - w / 2}z`),
	win = (x, y, w = 8, h = 11) => arch("trim", x, y + 1.6, w + 3.2, h + 3.2) + arch("win", x, y, w, h) + l("trim", 1, `M${x} ${y}v${-h}M${x - w / 2} ${y - h * 0.4}h${w}`),
	door = (n, x, w = 11, h = 19) => arch("trim", x, 0, w + 4, h + 2) + arch(n, x, 0, w, h) + o("win", x, -h * 0.64, w * 0.2, w * 0.26) + o("sun", x + w * 0.3, -h * 0.34, 0.9),
	/* a striped awning: n stripes of 5 */
	awning = (n, x, y, k) => many(k, i => p(i % 2 ? "trim" : n, `M${x + i * 5} ${y}h5v5a2.5 2.5 0 0 1-5 0z`)),
	box = (x, y, w) => b("wood", x, y, w, 3, 1) + many(Math.round(w / 4), i => o(i % 2 ? "leaf1" : "leaf", x + 2 + i * 4, y - 0.8, 2.6) + (i % 2 ? "" : o("red", x + 2.5 + i * 4, y - 2, 1)));

const HOUSE = {
	library:
		p("dome", "M-27-45a27 29 0 0 1 54 0z") + p("dome1", "M-27-45a27 29 0 0 1 20-28c-8 7-10 17-10 28z") + l("dome2", 1.3, "M0-74v28M10-72c5 7 7 16 7 26") + b("trim", -3.5, -79, 7, 6, 1) + p("dome", "M-5-78l5-7 5 7z") + o("sun", 0, -86, 1.8) +
		b("wall2", -48, -37, 96, 34, 2) + b("wall", -48, -37, 40, 34, 2) + b("trim", -51, -40, 102, 5, 2) + win(-37, -11, 10, 17) + win(37, -11, 10, 17) +
		p("trim", "M-33-37L0-57 33-37z") + p("wall2", "M-23-39.500L0-53 23-39.500z") + b("red", -9, -60, 19, 4, 1.4) + b("navy", -11, -56, 20, 4, 1.4) + b("trim", 6, -55.5, 3, 3) + b("wall", -28, -37, 56, 34) + arch("wood", 0, -3, 15, 25) + o("sun", 4, -13, 1) +
		many(4, i => b("trim", [-26, -15, 10, 21][i], -37, 5, 34, 2)) + b("trim", -54, -4, 108, 4, 1.5),
	cafe:
		b("brick", 24, -52, 18, 52, 2) + b("brick2", 33, -52, 9, 52, 2) + win(33, -32, 7, 11) +
		p("trim", "M21-54h24l-3 4H24z") + p("red", "M23-70h20v5a9 9 0 0 1-9 9h-2a9 9 0 0 1-9-9z") + p("red1", "M23-70h6v13a9 9 0 0 1-6-8z") + l("red", 2.6, "M43-67c7-1 6 8-2 7") + o("wood", 33, -70, 10, 2.4) + o("trim", 33, -70.5, 6, 1.2) + l("cloud", 2.4, "M33-75c-9-6-4-12 0-7 4-5 9 1 0 7") +
		p("wall", "M-36 0v-31L-7-66l28 35V0z") + p("wall2", "M4 0v-52l17 21V0z") + p("red", "M-45-26C-33-34-19-52-12-72q5-6 10 0C6-52 14-38 28-26l-5 6C10-30 0-42-7-58c-8 17-18 29-32 38z") + p("red1", "M-45-26C-33-34-19-52-12-72q3-4 6-3.400C-13-52-26-34-42-23z") + star("sun", -7, -80, 4.2) + o("trim", -7, -44, 5.4) + o("win", -7, -44, 4) +
		b("wood", -36, -8, 57, 8) + awning("teal", -36, -29, 5) + b("trim", -34, -23, 21, 15, 2) + b("win", -32, -22, 17, 12, 1) + door("teal", 1) + awning("red", 24, -22, 4) + b("win", 27, -16, 12, 8, 1),
	flower:
		b("wall", -30, -32, 60, 32, 4) + b("wall2", 8, -32, 22, 32, 4) + b("trim", 12, -24, 21, 24, 3) + b("win", 14, -21, 17, 12, 2) + l("trim", 1, "M22.5-21v12") + b("teal", 13, -7, 19, 7, 1) + door("pink2", -13, 12, 21) + win(3, -10, 7, 10) +
		p("pink2", "M-39-30C-31-42-25-50-21-60h42c4 10 10 18 18 30a6 6 0 0 1-11 2 7 7 0 0 1-12 1 7 7 0 0 1-12 0 7 7 0 0 1-12 0 7 7 0 0 1-12-1 6 6 0 0 1-10-2z") + p("pink", "M-39-30C-31-42-25-50-21-60H4c-2 12-3 22-6 33a7 7 0 0 1-10 0 7 7 0 0 1-12-1 6 6 0 0 1-15-2z") + l("pink2", 1.2, "M-19-57q-9 12-12 27M-10-57q-4 12-5 28") + l("pink1", 1.6, "M-24-48q-5 7-8 13") + p("leaf", "M4-30c6-9 24-10 33 2-9 5-24 6-33-2z") +
		many(5, i => put(0, -63, 1, turn(i * 42 - 84, o("pink2", 0, -11, 9.5, 12)))) + many(4, i => put(0, -61, 1, turn(i * 46 - 69, o("pink", 0, -8.5, 8, 11)))) + many(3, i => put(0, -59, 1, turn(i * 62 - 62, o("pink1", 0, -5.5, 7, 7.5)))) + o("sun2", 0, -61, 6.5, 4.5) + o("sun", 0, -62, 6.5, 4.5) + box(-3, -7, 13),
	school:
		b("wall", -50, -28, 100, 28, 3) + b("wall2", 14, -28, 36, 28, 3) + p("green", "M-57-26l10-20q1.5-3 5-3h84q3.5 0 5 3l10 20z") + p("green1", "M-57-26l10-20q1.5-3 5-3h26l-10 23z") + b("trim", -58, -29, 116, 4, 2) +
		b("sun", -14, -87, 9, 7, 3.5) + b("sun", 5, -87, 9, 7, 3.5) + l("trim", 3, "M-12-50l-5 5M12-50l5 5") + o("red2", 2, -66, 19.5) + o("red", 0, -66, 19.5) + o("trim", 0, -66, 16) + l("navy", 1.8, "M0-66v-11M0-66l7 5") + o("red", 0, -66, 1.8) + many(4, i => put(0, -66, 1, turn(i * 90, b("navy", -0.7, -14, 1.4, 3, 0.7)))) + l("red", 1.2, "M-3-58q3 2.6 6 0") + o("pink", -8, -60, 2, 1.3) + o("pink", 8, -60, 2, 1.3) +
		many(4, i => win([-41, -26, 26, 41][i], -9, 9, 12)) + box(-47, -5, 26) + box(21, -5, 26) + p("trim", "M-17-22L0-34l17 12z") + p("green", "M-11-24L0-31.5 11-24z") + b("trim", -13, -22, 26, 22) + b("teal", -10, -19, 9.5, 19, 1) + b("teal", 0.5, -19, 9.5, 19, 1) + b("win", -8, -16, 5.5, 8, 1) + b("win", 2.5, -16, 5.5, 8, 1) + p("red", "M17 0v-22l2.5-4 2.5 4V0z"),
	light:
		o("glow", 6, -83, 26, 15) + p("trim", "M-10 0l4-66h24l4 66z") + p("wall2", "M9 0v-66h9l4 66z") + p("red", "M-7.5-42l1-16 25 7.5 1 16zM-9.5-12l1.3-18 29 8.5 1.2 17.500z") + p("red2", "M9-49l9.5 2.5 1 12-10.5-3zM9-25.500l11.8 3.4 1.2 17.6-13-3.800z") + b("trim", -13, -69, 38, 5, 2.5) + l("red", 1.6, "M-11-74h34M-10-74v5M22-74v5M-2-74v5M14-74v5") + b("lantern", -3, -88, 18, 20, 3) + l("trim", 1.2, "M6-88v20M0-88v20M12-88v20") + p("red", "M-7-87C-2-98 14-98 19-87z") + o("sun", 6, -97, 2) + win(6, -47, 6, 8) +
		b("wall", -36, -22, 32, 22, 2) + p("red", "M-42-20L-20-41 2-20l-4 4-18-16-18 16z") + p("red1", "M-42-20L-20-41l3 3-21 22z") + door("teal", -25, 10, 18) + win(-11, -7, 6, 8),
	station:
		p("navy", "M22-42h26q5 0 6 4l5 13H20z") + star("sun", 36, -35, 2) + star("sun", 47, -30, 1.6) + b("wall2", 22, -26, 34, 26, 2) + b("win", 28, -20, 22, 13, 3) + l("trim", 1.2, "M39-20v13M28-14h22") +
		p("trim", "M-40 0v-24c0-9 9-10 9-24C-31-68-17-80-4-80s27 12 27 32c0 14 8 15 8 24V0z") + p("wall", "M-36 0v-22c0-9 9-12 9-26C-27-66-15-76-4-76s23 10 23 28c0 14 8 17 8 26V0z") + p("wall2", "M10 0v-70c6 5 9 13 9 22 0 14 8 17 8 26V0z") +
		o("sun", -4, -52, 17.5) + o("navy", -4, -52, 15) + p("navy1", "M-17-45q5-5 9-1 4-4 8 0 4-3 9 1a15 15 0 0 1-26 0z") + p("sun", "M-7-63a10 10 0 1 0 9 14 8.5 8.5 0 0 1-9-14z") + star("sun", 3, -58, 1.8) + star("sun", 5, -50, 1.2) + awning("navy", -22, -28, 7) + door("teal", -5, 16, 21) + b("brick", -36, -7, 18, 7, 1) + b("brick", 9, -7, 18, 7, 1) +
		/* the station master */
		put(38, 0, 1, o("navy", 0, -6, 4.5, 6) + o("trim", 0, -5, 3, 4.5) + o("navy", 0, -11.5, 3.8) + o("trim", 0, -11, 2.6, 2) + p("sun", "M-1.5-10.500h3l-1.5 2z") + b("red", -4, -16, 8, 3, 1.5)),
	daruma:
		b("wood", -46, -24, 92, 21) + b("wall", -43, -21, 26, 15) + b("wall", 20, -21, 23, 15) + b("win", -42, -20, 24, 12) + b("win", 21, -20, 21, 12) + l("wood", 1.2, "M-34-21v14M-26-21v14M-42-14h24M28-21v14M35-21v14M21-14h21") + b("wood2", -12, -22, 26, 22) + b("win", -9, -13, 9, 13) + b("win", 2, -13, 9, 13) + b("navy", -11, -21, 24, 9, 1) + star("trim", 1, -16.5, 2.2) + b("stone", -50, -4, 100, 4, 1.5) +
		p("trim", "M-62-21c13-3 21-12 25-23h74c4 11 12 20 25 23l-2 3H-60z") + p("navy", "M-62-22c14-4 21-12 26-25h72c5 13 12 21 26 25-9 1-17-1-22-3h-80c-5 2-13 4-22 3z") + p("navy1", "M-62-22c14-4 21-12 26-25h16c-4 9-7 16-10 22h-10c-5 2-13 4-22 3z") + p("trim", "M-15-24C-9-27-4-32 1-37c5 5 10 10 16 13l-2 4C9-23 5-27 1-31c-4 4-8 8-14 11z") + star("sun", 1, -25.5, 2) + b("wood", -15, -53, 32, 8) + b("wall", -12, -52, 26, 4) + p("navy", "M-20-52h42l-4-5h-34z") +
		put(1, -57, 1, o("red2", 1.5, -15, 16.5, 16) + o("red", 0, -15, 16.5, 16) + o("trim", 0, -15, 11.5, 9) + l("sun", 1.6, "M-9-5q4 4 9 4t9-4") + o("trim", -4.5, -16, 3.6) + o("navy", -4.5, -16, 1.9) + o("wall2", 4.5, -16, 3.6) + l("navy", 1.8, "M-8-21.500q3-2 6 0M2-21.500q3-2 6 0") + l("red2", 1.3, "M-2-10q2 1.5 4 0") + p("trim", "M-15-22c8-5 22-5 30 0l1 4c-9-5-23-5-32 0z") + o("red", 0, -25, 1.8)) +
		o("lantern", -17, -18, 3, 4) + o("lantern", 19, -18, 3, 4),
	cat:
		b("wall2", -26, -58, 52, 58, 3) + b("wall", -26, -58, 34, 58, 3) + b("trim", -31, -32, 62, 4, 2) + b("trim", -32, -61, 64, 5, 2.5) + awning("sun", -30, -27, 12) + win(-14, -38, 8, 12) + win(1, -38, 8, 12) + win(16, -38, 8, 12) + door("blue", -14, 11, 19) + b("trim", -2, -19, 23, 14, 2) + b("win", 0, -17, 19, 10, 1) + box(-27, -31, 20) + l("leaf", 3, "M25-56c3 5-1 7 2 12s-1 6 1 10") +
		l("sun", 1.8, "M20-60v-24") + p("sun", "M2-80c4-12 32-12 36 0z") + p("trim", "M14-80c0-8 3-9 6-9s6 1 6 9z") +
		/* the cat sleeps on the roof */
		put(-10, -60, 1, o("sun2", 2, -5.5, 14, 7) + o("trim", 0, -5, 13, 6.5) + p("sun2", "M3-11q8 0 9 6-6 1-9-6z") + p("trim", "M-15-10l1-6 4 3h3l4-3 1 6z") + o("trim", -8.5, -7.5, 7, 5.5) + l("navy", 1, "M-12.5-8q1.2 1.2 2.4 0M-7-8q1.2 1.2 2.4 0") + o("pink", -13, -5.5, 1.2, 0.8) + o("pink", -4, -5.5, 1.2, 0.8) + l("trim", 3, "M12-3c5 2 7 5 5 9")),
	wizard:
		p("lilac", "M-32-34C-20-46-17-64-7-79c5-7 16-9 22-4 4 4 3 9 1 11-1-5-5-6-8-3 4 14 12 29 24 41z") + p("lilac2", "M8-75c4 14 12 29 24 41H10C14-48 11-62 5-74z") + p("navy", "M-21-49q21 9 42-1l3 5.500q-24 10-48 1z") + l("sun", 1, "M15-72v4") + star("sun", 15, -64, 4) + star("sun", -8, -59, 2.6) + star("sun", 2, -45, 3.6) +
		b("lilac1", -29, -32, 58, 32, 6) + p("lilac", "M8-32h15q6 0 6 6v20q0 6-6 6H8z") + many(7, i => o("cloud2", -30 + i * 10, -31, 7, 5.5)) + many(7, i => o("cloud", -30 + i * 10, -33, 7, 5.5)) + o("sun", -11, -11, 12.5) + o("navy", -11, -11, 10.5) + star("win", -11, -11, 5) + win(17, -9, 10, 11) + l("wood", 2, "M36 0c1-8-2-10 0-17") + star("sun", 36, -19, 2.6),
	stars:
		b("wall", -34, -30, 68, 30, 3) + b("wall2", 8, -30, 26, 30, 3) + p("blue", "M-31-42a31 32 0 0 1 62 0z") + p("blue1", "M-31-42a31 32 0 0 1 22-31c-8 8-11 19-11 31z") + p("navy", "M-1-73q9-1 15 3l-9 20-10-4z") +
		put(4, -62, 1, turn(-32, b("lilac2", -7, -20, 14, 22, 3) + b("lilac1", -7, -20, 6, 22, 3) + b("sun", -9, -28, 18, 10, 3) + b("sun1", -9, -28, 6, 10, 3))) + l("sun", 0.9, "M12-56l5-5 5 4 2 5") + o("sun", 12, -56, 1.4) + o("sun", 17, -61, 1.4) + o("sun", 22, -57, 1.4) + b("trim", -36, -44, 72, 4, 2) + b("navy", -34, -40, 68, 10) + many(5, i => star("sun", -26 + i * 13, -35, 1.9)) + l("sun", 1.3, "M-37-50h74M-35-50v6M-18-50v6M0-50v6M18-50v6M35-50v6") + arch("blue", -15, 0, 20, 27) + arch("trim", -15, 0, 15, 23) + arch("blue1", -15, 0, 11, 20) + p("sun", "M-15-15a3.5 3.5 0 1 0 3.5 4.5 3 3 0 0 1-3.5-4.500z") + win(9, -8, 8, 13) + win(24, -8, 8, 13) +
		/* a rabbit looks through a glass of its own */
		put(44, 0, 1, o("trim", 0, -5, 4, 5) + o("trim", 1, -11, 3.3) + l("trim", 2, "M0-14v-6M2.5-14l1.5-5") + o("navy", 2.3, -11.5, 0.7) + l("navy", 2.4, "M4-10l7-4") + l("wood", 1, "M7-11l-2 11M7-11l3 11")),
	green:
		p("glass", "M-26-22c0-22 12-32 26-32s26 10 26 32V0h-52z") + p("leaf", "M-22 0c-3-9 2-13 6-10 0-9 9-10 11-3 3-10 13-8 12 1 7-5 15-1 15 12z") + p("leaf1", "M-22 0c-3-9 2-13 6-10 2 4-1 7-1 10z") + o("red", -9, -9, 1.7) + o("sun", 11, -7, 1.7) + l("trim", 1.7, "M-26 0v-22c0-22 12-32 26-32s26 10 26 32V0M-26-22h52M0-54V0M-14-22c0-14 5-26 14-32 9 6 14 18 14 32") + b("brick", -30, -4, 60, 4, 1.5) + l("wood", 4, "M0-54q-2-8 1-15") + many(5, i => put(1, -69, 1, turn(i * 52 - 104, p(i % 2 ? "leaf1" : "leaf", "M-3 0Q-6-12 0-19 6-12 3 0z")))) + door("wood", -2, 12, 20) +
		/* a watering can as big as a room */
		b("brick2", 27, -21, 22, 21, 2) + win(38, -5, 8, 10) + p("sun", "M29-39h20l2 18H27z") + l("sun2", 2.6, "M49-36c8-2 9 12 1 11M28-27L16-38") + p("sun2", "M10-37l8-6 3 4-8 6z") + many(5, i => o("trim", 32 + (i % 3) * 6, -34 + (i > 2) * 7, 1.3)) + l("water", 1.6, "M11-34c-3 5-3 9-2 14M14-34c-2 5-2 9-1 14"),
	home:
		b("wall", -27, -28, 54, 28, 3) + b("wall2", 8, -28, 19, 28, 3) + b("brick", 12, -57, 9, 18, 1.5) + b("trim", 10, -59, 13, 4, 1.5) + o("cloud", 18, -65, 4) + o("cloud", 23, -71, 5.5) + p("red", "M-5-56q5-4 10 0l31 28q3 5-3 6h-66q-6-1-3-6z") + p("red1", "M-5-56q2-2 5-2c-7 14-15 25-24 36h-9q-6-1-3-6z") + o("trim", 0, -38, 6) + o("win", 0, -38, 4.4) + star("sun", 0, -61, 4) + door("teal", 0, 12, 19) + win(-17, -7, 9, 11) + win(17, -7, 9, 11) + box(-24, -4, 14) + box(10, -4, 14)
};
const tree = o("grass2", 1, 0, 11, 2) + b("wood", -2.5, -15, 5, 15, 2) + o("leaf2", 4, -23, 13, 12) + o("leaf", -4, -24, 12, 11) + o("leaf", 3, -32, 11, 10) + o("leaf1", -4, -33, 7, 6),
	pop = o("grass2", 1, 0, 7, 1.5) + b("wood", -1.5, -7, 3, 7) + p("leaf2", "M-8-13C-8-26-3-38 1-41c5 4 9 15 9 28C10-3-8-3-8-13z") + p("leaf1", "M-8-13C-8-26-3-38 1-41c2 6 0 19-2 33-4 1-7-1-7-5z"),
	rosy = o("grass2", 1, 0, 9, 2) + b("wood", -2, -13, 4, 13, 2) + o("pink2", 4, -20, 11, 10) + o("pink", -4, -21, 11, 10) + o("pink", 2, -28, 9, 8) + o("pink1", -4, -27, 6, 5),
	bush = o("leaf2", 4, -4, 9, 6) + o("leaf", -4, -4, 9, 7) + o("leaf1", -6, -7, 4, 3),
	tulip = n => l("leaf2", 1.4, "M0 0v-7") + p("leaf", "M0-1q-5 0-5-5 5 0 5 5zM0-1q5 0 5-5-5 0-5 5z") + p(n, "M-3.2-12l1.6 2L0-12.5 1.6-10l1.6-2v3.500a3.2 3.2 0 0 1-6.4 0z"),
	bed = tulip("red") + put(9, 1, 1, tulip("sun")) + put(18, 0, 1, tulip("pink")),
	lantern = o("glow", 0, -31, 16) + b("navy", -1.3, -26, 2.6, 26, 1) + b("navy", -4, -2, 8, 2, 1) + p("lantern", "M-4-35h8l-1.5 9h-5z") + p("navy", "M-6-34.500l6-5 6 5z") + o("sun", 0, -40.5, 1.4),
	bird = o("blue", 0, -3.5, 4, 3.3) + o("blue", 3, -6.5, 2.6) + p("sun", "M5.4-7l2.6.800-2.6.900z") + p("blue", "M-3-4l-5-2 2 4z") + o("trim", 1, -2.5, 2.3, 1.8) + o("navy", 3.6, -7, 0.6),
	sheep = l("navy", 1.8, "M-4-3v3M4-3v3") + o("cloud", 0, -7, 8, 5.5) + o("cloud", -4, -10, 4) + o("cloud", 3, -10.5, 4) + o("navy", 8, -9, 2.8, 3.3) + o("cloud", 7.5, -12.5, 2.5, 1.6),
	balloon = p("red", "M-11-29a11 12 0 0 1 22 0c0 8-6 11-7 16h-8c-1-5-7-8-7-16z") + p("trim", "M-6-39a11 12 0 0 1 5-2v28h-2.500C-4-19-8-26-6-39zM6-39a11 12 0 0 0-5-2v28h2.500C4-19 8-26 6-39z") + l("wood", 0.7, "M-3.5-13l.700 5M3.5-13l-.700 5") + b("wood", -3.5, -8, 7, 6, 1.5) + star("sun", 0, -28, 2.5),
	cloud = o("cloud2", -20, 3, 17, 8) + o("cloud2", 20, 3, 17, 8) + o("cloud2", 0, 1, 20, 11) + o("cloud", -20, 0, 16, 8) + o("cloud", 20, 0, 16, 8) + o("cloud", -7, -7, 13, 12) + o("cloud", 9, -4, 12, 10) + b("cloud", -24, -2, 48, 9, 4),
	mill = p("trim", "M-9 0l3-32H6L9 0z") + p("wall2", "M2 0v-32h4L9 0z") + p("red", "M-9-31Q0-46 9-31z") + door("teal", 0, 7, 11) + put(0, -32, 1, many(4, i => turn(i * 90 + 20, b("wood", -0.7, -23, 1.4, 23) + b("trim", 0.7, -23, 6, 17, 1) + l("wall2", 0.7, "M.700-17h6M.700-11.500h6"))) + o("sun", 0, 0, 2)),
	wagon = b("navy", -15, -17, 30, 13, 3) + b("sun", -15, -8, 30, 1.5) + many(3, i => b("win", -12 + i * 8.5, -14, 6, 5, 1.5)) + o("wood", -8, -3, 3) + o("wood", 8, -3, 3) + b("navy", 14, -6, 5, 1.5),
	engine = b("navy", -14, -21, 13, 17, 2) + b("win", -11, -18, 7, 6, 1.5) + b("navy", -3, -15, 21, 11, 4) + b("sun", 4, -15, 2, 11) + b("navy", 9, -22, 5, 8, 1) + b("red", 8, -23, 7, 2.5, 1) + o("glow", 21, -10, 9) + o("lantern", 18, -10, 2.2) + many(3, i => o("red", -9 + i * 9, -3, 3.2)) + o("cloud", 9, -29, 4) + o("cloud", 2, -33, 5.5) + o("cloud", -8, -35, 4),
	cart = o("sun", -9, -4, 4) + o("sun", 10, -4, 4) + b("teal", -16, -17, 32, 12, 2) + star("sun", 0, -11, 3) + l("trim", 1.5, "M-14-17v-13M14-17v-13") + o("red", -8, -19, 3) + o("sun", -2, -19, 3) + o("leaf1", 4, -19, 3) + o("pink", 10, -19, 3) + awning("red", -17.5, -35, 7),
	fount = o("glow", 0, -22, 26) + p("trim", "M-22-8h44l-3 8h-38z") + o("water", 0, -8, 20, 3) + b("trim", -3, -22, 6, 14, 2) + p("trim", "M-12-24h24l-5 5H-7z") + l("water", 2, "M-10-23q-5 4-5 14M10-23q5 4 5 14") + star("sun", 0, -33, 7),
	flags = (x, y, w, n) => l("trim", 0.9, `M${x} ${y}q${w / 2} 16 ${w} 0`) + many(n, i => {
		const k = (i + 0.5) / n;
		return put(x + w * k, +(y + 32 * k * (1 - k)).toFixed(1), 1, p(["red", "sun", "teal", "pink"][i % 4], "M-3 0h6l-3 6z"));
	}),
	pencil = p("sun", "M-4 0v-30h8V0z") + p("sun2", "M1 0v-30h3V0z") + p("wall", "M-4-30l4-8 4 8z") + p("navy", "M-1.5-35l1.5-3 1.5 3z") + b("pink", -4, -4, 8, 4, 1),
	/* the wire is loose, a bird waits on it */
	pole = b("wood", -2, -46, 4, 46, 1) + b("wood", -11, -42, 22, 3, 1) + o("trim", -9, -44, 1.8) + o("trim", 9, -44, 1.8) + l("navy", 1.2, "M9-44c14 12 22 4 24 18l-3 5m3-5l4 4") + put(-4, -46, 1, bird);

const sea = p("water", "M560 132V101q12-4 24 0t24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0v31z") + l("trim", 1.5, "M590 108q6-3 12 0M660 107q6-3 12 0M716 112q6-3 12 0"),
	boat = p("trim", "M-14-6h28L8 0H-8z") + p("wall2", "M0-6h14L8 0H0z") + p("trim", "M0-7v-16l11 16z") + p("wall2", "M-2-7v-12L-10-7z");
/* what stands in the middle of a kind (472 to 968 is what a phone sees; the title lies over the left half, above y = 70), and the houses beside it on a wide screen */
const KIND = {
	/* little trees that grow from day to day */
	record: () => many(6, i => put(540 + i * 34, 103, 0.42 + i * 0.1, i % 2 ? rosy : tree)) + put(774, 102, 0.62, fount) + put(866, 100, 0.86, HOUSE.library) + put(938, 101, 0.8, tree),
	exam: () => put(560, 103, 0.7, pop) + many(4, i => put(612 + i * 15, 104 - (i % 2), 0.62 + i * 0.09, pencil)) + put(716, 101, 0.56, HOUSE.school) + put(872, 101, 0.87, HOUSE.daruma) + put(790, 103, 0.66, rosy) + put(948, 103, 0.8, tree),
	settings: () => put(562, 103, 0.7, sheep) + put(598, 105, 0.6, sheep) + put(668, 101, 0.8, mill) + put(756, 101, 0.66, HOUSE.green) + put(868, 101, 0.98, HOUSE.wizard) + put(942, 103, 0.76, pop),
	story: () => sea + put(622, 108, 0.8, boat) + p("grass", "M762 132c2-16 8-32 26-34 40-5 80-6 200 0v34z") + put(716, 60, 0.5, balloon) + put(862, 99, 0.96, HOUSE.light) + put(934, 101, 0.84, tree) + put(812, 101, 0.9, bush),
	friends: () => put(560, 103, 0.66, rosy) + put(602, 105, 1, bird) + put(622, 106, 1, `<g transform="scale(-1 1)">${bird}</g>`) + put(700, 101, 0.7, HOUSE.flower) + flags(728, 52, 104, 7) + put(782, 102, 0.8, lantern) + put(872, 101, 0.98, HOUSE.cafe) + put(944, 103, 0.76, tree),
	store: () => put(560, 103, 0.72, tree) + put(604, 104, 0.8, bed) + put(692, 102, 0.98, cart) + flags(716, 58, 100, 7) + put(766, 103, 0.72, pop) + put(860, 101, 0.98, HOUSE.flower) + put(938, 60, 0.9, balloon),
	quest: () => many(5, i => put(540 + i * 32, 104 - i * 0.6, 0.8, l("wood", 1.6, "M0 0v-17") + p(["red", "sun", "teal", "pink", "blue"][i], "M0-17l11 4-11 4z"))) + put(766, 102, 0.5, HOUSE.wizard) + put(824, 103, 0.62, tree) + put(893, 101, 0.92, HOUSE.stars),
	/* a train with seven parts: a week */
	plan: () => l("wood", 2, "M472 107h500") + many(6, i => put(520 + i * 25.5, 107, 0.78, wagon)) + put(674, 107, 0.86, engine) + put(752, 100, 0.72, tree) + put(860, 101, 0.98, HOUSE.station) + put(944, 103, 0.76, pop),
	home: () => put(560, 103, 0.7, tree) + put(606, 104, 0.8, bed) + put(716, 101, 0.62, HOUSE.cat) + l("wood", 1, "M764 70q26 10 52 0M764 70v32M816 70v32") + many(3, i => put(774 + i * 14, 73 + (i === 1) * 2, 1, p(["red", "trim", "blue"][i], "M-4 0h8v8h-8z"))) + put(872, 101, 1.1, HOUSE.home) + put(944, 103, 0.76, tree),
	/* while the town is being made: three of its houses, near enough for a phone */
	town: () => put(588, 103, 0.7, tree) + put(638, 101, 0.68, HOUSE.cafe) + put(678, 104, 0.6, rosy) + put(724, 101, 0.8, HOUSE.library) + put(775, 103, 0.6, tree) + put(812, 101, 0.68, HOUSE.flower) + put(850, 104, 0.7, bed) + put(616, 54, 0.46, balloon),
	offline: () => put(566, 103, 0.7, sheep) + put(690, 102, 0.9, pole) + put(772, 103, 0.7, tree) + put(856, 101, 0.98, HOUSE.cat) + put(934, 102, 0.8, lantern)
};
/* the houses of the places, for the way there: sceneSVG("grand") */
const PLACE = {grand: ["library", 0.86], class: ["school", 0.86], bloom: ["flower"], train: ["station"], cafe: ["cafe"], light: ["light", 0.94], obs: ["stars"], green: ["green"], wa: ["daruma", 0.87], roof: ["cat"], night: ["wizard"], my: ["home"]},
	/* a phone sees 603 to 837 of it */
	road = ([h, s = 0.98]) =>
		put(590, 103, 0.8, tree) + put(622, 104, 0.7, rosy) + put(640, 105, 0.9, bed) + put(720, 102, s, HOUSE[h]) + put(800, 104, 0.8, lantern) + put(826, 103, 0.75, tree) + put(856, 104, 0.8, pop) + put(640, 58, 0.5, balloon);
const SIDE = {library: 0.8, daruma: 0.76, station: 0.82, light: 0.8, cafe: 0.82, stars: 0.8, school: 0.74, flower: 0.8, wizard: 0.84, green: 0.8},
	NEXT = {town: "station school light wizard", record: "school station cafe light", exam: "library cafe wizard stars", settings: "station light cafe daruma", story: "flower stars station library", friends: "school light library wizard", store: "library station stars green", quest: "daruma light library cafe", plan: "library flower stars cafe", home: "flower library light green", offline: "library station stars cafe"};

export const SCENES = Object.keys(KIND);
export function sceneSVG(kind = "home") {
	const way = PLACE[kind],
		k = KIND[kind] ? kind : "home",
		[a, d, e, f] = NEXT[k].split(" "),
		side = (n, x) => put(x, 101, SIDE[n], HOUSE[n]);
	return `<svg class="scene-art" viewBox="0 0 1440 132" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">${
		many(26, i => o("star", (i * 367 + 40) % 1440, (i * 53) % 58 + 6, i % 4 ? 0.9 : 1.5)) +
		/* the title of the quests is long: there the sun and the moon stand farther right */
		put(k === "quest" ? 180 : 0, 0, 1, p("moon", "M806 12a13 13 0 1 0 12 18 11 11 0 0 1-12-18z") + o("ray", 800, 24, 15) + o("day", 800, 24, 10)) +
		put(520, 30, 0.8, cloud) + put(740, 58, 0.6, cloud) + put(925, 30, 0.95, cloud) + put(330, 24, 0.7, cloud) + put(1120, 36, 1.1, cloud) + put(1330, 26, 0.8, cloud) + put(120, 40, 0.9, cloud) +
		p("far", "M0 132V88c70-26 150-24 230-2 60-34 150-36 230 0 50-26 120-30 190-2 60-36 140-38 210 2 60-28 130-28 200-2 70-32 160-34 230 0 40-14 90-16 150-4v52z") +
		p("mid", "M0 132V97c110-18 220-14 330-4 130-16 250-14 360-2 120-14 240-14 340 0 130-14 270-14 410 0v41z") + p("grass", "M0 132v-29q360-9 720-3t720 2v30z") +
		side(a, 1056) + side(d, 1186) + side(e, 1308) + put(1120, 103, 0.8, tree) + put(1250, 103, 0.8, rosy) + put(1372, 103, 0.9, tree) + put(1420, 104, 0.8, pop) + put(996, 103, 0.7, lantern) +
		put(322, 101, 0.6, HOUSE[f]) + put(446, 103, 0.7, tree) + put(396, 104, 0.6, rosy) + put(276, 105, 0.7, bush) + put(210, 104, 0.6, pop) + put(172, 105, 0.6, tree) + put(110, 105, 0.7, sheep) + put(48, 104, 0.7, tree) + put(488, 104, 0.6, pop) +
		(way ? road(way) : KIND[k]()) + p("grass2", "M0 132v-19q300-7 600-3t840 0v22z") + (way ? p("stone", "M714 104h12q0 14 14 28h-40q14-14 14-28z") : "") + many(18, i => o(["red", "sun", "trim", "pink"][i % 4], 30 + i * 80 + (i % 3) * 13, 116 + (i % 3) * 4, 1.6))
	}</svg>`;
}
