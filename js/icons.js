/* The icons of Focusfamily: one solid dark shape in the colour of the words around it, cut with the same thick gaps and the same small corners. 48 points wide; no outline, no shine, no second colour.
   A window with light stands only where a door or a window really is (HOUSES: home, door, places, store and the lighthouse of the quests), because a lit window means study time everywhere in the app.
   Where --lit-on is set (js/app/app.css) it burns, elsewhere it is dark, so in the bar only the place where one is has its light on. あかり is the star, always yellow (--star).
   A new icon: a line in ICONS made of the few forms below, readable as a black shape at 24 points; then look at it at 24 and at 72 points. */
const f = d => `<path d="${d}"/>`,
	o = (x, y, r, r2 = r) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r2}"/>`,
	b = (x, y, w, h, r = 2) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/>`,
	l = (w, d) => `<path class="is" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linejoin="round" d="${d}"/>`,
	/* what is taken out of the shape: the ground looks through */
	cut = x => x.replace(/<(path|ellipse|rect) /g, '<$1 class="ik" fill="#fff" '),
	gap = (w, d) => `<path class="iks" fill="none" stroke="#fff" stroke-width="${w}" stroke-linejoin="round" d="${d}"/>`,
	/* the light of a window */
	lit = x => x.replace(/<(path|ellipse|rect) /g, '<$1 class="il" fill="#ffc93c" '),
	/* the form of everything here: round above, straight below. t: how round the top is */
	arch = (x, y, w, h, t = w / 2, r = 1.5) => f(`M${x} ${y + t}a${t} ${t} 0 0 1 ${t}-${t}h${w - 2 * t}a${t} ${t} 0 0 1 ${t} ${t}v${h - t - r}a${r} ${r} 0 0 1-${r} ${r}h${2 * r - w}a${r} ${r} 0 0 1-${r}-${r}z`),
	win = (x, y, w, h) => lit(arch(x, y, w, h, w / 2, 0.5)),
	t = (a, s) => `<g transform="${a}">${s}</g>`,
	/* a chair from the side, a cloud, somebody (head and shoulders), a round face of a mood */
	chair = arch(8, 5, 9, 27, 4.5) + b(8, 25, 31, 8) + b(10, 32, 5, 12, 1) + b(32, 32, 5, 12, 1),
	cloud = f("M12 38a9 9 0 0 1-1-17.900A13.500 13.500 0 0 1 37 18.500a9.800 9.800 0 0 1-.5 19.500z"),
	eyes = cut(o(16.5, 20, 2.6, 3.4) + o(31.5, 20, 2.6, 3.4)),
	mood = m => o(24, 24, 19.5) + eyes + gap(3.6, m),
	/* the star of あかり: five blunt points with round corners, the outline of ともる */
	five = (x, y, r, w) => {
		const d = Array.from({length: 10}, (_, i) => {
			const a = ((i - 2.5) * Math.PI) / 5,
				q = i % 2 ? r * 0.6 : r;
			return `${(x + q * Math.cos(a)).toFixed(1)} ${(y + q * Math.sin(a)).toFixed(1)}`;
		}).join("L");
		return `<path class="ia" fill="#ffc93c" stroke="#ffc93c" stroke-width="${w}" stroke-linejoin="round" d="M${d}Z"/>`;
	};

export const ICONS = {
	home: f("M24 4.500 46 23l-3.200 3.800L40 24.500V41.500a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2v-17l-2.800 2.300L2 23z") + b(33.5, 6, 6, 12, 1) + win(26, 25, 8, 12),
	door: arch(9, 4, 30, 40, 15) + win(24, 11, 9.5, 30),
	stand: f("M3 36h42v5a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z") + arch(7, 19, 16, 14, 8) + arch(27, 6, 13, 27, 6.5),
	places: f("M3 43.500V28l10.500-9.500L22 26v17.500z") + arch(24.5, 5, 19, 38.5, 9.5) + win(33, 14, 6.5, 10),
	quest: f("M3 44 8 22h14l5 22z") + b(2.5, 17.5, 25, 5, 1) + b(7, 9.5, 16, 9, 1) + f("M5 10.500a10 8 0 0 1 20 0z") + lit(b(10.5, 11.5, 9, 5.5, 0.5)) + gap(3, "M6 36l20-5") + f("M26.500 11.500 46.500 3v24L30 17v-1.500h-3.500z"),
	store: f("M8.500 5h31L45 18.500a5.200 5.200 0 0 1-10.300 1.500 5.500 5.500 0 0 1-10.700 0 5.500 5.500 0 0 1-10.700 0A5.200 5.200 0 0 1 3 18.500z") + f("M7 27h34v14.500a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2z") + lit(b(24, 30.5, 12, 7.5, 0.5)),
	timer: b(19.5, 2, 9, 7, 1) + o(24, 26.5, 18) + gap(4, "M24 15.500V27l8 5"),
	calendar: b(11, 3, 5, 9, 1.5) + b(32, 3, 5, 9, 1.5) + b(4, 7, 40, 36.5, 4) + gap(2.8, "M4 18.500h40") + cut([11, 21, 31].map(x => b(x, 24, 6, 5, 0.5) + (x > 30 ? "" : b(x, 33.5, 6, 5, 0.5))).join("")),
	music: f("M16 8.500 42 3v30.500h-5V15.200L21 18.600v20h-5z") + o(14, 38, 8, 6.2) + o(35, 33, 8, 6.2),
	chart: b(4, 27, 11, 17) + b(18.5, 16, 11, 28) + b(33, 4, 11, 40),
	/* a votive tablet for the examination */
	exam: l(3.2, "M17 14q7-12 14 0") + f("M24 9.500 46 18v23.500a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V18z") + gap(3, "M11 25h26M11 31.500h26M11 38h14"),
	book: f("M9 9a5 5 0 0 1 5-5h25a2 2 0 0 1 2 2v35.500a2 2 0 0 1-2 2H14a5 5 0 0 1-5-5z") + gap(2.8, "M12 36.500h29M17 13h16M17 20h10"),
	/* an open book: the story */
	tale: f("M22.500 13C17 8 10 7.500 3 9v29c7-1.500 14-1 19.500 4z") + f("M25.500 13C31 8 38 7.500 45 9v29c-7-1.500-14-1-19.500 4z") + gap(2.6, "M7.500 17q5-.5 10 2M7.500 24.500q5-.5 10 2M40.500 17q-5-.5-10 2M40.500 24.500q-5-.5-10 2"),
	gear: t("translate(24 24)", [0, 45, 90, 135].map(a => `<rect x="-4.8" y="-21.500" width="9.600" height="43" rx="1.500" transform="rotate(${a})"/>`).join("") + o(0, 0, 15.5)) + cut(o(24, 24, 6.8)),
	person: o(24, 14.5, 10.5) + arch(5, 28.5, 38, 15.5, 14),
	mail: b(3, 8, 42, 33, 4) + gap(3.2, "M5 12.500 24 28l19-15.500"),
	chat: f("M13 5h22a10 10 0 0 1 10 10v11a10 10 0 0 1-10 10H24l-11 8.500V36a10 10 0 0 1-10-10V15A10 10 0 0 1 13 5z") + cut(o(14, 20.5, 3) + o(24, 20.5, 3) + o(34, 20.5, 3)),
	friends: o(17, 15, 9.5) + arch(2, 27.5, 30, 16.5, 12) + o(36, 19, 7) + f("M35.500 44V37q0-5-3-9 13.500-1.500 13.500 9.500V42.500a1.500 1.500 0 0 1-1.500 1.500z"),
	lock: l(5.5, "M14.500 24v-8a9.500 9.500 0 0 1 19 0v8") + b(7, 21, 34, 22.5, 3) + cut(o(24, 30, 3.6) + b(22.3, 31, 3.4, 7.5, 1)),
	camera: f("M16 6h16l3 6h7a3 3 0 0 1 3 3v24a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V15a3 3 0 0 1 3-3h7z") + cut(o(24, 26, 11)) + o(24, 26, 7.2),
	crown: f("M5 40 2.500 13l12.500 9L24 6l9 16 12.500-9L43 40a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z"),
	flame: f("M25 2c2 9 15 13 15 27a16 16 0 0 1-32 0c0-6 3-10 6.500-13 .5 4 2 6 4.500 7C17 15 19 7 25 2z") + cut(f("M26 26c1 4 5 5.500 5 10a6 6 0 0 1-12 0C19 31 24 30 26 26z")),
	/* あかり */
	spark: five(24, 25, 17.5, 9),
	coin: o(24, 24, 19.5) + cut(b(21, 14, 6, 20, 1)),
	speaker: b(9, 3, 30, 41, 4) + cut(o(24, 13.5, 3.5) + o(24, 30, 9)) + o(24, 30, 4.5),
	overview: f("M24 4 46 17v3L24 33 2 20v-3z") + l(4.5, "M3 29.500 24 42l21-12.500"),
	sit: chair,
	myseat: chair,
	view: b(3, 8, 19, 34, 4) + b(26, 8, 19, 34, 4) + b(20, 14, 8, 9, 0) + cut(o(12.5, 32, 5.5) + o(35.5, 32, 5.5)),
	back: f("M22 6 4 24l18 18 4-4-11-11h29v-6H15l11-11z"),
	solo: f("M8 44V8a4 4 0 0 1 4-4h24a4 4 0 0 1 4 4v36L24 34z"),
	more: b(4, 4, 17.5, 17.5, 3) + b(26.5, 4, 17.5, 17.5, 3) + b(4, 26.5, 17.5, 17.5, 3) + b(26.5, 26.5, 17.5, 17.5, 3),
	bell: arch(9, 6, 30, 31, 15, 0) + b(4, 34, 40, 5, 1.5) + f("M18 41h12a6 6 0 0 1-12 0z") + b(21.5, 2, 5, 6, 1),
	heart: f("M24 43C8 32 3 25.500 3 17A11 11 0 0 1 24 12.500 11 11 0 0 1 45 17C45 25.500 40 32 24 43z"),
	gift: f("M24 13C14 14 9 10 11.500 6S22 5 24 13zM24 13c10 1 15-3 12.500-7S26 5 24 13z") + b(3, 13, 42, 10, 2) + f("M6 26h15.500v17.500H8a2 2 0 0 1-2-2zM26.500 26H42v15.500a2 2 0 0 1-2 2H26.500z"),
	medal: f("M12 3h9l5 13h-9zM36 3h-9l-2 5 4 8h2z") + o(24, 30, 14.5) + cut(o(24, 30, 6.5)),
	search: l(6, "M20 5.500a14.500 14.500 0 1 0 0 29 14.500 14.500 0 0 0 0-29zM30.500 30.500 43 43"),
	photo: b(3, 6, 42, 36, 4) + cut(f("M8 37l10-14 8 10 5-6 9 10z") + o(33, 17, 4)),
	share: f("M24 2 36 15l-3.600 3.600L26.700 12.500V30h-5.400V12.500l-5.700 6.100L12 15z") + f("M6 21h9v5h-4v13h26V26h-4v-5h9v21a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2z"),
	shield: f("M24 3 42 9.500V23c0 10-7 17-18 21.500C13 40 6 33 6 23V9.500z") + gap(4.4, "M15.500 23.500l6 6L33 17.500"),
	pencil: f("M34 4a5 5 0 0 1 7 0l3 3a5 5 0 0 1 0 7L19 39 9 29z") + f("M7 31.500 16.500 41 3 45z") + gap(2.8, "M29 9l10 10"),
	day: b(2, 34, 44, 6, 1.5) + f("M11 31a13 13 0 0 1 26 0z") + l(4.5, "M24 6v8M7 13l6 6M41 13l-6 6"),
	play: f("M13 7.500a2.500 2.500 0 0 1 3.900-2L40 22a2.500 2.500 0 0 1 0 4L16.900 42.500a2.500 2.500 0 0 1-3.900-2z"),
	offline: cloud + gap(9, "M8 5l33 39") + l(4.2, "M7 5l33 39"),
	flag: b(7, 3, 5, 41, 1.5) + f("M12 5h32l-8 11 8 11H12z"),
	turn: f("M26 3 13 12l13 9v-6a12 12 0 1 1-12 13H8.500A17.500 17.500 0 1 0 26 9.500z"),
	move: f("M24 2l8 9h-5.500v10.500H37V16l9 8-9 8v-5.500H26.500V37H32l-8 9-8-9h5.500V26.500H11V32l-9-8 9-8v5.500h10.500V11H16z"),
	box: f("M3 15 9 5h30l6 10z") + f("M5 18h38v23.500a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z") + cut(b(17, 24, 14, 5, 1)),
	check: f("M5 25l6-5.500 8 8.500L38.500 8 44 13.500 19 40z"),
	pot: f("M11 28h26l-3 14a2 2 0 0 1-2 1.500H16a2 2 0 0 1-2-1.500z") + f("M24 27C10 27 7 17 9 9c9 0 14 6 15 12 1-9 7-16 16-17 1 14-5 23-16 23z"),
	joy: mood("M14 28q10 12 20 0"),
	soso: mood("M15 32h18"),
	hard: mood("M15 34q9-8 18 0"),
	tea: f("M5 17h31v14a12 12 0 0 1-12 12h-7A12 12 0 0 1 5 31z") + l(4.2, "M35 21h3a6 6 0 0 1 0 12h-4") + l(3.6, "M14 12q-4-4 0-9M25 12q-4-4 0-9"),
	stretch: o(24, 9, 6.5) + l(6, "M6 6l12 14h12L42 6") + f("M16.500 19h15v13l4 12h-7L24 33l-4.500 11h-7l4-12z"),
	look: f("M24 9c11 0 18 8 22 15-4 7-11 15-22 15S6 31 2 24C6 17 13 9 24 9z") + cut(o(24, 24, 9.5)) + o(24, 24, 5.6),
	help: o(24, 24, 20) + gap(5, "M16.500 19a7.500 7.500 0 1 1 10.500 6.800q-3 1.400-3 5.200") + cut(o(24, 36.5, 3.1)),
	/* two notes out of squares */
	chip: b(12, 5, 30, 9, 0) + b(12, 5, 6, 30, 0) + b(36, 5, 6, 30, 0) + b(4, 31, 14, 12, 0) + b(28, 31, 14, 12, 0),
	pip: b(3, 6, 42, 36, 4) + cut(b(8, 11, 32, 26, 1)) + b(22, 22, 20, 17, 1.5),
	rain: t("translate(0 -7)", cloud) + l(4, "M14 35l-3 9M25 35l-3 9M36 35l-3 9"),
	waves: l(5.5, "M2 13q5.500-6 11 0t11 0 11 0 11 0M2 25q5.500-6 11 0t11 0 11 0 11 0M2 37q5.500-6 11 0t11 0 11 0 11 0"),
	hush: f("M30 4A20.500 20.500 0 1 0 44 33 17 17 0 0 1 30 4z"),
	bird: f("M4 20c4-1 6-3 8-7 3-6 12-8 17-2l3 4 9-3-4 9c-1 13-9 19-20 19l-7 4 2-7C6 33 4 27 4 20z") + cut(o(20, 15.5, 2.5)),
	face: o(24, 24, 19.5) + cut(f("M12 25q16 0 19-9 2 6 6 9a13 12.500 0 0 1-25 0z")) + o(19, 28.5, 1.9, 2.5) + o(29.5, 28.5, 1.9, 2.5),
	hair: f("M24 4c13 0 19 9 19 20v18a1.500 1.500 0 0 1-1.500 1.500H33V28c-6-1-10-4-12-8-1 4-3 7-6 8v15.500H6.500A1.500 1.500 0 0 1 5 42V24C5 13 11 4 24 4z"),
	palette: f("M24 5c12 0 21 7 21 16.500 0 8-7 9.500-12 9-5-.4-6 3-4 6 2 4-1 7-5 7C12 43.500 3 35 3 24S12 5 24 5z") + cut(o(13.5, 21, 3.4) + o(22, 13.5, 3.4) + o(33, 16.5, 3.4)),
	height: b(4, 3, 40, 5, 1) + b(4, 40, 40, 5, 1) + f("M24 10l9 9h-6v10h6l-9 9-9-9h6V19h-6z"),
	shirt: f("M16 5c1 7 15 7 16 0l12 6-4 12-6-2v20.500a2 2 0 0 1-2 2H16a2 2 0 0 1-2-2V21l-6 2-4-12z"),
	pants: f("M10 4h28l3 38a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2l-4-23-4 23a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2z") + gap(2.6, "M8 11h32"),
	dress: f("M15 3h5q4 5 8 0h5v13l-3 5 11 21.500a1 1 0 0 1-1 1.500H8a1 1 0 0 1-1-1.500L18 21l-3-5z") + gap(2.6, "M16 21.500h16"),
	shoe: f("M5 13h13c2 9 9 11 19 12.500 6 1 8 4 8 8.500H5z") + b(4, 36, 42, 6, 2),
	hat: arch(11, 7, 26, 26, 11, 0) + b(2, 31, 44, 8, 4) + gap(3, "M11 27h26"),
	glasses: o(13, 27, 11) + o(35, 27, 11) + l(4, "M20 24q4-4 8 0") + cut(o(13, 27, 6.5) + o(35, 27, 6.5)),
	scarf: b(8, 8, 32, 13, 6) + f("M24 19h13v23a1.500 1.500 0 0 1-1.500 1.500h-10A1.500 1.500 0 0 1 24 42z") + gap(2.6, "M24 35.500h13"),
	bag: l(4.6, "M15 15v-3a9 9 0 0 1 18 0v3") + b(5, 13, 38, 30.5, 4) + gap(3, "M16 21a8 8 0 0 0 16 0"),
	patch: t("rotate(-40 24 24)", b(1, 15, 46, 18, 9) + gap(2.8, "M15.500 15v18M32.500 15v18") + cut(o(24, 24, 2.6))),
	balloon: o(24, 18, 15, 15.5) + f("M21 33h6l3 5H18z") + l(3, "M24 38q-4 4 1 8"),
	hanger: l(4.4, "M19 9a5 5 0 1 1 6 5q-1.500.5-1.500 3.500") + f("M24 16 45 31.500a4 4 0 0 1-2.400 7H5.400a4 4 0 0 1-2.400-7zm0 7L10 33.500h28z"),
	dice: b(5, 5, 38, 38, 5) + cut(o(15, 15, 3.5) + o(24, 24, 3.5) + o(15, 33, 3.5) + o(33, 33, 3.5) + o(33, 15, 3.5)),
	undo: f("M20 4v8h8a15.500 15.500 0 0 1 0 31H10v-6h18a9.500 9.500 0 0 0 0-19h-8v8L5 15z"),
	phone: f("M12 4h7l4 11-5 4c2 5 6 9 11 11l4-5 11 4v7c0 4-3 7-7 7C19 42 6 29 5 11c0-4 3-7 7-7z"),
	hurt: f("M24 5c12 0 21 7 21 16.500S36 38 24 38c-2 0-4-.2-6-.6L8 44V33.500C5 30.500 3 26 3 21.500 3 12 12 5 24 5z") + gap(4.4, "M24 12v11") + cut(o(24, 30, 2.8)),
	halt: o(24, 24, 20) + cut(b(12, 20, 24, 8, 1))
};

/* every icon stands once in a hidden sheet, the page only points to it: a hundred small stars cost one drawing */
export const icon = (n, cls = "") => `<svg class="ic ${cls}" viewBox="0 0 48 48" fill="currentColor" aria-hidden="true"><use href="#i-${ICONS[n] ? n : ""}"/></svg>`;
export function iconSheet() {
	const NS = "http://www.w3.org/2000/svg",
		box = document.createElementNS(NS, "svg"),
		add = (name, drawing) => {
			const e = box.appendChild(document.createElementNS(NS, "symbol"));
			e.id = "i-" + name;
			e.setAttribute("viewBox", "0 0 48 48");
			e.innerHTML = drawing;
		};
	box.setAttribute("style", "display:none");
	box.setAttribute("aria-hidden", "true");
	Object.keys(ICONS).forEach(k => add(k, ICONS[k]));
	document.body.prepend(box);
}
/* the same drawing on its own, for a picture that leaves the page */
export const iconSVG = (n, size = 48) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="${size}" height="${size}" fill="#1a2148" color="#1a2148">${ICONS[n]}</svg>`;
