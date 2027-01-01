/* The plan of the week, exams and exam day, scores. One line per check; exits 1 when one fails.
   node tools/plantest.mjs [outdir]      (CHROME=/path/to/chrome; ONLY=a,b to run some parts; ROOT=/other/checkout)
   a  the rules alone (js/plan.js, no browser): templates, today's subjects, exams of several days, the road of an exam, cards, scores
   b  the first plan: a template and a date, today's goal and subjects come from it, one tap sets the timer; it can be ignored and put away
   c  changing the plan: hours, an own subject, wrong entries, words of despair, a goal chosen by hand stays
   d  the morning of the exam and the day after: one card each, the hours, the next goal; the card stays in 受験・テスト
   e  scores: after a mock from the reward card and by hand, lines per subject, correcting, deleting with 元に戻す, two tabs, never sent
   f  the timetables of 本番モード: 高校入試 from the goal, 資格・検定 empty, both can be changed
   h  what the review found: a school test stays one, two exams on one day, the scores after a long mock on low screens, a goal by hand comes back, scores and a backup
   g  every screen at six widths: nothing wider than the screen, 44 px, no English */
import path from "path";
import {ROOT, wait} from "./tap.mjs";
import {BASE, at, key, openLab, ready, rec} from "./applab.mjs";
const DAY = await import(path.join(ROOT, "js/day.js")),
	PLAN = await import(path.join(ROOT, "js/plan.js")),
	OUT = process.argv[2] || path.join(ROOT, "tools/shots/plan"),
	ONLY = (process.env.ONLY || "").split(",").filter(Boolean),
	on = k => !ONLY.length || ONLY.includes(k);
let fail = 0;
const ok = (name, good, x = "") => {
	if (!good) fail++;
	console.log(good ? "ok  " : "FAIL", name, good ? "" : typeof x === "string" ? x : JSON.stringify(x));
};
setTimeout(() => {
	console.log("FAIL timeout");
	process.exit(1);
}, 900e3);
const SUBJ = [{id: "a", name: "英語", cat: "lang", goal: 240}, {id: "b", name: "数学", cat: "sci", goal: 180}, {id: "c", name: "国語", cat: "hum", goal: 60}, {id: "r", name: "読書", cat: "other", goal: 0}];

if (on("a")) {
	ok("a: five days, as in the rhythm of the week", PLAN.DAYS === DAY.DAYS);
	const own = [{id: "a", name: "英語", cat: "lang"}, {id: "p", name: "物理", cat: "sci"}, {id: "q", name: "化学", cat: "sci"}, {id: "x", name: "その他", cat: "other"}],
		U = PLAN.lay("uni", own),
		by = Object.fromEntries(U.map(r => [r.name, r.min]));
	ok("a: a template keeps every subject, adds what is missing, shares the time of 理科", by.英語 === 240 && by.物理 === 60 && by.化学 === 60 && !("理科" in by) && by.数学 === 240 && by.その他 === 0 && U.filter(r => !r.id).length === 4, by);
	ok("a: 高校受験 has five subjects, 資格・検定 is empty", PLAN.lay("high", []).length === 5 && PLAN.total(PLAN.lay("shikaku", own)) === 0);
	ok("a: one of five days, in steps of five minutes", PLAN.perDay(480) === 100 && PLAN.perDay(570) === 115 && PLAN.perDay(0) === 0);
	const T = r => DAY.tally(r, key),
		o = (r, k, goal = 100) => ({subjects: SUBJ, T: T(r), k, mon: DAY.monday(k), goal});
	let d = PLAN.today(o([], "2026-12-21"));
	ok("a: Monday: the largest three, together today's goal", d.map(r => r.name).join() === "英語,数学,国語" && PLAN.total(d) === 100, d);
	d = PLAN.today(o([rec("2026-12-21T10:00", 100), rec("2026-12-22T10:00", 20, "数学")], "2026-12-23", 30));
	ok("a: a short goal is one subject: the one with the most left", d.length === 1 && d[0].name === "国語" && d[0].min === 30, d);
	d = PLAN.today(o([rec("2026-12-21T10:00", 100), rec("2026-12-23T10:00", 90, "国語"), rec("2026-12-23T12:00", 10, "数学")], "2026-12-23"));
	const m = Object.fromEntries(d.map(r => [r.name, r]));
	ok("a: what is done today does not change the list; it is ticked", d.length === 3 && m.国語.done && m.数学.did === 10 && m.数学.left === m.数学.min - 10, d);
	d = PLAN.today(o([rec("2026-12-21T10:00", 480), rec("2026-12-21T19:00", 180, "数学"), rec("2026-12-22T10:00", 57, "国語")], "2026-12-23"));
	ok("a: a finished week proposes nothing", !d.length, d);
	d = PLAN.today(o([], "2026-12-27", 100));
	ok("a: nothing is made up for on Sunday: not more than the goal of a day", PLAN.total(d) === 100, d);
	ok("a: 50 minutes at most in one piece", PLAN.sit(110) === 50 && PLAN.sit(23) === 25 && PLAN.sit(0) === 5);
	const wk = PLAN.week({...o([rec("2026-12-21T10:00", 30), rec("2026-12-22T10:00", 10, "読書")], "2026-12-23"), catOf: () => "x"});
	ok("a: the bars: with a plan first, then what was studied besides", wk.map(r => r.name + r.min + "/" + r.goal).join() === "英語30/240,数学0/180,国語0/60,読書10/0", wk);
	/* exams */
	const ct = {id: "1", name: "大学入学共通テスト", date: "2027-01-16"},
		st = k => PLAN.stateOf(ct, k);
	ok("a: 共通テスト has two days without being told", PLAN.lastDay(ct) === "2027-01-17" && st("2027-01-15") === "next" && st("2027-01-17") === "now" && st("2027-01-18") === "over");
	const E = [ct, {id: "2", name: "〇〇大学", date: "2027-02-10"}, {id: "3", name: "二学期期末テスト", date: "2026-12-07", n: 4, over: 1}, {id: "4", name: "学年末テスト", date: "2027-02-24", n: 3}];
	ok("a: the kind from the name", E.map(PLAN.kindOf).join() === "uni,uni,teiki,teiki" && PLAN.kindOf({name: "大学附属高校"}) === "high" && PLAN.kindOf({name: "英検2級"}) === "shikaku");
	const R = T([rec("2026-09-01T10:00", 60), rec("2026-12-08T10:00", 30), rec("2026-12-20T10:00", 45), rec("2027-02-01T10:00", 100), rec("2027-02-12T10:00", 5)]);
	let r = PLAN.road(ct, E, R, "2027-02-20");
	ok("a: an entrance exam counts everything up to its last day", r.min === 135 && r.days === 3 && r.from === "2026-09-01", r);
	r = PLAN.road(E[1], E, R, "2027-02-20");
	ok("a: the next university three weeks later is the same road", r.min === 235, r);
	r = PLAN.road(E[3], E, R, "2027-02-27");
	ok("a: a school test begins after the last one", r.from === "2026-12-20" && r.min === 150, r);
	const C = (k, h, x = E) => PLAN.cardOf(x, k, h);
	ok("a: the card in the morning, on both days, once a day", C("2027-01-16", 7).k === "day" && C("2027-01-17", 7).i === 2 && !C("2027-01-16", 13) && !C("2027-01-16", 7, [{...ct, seen: "2027-01-16"}]));
	ok("a: the card after it, for a month, not once it was seen, not while another exam goes on", C("2027-01-18", 20).k === "after" && C("2027-01-18", 20).e.id === "1" && !C("2027-02-28", 9, [ct]) && !C("2027-01-18", 9, [{...ct, over: 1}]) && !C("2027-01-18", 20, [ct, {id: "9", name: "x", date: "2027-01-18"}]));
	const D = [{id: "p", name: "A高校", date: "2027-02-10"}, {id: "q", name: "B高校", date: "2027-02-10"}, {id: "r", name: "C高校", date: "2027-02-03"}],
		two = C("2027-02-11", 9, D);
	ok("a: two exams on one day share the card; what ended earlier is closed with it", C("2027-02-10", 7, D).es.length === 2 && two.es.map(e => e.id).join() === "p,q" && two.all.join() === "p,q,r", two);
	/* scores */
	const S = PLAN.clean({a: {k: "moshi", d: "2026-10-04", n: "", r: {英語: [60, 100], 数学: [40, 100]}}, b: {k: "moshi", d: "2026-12-06", n: "全国模試", r: {数学: [55, 100], 英語: [130, 200], 国語: [70, 0]}}, c: {k: "teiki", d: "2026-12-10", r: {英語: [88, 100]}}, x: {k: "moshi", d: "gestern", r: {英語: [1, 1]}}, y: {d: "2026-12-10", r: {英語: ["a", 1]}}, z: 5, w: {k: "moshi", d: "2026-11-01", r: {理科: [120, 100]}}}),
		L = PLAN.lines(S, "moshi");
	ok("a: only what can be used, and no points above the full marks", Object.keys(S).join() === "a,b,c,w" && S.w.r.理科[1] === 0, S);
	ok("a: one line per subject and kind, oldest first; other full marks are compared by share", L[0].name === "数学" && L.find(x => x.name === "英語").at.map(p => Math.round(p.pct)).join() === "60,65" && L.find(x => x.name === "国語").at[0].pct === null, L);
	ok("a: the full marks of the last time", PLAN.fullOf(S, "moshi", "英語") === 200 && PLAN.fullOf(S, "moshi", "国語") === 0);
}

const app = "bcdefgh".split("").some(on) ? await openLab(OUT) : null;
const end = async (v, n) => {
	ok(`${n}: no errors on the page`, !v.errs.length, v.errs);
	await v.ctx.close();
};
const fill = (v, s, x) => v.p.fill(s, String(x));

if (on("b")) {
	const v = await app("2026-12-23T18:00", {prefs: {...BASE, goal: "juken", subjects: SUBJ.map(s => ({...s, goal: 0}))}, sessions: [rec("2026-12-22T10:00", 30)]}, 390, 844, "#log");
	ok("b: without a plan 記録 says what it is good for", /今日やる科目が出ます/.test(await v.text("#subjsN")) && /計画を作る/.test(await v.text("#v-log [data-plan]")));
	ok("b: and proposes nothing", !(await v.has(".pl")));
	await v.press("#v-log [data-plan]");
	await v.press("#plOk");
	ok("b: an empty plan is not taken", /科目の時間か、試験の日/.test(await v.text("#plMsg")), await v.text("#plMsg"));
	await v.press('#planD [data-pk="high"]');
	await fill(v, "#plName", "県立高校");
	await fill(v, "#plDate", "2027-02-24");
	await wait(200);
	ok("b: the template fills in the hours; week, day and the road to the exam are added up", /9時間30分/.test(await v.text("#plSum")) && /1日 1時間55分（週5日）/.test(await v.text("#plSum")) && /9週間/.test(await v.text("#plSum")), await v.text("#plSum"));
	await v.shot("plan-sheet");
	await v.press("#plOk");
	let P = await v.get("prefs");
	ok("b: exam, subjects and hours are saved in the places that were there before", P.exams.length === 1 && P.exams[0].date === "2027-02-24" && P.exams[0].k === "high" && P.subjects.length === 6 && P.subjects.find(s => s.id === "a").goal === 150 && P.subjects.find(s => s.name === "社会").goal === 90, P.subjects);
	ok("b: today's goal is one of the five days", P.goalMin === 115 && P.goalPlan === 1 && (await v.js("()=>DAY.goalOf(P)")) === 115, P.goalMin);
	const td = await v.text("#v-log .todoBox");
	ok("b: today's subjects stand in 今日やること", /理科|数学/.test(td) && (await v.p.evaluate(() => document.querySelectorAll("#v-log .td .pl").length)) === 3 && /今週の計画から/.test(td), td);
	ok("b: the bars beside the hours", /英語 ?30分 \/ 2時間30分/.test(await v.text("#subjs")), await v.text("#subjs"));
	await v.shot("log", true);
	await v.press("#v-log [data-tdpl]");
	let s = await v.js(`()=>({j:$("subj").selectedOptions[0].text,m:S.mode,on:document.querySelectorAll("#v-log .td .pl.on").length,x:Plan.today()[0]})`);
	ok("b: one tap sets subject and length", s.j === s.x.name && s.m === Math.min(50, s.x.min) && s.on === 1, s);
	await v.go("#room");
	await v.js("()=>{Bar.sheet();return 1}");
	await wait(500);
	ok("b: the bars of the week stand in the timer sheet, in words too", (await v.has("#plWk")) && /英語 30分 \/ 2時間30分/.test(await v.p.evaluate(() => document.querySelector("#plWk").getAttribute("aria-label"))));
	await v.shot("timer");
	await v.js("()=>{begin();return 1}");
	await wait(500);
	ok("b: while a session runs nothing is proposed", !(await v.has("#plWk")) && !(await v.has(".td .pl")));
	await v.to("2026-12-23T19:00");
	await v.card();
	await v.p.evaluate(() => document.querySelector("#rwX")?.click());
	await wait(300);
	s = await v.js("()=>Plan.today()");
	ok("b: after it the subject has its minutes", s.some(r => r.did >= 25), s);
	/* ignoring it */
	await v.go("#log");
	const n = await v.p.evaluate(() => document.querySelectorAll("#v-log .td .pl").length);
	await v.press("#v-log [data-tdplx]");
	ok("b: ✕ puts one away for today", (await v.p.evaluate(() => document.querySelectorAll("#v-log .td .pl").length)) === n - 1);
	await v.to("2026-12-24T18:00");
	await v.js("()=>{renderTodo();return 1}");
	ok("b: tomorrow it may come again", (await v.js("()=>Plan.today().length")) === 3);
	await v.press("#v-log [data-plan]");
	await v.press("#plOff");
	P = await v.get("prefs");
	ok("b: 計画を出さない: no proposals, the old goal, the hours stay", !(await v.has(".td .pl")) && !P.goalMin && (await v.js("()=>DAY.goalOf(P)")) === 60 && P.subjects.find(x => x.id === "a").goal === 150, P);
	await end(v, "b");
}

if (on("c")) {
	const v = await app("2026-12-23T18:00", {prefs: {...BASE, goal: "juken", goalMin: 45, subjects: SUBJ, exams: [{id: "e", name: "共通テスト", date: "2027-01-16"}]}, sessions: [rec("2026-12-22T10:00", 30)]}, 390, 664, "#exam");
	ok("c: the hours that were set before are the plan", /英語 ?30分 \/ 4時間/.test(await v.text("#exPlan")) && /今日は /.test(await v.text("#exToday")), await v.text("#exToday"));
	await v.press("#v-exam [data-plan]");
	ok("c: the exam that is there stands in the sheet, two days", await v.p.evaluate(() => document.querySelector("#plName").value === "共通テスト" && document.querySelector("#plDate").value === "2027-01-16" && document.querySelector("#plDays").value === "2"));
	ok("c: a goal chosen by hand is not taken over unasked", !(await v.p.evaluate(() => document.querySelector("#plGoal").checked)));
	await v.press('#planD [data-pl="0"][data-d="1"]');
	await v.press('#planD [data-pl="2"][data-d="-1"]');
	await v.press('#planD [data-pl="2"][data-d="-1"]');
	ok("c: half an hour with every tap, down to なし", /英語 ?− ?4時間30分/.test(await v.text("#plRows")) && /国語 ?− ?なし/.test(await v.text("#plRows")) && (await v.p.evaluate(() => document.querySelector('[data-pl="2"][data-d="-1"]').disabled)), await v.text("#plRows"));
	await fill(v, "#plSj", "数学");
	await v.press("#plAdd");
	ok("c: a subject twice is refused", /もうあります/.test(await v.text("#plMsg")));
	await fill(v, "#plSj", "消えたい");
	await v.press("#plAdd");
	await wait(300);
	ok("c: words of despair: the card with help opens, nothing is added", !(await v.text("#plRows")).includes("消えたい") && (await v.p.evaluate(() => [...document.querySelectorAll("dialog[open]")].at(-1).id !== "planD")));
	await v.p.keyboard.press("Escape");
	await wait(300);
	await fill(v, "#plSj", "小論文");
	await fill(v, "#plDate", "2026-12-01");
	await v.press("#plOk");
	ok("c: a day that is over is refused, the typed subject is in the list", /過ぎています/.test(await v.text("#plMsg")) && /小論文/.test(await v.text("#plRows")), await v.text("#plMsg"));
	await fill(v, "#plDate", "2027-01-23");
	await v.press("#plOk");
	const P = await v.get("prefs");
	ok("c: saved: the same exam moved, the new subject, the goal by hand", P.exams.length === 1 && P.exams[0].id === "e" && P.exams[0].date === "2027-01-23" && P.subjects.find(s => s.name === "小論文").goal === 60 && P.goalMin === 45 && !P.goalPlan, P);
	await v.js("()=>{openDay();return 1}");
	ok("c: the sheet of the day says whose goal it is", /自分で決めた/.test(await v.text("#day")));
	await v.js('()=>{$("day").close();PlanSheet.open();return 1}');
	await v.press("#plGoal");
	await v.press("#plOk");
	ok("c: with the switch the plan gives the goal", (await v.get("prefs")).goalPlan === 1 && (await v.js('()=>{renderDay();return $("daySay").textContent}')).includes("計画から"));
	await v.js("()=>{setGoal(30,true);return 1}");
	ok("c: and the student's own choice wins again", !(await v.get("prefs")).goalPlan && (await v.get("prefs")).goalMin === 30);
	/* the list of exams */
	await v.press('#exams [data-ex=""]');
	await fill(v, "#exName", "期末テスト");
	await fill(v, "#exDate", "2027-03-01");
	await v.p.selectOption("#exN", "4");
	await v.press("#b-addEx");
	ok("c: a test of four days", /期末テスト 2027年3月1日.*〜4日/.test(await v.text("#exams")), await v.text("#exams"));
	await end(v, "c");
}

if (on("d")) {
	const E = [{id: "e", name: "大学入学共通テスト", date: "2027-01-16"}],
		rows = [];
	for (let i = 0; i < 90; i++) if (i % 7 > 1) rows.push(rec(DAY.shift("2026-10-18", i) + "T19:00", 100 + (i % 3) * 25, i % 2 ? "数学" : "英語"));
	const v = await app("2027-01-16T07:10", {prefs: {...BASE, goal: "juken", subjects: SUBJ, goalMin: 100, goalPlan: 1, helloD: "", day1: "2026-10-18", exams: E}, sessions: rows}, 390, 844);
	await v.until(() => document.querySelector("#exDay").open, null, 8000, "the card");
	ok("d: in the morning がんばってきてください, with the hours up to here", /がんばってきてください/.test(await v.text("#exDay")) && /共通テスト」の日です/.test(await v.text("#exDay")) && /時間.*勉強してきました/.test(await v.text("#exDay")), await v.text("#exDay"));
	await v.shot("exam-morning");
	await v.press('[data-xd="ok"]');
	await wait(900);
	ok("d: once, and おかえりなさい does not follow", !(await v.p.evaluate(() => document.querySelector("#exDay").open)) && !(await v.has("#bcard.hello")));
	await v.to("2027-01-17T07:30");
	await v.p.reload();
	await ready(v);
	await v.until(() => document.querySelector("#exDay").open, null, 8000, "the second day");
	ok("d: the second day of 共通テスト is still the exam", /2日目です/.test(await v.text("#exDay")), await v.text("#exDay"));
	await v.press('[data-xd="ok"]');
	await v.to("2027-01-18T17:00");
	await v.p.reload();
	await ready(v);
	await v.until(() => document.querySelector("#exDay").open, null, 8000, "the day after");
	const x = await v.text("#exDay"),
		sum = Math.floor(rows.reduce((n, s) => n + s.min, 0) / 60);
	ok("d: the day after おつかれさまでした, all hours, and the question", /おつかれさまでした/.test(x) && x.replace(/\s/g, "").includes(sum + "時間") && /勉強した日 65日|勉強した日 6\d日/.test(x) && /つぎの目標は？/.test(x), [x, sum]);
	ok("d: no word about how it went", !/合格|結果|点数|できましたか/.test(x), x);
	await v.shot("exam-after");
	await v.press('[data-xd="read"]');
	let P = await v.get("prefs");
	ok("d: 読書: the goal, and the plan for the exam rests", P.goal === "read" && P.planOff === 1 && P.exams[0].over === 1 && P.subjects[0].goal === 240 && !P.goalMin, P);
	await v.p.reload();
	await ready(v);
	await wait(900);
	ok("d: the card comes once", !(await v.p.evaluate(() => document.querySelector("#exDay").open)));
	await v.go("#exam");
	ok("d: it stays in the list of the exams that are over, which takes no place away", /終わった試験/.test(await v.text("#exPast")) && (await v.text("#examsOver")).includes(sum + "時間"), await v.text("#exPast"));
	await v.press("[data-keep]");
	ok("d: and opens again, without the question", (await v.p.evaluate(() => document.querySelector("#exDay").open)) && !/つぎの目標/.test(await v.text("#exDay")));
	await v.shot("exam-again");
	await end(v, "d");
	/* a test that was entered with one day too few; and another exam to come */
	const w = await app("2027-03-02T16:00", {prefs: {...BASE, exams: [{id: "t", name: "期末テスト", date: "2027-03-01"}, {id: "u", name: "英検", date: "2027-05-30"}]}, sessions: [rec("2027-02-22T10:00", 30)]});
	await w.until(() => document.querySelector("#exDay").open, null, 8000, "the card");
	ok("d: with another exam ahead the card names it and asks nothing", /つぎは「英検」まで、あと89日/.test(await w.text("#exDay")) && !/つぎの目標/.test(await w.text("#exDay")), await w.text("#exDay"));
	await w.press('[data-xd="on"]');
	P = await w.get("prefs");
	ok("d: まだ続いています: one day longer, the card will come later", P.exams[0].n === 2 && !P.exams[0].over, P.exams);
	await end(w, "d");
}

if (on("e")) {
	const v = await app("2026-12-23T13:00", {prefs: {...BASE, goal: "juken", subjects: SUBJ, exams: [{id: "e", name: "共通テスト", date: "2027-01-16"}]}, sessions: [rec("2026-12-22T10:00", 30)]}, 390, 844, "#exam");
	await v.press('#hbType [data-t="moshi"]');
	await v.press("#b-honban");
	await v.until(() => JSON.parse(localStorage.getItem("focusfamily.v1.timer") || "{}").phase === "exam", null, 30000, "the mock runs");
	await v.to("2026-12-23T18:10");
	await v.card();
	ok("e: after a mock the card offers to write down the scores, and only that", (await v.has("#rwScore")) && (await v.p.evaluate(() => document.querySelectorAll("#reward .rlink").length)) === 1);
	await v.shot("card");
	await v.press("#rwScore");
	ok("e: the sheet knows the kind and the subjects", (await v.p.evaluate(() => document.querySelector('#scKinds [aria-pressed="true"]').dataset.sk + [...document.querySelectorAll("#scRows .nm")].map(e => e.textContent).join())) === "moshi国語,数学,英語");
	await v.press("#scOk");
	ok("e: nothing typed: it says so", /1つ以上/.test(await v.text("#scErr")));
	await fill(v, '[data-sp="1"]', 120);
	await v.press("#scOk");
	ok("e: more than the full marks is refused, with the name of the subject", /「数学」/.test(await v.text("#scErr")), await v.text("#scErr"));
	await fill(v, '[data-sf="1"]', 200);
	await fill(v, '[data-sp="2"]', 71);
	await fill(v, "#scName", "冬の模試");
	await v.shot("score-sheet");
	await v.press("#scOk");
	let S = Object.values(await v.get("scores"));
	ok("e: saved: only the subjects with points", S.length === 1 && S[0].k === "moshi" && S[0].d === "2026-12-23" && JSON.stringify(S[0].r) === '{"数学":[120,200],"英語":[71,100]}', S);
	await v.go("#log");
	await v.js('()=>{logTab("all");return 1}');
	await v.press("#scC [data-score]");
	await fill(v, "#scDate", "2026-10-04");
	ok("e: the next time the full marks of the last time are there", (await v.p.evaluate(() => document.querySelector('[data-sf="0"]').value)) === "200");
	await fill(v, '[data-sp="0"]', 84);
	await fill(v, '[data-sp="1"]', 65);
	await v.press("#scOk");
	const x = await v.text("#scBody");
	ok("e: one line per subject, with the time before in words, and the next exam", /数学 ?120\/200点 ?前は84\/200点/.test(x) && /つぎの試験：共通テスト あと24日/.test(x) && (await v.p.evaluate(() => document.querySelectorAll(".scl").length)) === 2, x);
	await v.p.evaluate(() => document.querySelector("#scC").scrollIntoView());
	await v.shot("scores");
	/* correcting, deleting */
	await v.press("[data-sc]");
	await fill(v, '[data-sp="0"]', 130);
	await v.press("#scOk");
	ok("e: corrected", /130\/200点/.test(await v.text("#scBody")) && Object.keys(await v.get("scores")).length === 2);
	await v.press("[data-sc]");
	await v.press("#scDel");
	ok("e: deleted, with 元に戻す", Object.keys(await v.get("scores")).length === 1 && (await v.has("#scBack")));
	await v.press("#scBack");
	ok("e: and back", Object.keys(await v.get("scores")).length === 2 && /130\/200点/.test(await v.text("#scBody")));
	/* a second tab */
	const p2 = await v.ctx.newPage();
	await p2.goto(v.p.url());
	await p2.waitForFunction(() => window.__in && document.getElementById("wallet")?.dataset.ok);
	await wait(900);
	await p2.evaluate(() => window.__in('scores.zz={k:"teiki",d:"2026-12-01",n:"",r:{国語:[50,100]}};store.set("scores",scores)'));
	await wait(600);
	await v.js('()=>{ScoreSheet.id=Object.keys(scores).find(k=>scores[k].d==="2026-10-04");ScoreSheet.del();return 1}');
	await wait(600);
	S = await v.get("scores");
	ok("e: two tabs: the new one stays, the deleted one stays away", S.zz && !Object.values(S).some(s => s.d === "2026-10-04"), S);
	await p2.close();
	ok("e: a backup holds them", (await v.js("()=>JSON.stringify(Backup.make().keys.scores||0)")).includes("zz"));
	ok("e: nothing of it is sent", !/scores|exams|planKind/.test(await v.js("()=>Object.values(Presence).filter(f=>typeof f==='function').map(String).join()")));
	await end(v, "e");
}

if (on("f")) {
	const v = await app("2026-12-23T18:00", {prefs: {...BASE, goal: "juken", planKind: "high"}}, 390, 844, "#exam");
	const T = () => v.p.evaluate(() => [document.querySelector('#hbType [aria-pressed="true"]').textContent, [...document.querySelectorAll("#hbTable tr")].map(r => r.textContent).join()]);
	let x = await T();
	ok("f: 高校受験: the timetable of the five subjects is there at once", /高校入試/.test(x[0]) && x[1] === "国語50分,休憩20分,数学50分,休憩20分,英語50分,休憩20分,社会50分,休憩20分,理科50分", x);
	ok("f: with the word that every prefecture is different", /都道府県/.test(await v.text("#hbHigh")));
	await v.p.selectOption('[data-om="0"]', "45");
	ok("f: it can be changed and is kept", (await v.get("prefs")).own.high.rows[0].min === 45);
	await v.press('#hbType [data-t="shikaku"]');
	x = await T();
	ok("f: 資格・検定 is empty and cannot be started", /足すと/.test(x[1]) && (await v.p.evaluate(() => document.querySelector("#b-honban").disabled)), x);
	await v.press("#ownAdd");
	ok("f: with one subject it can", !(await v.p.evaluate(() => document.querySelector("#b-honban").disabled)));
	await v.press("#b-honban");
	await v.until(() => JSON.parse(localStorage.getItem("focusfamily.v1.timer") || "{}").phase === "exam", null, 30000, "it runs");
	ok("f: and runs under its name", /資格・検定本番モード 1\/1/.test(await v.p.evaluate(() => document.querySelector("#phase").textContent)));
	await end(v, "f");
	const w = await app("2026-12-23T18:00", {prefs: {...BASE, goal: "shikaku"}}, 390, 844, "#exam");
	ok("f: the goal 資格 opens it", await w.p.evaluate(() => document.querySelector('#hbType [data-t="shikaku"]').getAttribute("aria-pressed") === "true"));
	await end(w, "f");
}

if (on("g")) {
	const sc = {};
	for (let i = 0; i < 7; i++) sc["m" + i] = {k: i % 3 ? "moshi" : "ct", d: DAY.shift("2026-06-01", i * 28), n: i === 5 ? "とてもながい名前の全国統一高校生模擬試験" : "", r: {英語: [50 + i * 5, 100], "数学②（数学Ⅱ・B・C）": [40 + i * 7, 100], 国語: [100 + i, 200]}};
	const v = await app("2026-12-23T18:00", {scores: sc, prefs: {...BASE, goal: "juken", subjects: [...SUBJ, {id: "l", name: "公共・倫理・政経と小論文", cat: "hum", goal: 90}], exams: [{id: "e", name: "とてもながい名前の県立第一高等学校の推薦入試", date: "2027-02-16", n: 2}, {id: "o", name: "二学期期末テスト", date: "2026-12-07", n: 4, over: 1}]}, sessions: [rec("2026-12-05T10:00", 200), rec("2026-12-21T10:00", 90), rec("2026-12-22T10:00", 50, "数学")]}, 390, 844, "#exam");
	const bad = sel => v.p.evaluate(s => [...document.querySelectorAll(s + " *")].filter(e => e.getClientRects().length && !e.closest(".vh,.scene") && ((e.getBoundingClientRect().right > innerWidth + 1 && !e.closest(".tsubj") /* the tabs of the subjects roll sideways */) || (e.matches("button,select,input:not([type=checkbox])") && e.getBoundingClientRect().height < 43.5) || (e.matches("button:not(.plwk),.nm,b,output") && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline" && getComputedStyle(e).overflow !== "hidden"))).map(e => (e.id || e.className || e.tagName) + ":" + e.textContent.slice(0, 12)), sel);
	const words = [];
	for (const [w, h] of [[390, 844], [390, 664], [360, 640], [320, 568], [844, 390], [768, 1024], [1280, 800]]) {
		await v.p.setViewportSize({width: w, height: h});
		await v.go("#exam");
		await v.shot(`exam-${w}-${h}`, true);
		let x = await bad("#v-exam");
		ok(`g: ${w}x${h}: 受験・テスト`, !x.length, x.slice(0, 6));
		await v.js("()=>{PlanSheet.open();return 1}");
		await wait(300);
		await v.shot(`plan-${w}-${h}`);
		x = await bad("#planD");
		const foot = await v.p.evaluate(() => {
			const r = document.querySelector("#plOk").getBoundingClientRect();
			return r.bottom <= innerHeight && document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2).id === "plOk";
		});
		ok(`g: ${w}x${h}: the plan, its button always in sight`, !x.length && foot, [x.slice(0, 6), foot]);
		words.push(await v.p.evaluate(() => document.querySelector("#v-exam").innerText + document.querySelector("#planD").innerText));
		await v.js('()=>{$("planD").close();ScoreSheet.open();return 1}');
		await wait(300);
		await v.shot(`score-${w}-${h}`);
		x = await bad("#scoreD");
		ok(`g: ${w}x${h}: the scores`, !x.length, x.slice(0, 6));
		words.push(await v.p.evaluate(() => document.querySelector("#scoreD").innerText));
		await v.js('()=>{$("scoreD").close();return 1}');
		await v.go("#log");
		x = await bad("#v-log");
		ok(`g: ${w}x${h}: 記録`, !x.length, x.slice(0, 6));
		await v.p.evaluate(() => document.querySelector("#scC").scrollIntoView());
		await v.shot(`log-${w}-${h}`, w === 1280);
		await v.go("#room");
		await v.js("()=>{Bar.sheet();return 1}");
		await wait(400);
		await v.shot(`timer-${w}-${h}`);
		x = await bad("#timer");
		const go = await v.p.evaluate(() => {
			const r = document.querySelector("#b-start").getBoundingClientRect(),
				k = document.querySelector("#plWk").getBoundingClientRect();
			return {go: r.top >= 0 && r.bottom <= innerHeight, bars: k.height > 0 && k.bottom <= r.top + 1};
		});
		ok(`g: ${w}x${h}: the timer sheet, はじめる in sight${h >= 664 ? ", the bars above it" : ""}`, !x.length && go.go && (h < 664 || w > 600 || go.bars), [x.slice(0, 6), go]);
		await v.js("()=>{setupOpen=false;timerVis();return 1}");
	}
	ok("g: no English, nothing nameless", !words.some(x => /undefined|NaN|\[object|[A-Za-z]{3,}/.test(x)), words.map(x => x.match(/.{0,8}(undefined|NaN|\[object|[A-Za-z]{3,}).{0,8}/)?.[0]).filter(Boolean));
	await end(v, "g");
}
if (on("h")) {
	/* the plan is for the university, the next exam is a school test */
	const v = await app("2026-12-23T18:00", {scores: {s2zzzzzzz: {k: "teiki", d: "2026-12-10", n: "", r: {英語: [80, 100]}}}, prefs: {...BASE, goal: "juken", planKind: "uni", goalMin: 90, subjects: SUBJ, exams: [{id: "o", name: "2学期中間テスト", date: "2026-10-15", n: 3, over: 1}, {id: "t", name: "3学期 期末テスト", date: "2027-01-10", n: 3}, {id: "n", name: "第一志望", date: "2027-02-25"}]}, sessions: [rec("2026-09-01T10:00", 300), rec("2026-11-01T10:00", 60), rec("2026-12-22T10:00", 25, "読書")]}, 390, 844, "#exam"),
		save = async (tap, name) => {
			await v.press("#v-exam [data-plan]");
			if (tap) await v.press(`#planD [data-pk="${tap}"]`);
			if (name) await fill(v, "#plName", name);
			await v.press("#plOk");
			await wait(300);
			return (await v.get("prefs")).exams;
		},
		road = id => v.js(`()=>ExamDay.road(P.exams.find(e=>e.id==="${id}")).min`),
		r0 = await road("t");
	let E = await save();
	ok("h: saving the plan leaves the school test what it is, and its hours", E[1].id === "t" && !E[1].k && r0 === 85 && (await road("t")) === 85, [E, r0, await road("t")]);
	E = await save("uni");
	ok("h: also when the template of the university is chosen", E[1].k === "teiki" && (await road("t")) === 85, E);
	await v.js('()=>{P.exams=P.exams.filter(e=>e.id==="n");saveP();return 1}');
	E = await save("high");
	ok("h: an exam whose name says nothing takes the kind that is tapped", E[0].k === "high", E);
	E = await save("", "英検2級");
	ok("h: with a new name it is what the name says", E[0].k === "shikaku", E);
	/* the bars: one scale */
	await v.go("#log");
	const b = await v.p.evaluate(() => [...document.querySelectorAll("#subjs .subj")].map(e => [e.querySelector(".nm").textContent, !!e.querySelector(".tr")]));
	ok("h: a subject without a plan has its minutes and no bar", b.some(x => x[0] === "読書" && !x[1]) && b.some(x => x[0] === "英語" && x[1]), b);
	await v.go("#exam");
	/* the goal by hand */
	await v.press("#v-exam [data-plan]");
	await v.press("#plGoal");
	await v.press("#plOk");
	let P = await v.get("prefs");
	const g = P.goalMin;
	await v.press("#v-exam [data-plan]");
	await v.press("#plOff");
	P = await v.get("prefs");
	ok("h: 計画を出さない brings back the goal that was chosen by hand", g !== 90 && P.goalMin === 90 && !P.goalPlan && !P.goalWas, [g, P.goalMin]);
	/* scores and a backup */
	await v.js('async()=>{const o=Backup.make(true);o.keys.scores={s1zzzzzzz:{k:"moshi",d:"2026-10-01",n:"",r:{英語:[60,100]}},s2zzzzzzz:{k:"teiki",d:"2026-12-10",n:"",r:{英語:[8,100]}}};await Backup.look(JSON.stringify(o));Backup.put();return 1}');
	await wait(1500);
	await ready(v);
	const S = await v.get("scores");
	ok("h: a backup put back joins the scores, the corrected one stays", Object.keys(S).sort().join() === "s1zzzzzzz,s2zzzzzzz" && S.s2zzzzzzz.r.英語[0] === 80, S);
	await end(v, "h");
	/* two entrance exams on one day */
	const two = [{id: "x", name: "A高校入試", date: "2026-12-23"}, {id: "y", name: "B高校入試", date: "2026-12-23"}],
		w = await app("2026-12-23T07:00", {prefs: {...BASE, goal: "juken", exams: two}, sessions: [rec("2026-12-20T10:00", 90), rec("2026-12-22T10:00", 65)]}, 390, 664);
	await w.until(() => document.querySelector("#exDay").open, null, 8000, "the morning");
	ok("h: the morning card names both", /「A高校入試」と「B高校入試」の日です/.test(await w.text("#exDay")), await w.text("#exDay"));
	await w.shot("two-morning");
	await w.press('[data-xd="ok"]');
	await w.to("2026-12-24T17:00");
	await w.p.reload();
	await ready(w);
	await w.until(() => document.querySelector("#exDay").open, null, 8000, "the day after");
	ok("h: the day after one card for both", /A高校入試.*B高校入試/.test(await w.text("#exDay")) && /2時間 ?35分/.test(await w.text("#exDay")), await w.text("#exDay"));
	await w.shot("two-after");
	await w.press('[data-xd="read"]');
	await wait(300);
	ok("h: the answer closes both", (await w.get("prefs")).exams.every(e => e.over), (await w.get("prefs")).exams);
	await w.p.reload();
	await ready(w);
	await wait(2500);
	ok("h: the question is asked once", !(await w.p.evaluate(() => document.querySelector("#exDay").open)));
	await end(w, "h two exams");
	/* the five subjects of an entrance exam: 250 minutes, the card says to rest */
	const m = await app("2026-12-23T13:00", {prefs: {...BASE, goal: "juken", exams: []}, sessions: [1, 2, 3].map(d => rec(`2026-12-0${d}T10:00`, 600))}, 390, 664, "#exam");
	await m.press('#hbType [data-t="high"]');
	await m.press("#b-honban");
	await m.until(() => JSON.parse(localStorage.getItem("focusfamily.v1.timer") || "{}").phase === "exam", null, 30000, "it runs");
	await m.to("2026-12-23T19:30");
	await m.js("()=>{loop();return 1}");
	await m.card();
	ok("h: this card has a line about rest", await m.has(".rcare"));
	for (const [x, y] of [[390, 844], [390, 664], [360, 640], [320, 568], [844, 390], [1280, 800]]) {
		await m.p.setViewportSize({width: x, height: y});
		await wait(500);
		await m.shot(`offer-${x}-${y}`);
		const o = await m.p.evaluate(() => {
			const hit = s => {
				const e = document.querySelector(s),
					r = e?.getBoundingClientRect();
				return !!r?.height && r.bottom <= innerHeight && document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest(s) === e;
			};
			return {score: hit("#rwScore"), main: hit("#reward .btn.main"), h: document.querySelector("#rwScore").getBoundingClientRect().height};
		});
		ok(`h: ${x}x${y}: 点数を書いておく stands in sight and can be tapped`, o.score && o.main && o.h >= 43.5, o);
	}
	await m.press("#rwScore");
	ok("h: and opens the sheet with the five subjects", (await m.p.evaluate(() => document.querySelectorAll("#scRows .nm").length)) === 5);
	await end(m, "h offer");
}
console.log(fail ? `${fail} failed` : "all passed");
process.exit(fail ? 1 : 0);
