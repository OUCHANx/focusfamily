/* The twelve stamps of the room chat: small signs drawn for this app in code, 96 wide and 80 high, no letters (the words stand below as real text).
   Flat, in the family of js/icons.js: ink, one yellow for light, a red and a blue; what is cut out shows the paper. No faces, no shine, no shade. The ink turns light in the evening by itself.
   The keys are those of the server (STAMPS in js/app/chat.js). GROUPS: how they are sorted in the panel. */
const C = {ink: "var(--ink)", paper: "var(--card)", sun: "var(--sun)", red: "var(--stamp)", blue: "#4a90e2"};
const f = (c, d) => `<path fill="${C[c]}" d="${d}"/>`,
	o = (c, x, y, r, s = r) => `<ellipse fill="${C[c]}" cx="${x}" cy="${y}" rx="${r}" ry="${s}"/>`,
	b = (c, x, y, w, h, r = 1.5) => `<rect fill="${C[c]}" x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/>`,
	l = (c, w, d, cap = "round") => `<path fill="none" stroke="${C[c]}" stroke-width="${w}" stroke-linecap="${cap}" stroke-linejoin="round" d="${d}"/>`,
	t = (a, s) => `<g transform="${a}">${s}</g>`,
	heart = (c, x, y, s) => t(`translate(${x} ${y}) scale(${s})`, f(c, "M0 9.600C-7.600 4.600-11.400 1-11.400-3.900a6 6 0 0 1 11.400-2.900 6 6 0 0 1 11.400 2.900C11.400 1 7.600 4.600 0 9.600z")),
	/* the star of あかり */
	star = (x, y, r) =>
		`<path fill="${C.sun}" stroke="${C.sun}" stroke-width="${r * 0.5}" stroke-linejoin="round" d="M${Array.from({length: 10}, (_, i) => {
			const a = ((i - 2.5) * Math.PI) / 5,
				q = i % 2 ? r * 0.6 : r;
			return `${(x + q * Math.cos(a)).toFixed(1)} ${(y + q * Math.sin(a)).toFixed(1)}`;
		}).join("L")}z"/>`,
	/* a pencil that stands on its point: 0 0 is the point */
	pencil = c => f("ink", "M0 0-9-17H9z") + f("paper", "M-4.200-8-9-17H9L4.200-8q-4 2-8.400 0z") + b(c, -9, -52, 18, 35, 0) + b("ink", -9, -59, 18, 8, 2);

const DRAW = {
	/* the sun comes up over the hill */
	s7: () => [-72, -36, 0, 36, 72].map(a => t(`rotate(${a} 48 56)`, b("sun", 45, 4, 6, 15, 3))).join("") + f("sun", "M21 60a27 27 0 0 1 54 0z") + f("ink", "M2 76V66q46-20 92 0v10z"),
	/* the door stands open, the light falls on the way home */
	s12: () => f("ink", "M48 4 86 33l-5 6-3-2.300V72H18V36.700L15 39l-5-6z") + b("ink", 64, 6, 8, 16) + f("sun", "M37 72V46a11 11 0 0 1 22 0v26z") + f("sun", "M37 74h22l9 5H28z") + o("ink", 54, 56, 1.9),
	/* the moon over a made bed */
	s8: () => f("sun", "M54 3A20 20 0 1 0 72 32 17 17 0 0 1 54 3z") + star(84, 13, 4.5) + b("ink", 5, 36, 8, 40, 3) + b("ink", 83, 52, 8, 24, 3) + b("ink", 5, 62, 86, 8, 1) + b("paper", 15, 50, 19, 10, 4) + f("blue", "M34 62V54q0-6 6-6h37q6 0 6 6v8z"),
	/* a letter, closed with a heart */
	s6: () => b("ink", 8, 14, 80, 56, 5) + l("paper", 3.6, "M12 19 48 47l36-28M13 65l22-22M83 65 61 43") + heart("red", 48, 45, 1.55),
	/* the pencil at work in the notebook */
	s11: () => f("ink", "M46 40Q26 30 5 35v35q21-5 41 4z") + f("ink", "M50 40q20-10 41-5v35q-21-5-41 4z") + l("paper", 3, "M13 45q12-2 24 2M13 55q12-2 24 2M59 57q6-3 11-3") + t("translate(62 50) rotate(28) scale(.82)", pencil("sun")),
	/* a fist, lifted */
	s1: () => b("ink", 34, 52, 26, 24, 2) + b("blue", 31, 62, 32, 14, 2) + f("ink", "M26 26q0-8 7-8 3 0 4.500 2 1.500-4 6-4t6 4q1.500-3 5.500-3t5.500 4q1-1 3.500-1 6 0 6 7v13q0 16-18 16h-6Q26 56 26 42z") + l("paper", 2.800, "M37.500 21v12M49.500 21v12M60.500 23v10M30 42h20q6 0 6-5t-6-5H40") + l("sun", 4.500, "M12 26 4 22M15 12 9 5M84 26l8-4M81 12l6-7"),
	/* two pencils cross */
	s3: () => t("translate(26 77) rotate(33)", pencil("blue")) + t("translate(70 77) rotate(-33)", pencil("sun")) + l("sun", 4.500, "M48 4v9M33 8l3 7M63 8l-3 7"),
	/* a cup, and a biscuit with a bite */
	s4: () => l("ink", 4.500, "M28 18q-5-5 0-11M42 18q-5-5 0-11") + f("ink", "M12 26h46v24q0 18-17 18H29Q12 68 12 50z") + l("ink", 6, "M58 33h4a8 8 0 0 1 0 16h-5") + b("ink", 4, 71, 62, 5, 2.5) + f("sun", "M80 44a7 7 0 0 0 9 8 13 13 0 1 1-9-8z") + o("ink", 74, 54, 2) + o("ink", 81, 60, 2) + o("ink", 74, 64, 2),
	/* the bag stands down, the day is done */
	s2: () => l("ink", 6, "M36 22v-6a12 12 0 0 1 24 0v6") + f("ink", "M20 38q0-20 20-20h16q20 0 20 20v34q0 4-4 4H24q-4 0-4-4z") + b("blue", 28, 48, 40, 22, 3) + l("paper", 3, "M28 56h40") + b("paper", 45, 53, 6, 9, 1.5) + star(48, 33, 6),
	/* the headband of an examination day */
	s5: () => f("ink", "M66 34q12-10 26-8-4 5-3 10-12-3-20 5zM66 40q12 2 20 14-7-1-11 3-3-10-12-12z") + b("ink", 4, 26, 66, 22, 4) + o("red", 37, 37, 8) + l("sun", 4.500, "M14 17l-4-8M37 14V5M60 17l4-8M14 57l-4 8M37 60v9M60 57l4 8"),
	/* the flag on the top is near */
	s9: () => f("ink", "M2 76 40 28q3-4 6 0l14 18 7-8q3-3 6 0l21 38z") + f("paper", "M31 40 40 28q3-4 6 0l9 12-6 4-6-5-6 5z") + b("ink", 41, 3, 4, 26, 1) + f("red", "M45 3h26l-6 7.500 6 7.500H45z"),
	/* a rosette */
	s10: () => f("blue", "M33 46 22 76l12-4 7 8 9-30zM63 46l11 30-12-4-7 8-9-30z") + o("ink", 48, 31, 27) + o("paper", 48, 31, 20.500) + star(48, 32, 11)
};
export const GROUPS = [
	["hi", "あいさつ", ["s7", "s12", "s6", "s8"]],
	["go", "勉強中", ["s11", "s1", "s3"]],
	["rest", "休憩", ["s4", "s2"]],
	["good", "ほめる", ["s10", "s9", "s5"]]
];
export const stampPic = k => (DRAW[k] ? `<svg viewBox="-2 -2 100 84" aria-hidden="true">${DRAW[k]()}</svg>` : "");
