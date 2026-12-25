/* The page 受験・テスト. */
/* ---- links: written by tools/fmt.mjs ---- */
import {ExamDay, dayOpts, exSpan, planBars, planWords, scSay, scTitle} from "./plans.js";
import {I18N} from "./words.js";
import {$, dayKey, esc} from "./base.js";
import {P, now, saveP, t, uid} from "./prefs.js";
import {Plan, scores} from "./records.js";
import {S} from "./clock.js";
import {msg} from "./toast.js";
import {EXAM_KINDS, blkName, examBlocks, finish, ownBlocks, ownOf, startExam, startOwn} from "./timer.js";
import {careStop} from "./calm.js";
import {hmFmt, phrases} from "./places.js";
import {exLeft, renderCountdown} from "./panel.js";
import {Ask} from "./safe.js";
import {goExam} from "./people.js";
import {subjRow, wdOf} from "./log.js";
import {icon as ic} from "../icons.js";
import * as UI from "../parts.js";
import * as PLAN from "../plan.js";
export {hbType, renderExam};
/* ---- end of links ---- */
/* ================= exam view ================= */
let hbDay = 1,
	hbPick = goExam /* the kind the student chose; before that the one that fits the goal */,
	hbType = "ct";
$("exN").innerHTML = dayOpts(1);
Object.assign(I18N.ja, {
	exNext: "つぎの試験",
	exAll: "これからの試験",
	exNew: "試験を足す",
	exNewT: "試験の日を入れる",
	exEditT: "試験を直す",
	exOkNew: "この日に決める",
	exOkEdit: "この内容にする",
	exSaved: "試験の日を直しました",
	exAdded: "試験の日を入れました",
	exEditA: "「{x}」を直す・消す",
	exDelB: "この試験を消す",
	exDelT: "「{x}」を消しますか？",
	exDelP: "勉強の記録と点数は、そのまま残ります。",
	exDelGo: "消す",
	exLeftA: "あと",
	exLeftU: "日",
	exRoad: "ここまで{h}、勉強してきました。",
	exSay0: "試験の日を入れると、あと何日かがここと町に出ます。準備の計画も、いっしょに立てられます。",
	exM: "{m}月"
});
/* a leaf of a calendar: the month over the day. The date stands in words beside it */
const leaf = k =>
	`<span class="leaf" aria-hidden="true"><i>${esc(t("exM", {m: +k.slice(5, 7)}))}</i><b>${+k.slice(8)}</b><small>${esc(wdOf(k))}</small></span>`;
/* the sheet of one exam: new or to correct */
const ExamSheet = {
	id: "",
	open(id) {
		const e = P.exams.find(x => x.id === id);
		this.id = e ? id : "";
		$("examT").textContent = t(e ? "exEditT" : "exNewT");
		$("b-addEx").textContent = t(e ? "exOkEdit" : "exOkNew");
		$("exName").value = e?.name || "";
		$("exDate").value = e?.date || "";
		$("exN").value = e ? PLAN.daysOf(e) : 1;
		$("exmsg").textContent = "";
		$("exDel").hidden = !e;
		$("examD").showModal();
	},
	async drop(id) {
		const e = P.exams.find(x => x.id === id);
		if (!e || !(await Ask.yes(t("exDelT", {x: e.name}), t("exDelP"), t("exDelGo")))) return;
		P.exams = P.exams.filter(x => x.id !== id);
		saveP();
		$("examD").close();
		$("exDay").close();
		renderExam();
		renderCountdown();
	}
};
$("examD").onclick = e => {
	if (e.target === $("examD") || e.target.closest(".close")) $("examD").close();
};
$("exDel").onclick = () => ExamSheet.drop(ExamSheet.id);
$("exDayB").addEventListener("click", e => {
	const id = e.target.closest("[data-del]")?.dataset.del;
	if (id) ExamSheet.drop(id);
});
function renderOwn() {
	const o = ownOf(hbType),
		opts = [...new Set([...P.subjects.map(x => x.name), ...o.rows.map(r => r.s)])],
		mins = [30, 40, 45, 50, 60, 70, 75, 80, 90, 100, 110, 120, 150];
	$("hbOwn").innerHTML =
		`<p class="note">${esc(t("ownHelp"))}</p>` +
		o.rows
			.map(
				(r, i) =>
					`<div class="own-r"><span>${i + 1}</span><select data-os="${i}" aria-label="${esc(t("ownSubj", {n: i + 1}))}">${opts.map(x => `<option ${x === r.s ? "selected" : ""}>${esc(x)}</option>`).join("")}</select><select data-om="${i}" aria-label="${esc(t("ownMin", {n: i + 1}))}">${[
						...new Set([...mins, r.min])
					]
						.sort((a, b) => a - b)
						.map(
							m =>
								`<option value="${esc(m)}" ${m === r.min ? "selected" : ""}>${esc(m)}${esc(t("unitMin"))}</option>`
						)
						.join(
							""
						)}</select><button type="button" class="td-x" data-ox="${i}" aria-label="${esc(t("ownDel", {n: i + 1}))}" ${o.rows.length < 2 && hbType !== "shikaku" ? "disabled" : ""}>✕</button></div>`
			)
			.join("") +
		`<div class="own-r"><span></span><label for="ownBrk">${esc(t("ownBrk"))}</label><select id="ownBrk">${[5, 10, 15, 20, 30, 60].map(m => `<option value="${m}" ${m === o.brk ? "selected" : ""}>${m}${esc(t("unitMin"))}</option>`).join("")}</select></div>` +
		(o.rows.length < 7 ? `<button type="button" class="btn" id="ownAdd">${esc(t("ownAdd"))}</button>` : "");
}
const ownEdit = f => {
	const o = JSON.parse(JSON.stringify(ownOf(hbType)));
	f(o);
	P.own = {...(P.own || {}), [hbType]: o};
	saveP();
	renderExam();
};
$("hbType").onclick = e => {
	const b = e.target.closest("[data-t]");
	if (b) {
		hbPick = b.dataset.t;
		renderExam();
	}
};
$("hbOwn").onchange = e => {
	const a = e.target;
	if (a.dataset.os) ownEdit(o => (o.rows[+a.dataset.os].s = a.value));
	else if (a.dataset.om) ownEdit(o => (o.rows[+a.dataset.om].min = +a.value));
	else if (a.id === "ownBrk") ownEdit(o => (o.brk = +a.value));
};
$("hbOwn").onclick = e => {
	const x = e.target.closest("[data-ox]");
	if (x) ownEdit(o => o.rows.splice(+x.dataset.ox, 1));
	else if (e.target.closest("#ownAdd"))
		ownEdit(o => o.rows.push({s: P.subjects[0]?.name || "国語", min: 50}));
};
function renderExam() {
	hbType =
		hbPick ||
		{teiki: "teiki", shikaku: "shikaku", juken: P.planKind === "high" ? "high" : "ct"}[P.goal] ||
		"ct";
	$("hbType").innerHTML = EXAM_KINDS.map(
		k =>
			`<button type="button" class="u-chip" data-t="${k}" aria-pressed="${hbType === k}">${esc(t("own_" + k))}</button>`
	).join("");
	{
		const own = hbType !== "ct";
		$("hbOwn").hidden = !own;
		$("hbDay").hidden = $("hbTwoRow").hidden = $("hbShortRow").hidden = $("hbNote").hidden = own;
		if (own) renderOwn();
		else $("hbOwn").innerHTML = "";
	}
	$("hbHigh").hidden = hbType !== "high";
	const k = dayKey(now()),
		up = PLAN.coming(P.exams, k),
		over = PLAN.past(P.exams, k),
		e0 = up[0],
		min0 = e0 ? ExamDay.road(e0).min : 0,
		add =
			up.length < PLAN.EXAMS
				? UI.row({ic: "calendar", tone: "sun", title: t("exNew"), at: 'data-ex=""'})
				: "";
	$("exams").innerHTML = e0
		? `<div class="u-hero exhero">${leaf(e0.date)}<div class="u-txt"><small>${esc(t("exNext"))}</small><h2>${esc(e0.name)}</h2>${exLeft(e0) ? `<p class="u-big"><span>${esc(t("exLeftA"))}</span>${exLeft(e0)}<span>${esc(t("exLeftU"))}</span></p>` : `<p class="u-big exnow">${esc(t("exNow"))}</p>`}<p>${esc(exSpan(e0, true))}</p></div><button type="button" class="u-round" data-ex="${esc(e0.id)}" aria-label="${esc(t("exEditA", {x: e0.name}))}">${ic("pencil")}</button>${min0 >= 30 ? `<p class="exroad">${ic("spark")}<span>${phrases(t("exRoad", {h: hmFmt(min0)}))}</span></p>` : ""}</div><div class="u-rows exlist">${up
				.slice(1)
				.map(
					e =>
						`<button type="button" class="u-row" data-ex="${esc(e.id)}" aria-label="${esc([e.name, exSpan(e), exLeft(e) ? t("nvDays", {n: exLeft(e)}) : t("exNow"), t("exEditA", {x: e.name})].join(" "))}">${leaf(e.date)}<span class="u-txt"><b>${esc(e.name)}</b><small>${esc(exSpan(e))}</small></span><span class="u-val">${esc(exLeft(e) ? t("nvDays", {n: exLeft(e)}) : t("exNow"))}</span></button>`
				)
				.join("")}${add}</div>`
		: `<div class="card exnone">${UI.say(t("exSay0"), {mood: "wave"})}<button type="button" class="btn main" data-ex="">${esc(t("exNewT"))}</button></div>`;
	$("b-honban").classList.toggle("main", !!e0);
	$("exPast").hidden = !over.length;
	$("examsOver").innerHTML = over
		.map(
			e =>
				`<button type="button" class="u-row" data-keep="${esc(e.id)}" aria-label="${esc(t("exSee", {x: e.name}))}">${UI.tile("medal", "mint")}<span class="u-txt"><b>${esc(e.name)}</b><small>${esc(exSpan(e))}</small></span><span class="u-val">${esc(hmFmt(ExamDay.road(e).min))}</span><i class="u-go"></i></button>`
		)
		.join("");
	/* the plan: today's subjects and the bars of the week */
	const on = Plan.on(),
		td = on ? Plan.today() : [],
		week = on ? Plan.week().filter(r => r.goal) : [];
	$("exPlanN").hidden = on;
	$("exToday").hidden = !on;
	$("exToday").textContent = on ? (td.length ? t("wpToday", {x: Plan.say(td)}) : t("wpTodayOk")) : "";
	$("exPlan").innerHTML = planBars(week);
	planWords();
	const z = PLAN.list(scores)[0];
	/* the newest test: how much of each subject was right, as bars */
	$("exScore").innerHTML = z
		? `<p class="scup">${esc(t("scLast", {x: scTitle(z)}))}</p>` +
			Object.entries(z.r)
				.map(([s, [p, f]]) =>
					subjRow(s, P.subjects.find(x => x.name === s)?.cat || "other", scSay({p, f}), f ? p / f : null)
				)
				.join("")
		: `<p class="note">${esc(t("scNone"))}</p>`;
	$("exScGo").hidden = !z;
	$("hbDay").innerHTML = [1, 2]
		.map(
			d =>
				`<button type="button" role="tab" data-d="${d}" aria-selected="${hbDay === d}">${esc(t("day", {n: d}))}</button>`
		)
		.join("");
	$("hbTwoL").textContent = t(hbDay === 1 ? "two1" : "two2");
	let tm = 9 * 60 + 30 + ($("hbTwo").checked ? 0 : 70);
	const hm = m => String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
	if (hbType !== "ct") {
		$("b-honban").disabled = !ownOf(hbType).rows.length;
		$("hbTable").innerHTML =
			ownBlocks(hbType)
				.map(
					b =>
						`<tr class="${b.brk ? "brk" : ""}"><td>${esc(blkName(b))}</td><td>${esc(b.min)}${esc(t("unitMin"))}</td></tr>`
				)
				.join("") || `<tr><td>${esc(t("hbBlank"))}</td></tr>`;
		return;
	}
	$("b-honban").disabled = false;
	$("hbTable").innerHTML = examBlocks(hbDay, $("hbTwo").checked, $("hbShort").checked)
		.map(b => {
			const r = `<tr class="${b.brk ? "brk" : ""}"><td>${esc(t(b.k)).replace("（", "<wbr>（")}</td><td>${$("hbShort").checked ? "" : `<small>${hm(tm)}–${hm(tm + b.min)}</small>`}${b.min}${esc(t("unitMin"))}</td></tr>`;
			tm += b.min;
			return r;
		})
		.join("");
}
$("hbDay").onclick = e => {
	const b = e.target.closest("button");
	if (!b) return;
	hbDay = +b.dataset.d;
	renderExam();
};
$("hbTwo").onchange = renderExam;
$("hbShort").onchange = renderExam;
$("b-honban").onclick = () => {
	if (S.phase !== "idle") finish(false);
	if (hbType !== "ct") return startOwn(hbType);
	startExam(hbDay, $("hbTwo").checked, $("hbShort").checked);
};
$("examF").onsubmit = ev => {
	ev.preventDefault();
	if (careStop($("exName"))) return;
	const was = P.exams.find(x => x.id === ExamSheet.id),
		name = $("exName").value.trim().slice(0, 24),
		date = $("exDate").value,
		n = +$("exN").value,
		k = dayKey(now()),
		no = (say, el) => {
			$("exmsg").textContent = say;
			el?.focus();
		};
	if (!name || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return no(t("exBad"), name ? $("exDate") : $("exName"));
	if (PLAN.stateOf({name, date, n}, k) === "over") return no(t("edPast"), $("exDate"));
	if (!was && PLAN.coming(P.exams, k).length >= PLAN.EXAMS) return no(t("exMax"));
	if (was) Object.assign(was, {name, date, n});
	else P.exams.push({id: uid(), name, date, n});
	saveP();
	$("examD").close();
	msg(was ? "exSaved" : "exAdded");
	renderExam();
	renderCountdown();
};
$("exName").onchange = () => {
	if ($("exN").value === "1") $("exN").value = PLAN.daysOf({name: $("exName").value});
};
$("exams").onclick = e => {
	const b = e.target.closest("[data-ex]");
	if (b) ExamSheet.open(b.dataset.ex);
};
$("examsOver").onclick = e => {
	const b = e.target.closest("[data-keep]");
	if (b) ExamDay.again(P.exams.find(x => x.id === b.dataset.keep));
};
