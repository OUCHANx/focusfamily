/* The records: to-do and timer, the one tap after a session, records typed in, corrections, and the page 記録. One line per check; exits 1 when one fails.
   node tools/logtest.mjs [outdir]      (CHROME=/path/to/chrome; ONLY=a,b to run some parts; ROOT=/other/checkout)
   a  the rules alone (js/log.js, js/day.js, no browser): joining two tabs, sums beside the time before, shares, hours, what is paid with typed records
   b  a tap on a to-do takes it for the next session with subject and length; the minutes of a finished one stay in 記録
   c  the card asks how it went (never on the first card) and offers to tick the to-do; what was hard comes the next day as ten minutes
   d  a record typed in: in the sums and the goal, never in あかり, places, looks, quests, never sent
   e  correcting, deleting, 5 seconds to take it back; the server: deleted there, sent again under the same id, waiting while the function or the connection is missing
   f  two tabs and a backup: nothing deleted comes back, nothing corrected is lost
   h  what the review found: the queue of an older version, old to-dos, sizes on narrow phones, the keyboard, a record deleted elsewhere
   g  the page: week, month beside the one before, a day of the calendar, hours, every month back to the first, no English, nothing wider than the screen */
import fs from "fs";
import path from "path";
import {ROOT, wait} from "./tap.mjs";
import {BASE, PRE, at, key, openLab, ready, rec} from "./applab.mjs";
const DAY = await import(path.join(ROOT, "js/day.js")),
	LOG = await import(path.join(ROOT, "js/log.js")),
	OUT = process.argv[2] || path.join(ROOT, "tools/shots/log"),
	ONLY = (process.env.ONLY || "").split(",").filter(Boolean),
	on = k => !ONLY.length || ONLY.includes(k);
fs.mkdirSync(OUT, {recursive: true});
let fail = 0;
/* 記録 has two sides: 今週 and これまで */
const side = (v, k) => v.js(`()=>{logTab("${k}");return 1}`);
const ok = (name, good, x = "") => {
	if (!good) fail++;
	console.log(good ? "ok  " : "FAIL", name, good ? "" : typeof x === "string" ? x : JSON.stringify(x));
};
setTimeout(() => {
	console.log("FAIL timeout");
	process.exit(1);
}, 900e3);
if (on("a")) {
	const A = [rec("2026-12-22T10:00", 25), rec("2026-12-23T10:00", 50)],
		id = A[0].id;
	ok("a: two tabs: each row once, in order", LOG.join([A[1]], A).map(s => s.min).join() === "25,50");
	ok("a: the later version of a row is right, from either side", LOG.join(A, [{...A[0], min: 9, ed: 5}]).concat(LOG.join([{...A[0], min: 9, ed: 5}], A))[0].min === 9 && LOG.join([{...A[0], min: 9, ed: 5}], A)[0].min === 9);
	ok("a: a deleted row does not come back from another tab", LOG.join(A, A, {[id]: 100}).length === 1);
	ok("a: taken back after the deletion it is there", LOG.join([{...A[0], ed: 101}], A, {[id]: 100}).length === 2);
	ok("a: deletions: the later moment, old ones forgotten", JSON.stringify(LOG.joinGone({a: 1e12, b: 2e12}, {b: 3e12, c: 1}, 1e12 + 5)) === '{"a":1000000000000,"b":3000000000000}');
	const T = DAY.tally([rec("2026-12-14T12:00", 10), rec("2026-12-16T12:00", 20), rec("2026-12-20T12:00", 40), rec("2026-12-21T12:00", 25), rec("2026-12-23T12:00", 5), rec("2026-11-23T12:00", 7), rec("2026-11-30T12:00", 100)], key),
		w = LOG.week(T, "2026-12-23", DAY.monday("2026-12-23"));
	ok("a: this week beside the last one up to the same day", w.min === 30 && w.before === 30 && w.to === "2026-12-16" && w.days.map(d => d.min).join() === "25,0,5,0,0,0,0" && w.days.filter(d => d.next).length === 4, w);
	let m = LOG.month(T, "2026-12", "2026-12-23");
	ok("a: this month beside the last one up to the same day", m.min === 100 && m.on === 5 && m.before === 7 && m.to === "2026-11-23", m);
	m = LOG.month(T, "2026-12", "2027-01-05");
	ok("a: a finished month beside the whole one before", m.before === 107 && m.to === "", m);
	ok("a: 31 March looks at the end of February", LOG.month(new Map(), "2027-03", "2027-03-31").to === "2027-02-28");
	ok("a: months over the year", LOG.addMonths("2026-01", -1) === "2025-12" && LOG.addMonths("2026-12", 1) === "2027-01" && LOG.daysIn("2028-02") === 29);
	const sh = LOG.shares([rec("2026-12-23T10:00", 30), rec("2026-12-23T11:00", 60, "数学"), rec("2026-12-23T12:00", 30)]);
	ok("a: shares of the subjects", sh.map(x => x.name + x.min + "/" + x.pct).sort().join() === "数学60/50,英語60/50", sh);
	const h = LOG.hours([rec("2026-12-23T20:40", 40), rec("2026-12-23T23:30", 60), rec("2026-12-23T08:00", 90, "英語", {hand: 1})]);
	ok("a: the hours, over the full hour and over midnight; typed records have none", [20, 21, 23, 0, 8].map(i => Math.round(h[i])).join() === "20,20,30,30,0" && LOG.topHour(LOG.hours([rec("2026-12-23T20:40", 40), rec("2026-12-23T21:00", 30)])) === 21 && LOG.topHour(Array(24).fill(0)) === -1, h);
	const S = [{id: "a", name: "英語"}, {id: "b", name: "数学"}, {id: "c", name: "数学II"}];
	ok("a: a to-do says its subject and length", JSON.stringify(["数学IIのワーク ３０分", "英語 単語50個", "片づけ 3分"].map(x => LOG.guess(x, S))) === '[{"subj":"c","min":30},{"subj":"a"},{}]');
	const {weekOf, weekText} = await import(path.join(ROOT, "js/week.js"));
	const wk = weekOf([rec("2026-12-22T10:00", 60), rec("2026-12-23T12:00", 45, "数学", {hand: 1})], S, 0, new Date(at("2026-12-23T18:00")));
	ok("a: the picture for the family says how much of the week was typed in", wk.total === 105 && wk.hand === 45 && /うち手入力は45分/.test(weekText(wk)), [wk.hand, weekText(wk)]);
	/* typed records and the tasks */
	const P = {goal: "read", subjects: S},
		all = [rec("2026-12-23T10:00", 5), rec("2026-12-23T12:00", 60, "数学", {hand: 1})],
		o = {T: DAY.tally(all, key), E: DAY.tally(all.filter(s => !s.hand), key), log: {}, k: "2026-12-23", today: "2026-12-23", P};
	ok("a: a typed record reaches the goal", DAY.note(o) && DAY.dayOf(o).done && DAY.dayOf(o).min === 65);
	ok("a: but pays nothing for it, and is no second subject", DAY.settle(o).map(x => x.id).join() === "one" && DAY.dayOf(o).tasks[1].hand && !DAY.dayOf(o).tasks[2].done, DAY.dayOf(o));
	o.E = DAY.tally([rec("2026-12-23T10:00", 25)], key);
	ok("a: once the timer alone gets there it is paid", DAY.settle(o).map(x => x.id).join() === "goal");
	const log = {"2026-12-23": {g: 20}, "2026-12-22": {g: 20, p: {goal: 1}}};
	ok("a: a stamp that is not true any more goes, a paid one stays", DAY.unstamp({T: new Map(), log, k: "2026-12-23"}) && !DAY.unstamp({T: new Map(), log, k: "2026-12-22"}) && !log["2026-12-23"].g && log["2026-12-22"].g === 20);
	const F = DAY.tally([rec("2026-12-22T10:00", 25, "数学", {feel: "hard"}), rec("2026-12-22T20:00", 25, "数学", {feel: "good"})], key);
	ok("a: hard, and later the same day good: no review", DAY.moreOf(F, "2026-12-23", S).m !== "review");
}

const app = "bcdefgh".split("").some(on) ? await openLab(OUT) : null;
const end = async (v, n) => {
	ok(`${n}: no errors on the page`, !v.errs.length, v.errs);
	await v.ctx.close();
};
const todo = (...items) => ({day: "2026-12-23", items});

if (on("b")) {
	const v = await app("2026-12-23T18:00", {prefs: {...BASE, todo: todo({t: "英単語 50個", done: false}, {id: "t2", t: "ワーク p.20", done: false, subj: "b", min: 40})}, sessions: [rec("2026-12-22T10:00", 25)]});
	await v.js("()=>{openTimerPanel();return 1}").catch(() => {});
	await v.js("()=>{setupOpen=true;timerVis();return 1}");
	await wait(400);
	await v.press("#todoHud [data-tdgo='1']");
	let s = await v.js(`()=>({memo:$("memo").value,subj:$("subj").value,mode:S.mode,dur:$("durV").textContent,on:document.querySelector("#todoHud .on")?.innerText})`);
	ok("b: one tap takes the words, the subject and the length", s.memo === "ワーク p.20" && s.subj === "b" && s.mode === 40 && /40/.test(s.dur) && /つぎにやる/.test(s.on), s);
	await v.shot("todo-picked");
	await v.press("#todoHud [data-tdgo='1']");
	ok("b: a second tap lets it go", (await v.js(`()=>$("memo").value`)) === "" && !(await v.has("#todoHud .on")));
	/* the first item knows nothing yet: it learns subject and length from the session */
	await v.press("#todoHud [data-tdgo='0']");
	await v.js(`()=>{S.mode=S.custom=25;$("subj").value="a";begin();return 1}`);
	await wait(400);
	s = await v.js(`()=>({todo:S.todo,memo:S.memo,item:todoList()[0],now:document.querySelector("#todoHud .on")?.textContent,go:document.querySelectorAll("#todoHud [data-tdgo]").length})`);
	ok("b: the running session knows its to-do; nothing can be chosen meanwhile", s.todo === s.item.id && s.memo === "英単語 50個" && s.item.subj === "a" && s.item.min === 25 && /いま/.test(s.now) && s.go === 0, s);
	await v.to("2026-12-23T18:25");
	await v.js("()=>{loop()}");
	await v.card();
	const r = (await v.get("sessions")).at(-1);
	ok("b: and so does the record", r.todo === s.todo && r.memo === "英単語 50個" && r.min === 25, r);
	await v.press("#rwTodo");
	await v.shot("card-ticked");
	s = await v.js(`()=>({done:todoList()[0].done,memo:$("memo").value,sm:S.memo,f:days["2026-12-23"].f})`);
	ok("b: ticked on the card: done, kept for 記録, and not chosen any more", s.done && s.memo === "" && s.sm === "" && Object.values(s.f).join() === "英単語 50個", s);
	await v.js(`()=>{$("reward").hidden=true}`);
	await v.go("#log");
	await side(v, "all");
	ok("b: 記録 shows the minutes of the finished one", /英単語 50個 .*25分/.test(await v.text("#fin")), await v.text("#fin"));
	await side(v, "week");
	await v.p.fill("#v-log .td-in input", "数学ワーク 30分");
	/* not added yet, and the list is drawn anew (a subject, a tick, another tab) */
	await v.js("()=>{document.activeElement.blur();renderTodo();return 1}");
	s = await v.p.inputValue("#v-log .td-in input");
	ok("b: words that wait in the field stay when the list is drawn anew", s === "数学ワーク 30分", s);
	await v.p.press("#v-log .td-in input", "Enter");
	await wait(300);
	s = await v.js("()=>todoList().at(-1)");
	ok("b: a new one takes its subject and length from its words, and the field is empty again", s.subj === "b" && s.min === 30 && (await v.p.inputValue("#v-log .td-in input")) === "", s);
	/* the next day the finished ones leave the list, not 記録 */
	await v.to("2026-12-24T18:00");
	await v.js("()=>{renderTodo();renderLog();logTab('all');return 1}");
	ok("b: the next day the list is clean and 記録 keeps it", (await v.js("()=>todoList().length")) === 2 && /英単語 50個 .*25分/.test(await v.text("#fin")), await v.text("#fin"));
	await end(v, "b");
}

if (on("c")) {
	const n = await app("2026-12-23T18:00", {prefs: {...BASE, akTold: false, closetOpen: false}});
	await n.js(`()=>{S.mode=25;begin()}`);
	await n.to("2026-12-23T18:25");
	await n.js("()=>{loop()}");
	await n.card();
	ok("c: the very first card asks nothing", !(await n.has("#reward .rask")), await n.text("#reward"));
	await end(n, "c first");
	/* the fullest card: a to-do, something opened, a line to rest and a payment. What opened, the to-do and the three answers are in sight without scrolling */
	const f = await app("2026-12-23T17:05", {prefs: {...BASE, goalMin: 300, todo: todo({id: "t1", t: "英語長文ハイパートレーニング 第3章を音読", done: false, subj: "b", min: 90})}, sessions: [rec("2026-12-22T10:00", 100)]});
	await f.js(`()=>{$("memo").value=todoList()[0].t;S.todo="t1";S.mode=90;$("subj").value="b";begin();S.todo="t1";return 1}`);
	await f.to("2026-12-23T18:35");
	await f.js("()=>{loop()}");
	await f.card();
	for (const [w, h] of [[390, 844], [390, 664], [360, 640], [320, 568], [844, 390], [1280, 800]]) {
		await f.p.setViewportSize({width: w, height: h});
		await wait(600);
		const x = await f.p.evaluate(() => {
			const b = document.querySelector("#reward .rbody"),
				r = b.getBoundingClientRect();
			b.scrollTop = 0;
			return [".ru", ".rcare", ".rtodo", ".feel"].map(s => {
				const e = document.querySelector("#reward " + s)?.getBoundingClientRect();
				return e?.height ? Math.round(Math.max(r.top - e.top, e.bottom - r.bottom)) : 999;
			});
		});
		ok(`c: ${w}x${h}: the fullest card shows what opened, the rest, the to-do and the question`, x.every(n => n <= 6), x);
	}
	await end(f, "c full");
	const v = await app("2026-12-23T18:00", {sessions: [rec("2026-12-22T10:00", 25)]});
	await v.js(`()=>{S.mode=25;$("subj").value="b";begin()}`);
	await v.to("2026-12-23T18:25");
	await v.js("()=>{loop()}");
	await v.card();
	for (const [w, h] of [[390, 844], [390, 664], [360, 640], [320, 568], [844, 390], [1280, 800]]) {
		await v.p.setViewportSize({width: w, height: h});
		await wait(600);
		await v.shot(`card-${w}x${h}`);
		const x = await v.p.evaluate(() => {
			const c = document.querySelector("#reward").getBoundingClientRect(),
				f = [...document.querySelectorAll("#reward .feel button")].map(e => e.getBoundingClientRect()),
				a = [...document.querySelectorAll("#reward .racts button")].every(e => e.contains(document.elementFromPoint(e.getBoundingClientRect().x + e.offsetWidth / 2, e.getBoundingClientRect().y + e.offsetHeight / 2)));
			return {row: new Set(f.map(r => r.top)).size, in: f.every(r => r.left >= c.left && r.right <= c.right), h: Math.min(...f.map(r => r.height)), a};
		});
		ok(`c: ${w}x${h}: three answers in one row, 44 px high, and both buttons free`, x.row === 1 && x.in && x.h >= 43.5 && x.a, x);
	}
	await v.p.setViewportSize({width: 390, height: 844});
	const a0 = await v.js("()=>MC.akari");
	await v.press("#reward [data-feel=good]");
	await v.press("#reward [data-feel=hard]");
	ok("c: one tap is kept, the last one counts, no あかり for an answer", (await v.get("sessions")).at(-1).feel === "hard" && (await v.js("()=>MC.akari")) === a0 && /あした、10分だけ/.test(await v.text("#rwHard")));
	await v.shot("card-hard");
	await v.press("#rwRest");
	ok("c: the card goes when it is closed, with or without an answer", !(await v.has("#reward")));
	/* the next day */
	await v.to("2026-12-24T18:00");
	await v.js(`()=>{skipBreak();$("reward").hidden=true;setupOpen=true;$("hudL").classList.remove("min");renderTodo();timerVis();return 1}`);
	await wait(500);
	ok("c: the next day the list offers ten minutes of it", /「数学」を10分おさらい/.test(await v.text("#todoHud")), await v.text("#todoHud"));
	await v.press("#todoHud [data-tdrv]");
	const s = await v.js(`()=>({m:S.mode,j:$("subj").value,t:$("memo").value,on:!!document.querySelector("#todoHud .rv.on")})`);
	ok("c: one tap sets it up", s.m === 10 && s.j === "b" && s.t === "おさらい" && s.on, s);
	await v.shot("review");
	const a1 = await v.js("()=>MC.akari");
	await v.js("()=>{begin()}");
	await v.to("2026-12-24T18:10");
	await v.js("()=>{loop()}");
	await v.card();
	ok("c: and after ten minutes the task is paid and the offer is gone", (await v.js("()=>MC.akari")) >= a1 + 15 && !(await v.js(`()=>/おさらい/.test($("todoHud").textContent)`)), (await v.js("()=>MC.akari")) - a1);
	await end(v, "c");
}

if (on("d")) {
	/* 55 minutes: five more would open the next place */
	const v = await app("2026-12-23T18:00", {sessions: [rec("2026-12-22T10:00", 55)]}, 390, 844, "#log"),
		look = () => v.js("()=>({ak:MC.akari,done:doneMin(),st:totalMin(),looks:Day.looks(),own:Day.own().n,q:(Quests.st(),Quests.val(Quests.CH[1],Quests.CH[1].qs[0])),out:store.get('outbox',[]).length,del:store.get('sessdel',[]).length,open:ROOMS.filter(isOpen).join(),me:myStats()})"),
		a = await look();
	await v.press("#b-recT");
	await v.shot("add");
	await v.press("#recQ [data-n='90']");
	await v.p.selectOption("#recSj", "b");
	await v.p.fill("#recMemo", "塾の授業");
	await v.press("#recOk");
	await wait(500);
	const s = (await v.get("sessions")).at(-1);
	ok("d: typed in: today, 90 minutes, marked", s.hand === 1 && s.min === 90 && s.subjName === "数学" && s.memo === "塾の授業" && key(s.start) === "2026-12-23", s);
	await side(v, "all");
	ok("d: it says 手入力 in the list", /手入力 数学・塾の授業 1時間30分/.test(await v.text("#hist")), await v.text("#hist"));
	ok("d: it counts for today, the week and the goal", /^今日 1時間30分/.test((await v.text("#v-log .stats")).replace(/(\d) /g, "$1")) && (await v.js("()=>Day.now().done")) && (await v.js("()=>Day.week().n")) === 2, await v.text("#v-log .stats"));
	const z = await look();
	ok("d: nothing earned, nothing opened, nothing sent, nothing for others", JSON.stringify(z) === JSON.stringify(a), [a, z]);
	await v.js("()=>{openDay()}");
	await wait(300);
	ok("d: the sheet of the day says why there are no あかり", /手入力を含むので、あかりはつきません/.test(await v.text("#dayTasks")), await v.text("#dayTasks"));
	await v.js(`()=>{$("day").close()}`);
	/* limits */
	await v.press("#b-rec");
	await v.p.fill("#recMin", "601");
	await v.press("#recOk");
	ok("d: more than ten hours: it says what to do", /1〜600分/.test(await v.text("#recErr")));
	await v.p.fill("#recMin", "45");
	await v.p.fill("#recDay", "2026-12-24");
	await v.press("#recOk");
	ok("d: not tomorrow", /今日までの日/.test(await v.text("#recErr")));
	await v.p.fill("#recDay", "2026-10-05");
	await v.press("#recOk");
	await wait(400);
	ok("d: a day in October: its month opens, the day has it", /2026年10月/.test(await v.text("#calMon")) && /5日（月） 手入力 英語 45分/.test(await v.text("#hist")), await v.text("#hist"));
	const cl = await v.js("()=>cleanRows(sessions).filter(s=>s.hand).length");
	ok("d: a backup keeps the mark", cl === 2, cl);
	/* words of despair */
	const n1 = (await v.get("sessions")).length;
	await v.press("#b-rec");
	await v.p.fill("#recMemo", "もう死にたい");
	await v.press("#recOk");
	await wait(400);
	ok("d: words of despair: help opens, nothing is stored", (await v.js(`()=>$("care").open`)) && (await v.get("sessions")).length === n1);
	await v.js(`()=>{document.querySelectorAll("dialog[open]").forEach(d=>d.close());return 1}`);
	await side(v, "week");
	await v.p.fill("#v-log .td-in input", "もう死にたい");
	await v.p.press("#v-log .td-in input", "Enter");
	await wait(400);
	ok("d: also in the to-do list", (await v.js(`()=>$("care").open`)) && !JSON.stringify(await v.get("prefs")).includes("死にたい"));
	/* a student who has only typed so far still gets the first reward */
	await end(v, "d");
	const n = await app("2026-12-23T18:00", {prefs: {...BASE, akTold: false, closetOpen: false}, sessions: [rec("2026-12-22T10:00", 55, "英語", {hand: 1})]});
	ok("d: with typed records only, あかり are still to be explained and the store stays shut", !(await n.js("()=>P.akTold")) && (await n.js(`()=>$("drawer").querySelector("[data-go=store]").hidden`)));
	await end(n, "d typed only");
}

/* a server that keeps rows, in the page itself */
const SERVER = `()=>{window.srvRows={};window.srvLog=[];window.srvOld=false;Presence.sb={rpc:async(n,a)=>{srvLog.push(n+":"+(a?.p_id||""));if(n!=="delete_session")return{data:null,error:null};if(srvOld)return{error:{code:"PGRST202"}};const h=a.p_id in srvRows;delete srvRows[a.p_id];return{data:h?"ok":"none",error:null}},from:t=>({upsert:async r=>{for(const x of r)if(!(x.id in srvRows)){srvRows[x.id]=x;srvLog.push("in:"+x.id)}return{error:null}},insert:async()=>({error:null})})};for(const [k,x] of [["signed",true],["lost",false]])Object.defineProperty(Presence,k,{get:()=>x,set(){},configurable:true});return 1}`;
if (on("e")) {
	const A = rec("2026-12-23T10:00", 60, "英語", {id: "r1", memo: "長文"}),
		B = rec("2026-12-23T12:00", 25, "数学", {id: "r2"}),
		v = await app("2026-12-23T18:00", {sessions: [A, B], outbox: ["r1", "r2"], days: {"2026-12-23": {g: 20, m: "todo"}}}, 390, 844, "#log");
	await side(v, "all");
	await v.js(SERVER);
	await v.js("async()=>{await Presence.flush()}");
	ok("e: both are on the server", (await v.p.evaluate(() => Object.keys(window.srvRows).join())) === "r1,r2");
	await v.press("[data-rec=r1]");
	await v.shot("edit");
	ok("e: a measured record has no day to change and cannot grow", !(await v.has("#recDayB")) && (await v.js(`()=>$("recMin").max`)) === "60" && (await v.js(`()=>$("recMore").disabled`)));
	await v.p.fill("#recMin", "61");
	await v.press("#recOk");
	ok("e: 61 of 60 is refused", /1〜60分/.test(await v.text("#recErr")));
	await v.p.fill("#recMin", "40");
	await v.p.selectOption("#recSj", "b");
	await v.press("#recOk");
	await wait(700);
	let s = (await v.get("sessions")).find(x => x.id === "r1"),
		g = await v.p.evaluate(() => ({l: window.srvLog.slice(-2).join(), r: window.srvRows.r1}));
	ok("e: corrected here, and on the server deleted and sent again under the same id", s.min === 40 && s.subjName === "数学" && s.was === 60 && s.memo === "長文" && g.l === "delete_session:r1,in:r1" && g.r.minutes === 40 && g.r.subject === "数学" && !("memo" in g.r), [s, g]);
	/* only the note: nobody else's business */
	const n0 = await v.p.evaluate(() => window.srvLog.length);
	await v.press("[data-rec=r1]");
	ok("e: back to at most 60", (await v.js(`()=>$("recMin").max`)) === "60");
	await v.p.fill("#recMemo", "長文と単語");
	await v.press("#recOk");
	await wait(400);
	ok("e: a new note is not sent", (await v.p.evaluate(() => window.srvLog.length)) === n0 && /長文と単語/.test(await v.text("#hist")));
	/* delete and take back */
	await v.press("[data-rec=r2]");
	await v.press("#recDel");
	await wait(200);
	ok("e: deleted: gone from the sums, with 元に戻す in its place", /「数学」の記録を消しました 元に戻す/.test(await v.text("#hist")) && (await v.get("sessions")).length === 1 && /^今日 40 ?分/.test(await v.text("#v-log .stats")), await v.text("#hist"));
	await v.shot("undo");
	await v.press("#recUndo");
	await wait(300);
	await v.js("async()=>{await Presence.flush()}");
	ok("e: taken back: everything as before, the server was never asked", (await v.get("sessions")).length === 2 && !(await v.get("sessdel")).length && !(await v.p.evaluate(() => window.srvLog.includes("delete_session:r2"))) && !!(await v.p.evaluate(() => window.srvRows.r2)));
	await v.press("[data-rec=r2]");
	await v.press("#recDel");
	await wait(6200);
	ok("e: after 5 seconds the offer is gone and the server deletes it", !(await v.has("#recUndo")) && !(await v.p.evaluate(() => window.srvRows.r2)) && !(await v.get("sessdel")).length && (await v.p.evaluate(() => window.srvLog.at(-1))) === "delete_session:r2", await v.p.evaluate(() => window.srvLog));
	/* a database without the function */
	await v.p.evaluate(() => (window.srvOld = true));
	await v.press("[data-rec=r1]");
	await v.press("#recDel");
	await wait(5600);
	ok("e: without the function the wish waits, and the stamp that is not true any more is gone", (await v.get("sessdel")).join() === "r1" && (await v.get("sessions")).length === 0 && !(await v.get("days"))["2026-12-23"].g, [await v.get("sessdel"), await v.get("days")]);
	await v.p.reload();
	await ready(v);
	await v.js(SERVER);
	await v.js("async()=>{window.srvRows.r1={};await Presence.flush()}");
	ok("e: and goes out once the database knows it", !(await v.get("sessdel")).length && !(await v.p.evaluate(() => window.srvRows.r1)));
	await end(v, "e");
}

if (on("f")) {
	const v = await app("2026-12-23T18:00", {sessions: [rec("2026-12-23T10:00", 60, "英語", {id: "r1"}), rec("2026-12-23T12:00", 25, "数学", {id: "r2"})]}, 390, 844, "#log"),
		p2 = await v.ctx.newPage();
	await p2.goto(v.p.url());
	await p2.waitForFunction(() => window.__in && document.getElementById("wallet")?.dataset.ok, null, {timeout: 60e3});
	await wait(800);
	const two = f => p2.evaluate(c => window.__in(c), `(${f})()`);
	const code = await v.js("()=>JSON.stringify(Backup.make(true))");
	await v.js(`()=>{Rec.drop("r1");Rec.edit("r2",{subj:"a",subjName:"英語",cat:"lang"});return 1}`);
	await wait(300);
	/* the browser tells the other tab when that one has a moment */
	for (let i = 0; i < 40 && !(await two(`()=>localStorage.getItem("${PRE}gone")`)); i++) await wait(500);
	await wait(500);
	/* the other tab writes something of its own */
	await two(`()=>{Rec.add({subj:"b",subjName:"数学",cat:"sci",min:10,memo:"",start:now()-6e5,end:now()});return 1}`);
	await wait(500);
	let s = await v.get("sessions");
	for (let i = 0; i < 40 && !s.some(x => x.hand); i++) {
		await wait(500);
		s = await v.get("sessions");
	}
	await wait(500);
	ok("f: the other tab does not bring back what was deleted, nor the old subject", s.length === 2 && !s.some(x => x.id === "r1") && s.find(x => x.id === "r2").subjName === "英語", s);
	ok("f: and both tabs show the same", (await v.js("()=>sessions.length+sumMin(sessions)")) === (await two("()=>sessions.length+sumMin(sessions)")));
	await p2.close();
	/* the backup from before still has it */
	await v.js(`async()=>{Rec.done();store.set("outbox",[]);await Backup.look(${JSON.stringify(code)});Backup.put();return 1}`);
	await wait(1500);
	await ready(v);
	s = await v.get("sessions");
	ok("f: a backup put back brings the deleted one back, keeps the correction, and sends it again", s.some(x => x.id === "r1") && s.find(x => x.id === "r2").subjName === "英語" && s.length === 3 && (await v.get("outbox")).includes("r1"), [s, await v.get("outbox")]);
	await v.p.reload();
	await ready(v);
	ok("f: also after the next start", (await v.get("sessions")).length === 3);
	await end(v, "f");
}

if (on("g")) {
	const rows = [];
	for (let d = 0; d < 400; d++) {
		const k = DAY.shift("2026-12-23", -d);
		if (d % 7 === 3) continue;
		rows.unshift(rec(k + "T20:10", 45, d % 2 ? "数学" : "英語", {id: "g" + d, feel: ["good", "ok", "hard"][d % 3]}));
	}
	const v = await app("2026-12-23T18:00", {sessions: rows, days: {"2026-12-22": {g: 20}}}, 390, 844, "#log");
	/* the bars are in the colours of the subjects, the same as their dots; the hours in the colour of progress */
	const lines = await v.p.evaluate(() => [...document.querySelectorAll("#subjs>*")].map(r => [r.querySelector("i[style*=background]"), r.querySelector(".fl")]).filter(x => x[0] && x[1]).map(x => x.map(e => getComputedStyle(e).backgroundColor)));
	ok("g: the week in the colours of the subjects", lines.length >= 1 && lines.every(x => x[0] === x[1]), lines);
	ok("g: the week beside the last one", /先週の水曜まで/.test(await v.text("#weekSum")), await v.text("#weekSum"));
	await side(v, "all");
	ok("g: the month beside the last one up to the same day", /11月23日まで/.test(await v.text("#calSum")) && /目標達成 2日/.test(await v.text("#calSum")), await v.text("#calSum"));
	ok("g: the hour with the most study, in words", /20時台/.test(await v.text("#hours .lgtop")) && /20時台/.test(await v.p.evaluate(() => document.querySelector(".hrs").getAttribute("aria-label"))));
	ok("g: the shares add up", /英語.*%.*数学.*%|数学.*%.*英語.*%/.test(await v.text("#share")), await v.text("#share"));
	const col = await v.p.evaluate(() => [...document.querySelectorAll("#share .nm")].map(n => [n.querySelector("i"), n.parentElement.querySelector(".fl")].map(e => getComputedStyle(e).backgroundColor)));
	ok("g: every share has the colour of its subject", col.length === 2 && col.every(x => x[0] === x[1]) && col[0][0] !== col[1][0], col);
	const list = await v.p.evaluate(() => document.querySelectorAll("[data-rec]").length);
	await v.press("#lgMoreB");
	ok("g: eight rows, then the whole month", list === 8 && (await v.p.evaluate(() => document.querySelectorAll("[data-rec]").length)) === rows.filter(s => key(s.start) >= "2026-12-01").length);
	await v.press("#calGrid [data-k='2026-12-22']");
	ok("g: a tap on a day shows its records", /12月|22日/.test(await v.text("#histT")) && (await v.p.evaluate(() => document.querySelectorAll("[data-rec]").length)) === 1, await v.text("#histT"));
	await v.press("#lgBack");
	const t0 = Date.now();
	let n = 0;
	while (!(await v.p.evaluate(() => document.querySelector("#calPrev").disabled)) && n < 40) {
		await v.p.evaluate(() => document.querySelector("#calPrev").click());
		n++;
	}
	ok("g: back to the first month, and no further", n === 13 && /2025年11月/.test(await v.text("#calMon")), [n, await v.text("#calMon"), Date.now() - t0]);
	await v.go("#room");
	await v.js(`()=>{Bar.open("cal");return 1}`);
	await wait(700);
	ok("g: カレンダー in その他 opens 記録 at this month", /2026年12月/.test(await v.text("#calMon")) && (await v.p.evaluate(() => { const r = document.querySelector("#calMon").getBoundingClientRect(); return location.hash === "#log" && r.top > 40 && r.top < innerHeight / 2; })));
	/* the same entry on the page itself: the address does not change */
	await v.press("#calPrev");
	await v.press("#calPrev");
	await v.js(`()=>{Bar.open("cal");return 1}`);
	await wait(300);
	const again = await v.text("#calMon");
	await v.go("#room");
	await v.go("#log");
	ok("g: カレンダー on the page 記録 goes back to this month, and the next visit begins with 今週", /2026年12月/.test(again) && (await v.js("()=>logT")) === "week", [again, await v.js("()=>logT")]);
	const bad = () => v.p.evaluate(() => [...document.querySelectorAll("#v-log *")].filter(e => e.getClientRects().length && (e.getBoundingClientRect().right > innerWidth + 1 || (e.matches("button,select,input:not([type=checkbox])") && !e.matches(".d") && e.getBoundingClientRect().height < 43.5))).map(e => e.id || e.className || e.tagName));
	for (const [w, h] of [[390, 844], [320, 568], [360, 640], [844, 390], [768, 1024], [1280, 800]]) {
		await v.p.setViewportSize({width: w, height: h});
		await wait(500);
		await side(v, "week");
		await v.shot(`week-${w}`, true);
		const x = [...(await bad())];
		await side(v, "all");
		await v.shot(`page-${w}`, true);
		x.push(...(await bad()));
		ok(`g: ${w}: nothing wider than the screen, every button 44 px high`, !x.length, x.slice(0, 6));
	}
	ok("g: no English, nothing nameless", !/undefined|NaN|\[object|[A-Za-z]{3,}/.test((await v.p.evaluate(() => document.querySelector("#v-log").innerText)).replace(/Focusfamily/g, "")), "");
	await end(v, "g");
}
if (on("h")) {
	/* a visitor of the version before: the whole record in the queue, a to-do without subject and length */
	const old = rec("2026-12-23T10:00", 60, "英語", {id: "r1"}),
		far = rec("2026-12-10T10:00", 50, "英語", {id: "r0"}),
		long = [...Array(20)].map((_, i) => rec(DAY.shift("2026-09-01", i) + "T10:00", 600, "数学", {id: "l" + i})),
		v = await app("2026-12-23T18:00", {sessions: [...long, far, old], outbox: [old], prefs: {...BASE, todo: {day: "2026-12-23", items: [{id: "t1", t: "数学のワーク 30分", done: false}]}}}, 390, 664, "#log");
	ok("h: a whole record in the queue is its id after the start", (await v.get("outbox")).join() === "r1", await v.get("outbox"));
	await v.js(`()=>{store.set("outbox",[${JSON.stringify(old)}]);Rec.edit("r1",{min:20});return 1}`);
	ok("h: also one that comes in later is sent as it is now", (await v.get("outbox")).join() === "r1", await v.get("outbox"));
	await v.js(SERVER);
	await v.js(`async()=>{Rec.drop("r1");Rec.done();await Presence.flush();return 1}`);
	await wait(300);
	ok("h: deleted before it was sent: it never reaches the server", !(await v.p.evaluate(() => window.srvRows.r1)) && !(await v.get("outbox")).length, await v.p.evaluate(() => window.srvLog));
	await v.js("()=>{renderLog();return 1}");
	/* old to-dos */
	await v.press("#v-log [data-tdgo]");
	const s = await v.js(`()=>({m:S.mode,j:$("subj").value})`);
	ok("h: a to-do from before brings its subject and its length", s.m === 30 && s.j === "b", s);
	/* sizes */
	const size = async () => {
		await side(v, "week");
		const a = await v.p.evaluate(() => {
			const h = s => document.querySelector(s).getBoundingClientRect();
			return {box: h("#v-log .td label").width, add: h("#b-recT").bottom + scrollY - h("#menu").top};
		});
		await side(v, "all");
		return {...a, ...(await v.p.evaluate(() => ({day: document.querySelector("#calGrid button.d, #calGrid span.d").getBoundingClientRect().width, unit: document.querySelector("#s-total small").getClientRects().length, total: document.querySelector("#s-total").textContent})))};
	};
	for (const w of [390, 375, 360, 320]) {
		await v.p.setViewportSize({width: w, height: 664});
		await wait(300);
		const x = await size();
		ok(`h: ${w}: the unit in one line, the box of a to-do 44 px, 記録を足す on the first screen, the days ${w < 360 ? "40 px wide (and 58 px high), inside the common margin" : "44 px"}`, x.unit === 1 && x.box >= 43.9 && x.add <= 0 && x.day >= (w < 360 ? 39.9 : 43.9) && x.total === "200時間", x);
		if (w !== 375) await v.shot("top-" + w);
		await v.p.evaluate(() => document.querySelector("#lgMonth").scrollIntoView());
		if (w < 375) await v.shot("month-" + w);
	}
	await v.p.setViewportSize({width: 1280, height: 800});
	/* the keyboard stays in the list */
	const at = () => v.p.evaluate(() => document.activeElement.dataset.rec || document.activeElement.id || document.activeElement.tagName);
	await v.p.focus("[data-rec=r0]");
	await v.p.keyboard.press("Enter");
	await wait(300);
	ok("h: without a server nothing is said about the ranking", !/ランキング|ボード/.test(await v.text("#recNote")));
	await v.p.fill("#recMin", "45");
	await v.p.press("#recMin", "Enter");
	await wait(400);
	ok("h: after saving, the keyboard is on the record", (await at()) === "r0" && (await v.get("sessions")).find(x => x.id === "r0").min === 45, await at());
	await v.js("()=>{Presence.cfg=Presence.cfg||{};RecSheet.open(sessions.find(s=>s.id==='r0'));return 1}");
	ok("h: older than three days: the sheet says what a correction does to the ranking", /友だちとのボードには入らなくなります/.test(await v.text("#recNote")), await v.text("#recNote"));
	await v.press("#recDel");
	const u = await at();
	await wait(5700);
	ok("h: 元に戻す has the keyboard, and after it the head of the list", u === "recUndo" && (await at()) === "histT", [u, await at()]);
	/* deleted in another tab while its sheet is open */
	await v.js(`()=>{Rec.add({subj:"a",subjName:"英語",cat:"lang",min:15,memo:"",start:now()-9e5,end:now()});renderLog();RecSheet.open(sessions.at(-1));return 1}`);
	await v.js("()=>{gone[RecSheet.row.id]=Date.now()+5;store.set('gone',gone);setRows(LOG.join(sessions,[],gone));store.set('sessions',sessions);return 1}");
	const n = (await v.get("sessions")).length;
	await v.press("#recOk");
	await wait(300);
	ok("h: a record that is gone is not called corrected", /べつの画面で消されています/.test(await v.p.evaluate(() => document.body.innerText)) && !(await v.js(`()=>$("recD").open`)) && (await v.get("sessions")).length === n);
	await end(v, "h");
}
console.log(fail ? `${fail} failed` : "all passed");
process.exit(fail ? 1 : 0);
