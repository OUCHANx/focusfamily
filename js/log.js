/* The rules of the records: joining the rows of two tabs, corrections and deletions, sums of days, weeks and months, shares, hours of the day.
   Only rules: no page, no storage, no clock. js/app/records.js (`Rec`) and js/app/log.js give in what is saved; tools/logtest.mjs checks them.
   A record: {id, start, end, min, subj, subjName, cat, memo, …} and, when there is something to say:
     hand 1     typed in by the student: it counts in the student's own sums and goals, never for あかり, looks, places, quests, the story or anything others see; it is never sent
     feel       "good" | "ok" | "hard", one tap on the reward card
     todo       the id of the to-do it was spent on
     ed         when it was last corrected; of two versions of a row the later one is right
     was        its minutes before they were made shorter
   A deleted row leaves its id and the moment in the key "gone" {id: at}, so that another tab does not bring it back. */

export const FEEL = ["good", "ok", "hard"];
export const MAX = 600; /* minutes of one record */

/* rows of two tabs (or of a backup): each id once, the later version, nothing that was deleted after its last change */
export function join(a, b, gone = {}) {
	const by = new Map();
	for (const s of [...a, ...b]) {
		if (!s?.id || gone[s.id] > (s.ed || 0)) continue;
		const was = by.get(s.id);
		if (!was || (s.ed || 0) > (was.ed || 0)) by.set(s.id, s);
	}
	return [...by.values()].sort((x, y) => x.start - y.start);
}
/* the later moment for each id; what was deleted long ago is forgotten: no tab is open that long */
export function joinGone(a, b, now) {
	const out = {};
	for (const x of [a, b])
		for (const [k, v] of Object.entries(x || {}))
			if (v > now - 60 * 864e5 && !(out[k] > v)) out[k] = v;
	return out;
}

const two = n => String(n).padStart(2, "0"),
	utc = k => Date.parse(k + "T00:00:00Z"),
	text = ms => new Date(ms).toISOString().slice(0, 10);
export const addDays = (k, n) => text(utc(k) + n * 864e5);
/* "2026-12" + -1 → "2026-11" */
export function addMonths(m, n) {
	const i = +m.slice(0, 4) * 12 + +m.slice(5, 7) - 1 + n;
	return Math.floor(i / 12) + "-" + two((i % 12) + 1);
}
export const daysIn = m => new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7), 0)).getUTCDate();

/* minutes from one day to another, both counted. T: tally() of js/day.js */
export function between(T, from, to) {
	let n = 0;
	for (const [k, d] of T) if (k >= from && k <= to) n += d.min;
	return n;
}
/* this week and the one before up to the same day: a week that has just begun is not held against a whole one */
export function week(T, today, monday) {
	const last = addDays(today, -7),
		days = [...Array(7)].map((_, i) => {
			const k = addDays(monday, i);
			return {k, min: T.get(k)?.min || 0, today: k === today, next: k > today};
		});
	return {days, min: between(T, monday, today), before: between(T, addDays(monday, -7), last), to: last};
}
/* one month: {min, n, on: days with a record, before: the month before (up to the same day while the month still runs), to: that day or ""} */
export function month(T, m, today) {
	const now = today.slice(0, 7) === m,
		p = addMonths(m, -1),
		to = now ? p + "-" + two(Math.min(+today.slice(8), daysIn(p))) : p + "-31",
		days = [...T].filter(([k]) => k.startsWith(m));
	return {
		min: days.reduce((n, [, d]) => n + d.min, 0),
		on: days.length,
		before: between(T, p + "-01", to),
		to: now ? to : ""
	};
}
/* minutes per subject, the largest first, with its share in whole percent */
export function shares(rows) {
	const by = new Map(),
		all = rows.reduce((n, s) => n + s.min, 0);
	for (const s of rows) {
		const k = s.subjName || "",
			x = by.get(k) || {name: k, cat: s.cat, min: 0};
		x.min += s.min;
		by.set(k, x);
	}
	return [...by.values()].sort((a, b) => b.min - a.min).map(x => ({...x, pct: all ? Math.round((x.min / all) * 100) : 0}));
}
/* minutes per hour of the clock (0–23). A session with pauses is spread evenly from its beginning to its end; a record typed in has no hour */
export function hours(rows) {
	const out = Array(24).fill(0);
	for (const s of rows) {
		if (s.hand || !(s.min >= 1)) continue;
		const end = Math.max(s.end || 0, s.start + s.min * 6e4),
			per = s.min / (end - s.start);
		for (let a = s.start; a < end; ) {
			const d = new Date(a),
				h = d.getHours(),
				next = Math.min(end, d.setMinutes(60, 0, 0));
			out[h] += (next - a) * per;
			a = next;
		}
	}
	return out;
}
/* the hour with the most study, or -1 */
export const topHour = h => (Math.max(...h) >= 1 ? h.indexOf(Math.max(...h)) : -1);
/* minutes per to-do */
export function perTodo(rows) {
	const by = new Map();
	for (const s of rows) if (s.todo) by.set(s.todo, (by.get(s.todo) || 0) + s.min);
	return by;
}
/* what the words of a to-do say about it: a length ("30分") and a subject that is named in it */
export function guess(t, subjects) {
	const m = +(/(\d{1,3})\s*分/.exec(t.normalize("NFKC"))?.[1] || 0),
		s = subjects.filter(x => x.name && t.includes(x.name)).sort((a, b) => b.name.length - a.name.length)[0];
	return {...(s ? {subj: s.id} : {}), ...(m >= 5 && m <= 180 ? {min: m} : {})};
}
