/* The twelve stamps of the room chat: small pictures drawn for this app in code, 96 wide and 80 high, soft flat tones like js/icons.js, no letters (the words stand below as real text).
   The keys are those of the server (STAMPS in js/app/chat.js). GROUPS: how they are sorted in the panel; ともる is not among them, he hands out the quests. */
const INK = "#4a3442",
	P = {
		coral: "#ff8b68", coral2: "#e4684a", coral1: "#ffc3ab",
		sun: "#ffce4f", sun2: "#f3a73a", sun1: "#fff0b3",
		mint: "#5cc9a7", mint2: "#3aa588", mint1: "#b5ecd9",
		sky: "#74bdf3", sky2: "#4c95da", sky1: "#c5e6ff",
		lilac: "#aa9cf4", lilac2: "#8576dc", lilac1: "#ddd6ff",
		rose: "#ff9fba", rose2: "#ee7397", rose1: "#ffd6e2",
		cream: "#fff5e2", cream2: "#f2dcb9", cream3: "#dfbf93",
		wood: "#c08259", wood2: "#94593c", white: "#ffffff", ink: INK
	};
const f = (c, d) => `<path fill="${P[c]}" d="${d}"/>`,
	o = (c, x, y, r, s = r) => `<ellipse fill="${P[c]}" cx="${x}" cy="${y}" rx="${r}" ry="${s}"/>`,
	b = (c, x, y, w, h, r = 0) => `<rect fill="${P[c]}" x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/>`,
	l = (c, w, d) => `<path fill="none" stroke="${P[c]}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" d="${d}"/>`,
	t = (a, s) => `<g transform="${a}">${s}</g>`,
	heart = (c, x, y, s) => t(`translate(${x} ${y}) scale(${s})`, f(c, "M0 9.6C-7.6 4.6-11.4 1-11.4-3.9-11.4-7.5-8.700-10-5.5-10-3.200-10-1.200-8.8 0-6.800 1.200-8.800 3.200-10 5.500-10 8.700-10 11.400-7.500 11.400-3.900 11.400 1 7.600 4.600 0 9.600z")),
	glint = (c, x, y, r) => f(c, `M${x} ${y - r}q${r * 0.2} ${r * 0.8} ${r} ${r}q${-r * 0.8} ${r * 0.2} ${-r} ${r}q${-r * 0.2} ${-r * 0.8} ${-r} ${-r}q${r * 0.8} ${-r * 0.2} ${r} ${-r}z`);
/* the same small face for everything: "open", "shut" (sleeping, content) or "keen" (with brows); s: size */
const face = (x, y, s = 1, eyes = "open") => {
	const e = k =>
		eyes === "shut"
			? l("ink", 2.4, `M${k * 8 - 3.5} 0q3.500 3.200 7 0`)
			: o("ink", k * 8, 0, 2.7, 3.5) + o("white", k * 8 - 0.9, -1.3, 1.1, 1.2) + (eyes === "keen" ? l("ink", 2.2, `M${k * 11.5} -8.500L${k * 5.5} -6.200`) : "");
	return t(`translate(${x} ${y}) scale(${s})`, `<g opacity=".6">${o("coral", -14, 6, 3.6, 2.4)}${o("coral", 14, 6, 3.6, 2.4)}</g>${e(-1)}${e(1)}${eyes === "shut" ? l("ink", 2.2, "M-2.500 7q2.500 2 5 0") : f("rose2", "M-4.500 5h9q-.6 5.600-4.500 5.600T-4.500 5z")}`);
};
const pencil = (c, c2, eyes) => f("cream", "M-9 -22L0 -38 9 -22z") + f("ink", "M-3 -32.700L0 -38 3 -32.700q-3 1.600-6 0z") + b(c, -10, -23, 20, 44, 3) + b(c2, 4, -23, 6, 44, 3) + b("cream2", -10, 18, 20, 6) + b("rose", -10, 23, 20, 9, 4) + face(-1, -5, 0.62, eyes);
const steam = (x, y) => l("sky1", 3.4, `M${x} ${y}q-4-4 0-8t0-8`);

const DRAW = {
	/* the sun comes up behind a hill */
	s7: () =>
		[-70, -42, -14, 14, 42, 70].map(a => t(`rotate(${a} 48 46)`, b("sun2", 45, 4, 6, 13, 3))).join("") + o("sun2", 48, 47, 25) + o("sun", 48, 45.5, 25) + l("sun1", 3.4, "M30 38q3-7 9-10") + face(48, 43, 1.05) + f("mint2", "M2 80V70q22-15 46-10t46 0v20z") + f("mint", "M2 80V72q22-14 46-9t46 0v17z") + o("rose", 20, 71, 3.4) + o("sun1", 20, 71, 1.4) + o("rose", 78, 73, 3.4) + o("sun1", 78, 73, 1.4),
	/* a house that is glad */
	s12: () =>
		f("mint", "M8 76q40-10 80 0v4H8z") + b("coral2", 62, 12, 9, 18, 2) + b("cream2", 22, 36, 52, 41, 6) + b("cream", 22, 34, 52, 40, 6) + f("coral2", "M43.500 9.500a7 7 0 0 1 9 0L85 37a5 5 0 0 1-3 8.500H14A5 5 0 0 1 11 37z") + f("coral", "M43.500 7a7 7 0 0 1 9 0L85 34a5 5 0 0 1-3 8.500H14A5 5 0 0 1 11 34z") + l("coral1", 3.4, "M42 14L24 29") + face(48, 53, 0.9) + b("wood", 40.5, 67, 15, 10, 4) + heart("rose2", 85, 16, 0.7) + heart("rose", 74, 5, 0.42),
	/* the moon sleeps under its cap */
	s8: () =>
		f("lilac2", "M61 5.500A36 36 0 1 0 85 60 32 32 0 0 1 61 5.500z") + f("lilac1", "M59 5A35 35 0 1 0 83 57 32 32 0 0 1 59 5z") + face(38, 46, 0.95, "shut") + f("sky2", "M23 23Q32 2 58 4q-9 5-9 13.500z") + f("sky", "M23 21Q32 1 57 3q-10 4-10 12.500z") + l("cream", 6, "M21 24.500q13-9 28-7.500") + o("cream", 59, 5, 5) + glint("sun", 76, 25, 7) + glint("sun", 89, 42, 4.5) + glint("sun", 70, 43, 3.5),
	/* a heart with flowers */
	s6: () => heart("rose2", 48, 43, 3.15) + heart("rose", 48, 41, 3.15) + l("rose1", 4, "M22 32q0-9 8-11.500") + face(48, 36, 1.1) + heart("coral", 86, 17, 0.62) + heart("sun", 10, 14, 0.5) + heart("sun", 84, 66, 0.42),
	/* a pencil at work on a page */
	s11: () => f("sky2", "M8 62q20-7 40 0 20-7 40 0v16q-20-7-40 0-20-7-40 0z") + f("cream", "M12 58q18-7 36 1v15q-18-8-36-1z") + f("cream2", "M84 58q-18-7-36 1v15q18-8 36-1z") + l("cream3", 2.4, "M58 64q9-3 18-1M58 69q7-2.500 13-1") + t("translate(47 34) rotate(16)", pencil("sun", "sun2", "keen") + b("white", -11, -20, 22, 6, 2) + o("coral2", 0, -17, 2.4)) + l("sun2", 3, "M74 20l6-4M76 30h7M69 11l3-6"),
	/* a rice ball with a headband lifts its arms */
	s1: () =>
		l("cream2", 6, "M20 47Q9 41 11 28M76 47q11-6 9-19") + f("cream2", "M40.500 12.500q7.500-8 15 0L82 56q9 17-9 18.500H23Q5 73 14 56z") + f("white", "M40.500 10.500q7.500-8 15 0L82 54q9 17-9 18.500H23Q5 71 14 54z") + b("ink", 36, 58, 24, 16, 3) + face(48, 43, 1.05, "keen") + f("coral", "M30.500 25.500h35l4 7h-43z") + f("coral2", "M69 27l13-6-2 7 5 5-15-1z") + o("white", 48, 29, 3) + l("sun2", 3, "M26 12l-4-6M70 12l4-6"),
	/* two pencils meet */
	s3: () => o("sky1", 48, 74, 38, 5) + t("translate(31 42) rotate(13)", pencil("coral", "coral2")) + t("translate(65 42) rotate(-13)", pencil("sky", "sky2")) + glint("sun", 48, 10, 8) + l("sun2", 3, "M34 5l-3-3M62 5l3-3"),
	/* a warm cup and a biscuit */
	s4: () =>
		steam(34, 21) + steam(48, 18) + steam(62, 21) + o("cream2", 47, 73, 40, 6) + o("cream", 47, 71, 40, 6) + l("mint2", 7, "M70 37q15-2 14 9.500T67 59") + f("mint2", "M20 28h54v22q0 22-19 22H39q-19 0-19-22z") + f("mint", "M20 26h54v22q0 22-19 22H39q-19 0-19-22z") + o("wood", 47, 27, 27, 5) + l("mint1", 3.4, "M27 38v10") + face(48, 47, 1) + o("wood", 82, 68, 9) + o("cream3", 82, 66.5, 9) + o("wood2", 79, 64, 1.5) + o("wood2", 85, 67, 1.5) + o("wood2", 80, 70, 1.5),
	/* a pudding as a present for the day */
	s2: () =>
		o("sky1", 48, 72, 42, 7) + o("white", 48, 70, 42, 7) + f("sun2", "M24 24h48l9 42q-33 10-66 0z") + f("sun", "M24 24h48l8 39q-32 10-64 0z") + f("wood2", "M23 26q0-9 25-9t25 9l2 9q-4 5-8 0-4-4-8 1t-10 0q-4-5-9 0t-10-1q-4-4-8 0z") + l("wood", 3.4, "M32 23q6-2 13-2") + face(48, 49, 1.05, "shut") + o("coral2", 50, 11.5, 7) + o("coral", 49.5, 10.5, 7) + l("mint2", 2.6, "M50 5q2-6 8-6") + glint("sun", 86, 22, 6) + glint("sun", 11, 30, 4.5),
	/* だるま, for the exam */
	s5: () =>
		o("coral2", 48, 46, 34, 33) + o("coral", 48, 43.5, 34, 33) + l("coral1", 3.6, "M23 30q5-9 13-12") + o("cream2", 48, 40, 23, 17.5) + o("cream", 48, 38.5, 23, 17.5) + face(48, 38, 1.05, "keen") + l("sun", 3.4, "M34 65q14 7 28 0M40 71q8 3 16 0") + l("sun2", 3.6, "M9 18l-6-5M7 32H0M87 18l6-5M89 32h7"),
	/* the flag is near */
	s9: () =>
		f("lilac2", "M4 78l33-46q3-4 6 0l12 16 9-10q3-3 6 0l24 40z") + f("lilac", "M4 78l33-49q3-4 6 0l38 49z") + f("white", "M27.500 43L37 29q3-4 6 0l10.500 14-6 4-7-4.500-6.500 4.500z") + l("wood2", 3.4, "M40 29V3") + f("coral", "M41 3h23l-6 7.500 6 7.500H41z") + face(41, 57, 0.95) + glint("sun", 80, 26, 6),
	/* はなまる: the flower a teacher draws round good work */
	s10: () =>
		[0, 1, 2, 3, 4, 5, 6, 7].map(i => o("coral2", +(48 + 25 * Math.cos((i * Math.PI) / 4)).toFixed(1), +(41 + 25 * Math.sin((i * Math.PI) / 4)).toFixed(1), 12)).join("") + [0, 1, 2, 3, 4, 5, 6, 7].map(i => o("coral", +(48 + 25 * Math.cos((i * Math.PI) / 4)).toFixed(1), +(39.5 + 25 * Math.sin((i * Math.PI) / 4)).toFixed(1), 12)).join("") + o("coral1", 48, 40, 25) + o("cream", 48, 40, 21) + face(48, 37, 1.05) + glint("sun", 87, 14, 7) + glint("sun", 9, 18, 5) + glint("sun", 88, 66, 4.5)
};
export const GROUPS = [
	["hi", "あいさつ", ["s7", "s12", "s6", "s8"]],
	["go", "勉強中", ["s11", "s1", "s3"]],
	["rest", "休憩", ["s4", "s2"]],
	["good", "ほめる", ["s10", "s9", "s5"]]
];
export const stampPic = k => (DRAW[k] ? `<svg viewBox="-2 -4 100 86" aria-hidden="true">${DRAW[k]()}</svg>` : "");
