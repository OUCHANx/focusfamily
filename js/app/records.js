/* What was studied: the records, today and the week (Day), the plan, the scores; and what is counted for the operator (track). */
/* ---- links: written by tools/fmt.mjs ---- */
import "./seats.js";
import {$, dayKey, esc} from "./base.js";
import {merge3, store} from "./store.js";
import {P, now, setP, t, uid} from "./prefs.js";
import {RUN, S} from "./clock.js";
import {msg} from "./toast.js";
import {Presence} from "./presence.js";
import {besideMe} from "./seating.js";
import {hmFmt, invitedN, keepOpen} from "./places.js";
import {MC, renderAkari, saveMC} from "./shop.js";
import {updateMenu} from "./bar.js";
import {Quests} from "./quests.js";
import {dayTask} from "./today.js";
import {renderLog} from "./log.js";
import {openFb} from "./coach.js";
import {curView} from "./boot.js";
import * as DAY from "../day.js";
import {icon as ic} from "../icons.js";
import * as LOG from "../log.js";
import * as PLAN from "../plan.js";
export {sessions, timed, gone, joinSessions, outId, closetNew, setClosetNew, record, Rec, days, Day, Plan, scores,
	EV_KNOWN, track, track1, News, sendErr};
/* ---- end of links ---- */
/* ================= records (saved on every change and every 30 s) ================= */
/* sessions: all records. timed: those the timer measured. Whatever earns or opens something, or is seen by others, counts timed only; a record typed in (hand: 1) counts in the student's own sums */
let sessions, timed;
const setRows = a => {
	sessions = a;
	timed = a.some(s => s.hand) ? a.filter(s => !s.hand) : a;
};
setRows(store.get("sessions", []));
store.own = sessions.length > 0;
/* what was deleted, id → moment: another tab, which still has the row, must not write it back */
let gone = LOG.joinGone(store.get("gone", {}), {}, Date.now());
if (Object.keys(gone).length) setRows(LOG.join(sessions, [], gone));
store.here.gone = () => gone;
store.live.gone = x => {
	gone = LOG.joinGone(gone, x, Date.now());
	setRows(LOG.join(sessions, [], gone));
};
const joinSessions = (a, b) => LOG.join(a, b, gone);
store.here.sessions = () => sessions;
store.live.sessions = x => {
	store.pull("gone");
	setRows(joinSessions(sessions, x));
};
const saveSessions = () => {
	store.pull("sessions");
	return store.set("sessions", sessions);
};
/* the upload queue holds only the ids of records not sent yet (older versions stored the whole record) */
const outId = x => (typeof x === "string" ? x : x.id);
{
	/* a whole record that still waits becomes its id, so that a correction or a deletion reaches it as well */
	const q = store.get("outbox", []),
		have = new Set(sessions.map(s => s.id));
	if (q.some(x => have.has(x?.id)))
		store.set(
			"outbox",
			q.map(x => (have.has(x?.id) ? x.id : x))
		);
}
let closetNew = false;
const setClosetNew = v => (closetNew = v);
const record = o => {
	store.own = true;
	/* first it counts for the chapter that is open, then it is a record, then the next chapter may open: the session that opens a chapter counts for none of its tasks */
	if (S.side || besideMe()) Quests.did("side", o.min);
	sessions.push(o);
	setRows(sessions);
	saveSessions();
	keepOpen();
	Day.note(dayKey(o.start));
	Quests.st();
	/* the closet opens with the first finished session */
	if (!P.closetOpen) {
		closetNew = true;
		setP({closetOpen: true});
	}
	Presence.upload?.(o);
	keepData();
};
/* correcting, adding and deleting records. Nothing that was paid is taken back; the sums, the opened places and looks follow the records.
   A record that is already on the server is deleted there and, when it still exists here, sent again (Presence.unsend). */
const Rec = {
	undo: null /* {row, tm}: deleted a moment ago, for 5 seconds with 「元に戻す」 */,
	/* the moment of a change; always later than a deletion of the same row */
	at: id => Math.max(Date.now(), (gone[id] || 0) + 1),
	put(row) {
		row = {...row, ed: this.at(row.id)};
		setRows(LOG.join(sessions, [row], gone));
		store.own = true;
		saveSessions();
		return row;
	},
	/* the days whose sums changed */
	days(...ks) {
		for (const k of new Set(ks)) {
			if (DAY.unstamp({T: Day.tally(), log: days, k})) Day.save();
			Day.note(k);
		}
		/* the stamp of a goal reached by typing is shown where it is typed, not on the next reward card */
		Day.closed = "";
	},
	add(o) {
		const row = this.put({
			id: "h" + Date.now().toString(36) + uid().slice(0, 3),
			seat: -1,
			mode: "hand",
			...o,
			hand: 1
		});
		this.days(dayKey(row.start));
		return row;
	},
	/* x: {subj, subjName, cat, min, memo, feel, start}. false: the record is gone, another tab has deleted it */
	edit(id, x) {
		store.pull("sessions");
		const old = sessions.find(s => s.id === id);
		if (!old) return false;
		const row = {...old, ...x};
		if (!row.feel) delete row.feel;
		if (!old.hand && row.min < old.min) row.was = old.was || old.min;
		if (row.min >= row.was) delete row.was;
		this.put(row);
		if (row.min !== old.min || row.start !== old.start) this.days(dayKey(old.start), dayKey(row.start));
		if (!old.hand && (row.min !== old.min || row.subjName !== old.subjName || row.cat !== old.cat))
			Presence.unsend?.(id);
		return true;
	},
	drop(id) {
		this.done();
		store.pull("sessions");
		const row = sessions.find(s => s.id === id);
		if (!row) return false;
		gone[id] = this.at(id);
		store.set("gone", gone);
		setRows(LOG.join(sessions, [], gone));
		saveSessions();
		this.days(dayKey(row.start));
		if (!row.hand) Presence.unsend?.(id, true);
		this.undo = {row, tm: setTimeout(() => this.done(true), 5000)};
		return true;
	},
	back() {
		const u = this.undo;
		if (!u) return;
		clearTimeout(u.tm);
		this.undo = null;
		this.put(u.row);
		this.days(dayKey(u.row.start));
		if (!u.row.hand) Presence.resend?.(u.row);
	},
	/* the 5 seconds are over */
	done(draw) {
		if (!this.undo) return;
		clearTimeout(this.undo.tm);
		this.undo = null;
		Presence.flush?.();
		if (draw && curView === "log") renderLog();
	}
};
/* ---------- the day: today's goal, three small tasks, the rhythm of the week. The rules stand in js/day.js; here they meet what is saved.
   Read: Day.now() (today as it stands), Day.week() (rhythm, best, yesterday, days away; own() without the records typed in, for quests and looks), Day.looks() (what opens looks). The log of days is the key "days" ---------- */
let days = DAY.clean(store.get("days", {}));
store.here.days = () => days;
store.live.days = (x, base) => {
	days = DAY.clean(merge3(base || {}, days, x));
};
const Day = {
	T: null,
	sig: "",
	closed:
		"" /* the day whose goal was reached by the session that just ended; the reward card shows the stamp once */,
	E: null /* the same without records typed in */,
	tally() {
		let min = 0,
			ed = 0;
		for (const x of sessions) {
			min += x.min;
			if (x.ed > ed) ed = x.ed;
		}
		const g = sessions.length + ":" + min + ":" + ed;
		if (g !== this.sig) {
			this.T = DAY.tally(sessions, dayKey);
			this.E = timed === sessions ? this.T : DAY.tally(timed, dayKey);
			this.sig = g;
			this.wk = null;
		}
		return this.T;
	},
	arg(k) {
		return {
			T: this.tally(),
			E: this.E,
			log: days,
			k,
			P,
			todo: P.todo?.day === k && P.todo.items.some(x => x.done)
		};
	},
	now(k = dayKey(now())) {
		return DAY.dayOf(this.arg(k));
	},
	wk: null,
	week() {
		const T = this.tally(),
			k = dayKey(now());
		if (this.wk?.k !== k) {
			const own = DAY.rhythm(this.E, k, P.rh);
			this.wk = {k, own, r: this.E === T ? own : DAY.rhythm(T, k, P.rh)};
		}
		return this.wk.r;
	},
	own() {
		this.week();
		return this.wk.own;
	},
	looks() {
		/* inv: the pair outfit comes with three invited friends, or from the friend who invited (Circle) */
		return {...DAY.looks(timed, this.own(), P.rh), inv: P.pair ? 3 : invitedN()};
	},
	/* the days whose goal the timer alone reached, or that were paid: what the quests count. A record typed in never finishes a quest */
	real() {
		this.tally();
		return Object.fromEntries(
			Object.entries(days).filter(([k, e]) => e.g && (e.p?.goal || (this.E.get(k)?.min || 0) >= e.g))
		);
	},
	save() {
		store.set("days", days);
	},
	/* after every record, every to-do and every change of the goal */
	note(k = dayKey(now())) {
		store.pull("days");
		const was = JSON.stringify(days[k] || 0);
		if (DAY.note(this.arg(k))) this.closed = k;
		if (JSON.stringify(days[k]) !== was) this.save();
		const r = this.own(),
			H = P.rh || {};
		if (r.bestDays > (H.d || 0) || r.best > (H.w || 0)) {
			setP({rh: {...H, d: r.bestDays, w: r.best}});
		}
	},
	/* a to-do was finished today, or it was not after all: 記録 keeps its words */
	fin(x, on) {
		store.pull("days");
		const e = (days[dayKey(now())] ||= {});
		if (on) (e.f ||= {})[x.id] = x.t;
		else if (e.f) delete e.f[x.id];
		this.save();
	},
	/* pays the finished tasks: {v: that day, closed, paid} */
	pay(k = dayKey(now())) {
		const closed = this.closed === k,
			paid = DAY.settle({T: this.tally(), E: this.E, log: days, today: dayKey(now()), P});
		this.closed = "";
		if (paid.length) {
			MC.akari += paid.reduce((a, x) => a + x.pay, 0);
			this.save();
			saveMC();
			renderAkari();
		}
		return {v: this.now(k), closed, paid};
	},
	/* for the reward card of a session of m minutes that belongs to day k: tasks and quests are paid, and care says whether it is time to rest ("night", "day", "row" or "") */
	card(k, m) {
		const o = this.pay(k),
			quests = Quests.settle(),
			care = DAY.careOf({m, day: o.v.min, row: DAY.rowOf(timed), hour: new Date(now()).getHours()});
		return {...o, quests, care};
	},
	/* a to-do was ticked or the goal was changed: paid at once, unless a session runs (then its card pays) or あかり were never explained yet (the first card does that) */
	touch() {
		this.note();
		if (RUN(S.phase) || !P.akTold) return;
		const {paid, closed} = this.pay();
		if (paid.length)
			msg(closed ? "dyGoalMsg" : "dyPaid", {
				x: dayTask(paid.at(-1)),
				n: paid.reduce((a, x) => a + x.pay, 0)
			});
	}
};
/* ---------- the plan, the exams, the scores. The rules stand in js/plan.js; here they meet what is saved.
   The plan is the weekly time of each subject (P.subjects[].goal). It gives today's subjects (Plan.today) and, when the student wants it, today's goal: that is written into P.goalMin, there is no second goal ---------- */
const Plan = {
	on: () => !P.planOff && P.subjects.some(s => s.goal > 0),
	arg() {
		const k = dayKey(now());
		return {subjects: P.subjects, T: Day.tally(), k, mon: DAY.monday(k), goal: DAY.goalOf(P)};
	},
	/* this week, subject by subject; without a plan (or when it is put away) only what was studied */
	week() {
		const a = this.arg();
		if (P.planOff) a.subjects = P.subjects.map(s => ({...s, goal: 0}));
		return PLAN.week({...a, catOf: n => sessions.findLast?.(s => s.subjName === n)?.cat || "other"});
	},
	/* the subjects proposed for today, without those the student has put away */
	today() {
		if (!this.on()) return [];
		const a = this.arg(),
			x = P.planX?.k === a.k ? P.planX.ids : [];
		return PLAN.today(a).filter(r => !x.includes(r.id));
	},
	say: rows => rows.map(r => r.name + " " + hmFmt(r.min)).join("・"),
	/* the subjects changed somewhere else: a goal that came from the plan follows it */
	follow() {
		if (!P.goalPlan) return;
		const n = this.on() ? PLAN.perDay(P.subjects.reduce((a, s) => a + (+s.goal || 0), 0)) : 0;
		if (n) setP({goalMin: DAY.goalFit(n)});
		else this.leave();
	},
	/* today's goal does not come from the plan any more: the one that the student had chosen before is back */
	leave() {
		setP({goalMin: P.goalWas || undefined, goalWas: undefined, goalPlan: undefined});
	},
	/* the student does not want proposals now. The hours stay for later */
	away() {
		setP({planOff: 1});
		this.follow();
	}
};
let scores = PLAN.clean(store.get("scores", {}));
store.here.scores = () => scores;
store.live.scores = (x, base) => {
	scores = PLAN.clean(merge3(base || {}, scores, x));
};
/* after a finished session the browser is asked not to clean this app's data away when space runs low (at most 3 times: some browsers say no at first and yes after a few visits) */
const keepData = async () => {
	try {
		if ((P.keepN || 0) >= 3 || !navigator.storage?.persist || (await navigator.storage.persisted())) return;
		setP({keepN: (await navigator.storage.persist()) ? 3 : (P.keepN || 0) + 1});
	} catch (e) {}
};
/* anonymous usage events (opt-out in settings); queued locally, sent when online */
/* event names the first events table accepts (supabase/schema2.sql); newer names need the wider check added later */
const EV_KNOWN = new Set([
	"open",
	"start",
	"finish",
	"pause",
	"solo_on",
	"exam_start",
	"exam_end",
	"away",
	"feedback_open",
	"reconnect"
]);
/* picture quality: 自動 / きれい / かるい. The old switch (P.lp) becomes かるい when it was on; it is still written for a page that is cached from before. Not kept here: every start works it out again until something is saved */
if (!["auto", "high", "low"].includes(P.q)) P.q = P.lp ? "low" : "auto";
const track = (name, props = {}) => {
	if (!P.ana) return;
	const q = store.get("evq", []);
	if (q.length > 500) q.splice(0, 100);
	q.push({name, props, at: new Date().toISOString()});
	store.set("evq", q); /* Presence sends them once a minute */
};

/* counted once per visit of the page, whatever happens how often */
const counted = new Set();
const track1 = (name, props) => {
	if (counted.has(name)) return;
	counted.add(name);
	track(name, props);
};
/* one-line news of the operator (schema14.sql): a line on top of その他 with a dot while something is unread. Without a connection the last known ones, on an older database nothing */
const News = {
	at: -1e9,
	list: () => store.get("news", []),
	fresh() {
		const seen = store.get("newsSeen", []);
		return this.list().some(x => !seen.includes(x.id));
	},
	day: x => t("nwDay", {m: +x.day.slice(5, 7), d: +x.day.slice(8, 10)}),
	async get() {
		if (!Presence.online || performance.now() - this.at < 18e5) return;
		this.at = performance.now();
		try {
			const {data, error} = await Presence.sb.rpc("news");
			if (error || !Array.isArray(data)) return;
			store.set("news", data);
			/* whoever is new here has missed nothing */
			if (!store.get("newsSeen", null)) store.set("newsSeen", sessions.length ? [] : data.map(x => x.id));
			this.draw();
		} catch (e) {}
	},
	line() {
		const x = this.list()[0];
		$("newsC").hidden = !x;
		if (x) $("newsL").textContent = this.day(x) + "　" + x.text;
		$("newsDot").hidden = !this.fresh();
	},
	draw() {
		this.line();
		updateMenu();
	},
	open() {
		let d = $("newsD");
		if (!d) {
			d = document.createElement("dialog");
			d.id = "newsD";
			d.className = "sheet";
			d.setAttribute("aria-labelledby", "newsT");
			d.innerHTML = `<div class="sh"><span class="sh-ic">${ic("bell")}</span><h2 id="newsT" tabindex="-1" autofocus>${esc(t("nwT"))}</h2><button type="button" class="close" aria-label="閉じる">✕</button></div><ul class="newsl"></ul><button type="button" class="btn">${esc(t("fbBtn"))}</button>`;
			document.body.append(d);
			d.querySelector(".close").onclick = () => d.close();
			/* その他 has closed itself: the reading goes on at its button (not while the feedback form is open) */
			d.addEventListener("close", () => $("b-info").focus());
			d.querySelector(".btn").onclick = () => {
				d.close();
				openFb("news");
			};
		}
		d.querySelector("ul").innerHTML = this.list()
			.map(
				x =>
					`<li><small>${esc(this.day(x))}${x.voice ? "・" + esc(t("nwVoice")) : ""}</small>${esc(x.text)}</li>`
			)
			.join("");
		d.showModal();
		store.set(
			"newsSeen",
			this.list().map(x => x.id)
		);
		this.draw();
	}
};
/* the first session that ran to its end (a stopwatch: 25 minutes); whoever has records already has done it. Not kept here either */
if (P.fin1 == null) P.fin1 = timed.length > 0;
/* faults of the program: at most 5 a day, each once; nothing when 「使い方のデータを送る」 is off (track) */
const sendErr = o => {
	const d = dayKey(now());
	let n = store.get("errn", {});
	if (n.d !== d) n = {d, m: []};
	if (n.m.length >= 5 || n.m.includes(o.m)) return;
	n.m.push(o.m);
	store.set("errn", n);
	track("err", o);
};
