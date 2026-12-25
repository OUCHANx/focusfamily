/* 絵にする: one picture of a day or a week that a student can be proud of. Drawn on this device, sent nowhere by itself (Pic in js/app/pictures.js shows it first and passes it on).
   drawShare(what, how) paints it and returns {blob, alt, w, h}. Two forms: tall 1080 × 1920 (stories), wide 1200 × 675 (a post).
   On it: my own figure, the time, up to three subjects, the days of the week, the name of the place in the app, Focusfamily and its address.
   Never on it: other people, a school, my name unless the student has switched it on. */
import {sceneSVG} from "./scene.js";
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
				.replace(/var\((--[\w-]+)\)/g, (all, v) => css(v) || "none")
				.replace("<svg", `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"`)
		);
	await im.decode();
	return im;
}
/* x: {title, date, total, hand, subj, week: seven times true or false, today: 0 to 6 or -1, place, name, wk}
   photo(w, h): soon a canvas with my figure at the desk, or null; figure(w, h): soon a canvas with my figure alone, or null; face: a drawn face for the way without 3D
   css(name): a colour of the app, catColor(cat, name): the colour of a subject */
export async function drawShare(x, {wide = false, css, catColor, photo, figure, face, subjects = true}) {
	const W = wide ? 1200 : 1080,
		H = wide ? 675 : 1920,
		cv = document.createElement("canvas"),
		g = cv.getContext("2d"),
		ink = css("--ink"),
		soft = css("--soft"),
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
		shape = (x0, y, w, h, r) => {
			g.beginPath();
			g.roundRect(x0, y, w, h, r);
		},
		box = (x0, y, w, h, r, fill) => {
			shape(x0, y, w, h, r);
			g.fillStyle = fill;
			g.fill();
		},
		show = subjects ? x.subj.filter(s => s.rest || s.name || x.subj.length > 1) : [];
	cv.width = W;
	cv.height = H;
	await letters(shareText(x, true) + WD + ADDRESS + "Focusfamily今日今週集中した時間うち手入力ほか科目なし0123456789…");
	/* the drawn world: sky, and at the foot the street with its houses */
	const sky = g.createLinearGradient(0, 0, 0, H);
	sky.addColorStop(0, css("--sc-sky1"));
	sky.addColorStop(0.75, css("--sc-sky2"));
	g.fillStyle = sky;
	g.fillRect(0, 0, W, H);
	const night = !["", "transparent", "none"].includes(css("--sc-moon")),
		cloud = (x0, y, s) => {
			for (const [n, dy] of [
				["--sc-cloud2", 6],
				["--sc-cloud", 0]
			]) {
				g.fillStyle = css(n);
				g.beginPath();
				for (const [a, b, q] of [
					[-40, 0, 24],
					[-14, -14, 32],
					[20, -8, 28],
					[44, 2, 20]
				]) {
					g.moveTo(x0 + a * s + q * s, y + (b + dy) * s);
					g.arc(x0 + a * s, y + (b + dy) * s, q * s, 0, 7);
				}
				g.roundRect(x0 - 62 * s, y + dy * s, 124 * s, 24 * s, 12 * s);
				g.fill();
			}
		},
		disc = (x0, y, r, c) => {
			g.fillStyle = c;
			g.beginPath();
			g.arc(x0, y, r, 0, 7);
			g.fill();
		};
	if (night) for (let i = 0; i < 40; i++) disc((i * 367 + 40) % W, (i * 131) % (H * 0.86), i % 4 ? 2 : 4, css("--sc-star"));
	if (!wide) {
		/* the sun, or the moon of js/scene.js */
		if (night) {
			g.save();
			g.translate(966, 118);
			g.scale(3.8, 3.8);
			g.translate(-803, -24);
			g.fillStyle = css("--sc-moon");
			g.fill(new Path2D("M806 12a13 13 0 1 0 12 18 11 11 0 0 1-12-18z"));
			g.restore();
		} else {
			disc(966, 118, 78, css("--sc-ray"));
			disc(966, 118, 50, css("--sc-day"));
		}
		cloud(800, 120, 0.9);
		cloud(150, 1716, 1);
		cloud(930, 1690, 0.8);
	}
	const land = wide ? 200 : 330,
		sw = (1440 * land) / 132,
		/* the houses of this drawing stand right of the middle */
		sx = wide ? -(sw - W) / 2 : W - (985 * land) / 132,
		/* only what stands on the ground: the sun and the clouds of the drawing belong to its own narrow sky */
		ground = v => (/^--sc-(moon|ray|day|star|cloud2?)$/.test(v) ? "none" : css(v)),
		scene = await drawn(sceneSVG(wide ? "home" : "record"), Math.round(sw), land, ground);
	g.drawImage(scene, sx, H - land);
	/* the picture of me */
	const P = wide ? {x: 40, y: 40, w: 500, h: 500} : {x: 70, y: 206, w: 940, h: 760},
		pic = await photo(P.w, P.h).catch(() => null);
	box(P.x - 14, P.y - 14, P.w + 28, P.h + 34, 66, css("--edge"));
	box(P.x - 14, P.y - 14, P.w + 28, P.h + 28, 66, css("--card"));
	g.save();
	shape(P.x, P.y, P.w, P.h, 52);
	g.clip();
	if (pic) g.drawImage(pic, P.x, P.y, P.w, P.h);
	else {
		/* my figure in front of the drawn world, or the drawn face */
		const s2 = g.createLinearGradient(0, P.y, 0, P.y + P.h);
		s2.addColorStop(0, css("--sc-sky1"));
		s2.addColorStop(1, css("--sc-sky2"));
		g.fillStyle = s2;
		g.fillRect(P.x, P.y, P.w, P.h);
		const lh = P.h * 0.42,
			lw = (1440 * lh) / 132,
			back = await drawn(sceneSVG("friends"), Math.round(lw), Math.round(lh), css);
		g.drawImage(back, P.x + P.w - (965 * lh) / 132, P.y + P.h - lh);
		const me = await figure(P.w, P.h).catch(() => null);
		if (me) g.drawImage(me, P.x, P.y, P.w, P.h);
		else {
			const q = P.h * 0.66,
				f = await drawn(face, Math.round(q), Math.round(q), css);
			g.drawImage(f, P.x + (P.w - q) / 2, P.y + P.h - q, q, q);
		}
	}
	g.restore();
	/* where it was: the only place with a name on it is one of the app */
	if (x.place) {
		font(wide ? 26 : 40, 700);
		const s = fit(x.place, P.w * 0.7),
			w = g.measureText(s).width + (wide ? 44 : 68),
			h = wide ? 46 : 72;
		box(P.x + (wide ? 16 : 26), P.y + P.h - h - (wide ? 16 : 26), w, h, h / 2, css("--card"));
		text(s, P.x + (wide ? 38 : 60), P.y + P.h - (wide ? 30 : 48), ink);
	}
	g.textBaseline = "alphabetic";
	/* the head of the tall form */
	const onSky = night ? "#ffffff" : css("--sc-navy");
	if (!wide) {
		font(60, 800);
		text("Focusfamily", 74, 146, onSky);
	}
	/* the numbers */
	const C = wide ? {x: 584, y: 40, w: 576, h: 500, pad: 34} : {x: 56, y: 1014, w: 968, h: 616, pad: 48},
		L = C.x + C.pad,
		R = C.x + C.w - C.pad,
		k = wide ? 0.72 : 1;
	box(C.x, C.y, C.w, C.h + 8, 48 * (wide ? 0.8 : 1), css("--edge"));
	box(C.x, C.y, C.w, C.h, 48 * (wide ? 0.8 : 1), css("--card"));
	let y = C.y + (wide ? 56 : 76);
	font(48 * k, 700);
	text(x.title, L, y, ink);
	font(40 * k, 500);
	text(x.date, R, y, soft, "right");
	if (x.name) {
		font(40 * k, 700);
		y += 56 * k;
		text(fit(x.name, R - L), L, y, soft);
	}
	/* the big one gets smaller until it fits */
	const h = Math.floor(x.total / 60),
		m = x.total % 60,
		parts = [...(h ? [[String(h), "時間"]] : []), ...(m || !h ? [[String(m), "分"]] : [])],
		wideOf = q =>
			parts.reduce((n, [a, b]) => {
				font(q, 800);
				n += g.measureText(a).width + q * 0.05;
				font(q * 0.36, 700);
				return n + g.measureText(b).width + q * 0.1;
			}, 0);
	let q = (show.length ? 162 : 230) * (wide ? 0.72 : 1);
	while (wideOf(q) > R - L) q -= 4;
	y += q * 0.94;
	let at = L;
	for (const [a, b] of parts) {
		font(q, 800);
		text(a, at, y, css("--pick-ink"));
		at += g.measureText(a).width + q * 0.05;
		font(q * 0.36, 700);
		text(b, at, y, ink);
		at += g.measureText(b).width + q * 0.1;
	}
	if (x.hand) {
		font(32 * k, 500);
		text(`うち手入力 ${hm(x.hand)}`, R, y + 8, soft, "right");
	}
	/* the days stand at the foot of the card, the subjects between */
	const dots = C.y + C.h - (wide ? 50 : 66),
		col = (R - L) / 7,
		r = 27 * (wide ? 0.72 : 1),
		top = y + 24 * k,
		room = dots - r - 58 * k - top,
		step = Math.min(room / Math.max(1, show.length), 78 * k),
		mx = Math.max(...show.map(s => s.min), 1);
	let line = top + (room - step * show.length) / 2;
	for (const s of show) {
		const name = 0.34 * (R - L),
			bar = 0.36 * (R - L),
			c = s.rest ? css("--off") : catColor(s.cat, s.name),
			mid = line + step / 2;
		font(38 * k, 700);
		text(fit(nameOf(s), name - 20), L, mid + 13 * k, ink);
		box(L + name, mid - 12 * k, bar, 24 * k, 12 * k, css("--track"));
		box(L + name, mid - 12 * k, Math.max(24 * k, (bar * s.min) / mx), 24 * k, 12 * k, c);
		text(hm(s.min), R, mid + 13 * k, ink, "right");
		line += step;
	}
	x.week.forEach((on, i) => {
		const cx = L + col * i + col / 2;
		font(30 * (wide ? 0.76 : 1), 700);
		text(WD[i], cx, dots - r - 14 * k, soft, "center");
		g.beginPath();
		g.arc(cx, dots + 4, r, 0, 7);
		g.fillStyle = on ? css("--sun") : css("--track");
		g.fill();
		if (on) {
			g.strokeStyle = css("--on-sun");
			g.lineWidth = r * 0.24;
			g.lineCap = g.lineJoin = "round";
			g.beginPath();
			g.moveTo(cx - r * 0.42, dots + 6);
			g.lineTo(cx - r * 0.1, dots + 4 + r * 0.38);
			g.lineTo(cx + r * 0.46, dots + 4 - r * 0.32);
			g.stroke();
		}
	});
	/* where to find it, on the grass */
	font(wide ? 27 : 42, 700);
	const aw = g.measureText(ADDRESS).width + (wide ? 48 : 76),
		ah = wide ? 48 : 76,
		ax = wide ? W - 40 - aw : (W - aw) / 2,
		ay = H - ah - (wide ? 24 : 54);
	box(ax, ay, aw, ah, ah / 2, css("--card"));
	text(ADDRESS, ax + aw / 2, ay + ah * 0.63, ink, "center");
	if (wide) {
		font(42, 800);
		const fw = g.measureText("Focusfamily").width + 48;
		box(40, ay - 6, fw, ah + 6, 27, css("--card"));
		text("Focusfamily", 64, ay + ah * 0.66, css("--pick-ink"));
	}
	const blob = await new Promise((yes, no) => cv.toBlob(b => (b ? yes(b) : no(new Error("no picture"))), "image/png"));
	return {blob, alt: shareText(x, subjects), w: W, h: H};
}
