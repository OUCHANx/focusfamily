/* 絵にする: one picture of a day or a week that a student can be proud of. Drawn on this device, sent nowhere by itself (Pic in js/app/pictures.js shows it first and passes it on).
   drawShare(what, how) paints it and returns {blob, alt, w, h}. Two forms: tall 1080 × 1920 (stories), wide 1200 × 675 (a post).
   The same evening street as in 記録: the seven houses of the week with a lit window for every five minutes, and beside them my own window with me in it.
   On it: my own figure, the time, up to three subjects, the days of the week, the name of the place in the app, Focusfamily and its address.
   Never on it: other people, a school, my name unless the student has switched it on. */
import {hanamaru} from "./marks.js";
import {house} from "./windows.js";
const WD = "月火水木金土日",
	ADDRESS = "ouchanx.github.io/focusfamily",
	hm = m => (m < 60 ? `${m}分` : m % 60 ? `${Math.floor(m / 60)}時間${m % 60}分` : `${m / 60}時間`);
/* rows: records {min, subjName, cat, hand, map}. The subjects, the longest first; of more than three the rest is one line. The place: where most of the time was spent */
export function sumUp(rows) {
	const by = new Map(),
		at = new Map();
	for (const r of rows) {
		const k = r.subjName || "";
		if (!by.has(k)) by.set(k, {name: k, cat: r.cat, min: 0});
		by.get(k).min += r.min;
		if (r.map) at.set(r.map, (at.get(r.map) || 0) + r.min);
	}
	const all = [...by.values()].sort((a, b) => b.min - a.min),
		subj = all.length > 3 ? [...all.slice(0, 2), {rest: all.length - 2, min: all.slice(2).reduce((n, s) => n + s.min, 0)}] : all;
	return {
		total: rows.reduce((n, r) => n + r.min, 0),
		hand: rows.filter(r => r.hand).reduce((n, r) => n + r.min, 0),
		subj,
		place: [...at].sort((a, b) => b[1] - a[1])[0]?.[0] || ""
	};
}
const nameOf = s => (s.rest ? `ほか${s.rest}科目` : s.name || "科目なし");
/* what the picture says, for people who do not see it */
export function shareText(x, subjects = true) {
	const on = x.week.flatMap((v, i) => (v ? [WD[i]] : []));
	return [
		`${x.name ? x.name + "さんの" : ""}${x.title}、${x.date}、${hm(x.total)}集中しました。`,
		x.hand ? `そのうち手入力は${hm(x.hand)}。` : "",
		x.place ? `場所は${x.place}。` : "",
		subjects && x.subj.some(s => s.name) ? x.subj.map(s => nameOf(s) + hm(s.min)).join("、") + "。" : "",
		on.length ? `今週は${on.join("・")}に勉強しました。`.replace("今週", x.wk || "今週") : ""
	].join("");
}
/* the letters come in pieces: a hidden line makes the browser ask for exactly those of this picture (as in js/week.js), but do not wait for ever */
async function letters(all) {
	const ask = document.createElement("div");
	ask.setAttribute("aria-hidden", "true");
	ask.style.cssText = `position:fixed;left:0;top:0;visibility:hidden;pointer-events:none;font-family:"FF Maru"`;
	for (const w of [500, 700, 800]) {
		const p = ask.appendChild(document.createElement("p"));
		p.style.fontWeight = w;
		p.textContent = all;
	}
	document.body.append(ask);
	ask.getBoundingClientRect();
	await Promise.race([document.fonts.ready.catch(() => {}), new Promise(r => setTimeout(r, 2500))]);
	ask.remove();
}
/* a drawing as a picture: it does not know the colours of the page, so they are written in */
async function drawn(svg, w, h, css) {
	const im = new Image();
	im.src =
		"data:image/svg+xml," +
		encodeURIComponent(
			svg
				/* a drawing for the page has its colours in the rules of the page */
				.replace(/class="st-(wall|on|off|r(\d))( st-rim)?"/g, (all, k, n, rim) => `fill="var(--${{wall: "hs-wall", on: "lit", off: "unlit"}[k] || "hs-" + n})"${rim ? ' stroke="var(--hs-rim)" paint-order="stroke"' : ""}`)
				.replace(/var\((--[\w-]+)\)/g, (all, v) => css(v) || "none")
				.replace("<svg", `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"`)
		);
	await im.decode();
	return im;
}
/* x: {title, date, total, hand, subj, week: seven times true or false, days: seven times {min, hit, next}, hit: the goal of this day was reached, place, name, wk}
   photo(w, h): soon a canvas with my figure at the desk, or null; figure(w, h): soon a canvas with my figure alone, or null; face: the address of a photograph for the way without 3D
   css(name): a colour of the app, catColor(cat, name): the colour of a subject */
export async function drawShare(x, {wide = false, css, catColor, photo, figure, face, subjects = true}) {
	const W = wide ? 1200 : 1080,
		H = wide ? 675 : 1920,
		cv = document.createElement("canvas"),
		g = cv.getContext("2d"),
		ink = css("--on-sky"),
		soft = css("--on-sky-soft"),
		light = css("--hs-now"),
		font = (px, b = 500) => (g.font = `${b} ${px}px "FF Maru","Hiragino Maru Gothic ProN","Yu Gothic UI","Noto Sans JP",sans-serif`),
		text = (s, x0, y, color, align = "left") => {
			g.fillStyle = color;
			g.textAlign = align;
			g.fillText(s, x0, y);
		},
		/* a long name ends with "…" */
		fit = (s, max) => {
			if (g.measureText(s).width <= max) return s;
			while (s && g.measureText(s + "…").width > max) s = [...s].slice(0, -1).join("");
			return s + "…";
		},
		box = (x0, y, w, h, fill) => {
			g.fillStyle = fill;
			g.fillRect(x0, y, w, h);
		},
		show = subjects ? x.subj.filter(s => s.rest || s.name || x.subj.length > 1) : [],
		/* the sheet: L left edge, base: the ground, sky: the lower edge of the band with the words, k: how large a house is, col: from house to house */
		F = wide
			? {L: 48, R: 760, base: 560, sky: 330, k: 1.34, col: 100, q: 168, P: {x: 812, y: 96, w: 340, h: 464}}
			: {L: 72, R: 1008, base: 1690, sky: 1240, k: 2.5, col: 134, q: 290, P: {x: 72, y: 560, w: 470, h: 620}};
	cv.width = W;
	cv.height = H;
	await letters(shareText(x, true) + WD + ADDRESS + "Focusfamily今日今週集中した時間うち手入力ほか科目なし0123456789…");
	/* the bands of the sky, the ground */
	box(0, 0, W, H, css("--sky1"));
	const band = (F.base - F.sky) / 4;
	for (let i = 0; i < 4; i++) box(0, F.sky + band * i, W, band + 1, css("--sky" + (i + 2)));
	box(0, F.base, W, H - F.base, css("--hs-land"));
	g.textBaseline = "alphabetic";
	/* what and when, and the number */
	const u = wide ? 0.62 : 1;
	let y = wide ? 74 : 150;
	font(56 * u, 800);
	text(x.title, F.L, y, ink);
	const tw = g.measureText(x.title).width + 24 * u;
	font(42 * u, 500);
	text(x.date, F.L + tw, y, soft);
	if (x.name) {
		const dw = g.measureText(x.date).width + 28 * u;
		font(42 * u, 700);
		text(fit(x.name, F.R - F.L - tw - dw), F.L + tw + dw, y, ink);
	}
	/* the big one gets smaller until it fits; the red mark of the day takes the room at its right */
	const h = Math.floor(x.total / 60),
		m = x.total % 60,
		mark = x.hit ? (wide ? 130 : 210) : 0,
		parts = [...(h ? [[String(h), "時間"]] : []), ...(m || !h ? [[String(m), "分"]] : [])],
		wideOf = q =>
			parts.reduce((n, [a, b]) => {
				font(q, 800);
				n += g.measureText(a).width + q * 0.03;
				font(q * 0.3, 700);
				return n + g.measureText(b).width + q * 0.08;
			}, 0);
	let q = F.q;
	while (wideOf(q) > F.R - F.L - mark) q -= 4;
	y += F.q * 0.94;
	let at = F.L - q * 0.04;
	for (const [a, b] of parts) {
		font(q, 800);
		text(a, at, y, ink);
		at += g.measureText(a).width + q * 0.03;
		font(q * 0.3, 700);
		text(b, at, y, ink);
		at += g.measureText(b).width + q * 0.08;
	}
	if (mark) {
		const s = mark * 0.94;
		g.drawImage(await drawn(hanamaru(), s, s, css), F.R - s, y - F.q * 0.4 - s / 2, s, s);
	}
	if (x.hand) {
		font(34 * (wide ? 0.68 : 1), 500);
		text(`うち手入力 ${hm(x.hand)}`, F.L, y + (wide ? 30 : 54), soft);
	}
	/* the subjects: on the tall sheet below each other beside my window, on the wide one beside each other below the number */
	const c0 = wide ? F.L : F.P.x + F.P.w + 48,
		cw = wide ? (F.R - F.L) / 3 : F.R - c0;
	show.forEach((s, i) => {
		const sx = wide ? c0 + i * cw : c0,
			sy = wide ? 288 : 690 + i * 178,
			z = wide ? 0.62 : 1.24;
		g.fillStyle = s.rest ? css("--off") : catColor(s.cat, s.name);
		g.beginPath();
		g.arc(sx + 13 * z, sy - 15 * z, 13 * z, 0, 7);
		g.fill();
		font(42 * z, 500);
		text(fit(nameOf(s), cw - 60 * z), sx + 40 * z, sy, ink);
		font(50 * z, 800);
		text(hm(s.min), sx + 40 * z, sy + 58 * z, ink);
	});
	/* the street: every house as in 記録. The low band of the ground has the days */
	const x0 = wide ? F.L : (W - 7 * F.col) / 2,
		street = x.days || x.week.map(on => ({min: on ? 30 : 0}));
	for (const [i, d] of street.entries()) {
		const svg = house(i, d.min, d.hit ? "hit" : d.min ? "on" : d.next ? "next" : "none"),
			hh = +svg.match(/ height="([\d.]+)"/)[1],
			cx = x0 + F.col * i + F.col / 2,
			hw = 46 * F.k;
		g.globalAlpha = d.next ? 0.45 : 1;
		g.drawImage(await drawn(svg.replace(/ width="46" height="[\d.]+"/, ""), hw, hh * F.k, css), cx - hw / 2, F.base - hh * F.k, hw, hh * F.k);
		g.globalAlpha = 1;
		font(wide ? 24 : 40, 700);
		text(WD[i], cx, F.base + (wide ? 34 : 58), light, "center");
	}
	/* my window: round above, a warm light behind me */
	const P = F.P,
		arch = (o, bottom = 0) => {
			const r = P.w / 2 + o;
			g.beginPath();
			g.moveTo(P.x - o, P.y + P.h + bottom);
			g.lineTo(P.x - o, P.y + P.w / 2);
			g.arc(P.x + P.w / 2, P.y + P.w / 2, r, Math.PI, 0);
			g.lineTo(P.x + P.w + o, P.y + P.h + bottom);
			g.closePath();
		},
		rim = wide ? 12 : 18,
		pic = await photo(P.w, P.h).catch(() => null);
	arch(rim, wide ? 0 : rim);
	g.fillStyle = css("--wall");
	g.fill();
	g.save();
	arch(0);
	g.clip();
	box(P.x, P.y, P.w, P.h, css("--lit"));
	if (pic) g.drawImage(pic, P.x, P.y, P.w, P.h);
	else {
		const me = await figure(P.w, P.h).catch(() => null);
		if (me) g.drawImage(me, P.x, P.y, P.w, P.h);
		else {
			const im = new Image(),
				h = P.w * 1.2;
			im.src = face;
			if (await im.decode().then(() => 1, () => 0)) g.drawImage(im, P.x, P.y + P.h - h, P.w, h);
		}
	}
	g.restore();
	/* where it was: the only place with a name on it is one of the app */
	const foot = F.base + (wide ? 34 : 58);
	if (x.place) {
		font(wide ? 26 : 38, 700);
		if (wide) text(fit(x.place, P.w), P.x + P.w / 2, foot, light, "center");
		else {
			const s = fit(x.place, P.w - 60),
				w = g.measureText(s).width + 48;
			box(P.x + (P.w - w) / 2, P.y + P.h - 74, w, 74, css("--wall"));
			text(s, P.x + P.w / 2, P.y + P.h - 24, css("--fv-ink"), "center");
		}
	}
	/* where to find it */
	font(wide ? 34 : 54, 800);
	text("Focusfamily", F.L, H - (wide ? 24 : 56), light);
	font(wide ? 24 : 34, 500);
	text(ADDRESS, W - F.L, H - (wide ? 26 : 60), css("--hs-day"), "right");
	const blob = await new Promise((yes, no) => cv.toBlob(b => (b ? yes(b) : no(new Error("no picture"))), "image/png"));
	return {blob, alt: shareText(x, subjects), w: W, h: H};
}
