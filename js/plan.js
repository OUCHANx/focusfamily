/* The rules of the plan, the exams and the scores.
   Only rules: no page, no storage, no clock. js/app/records.js (`Plan`, `scores`) and js/app/plans.js give in what is saved and asks; tools/plantest.mjs checks them.
   What is kept:
     prefs.subjects[].goal   minutes a week of a subject: this is the plan. There is no second goal: today's goal stands in prefs.goalMin as before; prefs.goalPlan = 1 says that it came from the plan, prefs.goalWas is the goal chosen by hand before that
     prefs.planKind          the template it began with (KINDS)
     prefs.planOff           1 = the student does not want proposals now; the hours stay
     prefs.exams             {id, name, date: first day, n: days (left out = 1, 共通テスト 2), k: kind, over: 1 = the card of the day after was seen, seen: the day of the last card in the morning}
     scores                  {id: {k: kind, d: day, n: name, r: {subject: [points, full marks or 0]}}}, only on this device
   T is tally() of js/day.js: day → {min, subj: name → minutes}. A day is a text like "2026-12-23" */

const next = (k, n) => new Date(Date.parse(k) + n * 864e5).toISOString().slice(0, 10);
const gap = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

/* ---------- the plan ---------- */
export const DAYS = 5; /* the week has two free days (js/day.js) */
export const STEP = 30; /* minutes; one tap on ＋ */
export const MOST = 6000; /* minutes a week of one subject */
/* minutes a week to begin with. as: names that a student may use instead; the time is shared among those that are in the list */
export const KINDS = {
	uni: [
		{name: "英語", cat: "lang", min: 240},
		{name: "数学", cat: "sci", min: 240},
		{name: "国語", cat: "hum", min: 120},
		{name: "理科", cat: "sci", min: 120, as: ["物理", "化学", "生物", "地学"]},
		{name: "社会", cat: "hum", min: 120, as: ["日本史", "世界史", "地理", "公共・倫理・政経", "地理歴史・公民"]},
		{name: "情報", cat: "sci", min: 60}
	],
	high: [
		{name: "英語", cat: "lang", min: 150},
		{name: "数学", cat: "sci", min: 150},
		{name: "国語", cat: "hum", min: 90},
		{name: "理科", cat: "sci", min: 90},
		{name: "社会", cat: "hum", min: 90}
	],
	teiki: [
		{name: "英語", cat: "lang", min: 90},
		{name: "数学", cat: "sci", min: 90},
		{name: "国語", cat: "hum", min: 60},
		{name: "理科", cat: "sci", min: 60, as: ["物理", "化学", "生物", "地学"]},
		{name: "社会", cat: "hum", min: 60, as: ["日本史", "世界史", "地理", "公共・倫理・政経", "地理歴史・公民"]}
	],
	shikaku: []
};
/* a template laid over the subjects of the student: every subject stays, those of the template get their time, missing ones are added (without id). The template 資格・検定 is empty: all at 0 */
export function lay(kind, subjects) {
	const out = subjects.map(s => ({id: s.id, name: s.name, cat: s.cat, min: 0}));
	for (const x of KINDS[kind] || []) {
		const own = out.filter(s => s.name === x.name),
			as = own.length ? own : out.filter(s => x.as?.includes(s.name));
		if (!as.length) out.push({name: x.name, cat: x.cat, min: x.min});
		else for (const s of as) s.min = Math.max(STEP, Math.round(x.min / as.length / STEP) * STEP);
	}
	return out;
}
export const total = rows => rows.reduce((n, r) => n + (+r.min || 0), 0);
/* minutes of one study day when five days carry the week */
export const perDay = week => (week > 0 ? Math.ceil(week / DAYS / 5) * 5 : 0);

const bySubject = (T, from, to) => {
	const by = {};
	for (const [k, d] of T) if (k >= from && k <= to) for (const [n, m] of d.subj) by[n] = (by[n] || 0) + m;
	return by;
};
/* the bars of this week: the subjects with a plan first, in their order, then what was studied besides */
export function week({subjects, T, mon, k, catOf = () => "other"}) {
	const by = bySubject(T, mon, k),
		rows = subjects.map(s => ({id: s.id, name: s.name, cat: s.cat, goal: +s.goal || 0, min: by[s.name] || 0}));
	for (const n of Object.keys(by))
		if (!subjects.some(s => s.name === n)) rows.push({id: "", name: n, cat: catOf(n), goal: 0, min: by[n]});
	return [...rows.filter(r => r.goal), ...rows.filter(r => !r.goal && r.min)];
}
export const MANY = 3; /* subjects proposed for one day */
/* the subjects of today: those of which the largest part of the week is still open, as it stood this morning, so that the list does not change while the student works on it.
   Their minutes add up to today's goal. A week that is behind is never made up for: nobody gets more than the goal of the day */
export function today({subjects, T, mon, k, goal}) {
	const before = k > mon ? bySubject(T, mon, next(k, -1)) : {},
		now = Object.fromEntries(T.get(k)?.subj || []),
		rows = subjects
			.map((s, i) => ({id: s.id, name: s.name, cat: s.cat, i, all: +s.goal || 0, left: (+s.goal || 0) - (before[s.name] || 0)}))
			.filter(r => r.left >= 5)
			.sort((a, b) => b.left / b.all - a.left / a.all || b.all - a.all || a.i - b.i)
			.slice(0, Math.max(1, Math.min(MANY, Math.floor(goal / 25)))),
		sum = rows.reduce((n, r) => n + r.left, 0),
		up = n => Math.ceil(n / 5) * 5;
	let rest = goal;
	return rows.map((r, i) => {
		const min = Math.min(up(r.left), Math.max(10, i === rows.length - 1 ? rest : Math.round((goal * r.left) / sum / 5) * 5));
		rest = Math.max(0, rest - min);
		const did = now[r.name] || 0;
		return {id: r.id, name: r.name, cat: r.cat, min, did, left: Math.max(0, min - did), done: did >= min};
	});
}
/* the timer for a proposal: what is left of it, never more than 50 minutes in one piece */
export const sit = left => Math.max(5, Math.min(50, Math.ceil(left / 5) * 5));

/* ---------- exams ---------- */
export const EXAMS = 5; /* exams to come; those that are over do not count */
export const LONGEST = 7; /* days of one exam */
/* the kind of an exam that was entered without one, read from its name */
export const kindOf = e =>
	e.k ||
	(/定期|中間|期末|学年末|考査|実力テスト/.test(e.name)
		? "teiki"
		: /高校|高等学校/.test(e.name)
			? "high"
			: /共通テスト|大学|二次/.test(e.name)
				? "uni"
				: /検定|検$|級|資格/.test(e.name)
					? "shikaku"
					: "");
export const daysOf = e => Math.max(1, Math.min(LONGEST, e.n | 0 || (/共通テスト/.test(e.name) ? 2 : 1)));
export const lastDay = e => next(e.date, daysOf(e) - 1);
/* "next", "now" (one of its days is today) or "over" */
export const stateOf = (e, k) => (lastDay(e) < k ? "over" : e.date <= k ? "now" : "next");
const order = (a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
export const coming = (exams, k) => exams.filter(e => stateOf(e, k) !== "over").sort(order);
export const past = (exams, k) => exams.filter(e => stateOf(e, k) === "over").sort((a, b) => order(b, a));
/* the first day that counts for an exam: the day after the one before it, of the same kind. Entrance exams within 45 days of each other are one road. "" = from the first record */
export function sinceOf(e, exams) {
	const k = kindOf(e),
		b = exams
			.filter(x => x !== e && x.id !== e.id && kindOf(x) === k && lastDay(x) < e.date)
			.sort((a, c) => order(a, c))
			.pop();
	if (!b) return "";
	return k !== "teiki" && gap(lastDay(b), e.date) <= 45 ? sinceOf(b, exams) : next(lastDay(b), 1);
}
/* what was studied for an exam: {min, days, from: the first of these days or ""} */
export function road(e, exams, T, k) {
	const from = sinceOf(e, exams),
		to = lastDay(e) < k ? lastDay(e) : k,
		days = [...T].filter(([d, x]) => d >= from && d <= to && x.min >= 1);
	return {min: days.reduce((n, [, x]) => n + x.min, 0), days: days.length, from: days.length ? days.reduce((a, [d]) => (d < a ? d : a), days[0][0]) : ""};
}
export const LATE = 30; /* days: an exam that is over for longer has no card any more */
/* the card of this moment: in the morning of an exam {k: "day", e, i: which of its days}, from the day after it {k: "after", e, all: the ids of everything that is over and has had no card}, otherwise null.
   es: the exams that share the card (e is the first): all of today, or those that ended on the same day. While another exam goes on, nobody is asked for the next goal */
export function cardOf(exams, k, hour) {
	const now = exams.filter(e => stateOf(e, k) === "now").sort(order);
	if (now.length) {
		const es = hour >= 4 && hour < 12 ? now.filter(e => e.seen !== k) : [];
		return es.length ? {k: "day", e: es[0], es, i: gap(es[0].date, k) + 1} : null;
	}
	const over = past(exams, k)
			.filter(x => !x.over && gap(lastDay(x), k) <= LATE)
			.sort((a, b) => (lastDay(a) < lastDay(b) ? 1 : lastDay(a) > lastDay(b) ? -1 : 0)),
		es = over.filter(x => lastDay(x) === lastDay(over[0]));
	return es.length ? {k: "after", e: es[0], es, all: over.map(x => x.id)} : null;
}

/* ---------- scores: only for the student, never beside those of others ---------- */
const whole = x => Number.isFinite(x) && x >= 0 && x <= 1000;
/* what comes from storage or a backup: only what can be used */
export function clean(S) {
	const out = {};
	for (const [id, x] of Object.entries(S || {})) {
		if (!x || typeof x !== "object" || !/^\d{4}-\d{2}-\d{2}$/.test(x.d) || isNaN(Date.parse(x.d)) || !x.r || typeof x.r !== "object") continue;
		const r = {};
		for (const [n, v] of Object.entries(x.r))
			if (n && Array.isArray(v) && whole(v[0])) r[n] = [v[0], whole(v[1]) && v[1] >= v[0] ? v[1] : 0];
		if (Object.keys(r).length) out[id] = {k: typeof x.k === "string" ? x.k : "moshi", d: x.d, n: typeof x.n === "string" ? x.n : "", r};
	}
	return out;
}
/* the newest first */
export const list = S => Object.entries(S).map(([id, x]) => ({id, ...x})).sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : a.id < b.id ? 1 : -1));
/* one line per subject of one kind of test, oldest point first: {name, at: [{d, p, f, pct}]}. The subject of the newest test comes first. Without full marks there is a number but no place on the line */
export function lines(S, kind) {
	const by = new Map();
	for (const x of list(S).filter(x => x.k === kind))
		for (const [n, [p, f]] of Object.entries(x.r)) {
			if (!by.has(n)) by.set(n, []);
			by.get(n).unshift({d: x.d, p, f, pct: f ? (p / f) * 100 : null});
		}
	return [...by].map(([name, at]) => ({name, at}));
}
/* the full marks a subject had the last time in this kind of test, or 0 */
export const fullOf = (S, kind, name) => list(S).find(x => x.k === kind && x.r[name]?.[1])?.r[name][1] || 0;
