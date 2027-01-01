/* The weekly plan, the day of the exam and the scores on the screen. */
/* ---- links: written by tools/fmt.mjs ---- */
import {dayName, renderLog, setLogGo, subjCol, subjRow} from "./log.js";
import {I18N} from "./words.js";
import {$, dayKey, esc} from "./base.js";
import {store} from "./store.js";
import {P, now, saveP, setP, subjOf, t, uid} from "./prefs.js";
import {Day, Plan, scores} from "./records.js";
import {S} from "./clock.js";
import {msg} from "./toast.js";
import {EXAM_KINDS, ownOf} from "./timer.js";
import {renderTodo} from "./todo.js";
import {memoHint} from "./timerview.js";
import {careStop} from "./calm.js";
import {hmFmt} from "./places.js";
import {daysTo, exLeft, nextExam, renderCountdown, timerVis} from "./panel.js";
import {drawDayRow} from "./today.js";
import {spirit} from "./reward.js";
import {renderSubjSelect} from "./profile.js";
import {renderExam} from "./exam.js";
import {renderPrefs} from "./settings.js";
import {Hello} from "./hello.js";
import {curView} from "./boot.js";
import * as DAY from "../day.js";
import * as UI from "../parts.js";
import * as PLAN from "../plan.js";
export {exSpan, dayOpts, planBars, planWords, drawPlanWeek, PlanSheet, ExamDay, scSay, scTitle, renderScores,
	ScoreSheet};
/* ---- end of links ---- */
/* ================= the plan, the exam day, the scores on the screen (rules: js/plan.js; what is saved: Plan, scores) ================= */
Object.assign(I18N.ja, {
	wpT: "1週間の計画",
	wpKind: "なにのための勉強ですか？",
	wpKindN: "選ぶと、科目と時間のめやすが入ります。あとから直せます。",
	wpK_uni: "大学受験",
	wpK_high: "高校受験",
	wpK_teiki: "定期テスト",
	wpK_shikaku: "資格・検定",
	exDays: "試験の日数",
	exDaysN: "{n}日",
	wpHours: "1週間に勉強する時間",
	wpNone: "なし",
	wpLess: "{s}を30分減らす",
	wpMore: "{s}を30分増やす",
	wpGoal: "1日ぶんを「今日の目標」にする",
	wpSum: "1日 {d}（週{n}日）",
	wpSum0: "科目の時間を決めると、1日ぶんの時間がここに出ます。",
	wpRoad: "試験までの{w}週間で、あわせて約{h}時間です。",
	wpMuch: "1日が長めです。休む時間も、とっておきましょう。",
	wpOk: "この計画にする",
	wpOff: "計画を出さない",
	wpOffN: "計画を出さないようにしました。決めた時間は残っています。",
	wpMake: "計画を作る",
	wpEdit: "計画を直す",
	wpWhy: "科目ごとに1週間の時間を決めると、今日の目標と、今日やる科目が出ます。",
	wpNeed: "科目の時間か、試験の日を入れてください。",
	wpDup: "その科目は、もうあります。",
	wpSaved: "計画を決めました。今日の科目は「今日やること」に出ます。",
	wpExam: "試験の日を入れました。",
	wpOf: "{m} / {g}",
	wpToday: "今日は {x}",
	wpTodayOk: "今週の計画は、もうできています。",
	wpWeekA: "今週の計画：{x}",
	wpTd: "今週の計画から",
	wpTdLeft: "計画から・あと{n}",
	wpTdOk: "できました",
	wpTdX: "「{s}」を今日は出さない",
	exPast: "終わった試験",
	exDelA: "「{x}」を削除",
	exSee: "「{x}」の記念カードを見る",
	exNow: "今日が本番",
	hbHigh: "時間と順番は、都道府県や学校でちがいます。受ける学校の案内を見て、直してください。",
	hbBlank: "科目と時間を足すと、ここに時間割が出ます。",
	xdT: "今日は「{x}」の日です",
	xdTn: "「{x}」{i}日目です",
	xdGo: "がんばってきてください。",
	xdRoad: "ここまで、{h}勉強してきました。",
	xdOk: "いってきます",
	xaT: "おつかれさまでした",
	xaRoad: "{d}から、あわせて",
	xaDays: "勉強した日 {n}日",
	xaNext: "つぎの目標は？",
	xaN_exam: "つぎの試験",
	xaN_teiki: "定期テスト",
	xaN_read: "読書",
	xaN_rest: "すこし休む",
	xaMore: "つぎは「{x}」まで、あと{n}日です。",
	xaClose: "閉じる",
	xaOn: "まだ続いています",
	xaOnN: "試験の日を1日のばしました。明日もがんばってきてください。",
	xaKeep: "このカードは「受験・テスト」に残ります。",
	xaRead: "目標を「読書」にしました。",
	xaRest: "ゆっくり休んでください。",
	scH: "テストの点数",
	scAdd: "点数を書く",
	scEdit: "点数を直す",
	scGo: "点数の移りかわり",
	scKind: "なにの点数ですか？",
	scName: "テストの名前（任意）",
	scDate: "受けた日",
	scFill: "書きたい科目だけで大丈夫です。",
	scP: "{s}の点数",
	scF: "{s}の満点",
	scOf: "点／",
	scFull: "点満点",
	scOk: "点数を残す",
	scDel: "この点数を消す",
	scOnly: "点数は、この{dev}の中だけに残ります。ほかの人には見えません。",
	scNone: "模試やテストの点数を科目ごとに書くと、移りかわりが線で見られます。",
	scNeed: "点数を1つ以上入れてください。",
	scBad: "「{s}」の点数を直してください。0から満点までの数です。",
	scDay: "今日までの日を選んでください。",
	scSaved: "点数を残しました",
	scGone: "「{x}」の点数を消しました",
	scPt: "{p}点",
	scPtF: "{p}/{f}点",
	scWas: "前は{x}",
	scSum: "合計 {p}/{f}",
	scNext: "つぎの試験：{x} あと{n}日",
	scNow: "つぎの試験：{x} 今日が本番",
	scLast: "いちばん新しい点数：{x}",
	scRow: "{x}。直す・消す",
	scMoreB: "残り{n}件も見る",
	rwScore: "点数を書いておく"
});
const dayFull = k =>
	new Intl.DateTimeFormat(P.lang, {year: "numeric", month: "long", day: "numeric"}).format(
		new Date(k + "T00:00:00")
	);
/* near: the year is left out where the days that are left stand beside it */
const exSpan = (e, near) => {
	const df = new Intl.DateTimeFormat(P.lang, {
			year: near && exLeft(e) < 300 ? undefined : "numeric",
			month: "long",
			day: "numeric",
			weekday: "short"
		}),
		to = PLAN.lastDay(e);
	/* a line may break before 〜, never before the day of the week */
	return (
		df.format(new Date(e.date + "T00:00:00")) +
		(to > e.date ? "\u200b〜" + dayName(to, to.slice(0, 7) !== e.date.slice(0, 7)) : "")
	)
		.replace(/\((.)\)/, "（$1）")
		.replace(/日（/g, "日\u2060（");
};
const dayOpts = n =>
	[...Array(PLAN.LONGEST)]
		.map(
			(_, i) =>
				`<option value="${i + 1}"${i + 1 === n ? " selected" : ""}>${esc(t("exDaysN", {n: i + 1}))}</option>`
		)
		.join("");
/* the bars of a week. With a plan each bar is the share of its time, and what was studied besides has only its minutes: two scales in one list mislead. Without a plan the longest one is the measure */
function planBars(rows) {
	const plan = rows.some(r => r.goal),
		mx = Math.max(1, ...rows.map(r => r.min));
	return rows
		.map(r =>
			subjRow(
				r.name,
				r.cat,
				r.goal ? t("wpOf", {m: hmFmt(r.min), g: hmFmt(r.goal)}) : hmFmt(r.min),
				r.goal ? r.min / r.goal : plan ? null : r.min / mx
			)
		)
		.join("");
}
/* every button that opens the plan says whether there is one */
const planWords = () => {
	for (const b of document.querySelectorAll("[data-plan-word]"))
		b.textContent = t(P.subjects.some(s => s.goal > 0) ? "wpEdit" : "wpMake");
};
/* the same bars, small, in the timer sheet: four subjects at most, those of today first */
function drawPlanWeek() {
	const el = $("plWk"),
		on = S.phase === "idle" && Plan.on();
	el.hidden = !on;
	$("setup").classList.toggle("planned", on);
	if (!on) return;
	const now3 = Plan.today().map(r => r.id),
		at = r => (now3.includes(r.id) ? now3.indexOf(r.id) : 9),
		rows = Plan.week()
			.filter(r => r.goal)
			.sort((a, b) => at(a) - at(b)),
		html = rows
			.slice(0, 4)
			.map(
				r =>
					`<span><b>${esc(r.name)}</b><i><i style="width:${(Math.min(1, r.min / r.goal) * 100).toFixed(0)}%"></i></i></span>`
			)
			.join("");
	if (el.dataset.h === html) return;
	el.dataset.h = html;
	el.innerHTML = html;
	el.setAttribute(
		"aria-label",
		t("wpWeekA", {x: rows.map(r => r.name + " " + t("wpOf", {m: hmFmt(r.min), g: hmFmt(r.goal)})).join("、")})
	);
}
/* everything that shows the plan or an exam */
function planDrawn() {
	renderTodo();
	drawDayRow();
	renderCountdown();
	timerVis();
	if (curView === "log") renderLog();
	if (curView === "exam") renderExam();
	if (curView === "prefs") renderPrefs();
}
/* the sheet 1週間の計画: the exam, the subjects and their hours in one place. Nothing is kept before 「この計画にする」 */
const PlanSheet = {
	rows: [],
	kind: "",
	tapped: false /* the kind was chosen in this opening of the sheet */,
	exam: null,
	/* o: {kind: begin with this template, fresh: a new exam, not the one that is already there} */
	open(o = {}) {
		const has = P.subjects.some(s => s.goal > 0);
		this.exam = o.fresh ? null : nextExam() || null;
		this.tapped = !!o.kind;
		this.kind = o.kind || P.planKind || {teiki: "teiki", shikaku: "shikaku"}[P.goal] || "";
		this.rows = P.subjects.map(s => ({id: s.id, name: s.name, cat: s.cat, min: +s.goal || 0}));
		if (this.kind && (o.kind || !has)) this.lay();
		$("plName").value = this.exam?.name || "";
		$("plDate").value = this.exam?.date || "";
		$("plDate").min = this.exam ? "" : dayKey(now());
		$("plDays").innerHTML = dayOpts(this.exam ? PLAN.daysOf(this.exam) : 1);
		$("plGoal").checked = !P.goalMin || !!P.goalPlan;
		$("plOff").hidden = !Plan.on();
		$("plSj").value = $("plMsg").textContent = "";
		this.draw();
		$("planD").showModal();
		$("planD").scrollTop = 0;
	},
	/* the template over the subjects: those with time come first */
	lay() {
		const a = PLAN.lay(this.kind, this.rows);
		this.rows = [...a.filter(r => r.min), ...a.filter(r => !r.min)];
	},
	draw() {
		const f = document.activeElement?.closest?.("#planD [data-pl],#planD [data-pk]"),
			back =
				f &&
				(f.dataset.pk
					? `[data-pk="${f.dataset.pk}"]`
					: `[data-pl="${f.dataset.pl}"][data-d="${f.dataset.d}"]`);
		$("plKinds").innerHTML = Object.keys(PLAN.KINDS)
			.map(
				k =>
					`<button type="button" data-pk="${k}" aria-pressed="${k === this.kind}">${esc(t("wpK_" + k))}</button>`
			)
			.join("");
		$("plRows").innerHTML = this.rows
			.map(
				(r, i) =>
					`<li><span class="nm"><i style="background:${subjCol(r.cat, r.name)}"></i>${esc(r.name)}</span><button type="button" class="u-round" data-pl="${i}" data-d="-1" aria-label="${esc(t("wpLess", {s: r.name}))}"${r.min ? "" : " disabled"}>−</button><output${r.min ? "" : ' class="no"'}>${esc(r.min ? hmFmt(r.min) : t("wpNone"))}</output><button type="button" class="u-round" data-pl="${i}" data-d="1" aria-label="${esc(t("wpMore", {s: r.name}))}">＋</button></li>`
			)
			.join("");
		if (back)
			(
				$("planD").querySelector(back + ":not(:disabled)") ||
				$("planD").querySelector(`[data-pl="${f.dataset.pl}"][data-d="1"]`)
			)?.focus();
		this.sum();
	},
	sum() {
		const n = PLAN.total(this.rows),
			d = PLAN.perDay(n),
			k = $("plDate").value,
			w = k ? Math.floor(daysTo(k) / 7) : 0;
		$("plSum").innerHTML = n
			? `<b>${esc(hmFmt(n))}</b><span>${esc(t("wpSum", {d: hmFmt(d), n: PLAN.DAYS}))}</span>${d >= 360 ? `<span>${esc(t("wpMuch"))}</span>` : w >= 2 && w <= 104 ? `<span>${esc(t("wpRoad", {w, h: Math.round((w * n) / 60)}))}</span>` : ""}`
			: `<span>${esc(t("wpSum0"))}</span>`;
		$("plGoal").closest(".row").hidden = !n;
	},
	/* false: the sheet stays open and says why */
	add() {
		const el = $("plSj"),
			name = el.value.trim();
		if (!name) return true;
		if (careStop(el)) return false;
		if (this.rows.some(r => r.name === name)) {
			$("plMsg").textContent = t("wpDup");
			el.focus();
			return false;
		}
		this.rows.unshift({name, cat: "other", min: 60, own: 1});
		el.value = $("plMsg").textContent = "";
		this.draw();
		return true;
	},
	/* the kind of the exam in the sheet. The plan may be for the university while the next exam is a school test: an exam keeps what it is, and its name knows it better than the plan */
	kindFor(e, name) {
		if (e && e.name === name && !this.tapped) return e.k;
		return PLAN.kindOf({name}) || (e?.k && !this.tapped ? e.k : this.kind);
	},
	save() {
		const err = (k, id) => {
			$("plMsg").textContent = t(k);
			$(id).focus();
		};
		/* a name that was typed but not added yet belongs to the plan */
		if (!this.add() || careStop($("plName"))) return;
		const name = $("plName").value.trim().slice(0, 24),
			date = $("plDate").value,
			n = +$("plDays").value,
			total = PLAN.total(this.rows),
			e = this.exam && P.exams.find(x => x.id === this.exam.id);
		if (date ? !/^\d{4}-\d{2}-\d{2}$/.test(date) : name) return err("edNeedDate", "plDate");
		if (!date && !total && !e) return err("wpNeed", "plDate");
		if (date && PLAN.stateOf({date, name, n}, dayKey(now())) === "over") return err("edPast", "plDate");
		if (date && !e && PLAN.coming(P.exams, dayKey(now())).length >= PLAN.EXAMS) return err("exMax", "plDate");
		if (date) {
			const x = {name: name || t(this.kind ? "wpK_" + this.kind : "goal_juken"), date, n},
				k = this.kindFor(e, x.name);
			if (k) x.k = k;
			if (e) Object.assign(e, x);
			else P.exams.push({id: uid(), ...x});
		} else if (e) setP({exams: P.exams.filter(x => x.id !== e.id)});
		for (const r of this.rows) {
			const s = subjOf(r.id);
			if (s) s.goal = r.min;
			else if (r.min || r.own) P.subjects.push({id: uid(), name: r.name, cat: r.cat, goal: r.min});
		}
		if (this.kind) setP({planKind: this.kind});
		setP({planOff: undefined, planX: undefined});
		if ($("plGoal").checked && total) {
			if (!P.goalPlan && P.goalMin) setP({goalWas: P.goalMin});
			setP({goalPlan: 1});
		} else if (total && P.goalWas) Plan.leave();
		else if (total) setP({goalPlan: undefined});
		Plan.follow();
		renderSubjSelect();
		$("planD").close();
		Day.touch();
		planDrawn();
		msg(total ? "wpSaved" : "wpExam");
	}
};
document.addEventListener("click", e => {
	if (e.target.closest("[data-plan]")) PlanSheet.open();
	else if (e.target.closest("[data-score]")) ScoreSheet.open();
});
for (const id of ["planD", "scoreD", "exDay"])
	$(id).addEventListener("click", e => {
		if (e.target.closest(".close") || e.target === $(id)) $(id).close();
	});
$("plKinds").onclick = e => {
	const k = e.target.closest("[data-pk]")?.dataset.pk;
	if (!k) return;
	PlanSheet.kind = k;
	PlanSheet.tapped = true;
	PlanSheet.lay();
	$("plMsg").textContent = "";
	PlanSheet.draw();
};
$("plRows").onclick = e => {
	const b = e.target.closest("[data-pl]");
	if (!b) return;
	const r = PlanSheet.rows[+b.dataset.pl];
	r.min = Math.max(
		0,
		Math.min(
			PLAN.MOST,
			(b.dataset.d > 0 ? Math.floor(r.min / PLAN.STEP) + 1 : Math.ceil(r.min / PLAN.STEP) - 1) * PLAN.STEP
		)
	);
	PlanSheet.draw();
};
$("plDate").oninput = () => {
	$("plMsg").textContent = "";
	PlanSheet.sum();
};
$("plName").onchange = () => {
	/* the Common Test has two days */
	if (!PlanSheet.exam && $("plDays").value === "1")
		$("plDays").value = PLAN.daysOf({name: $("plName").value});
};
$("plAdd").onclick = () => {
	if (PlanSheet.add()) $("plSj").focus({preventScroll: true});
};
$("plSj").onkeydown = e => {
	if (e.key !== "Enter" || e.isComposing) return;
	e.preventDefault();
	PlanSheet.add();
};
$("planF").onsubmit = e => {
	e.preventDefault();
	PlanSheet.save();
};
$("plOff").onclick = () => {
	Plan.away();
	$("planD").close();
	planDrawn();
	msg("wpOffN");
};
/* ---------- the exam day: one card in the morning, and on the day after one with everything that was studied for it, and the question for the next goal ---------- */
const ExamDay = {
	card: null,
	/* exams of one day share one card; the longest of their roads holds the others */
	road: (...es) =>
		es.map(e => PLAN.road(e, P.exams, Day.tally(), dayKey(now()))).reduce((a, b) => (b.min > a.min ? b : a)),
	/* what stays of an exam (or of several on the same day): name, days, hours */
	keep(e, ...more) {
		const r = this.road(e, ...more),
			h = Math.floor(r.min / 60);
		return `<div class="keep">${UI.stamp("完走", 1)}${spirit()}${[e, ...more].map(x => `<p class="kn">${esc(x.name)}</p>`).join("")}<p class="kd">${esc(dayFull(e.date))}</p>${r.min >= 1 ? `<p class="kd">${esc(t("xaRoad", {d: dayFull(r.from)}))}</p><p class="kh">${h ? `<b>${h}</b>${esc(t("unitH"))}` : ""}${r.min % 60 || !h ? `<b>${r.min % 60}</b>${esc(t("unitMin"))}` : ""}</p><p class="kd">${esc(t("xaDays", {n: r.days}))}</p>` : ""}</div>`;
	},
	show() {
		if (!P.exams.length || !Hello.free()) return false;
		const c = PLAN.cardOf(P.exams, dayKey(now()), new Date(now()).getHours());
		if (!c) return false;
		this.card = c;
		const go = (id, k, main) =>
			`<button type="button" class="btn${main ? " main" : ""}" data-xd="${id}">${esc(t(k))}</button>`;
		if (c.k === "day") {
			for (const e of c.es) e.seen = dayKey(now());
			const r = this.road(...c.es);
			$("exDayT").textContent = t("xdGo");
			$("exDayB").innerHTML =
				`<div class="xdtop">${spirit()}<div><p class="kn">${esc(c.i > 1 && !c.es[1] ? t("xdTn", {x: c.e.name, i: c.i}) : t("xdT", {x: c.es.map(e => e.name).join("」と「")}))}</p>${r.min >= 60 ? `<p>${esc(t("xdRoad", {h: hmFmt(r.min)}))}</p>` : ""}</div></div><div class="acts">${go("ok", "xdOk", 1)}</div>`;
		} else {
			const nx = nextExam();
			$("exDayT").textContent = t("xaT");
			$("exDayB").innerHTML =
				this.keep(...c.es) +
				(nx
					? `<p class="xanext">${esc(t("xaMore", {x: nx.name, n: exLeft(nx)}))}</p><div class="acts">${go("ok", "xaClose")}</div>`
					: `<h3>${esc(t("xaNext"))}</h3><div class="acts xaacts">${["exam", "teiki", "read", "rest"].map(k => go(k, "xaN_" + k)).join("")}</div>`) +
				(!c.es[1] && PLAN.daysOf(c.e) < PLAN.LONGEST && PLAN.lastDay(c.e) === DAY.shift(dayKey(now()), -1)
					? `<button type="button" class="link" data-xd="on">${esc(t("xaOn"))}</button>`
					: "") +
				`<p class="note">${esc(t("xaKeep"))}</p>`;
		}
		/* one card a day: おかえりなさい does not follow. This keeps e.seen, too */
		setP({helloD: P.helloD > dayKey(now()) ? P.helloD : dayKey(now())});
		$("exDay").showModal();
		return true;
	},
	/* the same card later, from the list of the exams that are over */
	again(e) {
		this.card = null;
		$("exDayT").textContent = t("xaT");
		$("exDayB").innerHTML =
			this.keep(e) +
			`<div class="acts"><button type="button" class="btn quiet" data-del="${esc(e.id)}">${esc(t("exDelB"))}</button></div>`;
		$("exDay").showModal();
	},
	answer(k) {
		/* another tab may have written the list anew while the card was open */
		const e = P.exams.find(x => x.id === this.card?.e.id);
		if (k === "on" && e) {
			e.n = PLAN.daysOf(e) + 1;
			this.card = null;
			saveP();
			msg("xaOnN");
		}
		$("exDay").close();
		if (k === "exam") PlanSheet.open({fresh: 1});
		if (k === "teiki") {
			setP({goal: "teiki"});
			PlanSheet.open({fresh: 1, kind: "teiki"});
		}
		if (k === "read" || k === "rest") {
			if (k === "read") {
				setP({goal: "read"});
				const b = P.subjects.find(s => s.name === "読書");
				if (b) setP({curSubj: b.id});
				renderSubjSelect();
				memoHint();
			}
			/* the plan was for the exam that is over */
			Plan.away();
			msg(k === "read" ? "xaRead" : "xaRest");
		}
		planDrawn();
	}
};
$("exDayB").onclick = e => {
	const k = e.target.closest("[data-xd]")?.dataset.xd;
	if (k) ExamDay.answer(k);
};
/* closed in any way: seen, and the question is asked once for every exam that is over by now */
$("exDay").addEventListener("close", () => {
	const c = ExamDay.card;
	ExamDay.card = null;
	if (c?.k !== "after") return;
	for (const e of P.exams) if (c.all.includes(e.id)) e.over = 1;
	saveP();
});
/* ---------- scores: written after a mock or a test, only for the student ---------- */
let scKind = "",
	scAll = false,
	scUndo = null; /* {id, x, tm}: deleted a moment ago */
const scSay = ({p, f}) => (f ? t("scPtF", {p, f}) : t("scPt", {p}));
const scTitle = x => x.n || t("own_" + x.k);
/* one quiet line: each test one step further, the height is the share of the full marks */
function scLine(at, col) {
	const a = at.filter(x => x.pct != null).slice(-8);
	if (a.length < 2) return "";
	const xy = a.map((x, i) =>
		[6 + (i * 108) / (a.length - 1), 30 - (x.pct / 100) * 26].map(n => n.toFixed(1))
	);
	return `<svg class="scl" viewBox="0 0 120 34" aria-hidden="true" style="--c:${col}"><path d="M2 32H118"/><polyline points="${xy.map(p => p.join()).join(" ")}"/>${xy.map((p, i) => `<circle cx="${p[0]}" cy="${p[1]}" r="${i === xy.length - 1 ? 4 : 2.5}"/>`).join("")}</svg>`;
}
function renderScores() {
	const all = PLAN.list(scores),
		kinds = EXAM_KINDS.filter(k => all.some(x => x.k === k)),
		up = nextExam();
	if (!kinds.includes(scKind)) scKind = all[0]?.k || "";
	const L = PLAN.lines(scores, scKind),
		rows = all.filter(x => x.k === scKind),
		u = scUndo && {id: scUndo.id, ...scUndo.x, gone: 1},
		show = (scAll ? rows : rows.slice(0, 5))
			.concat(u && (u.k === scKind || !scKind) ? u : [])
			.sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : 0)),
		sum = x =>
			Object.values(x.r).every(v => v[1]) &&
			Object.keys(x.r).length > 1 &&
			t("scSum", {
				p: Object.values(x.r).reduce((n, v) => n + v[0], 0),
				f: Object.values(x.r).reduce((n, v) => n + v[1], 0)
			});
	$("scBody").innerHTML =
		(up && all.length
			? `<p class="scup">${esc(t(exLeft(up) ? "scNext" : "scNow", {x: up.name, n: exLeft(up)}))}</p>`
			: "") +
		(kinds.length > 1
			? `<div class="u-chips" id="scTabs" role="group" aria-label="${esc(t("scH"))}">${kinds.map(k => `<button type="button" class="u-chip" data-sk="${k}" aria-pressed="${k === scKind}">${esc(t("own_" + k))}</button>`).join("")}</div>`
			: "") +
		`<div class="scgrid">` +
		(L.length
			? `<ul class="sclines">${L.map(x => {
					const z = x.at.at(-1),
						b = x.at.at(-2);
					return `<li><span class="nm">${esc(x.name)}</span><span class="v">${esc(scSay(z))}${b ? `<small>${esc(t("scWas", {x: scSay(b)}))}</small>` : ""}</span>${scLine(x.at, subjCol(P.subjects.find(s => s.name === x.name)?.cat, x.name))}${x.at.length > 2 ? `<span class="vh">${esc(x.at.map(y => dayName(y.d, true) + " " + scSay(y)).join("、"))}</span>` : ""}</li>`;
				}).join("")}</ul>`
			: "") +
		(show.length
			? `<ul class="log scs">${show
					.map(x =>
						x.gone
							? `<li class="undo"><span role="status">${esc(t("scGone", {x: scTitle(x)}))}</span><button type="button" class="btn" id="scBack">${esc(t("recBack"))}</button></li>`
							: `<li><button type="button" data-sc="${esc(x.id)}" aria-label="${esc(t("scRow", {x: [dayName(x.d, true), scTitle(x), sum(x)].filter(Boolean).join(" ")}))}"><span class="d">${esc(t("scD", {m: +x.d.slice(5, 7), d: +x.d.slice(8)}))}</span><span class="x">${esc(scTitle(x))}</span><span class="m">${esc(sum(x) || scSay({p: Object.values(x.r)[0][0], f: Object.values(x.r)[0][1]}))}</span></button></li>`
					)
					.join("")}</ul>`
			: "") +
		"</div>" +
		(!scAll && rows.length > 5
			? `<button type="button" class="btn" id="scMoreB">${esc(t("scMoreB", {n: rows.length - 5}))}</button>`
			: "") +
		(all.length || u ? "" : `<p class="empty">${esc(t("scNone"))}</p>`) +
		`<p class="note">${esc(t("scOnly"))}</p>`;
}
I18N.ja.scD = "{m}月{d}日";
$("scBody").onclick = e => {
	const b = e.target.closest("button");
	if (!b) return;
	if (b.dataset.sc) return ScoreSheet.open(b.dataset.sc);
	if (b.dataset.sk) {
		scKind = b.dataset.sk;
		scAll = false;
	}
	if (b.id === "scMoreB") scAll = true;
	if (b.id === "scBack" && scUndo) {
		clearTimeout(scUndo.tm);
		scores[scUndo.id] = scUndo.x;
		scUndo = null;
		store.set("scores", scores);
		msg("recBacked");
	}
	renderScores();
	if (b.dataset.sk) $("scBody").querySelector(`[data-sk="${scKind}"]`)?.focus({preventScroll: true});
};
const ScoreSheet = {
	id: "",
	kind: "",
	rows: [] /* {s: subject, p: text, f: text} */,
	subs: null /* the subjects of the timetable that has just ended */,
	open(id, run) {
		const x = id && scores[id];
		this.id = x ? id : "";
		this.kind = x?.k || run?.k || scKind || {teiki: "teiki", shikaku: "shikaku"}[P.goal] || "moshi";
		this.subs = run?.subs || null;
		$("scT").textContent = t(x ? "scEdit" : "scAdd");
		$("scName").value = x?.n || "";
		$("scDate").max = dayKey(now());
		$("scDate").value = x?.d || dayKey(now());
		$("scErr").textContent = "";
		$("scDel").hidden = !x;
		this.rows = x ? Object.entries(x.r).map(([s, [p, f]]) => ({s, p, f: f || ""})) : [];
		this.fill();
		$("scoreD").showModal();
		$("scoreD").scrollTop = 0;
	},
	/* full marks: as the last time; the Common Test gives 200 for 国語 */
	full: (k, s) => PLAN.fullOf(scores, k, s) || (k === "ct" && s === t("eJa") ? 200 : 100),
	/* the subjects that belong to this kind: of the timetable that was just done, of the last test of the kind, or the usual ones */
	usual(k) {
		const last = PLAN.list(scores).find(x => x.k === k);
		return (
			(k === this.subs?.k && this.subs) ||
			(last && Object.keys(last.r)) ||
			(k === "ct"
				? [t("eGeo"), t("eJa"), t("eEnR"), t("eEnL"), t("eSci"), t("eM1"), t("eM2"), t("eInfo")]
				: ownOf(k).rows.length
					? ownOf(k).rows.map(r => r.s)
					: P.subjects.slice(0, 3).map(s => s.name))
		);
	},
	/* what is already typed stays; the empty rows follow the kind */
	fill() {
		const own = this.rows.filter(r => r.p !== ""),
			names = this.id ? [] : this.subs || this.usual(this.kind);
		this.rows = [...new Set(names)].map(
			s => own.find(r => r.s === s) || {s, p: "", f: this.full(this.kind, s)}
		);
		for (const r of own) if (!this.rows.includes(r)) this.rows.push(r);
		this.draw();
	},
	draw() {
		$("scKinds").innerHTML = EXAM_KINDS.map(
			k =>
				`<button type="button" data-sk="${k}" aria-pressed="${k === this.kind}">${esc(t("own_" + k))}</button>`
		).join("");
		$("scRows").innerHTML = this.rows
			.map(
				(r, i) =>
					`<li><span class="nm">${esc(r.s)}</span><input type="number" inputmode="numeric" min="0" max="1000" data-sp="${i}" value="${esc(r.p)}" aria-label="${esc(t("scP", {s: r.s}))}"><span>${esc(t("scOf"))}</span><input type="number" inputmode="numeric" min="0" max="1000" data-sf="${i}" value="${esc(r.f)}" aria-label="${esc(t("scF", {s: r.s}))}"><span>${esc(t("scFull"))}</span></li>`
			)
			.join("");
		const more = [
			...new Set([
				...P.subjects.map(s => s.name),
				...EXAM_KINDS.filter(k => k !== "ct").flatMap(k => ownOf(k).rows.map(r => r.s))
			])
		].filter(s => !this.rows.some(r => r.s === s));
		$("scMore").innerHTML = more.map(s => `<option>${esc(s)}</option>`).join("");
		$("scMore").parentElement.hidden = !more.length;
	},
	save() {
		const err = (k, v, el) => {
			$("scErr").textContent = t(k, v);
			el.focus();
		};
		if (careStop($("scName"))) return;
		const d = $("scDate").value,
			r = {};
		if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || d > dayKey(now()) || d < "2000-01-01")
			return err("scDay", {}, $("scDate"));
		for (const [i, x] of this.rows.entries()) {
			const a = $("scRows").querySelector(`[data-sp="${i}"]`),
				b = $("scRows").querySelector(`[data-sf="${i}"]`);
			/* a number field with letters in it is empty for the program, but not for the student */
			if (a.value === "" && !a.validity.badInput) continue;
			const p = +a.value,
				f = b.value === "" ? 0 : +b.value;
			if (
				a.validity.badInput ||
				b.validity.badInput ||
				!Number.isInteger(p) ||
				!Number.isInteger(f) ||
				p < 0 ||
				p > 1000 ||
				f < 0 ||
				f > 1000 ||
				(f && p > f)
			)
				return err("scBad", {s: x.s}, a);
			r[x.s] = [p, f];
		}
		if (!Object.keys(r).length) return err("scNeed", {}, $("scRows").querySelector("input") || $("scMore"));
		store.pull("scores");
		scores[this.id || Date.now().toString(36) + uid().slice(0, 3)] = {
			k: this.kind,
			d,
			n: $("scName").value.trim().slice(0, 24),
			r
		};
		store.set("scores", scores);
		scKind = this.kind;
		this.end("scSaved");
	},
	del() {
		store.pull("scores");
		const id = this.id,
			x = scores[id];
		delete scores[id];
		store.set("scores", scores);
		clearTimeout(scUndo?.tm);
		scUndo = x && {
			id,
			x,
			tm: setTimeout(() => {
				scUndo = null;
				if (curView === "log") renderScores();
			}, 5000)
		};
		this.end();
		$("scBack")?.focus({preventScroll: true});
	},
	end(say) {
		$("scoreD").close();
		if (curView === "log") renderScores();
		if (curView === "exam") renderExam();
		if (say) msg(say);
	}
};
$("scKinds").onclick = e => {
	const k = e.target.closest("[data-sk]")?.dataset.sk;
	if (!k) return;
	ScoreSheet.kind = k;
	ScoreSheet.fill();
	$("scKinds").querySelector(`[data-sk="${k}"]`).focus();
};
$("scRows").oninput = e => {
	const a = e.target,
		r = ScoreSheet.rows[+(a.dataset.sp ?? a.dataset.sf)];
	r[a.dataset.sp != null ? "p" : "f"] = a.value;
	$("scErr").textContent = "";
};
$("scAdd").onclick = () => {
	const s = $("scMore").value;
	if (!s) return;
	ScoreSheet.rows.push({s, p: "", f: ScoreSheet.full(ScoreSheet.kind, s)});
	ScoreSheet.draw();
	$("scRows")
		.querySelector(`[data-sp="${ScoreSheet.rows.length - 1}"]`)
		.focus();
};
$("scoreF").onsubmit = e => {
	e.preventDefault();
	ScoreSheet.save();
};
$("scDel").onclick = () => ScoreSheet.del();
$("exScGo").onclick = () => {
	setLogGo("all");
	location.hash = "#log";
	setTimeout(() => {
		$("scC").scrollIntoView({block: "start"});
		$("scH").focus({preventScroll: true});
	}, 60);
};
