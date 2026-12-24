/* 今週のまとめ: one week of the student's own records as a picture to show at home. Drawn on this device, sent nowhere.
   weekOf(records, subjects, back) counts one week from Monday (back = 0 this week, 1 last week); drawWeek(...) paints it and returns {blob, alt}.
   There is no name, no user name, no place and no rank in it, so that it stays harmless when it is passed on. */
const at = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export function weekOf(records, subjects, back = 0, today = new Date()) {
	const from = at(today, -((today.getDay() + 6) % 7) - 7 * back),
		days = [...Array(7)].map((_, i) => {
			const a = +at(from, i),
				b = +at(from, i + 1);
			return {date: new Date(a), min: records.filter(r => r.start >= a && r.start < b).reduce((n, r) => n + r.min, 0)};
		}),
		by = new Map(subjects.filter(s => +s.goal > 0).map(s => [s.name, {name: s.name, cat: s.cat, min: 0, goal: +s.goal}])),
		end = +at(from, 7);
	for (const r of records) {
		if (r.start < +from || r.start >= end || !r.min) continue;
		const k = r.subjName || "";
		if (!by.has(k)) by.set(k, {name: k, cat: r.cat, min: 0, goal: 0});
		by.get(k).min += r.min;
	}
	const subj = [...by.values()].sort((a, b) => b.min - a.min || b.goal - a.goal),
		goals = subj.filter(s => s.goal);
	return {
		from,
		to: at(from, 6),
		days,
		subj,
		total: days.reduce((n, d) => n + d.min, 0),
		/* typed in by the student, not measured */
		hand: records.filter(r => r.hand && r.start >= +from && r.start < end).reduce((n, r) => n + r.min, 0),
		studied: days.filter(d => d.min).length,
		goals: goals.length,
		reached: goals.filter(s => s.min >= s.goal).length
	};
}
const hm = m => (m < 60 ? `${m}分` : m % 60 ? `${Math.floor(m / 60)}時間${m % 60}分` : `${m / 60}時間`),
	WD = "日月火水木金土",
	md = d => `${d.getMonth() + 1}月${d.getDate()}日（${WD[d.getDay()]}）`,
	W = 1080,
	PAD = 84,
	SHOWN = 6;
/* names are free text of the student; without subjects the picture shows only days and times */
export function weekText(w, subjects = true) {
	const out = [`${md(w.from)}から${md(w.to)}のまとめ。勉強した日は${w.studied}日、合計${hm(w.total)}。`, w.days.map(d => `${WD[d.date.getDay()]}曜日${hm(d.min)}`).join("、") + "。"];
	if (w.hand) out.push(`そのうち手入力は${hm(w.hand)}。`);
	if (w.goals) out.push(`週の目標に届いた科目は、${w.goals}つのうち${w.reached}つ。`);
	if (subjects && w.subj.length) out.push(w.subj.map(s => `${s.name || "科目なし"}${hm(s.min)}${s.goal ? (s.min >= s.goal ? "、目標達成" : `、目標は${hm(s.goal)}`) : ""}`).join("。") + "。");
	return out.join("");
}
/* the letters of the picture: key, name, family; they come from the looks of 文字のきせかえ (js/letters.js) and are only fetched when chosen */
export const STYLES = [["maru", "まるい"], ["pen", "ペン"], ["book", "本"], ["pop", "ぽっぷ"]];
/* css(name) gives a colour of the app, catColor(cat, name) the colour of a subject, style is a key of STYLES */
export async function drawWeek(w, {css, catColor, subjects = true, style = "maru"}) {
	const rows = subjects ? w.subj.slice(0, w.subj.length > SHOWN ? SHOWN - 1 : SHOWN) : [],
		more = subjects ? w.subj.slice(rows.length) : [],
		lines = rows.length + (more.length ? 1 : 0),
		below = (lines ? 1046 + lines * 84 : 930) + (w.goals ? 112 : 0),
		H = below + 140,
		family = style === "maru" ? "" : `"FF ${style}",`,
		cv = document.createElement("canvas"),
		g = cv.getContext("2d"),
		ink = css("--ink"),
		soft = css("--soft"),
		font = (px, b = 500) => (g.font = `${b} ${px}px ${family}"FF Maru","Hiragino Maru Gothic ProN","Yu Gothic UI","Noto Sans JP",sans-serif`),
		text = (s, x, y, color, align = "left") => {
			g.fillStyle = color;
			g.textAlign = align;
			g.fillText(s, x, y);
		},
		/* a long name ends with "…" */
		fit = (s, max) => {
			if (g.measureText(s).width <= max) return s;
			while (s && g.measureText(s + "…").width > max) s = [...s].slice(0, -1).join("");
			return s + "…";
		},
		box = (x, y, bw, bh, r, fill) => {
			g.beginPath();
			g.roundRect(x, y, bw, bh, r);
			g.fillStyle = fill;
			g.fill();
		};
	cv.width = W;
	cv.height = H;
	/* the letters come in pieces: a hidden line makes the browser ask for exactly those of this picture (fonts.load() would take every file whose range touches them), but do not wait for ever */
	const all = weekText(w, subjects) + "今週のまとめ勉強した日合計1日の集中（分）科目ごと週の目標に届いた科目つほか達成アプリで記録した集中の時間です。うち手入力0123456789…";
	const ask = document.createElement("div");
	ask.setAttribute("aria-hidden", "true");
	ask.style.cssText = "position:fixed;left:0;top:0;visibility:hidden;pointer-events:none";
	ask.style.fontFamily = family + '"FF Maru"';
	for (const b of [500, 700, 800]) {
		const p = ask.appendChild(document.createElement("p"));
		p.style.fontWeight = b;
		p.textContent = all;
	}
	document.body.append(ask);
	ask.getBoundingClientRect();
	await Promise.race([document.fonts.ready.catch(() => {}), new Promise(r => setTimeout(r, 2500))]);
	ask.remove();
	g.fillStyle = css("--ledge");
	g.fillRect(0, 0, W, H);
	box(24, 24, W - 48, H - 60, 44, css("--edge"));
	box(30, 30, W - 60, H - 72, 38, css("--card"));
	g.textBaseline = "alphabetic";
	font(68, 800);
	text("1週間のまとめ", PAD, 142, ink);
	font(44, 700);
	text("Focusfamily", W - PAD, 142, soft, "right");
	font(46);
	text(`${md(w.from)}〜${md(w.to)}`, PAD, 214, soft);
	/* two figures */
	const figure = (label, parts, x) => {
		font(44);
		text(label, x, 318, soft);
		for (const [n, u] of parts) {
			font(110, 800);
			text(n, x, 432, ink);
			x += g.measureText(n).width + 8;
			font(46, 700);
			text(u, x, 432, ink);
			x += g.measureText(u).width + 14;
		}
	};
	figure("勉強した日", [[String(w.studied), "日"]], PAD);
	const h = Math.floor(w.total / 60),
		m = w.total % 60;
	figure("合計", [...(h ? [[String(h), "時間"]] : []), ...(m || !h ? [[String(m), "分"]] : [])], 440);
	const rule = y => {
		g.fillStyle = css("--line");
		g.fillRect(PAD, y, W - 2 * PAD, 4);
	};
	/* seven days */
	rule(486);
	font(44, 700);
	text("1日の集中（分）", PAD, 560, ink);
	const col = (W - 2 * PAD) / 7,
		top = 640,
		tall = 190,
		mx = Math.max(60, ...w.days.map(d => d.min));
	w.days.forEach((d, i) => {
		const x = PAD + col * i + col / 2,
			bh = d.min ? Math.max(12, (d.min / mx) * tall) : 0;
		box(x - 38, top + tall - 6, 76, 6, 3, css("--line"));
		if (bh) box(x - 38, top + tall - bh, 76, bh, 12, css("--lamp-deep"));
		font(42, 700);
		text(String(d.min), x, top + tall - bh - 16, d.min ? ink : soft, "center");
		font(44);
		text(WD[d.date.getDay()], x, top + tall + 54, soft, "center");
	});
	let y = 930;
	if (lines) {
		rule(y);
		font(44, 700);
		text("科目ごと", PAD, y + 76, ink);
		y += 80;
		for (const s of rows) {
			y += 84;
			box(PAD, y - 32, 30, 30, 15, catColor(s.cat, s.name));
			const right = s.goal ? `${hm(s.min)}・${s.min >= s.goal ? "目標達成" : `目標 ${hm(s.goal)}`}` : hm(s.min);
			font(46, 700);
			const rw = g.measureText(right).width;
			text(right, W - PAD, y, ink, "right");
			font(46);
			text(fit(s.name || "科目なし", W - 2 * PAD - rw - 90), PAD + 48, y, ink);
		}
		if (more.length) {
			y += 84;
			font(46);
			text(`ほか${more.length}科目`, PAD + 48, y, soft);
			font(46, 700);
			text(hm(more.reduce((n, s) => n + s.min, 0)), W - PAD, y, ink, "right");
		}
		y += 36;
	}
	if (w.goals) {
		rule(y);
		font(46, 700);
		text("週の目標に届いた科目", PAD, y + 76, ink);
		text(`${w.goals}つのうち${w.reached}つ`, W - PAD, y + 76, ink, "right");
	}
	font(42);
	text(w.hand ? `アプリで記録した時間です。うち手入力 ${hm(w.hand)}。` : "アプリで記録した集中の時間です。", PAD, H - 78, soft);
	const blob = await new Promise((yes, no) => cv.toBlob(b => (b ? yes(b) : no(new Error("no picture"))), "image/png"));
	return {blob, alt: weekText(w, subjects), w: W, h: H};
}
