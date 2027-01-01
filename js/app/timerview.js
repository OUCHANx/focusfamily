/* The timer on the screen: panel, chips of the subjects, lengths, the loop that runs once a second, taking a seat. */
/* ---- links: written by tools/fmt.mjs ---- */
import {Awake, Away, myPhase, pipOpen, renderTodo, todoK, todoKey} from "./todo.js";
import {I18N} from "./words.js";
import {$, Float, esc, pressTime, samePress} from "./base.js";
import {store} from "./store.js";
import {P, now, setP, subjOf, t, uid} from "./prefs.js";
import {MAPS, ROOMS} from "./seats.js";
import {sessions, track} from "./records.js";
import {MAX_WATCH, PAUSE_MAX, RUN, S, endArm, endAt, endReset, fmt, focusMs, goalMs, hasEnd, pausesLeft, saveS,
	setEndArm, setEndAt, setEndReset, setSetupOpen, setupOpen, target} from "./clock.js";
import {msg} from "./toast.js";
import {blkName, check, finish, ownBlocks, ownOf, pause, resume, sayBack, skipBreak, start, startOnce, startOwn,
	stopExam, strictEnd} from "./timer.js";
import {Shared} from "./together.js";
import {Calm, Dim, wake} from "./calm.js";
import {Presence} from "./presence.js";
import {autoSeat} from "./seating.js";
import {inRoom} from "./room.js";
import {isOpen, openPlaces, setQuickAfter} from "./places.js";
import {Music} from "./music.js";
import {timerVis} from "./panel.js";
import {REDUCED_UI} from "./shop.js";
import {Speaker} from "./speaker.js";
import {Bar} from "./bar.js";
import {drawDayRow} from "./today.js";
import {switchMap, switching} from "./go.js";
import {Map3D} from "./map3d.js";
import {catCol} from "./log.js";
import {renderTomoru} from "./road.js";
import * as DAY from "../day.js";
import {icon as ic} from "../icons.js";
import {wall} from "../windows.js";
export {renderTimer, Snug, edgeIn, loop, testOn, memoHint, begin, lastRoom, liveRoom, toPeople, takeSeat};
/* ---- end of links ---- */
function renderTimer() {
	check();
	const ph = S.phase;
	let clock,
		sub = "",
		label;
	if (ph === "exam") {
		const b = S.blocks[S.i],
			nx = S.blocks.slice(S.i + 1).find(x => !x.brk);
		label = S.kind
			? t("phOwn", {k: t("own_" + S.kind), i: S.i + 1, n: S.blocks.length})
			: t("phExam", {d: S.day, i: S.i + 1, n: S.blocks.length});
		clock = fmt(S.bStart + b.min * 60e3 - now());
		sub = nx ? t("subExam", {name: blkName(b), next: blkName(nx)}) : t("subExamLast", {name: blkName(b)});
	} else {
		label = t(
			{
				idle: "phIdle",
				focus: Shared.together() ? "phShared" : "phFocus",
				paused: "phPaused",
				break: "phBreak"
			}[ph]
		);
		if (S.due) {
			label = t("shTo");
			clock = fmt(Shared.left());
			sub = t("shSub");
		} else if (ph === "idle") {
			clock = S.mode ? fmt(target() * 60e3) : "00:00";
			sub = S.mode ? t("subIdle") : t("subWatch");
		} else if (ph === "break") {
			clock = fmt(S.breakEnd - now());
			sub = t("subBreak");
		} else {
			clock = hasEnd() ? fmt(goalMs() - focusMs()) : fmt(focusMs());
			sub =
				ph === "paused"
					? t("subPaused", {t: fmt(PAUSE_MAX - (now() - S.pauseAt))})
					: [S.subjName, S.memo].filter(Boolean).join("・");
		}
	}
	$("phase").textContent = label;
	$("phase").dataset.ph = ph;
	$("hudL").classList.toggle("run", ph !== "idle");
	$("hudL").classList.toggle("due", !!S.due || (ph === "idle" && testOn()));
	$("clock").textContent = Bar.clock = clock;
	{
		const pl = $("pill");
		pl.hidden = true;
		if (!pl.hidden) pl.innerHTML = `<b>${esc(clock)}</b><span>${esc(S.subjName || label || "")}</span>`;
	}
	$("sub").textContent = sub;
	if (myPhase() !== "focus") Dim.off(); /* the dim screen never outlives the focus */
	Awake.sync();

	document.title = (ph === "idle" && !S.due ? "" : clock + " · ") + t("appName");
	Calm.draw(label, clock, sub);
	timerVis();
	renderTomoru();
	$("setup").hidden = ph !== "idle";
	if (ph === "idle") drawDayRow();
	if (todoK && todoK !== todoKey()) renderTodo();
	{
		const d = $("dur");
		d.disabled = !S.mode;
		if (S.mode && document.activeElement !== d) d.value = target();
		d.setAttribute("aria-valuetext", d.value + t("minU"));
		d.style.setProperty("--at", ((d.value - d.min) / (d.max - d.min)) * 100 + "%");
		const v = S.mode ? `<b>${esc(target())}</b>${esc(t("minU"))}` : esc(t("mWatch"));
		if ($("durV").dataset.h !== v) $("durV").innerHTML = $("durV").dataset.h = v;
		drawSubj();
		/* the windows stay where they are when nothing is counted down: a press on one chooses its minutes again */
		const wl = wall(testOn() ? ownBlocks("teiki").reduce((a, b) => a + b.min, 0) : S.mode ? target() : 0);
		if ($("durW").dataset.h !== wl) {
			$("durW").innerHTML = $("durW").dataset.h = wl;
			/* another storey, or fewer: the sheet looks for its end again */
			Float.later();
		}
		$("b-watch").setAttribute("aria-pressed", String(!S.mode));
		say(
			$("gainPv"),
			S.mode ? t("gainPv", {n: target() + DAY.bonusOf(target())}) : t("gainWatch"),
			S.mode ? "spark" : ""
		);
		for (const b of $("modes").querySelectorAll("[data-len]"))
			b.setAttribute("aria-pressed", String(!testOn() && S.mode === +b.dataset.len));
		for (const b of $("setup").querySelectorAll("[data-dur]"))
			b.disabled = !S.mode || (b.dataset.dur < 0 ? target() <= +d.min : target() >= +d.max);
		$("sndNow").textContent = (k => t(k === "off" ? "musicOff" : "st_" + k))(Music.station(Music.here()));
		const T = testOn();
		$("b-teiki").hidden = P.goal !== "teiki";
		$("b-teiki").setAttribute("aria-pressed", String(T));
		$("setup").classList.toggle("test", T);
		if (T) {
			const o = ownOf("teiki"),
				all = ownBlocks("teiki").reduce((a, b) => a + b.min, 0);
			if (ph === "idle" && !S.due) {
				$("clock").textContent = fmt(all * 60e3);
				$("sub").textContent = t("tkSub");
			}
			$("b-watch").setAttribute("aria-pressed", "false");
			$("gainPv").textContent =
				o.rows.map(r => t("tkRow", {s: r.s, n: r.min})).join("・") +
				(o.rows.length > 1 ? t("tkBrk", {n: o.brk}) : "");
			$("gainPv").dataset.h = "";
		}
	}
	$("b-setBack").hidden = ph !== "idle";
	$("b-start").textContent = t(S.due ? "shNow" : P.seat < 0 && !P.mine ? "startNeedSeat" : "start");
	$("b-other").hidden = !!P.mine || ph !== "idle";
	const pl = ph === "focus" ? pausesLeft() : 0;
	$("b-pause").textContent = pl > 0 ? t(Calm.on ? "nvPause" : "pause", {n: pl}) : t("pauseNone");
	$("b-pause").disabled = pl < 1;
	$("b-start").hidden = ph !== "idle";
	/* used up it stays, switched off, and says when there is the next one */
	$("b-pause").hidden = ph !== "focus";
	$("b-resume").hidden = ph !== "paused";
	$("b-end").hidden = !(ph === "focus" || ph === "paused");
	if (endArm && $("b-end").hidden) endReset();
	/* 続ける in the bar ends the break too: the other way out stands in the panel */
	$("b-skip").hidden = ph !== "break" || Calm.on;
	$("b-exitExam").hidden = ph !== "exam";
}
/* a line of words with an icon before it, written only when it changes */
function say(el, x, pic) {
	if (el.dataset.h === x) return;
	el.dataset.h = x;
	el.innerHTML = (pic ? ic(pic) : "") + `<span>${esc(x)}</span>`;
}
/* the subjects as coloured chips: the chosen one and the ones used last come first, 「ほか」 shows them all. The order stands still while the sheet is open. The select behind them stays the one place that holds the choice */
const Subj = {
	order: null,
	all: false,
	FEW: 5,
	list() {
		if (!this.order || !setupOpen) {
			const last = new Map();
			for (const x of sessions) last.set(x.subj, x.start);
			const cur = $("subj").value;
			this.order = P.subjects
				.map((s, i) => [s.id, s.id === cur ? Infinity : last.get(s.id) || -i])
				.sort((a, b) => b[1] - a[1])
				.map(x => x[0]);
		}
		const by = id => P.subjects.find(s => s.id === id),
			L = this.order.map(by).filter(Boolean);
		for (const s of P.subjects) L.includes(s) || L.push(s);
		return L;
	}
};
function drawSubj() {
	const el = $("subjC");
	if (!setupOpen) {
		Subj.all = false;
		Subj.order = null;
	}
	const cur = $("subj").value,
		L = Subj.list();
	let few = Subj.all || L.length <= Subj.FEW + 1 ? L : L.slice(0, Subj.FEW);
	if (!few.some(s => s.id === cur) && subjOf(cur)) few = [...few.slice(0, -1), subjOf(cur)];
	const h =
		few
			.map(
				s =>
					`<button type="button" class="tsj" data-sj="${esc(s.id)}" aria-pressed="${s.id === cur}" style="--c:${catCol(s.cat)}"><span>${esc(s.name)}</span></button>`
			)
			.join("") +
		(few.length < L.length || Subj.all
			? `<button type="button" class="tsj more" data-sj-all aria-expanded="${Subj.all}">${esc(t(Subj.all ? "sjLess" : "sjMore"))}</button>`
			: "");
	if (el.dataset.h === h) return;
	const f = el.contains(document.activeElement) ? document.activeElement.dataset.sj : null;
	el.innerHTML = el.dataset.h = h;
	el.classList.toggle("all", Subj.all);
	Float.later();
	seeSubj();
	if (f != null)
		(el.querySelector(`[data-sj="${CSS.escape(f)}"]`) || el.lastElementChild).focus({preventScroll: true});
}
/* one line that rolls sideways: the chosen one is in sight. Once for each drawing, as soon as the line itself is seen (a closed sheet cannot be rolled) */
const seeSubj = () => {
	const el = $("subjC"),
		on = el.querySelector("[aria-pressed=true]");
	if (!on || !el.clientWidth || el.seen === el.dataset.h) return;
	el.seen = el.dataset.h;
	el.scrollLeft = Math.max(
		0,
		Math.min(on.offsetLeft - 16, on.offsetLeft + on.offsetWidth + 40 - el.clientWidth)
	);
};
$("subjC").onclick = e => {
	const b = e.target.closest("button");
	if (!b) return;
	if ("sjAll" in b.dataset) Subj.all = !Subj.all;
	else {
		$("subj").value = b.dataset.sj;
		$("subj").onchange({target: $("subj")});
	}
	drawSubj();
	if ("sjAll" in b.dataset)
		(Subj.all ? $("subjC").children[Subj.FEW] : $("subjC").lastElementChild)?.focus({preventScroll: true});
	renderTodo();
};
/* the sheet ends where a group ends: no line of the list lies half under はじめる. What is further down is one press away (席・音楽), and one press back */
const Snug = {
	fit() {
		const h = $("hudL"),
			b = $("b-down");
		if (h.hidden || h.classList.contains("min")) return;
		h.style.height = "";
		seeSubj();
		const more = h.scrollHeight - h.clientHeight > 1,
			foot = $("b-start").parentElement;
		b.hidden = !more || S.phase !== "idle";
		if (!more || foot.parentElement !== h) return;
		const y0 = h.getBoundingClientRect().top - h.scrollTop,
			room = h.clientHeight - foot.offsetHeight,
			ends = [
				...h.querySelectorAll("#timer,#durW,#modes,.tsub,.tmemo,#plWk,#todoHud,#todoHud li,#seatCard .u-row")
			]
				.map(e => (e.getClientRects().length ? e.getBoundingClientRect().bottom - y0 : 0))
				.filter(y => y > h.clientHeight * 0.5 && y <= room);
		if (ends.length) h.style.height = Math.ceil(Math.max(...ends) + foot.offsetHeight + 4) + "px";
		this.end();
	},
	low: () => $("hudL").scrollTop + $("hudL").clientHeight > $("hudL").scrollHeight - 24,
	end() {
		$("b-down").classList.toggle("back", this.low());
	}
};
$("b-down").onclick = () => {
	const h = $("hudL");
	h.scrollTo({top: Snug.low() ? 0 : h.scrollHeight, behavior: REDUCED_UI ? "auto" : "smooth"});
};
$("hudL").addEventListener("scroll", () => Snug.end(), {passive: true});
let tick = 0;
/* ms until the running phase reaches its end by the wall clock */
const edgeIn = () =>
	S.phase === "focus"
		? (hasEnd() ? goalMs() : MAX_WATCH * 60e3) - focusMs()
		: S.phase === "paused"
			? PAUSE_MAX - (now() - S.pauseAt)
			: S.phase === "break"
				? S.breakEnd - now()
				: S.phase === "exam" && S.blocks[S.i]
					? S.bStart + S.blocks[S.i].min * 60e3 - now()
					: S.due
						? Shared.left()
						: 60e3;
/* visible: every second. Hidden: only at the next end (at most once a minute), so the end is handled and rung at its real time where the browser lets timers run; a frozen page handles it the moment it comes back. */
const loop = () => {
	clearTimeout(tick);
	renderTimer();
	if (S.phase !== "idle" || S.due)
		tick = setTimeout(
			loop,
			document.hidden ? Math.max(1000, Math.min(edgeIn() + 60, 60e3)) : 1000 - (now() % 1000) + 15
		);
};
addEventListener("pageshow", e => {
	if (e.persisted) loop();
});
/* a press on a window of the wall chooses its minutes */
$("durW").onclick = e => {
	const w = e.target.closest("[data-w]");
	if (w) setLen(+w.dataset.w);
};
$("dur").oninput = e => {
	if (S.phase !== "idle") return;
	S.mode = S.custom = +e.target.value;
	saveS();
	renderTimer();
};
/* − and ＋ go in steps of five minutes and run on while they are held; the chips are the four usual lengths */
Object.assign(I18N.ja, {
	hudT: "集中する",
	minU: "分",
	sjMore: "ほか",
	sjLess: "たたむ",
	soloWhy: "両どなりの席を空けておく"
});
const setLen = m => {
	if (S.phase !== "idle") return;
	if (testOn()) {
		setP({testOn: false});
	}
	const d = $("dur");
	S.mode = S.custom = Math.max(+d.min, Math.min(+d.max, m));
	saveS();
	renderTimer();
	d.value = S.mode;
};
$("modes").addEventListener("click", e => {
	const b = e.target.closest("[data-len]");
	if (b) setLen(+b.dataset.len);
});
for (const b of $("setup").querySelectorAll("[data-dur]")) {
	const by = +b.dataset.dur,
		step = () => S.mode && setLen(Math.round((S.mode + by) / 5) * 5);
	let tm = 0,
		ran = false;
	const stop = () => clearTimeout(tm);
	b.addEventListener("pointerdown", e => {
		if (e.button) return;
		ran = false;
		const go = () => {
			ran = true;
			step();
			tm = setTimeout(go, 130);
		};
		stop();
		tm = setTimeout(go, 450);
	});
	for (const k of ["pointerup", "pointercancel", "pointerleave"]) b.addEventListener(k, stop);
	b.addEventListener("contextmenu", e => e.preventDefault());
	b.onclick = e => {
		if (e.detail && ran) return void (ran = false);
		step();
	};
}
/* goal 定期テスト: the timetable of the exam page stands in the timer sheet; one tap puts it on or takes it off, and the choice is remembered. It is never on by itself: はじめる means a normal session, and a whole test takes nearly three hours */
Object.assign(I18N.ja, {tkSub: "この時間割で練習します", tkRow: "{s}{n}分", tkBrk: "（休憩{n}分）"});
const testOn = () => P.goal === "teiki" && !!P.testOn;
$("b-teiki").onclick = () => {
	if (S.phase !== "idle") return;
	setP({testOn: !testOn()});
	renderTimer();
};
$("b-watch").onclick = () => {
	if (S.phase !== "idle") return;
	if (testOn()) {
		setP({testOn: false});
		S.mode = +S.custom || 25;
	}
	S.mode = S.mode ? 0 : +S.custom || 25;
	saveS();
	renderTimer();
};
$("b-cont").onclick = () => Bar.cont();
$("b-snd").onclick = () => Speaker.show();
$("b-sess").onclick = () => {
	if (S.phase === "idle") return Bar.sheet();
	const list = $("b-sess").dataset.k === "list";
	window.setFold?.(false);
	/* やること: the list is in sight, however low the screen is; where it is higher than the sheet, the line to write in */
	if (list)
		for (const e of [$("todoHud"), $("todoHud").querySelector(".td-in")])
			e?.scrollIntoView({block: "nearest"});
};
if (!P.readAdded) {
	if (!P.subjects.some(x => x.name === "読書"))
		P.subjects.push({id: uid(), name: "読書", cat: "other", goal: 0});
	setP({readAdded: true});
}
/* reading timer: with the subject 読書 the note field becomes the book's title, and 記録 shows a bookshelf */
const memoHint = () => {
	const sj = P.subjects.find(x => x.id === $("subj").value);
	const rd = sj?.name === "読書";
	$("memo").placeholder = t(rd ? "readLabel" : "memoLabel");
	$("memo").setAttribute("aria-label", t(rd ? "readLabel" : "memoLabel"));
};
$("subj").onchange = e => {
	setP({curSubj: e.target.value});
	memoHint();
	drawSubj();
};
setTimeout(memoHint, 0);
/* once: a length for this session only, the usual one comes back afterwards */
async function begin(plain, once) {
	if (once) startOnce({mode: once, custom: once});
	else if (S.phase === "idle" && testOn() && plain !== true) await startOwn("teiki");
	else start();
	loop();
	if (S.phase !== "idle") window.setFold?.(true);
	if (P.seat >= 0 && S.phase === "focus") Map3D.setEye?.(true);
}
/* はじめる without a seat: the room of the last seat, the first time the library */
Object.assign(I18N.ja, {
	kbdTip: "スペースキーでも、はじめる・一時停止ができます",
	otherPlace: "ほかの場所を選ぶ",
	m_full: "空いている席がありません。ほかの場所を選んでください。"
});
const lastRoom = () =>
	[P.lastRoom, sessions.findLast?.(s => ROOMS.includes(s.map))?.map, P.map, "grand"].find(
		id => ROOMS.includes(id) && MAPS[id] && isOpen(id)
	);
/* where company is: the open place, and the copy of its room, with the most real people and chairs left. null where nobody is, or nobody can know */
function liveRoom() {
	if (!Presence.online) return null;
	const last = lastRoom(),
		room = id =>
			Object.entries(Presence.rc)
				.filter(([k, n]) => k.startsWith(id + "-") && n < MAPS[id].cap * 0.9)
				.sort((a, b) => b[1] - a[1])[0],
		best = ROOMS.filter(isOpen)
			.map(id => [id, ...(room(id) || ["", 0])])
			.sort((a, b) => b[2] - a[2] || (b[0] === last) - (a[0] === last))[0];
	return best?.[2] ? {map: best[0], n: +best[1].split("-")[1]} : null;
}
/* the student is on the way there; Presence asks for this copy of the room */
const toPeople = () => (Presence.toward = liveRoom())?.map;
/* a free seat in this place; false (with a message) when there is none */
async function takeSeat(id) {
	if (S.phase !== "idle" || switching) return false;
	setQuickAfter(false);
	const t0 = Date.now();
	if (P.map !== id || !inRoom()) {
		await switchMap(id);
		/* a chair beside the others can only be found once it is known where they sit */
		if (Presence.cnt[id])
			for (let i = 0; i < 30 && Presence.online && P.map === id && Presence.okAt < t0; i++)
				await new Promise(r => setTimeout(r, 100));
	}
	/* the phone may have slept on the way (store.awake) */
	if (!store.awake()) await store.rouse;
	if (P.map !== id || !inRoom()) return false;
	return P.seat >= 0 || autoSeat();
}
if (matchMedia("(pointer:fine)").matches) $("b-start").title = t("kbdTip");
$("b-start").onclick = begin;
$("b-other").onclick = () => {
	setSetupOpen(false);
	timerVis();
	openPlaces(true);
};
$("b-pause").onclick = () => {
	pause();
	/* how long a pause may be stands under the time */
	$("hudL").scrollTop = 0;
	loop();
};
$("b-resume").onclick = () => {
	resume();
	window.setFold?.(true);
	loop();
};
$("b-skip").onclick = skipBreak;
$("b-exitExam").onclick = stopExam;
/* 終わる: once a minute has been studied the first press only arms the button (its label changes for 4 s), the second press ends. The same two steps for touch, mouse, keyboard and screen readers (the new label is also announced). */
Object.assign(I18N.ja, {endSure: "もう一度押すと終わります"});
{
	const b = $("b-end"),
		say = document.createElement("span");
	say.className = "vh";
	say.id = "endSay";
	say.setAttribute("role", "status");
	b.after(say);
	const reset = setEndReset(() => {
		clearTimeout(endArm);
		setEndArm(0);
		b.textContent = t("end");
		b.classList.remove("armed");
		say.textContent = "";
	});
	b.onclick = () => {
		if (!endArm && focusMs() >= 60e3) {
			b.textContent = say.textContent = t("endSure");
			b.classList.add("armed");
			setEndAt(pressTime());
			setEndArm(setTimeout(reset, 4000));
			return;
		}
		if (endArm && samePress(endAt)) return;
		reset();
		finish(false);
	};
}
/* a sign of life. A break needs none: it was saved when it began, and must not go over a session that begins in another tab in the same moment */
setInterval(() => {
	if (RUN(S.phase)) saveS();
}, 30e3);
/* leaving the page while focusing */
document.addEventListener("visibilitychange", () => {
	if (document.hidden) {
		Away.hide();
		if (myPhase() === "focus" && !pipOpen()) {
			if (!S.hiddenAt) {
				S.hiddenAt = now();
				S.hidHeld = Awake.held() ? 1 : 0;
			}
			saveS();
		}
		loop();
		Presence.hide();
		return;
	}
	Away.show();
	if (S.hiddenAt) {
		const away = now() - S.hiddenAt,
			held = !!S.hidHeld;
		S.hiddenAt = 0;
		delete S.hidHeld;
		/* strict mode (opt-in): leaving the app for more than 15 s during focus ends the session without the reward */
		if (P.strict && away > 15e3 && S.phase === "focus") {
			S.hiddenAt = now() - away;
			strictEnd();
			loop();
			Presence.show();
			return;
		}
		/* よそ見 counts only when the screen wake lock was held at the moment the page was hidden: then leaving was the student's own act. A phone that locked by itself (no lock held, or no wake lock in this browser) is not よそ見. */
		if (away > 30e3 && P.react && S.phase !== "idle") {
			if (held) S.leaves = (S.leaves || 0) + 1;
			msg("m_back");
			track("away", {sec: Math.round(away / 1000), counted: held});
		}
		saveS();
	}
	loop();
	Presence.show();
	wake();
	sayBack();
});
