/* The rules of a day: today's goal, the three small tasks, the rhythm of the week, the sums of あかり, rest at night and on long days, and the calendar file for tomorrow.
   Only rules: no page, no storage, no clock. js/app/records.js (`Day`) gives in what is saved and asks; tools/daytest.mjs checks them. The sums and the reasons stand in docs/design/rewards.md.
   A day is a text like "2026-12-23": the study day, which begins at 04:00 (dayKey in js/app/base.js).
   What is kept: prefs.goalMin (only when the student chose a goal), prefs.rh (what must never be lost: {d: most days in a week, w: most weeks in a row, s: short sessions that counted before December 2026}) and the log of days:
   {"2026-12-23": {g: goal in minutes when it was reached, m: the changing task, s: its subject, t: 1 = a to-do was finished, p: {one, goal, more: paid}, f: {id: text of a finished to-do}}} */

/* ---------- あかり for a session ---------- */
/* for a timer that ran to its end: [from this length in minutes, あかり]. A short timer pays its minutes only, so cutting study into small pieces brings nothing */
export const BONUS = [
	[90, 30],
	[50, 20],
	[25, 10],
	[15, 5]
];
export const bonusOf = min => BONUS.find(([from]) => min >= from)?.[1] || 0;
/* a session counts for looks and quests from this length */
export const COUNTS = 15;

/* ---------- today's goal ---------- */
export const GOAL_FROM = 15,
	GOAL_TO = 480,
	GOAL_STEP = 5;
/* proposed from 「いちばんの目標」 */
export const GOAL = {juken: 60, teiki: 30, shikaku: 45, read: 20, other: 30};
export const goalFit = n => Math.max(GOAL_FROM, Math.min(GOAL_TO, Math.round(n / GOAL_STEP) * GOAL_STEP));
export const goalOf = P => (Number.isFinite(P.goalMin) ? goalFit(P.goalMin) : GOAL[P.goal] || GOAL.other);

/* ---------- days as texts ---------- */
export const shift = (k, n) => new Date(Date.parse(k) + n * 864e5).toISOString().slice(0, 10);
/* 0 = Monday */
const weekday = k => (new Date(Date.parse(k)).getUTCDay() + 6) % 7;
export const monday = k => shift(k, -weekday(k));

/* the records, day by day: {min, n, subj: name → minutes, hard: the last subject marked 難しかった (record.feel = "hard") and not better since} */
export function tally(sessions, keyOf) {
	const T = new Map();
	for (const s of sessions) {
		if (!(s.min >= 1)) continue;
		const k = keyOf(s.start);
		let d = T.get(k);
		if (!d) T.set(k, (d = {min: 0, n: 0, subj: new Map(), hard: ""}));
		d.min += s.min;
		d.n++;
		if (s.subjName) d.subj.set(s.subjName, (d.subj.get(s.subjName) || 0) + s.min);
		if (s.feel === "hard" && s.subjName) d.hard = s.subjName;
		else if (s.feel && s.subjName === d.hard) d.hard = "";
	}
	return T;
}

/* ---------- the three small tasks ---------- */
export const PAY = {one: 5, goal: 10, more: 5};
export const REVIEW = 10; /* minutes */
/* the third task: ten minutes of what was hard yesterday, otherwise by turns a second subject and one to-do */
export function moreOf(T, k, subjects = []) {
	const hard = T.get(shift(k, -1))?.hard;
	if (hard) return {m: "review", s: hard};
	return {m: subjects.length > 1 && (Date.parse(k) / 864e5) % 2 ? "subject" : "todo"};
}

/* one day as it stands. todo: is a to-do of this day done? T holds all records, E only those the timer measured: records typed in count for the goal, but no task is paid for them */
export function dayOf({T, E = T, log, k, P, todo = false}) {
	const none = {min: 0, n: 0, subj: new Map()},
		d = T.get(k) || none,
		own = E.get(k) || none,
		e = log[k] || {},
		goal = e.g || goalOf(P),
		x = e.m ? e : moreOf(T, k, P.subjects),
		done = {
			one: own.n > 0,
			goal: !!e.g || d.min >= goal,
			more: x.m === "review" ? (own.subj.get(x.s) || 0) >= REVIEW : x.m === "subject" ? own.subj.size > 1 : !!e.t || todo
		};
	return {
		k,
		min: d.min,
		n: d.n,
		goal,
		left: done.goal ? 0 : goal - d.min,
		ratio: done.goal ? 1 : d.min / goal,
		done: done.goal,
		tasks: ["one", "goal", "more"].map(id => ({
			id,
			kind: id === "more" ? x.m : id,
			subj: id === "more" ? x.s || "" : "",
			done: done[id],
			paid: !!e.p?.[id],
			/* the goal was reached with records typed in: done, but nothing to pay until the timer alone gets there */
			hand: id === "goal" && done.goal && !e.p?.goal && own.min < goal,
			pay: PAY[id]
		}))
	};
}
/* writes down what was reached on a day: from then on the stamp stays, also when the goal is changed. Answers true when the goal was reached just now */
export function note(o) {
	const v = dayOf(o),
		e = (o.log[o.k] ||= {}),
		more = v.tasks[2];
	if (!e.m) {
		e.m = more.kind;
		if (more.subj) e.s = more.subj;
	}
	if (o.todo && e.m === "todo") e.t = 1;
	if (!v.done || e.g) return false;
	e.g = v.goal;
	return true;
}
/* pays each finished task once. A day that was left before its card came (a session past 04:00, a to-do ticked while the timer ran) is still paid within a week */
export function settle({T, E = T, log, today, P}) {
	const paid = [];
	for (let i = 6; i >= 0; i--) {
		const k = shift(today, -i),
			e = log[k];
		if (!e) continue;
		for (const x of dayOf({T, E, log, k, P}).tasks)
			if (x.done && !x.paid && !x.hand && (x.id !== "goal" || e.g)) {
				(e.p ||= {})[x.id] = 1;
				paid.push({...x, k, paid: true});
			}
	}
	return paid;
}
/* a record was deleted or made shorter: a stamp that is not true any more goes, unless it was paid (what was earned stays earned) */
export function unstamp({T, log, k}) {
	const e = log[k];
	if (!e?.g || e.p?.goal || (T.get(k)?.min || 0) >= e.g) return false;
	delete e.g;
	return true;
}
/* a log that comes from storage or a backup: only what can be used */
export function clean(log) {
	for (const [k, e] of Object.entries(log)) {
		if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || isNaN(Date.parse(k)) || !e || typeof e !== "object") {
			delete log[k];
			continue;
		}
		if ("g" in e && !(e.g >= 1)) delete e.g;
		if ("m" in e && !["review", "subject", "todo"].includes(e.m)) delete e.m;
		if ("p" in e && (!e.p || typeof e.p !== "object")) delete e.p;
		/* the to-dos finished on that day: id → text */
		if ("f" in e) {
			if (!e.f || typeof e.f !== "object" || Array.isArray(e.f)) delete e.f;
			else for (const [i, x] of Object.entries(e.f)) if (typeof x !== "string" || !x.trim()) delete e.f[i];
		}
	}
	return log;
}

/* ---------- the rhythm of the week: five days of study and two free days ---------- */
export const DAYS = 5;
/* T: tally, today, keep: prefs.rh. Nothing in the answer says that something was lost: a week that was not reached is just not counted */
export function rhythm(T, today, keep = {}) {
	const days = [...T.keys()].filter(k => k <= today).sort(),
		first = days[0] || today,
		mon = monday(today),
		/* the first week is shorter for whoever begins in the middle of it; two days are free there, too */
		need = m => (m === monday(first) ? Math.max(1, Math.min(DAYS, 7 - weekday(first) - 2)) : DAYS),
		per = new Map();
	let row = 0,
		most = 0,
		last = "";
	for (const k of days) {
		per.set(monday(k), (per.get(monday(k)) || 0) + 1);
		row = last && shift(last, 1) === k ? row + 1 : 1;
		most = Math.max(most, row, per.get(monday(k)));
		last = k;
	}
	let run = 0,
		best = 0,
		weeks = 0;
	for (let m = monday(first); m <= mon; m = shift(m, 7)) {
		if ((per.get(m) || 0) >= need(m)) {
			weeks++;
			best = Math.max(best, ++run);
		} else if (m !== mon) run = 0;
	}
	const n = per.get(mon) || 0,
		before = days.filter(k => k < today).pop();
	return {
		n,
		need: need(mon),
		met: n >= need(mon),
		days: [...Array(7)].map((_, i) => {
			const k = shift(mon, i);
			return {k, on: T.has(k) && k <= today, today: k === today, next: k > today};
		}),
		run /* weeks in a row up to now; the running week only counts once it is reached */,
		weeks /* all weeks that were reached */,
		best: Math.max(best, keep.w || 0),
		bestDays: Math.max(most, keep.d || 0),
		total: days.length,
		yesterday: T.get(shift(today, -1))?.min || 0,
		away: before ? Math.round((Date.parse(today) - Date.parse(before)) / 864e5) : 0 /* days since the last study day before today */
	};
}
/* ---------- kind at night and on long days: words and the order of two buttons, never a lock and never fewer あかり ---------- */
export const NIGHT = [23, 4]; /* from 23:00 until the study day ends */
export const nightAt = h => h >= NIGHT[0] || h < NIGHT[1];
export const REST = 4, /* minutes between two sessions that count as a break */
	LONG_ROW = 90,
	LONG_DAY = 180;
/* minutes of study up to the last record without a break in between */
export function rowOf(sessions) {
	let min = 0,
		next = 0;
	for (let i = sessions.length; i--; ) {
		const s = sessions[i];
		if (!(s.min >= 1)) continue;
		if (next && (next - s.end) / 6e4 >= REST) break;
		min += s.min;
		next = s.start;
	}
	return min;
}
/* what the card of a finished session says, one thing only: "night", "day" (three hours in a day, and each three hours after that) or "row" (90 minutes without a break), otherwise "".
   m: minutes of this session, day: minutes of its day together with it, row: rowOf(), hour: on the clock of the student */
export const careOf = ({m, day, row, hour}) =>
	nightAt(hour)
		? "night"
		: Math.floor(day / LONG_DAY) > Math.floor((day - m) / LONG_DAY)
			? "day"
			: row >= LONG_ROW
				? "row"
				: "";
/* the break that follows, in minutes */
export const breakOf = (len, care) => (care === "day" ? 20 : care === "row" || len >= 50 ? 10 : 5);

/* ---------- a plan for tomorrow: a calendar file made on the device (RFC 5545). The time has no zone, so it is the time on the student's own clock ---------- */
export function calFile({at, min, title, text = "", url = "", id, made = at}) {
	const two = n => String(n).padStart(2, "0"),
		local = d =>
			`${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}T${two(d.getHours())}${two(d.getMinutes())}00`,
		utc = d => d.toISOString().replace(/[-:]|\.\d+/g, ""),
		say = s => s.replace(/[\\;,]/g, "\\$&").replace(/\r?\n/g, "\\n"),
		/* a line has 75 bytes at most; the rest goes on in the next one, which begins with a space */
		fold = s => {
			let out = "",
				n = 0;
			for (const c of s) {
				const b = c.codePointAt(0),
					w = b < 0x80 ? 1 : b < 0x800 ? 2 : b < 0x10000 ? 3 : 4;
				if (n + w > 74) {
					out += "\r\n ";
					n = 1;
				}
				out += c;
				n += w;
			}
			return out;
		};
	return (
		[
			"BEGIN:VCALENDAR",
			"VERSION:2.0",
			"PRODID:-//Focusfamily//JA",
			"BEGIN:VEVENT",
			"UID:" + id,
			"DTSTAMP:" + utc(new Date(made)),
			"DTSTART:" + local(new Date(at)),
			"DTEND:" + local(new Date(at + min * 6e4)),
			"SUMMARY:" + say(title),
			...(text ? ["DESCRIPTION:" + say(text)] : []),
			...(url ? ["URL:" + url] : []),
			"BEGIN:VALARM",
			"ACTION:DISPLAY",
			"TRIGGER:-PT5M",
			"DESCRIPTION:" + say(title),
			"END:VALARM",
			"END:VEVENT",
			"END:VCALENDAR"
		]
			.map(fold)
			.join("\r\n") + "\r\n"
	);
}
/* what opens looks (js/avatar.js, skinStatus): minutes, sessions from 15 minutes on, days of this week, most days in a week */
export const looks = (sessions, r, keep = {}) => ({
	min: sessions.reduce((a, s) => a + s.min, 0),
	sess: sessions.filter(s => s.min >= COUNTS).length + (keep.s || 0),
	days: r.n,
	best: r.bestDays
});
