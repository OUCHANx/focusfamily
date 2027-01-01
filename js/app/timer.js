/* Start, pause, break, end and recording of a session, notifications, the clock for exams. */
/* ---- links: written by tools/fmt.mjs ---- */
import {Toast, msg} from "./toast.js";
import {I18N} from "./words.js";
import {$, dayKey, esc} from "./base.js";
import {store} from "./store.js";
import {NOW, P, atDesk, now, setP, subjOf, t, visiting} from "./prefs.js";
import {MAPS} from "./seats.js";
import {Day, record, timed, track} from "./records.js";
import {MAX_WATCH, PAUSE_MAX, RUN, S, Tabs, askHold, focusMs, goalMs, hasEnd, pausesLeft, saveS, setS, setSetupOpen,
	target} from "./clock.js";
import {Shared} from "./together.js";
import {Away, picked, todoList} from "./todo.js";
import {loop} from "./timerview.js";
import {wake} from "./calm.js";
import {Presence} from "./presence.js";
import {Boost, Clock, autoSeat, besideMe} from "./seating.js";
import {closeCard, inRoom} from "./room.js";
import {Music} from "./music.js";
import {setProfFor} from "./panel.js";
import {MC, renderAkari, saveMC, setLastBoost} from "./shop.js";
import {Chat} from "./chat.js";
import {Circle} from "./circle.js";
import {Visit} from "./visit.js";
import {Bar, homeSit} from "./bar.js";
import {showReward} from "./reward.js";
import {changed, renderProf} from "./profile.js";
import {switchMap, switching} from "./go.js";
import {Map3D} from "./map3d.js";
import {renderLog} from "./log.js";
import {Ch1} from "./road.js";
import {renderAsk} from "./coach.js";
import {curView} from "./boot.js";
import * as DAY from "../day.js";
import {tomoruSVG} from "../tomoru.js";
export {curSubj, start, startOnce, pause, resume, sayStay, sayBack, late, Ntf, Remind, finish, strictEnd, skipBreak,
	startAgain, rewardActs, rewardWire, examBlocks, startExam, EXAM_KINDS, ownOf, ownBlocks, blkName, startOwn, stopExam,
	check};
/* ---- end of links ---- */
const curSubj = () => subjOf($("subj").value) || P.subjects[0] || {id: "", name: "", cat: "other"};
/* sh: a shared session, {len, seg: when it began on this device, due: when it began on the server's clock} */
function start(mk, mv, sh) {
	if (S.phase !== "idle" || askHold) return;
	if (!atDesk() && (!inRoom() || (P.seat < 0 && !autoSeat()))) return;
	if (!Tabs.take()) return;
	$("reward").hidden = true;
	/* 「座りました」 and the card of somebody I looked at are old news in a running session */
	Toast.hide();
	setProfFor(-1);
	renderProf();
	const sj = curSubj(),
		it = picked();
	/* the to-do keeps the subject and the length it was started with */
	if (it) {
		it.subj = sj.id;
		if (S.mode) it.min = target();
	}
	setP({curSubj: sj.id});
	setS({
		phase: "focus",
		mode: S.mode,
		custom: S.custom,
		...(S.own ? {own: S.own} : {}),
		subj: sj.id,
		subjName: sj.name,
		cat: sj.cat,
		memo: $("memo").value.trim().slice(0, 40),
		...(it ? {todo: it.id} : {}),
		start: sh?.seg ?? now(),
		acc: 0,
		seg: sh?.seg ?? now(),
		pauses: 0,
		pausedMs: 0,
		leaves: 0,
		...(besideMe() ? {side: 1} : {}),
		...(sh ? {len: sh.len, shared: sh.due} : {})
	});
	saveS();
	msg(mk || "m_start", mv);
	changed();
	Map3D.glowUp?.(P.seat);
	track("start", {mode: sh ? "shared" : String(S.mode), min: hasEnd() ? target() : 0, cat: S.cat});
}
/* a session of another length than the usual one: len = {mode, custom} for this one only */
function startOnce(len, mk, mv) {
	if (S.phase !== "idle") return;
	S.own = {mode: S.mode, custom: S.custom};
	Object.assign(S, len);
	start(mk, mv);
	if (S.phase !== "idle") return;
	Object.assign(S, S.own);
	delete S.own;
}
function pause() {
	if (S.phase !== "focus" || pausesLeft() < 1 || askHold || !Tabs.mine()) return;
	S.acc += now() - S.seg;
	S.phase = "paused";
	S.pauseAt = now();
	S.pauses++;
	saveS();
	msg("m_pause");
	changed();
	track("pause", {n: S.pauses});
}
function resume() {
	if (!Tabs.mine()) return;
	const a = now();
	S.pausedMs += a - S.pauseAt;
	S.phase = "focus";
	S.seg = a;
	saveS();
	$("msg").textContent = "";
	Toast.hide();
	changed();
}
/* a message that must not be missed (the session ended by itself while the student may not have been looking): shown now if the page is visible, and once more at the student's first touch or return */
let sayAgain = null;
function sayStay(k, v) {
	sayAgain = {k, v, at: Date.now()};
	if (!document.hidden) msg(k, v);
}
function sayBack() {
	if (!sayAgain || document.hidden) return;
	const s = sayAgain;
	sayAgain = null;
	if (Date.now() - s.at > 4000) msg(s.k, s.v);
}
for (const ev of ["pointerdown", "keydown"]) addEventListener(ev, sayBack, {capture: true, passive: true});
/* runs after the pressed button did its work: the tap on はじめる, 再開する or 本番モード, or the first tap after the page was opened again (or the phone put the sound to sleep) during a session or a break */
for (const ev of ["click", "keydown"])
	addEventListener(
		ev,
		() => {
			if (S.phase !== "idle" || S.due) Music.unlock();
		},
		{passive: true}
	);
/* a pause may last 5 minutes. After that the session is over and recorded as it stood when the pause began: the minutes studied keep their あかり, the time away is never recorded as study. */
Object.assign(I18N.ja, {
	m_pauseOver0: "一時停止が5分をこえたので、終わりました。1分未満なので記録はありません。",
	rwPauseOver: "一時停止が5分をこえたので、ここまでで記録しました。"
});
function pauseOver() {
	const m = finish(false, {at: S.pauseAt, sig: 1, note: t("rwPauseOver"), say: () => null});
	sayStay(m >= 1 ? "m_pauseOver" : "m_pauseOver0", {m});
	track("pause_over", {min: m});
}
/* the end of a focus session or of a break: a soft chime (setting 終わりの音), a short vibration, the dim screen wakes, and a notification for students who asked for one (only while they look at another screen) */
Object.assign(I18N.ja, {
	endSndL: "終わりの音",
	ntfH: "通知",
	ntfP: "オンにしたものだけ、知らせます。アプリを開いているあいだ（ほかの画面を見ているときも）だけ届きます。",
	endNtfL: "集中と休憩の終わり",
	plNtfL: "友だちとの約束と、グループの予定の5分前",
	shNtfL: "一斉スタートの5分前",
	ntfQuietL: "夜10時から朝7時までは出さない",
	ntfNo: "このブラウザでは通知が使えません。",
	ntfDenied: "通知がゆるされていません。ブラウザの設定で通知をゆるすと使えます。",
	ntfOn:
		"通知をオンにしました。スマホの画面を消しているあいだは、遅れたり、届かなかったりすることがあります。",
	ntfPlan: "あと{n}分で、約束した時間です（{m}・{l}分）。",
	ntfShare: "あと{n}分で、一斉スタートです。",
	ntfShareIn: "あと{n}分で、一斉スタートです。席はとってあります。",
	ntfFocus: "{m}分の集中が終わりました。おつかれさまです。",
	ntfBreak: "休憩が終わりました。もう1回やりますか？"
});
/* from 23:00 to 04:00 nothing asks for one more session; whoever wants to go on can */
const late = () => DAY.nightAt(new Date(now()).getHours());
/* at night, and once today's goal is reached, nothing asks for one more session: it stays possible as the second answer */
const calm = () => late() || Day.now().done;
const Ntf = {
	ok: () => "Notification" in window && Notification.permission === "granted",
	/* from 22:00 to 07:00 there is none, unless the student wants it otherwise */
	hush: () => P.ntfQuiet !== false && (h => h >= 22 || h < 7)(new Date(now()).getHours()),
	/* k: the switch in the settings this kind belongs to. A new one of a kind takes the place of the old one */
	send(body, k = "endNtf") {
		if (!P[k] || !this.ok() || this.hush()) return;
		const o = {body, tag: "ff-" + k, icon: "assets/icon-192.png", lang: "ja"};
		try {
			new Notification(t("appName"), o);
		} catch (e) {
			try {
				navigator.serviceWorker
					.getRegistration()
					.then(r => r && r.showNotification(t("appName"), o))
					.catch(() => {});
			} catch (x) {}
		}
	}
};
/* 5 minutes before: the plans the student has made or joined, and the shared start. Both only when switched on, only on this device, and never about days, streaks or coming back */
const Remind = {
	AHEAD: 5 * 60e3,
	plans: [],
	at: -1e9,
	/* when this page was last looked at: a tab that lies forgotten does not call for every half hour of the day */
	seen: 0,
	/* the words of a plan stay out of it: a notification can be read by whoever sees the screen */
	async read() {
		if (!P.plNtf || !Presence.online || performance.now() - this.at < (document.hidden ? 6 * 3600e3 : 600e3))
			return;
		this.at = performance.now();
		try {
			/* everything of the next 24 hours: a page in the background is hardly allowed to ask again */
			const soon = Date.now() + 864e5,
				l = (await Presence.call("list_plans")) || [];
			for (const g of (await Presence.call("my_groups")) || [])
				if (g.next_at && Date.parse(g.next_at) < soon)
					l.push(...((await Presence.call("group_detail", {p_id: g.id}))?.plans || []));
			this.plans = l
				.filter(x => x.mine || x.joined)
				.map(x => ({at: Date.parse(x.starts_at), map: x.map_id, min: x.minutes}));
		} catch (e) {
			this.at = performance.now() - 540e3;
		}
	},
	/* a plan was made, joined or left */
	again() {
		this.at = -1e9;
		/* the chat of a group that rests during a promise follows with the next second */
		Circle.at = -1e9;
		return this.read();
	},
	/* the page goes into the background: once more what is planned, unless that was just read */
	leave() {
		if (performance.now() - this.at <= 300e3) return;
		this.at = -1e9;
		this.read();
	},
	/* a moment is said once, also after the page was loaded again or in a second tab */
	once(k) {
		const o = store.get("ntfd", {});
		if (o[k]) return false;
		for (const x in o) if (Date.now() - o[x] > 864e5) delete o[x];
		o[k] = Date.now();
		store.set("ntfd", o);
		return true;
	},
	step() {
		const T = now();
		if (!document.hidden) this.seen = T;
		/* nobody would see or hear it now (not allowed, or at night): it is not used up, whoever comes back in time reads it */
		const deaf = document.hidden && (!Ntf.ok() || Ntf.hush());
		if (P.plNtf) this.read();
		/* a promise with a friend is said in the app without a switch, too: both have agreed to it */
		for (const x of [...Circle.soon(), ...(P.plNtf ? this.plans : [])]) {
			const rest = x.at - (T + (Presence.offset || 0));
			if (deaf || (document.hidden && !P.plNtf) || rest <= 0 || rest > this.AHEAD || !this.once("p" + x.at))
				continue;
			const v = {n: Math.ceil(rest / 60e3), m: t(MAPS[x.map]?.name || "mapCity"), l: x.min};
			document.hidden
				? Ntf.send(t("ntfPlan", v), "plNtf")
				: x.name
					? Circle.call(x, rest)
					: msg("ntfPlan", v);
		}
		if (!P.shNtf || !document.hidden || deaf || S.phase !== "idle" || !Presence.timed || late()) return;
		if (!S.due && T - this.seen > 2 * 3600e3) return;
		const due = S.due || Shared.next(),
			rest = due - Shared.time();
		if (rest > 60e3 && rest <= this.AHEAD && this.once("s" + due))
			Ntf.send(t(S.due ? "ntfShareIn" : "ntfShare", {n: Math.ceil(rest / 60e3)}), "shNtf");
	}
};
setInterval(() => (P.plNtf || P.shNtf || Circle.plans.length) && Remind.step(), 20e3);
document.addEventListener("visibilitychange", () => {
	Remind.seen = now();
	if (document.hidden) Remind.leave();
});
function endSignal(kind, m, body) {
	if (NOW != null) return;
	wake();
	if (P.endSnd !== false) Music.chime(kind);
	try {
		navigator.vibrate?.(kind === "break" ? [120] : [160, 90, 160]);
	} catch (e) {}
	if (document.hidden)
		Ntf.send(body || (kind === "break" ? t(calm() ? "m_breakLate" : "ntfBreak") : t("ntfFocus", {m})));
}
/* o.sig: the session ended by itself (not by the student's own press), so it rings. o.at: the moment the studying really stopped (only the time up to it is recorded). o.say: m => [key, values] for the one message shown instead of the usual one (null: the caller says it). o.note: one line on the reward card that says why it ended */
function finish(complete, o = {}) {
	if (!Tabs.mine()) return 0;
	const at = o.at || now();
	if (S.phase === "paused") {
		S.pausedMs += Math.max(0, at - S.pauseAt);
		S.phase = "focus";
		S.seg = at;
	}
	const cap = hasEnd() ? goalMs() : MAX_WATCH * 60e3,
		m = Math.floor(Math.min(S.acc + Math.max(0, at - S.seg), cap) / 60e3);
	const card = m >= 1 && !S.strictFail,
		/* the moment the counted time ended: a timer that ran out behind a dark screen is finished later */
		end = at - Math.max(0, S.acc + at - S.seg - cap),
		sn = S.subjName;
	let gain = 0,
		rec = null;
	if (card) {
		Boost.settle(at);
		const boost = Math.min(S.fm || 0, m);
		gain = m + boost + (complete ? DAY.bonusOf(m) : 0);
		setLastBoost(boost);
		MC.akari += gain;
		saveMC();
		renderAkari();
	}
	if (m >= 1) {
		const away = Away.min(S.start, end, m);
		record(
			(rec = {
				id: S.start.toString(36),
				start: S.start,
				end: at,
				min: m,
				subj: S.subj,
				subjName: S.subjName,
				cat: S.cat,
				memo: S.memo,
				mode: S.len ? 25 : S.mode,
				pauses: S.pauses,
				pausedMin: Math.round(S.pausedMs / 60e3),
				leaves: S.leaves,
				seat: P.mine ? -1 : P.seat,
				map: P.mine ? "my" : P.map,
				...(S.todo ? {todo: S.todo} : {}),
				...(away ? {away} : {})
			})
		);
	}
	const sh = complete && S.shared ? Shared.end(at) : null;
	let care = "";
	if (card) {
		const day = Day.card(dayKey(S.start), m);
		care = day.care;
		setTimeout(() => {
			showReward(m, gain, sn, o.note || sh?.note, {...day, at: rec.start, rec});
			Circle.after();
		}, 300);
	}
	/* ticked while the timer ran: the next session is for something else */
	if (S.todo && todoList().find(x => x.id === S.todo)?.done !== false && $("memo").value.trim() === S.memo)
		$("memo").value = S.memo = "";
	/* after a length for one session only: the usual one is back, and もう1回 still knows the short one */
	const usual = S.own ? {...S.own, was: {mode: S.mode, custom: S.custom}} : {mode: S.mode, custom: S.custom};
	if (complete) {
		const b = DAY.breakOf(target(), care),
			/* after a shared session the break lasts until the next shared start, unless a longer one is due */
			ms = sh && !care && sh.rest ? sh.rest : b * 60e3;
		setS({
			phase: "break",
			...usual,
			subj: S.subj,
			memo: S.memo,
			breakEnd: at + ms,
			breakLen: ms,
			...(sh ? {tog: {at, n: sh.n, id: Chat.last}} : {})
		});
		msg("m_break", {m, n: Math.max(1, Math.round(ms / 60e3))});
	} else {
		setS({phase: "idle", ...usual, subj: S.subj, memo: S.memo});
		const say = o.say ? o.say(m) : [m >= 1 ? "m_done" : "m_short", {m}];
		if (say) msg(...say);
	}
	setSetupOpen(false);
	saveS();
	if (m >= 1) Map3D.celebrate?.(P.seat);
	if (sh?.seats.length) Map3D.cheer?.(sh.seats);
	changed();
	if (curView === "log") renderLog();
	track("finish", {min: m, complete: !!complete});
	if (!P.fin1 && (complete || m >= 25)) {
		setP({fin1: true});
		track("first_finish", {min: m});
	}
	renderAsk();
	if (complete || o.sig) endSignal("focus", m);
	return m;
}
/* strict mode: the student left this screen for more than 15 s. Only the time up to the moment of leaving is recorded, there is no あかり, the dim screen goes and one message says what happened. */
Object.assign(I18N.ja, {
	m_strictEnd0: "きびしいモード：15秒以上離れたので、終わりました。1分未満なので記録はありません。"
});
function strictEnd() {
	if (!Tabs.mine()) return;
	const at = S.hiddenAt,
		sec = Math.round((now() - at) / 1000);
	S.hiddenAt = 0;
	S.strictFail = 1;
	finish(false, {at, say: m => (m >= 1 ? ["m_strictEnd", {m}] : ["m_strictEnd0"])});
	wake();
	track("strict_end", {sec});
}
function skipBreak() {
	setS({phase: "idle", mode: S.mode, custom: S.custom, was: S.was, subj: S.subj, memo: S.memo});
	saveS();
	msg(calm() ? "m_breakLate" : "m_breakEnd");
	changed();
	showNext();
}
/* the next session at once with the same length and subject, whatever the phase is (break running, break over, ended early). In the town there is no seat: はじめる finds one and opens the timer. */
Object.assign(I18N.ja, {
	m_again: "今日{n}回目の集中、スタート！",
	nxTitle: "休憩終わり",
	nxAsk: "もう1回やりますか？",
	nxLater: "今日はここまで",
	nxLate: "ここまでにしますか？",
	nxSame: "さっきと同じ {x}"
});
function startAgain() {
	if (S.phase === "focus" || S.phase === "paused" || S.phase === "exam") return false;
	if (P.city) {
		$("reward").hidden = true;
		/* the break ends here: as long as it runs, Bar.go comes back to this place */
		if (S.phase === "break") {
			setS({phase: "idle", mode: S.mode, custom: S.custom, subj: S.subj, memo: S.memo});
			saveS();
		}
		Bar.go();
		return false;
	}
	if (visiting()) {
		$("reward").hidden = true;
		Visit.end().then(async () => {
			/* the way home may have kept a slow phone busy for so long that this page counts as just woken up (store.awake), and then no session starts: a moment later it does */
			while (!store.awake()) await store.rouse;
			if (!visiting()) startAgain();
		});
		return false;
	}
	if (P.mine && !P.homeSit) homeSit(true);
	const was = S.was;
	if (S.phase === "break") {
		setS({phase: "idle", mode: S.mode, custom: S.custom, subj: S.subj, memo: S.memo});
		saveS();
	}
	const sj = $("subj");
	if (S.subj && [...sj.options].some(o => o.value === S.subj)) sj.value = S.subj;
	const n = timed.filter(s => dayKey(s.start) === dayKey(now())).length + 1;
	if (was) startOnce(was, "m_again", {n});
	else start("m_again", {n});
	if (S.phase !== "focus") return false;
	loop();
	window.setFold?.(true);
	if (P.seat >= 0) Map3D.setEye?.(true);
	return true;
}
/* after a break: an invitation that stays until it is used or closed. If the reward card is still open it already offers the same button. */
function showNext() {
	const el = $("reward"),
		seated = Bar.seated();
	if (!el.hidden || !seated || S.phase !== "idle") return;
	const same = [S.mode ? t("min", {n: S.was?.mode || target()}) : t("mWatch"), subjOf(S.subj)?.name]
		.filter(Boolean)
		.join("・");
	el.innerHTML = `<button type="button" class="x" id="rwX" aria-label="${esc(t("done"))}">✕</button><div class="rhead"><span class="rtm2">${tomoruSVG(calm() ? "sleep" : "wave")}</span></div><div class="rbody" tabindex="-1"><p class="rq">${esc(t("nxTitle"))}</p><p class="rt">${esc(t(calm() ? "nxLate" : "nxAsk"))}</p><p class="rs">${esc(t("nxSame", {x: same}))}</p></div><div class="rfoot">${rewardActs(calm(), "nxLater")}</div>`;
	el.classList.add("next");
	Ch1.yield();
	el.hidden = false;
	rewardWire(el);
}
/* the two answers of a reward card. rest: the quiet one is the main one (at night, after a long time) */
const rewardActs = (rest, label) => {
	const again = `<button type="button" class="btn${rest ? "" : " main"}" id="rwAgain">${esc(t("rwAgain"))}</button>`,
		stop = `<button type="button" class="btn${rest ? " main" : ""}" id="rwRest">${esc(t(label))}</button>`;
	return `<div class="racts">${rest ? stop + again : again + stop}</div>`;
};
/* o.end: 今日はここまで also ends the break that runs; o.quiet: no other card comes behind this one */
function rewardWire(el, o = {}) {
	const shut = () => {
			el.hidden = true;
		},
		on = (id, f) => {
			if ($(id)) $(id).onclick = f;
		};
	on("rwX", () => {
		shut();
		if (!o.quiet) Ch1.offer();
	});
	on("rwRest", () => {
		shut();
		if (o.end && S.phase === "break") {
			setS({phase: "idle", mode: S.mode, custom: S.custom, subj: S.subj, memo: S.memo});
			saveS();
			changed();
		}
		if (!o.quiet) Ch1.offer();
	});
	on("rwAgain", () => {
		shut();
		startAgain();
	});
	if (!/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || ""))
		el.querySelector(".btn.main")?.focus({preventScroll: true});
}
/* exam mode: real order and lengths of the Common Test */
const examBlocks = (day, two, short) => {
	const B = [],
		ex = (k, min, sub) =>
			B.push({
				k,
				min,
				sub,
				cat: sub === "eEnR" || sub === "eEnL" ? "lang" : sub === "eJa" || sub === "eGeo" ? "hum" : "sci"
			}),
		br = (min, k = "brk") => B.push({k, min: short && min > 10 ? 10 : min, brk: 1});
	const first = day === 1 ? "eGeo" : "eSci";
	if (two) {
		ex(first + "1", 60, first);
		br(10, "eGap");
		ex(first + "2", 60, first);
	} else ex(first, 60, first);
	if (day === 1) {
		br(80);
		ex("eJa", 90, "eJa");
		br(50);
		ex("eEnR", 80, "eEnR");
		br(40);
		ex("eEnL", 60, "eEnL");
	} else {
		br(80);
		ex("eM1", 70, "eM1");
		br(50);
		ex("eM2", 70, "eM2");
		br(50);
		ex("eInfo", 60, "eInfo");
	}
	return B;
};
const subjNameFor = k =>
	({
		eGeo: "地理歴史・公民",
		eSci: "理科",
		eJa: "国語",
		eEnR: "英語",
		eEnL: "英語",
		eM1: "数学",
		eM2: "数学",
		eInfo: "情報"
	})[k];
/* the exam page opens from anywhere: first take a seat that is really there (the desk at home, or a chair in the study room, walking in from the town), then begin */
async function seatFirst() {
	if (switching) return false;
	if (visiting()) await Visit.end(true);
	/* turned round on the way from one friend to the next */
	if (visiting()) await Visit.end(true);
	if (P.mine) {
		if (!P.homeSit) homeSit(true);
		return true;
	}
	if (P.city) {
		location.hash = "#room";
		await switchMap(P.map);
		await Visit.mend();
	}
	if (P.seat < 0 && !autoSeat()) return false;
	for (let n = 0; n < 40 && P.seat < 0; n++) await new Promise(r => setTimeout(r, 100));
	/* the phone may have slept on the way */
	if (!store.awake()) await store.rouse;
	return P.seat >= 0;
}
async function startExam(day, two, short) {
	if (!(await seatFirst())) return;
	if (!Tabs.take()) return;
	/* a card that was left open would lie over the clock for the whole exam */
	if (!$("bcard").hidden) closeCard();
	setS({
		phase: "exam",
		mode: S.mode,
		custom: S.custom,
		subj: S.subj,
		memo: S.memo,
		day,
		blocks: examBlocks(day, two, short),
		i: 0,
		bStart: now(),
		start: now(),
		leaves: 0
	});
	saveS();
	track("exam_start", {day});
	msg("m_exam", {name: blkName(S.blocks[0])});
	location.hash = "#room";
	window.setFold?.(true);
	changed();
	loop();
}
/* own timetable: school tests and mock exams (P.own = {teiki:{rows:[{s,min}],brk}, moshi:{…}}) */
const OWN_DEF = {
	teiki: {
		rows: [
			{s: "国語", min: 50},
			{s: "数学", min: 50},
			{s: "英語", min: 50}
		],
		brk: 10
	},
	moshi: {
		rows: [
			{s: "国語", min: 80},
			{s: "数学", min: 100},
			{s: "英語", min: 80}
		],
		brk: 15
	},
	/* the public high-school exam: five subjects; length and order differ from prefecture to prefecture */
	high: {rows: ["国語", "数学", "英語", "社会", "理科"].map(s => ({s, min: 50})), brk: 20},
	/* every certificate is different: empty */
	shikaku: {rows: [], brk: 10}
};
/* the kinds of 本番モード and of scores, in the order of the buttons */
const EXAM_KINDS = ["ct", "high", "teiki", "moshi", "shikaku"];
const ownOf = k => (P.own || {})[k] || OWN_DEF[k];
const ownBlocks = k =>
	ownOf(k).rows.flatMap((r, i) => [
		...(i ? [{k: "brk", min: ownOf(k).brk, brk: 1}] : []),
		{k: r.s, name: r.s, min: r.min, cat: P.subjects.find(x => x.name === r.s)?.cat || "other"}
	]);
const blkName = b => b.name || t(b.k);
async function startOwn(kind) {
	if (!ownOf(kind).rows.length) return;
	if (!(await seatFirst())) return;
	if (!Tabs.take()) return;
	if (!$("bcard").hidden) closeCard();
	setS({
		phase: "exam",
		mode: S.mode,
		custom: S.custom,
		subj: S.subj,
		memo: S.memo,
		kind,
		blocks: ownBlocks(kind),
		i: 0,
		bStart: now(),
		start: now(),
		leaves: 0
	});
	saveS();
	track("exam_start", {kind});
	msg("m_exam", {name: blkName(S.blocks[0])});
	location.hash = "#room";
	window.setFold?.(true);
	changed();
	loop();
}
/* exam and test blocks pay あかり by the rule of a normal session of the same length (1 a minute, and bonusOf for a block done to its end); the sum is shown on one reward card when the timetable ends or is stopped */
Object.assign(I18N.ja, {examNext: "つぎは「{name}」です。"});
function examCard(sig) {
	const m = S.xm || 0,
		g = S.xg || 0,
		sn = t("own_" + (S.kind || "ct"));
	if (m >= 1) {
		setLastBoost(0);
		const day = Day.card(dayKey(S.xk || now()), m),
			/* its subjects up to here, for the sheet of the scores */
			exam = {
				k: S.kind || "ct",
				subs: S.blocks
					.slice(0, S.i + 1)
					.filter(b => !b.brk)
					.map(blkName)
			};
		setTimeout(() => showReward(m, g, sn, "", {...day, at: S.start, exam}), 300);
	}
	if (sig) endSignal("focus", m);
}
function recordBlock(b, st, en, partial) {
	const m = Math.floor(Math.min(en - st, b.min * 60e3) / 60e3);
	if (b.brk || m < 1) return;
	{
		const gain = m + (en - st >= b.min * 60e3 ? DAY.bonusOf(b.min) : 0);
		MC.akari += gain;
		saveMC();
		renderAkari();
		S.xm = (S.xm || 0) + m;
		S.xg = (S.xg || 0) + gain;
		S.xk = st;
	}
	const away = Away.min(st, st + m * 60e3, m);
	const name = b.name || (P.lang === "ja" ? subjNameFor(b.sub) : t(b.sub));
	const sj = P.subjects.find(s => s.name === name);
	record({
		id: st.toString(36) + "e",
		start: st,
		end: en,
		min: m,
		subj: sj?.id || "",
		subjName: name,
		cat: sj?.cat || b.cat,
		memo: b.name ? t("own_" + S.kind) : t(b.k),
		mode: "exam",
		pauses: 0,
		pausedMin: 0,
		leaves: S.leaves,
		seat: P.seat,
		exam: 1,
		...(away ? {away} : {})
	});
	Map3D.celebrate?.(P.seat);
}
function stopExam() {
	if (!Tabs.mine()) return;
	const b = S.blocks[S.i];
	if (b) recordBlock(b, S.bStart, now());
	examCard();
	setS({phase: "idle", mode: S.mode, custom: S.custom, subj: S.subj, memo: S.memo});
	saveS();
	msg("m_examStop");
	changed();
	track("exam_end", {done: false});
}
function check() {
	if (askHold || Clock.hold() || !store.awake()) return;
	if (RUN(S.phase) && !Tabs.mine()) return;
	if (S.due) Shared.check();
	if (S.phase === "focus" && P.strict && S.hiddenAt && now() - S.hiddenAt > 15e3) {
		if (!document.hidden) strictEnd();
		return;
	} /* strict mode: nothing counts after leaving; said once when the student is back */
	if (S.phase === "paused" && now() - S.pauseAt >= PAUSE_MAX) pauseOver();
	if (S.phase === "focus" && hasEnd() && focusMs() >= goalMs()) finish(true);
	if (S.phase === "focus" && !hasEnd() && focusMs() >= MAX_WATCH * 60e3) finish(false, {sig: 1});
	if (S.phase === "break" && now() >= S.breakEnd) {
		const old = now() - S.breakEnd > 60 * 60e3;
		setS({phase: "idle", mode: S.mode, custom: S.custom, was: S.was, subj: S.subj, memo: S.memo});
		saveS();
		msg(calm() ? "m_breakLate" : "m_breakEnd");
		changed();
		if (!old) {
			showNext();
			endSignal("break");
		}
	}
	if (S.phase === "exam") {
		let moved = false;
		while (S.i < S.blocks.length && now() >= S.bStart + S.blocks[S.i].min * 60e3) {
			const b = S.blocks[S.i],
				en = S.bStart + b.min * 60e3;
			recordBlock(b, S.bStart, en);
			S.bStart = en;
			S.i++;
			moved = b;
		}
		if (S.i >= S.blocks.length) {
			examCard(1);
			setS({phase: "idle", mode: S.mode, custom: S.custom, subj: S.subj, memo: S.memo});
			setSetupOpen(false);
			msg("m_examEnd");
			track("exam_end", {done: true});
		} else if (moved) {
			const name = blkName(S.blocks[S.i]);
			msg("examNext", {name});
			endSignal(moved.brk ? "break" : "focus", moved.min, t("examNext", {name}));
		} /* a block ended: ring once, also when several passed while the page was frozen */
		if (moved) {
			saveS();
			Presence.push();
			Map3D.update?.();
		}
	}
}
