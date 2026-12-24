/* The rules behind the friends page, without a screen: which times are proposed for a promise, how an exam week is counted and folded into one line,
   how this week stands against the last one, and the picture of a group's week. Everything here works on what it is given; nothing is sent from here.
   No function says who did not study: a group is only ever shown as a whole. */
const HALF = 30 * 60e3,
	DAY_MS = 864e5,
	WD = "日月火水木金土",
	pad = n => String(n).padStart(2, "0"),
	at = (d, days, h, m = 0) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + days, h, m),
	sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
/* no proposal starts later than this: at night nobody is asked to study */
export const LAST_HOUR = 22;
export const hour = d => `${d.getHours()}時${d.getMinutes() ? `${d.getMinutes()}分` : ""}`;
export const date = d => `${d.getMonth() + 1}月${d.getDate()}日（${WD[d.getDay()]}）`;
/* 今夜21時 / 今日17時30分 / あした7時 / 10月5日（月）20時 */
export function when(ms, now = Date.now()) {
	const d = new Date(ms),
		n = new Date(now);
	if (sameDay(d, n)) return (d.getHours() >= 18 ? "今夜" : "今日") + hour(d);
	if (sameDay(d, at(n, 1, 0))) return "あした" + hour(d);
	return date(d) + hour(d);
}
/* four times to choose from: the next half hour, this evening, tomorrow. The first of the evening is chosen already: {list:[ms], pick} */
export function slots(now = Date.now()) {
	const n = new Date(now),
		soon = Math.ceil((now + 10 * 60e3) / HALF) * HALF,
		ok = ms => new Date(ms).getHours() >= 6 && ms <= +at(new Date(ms), 0, LAST_HOUR),
		eve = [20, 21].map(h => +at(n, 0, h)).filter(x => x > soon),
		list = [...new Set([...(ok(soon) && sameDay(new Date(soon), n) ? [soon] : []), ...eve, +at(n, 1, 7), +at(n, 1, 20), +at(n, 1, 21)])].slice(0, 4);
	return {list, pick: eve.at(-1) ?? (sameDay(new Date(list[0]), n) ? list[0] : +at(n, 1, 20))};
}
/* a promise can be kept from ten minutes before it starts until it ends */
export const live = (p, now = Date.now()) => now >= p.at - 10 * 60e3 && now < p.at + p.min * 60e3;
/* my_plans as the page shows it: asked: somebody waits for my answer; mine: I wait for one; no: mine, and it does not fit; next: agreed and not over. Those for all friends are left out */
export function promises(plans, now = Date.now()) {
	const l = (plans || []).filter(p => p.ask && !p.over && p.at + p.min * 60e3 > now);
	return {
		asked: l.filter(p => p.ask === "waiting" && !p.mine),
		mine: l.filter(p => p.ask === "waiting" && p.mine),
		no: l.filter(p => p.ask === "no" && p.mine),
		next: l.filter(p => p.ask === "yes")
	};
}
/* promises both have kept, that were not rewarded on this device yet */
export const kept = (plans, paid = []) => (plans || []).filter(p => p.both && !paid.includes(p.id));

/* who cheered, in one line: friends by their names, everybody else (name "") only as a number */
export function cheerText(list) {
	const san = [...new Set(list.filter(c => c.name).map(c => c.name))].map(n => n + "さん"),
		others = list.filter(c => !c.name).length,
		more = Math.max(0, san.length - 2) + others;
	if (!san.length) return others > 1 ? `同じ部屋の${others}人が応援してくれました` : "同じ部屋の人が応援してくれました";
	return (more ? `${san.slice(0, 2).join("、")}、ほか${more}人` : san.join("と")) + "が応援してくれました";
}

/* ---------- exam week of a group ---------- */
export const TEST = "テスト週間",
	TEST_DAYS = 14;
/* a promise every day at the same time, up to the day before the exam, 14 at most: {first ms, days, last ms}, or null when there is no day left */
export function testWeek(test, hm, now = Date.now()) {
	const [y, m, d] = String(test).split("-").map(Number),
		[h, mi] = String(hm).split(":").map(Number);
	if (!y || !d || !(h >= 0)) return null;
	const end = new Date(y, m - 1, d - 1, h, mi || 0);
	let first = at(new Date(now), 0, h, mi || 0);
	if (+first < now) first = at(first, 1, h, mi || 0);
	const from = at(end, 1 - TEST_DAYS, h, mi || 0);
	if (first < from) first = from;
	const days = Math.round((end - first) / DAY_MS) + 1;
	/* the server takes promises of the next 30 days */
	return days < 1 || +first > now + 29 * DAY_MS ? null : {first: +first, days, last: +end};
}
/* the many promises of an exam week as one: {rest, test: {ids, n, first, last, minutes, map, joined, next}} */
export function foldTest(plans, now = Date.now()) {
	const l = (plans || []).filter(p => p.title === TEST),
		t = l.map(p => ({...p, at: Date.parse(p.starts_at)})).sort((a, b) => a.at - b.at);
	return {
		rest: plans.filter(p => p.title !== TEST),
		test: t.length
			? {
					ids: t.map(p => p.id),
					days: t.length,
					first: t[0].at,
					last: t.at(-1).at,
					minutes: t[0].minutes,
					map: t[0].map_id,
					n: Math.max(...t.map(p => p.n)),
					joined: t.some(p => p.joined),
					mine: t.some(p => p.mine),
					live: live({at: t[0].at, min: t[0].minutes}, now)
				}
			: null
	};
}

/* ---------- this week against the last one, for whoever has no friends here ---------- */
/* T: day → {min}, log: day → {g: goal}; keys are the seven days of each week. {now:{days,min}, was:{days,min}, more: days more than last week or 0} */
export function twoWeeks(T, log, goal, thisWeek, lastWeek) {
	const sum = ks =>
			ks.reduce(
				(a, k) => {
					const m = T.get(k)?.min || 0;
					return {days: a.days + (m > 0 && m >= (log[k]?.g || goal) ? 1 : 0), min: a.min + Math.min(600, m)};
				},
				{days: 0, min: 0}
			),
		now = sum(thisWeek),
		was = sum(lastWeek);
	return {now, was, more: Math.max(0, now.days - was.days)};
}

/* ---------- the picture of a group's week ---------- */
const hm = m => (m < 60 ? `${m}分` : m % 60 ? `${Math.floor(m / 60)}時間${m % 60}分` : `${m / 60}時間`),
	W = 1080,
	PAD = 84;
export const weekSpan = week => {
	const [y, m, d] = week.split("-").map(Number);
	return [new Date(y, m - 1, d), new Date(y, m - 1, d + 6)];
};
/* c: the answer of group_card; name: the name of the group when it shall stand on the picture */
export function groupText(c, name = "") {
	const [a, b] = weekSpan(c.week),
		out = [`${name || "わたしたちのグループ"}の1週間。${date(a)}から${date(b)}。みんなで${hm(c.minutes)}勉強しました。`];
	if (c.goal) out.push(`グループの目標は${c.goal}時間${c.minutes >= c.goal * 60 ? "。目標に届きました" : ""}。`);
	if (c.days) out.push(`3人以上が勉強した日は${c.days}日。`);
	if (c.names?.length) out.push(`${c.names.join("、")}。`);
	return out.join("");
}
export async function drawGroup(c, {css, name = ""}) {
	const [a, b] = weekSpan(c.week),
		cv = document.createElement("canvas"),
		g = cv.getContext("2d"),
		ink = css("--ink"),
		soft = css("--soft"),
		font = (px, w = 500) => (g.font = `${w} ${px}px "FF Maru","Hiragino Maru Gothic ProN","Yu Gothic UI","Noto Sans JP",sans-serif`),
		text = (s, x, y, color, align = "left") => {
			g.fillStyle = color;
			g.textAlign = align;
			g.fillText(s, x, y);
		},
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
	/* the letters come in pieces: a hidden line makes the browser ask for exactly those of this picture (as in js/week.js), but do not wait for ever */
	const all = groupText(c, name) + "みんなの1週間みんなで勉強した時間目標まであと％3人以上が勉強した日のっている人Focusfamily0123456789…",
		ask = document.createElement("div");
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
	/* the names flow over as many lines as they need, three at most */
	font(46);
	const rows = [];
	for (const n of c.names || []) {
		const s = fit(n, 420),
			last = rows.at(-1);
		if (last && g.measureText(last + "・" + s).width <= W - 2 * PAD) rows[rows.length - 1] = last + "・" + s;
		else rows.push(s);
	}
	if (rows.length > 3) rows.splice(3, rows.length, fit(rows[2] + "・ほか", W - 2 * PAD));
	const goalH = c.goal ? 210 : 0,
		dayH = c.days ? 210 : 0,
		H = 640 + dayH + goalH + (rows.length ? 130 + rows.length * 66 : 0);
	cv.width = W;
	cv.height = H;
	g.fillStyle = css("--ledge");
	g.fillRect(0, 0, W, H);
	box(24, 24, W - 48, H - 60, 44, css("--edge"));
	box(30, 30, W - 60, H - 72, 38, css("--card"));
	g.textBaseline = "alphabetic";
	font(68, 800);
	text("みんなの1週間", PAD, 142, ink);
	font(44, 700);
	text("Focusfamily", W - PAD, 142, soft, "right");
	font(46);
	text(`${date(a)}〜${date(b)}`, PAD, 214, soft);
	font(50, 700);
	text(fit(name || "わたしたちのグループ", W - 2 * PAD), PAD, 296, ink);
	const rule = y => {
			g.fillStyle = css("--line");
			g.fillRect(PAD, y, W - 2 * PAD, 4);
		},
		figure = (label, parts, y) => {
			font(46, 700);
			text(label, PAD, y - 96, soft);
			let x = PAD;
			for (const [n, u] of parts) {
				font(116, 800);
				text(n, x, y + 24, ink);
				x += g.measureText(n).width + 8;
				font(48, 700);
				text(u, x, y + 24, ink);
				x += g.measureText(u).width + 14;
			}
		},
		h = Math.floor(c.minutes / 60),
		m = c.minutes % 60;
	rule(340);
	figure("みんなで勉強した時間", [...(h ? [[String(h), "時間"]] : []), ...(m || !h ? [[String(m), "分"]] : [])], 510);
	let y = 590;
	if (c.goal) {
		const part = Math.min(1, c.minutes / (c.goal * 60)),
			w = W - 2 * PAD;
		box(PAD, y, w, 40, 20, css("--line"));
		if (part) box(PAD, y, Math.max(40, w * part), 40, 20, css("--lamp-deep"));
		font(46, 700);
		text(part >= 1 ? `目標の${c.goal}時間に届きました` : `目標は${c.goal}時間`, PAD, y + 110, ink);
		y += goalH;
	}
	if (dayH) {
		rule(y - 10);
		figure("3人以上が勉強した日", [[String(c.days), "日"]], y + 160);
		y += dayH;
	}
	if (rows.length) {
		rule(y);
		y += 24;
		font(46);
		for (const r of rows) text(r, PAD, (y += 66), ink);
	}
	const blob = await new Promise((yes, no) => cv.toBlob(x => (x ? yes(x) : no(new Error("no picture"))), "image/png"));
	return {blob, alt: groupText(c, name), w: W, h: H};
}
/* the value of <input type="datetime-local"> and <input type="date"> */
export const inputDate = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
