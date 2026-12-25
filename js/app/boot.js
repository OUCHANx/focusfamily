/* The last part: pages by address, the Back button, a session that was left open, and the start of everything. */
/* ---- links: written by tools/fmt.mjs ---- */
import {Hello, Start} from "./hello.js";
import {I18N} from "./words.js";
import {$, Float, PHONE, isObj} from "./base.js";
import {STORE_PRE, store} from "./store.js";
import {P, applyI18n, atDesk, now, setNOW, setPlace, t, visiting} from "./prefs.js";
import {setSeats} from "./seats.js";
import {sendErr, sessions, track} from "./records.js";
import {MAX_WATCH, RUN, S, STALE, Tabs, goalMs, hasEnd, saveS, setAskHold, setS, setSetupOpen, setupOpen, target} from "./clock.js";
import {msg} from "./toast.js";
import {check, finish, stopExam, strictEnd} from "./timer.js";
import {Shared} from "./together.js";
import {Away} from "./todo.js";
import {loop, renderTimer} from "./timerview.js";
import {wake} from "./calm.js";
import {Presence} from "./presence.js";
import {Ambient} from "./seating.js";
import {dropCard} from "./room.js";
import {renderCountdown, setProfFor, timerVis} from "./panel.js";
import {Chat} from "./chat.js";
import {Speaker} from "./speaker.js";
import {wayPic} from "./groups.js";
import {Visit} from "./visit.js";
import {InApp, goExam} from "./people.js";
import {Bar} from "./bar.js";
import {changed, renderMaps, renderProf, renderSubjSelect} from "./profile.js";
import {beenHidden, draw3D} from "./map3d.js";
import {logGo, renderLog, setLogGo, setLogT} from "./log.js";
import {renderExam} from "./exam.js";
import {PREF, PREF_WIDE, drawPref, prefP, renderPrefs, setPrefP} from "./settings.js";
import {Install} from "./install.js";
import {renderStory} from "./road.js";
import {renderAsk} from "./coach.js";
import {ccPainted, openCC} from "./creator.js";
import {sceneSVG} from "../scene.js";
export {curView, show, pickUp, started3D};
/* ---- end of links ---- */
/* ================= routing & boot ================= */
let curView = "room";
const VIEWS = ["room", "log", "exam", "story", "prefs"];
function show() {
	const was0 = curView,
		[v, sub = ""] = (location.hash || "#room").slice(1).split("/");
	curView = VIEWS.includes(v) ? v : "room";
	document.body.classList.toggle("inroom", curView === "room");
	for (const k of VIEWS) $("v-" + k).hidden = k !== curView;
	if (curView !== "room") {
		const sc = {log: "record", exam: "exam", story: "story", prefs: "settings"}[curView];
		if ($("hdScene").dataset.on !== sc) {
			$("hdScene").dataset.on = sc;
			$("hdScene").innerHTML = sceneSVG(sc);
		}
		$("hdT").textContent = t({log: "navLog", exam: "navExam", story: "navStory", prefs: "navPrefs"}[curView]);
		$("hdT").classList.remove("long");
		$("hdBack").setAttribute("aria-label", t(P.city ? "nvBackTown" : "nvBackRoom"));
	}
	Bar.shut();
	Bar.draw();
	if (S.phase !== "idle") renderTimer();
	Float.later();
	/* 記録 opens at the week, unless a button has asked for the other tab */
	if (curView === "log") {
		if (logGo || was0 !== "log") setLogT(logGo || "week");
		setLogGo("");
		renderLog();
	}
	setPrefP(curView === "prefs" && PREF.includes(sub) ? sub : "");
	if (curView === "prefs") {
		renderPrefs();
		drawPref();
		if (prefP && !PREF_WIDE.matches) $("hdBack").setAttribute("aria-label", t("setUp"));
	}
	if (curView === "exam") renderExam();
	if (curView === "story") renderStory();
	if (curView === "room") renderCountdown();
	if (curView === "room") Hello.later();
}
addEventListener("hashchange", () => {
	const was = curView,
		wasP = prefP;
	show();
	if (curView !== was || prefP !== wasP) scrollTo(0, 0);
	/* back on the list: the keyboard goes on at the row it came from */
	if (curView === "prefs" && wasP && !prefP)
		[...$("setM").querySelectorAll("a")].find(a => a.hash.endsWith("/" + wasP))?.focus();
});
/* ---------- phone Back button / edge swipe: closes the top sheet or dialog instead of leaving it open or leaving the app ----------
   While something is open there is one extra history entry (same address, state {ffOv:1}); Back on it closes the top thing.
   Script never removes that entry while the app is in use (history.back() from a click would race with the hash navigation).
   If the sheet was closed by its own button the entry is left over; a Back that then finds nothing open is passed on once, so Back is never a dead press.
   A dialog that refuses to close (the first-visit character creator) is not held: the next Back leaves as usual.
   Escape on a keyboard goes the same way, one thing with each press. */
const NavBack = (() => {
	const SH = ["reward", "bcard", "friends", "places", "drawer", "chatP", "spkP", "prof"],
		order = [];
	let cur = !!history.state?.ffOv,
		href = location.href,
		q = 0,
		stuck = null;
	/* the sheet or card that lies on top, and how it goes. On a page only the two sheets of the bar can lie over it. The docked list of friends is a column, not a sheet: Back leaves it alone, Escape takes it last */
	const sheet = column => {
		const seen = id => !$(id).hidden && (curView === "room" || $(id).classList.contains("sheetp")),
			id =
				SH.find(id => seen(id) && !$(id).classList.contains("docked")) ||
				(column && seen("friends") ? "friends" : "");
		return id
			? {
					k: $(id),
					close() {
						if (id === "bcard") dropCard();
						else if (id === "chatP") Chat.close();
						else if (id === "spkP") Speaker.close();
						else if (id === "prof") {
							setProfFor(-1);
							renderProf();
						} else $(id).hidden = true;
					}
				}
			: null;
	};
	const top = () => {
		const o = [...document.querySelectorAll("dialog[open]")];
		for (let i = order.length - 1; i >= 0; i--) if (!o.includes(order[i])) order.splice(i, 1);
		for (const d of o) if (!order.includes(d)) order.push(d);
		if (order.length) {
			const d = order[order.length - 1];
			return {
				k: d,
				close() {
					if (d.dispatchEvent(new Event("cancel", {cancelable: true}))) d.close();
				}
			};
		}
		const s = sheet();
		if (s) return s;
		const h = $("hudL");
		return curView === "room" &&
			PHONE.matches &&
			S.phase === "idle" &&
			setupOpen &&
			!h.hidden &&
			!h.classList.contains("min")
			? {
					k: h,
					close() {
						setSetupOpen(false);
						timerVis();
					}
				}
			: /* Back in the home of a friend is the way home, on the way there already */
				curView === "room" && (visiting() || Visit.going)
				? {k: "visit", close: () => Visit.end()}
				: null;
	};
	const sync = () => {
		q = 0;
		const t0 = top();
		if (!t0) {
			stuck = null;
			return;
		}
		if (cur || t0.k === stuck) return;
		try {
			history.pushState({ffOv: 1}, "");
			cur = true;
		} catch (e) {}
	};
	const later = () => {
		if (!q) q = requestAnimationFrame(sync);
	};
	/* popstate also fires when the app itself changes the #page; only a step from our entry to one with the same address is "Back on a sheet" */
	addEventListener("popstate", e => {
		const was = cur,
			same = location.href === href;
		cur = !!e.state?.ffOv;
		href = location.href;
		if (!was || cur || !same) return;
		const t0 = top();
		if (!t0) {
			history.back();
			return;
		}
		t0.close();
		const t1 = top();
		stuck = t1 && t1.k === t0.k ? t0.k : null;
		later();
	});
	addEventListener("hashchange", () => {
		cur = !!history.state?.ffOv;
		href = location.href;
		later();
	});
	/* also from inside a field, but not the Escape that ends a conversion into kanji (229: Safari). A window (dialog) hears it by itself */
	addEventListener("keydown", e => {
		if (
			e.key !== "Escape" ||
			e.isComposing ||
			e.keyCode === 229 ||
			e.defaultPrevented ||
			document.querySelector("dialog[open]")
		)
			return;
		const s = sheet(true);
		if (!s) return;
		s.close();
		e.preventDefault();
	});
	const mo = new MutationObserver(later);
	mo.observe(document.body, {subtree: true, attributes: true, attributeFilter: ["open"]});
	for (const id of ["stage", "over"])
		mo.observe($(id), {subtree: true, attributes: true, attributeFilter: ["hidden"]});
	later();
	return {top};
})();
if (Start.due()) {
	const other = P.map !== "grand";
	setPlace({room: "grand"});
	if (other) setSeats(P.map);
} else if (P.seat < 0 && !P.city && !(atDesk() && RUN(S.phase))) {
	/* a session at the desk at home opens there again */
	setPlace({town: true});
}
wayPic($("loading"), P.mine ? "my" : P.city ? "town" : P.map);
if (!P.city) $("loadT").dataset.i = "loadRoom";
applyI18n();
renderMaps();
renderSubjSelect();
Ambient.build();
$("memo").value = S.memo || "";
/* the page was gone for more than 10 minutes while a session ran (a phone that locks often drops the page). A paused session is ended by the pause limit as usual.
   A focus session is not cut silently: the student is asked whether they kept studying while the screen was closed. Exam mode, strict mode and a gap of more than 12 hours close the session at its last save, as before. */
Object.assign(I18N.ja, {
	awayT: "画面を閉じているあいだも、勉強していましたか？",
	awayPEnd:
		"{n}分のタイマーの途中で画面が閉じられ、そのあいだに時間になりました。記録が残っているのは{d}です。",
	awayPMax: "測るだけモードの途中で画面が閉じられ、上限の4時間をすぎました。記録が残っているのは{d}です。",
	awayPRun: "集中の途中で画面が閉じられました。記録が残っているのは{d}です。",
	awayFull: "さいごまで勉強した",
	awayQuit: "とちゅうでやめた",
	awayGo: "勉強していた、続ける",
	awayStop: "やめていた",
	awayUpTo: "{d}分まで",
	awayUp0: "1分未満",
	m_awayGo: "続きから数えます。"
});
const ASK_MAX = 12 * 3600e3;
function recoverAt(hb) {
	if (RUN(S.phase) && !Tabs.mine()) return;
	const n0 = sessions.length;
	setNOW(hb);
	check();
	if (S.phase === "exam") stopExam();
	else if (S.phase !== "idle" && S.phase !== "break") finish(false);
	setNOW(null);
	setS({phase: "idle", mode: S.mode, custom: S.custom, subj: S.subj, memo: S.memo});
	saveS();
	if (sessions.length > n0) msg("m_recover");
}
function askAway() {
	setAskHold(true);
	const hb = S.hb,
		cap = hasEnd() ? goalMs() : MAX_WATCH * 60e3,
		planEnd = S.seg + cap - S.acc,
		passed = Date.now() >= planEnd,
		d = Math.floor(Math.min(S.acc + Math.max(0, hb - S.seg), cap) / 60e3),
		dl = $("away");
	$("awayT").textContent = t("awayT");
	$("awayP").textContent = t(passed ? (hasEnd() ? "awayPEnd" : "awayPMax") : "awayPRun", {
		n: target(),
		d: d >= 1 ? t("awayUpTo", {d}) : t("awayUp0")
	});
	$("awayYes").textContent = t(passed ? "awayFull" : "awayGo");
	$("awayNo").textContent = t(passed ? "awayQuit" : "awayStop");
	const answer = yes => {
		setAskHold(false);
		dl.close();
		track("away_ask", {
			ans: yes ? (passed ? "full" : "go") : passed ? "quit" : "stop",
			gapMin: Math.round((Date.now() - hb) / 60e3),
			planned: hasEnd() ? target() : 0,
			savedMin: d
		});
		if (!yes) recoverAt(hb);
		else if (passed) {
			finish(hasEnd(), {at: planEnd});
			if (S.phase === "break" && now() >= S.breakEnd) {
				setS({phase: "idle", mode: S.mode, custom: S.custom, subj: S.subj, memo: S.memo});
				saveS();
			}
		} /* the full planned time; a break that is already over is not started */
		else {
			saveS();
			msg("m_awayGo");
		}
		changed();
		loop();
		wake();
	};
	$("awayYes").onclick = () => answer(true);
	$("awayNo").onclick = () => answer(false);
	dl.addEventListener("cancel", e =>
		e.preventDefault()
	); /* it has to be answered: Esc and Back do not close it */
	dl.showModal();
}
function pickUp() {
	/* the page was closed or dropped while the student was away from it: strict mode ends the session at the moment of leaving; otherwise the mark is stale and goes */
	if (!document.hidden) Away.show();
	if (S.hiddenAt && !document.hidden) {
		if (P.strict && S.phase === "focus" && Date.now() - S.hiddenAt > 15e3) strictEnd();
		else {
			S.hiddenAt = 0;
			delete S.hidHeld;
			store.set("timer", S);
		}
	}
	if ((S.phase === "focus" || S.phase === "exam") && S.hb && Date.now() - S.hb > STALE) {
		if (S.phase === "focus" && !P.strict && Date.now() - S.hb <= ASK_MAX) askAway();
		else recoverAt(S.hb);
	} else if (RUN(S.phase))
		saveS(); /* a sign of life at once: another tab reads from it that the session is looked after here */
}
/* a session was running when this page was closed: it goes on here, unless another tab has it. The tab that is just closing may need a moment to let go. */
if (RUN(S.phase)) {
	Tabs.boot = true;
	setAskHold(true);
	(async () => {
		const ok = (await Tabs.sure()) || (await new Promise(r => setTimeout(r, 400)), await Tabs.sure());
		Tabs.boot = false;
		/* refused, but it has been ended meanwhile: then there is nothing to show */
		if (!ok && RUN(store.get("timer", {}).phase)) return Tabs.mirror();
		if (!Tabs.fresh()) return;
		setAskHold(false);
		pickUp();
		changed();
		loop();
		wake();
	})();
}
/* the page was loaded again while it waited for the shared start: it goes on waiting, unless another tab does */
if (S.due) {
	Shared.hold = true;
	(async () => {
		const ok = (await Tabs.sure()) || (await new Promise(r => setTimeout(r, 400)), await Tabs.sure());
		Shared.hold = false;
		if (!S.due) return;
		if (!ok) Shared.cede();
		loop();
	})();
}
Presence.init();
show();
if (goExam) {
	const see = () => $("hbType").closest(".card").scrollIntoView();
	see();
	/* the character card of a first visit lies above it: once more when it is gone */
	$("cc").addEventListener("close", see, {once: true});
}
changed();
loop();
wake();
renderAsk();
if (!P.avatar && !InApp.ask(() => openCC())) openCC();
if (P.avatar) Start.show();
Install.first();
Hello.show();
document.addEventListener("visibilitychange", () => Hello.later());
track("open", {
	lang: P.lang,
	w: innerWidth,
	v: APP_VER,
	app: Install.on ? 1 : 0,
	...(InApp.kind ? {inapp: InApp.kind} : {})
});
if (!beenHidden) track("load_ms", {ms: Math.round(performance.now() / 100) * 100});
/* first visit: the character on the card appears before the town is built behind it (4 s at most, for a card without 3D) */
let started3D = !!P.avatar;
(P.avatar ? Promise.resolve() : Promise.race([ccPainted, new Promise(r => setTimeout(r, 4000))])).then(() => {
	started3D = true;
	return draw3D();
});
Oops.up = true;
document.querySelector("#errline[data-slow]")?.remove();
/* the start went well: the line for a fault no longer offers the state from before a restore */
setTimeout(() => {
	try {
		sessionStorage.removeItem("focusfamily.back");
	} catch (e) {}
}, 20e3);
/* what went wrong before this point, and at a start that did not get this far */
{
	const old = store.get("err0", []);
	if (old.length) localStorage.removeItem(STORE_PRE + "err0");
	Oops.send = sendErr;
	for (const o of old.concat(Oops.list.splice(0))) if (isObj(o)) sendErr(o);
}
