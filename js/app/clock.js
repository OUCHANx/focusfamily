/* S, the state of the timer, its times and sums, and which of two tabs owns the running session (Tabs). */
/* ---- links: written by tools/fmt.mjs ---- */
import {track} from "./records.js";
import {I18N} from "./words.js";
import {$} from "./base.js";
import {STORE_BIG, STORE_PRE, store} from "./store.js";
import {now, placeNow, setPlace, uid} from "./prefs.js";
import {renderTodo} from "./todo.js";
import {loop} from "./timerview.js";
import {drawShop, renderAkari} from "./shop.js";
import {Safe} from "./safe.js";
import {changed} from "./profile.js";
import {renderLog} from "./log.js";
import {curView, pickUp} from "./boot.js";
export {PAUSE_MAX, MAX_WATCH, STALE, S, setS, setupOpen, setSetupOpen, askHold, setAskHold, endArm, endAt, endReset,
	setEndArm, setEndAt, setEndReset, RUN, Tabs, saveS, focusMs, target, goalMs, hasEnd, pausesLeft, fmt};
/* ---- end of links ---- */
/* ================= timer ================= */
const PAUSE_MAX = 5 * 60e3,
	PAUSE_EVERY = 25 * 60e3,
	MAX_WATCH = 4 * 60,
	STALE = 10 * 60e3;
let S = Object.assign({phase: "idle", mode: 25, custom: 40, subj: "", memo: ""}, store.get("timer", {}));
const setS = v => (S = v);
let setupOpen = false;
const setSetupOpen = v => (setupOpen = v);
let askHold = false; /* the start-up question "were you studying?" is open: the session neither runs nor ends nor refreshes its heartbeat until it is answered */
const setAskHold = v => (askHold = v);
let endArm = 0,
	endAt = 0,
	endReset = () => {}; /* 終わる two-step state (see b-end) */
const setEndArm = v => (endArm = v);
const setEndAt = v => (endAt = v);
const setEndReset = v => (endReset = v);
/* ---------- two tabs: only one of them owns the running session ----------
   "tab" in the storage names the owner (read before anything is recorded, so a session is never recorded or paid twice); a Web Lock tells whether that tab is still there, without locks the time of its last save does.
   The other tab shows what is running (S is a copy, askHold keeps it still) under a sheet with one button that brings the session over. */
Object.assign(I18N.ja, {
	twT: "べつの画面で集中中です",
	twP: "タイマーは、先に開いたほうの画面で動いています。この画面は閉じても大丈夫です。先の画面を閉じると、ここで続きます。",
	twGo: "こちらで続ける"
});
const RUN = p => p === "focus" || p === "paused" || p === "exam";
const Tabs = {
	id: uid(),
	boot: false /* the page was opened with a running session and waits for the lock (boot.js): until it has an answer nobody knows whose session it is */,
	other: false /* another tab owns the running session */,
	drop: null,
	gone: 0 /* since when nobody has had the session */,
	can: !!navigator.locks?.request,
	name(v) {
		try {
			localStorage.setItem(STORE_PRE + "tab", v);
		} catch (e) {}
	},
	own() {
		if (this.other) return false;
		const o = store.raw("tab");
		return !o || o === this.id;
	},
	/* false (and the sheet) when the running session belongs to another tab, or has been ended there while this one slept */
	mine() {
		if (this.boot) return false;
		const run = RUN(S.phase);
		this.back();
		if (this.own()) return !run || RUN(S.phase);
		this.mirror();
		return false;
	},
	/* This page slept, or the browser had put it away as a whole (a link, and back again), and let go of the session. What another tab has done with it meanwhile counts, not what stands here:
	   else a session that was ended there would go on here and be recorded and paid once more. S.hb: when this page saved the session last */
	back() {
		const o = store.raw("tab"),
			T = store.get("timer", {});
		if (this.other || this.boot || o === this.id) return;
		if (!RUN(T.phase)) {
			if (RUN(S.phase) && S.hb) this.free(T);
		} else if (o || !RUN(S.phase)) this.mirror();
		else if (T.hb !== S.hb) {
			/* another page has gone on with it, or with a newer one, and has been closed: as if this page were opened now. A question about the older session is not asked any more */
			S = T;
			askHold = false;
			if ($("away").open) $("away").close();
			pickUp();
			changed();
			loop();
		}
	},
	/* The page has got the lock at its start, perhaps after a long time (the browser may open a page before it is shown). What another tab has done with the session meanwhile counts. False: it is over */
	fresh() {
		const T = store.get("timer", {});
		if (RUN(T.phase)) {
			if (T.hb !== S.hb) S = T;
			return true;
		}
		this.release();
		this.free(T);
		return false;
	},
	claim(steal) {
		if (this.drop) return Promise.resolve(true);
		const o = store.raw("tab");
		if (!this.can) {
			if (!steal && o && o !== this.id && Date.now() - (store.get("timer", {}).hb || 0) < 90e3)
				return Promise.resolve(false);
			this.name(this.id);
			return Promise.resolve(true);
		}
		return new Promise(res => {
			navigator.locks
				.request("focusfamily-timer", steal ? {steal: true} : {ifAvailable: true}, lk => {
					if (!lk) return res(false);
					this.name(this.id);
					res(true);
					return new Promise(r => (this.drop = r));
				})
				.catch(() => {
					/* another tab took the session over */
					this.drop = null;
					res(false);
					this.look();
				});
		});
	},
	/* a session starts here: false when one is running in another tab */
	take() {
		if (this.other) return false;
		const o = store.raw("tab"),
			T = store.get("timer", {});
		if (o && o !== this.id && RUN(T.phase) && Date.now() - (T.hb || 0) < 90e3) {
			this.mirror();
			return false;
		}
		this.name(this.id);
		this.claim(true);
		return true;
	},
	release() {
		this.drop?.();
		this.drop = null;
		if (store.raw("tab") === this.id) this.name("");
	},
	mirror() {
		S = Object.assign({mode: 25, custom: 40, subj: "", memo: ""}, store.get("timer", {}));
		if (!this.other) {
			this.other = true;
			askHold = true;
			this.drop?.();
			this.drop = null;
			if ($("away").open) $("away").close();
			$("reward").hidden = true;
			if (!$("twin").open) $("twin").showModal();
		}
		changed();
		loop();
	},
	/* the owner changed something */
	look() {
		if (this.boot) return;
		const o = store.raw("tab"),
			T = store.get("timer", {});
		if (RUN(T.phase)) {
			if (this.other || (o && o !== this.id)) this.mirror();
			return;
		}
		if (this.other) this.free(T);
	},
	/* the session is over: this page is free again */
	free(T) {
		this.other = askHold = false;
		S = {phase: "idle", mode: T.mode, custom: T.custom, subj: T.subj, memo: T.memo};
		for (const k of ["twin", "away"]) if ($(k).open) $(k).close();
		changed();
		loop();
	},
	/* the screen with the timer was closed: this one goes on by itself, as soon as it is looked at. A few seconds are left for a screen that only opens again. */
	async watch() {
		if (!this.other || document.hidden) {
			this.gone = 0;
			return;
		}
		const held = this.can
			? (await navigator.locks.query()).held.some(l => l.name === "focusfamily-timer")
			: store.raw("tab") && Date.now() - (store.get("timer", {}).hb || 0) < 90e3;
		if (held || !this.other) this.gone = 0;
		else if (!this.gone) this.gone = Date.now();
		else if (Date.now() - this.gone > 3500) {
			this.gone = 0;
			this.here();
		}
	},
	/* こちらで続ける: the owner stops at once, then this page opens again at the place where the session was started */
	async here() {
		if (!(await this.claim(true))) return;
		const T = store.get("timer", {});
		if (!RUN(T.phase)) {
			this.look();
			return;
		}
		if (T.at) setPlace({at: T.at});
		track("tab_take");
		/* without locks the page that opens now must find the session free, or it would take its own old number for another tab */
		if (!this.can) this.name("");
		location.reload();
	}
};
$("twinGo").onclick = () => Tabs.here();
setInterval(() => Tabs.other && Tabs.watch().catch(() => {}), 1e3);
$("twin").addEventListener("cancel", e => e.preventDefault());
addEventListener("pagehide", () => {
	if (RUN(S.phase) && !Tabs.other) Tabs.release();
});
/* before every other listener: they save the session and reckon with it */
addEventListener("visibilitychange", () => document.hidden || Tabs.back(), true);
addEventListener("pageshow", e => {
	if (!e.persisted) return;
	Tabs.back();
	if (RUN(S.phase) && !Tabs.other)
		Tabs.claim().then(ok => {
			if (!ok) Tabs.mirror();
		});
});
/* takes over what another tab has written, and draws it */
const heard = k => {
	if (!store.pull(k)) return;
	renderAkari();
	if (k === "mycity" && $("shop").open) drawShop();
	renderTodo();
	changed();
	if (curView === "log") renderLog();
};
addEventListener("storage", e => {
	const k = e.key?.startsWith(STORE_PRE) ? e.key.slice(STORE_PRE.length) : "";
	if (k === "gen") store.moved();
	else if (k === "timer" || k === "tab") Tabs.look();
	else if (k === "visit") Safe.card();
	else if (STORE_BIG.has(k)) heard(k);
});
/* a page that the browser had put away as a whole (a link, and back again) has heard nothing meanwhile, also not of the lock for families */
addEventListener("pageshow", e => {
	if (!e.persisted || store.moved()) return;
	for (const k of STORE_BIG) heard(k);
	Safe.card();
});
const saveS = () => {
	if (Tabs.other) return;
	const run = RUN(S.phase);
	if (run) {
		if (!Tabs.mine()) return;
		S.at = placeNow();
	}
	if (S.phase !== "idle" && !askHold) S.hb = now();
	/* another tab waits for the shared start: its mark stays in what is saved */
	const o = !run && !S.due && store.raw("tab"),
		T = o && o !== Tabs.id ? store.get("timer", {}) : {};
	store.set("timer", T.due > 0 && T.phase === "idle" ? {...S, due: T.due, off: T.off} : S);
	if (!run && !S.due) Tabs.release();
};
const focusMs = () => S.acc + (S.phase === "focus" ? now() - S.seg : 0);
/* S.len: the length of a shared session in ms (いっせいスタート), whatever the student's own timer is set to */
const target = () =>
		S.len ? Math.ceil(S.len / 60e3) : S.mode === "c" ? Math.max(5, Math.min(180, +S.custom || 25)) : S.mode,
	goalMs = () => S.len || target() * 60e3,
	/* does the session have an end of its own, or is it 測るだけ? */
	hasEnd = () => !!(S.len || S.mode);
const pausesLeft = () => Math.floor(focusMs() / PAUSE_EVERY) + 1 - S.pauses;
const fmt = ms => {
	ms = Math.max(0, ms);
	const s = Math.floor(ms / 1000),
		h = Math.floor(s / 3600),
		m = Math.floor((s % 3600) / 60),
		x = s % 60;
	return (
		(h ? h + ":" + String(m).padStart(2, "0") : String(m).padStart(2, "0")) + ":" + String(x).padStart(2, "0")
	);
};
