/* いっせいスタート: everybody who waits begins together at :00 and :30. */
/* ---- links: written by tools/fmt.mjs ---- */
import {Ntf, late, sayStay, start} from "./timer.js";
import {I18N} from "./words.js";
import {$, esc} from "./base.js";
import {store} from "./store.js";
import {NOW, P, indoors, now, t} from "./prefs.js";
import {MAPS} from "./seats.js";
import {sessions, track} from "./records.js";
import {S, Tabs, askHold, fmt, saveS, setS, setupOpen} from "./clock.js";
import {Toast, msg} from "./toast.js";
import {Away} from "./todo.js";
import {liveRoom, loop, takeSeat, toPeople} from "./timerview.js";
import {Presence} from "./presence.js";
import {closeCard} from "./room.js";
import {Music} from "./music.js";
import {timerVis} from "./panel.js";
import {Chat} from "./chat.js";
import {changed} from "./profile.js";
import {switching} from "./go.js";
import {Map3D} from "./map3d.js";
import {Coach} from "./coach.js";
import {curView} from "./boot.js";
import * as UI from "../parts.js";
export {Shared};
/* ---- end of links ---- */
/* ================= いっせいスタート =================
   At :00 and :30 of the server's clock everybody who waits starts 25 minutes together; the break after them ends with the next start. A few people who begin at the same
   moment feel like company. Waiting is a mark on an idle timer: S.due, the moment of the start on the server's clock (S.off: its difference to this device, for a page that opens
   again before the server has answered). check() works out what follows from the clock, so a locked phone misses nothing: whoever comes back late joins with the time that is left.
   はじめる stays the first button all the time and ends the waiting. Only with schema12.sql: its answers carry the time and its seats know "wait".
   The line above the bar asks the server nothing: who waits here comes with the news of the room, in the town with the head counts */
Object.assign(I18N.ja, {
	shNext: "つぎの一斉スタートまで",
	shTo: "一斉スタートまで",
	shWaits: "{n}人が待っています",
	shWaitsT: "町で{n}人が待っています",
	sh25: "25分の集中",
	shHere: "ここで待つ",
	shAt: "{m}で待つ",
	shIn: "つぎの一斉スタートまで{x}。{t}から25分の集中",
	shSaid: "{t}まで席で待ちます。",
	shSub: "時間になると、25分の集中がはじまります",
	shSubS: "時間になると、はじまります",
	shQuit: "待つのをやめる",
	shQuitS: "やめる",
	shNow: "いますぐはじめる",
	shNowS: "いますぐ",
	shTag: "スタート待ち",
	phShared: "いっしょに集中中",
	shGo: "一斉スタートの時間です。25分の集中をはじめました。",
	shGoN: "{n}人で一斉スタート！25分の集中をはじめました。",
	shLate: "一斉スタートは、もうはじまっています。残り{m}分を記録します。",
	shLateN: "{n}人がもうはじめています。残り{m}分を記録します。",
	shMissed: "一斉スタートの集中は、もう終わりました。記録はありません。つぎは{t}です。",
	shNote: "この部屋の{n}人で、最後までやりました。",
	shDone: "{n}人でやりきりました",
	shCheer: "おつかれさまを送る",
	shSent: "おつかれさまを送りました",
	shGot: "「おつかれさま」が{n}つ届きました"
});
const Shared = {
	EVERY: 30 * 60e3,
	LEN: 25 * 60e3,
	/* a start up to 90 s ago is still the start: browsers look after a page in the background only once a minute */
	GRACE: 90e3,
	/* the time of the server */
	time: () => now() + (Presence.timed ? Presence.offset : S.off || 0),
	left() {
		return S.due ? S.due - this.time() : 0;
	},
	next() {
		return (Math.floor(this.time() / this.EVERY) + 1) * this.EVERY;
	},
	/* 8:30 */
	at: due => {
		const d = new Date(due);
		return d.getHours() + ":" + String(d.getMinutes()).padStart(2, "0");
	},
	can: () => Presence.online && Presence.timed && !Presence.old,
	/* offered before a session and in a break. Not on the first day before anything was finished, and not at night, when nothing asks for one more session */
	offered() {
		return (
			this.can() &&
			!S.due &&
			(S.phase === "idle" || S.phase === "break") &&
			!P.mine &&
			!switching &&
			!setupOpen &&
			!askHold &&
			!!sessions.length &&
			!late() &&
			!Coach.k &&
			curView === "room"
		);
	},
	/* the others of this room who wait for the same start */
	waiting(due) {
		const at = due - (Presence.offset || 0);
		return [...Presence.peers.values()].filter(p => p.act === "wait" && Math.abs(p.until - at) < 90e3);
	},
	/* how many wait, me included. In the town a count of the whole town; one that may still hold people of the start before is not used */
	n() {
		const due = S.due || this.next();
		if (!P.city) return this.waiting(due).length + (S.due ? 1 : 0);
		const age = performance.now() - Presence.cntAt;
		return age < 120e3 && this.time() - age > due - this.EVERY + 150e3 ? Presence.waits : 0;
	},
	/* those who began with me: they focus, and end when I do */
	mates(end) {
		return [...Presence.peers.values()].filter(
			p => p.act === "focus" && !p.hidden && Math.abs(p.until - end) < 90e3
		);
	},
	/* is anybody of this room in the same session now? The words いっしょに need somebody real */
	together() {
		return !!S.shared && this.mates(S.shared + this.LEN - (Presence.offset || 0)).length > 0;
	},
	/* the place to wait in from the town: where people are, else the library, where everybody who comes alone meets */
	ALONE: "grand",
	async join() {
		if (!this.offered()) return;
		Music.unlock();
		const due = this.next(),
			from = P.city ? "town" : "room";
		if (S.phase === "break") {
			setS({phase: "idle", mode: S.mode, custom: S.custom, subj: S.subj, memo: S.memo});
			saveS();
		}
		$("places").hidden = true;
		if (!$("bcard").hidden) closeCard();
		if (!(await takeSeat(P.city ? toPeople() || this.ALONE : P.map)) || S.phase !== "idle") return;
		S.off = Presence.offset || 0;
		S.due = due;
		Tabs.name(Tabs.id);
		Tabs.claim(true);
		saveS();
		track("shared_wait", {from, sec: Math.round(this.left() / 1e3), n: this.n()});
		/* the way to the seat took longer than was left */
		if (this.left() <= 0) this.go(true);
		changed();
		loop();
		if (!S.due) return;
		Toast.say(t("shSaid", {t: this.at(due)}), document.body);
		this.keep("quit");
	},
	/* the button that was pressed is gone: the keyboard goes on at the one that took its place, unless it is somewhere else already */
	keep(k) {
		const a = document.activeElement,
			el = $("shLine"),
			lost = !a || a === document.body || el.contains(a);
		this.draw();
		if (lost) (el.querySelector(`[data-sh=${k}]`) || $("m-go")).focus({preventScroll: true});
	},
	drop() {
		setS({phase: "idle", mode: S.mode, custom: S.custom, subj: S.subj, memo: S.memo});
		saveS();
		if (!switching) setTimeout(changed);
	},
	quit() {
		if (!S.due) return;
		track("shared_quit", {sec: Math.round(this.left() / 1e3)});
		this.drop();
		loop();
		this.keep("join");
	},
	/* a page that opens again does not know yet whether another tab is waiting (see the end of this file) */
	hold: false,
	/* this tab does not wait any more, but another one does: the saved mark is that one's */
	cede() {
		setS({phase: "idle", mode: S.mode, custom: S.custom, subj: S.subj, memo: S.memo});
		if (!switching) setTimeout(changed);
	},
	check() {
		if (switching || this.hold) return;
		if (S.phase !== "idle") return void (S.due = 0);
		const o = store.raw("tab");
		/* standing up, another place, another screen or tab: the waiting is over */
		if (o && o !== Tabs.id) return this.cede();
		if (P.seat < 0 || !indoors() || Presence.away) return this.drop();
		if (this.left() <= 0) this.go();
	},
	go(walked) {
		const due = S.due,
			past = -this.left(),
			rest = due + this.LEN - this.time(),
			n = this.waiting(due).length,
			on = !walked && past < this.GRACE;
		if (rest < 60e3) {
			this.drop();
			if (past < 3600e3) sayStay("shMissed", {t: this.at(this.next())});
			return;
		}
		S.due = 0;
		const m = Math.floor(rest / 60e3),
			others = this.mates(due + this.LEN - (Presence.offset || 0)).length,
			o = {len: on ? this.LEN : rest, seg: on ? now() - past : now(), due};
		if (on) start(n ? "shGoN" : "shGo", {n: n + 1}, o);
		else start(others ? "shLateN" : "shLate", {n: others, m}, o);
		if (S.phase !== "focus") return;
		/* it began behind a dark screen: the time away counts from here */
		if (document.hidden) Away.hide();
		track("shared_go", {late: Math.max(0, Math.round(past / 1e3)), n: n + 1});
		startSignal(n);
		window.setFold?.(true);
		Map3D.setEye?.(true);
	},
	/* what the end of a shared session brings: {n: how many ended together, seats: theirs, note: the line on the card, rest: ms until the next start} */
	end(at) {
		const off = at - now(),
			mates = this.mates(S.shared + this.LEN - (Presence.offset || 0)),
			n = mates.length + 1,
			next = Math.ceil((this.time() + off) / this.EVERY) * this.EVERY - (this.time() + off);
		return {
			n,
			seats: mates.map(p => p.seat),
			note: n > 1 ? t("shNote", {n}) : "",
			/* after a pause little is left until then: the usual break is not cut short for it */
			rest: next >= 240e3 && next <= 600e3 ? next : 0
		};
	},
	/* everybody has news in the same few seconds */
	crowd: () => (S.shared && now() - S.seg < 3e3) || (S.tog && now() - S.tog.at < 3e3),
	/* the first minutes of the break after a shared session: time for おつかれさま */
	cheering: () => S.phase === "break" && S.tog?.n > 1 && now() - S.tog.at < 150e3 && !document.hidden,
	cheer: async b => {
		b.disabled = true;
		if ((await Chat.send("stamp", "s2")) && S.tog) S.tog.sent = 1;
		else msg("ch_error");
		saveS();
		Shared.draw();
	},
	/* the line above the bar: the offer, the waiting or the cheers. Drawn again only when something in it changes; the time has its own second hand (sec). true: it is there */
	html: "",
	draw() {
		const el = $("shLine"),
			seen = !setupOpen && curView === "room",
			n = this.n();
		let h = "";
		if (S.due)
			h = seen
				? `${UI.tile("timer", "sun")}<p class="shw"><small>${esc(t("shTo"))}</small><b><time></time></b><small>${esc(n > 1 ? t("shWaits", {n}) : t("shSubS"))}</small></p><button type="button" class="btn" data-sh="quit" aria-label="${esc(t("shQuit"))}"><span class="lg">${esc(t("shQuit"))}</span><span class="sm">${esc(t("shQuitS"))}</span></button>`
				: "";
		else if (this.cheering() && seen && $("reward").hidden) {
			const got = Chat.list.filter(r => !r.mine && r.id > S.tog.id && ["s2", "s10"].includes(r.body)).length;
			h =
				`${UI.tile("heart", "rose")}<p class="shw" role="status"><b>${esc(t("shDone", {n: S.tog.n}))}</b>${got || S.tog.sent ? `<small>${esc(got ? t("shGot", {n: got}) : t("shSent"))}</small>` : ""}</p>` +
				(S.tog.sent || !Chat.usable()
					? ""
					: `<button type="button" class="btn" data-sh="cheer">${esc(t("shCheer"))}</button>`);
		} else if (this.offered()) {
			const x = P.city ? t("shAt", {m: t(MAPS[liveRoom()?.map || this.ALONE].name)}) : t("shHere");
			h = `<button type="button" class="btn sho" data-sh="join" aria-label="${esc(t("shIn", {t: this.at(this.next()), x}))}">${UI.tile("friends", "coral")}<span class="sho-t"><b>${esc(t("shNext"))} <time></time></b><small>${esc(n > 1 ? t(P.city ? "shWaitsT" : "shWaits", {n}) : t("sh25"))}</small></span><em>${esc(x)}</em></button>`;
		}
		if (h !== this.html) {
			this.html = h;
			el.innerHTML = h;
		}
		if (el.hidden !== !h) el.hidden = !h;
		this.sec();
		return !!h;
	},
	sec() {
		const e = $("shLine").querySelector("time");
		if (!e) return;
		const x = fmt(S.due ? this.left() : this.next() - this.time()).replace(/^0/, "");
		if (e.textContent !== x) e.textContent = x;
	}
};
$("shLine").addEventListener("click", e => {
	const b = e.target.closest("[data-sh]");
	if (b) b.dataset.sh === "join" ? Shared.join() : b.dataset.sh === "quit" ? Shared.quit() : Shared.cheer(b);
});
/* only letters change here: nothing is drawn in 3D and nothing is asked */
setInterval(() => {
	/* while something runs or waits, loop() does this */
	if (document.hidden || curView !== "room" || S.due || S.phase !== "idle") return;
	const was = $("shLine").hidden;
	if (Shared.draw() === was) timerVis();
}, 1e3);
/* a soft sign that the shared session has begun */
function startSignal(n) {
	if (NOW != null) return;
	if (P.endSnd !== false) Music.chime("break");
	try {
		navigator.vibrate?.([120]);
	} catch (e) {}
	if (document.hidden) Ntf.send(n ? t("shGoN", {n: n + 1}) : t("shGo"), "shNtf");
}
