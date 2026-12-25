/* S, the state of the timer, its times and sums, and which of two tabs owns the running session (Tabs). */
/* ---- links: written by tools/fmt.mjs ---- */
import {track} from "./records.js";
import {I18N} from "./words.js";
import {$, must} from "./base.js";
import {STORE_BIG, STORE_PRE, store} from "./store.js";
import {now, placeNow, setPlace, uid} from "./prefs.js";
import {renderTodo} from "./todo.js";
import {loop} from "./timerview.js";
import {drawShop, renderAkari} from "./shop.js";
import {Safe} from "./safe.js";
import {Wipe} from "./move.js";
import {changed} from "./profile.js";
import {renderLog} from "./log.js";
import {curView, pickUp} from "./boot.js";
export {PAUSE_MAX, MAX_WATCH, STALE, S, setS, setupOpen, setSetupOpen, askHold, setAskHold, endArm, endAt, endReset,
	setEndArm, setEndAt, setEndReset, RUN, Tabs, pressLater, saveS, focusMs, target, goalMs, hasEnd, pausesLeft, fmt};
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
	endAt = [0, 0],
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
	had: 0 /* the start of the session that this page had last */,
	late: false /* the session wanted to be saved while nobody knew yet what had become of it (store.awake) */,
	away: false /* the browser had put this page away as a whole, and the lock was let go */,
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
	/* false (and the sheet) when the running session belongs to another tab, or has been ended there while this one slept. When only the name of another tab stands there and no session runs
	   (it waits for the shared start), there is nothing to show */
	mine() {
		if (this.boot || !store.awake()) return false;
		const run = RUN(S.phase);
		this.back();
		if (!this.own()) return false;
		if (RUN(S.phase)) this.had = S.start;
		return !run || RUN(S.phase);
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
			let own = null;
			navigator.locks
				.request("focusfamily-timer", steal ? {steal: true} : {ifAvailable: true}, lk => {
					if (!lk) return res(false);
					/* the page has slept while the answer was on its way: another tab may have taken the lock long ago, and its name stays */
					if (store.awake()) this.name(this.id);
					else store.rouse.then(() => this.drop === own && this.name(this.id));
					res(true);
					return new Promise(r => (this.drop = own = r));
				})
				.catch(() => {
					/* another tab took the session over (or this one asked for it twice, and has it still). What was written there may still be on its way: nothing is done until it is here, then it is looked at (store.woke) */
					if (this.drop === own) this.drop = null;
					res(false);
					store.doubt();
				});
		});
	},
	/* claim(), and certain of it. The tab that had the session until now may have written its end in the same moment (store.doubt). And the browser may put this page away meanwhile (a link, and Back), which lets go of the lock: once more */
	async sure() {
		while ((await this.claim()) || this.drop) {
			await store.doubt();
			if (this.drop || !this.can) return true;
		}
		return false;
	},
	/* a session starts here: false when one is running in another tab */
	take() {
		if (this.other || !store.awake()) return false;
		const o = store.raw("tab"),
			T = store.get("timer", {});
		if (o && o !== this.id && RUN(T.phase) && Date.now() - (T.hb || 0) < 90e3) {
			this.mirror();
			return false;
		}
		this.name(this.id);
		/* the answer comes late, and meanwhile another tab has the session, or it is over: the lock is let go at once, or nobody could go on with it */
		this.claim(true).then(ok => ok && (this.other || !(RUN(S.phase) || S.due)) && this.release());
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
		/* without a name nobody has the running session at this moment: not this page either, when it has none */
		if (RUN(T.phase)) {
			if (this.other || (o ? o !== this.id : !RUN(S.phase))) this.mirror();
		} else if (this.other) this.free(T);
		/* a break has ended in another tab in the moment in which the session began here: that tab could not read of it yet and has written over it. Saved again */
		else if (o === this.id && RUN(S.phase)) saveS();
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
		if (!this.other || document.hidden || !store.awake()) {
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
		/* it has been ended meanwhile */
		if (!RUN(T.phase)) {
			this.release();
			this.look();
			return;
		}
		if (T.at) setPlace({at: T.at});
		track("tab_take");
		/* without locks the page that opens now must find the session free, or it would take its own old number for another tab */
		if (!this.can) this.name("");
		location.reload();
	},
	/* seen again, or awake again: what has become of the session? A page that had been put away as a whole asks for the lock again (while it still waits for it at its start: boot.js does that) */
	again() {
		if (this.other) this.look();
		else this.back();
		if (this.away && RUN(S.phase) && !this.other && !this.boot)
			this.sure().then(ok => {
				/* it has ended here meanwhile, or another tab has it */
				if (!RUN(S.phase) || this.other) return ok && this.release();
				if (ok || !RUN(store.get("timer", {}).phase)) this.fresh();
				else this.mirror();
			});
		this.away = false;
	}
};
$("twinGo").onclick = () => Tabs.here();
setInterval(() => {
	store.awake();
	if (Tabs.other) Tabs.watch().catch(() => {});
}, 1e3);
must("twin", () => Tabs.other);
must("away", () => askHold && !Tabs.other);
addEventListener("pagehide", () => {
	if (RUN(S.phase) && !Tabs.other) Tabs.release();
});
/* before every other listener: they save the session and reckon with it */
addEventListener("visibilitychange", () => store.awake() && !document.hidden && Tabs.again(), true);
addEventListener("pageshow", e => {
	if (!e.persisted) return;
	Tabs.away = true;
	if (store.awake()) Tabs.again();
});
/* a press in the first moment after sleep: the old state would decide about it, so it is done when everything has come */
let press = null;
const pressLater = f => (press = {f, at: performance.now()});
addEventListener(
	"click",
	e => {
		if (!e.isTrusted || store.awake()) return;
		/* a switch: which way it was to go. When another page has brought it there meanwhile, one more press would turn it back */
		const at = e.target,
			box = at.closest("label")?.control || at,
			want = box.type === "checkbox" ? (box === at ? box.checked : !box.checked) : null;
		e.preventDefault();
		e.stopImmediatePropagation();
		pressLater(
			() =>
				at.isConnected &&
				at.getClientRects().length &&
				(want === null || box.checked !== want) &&
				at.dispatchEvent(new MouseEvent("click", e))
		);
	},
	true
);
store.woke = () => {
	if (store.moved()) return;
	for (const k of STORE_BIG) heard(k);
	Tabs.again();
	if (Tabs.late) saveS();
	loop();
	/* a moment later: whoever has waited for this goes on first (Tabs.sure) */
	if (press) setTimeout(pressed);
};
const pressed = () => {
	/* it waits for the next time */
	if (!press || !store.awake()) return;
	const {f, at} = press;
	press = null;
	/* after one more sleep it is old */
	if (performance.now() - at < 3e3) f();
};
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
	else if (k === "wiped") Wipe.heard();
	else if (k.startsWith("visit_")) Safe.card();
	else if (STORE_BIG.has(k)) heard(k);
});
/* a page that the browser had put away as a whole (a link, and back again) has heard nothing meanwhile, also not of the lock for families */
addEventListener("pageshow", e => {
	if (!e.persisted || store.moved()) return;
	for (const k of STORE_BIG) heard(k);
	Wipe.heard();
	Safe.card();
});
const saveS = () => {
	Tabs.late = !Tabs.other && !store.awake();
	if (Tabs.other || Tabs.late) return;
	const run = RUN(S.phase);
	if (run) {
		if (!Tabs.mine()) return;
		S.at = placeNow();
	}
	if (S.phase !== "idle" && !askHold) S.hb = now();
	const o = store.raw("tab"),
		T = run || S.due || o === Tabs.id ? {} : store.get("timer", {});
	/* an old break never goes over a session that has begun in another tab */
	if (RUN(T.phase) && T.start !== Tabs.had) return Tabs.mirror();
	/* another tab waits for the shared start: its mark stays in what is saved */
	store.set("timer", o && T.due > 0 && T.phase === "idle" ? {...S, due: T.due, off: T.off} : S);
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
