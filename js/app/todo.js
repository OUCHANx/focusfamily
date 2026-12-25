/* Today's list, the small window beside other programs, the time away from the app, the screen that stays on. */
/* ---- links: written by tools/fmt.mjs ---- */
import {Shared} from "./together.js";
import {I18N} from "./words.js";
import {$, dayKey, esc} from "./base.js";
import {P, now, saveP, setP, subjOf, t, uid} from "./prefs.js";
import {Day, Plan, sessions, timed} from "./records.js";
import {RUN, S, askHold, focusMs, goalMs, hasEnd, saveS} from "./clock.js";
import {msg} from "./toast.js";
import {loop, memoHint, renderTimer, testOn} from "./timerview.js";
import {careStop} from "./calm.js";
import {hmFmt} from "./places.js";
import {Quests} from "./quests.js";
import {changed} from "./profile.js";
import {renderLog, subjCol} from "./log.js";
import {curView} from "./boot.js";
import * as DAY from "../day.js";
import * as LOG from "../log.js";
import * as PLAN from "../plan.js";
export {todoList, picked, tickTodo, todoK, todoKey, renderTodo, pip, pipOpen, Away, myPhase, Awake};
/* ---- end of links ---- */
/* today's list (kept on this device): unfinished items carry over to the next day, finished ones are cleared (they stay in 記録: days[k].f).
   An item: {id, t: its words, done, subj, min: subject and length of its last session, or what its words say}. The item for the next session is the one whose words stand in the field 内容: one tap puts them there, with subject and length */
Object.assign(I18N.ja, {
	tdGo: "「{x}」をつぎの集中でやる",
	tdNext: "つぎにやる",
	tdNow: "いま",
	tdSpent: "これまで{n}",
	tdTip: "押すと、つぎの集中でやるものに決まります。",
	tdPicked: "つぎの集中でやります：{x}",
	tdFin: "「{x}」が終わった",
	tdRv: "「{s}」を10分おさらい",
	tdRvWhy: "きのう、難しかった科目です",
	tdRvMemo: "おさらい"
});
function todoList() {
	const d = dayKey(now()),
		T = P.todo || {day: d, items: []};
	if (T.day !== d) {
		T.items = T.items.filter(x => !x.done);
		T.day = d;
	}
	for (const x of T.items) {
		x.id ||= uid();
		/* written before its words were read */
		if (!x.done && !x.subj && !x.min) Object.assign(x, LOG.guess(x.t, P.subjects));
	}
	/* the list was only read: what is ticked, written or started keeps it */
	P.todo = T;
	return T.items;
}
/* the item that the next session is for */
const picked = () => {
	const m = $("memo").value.trim();
	return m ? todoList().find(x => !x.done && x.t === m) : undefined;
};
/* ten minutes of what was hard yesterday (the task "review" of js/day.js), until they are done */
const reviewDue = () => {
	const x = timed.length && Day.now().tasks[2];
	return x && x.kind === "review" && !x.done ? P.subjects.find(s => s.name === x.subj) : undefined;
};
const planOn = r =>
	!testOn() && !$("memo").value.trim() && $("subj").value === r.id && S.mode === PLAN.sit(r.left);
const reviewOn = sj => $("memo").value.trim() === t("tdRvMemo") && $("subj").value === sj.id;
/* x: {t, subj, min}, or null: nothing special for the next session */
function pickTodo(x) {
	if (RUN(S.phase)) return;
	$("memo").value = S.memo = x?.t || "";
	if (x) {
		if (testOn()) setP({testOn: false});
		if (subjOf(x.subj)) {
			$("subj").value = S.subj = x.subj;
			setP({curSubj: x.subj});
			memoHint();
		}
		if (x.min) S.mode = S.custom = x.min;
		setP({tdTip: 1});
		if (curView !== "room") msg("tdPicked", {x: x.say || x.t});
	}
	saveS();
	renderTodo();
	changed();
}
function tickTodo(x, on) {
	x.done = on;
	Day.fin(x, on);
	Quests.did("todo", on ? 1 : -1);
	/* the next session is for something else */
	if (on && !RUN(S.phase) && $("memo").value.trim() === x.t) {
		$("memo").value = S.memo = "";
		saveS();
	}
	saveP();
	if (on) Day.touch();
	renderTodo();
	if (curView === "log") renderLog();
}
let todoK = "";
const todoKey = () =>
	[
		RUN(S.phase),
		S.todo,
		$("memo").value.trim(),
		$("subj").value,
		Plan.on() ? S.mode + ":" + testOn() + sessions.length : ""
	].join("|");
function renderTodo() {
	const L = todoList(),
		n = L.filter(x => x.done).length,
		run = RUN(S.phase),
		on = run ? L.find(x => x.id === S.todo) : picked(),
		spent = LOG.perTodo(timed),
		rv = run ? undefined : reviewDue();
	todoK = todoKey();
	const row = (x, i) => {
			const min = spent.get(x.id),
				meta = [
					subjOf(x.subj)?.name,
					min ? t("tdSpent", {n: hmFmt(min)}) : x.min && !x.done ? t("min", {n: x.min}) : ""
				]
					.filter(Boolean)
					.join("・"),
				words = `<span>${esc(x.t)}</span>${meta || x === on ? `<small>${x === on ? `<b>${esc(t(run ? "tdNow" : "tdNext"))}</b>` : ""}${esc(meta)}</small>` : ""}`;
			return `<li class="${x.done ? "ok" : x === on ? "on" : ""}"><label><input type="checkbox" data-td="${i}" ${x.done ? "checked" : ""} aria-label="${esc(t("tdFin", {x: x.t}))}"></label>${run || x.done ? `<p class="td-go">${words}</p>` : `<button type="button" class="td-go" data-tdgo="${i}" aria-pressed="${x === on}" title="${esc(t("tdGo", {x: x.t}))}">${words}</button>`}<button type="button" class="td-x" data-tdx="${i}" aria-label="${esc(t("tdDel", {n: x.t}))}">✕</button></li>`;
		},
		review = rv
			? `<li class="rv${reviewOn(rv) ? " on" : ""}"><i class="td-i" style="background:${subjCol(rv.cat, rv.name)}"></i><button type="button" class="td-go" data-tdrv aria-pressed="${reviewOn(rv)}"><span>${esc(t("tdRv", {s: rv.name}))}</span><small>${reviewOn(rv) ? `<b>${esc(t("tdNext"))}</b>` : ""}${esc(t("tdRvWhy"))}</small></button></li>`
			: "",
		rows = L.map(row).join(""),
		/* what the plan proposes for today; one tap sets the timer to it, ✕ puts it away until tomorrow */
		plan = (run ? [] : Plan.today())
			.map(r => {
				const on = !r.done && planOn(r),
					words = `<span>${esc(r.name + " " + hmFmt(r.min))}</span><small>${on ? `<b>${esc(t("tdNext"))}</b>` : ""}${esc(r.done ? t("wpTdOk") : r.did ? t("wpTdLeft", {n: hmFmt(r.left)}) : t("wpTd"))}</small>`;
				return `<li class="pl${r.done ? " ok" : on ? " on" : ""}"><i class="td-i"${r.done ? "" : ` style="background:${subjCol(r.cat, r.name)}"`}></i>${r.done ? `<p class="td-go">${words}</p>` : `<button type="button" class="td-go" data-tdpl="${esc(r.id)}" aria-pressed="${on}">${words}</button>`}<button type="button" class="td-x" data-tdplx="${esc(r.id)}" aria-label="${esc(t("wpTdX", {s: r.name}))}">✕</button></li>`;
			})
			.join("");
	for (const el of document.querySelectorAll(".todoBox")) {
		const f = document.activeElement,
			at = el.contains(f) ? f : null;
		if (at?.value && at.type !== "checkbox") continue;
		/* words that wait there, not added yet, stay */
		const typed = el.querySelector(".td-in input")?.value;
		const back = at && ["data-tdgo", "data-tdrv", "data-tdpl", "data-td"].find(k => at.hasAttribute(k)),
			sel = back && `[${back}="${at.getAttribute(back)}"]`;
		el.innerHTML = `<h2>${esc(t("tdH"))}${L.length ? `<small>${esc(t("tdProg", {d: n, n: L.length}))}</small>` : ""}</h2><ul class="td">${review}${plan}${rows || (review || plan ? "" : `<li class="note">${esc(t("tdNone"))}</li>`)}</ul>
   ${rows && !run && !P.tdTip && n < L.length ? `<p class="note">${esc(t("tdTip"))}</p>` : ""}${L.length < 12 ? `<form class="td-in"><input maxlength="40" autocomplete="off" placeholder="${esc(t("tdPh"))}" aria-label="${esc(t("tdPh"))}"><button type="submit" class="btn">${esc(t("tdAdd"))}</button></form>` : `<p class="note">${esc(t("tdMax"))}</p>`}`;
		if (typed && el.querySelector(".td-in")) el.querySelector(".td-in input").value = typed;
		if (sel) el.querySelector(sel)?.focus({preventScroll: true});
	}
}
document.addEventListener("submit", e => {
	const f = e.target.closest(".td-in");
	if (!f) return;
	e.preventDefault();
	const i = f.querySelector("input");
	if (careStop(i)) return;
	const v = i.value.trim().slice(0, 40);
	if (!v) return;
	const box = f.closest(".todoBox");
	todoList().push({id: uid(), t: v, done: false, ...LOG.guess(v, P.subjects)});
	saveP();
	i.value = "";
	renderTodo();
	box.querySelector(".td-in input")?.focus();
});
document.addEventListener("change", e => {
	const c = e.target.closest("[data-td]");
	if (c) tickTodo(todoList()[+c.dataset.td], c.checked);
});
document.addEventListener("click", e => {
	const x = e.target.closest("[data-tdx]"),
		go = e.target.closest("[data-tdgo]"),
		rv = e.target.closest("[data-tdrv]") && reviewDue(),
		pl = e.target.closest("[data-tdpl],[data-tdplx]")?.dataset;
	if (pl?.tdplx) {
		const k = dayKey(now());
		setP({planX: {k, ids: [...(P.planX?.k === k ? P.planX.ids : []), pl.tdplx]}});
		renderTodo();
	} else if (pl) {
		const r = Plan.today().find(x => x.id === pl.tdpl),
			min = r && PLAN.sit(r.left);
		if (r) pickTodo({t: "", subj: r.id, min, say: r.name + " " + t("min", {n: min})});
	} else if (go) {
		const it = todoList()[+go.dataset.tdgo];
		pickTodo(it === picked() ? null : it);
	} else if (rv) pickTodo(reviewOn(rv) ? null : {t: t("tdRvMemo"), subj: rv.id, min: DAY.REVIEW});
	else if (x) {
		const [it] = todoList().splice(+x.dataset.tdx, 1);
		if (!it.done && !RUN(S.phase) && $("memo").value.trim() === it.t) {
			$("memo").value = S.memo = "";
			saveS();
		}
		saveP();
		renderTodo();
	}
});
$("memo").addEventListener("input", () => renderTodo());
/* small always-on-top timer (Chrome / Edge on a computer); the button is hidden where the browser can't do it */
let pipWin = null;
async function pip() {
	if (pipWin && !pipWin.closed) {
		pipWin.close();
		return;
	}
	try {
		pipWin = await documentPictureInPicture.requestWindow({width: 280, height: 160});
		pipWin.document.documentElement.lang = "ja";
		pipWin.document.title = "Focusfamily";
		pipWin.document.head.innerHTML = `<style>${[700, 800].map(w => `@font-face{font-family:"FF Maru";font-weight:${w};src:url(${new URL(`assets/fonts/ff-maru-${w}-a.woff2`, location.href)})}`).join("")}
:root{--in:#26306b;--on:#fff;--soft:#5b6699;--line:#dbe4fb;--go:#ffc93c}
:root[data-night]{--in:#f3f5ff;--on:#1c2657;--soft:#c3cdf5;--line:rgba(255,255,255,.18)}
body{margin:0;height:100vh;display:grid;grid-template-rows:1fr auto 1fr auto;justify-items:center;background:var(--on);color:var(--in);font-family:"FF Maru",sans-serif;font-weight:700;overflow:hidden}
p{margin:0;display:flex;align-items:center;gap:6px;max-width:92vw;font-size:clamp(12px,11vh,18px);color:var(--soft);white-space:nowrap}
#s{display:block;overflow:hidden;text-overflow:ellipsis}
#h{align-self:end}#h i{width:9px;height:9px;border-radius:50%;background:var(--go)}
b{font-size:min(23vw,46vh);font-weight:800;line-height:1.05;font-variant-numeric:tabular-nums}
#b{width:100%;height:6px;background:var(--line)}#b i{display:block;height:100%;width:0;border-radius:0 3px 3px 0;background:var(--go)}
[data-ph=break]{--go:#3fbf94}[data-ph=paused]{--go:#ff8a6b}${Letters.css(P)}</style>`;
		pipWin.document.body.innerHTML = `<p id="h"><i></i><span></span></p><b></b><p id="s"></p><div id="b"><i></i></div>`;
		/* the page behind it may be hidden, where browsers let timers run only once a minute: the little window is on screen, so its own clock runs on time.
		   It shows the time by the wall clock and ends a session or a break itself */
		pipWin.setInterval(pipTick, 1000);
		pipWin.addEventListener("pagehide", pipGone);
		pipTick();
	} catch (e) {
		msg("pipNo");
	}
}
/* while the little window is open the student is present: no よそ見, no end by strict mode, the seat stays theirs */
function pipOpen() {
	return !!pipWin && !pipWin.closed;
}
function pipGone() {
	pipWin = null;
	if (!document.hidden) return;
	/* closed while the page is hidden: from now on the student is away */
	if (myPhase() === "focus" && !S.hiddenAt) {
		S.hiddenAt = now();
		S.hidHeld = 0;
		Away.hide();
		saveS();
	}
	loop();
}
function pipTick() {
	if (!pipOpen()) return;
	renderTimer(); /* also ends what is over */
	const d = pipWin.document,
		q = x => d.querySelector(x);
	d.documentElement.toggleAttribute("data-night", document.documentElement.hasAttribute("data-night"));
	d.body.dataset.ph = S.phase;
	q("b").textContent = $("clock").textContent;
	q("#h span").textContent = S.phase === "idle" && !S.due ? t("hudT") : $("phase").textContent;
	q("#s").textContent = S.phase === "idle" || S.phase === "break" ? "" : S.subjName || "";
	q("#b i").style.width = (hasEnd() && RUN(S.phase) ? Math.min(1, focusMs() / goalMs()) * 100 : 0) + "%";
}
setTimeout(() => {
	const b = $("b-pip");
	b.hidden = !("documentPictureInPicture" in window);
	b.onclick = pip;
	renderTodo();
}, 0);
/* 離れた時間: how long the screen was off or another app was open while a session ran, from the first to the last minute of what is recorded. It is written into the record as it is and takes nothing away: with paper and pencil the phone lies there dark */
const Away = {
	hide() {
		if ((S.phase === "focus" || S.phase === "exam") && !S.hid && !pipOpen()) S.hid = now();
	},
	show() {
		if (!S.hid) return;
		if (now() - S.hid > 5e3) (S.aw ||= []).push([S.hid, now()]);
		delete S.hid;
	},
	min(from, to, max) {
		const ms = [...(S.aw || []), ...(S.hid ? [[S.hid, to]] : [])].reduce(
			(n, [a, b]) => n + Math.max(0, Math.min(b, to) - Math.max(a, from)),
			0
		);
		return Math.min(max, Math.round(ms / 60e3));
	}
};
const myPhase = () =>
	S.phase === "exam" ? (S.blocks[S.i]?.brk ? "break" : "focus") : S.phase === "paused" ? "break" : S.phase;
/* keep the screen awake while a focus or exam block runs (setting, on by default; always in strict mode, where a screen that locks would end the session). Let go on pause, break and end; taken again when the page is visible again. Browsers without it: nothing happens. */
Object.assign(I18N.ja, {
	awakeL: "集中中は画面をつけたままにする",
	awakeN: "電池がへるのが気になるときは、「もっと暗く」もオンにしてください。"
});
const Awake = (() => {
	let lock = null,
		busy = false,
		relAt = 0,
		failAt = 0;
	const can = "wakeLock" in navigator,
		/* also for the last ten minutes before a shared start */
		want = () =>
			!document.hidden &&
			!askHold &&
			(myPhase() === "focus" || (!!S.due && Shared.left() < 600e3)) &&
			(P.awake !== false || !!P.strict);
	async function sync() {
		if (!can) return;
		if (!want()) {
			if (lock) {
				const l = lock;
				lock = null;
				l.release().catch(() => {});
			}
			return;
		}
		if (lock || busy || Date.now() - failAt < 30e3) return;
		busy = true;
		try {
			const l = await navigator.wakeLock.request("screen");
			lock = l;
			l.addEventListener("release", () => {
				if (lock === l) {
					lock = null;
					relAt = Date.now();
				}
			});
		} catch (e) {
			failAt = Date.now();
		}
		busy = false;
		if (lock && !want()) sync();
	}
	/* held now, or taken away by the browser within the last second (hiding the page lets go of it, and which of the two events comes first is not fixed) */
	return {can, sync, held: () => !!lock || Date.now() - relAt < 1000};
})();
