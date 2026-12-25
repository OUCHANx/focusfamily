/* Today's goal on the screen: ring, stamp, calendar. */
/* ---- links: written by tools/fmt.mjs ---- */
import "./quests.js";
import {I18N} from "./words.js";
import {$, esc} from "./base.js";
import {P, saveP, t} from "./prefs.js";
import {Day, days} from "./records.js";
import {S} from "./clock.js";
import {hmFmt} from "./places.js";
import {timerVis} from "./panel.js";
import {Circle} from "./circle.js";
import {drawLogTop, renderLog, setLogD, setLogGo, setLogM, setLogT, weekStamps} from "./log.js";
import {drawPlanWeek} from "./plans.js";
import {curView} from "./boot.js";
import * as DAY from "../day.js";
import {icon as ic} from "../icons.js";
import * as UI from "../parts.js";
export {dayTask, weekN, bestText, dayText, dayRing, dayStamp, drawDayRow, weekDots, openCal};
/* ---- end of links ---- */
/* ---------- today's goal on the screen: the ring (chip, row, sheet), the stamp (reward card, calendar), the sheet with the tasks and the week ---------- */
Object.assign(I18N.ja, {
	dyT: "今日の目標",
	dyRow: "{m} / {g}分",
	dyRowDone: "達成しました（{m}分）",
	dyRowOk: "達成！",
	dyRowMin: "（{m}分）",
	dyLeft: "あと{n}",
	dyDone: "今日の目標、達成！",
	dySet: "1日の目標",
	dyWhy: "「{g}」にあわせて決めた時間です。いつでも変えられます。",
	dyWhy0: "はじめは30分です。いつでも変えられます。",
	dyOwn: "自分で決めた時間です。いつでも変えられます。",
	dyPlan: "1週間の計画から決めた時間です。いつでも変えられます。",
	dyEnough: "今日はここまでで、もう十分です。",
	dyNext: "新しい目標は、明日からです。",
	dyTasks: "今日のタスク",
	dyT_one: "1回集中する",
	dyT_goal: "今日の目標まで集中する",
	dyT_subject: "2つめの科目を勉強する",
	dyT_todo: "「今日やること」を1つ終える",
	dyT_review: "きのう難しかった「{s}」を10分おさらいする",
	dyTN: "{n}つ",
	dyTDone: "できました",
	dyTNext: "つぎのごほうびで",
	dyTHand: "手入力を含むので、あかりはつきません",
	dyWeek: "今週",
	dyWeekN: "今週 {n}日",
	dyFresh: "これから",
	dyWeekAria: "今週勉強した日：{d}",
	dyWeekNone: "今週はこれからです",
	dyRest: "1週間に{n}日が目安です。2日は、お休みの日です。",
	dyRestShort: "はじめの週は、{n}日が目安です。お休みの日があっても大丈夫です。",
	dyMet: "今週の目安に、届きました。あとはお休みでも大丈夫です。",
	dyRun: "いま{n}週続けて達成しています。",
	dyWeeks: "これまでに{n}週達成しました。",
	dyBestW: "最高 {n}週続けて",
	dyBestD: "最高 {n}日",
	dyGot: "目標達成",
	calGot: "・目標達成 {n}日",
	lgYest: "きのう {n}",
	lgDays: "勉強した日 {n}日",
	lgDaysS: "勉強 {n}日",
	lgWeekWas: "先週の{d}曜まで {n}",
	lgMonthWas: "{m}月は {n}",
	lgMonthTo: "{m}月{d}日まで {n}",
	lgAll: "この月の記録",
	lgOne: "{d}の記録",
	lgDayN: "{d}日（{w}）",
	lgDayM: "{m}月{d}日（{w}）",
	lgBack: "この月のぜんぶを見る",
	lgMore: "残り{n}件も見る",
	lgNoDay: "この日の記録はありません。",
	lgHand: "手入力",
	lgTouch: "記録を押すと、直したり消したりできます。",
	lgEdit: "{x}。直す・消す",
	lgShare: "科目のわりあい",
	lgHours: "勉強した時間帯",
	lgHour: "{h}時",
	lgTop: "いちばん多いのは、{h}時台です（{n}）。",
	lgHourA: "{h}時台 {n}",
	lgHandNo: "手入力の記録は入っていません。",
	lgNoHours: "タイマーで測ると、ここに出ます。",
	lgFin: "終わったこと",
	lgFinNone: "「今日やること」を終えると、かかった時間がここに残ります。",
	lgPct: "{n}・{p}%",
	recAdd: "記録を足す",
	recEdit: "記録を直す",
	recDay: "勉強した日",
	recMin: "時間（分）",
	recFeel: "どうでしたか？（任意）",
	recDel: "この記録を消す",
	recOk: "この内容にする",
	recWhen: "{d} {h} にタイマーで測った記録です。",
	recCap: "タイマーの記録は、短くだけできます（{n}分まで）。",
	recHand: "手入力の記録は、合計と目標に入ります。あかり、クエスト、友だちとのボードには入りません。",
	recKept: "もらったあかりは、そのままです。",
	recEmin: "時間は1〜{n}分で入れてください。",
	recEday: "今日までの日を選んでください。",
	recEfull: "その日の合計が24時間をこえます。時間か日を直してください。",
	recAdded: "記録を足しました",
	recSaved: "記録を直しました",
	recLost: "この記録は、べつの画面で消されています。",
	recOld: "3日より前の記録です。科目か時間を直すと、友だちとのボードには入らなくなります。",
	recGone: "「{x}」の記録を消しました",
	recBack: "元に戻す",
	recBacked: "元に戻しました",
	dyPaid: "「{x}」ができました。あかり +{n}",
	dyGoalMsg: "今日の目標、達成です。あかり +{n}",
	rwDay: "今日の目標、達成！",
	rwStop: "今日はここまでで、もう十分です。",
	lgAway: "離れた時間 {m}分",
	lgAwayNote:
		"「離れた時間」は、画面が消えていたり、ほかのアプリを見ていたりした時間です。紙で勉強していた時間も入ります。記録やあかりは、へりません。"
});
const dayTask = x => t("dyT_" + (x.id === "more" ? x.kind : x.id), {s: x.subj});
const weekN = r => (r.n > r.need ? r.n : r.n + "/" + r.need);
const bestText = r =>
	r.best ? t("dyBestW", {n: r.best}) : r.bestDays > 1 ? t("dyBestD", {n: r.bestDays}) : "";
/* today in words, for the row and for whoever hears the chip */
const dayText = v =>
	t("dyT") + " " + (v.done ? t("dyRowDone", {m: v.min}) : t("dyRow", {m: v.min, g: v.goal}));
const dayRing = (v, inner = "") =>
	`<svg class="ring${v.done ? " full" : ""}" viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15"/>${v.ratio > 0 ? `<circle class="on" cx="18" cy="18" r="15" pathLength="100" stroke-dasharray="${Math.max(4, v.ratio * 100).toFixed(1)} 100" transform="rotate(-90 18 18)"/>` : ""}${v.done && !inner ? `<path d="M11.5 18.5l4.5 4.5 8.5-9.5"/>` : ""}</svg>${inner}`;
/* the stamp of a reached day: two rings like a stamp of ink; large it carries the word */
const dayStamp = (big, word = "達成") =>
	`<svg class="stamp${big ? " big" : ""}" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="28"/>${big ? `<circle class="in" cx="32" cy="32" r="23"/><text x="32" y="39" text-anchor="middle">${word}</text>` : `<path d="M19 33l10 10 17-21"/>`}</svg>`;
/* the same row in the timer sheet, on top of the places and in 記録; it opens the sheet of the day */
function drawDayRow() {
	const v = Day.now(),
		r = Day.week(),
		html = `${dayRing(v)}<span><b>${esc(t("dyT"))}</b><small>${v.done ? `${esc(t("dyRowOk"))}<i>${esc(t("dyRowMin", {m: v.min}))}</i>` : esc(t("dyRow", {m: v.min, g: v.goal}))}</small></span>${r.n ? `<em>${esc(t("dyWeekN", {n: weekN(r)}))}</em>` : ""}`;
	if (curView === "log") drawLogTop();
	for (const el of document.querySelectorAll(".dayrow[data-day]")) {
		el.hidden = S.phase !== "idle";
		if (el.dataset.h !== html) {
			el.innerHTML = html;
			el.dataset.h = html;
		}
	}
	drawPlanWeek();
}
/* the seven days of this week, Monday to Sunday */
function weekDots(r, id) {
	const wd = t("calWeek").split("|"),
		name = i => wd[(i + 1) % 7],
		on = r.days.flatMap((x, i) => (x.on ? [name(i)] : []));
	return `<div class="dayweek"${id ? ` id="${id}"` : ""} role="img" aria-label="${esc(on.length ? t("dyWeekAria", {d: on.join("・")}) : t("dyWeekNone"))}">${r.days
		.map(
			(x, i) =>
				`<span class="${x.on ? "on" : ""}${x.today ? " today" : ""}"><small>${name(i)}</small><i></i></span>`
		)
		.join("")}</div>`;
}
function renderDay() {
	const v = Day.now(),
		r = Day.week(),
		g = DAY.goalOf(P);
	$("dayRing").innerHTML = UI.ring(
		v.done ? 1 : v.ratio,
		v.done ? dayStamp(true) : `<b>${esc(v.min)}<small>${esc(t("unitMin"))}</small></b>`
	);
	$("dayBig").textContent = v.done ? t("dyDone") : t("dyLeft", {n: hmFmt(v.left)});
	$("daySay").textContent = v.done
		? t("dyEnough") + (days[v.k]?.g && g !== v.goal ? t("dyNext") : "")
		: t(P.goalPlan ? "dyPlan" : P.goalMin ? "dyOwn" : P.goal ? "dyWhy" : "dyWhy0", {
				g: P.goal && t("goal_" + P.goal)
			});
	$("dayMin").value = g;
	$("dayMin").style.setProperty("--at", ((g - DAY.GOAL_FROM) / (DAY.GOAL_TO - DAY.GOAL_FROM)) * 100 + "%");
	$("dayMin").setAttribute("aria-valuetext", hmFmt(g));
	$("dayMinV").textContent = hmFmt(g);
	$("dayLess").disabled = g <= DAY.GOAL_FROM;
	$("dayMore").disabled = g >= DAY.GOAL_TO;
	$("dayTasks").innerHTML = v.tasks
		.map(
			x =>
				`<li class="${x.done ? "ok" : ""}"><i aria-hidden="true"></i><span>${esc(dayTask(x))}${x.done ? `<small>${esc(t(x.hand ? "dyTHand" : x.paid ? "dyTDone" : "dyTNext"))}</small>` : ""}</span>${x.hand ? "" : `<em>${ic("spark", "cur")}+${x.pay}</em>`}</li>`
		)
		.join("");
	$("dayWeek").outerHTML = weekStamps("dayWeek");
	$("dayRest").textContent = r.met
		? t("dyMet")
		: t(r.need < DAY.DAYS ? "dyRestShort" : "dyRest", {n: r.need});
	$("dayBest").textContent = [
		r.run > 1 ? t("dyRun", {n: r.run}) : r.weeks ? t("dyWeeks", {n: r.weeks}) : "",
		r.run > 1 && r.run === r.best ? "" : bestText(r)
	]
		.filter(Boolean)
		.join(" ");
}
function openDay() {
	renderDay();
	$("day").showModal();
}
document.addEventListener("click", e => {
	if (e.target.closest("[data-day]")) openDay();
});
$("day").addEventListener("click", e => {
	if (e.target.closest(".close") || e.target === $("day")) $("day").close();
});
/* done: false while the slider still moves; letting go keeps the goal */
const setGoal = (n, done) => {
	P.goalMin = DAY.goalFit(n);
	delete P.goalPlan;
	delete P.goalWas;
	if (done) {
		saveP();
		Day.touch();
		timerVis();
		drawDayRow();
		Circle.goal();
	}
	renderDay();
};
$("dayMin").oninput = e => setGoal(+e.target.value);
$("dayMin").onchange = e => setGoal(+e.target.value, true);
$("dayLess").onclick = () => setGoal(DAY.goalOf(P) - DAY.GOAL_STEP, true);
$("dayMore").onclick = () => setGoal(DAY.goalOf(P) + DAY.GOAL_STEP, true);
/* カレンダー in その他: the month part of 記録 */
function openCal() {
	setLogM(setLogD(""));
	if (curView === "log") {
		/* the address stays the same, so nobody else draws it */
		setLogT("all");
		renderLog();
	} else setLogGo("all");
	location.hash = "#log";
	setTimeout(() => {
		$("lgMonth").scrollIntoView({block: "start"});
		$("calMon").focus({preventScroll: true});
	}, 60);
}
