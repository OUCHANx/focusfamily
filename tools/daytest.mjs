/* Today's goal, the three small tasks, the rhythm of the week and the sums of あかり. One line per check; exits 1 when one fails.
   node tools/daytest.mjs [outdir]      (CHROME=/path/to/chrome; ONLY=a,b to run some parts; ROOT=/other/checkout)
   a  the rules alone (js/day.js, no browser): sums, proposed goals, 04:00, the week, missed days, the changing task, each task paid once
   b  saved data of today's users: looks and quests that were open stay open, nothing is paid or stamped for days before, the points stay
   c  sessions in the app over 04:00, over missed days and into a new week: stamp, tasks, points, reward card, きろく, calendar; nowhere a word of loss
   d  the sheet of today's goal: change, limits, a lower goal that is reached at once, a higher one that waits for tomorrow; to-do; no ring while a session runs
   e  はなれた時間 stands in the record and takes nothing away */
import fs from "fs";
import http from "http";
import path from "path";
import {ROOT, launch, visitor, wait} from "./tap.mjs";
const DAY = await import(path.join(ROOT, "js/day.js")),
	OUT = process.argv[2] || path.join(ROOT, "tools/shots/day"),
	ONLY = (process.env.ONLY || "").split(",").filter(Boolean),
	on = k => !ONLY.length || ONLY.includes(k);
fs.mkdirSync(OUT, {recursive: true});
let fail = 0;
const ok = (name, good, x = "") => {
	if (!good) fail++;
	console.log(good ? "ok  " : "FAIL", name, good ? "" : typeof x === "string" ? x : JSON.stringify(x));
};
setTimeout(() => {
	console.log("FAIL timeout");
	process.exit(1);
}, 280e3);
const at = s => Date.parse(s + "+09:00"),
	/* the study day in Japan */
	key = ms => new Date(ms + 5 * 36e5).toISOString().slice(0, 10),
	rec = (s, min, subjName = "英語", o = {}) => ({id: s + min, start: at(s), end: at(s) + min * 6e4, min, subj: "", subjName, cat: "lang", memo: "", mode: min, pauses: 0, pausedMin: 0, leaves: 0, seat: 3, map: "grand", ...o}),
	LOSS = /途切れ|とぎれ|失敗|連続|サボ|やり残し/;

if (on("a")) {
	ok("a: finish bonus by length", [5, 14, 15, 24, 25, 49, 50, 89, 90, 180].map(DAY.bonusOf).join() === "0,0,5,5,10,10,20,20,30,30");
	/* cutting 90 minutes into pieces never pays more than doing them in one go */
	const per = n => (n + DAY.bonusOf(n)) / n;
	ok("a: 25 minutes and more pay better than short ones", per(25) >= per(15) && per(15) > per(5) && per(50) >= per(25), [5, 15, 25, 50, 90].map(per));
	ok("a: goals proposed from the big goal", ["juken", "teiki", "shikaku", "read", "other", undefined].map(goal => DAY.goalOf({goal})).join() === "60,30,45,20,30,30");
	ok("a: an own goal stays between 15 and 480", [1, 62, 9999].map(goalMin => DAY.goalOf({goal: "juken", goalMin})).join() === "15,60,480");
	const T = DAY.tally([rec("2026-12-23T03:59", 10), rec("2026-12-23T04:00", 20), rec("2026-12-23T23:50", 25, "数学"), rec("2026-12-24T01:30", 5)], key);
	ok("a: the day begins at 04:00", T.get("2026-12-22").min === 10 && T.get("2026-12-23").min === 50 && T.get("2026-12-23").subj.size === 2 && !T.has("2026-12-24"), [...T]);
	ok("a: Monday, also over the year", DAY.monday("2027-01-03") === "2026-12-28" && DAY.monday("2026-12-28") === "2026-12-28" && DAY.shift("2026-12-31", 1) === "2027-01-01");
	/* weeks: 14 Dec 2026 is a Monday */
	const week = (days, today, keep) => DAY.rhythm(DAY.tally(days.map(d => rec(`2026-${d}T12:00`, 25)), key), today, keep);
	let r = week(["11-30", "12-01", "12-03", "12-04", "12-06", "12-07", "12-08", "12-10", "12-12", "12-13"], "2026-12-15");
	ok("a: two free days a week do not end the row", r.run === 2 && r.best === 2 && r.weeks === 2 && r.n === 0 && !r.met, r);
	r = week(["11-30", "12-01", "12-03", "12-04", "12-06", "12-07", "12-08", "12-10", "12-12", "12-13", "12-14"], "2026-12-24");
	ok("a: after a poor week: the best and the sum stay", r.run === 0 && r.best === 2 && r.weeks === 2 && r.away === 10, r);
	r = week(["12-16", "12-17", "12-19"], "2026-12-20");
	ok("a: whoever begins on a Wednesday needs three days", r.need === 3 && r.met && r.run === 1, r);
	ok("a: on a Sunday one", week(["12-20"], "2026-12-20").met);
	r = week(["12-18", "12-19", "12-20", "12-21", "12-22"], "2026-12-23");
	ok("a: five days in a row over a weekend count as the best", r.bestDays === 5 && r.n === 2 && r.need === 5, r);
	ok("a: a saved best is never lowered", week([], "2026-12-23", {d: 7, w: 4}).bestDays === 7 && week([], "2026-12-23", {d: 7, w: 4}).best === 4);
	ok("a: yesterday and days away", week(["12-22"], "2026-12-23").yesterday === 25 && week(["12-22"], "2026-12-23").away === 1 && week(["12-23"], "2026-12-23").away === 0);
	/* the changing task */
	const S2 = [{name: "英語"}, {name: "数学"}],
		none = new Map();
	ok("a: by turns a second subject and a to-do", new Set(["2026-12-23", "2026-12-24"].map(k => DAY.moreOf(none, k, S2).m)).size === 2);
	ok("a: with one subject always a to-do", ["2026-12-23", "2026-12-24"].every(k => DAY.moreOf(none, k, [S2[0]]).m === "todo"));
	const H = DAY.tally([rec("2026-12-22T12:00", 25, "数学", {feel: "hard"}), rec("2026-12-23T12:00", 9, "数学")], key);
	ok("a: hard yesterday: ten minutes of it", DAY.moreOf(H, "2026-12-23", S2).m === "review" && DAY.moreOf(H, "2026-12-23", S2).s === "数学" && DAY.moreOf(H, "2026-12-24", S2).m !== "review");
	const log = {},
		P = {goal: "read", subjects: S2},
		day = (rows, k, x = {}) => ({T: DAY.tally(rows, key), log, k, P, ...x});
	let rows = [rec("2026-12-23T12:00", 15)];
	ok("a: 15 of 20 minutes: not reached", DAY.note(day(rows, "2026-12-23")) === false && DAY.dayOf(day(rows, "2026-12-23")).left === 5);
	ok("a: one task paid", DAY.settle({T: DAY.tally(rows, key), log, today: "2026-12-23", P}).map(x => x.id).join() === "one");
	rows.push(rec("2026-12-24T03:50", 10));
	ok("a: the session before 04:00 closes the goal of the day before", DAY.note(day(rows, "2026-12-23")) === true && DAY.note(day(rows, "2026-12-23")) === false && log["2026-12-23"].g === 20, log);
	ok("a: and is paid on the next day, once", DAY.settle({T: DAY.tally(rows, key), log, today: "2026-12-24", P}).map(x => x.id + x.pay).join() === "goal10" && !DAY.settle({T: DAY.tally(rows, key), log, today: "2026-12-24", P}).length);
	P.goal = "juken";
	ok("a: a reached day stays reached with a higher goal", DAY.dayOf(day(rows, "2026-12-23")).done && DAY.dayOf(day(rows, "2026-12-24")).goal === 60);
	ok("a: nonsense in the log is thrown out", JSON.stringify(DAY.clean({x: 1, "2026-13-45": {}, "2026-12-23": {g: "a", m: "z", p: 3, t: 1}, "2026-12-22": null})) === '{"2026-12-23":{"t":1}}');
}

/* ---------- in the app: one server, no 3D (these checks are about the day), a clock that can be moved ---------- */
const MIME = {".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".webp": "image/webp", ".png": "image/png", ".css": "text/css"},
	srv = http
		.createServer((q, s) => {
			const u = decodeURIComponent(new URL(q.url, "http://x").pathname);
			if (u === "/config.js") return s.end("window.FOCUSFAMILY_CONFIG={};");
			const f = path.join(ROOT, u === "/" ? "index.html" : u);
			if (u.endsWith(".glb") || !f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) {
				s.writeHead(404);
				return s.end();
			}
			s.writeHead(200, {"content-type": MIME[path.extname(f)] || "application/octet-stream"});
			if (!f.endsWith("index.html")) return fs.createReadStream(f).pipe(s);
			/* one more line in the program lets a check look inside; the policy of the page would refuse it, so it is taken out here */
			const h = fs.readFileSync(f, "utf8").replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, ""),
				i = h.lastIndexOf("</script>");
			s.end(h.slice(0, i) + "window.__in=c=>eval(c);\n" + h.slice(i));
		})
		.listen(0),
	b = "bcde".split("").some(on) ? await launch() : null;
const PRE = "focusfamily.v1.",
	BASE = {nick: "テスト", onboarded: true, avatar: {hair: 1, hc: 3, skin: 0}, city: false, map: "grand", seat: 5, hints: {town: 3, room: 3, my: 3}, read: {1: 1}, instOk: 1, bk: {at: at("2026-12-23T12:00"), n: 1}, subjects: [{id: "a", name: "英語", cat: "lang", goal: 0}, {id: "b", name: "数学", cat: "sci", goal: 0}], curSubj: "a"},
	CITY = {items: [], inv: {}, akari: 100, coins: 0, seeded: true, starter: true, kkGift: true, nk: 1};
async function app(now, data, w = 390, h = 844) {
	const v = await visitor(b, w, h, {
		sw: "block",
		init: ([n, real, l, pre]) => {
			const R = Date,
				d = R.now.bind(R);
			let off = n - real;
			window.__to = t => (off = t - d());
			window.Date = class extends R {
				constructor(...a) {
					a.length ? super(...a) : super(d() + off);
				}
				static now() {
					return d() + off;
				}
			};
			if (!localStorage.getItem("test.set")) {
				localStorage.setItem("test.set", "1");
				for (const k in l) localStorage.setItem(pre + k, JSON.stringify(l[k]));
			}
		},
		arg: [at(now), Date.now(), data, PRE]
	});
	await v.p.goto(`http://127.0.0.1:${srv.address().port}/index.html#room`);
	await v.until(() => window.__in && document.getElementById("wallet")?.dataset.ok, null, 40000, "the page");
	await wait(900);
	v.js = f => v.p.evaluate(c => window.__in(c), `(${f})()`);
	v.get = k => v.p.evaluate(x => JSON.parse(localStorage.getItem(x) || "null"), PRE + k);
	v.to = s => v.p.evaluate(t => window.__to(t), at(s));
	v.shot = n => v.p.screenshot({path: path.join(OUT, n + ".png")});
	v.has = s => v.p.evaluate(x => [...document.querySelectorAll(x)].some(e => e.getClientRects().length), s);
	/* a session of m minutes from this moment, ended by the clock */
	v.study = async (from, m, to, subj = "a") => {
		await v.to(from);
		await v.js(`()=>{document.querySelectorAll("dialog[open]").forEach(d=>d.close());$("reward").hidden=true;S={phase:"idle",mode:${m},custom:40,subj:"${subj}",memo:""};saveS();P.curSubj="${subj}";renderSubjSelect();begin()}`);
		await v.to(to);
		await v.js("()=>{loop()}");
		await v.until(() => !document.querySelector("#reward").hidden, null, 6000, "the card").catch(() => {});
		await wait(400);
		return v.text("#reward");
	};
	return v;
}
const end = async (v, n) => {
	ok(`${n}: no errors on the page`, !v.errs.length, v.errs);
	await v.ctx.close();
};

if (on("b")) {
	/* before: 夜更かしの星 opened with a streak of 3 days, 雨の日の散歩人 with 7, 学園 with 10 sessions of any length */
	const old = [...["08", "09", "10", "11", "12", "13", "14"].map(d => rec(`2026-12-${d}T20:00`, 5)), rec("2026-12-23T10:00", 40), rec("2026-12-23T11:00", 5), rec("2026-12-23T12:00", 5)],
		v = await app("2026-12-23T18:00", {prefs: {...BASE, v: 3, goal: "other", qc: {"1-first": true}}, sessions: old, mycity: CITY});
	const s = await v.js(`()=>{const l=Day.looks();return {v:P.v,rh:P.rh,l,open:["sleepy","rainy","campus","studio"].map(k=>AVM.skinStatus(k,l).open),ak:MC.akari,days,streak5:Quests.CH[2].qs[1].get(),first:Quests.CH[0].qs[0].get(),now:Day.now()}}`);
	ok("b: the step ran once and wrote down the best row and the short sessions", s.v === 4 && s.rh.d === 7 && s.rh.s === 9, s);
	ok("b: looks from a row or from 10 sessions stay open, the others not", s.open.join() === "true,true,true,false", s.open);
	ok("b: the quests that counted before still count", s.streak5 === 5 && s.first >= 1, s);
	ok("b: nothing is paid or stamped for days before", s.ak === 100 && !Object.keys(s.days).length, s);
	ok("b: today counts at once: 50 of 30 minutes", s.now.done && s.now.min === 50 && s.now.goal === 30, s.now);
	await v.p.reload();
	await v.until(() => window.__in, null, 40000, "again");
	await wait(600);
	ok("b: nothing changes at the next start", JSON.stringify(await v.js("()=>[P.v,P.rh,MC.akari]")) === JSON.stringify([4, s.rh, 100]));
	await end(v, "b");
	const n = await app("2026-12-23T18:00", {});
	ok("b: a new visitor", await n.js("()=>P.v===4&&P.rh.d===0&&Day.now().goal===30&&!Day.week().n"));
	ok("b: no ring before the first session", !(await n.has("#placeChip .ring")));
	await end(n, "b new");
}

if (on("c")) {
	/* Sunday 13 December 2026: the first session ever */
	const v = await app("2026-12-13T20:00", {prefs: {...BASE, goal: "other"}, mycity: CITY}),
		ak = () => v.js("()=>MC.akari");
	let r = await v.study("2026-12-13T20:00", 25, "2026-12-13T20:25");
	ok("c: the first card only explains: no task on it, 25 + 10", !/今日のタスク|1回集中する \+|今日の目標/.test(r) && (await ak()) === 135, [r, await ak()]);
	/* 23:50 to 00:15, still Sunday: the goal of 30 is reached, both tasks come with this card */
	r = await v.study("2026-12-13T23:50", 25, "2026-12-14T00:15", "b");
	await v.shot("goal-reached");
	ok("c: the stamp and the word that it is enough", /きょうの目標、達成！/.test(r) && /もう十分です/.test(r) && (await v.has("#reward .stamp")), r);
	ok("c: the tasks are paid with the card", /1回集中する \+5/.test(r) && /今日の目標まで集中する \+10/.test(r), r);
	const more = (await v.get("days"))["2026-12-13"].m === "subject" ? 5 : 0;
	ok("c: and stand in the points", (await ak()) === 135 + 35 + 15 + more, await ak());
	ok("c: the day is still Sunday", (await v.js("()=>Day.now().k")) === "2026-12-13" && (await v.js("()=>Day.week().n")) === 1);
	/* 03:50 to 04:15: the session belongs to Sunday, the new day is empty */
	const a0 = await ak();
	r = await v.study("2026-12-14T03:50", 25, "2026-12-14T04:15");
	ok("c: over 04:00: the card speaks of the day the session began in", /達成しました（75分）/.test(r) && !/タスク|\+5/.test(r) && (await ak()) === a0 + 35, [r, (await ak()) - a0]);
	const n = await v.js("()=>({d:Day.now(),w:Day.week()})");
	ok("c: 04:15 is Monday, with three fresh tasks", n.d.k === "2026-12-14" && n.d.min === 0 && n.d.tasks.every(x => !x.done && !x.paid) && n.w.n === 0 && n.w.best === 1, n);
	await v.p.evaluate(() => (location.hash = "#log"));
	await wait(500);
	ok("c: a new week begins with a word, the best stays", (await v.text("#s-week")) === "これから" && /最高 1週/.test(await v.text("#s-best")), [await v.text("#s-week"), await v.text("#s-best")]);
	await v.p.evaluate(() => (location.hash = "#room"));
	await wait(300);
	/* Monday, Tuesday, then nothing until Friday, Saturday, Sunday: five days */
	for (const d of [14, 15, 18, 19, 20]) r = await v.study(`2026-12-${d}T17:00`, 25, `2026-12-${d}T17:25`);
	let w = await v.js("()=>Day.week()");
	ok("c: two free days in the week: reached, two weeks in a row", w.n === 5 && w.met && w.run === 2 && w.best === 2, w);
	ok("c: below the goal the card says how far it is", /今日の目標 25 \/ 30分/.test(r) && !/達成/.test(r), r);
	/* ten days away */
	await v.to("2026-12-30T17:00");
	w = await v.js("()=>Day.week()");
	ok("c: ten days away: the best and the sum are still there", w.run === 0 && w.best === 2 && w.weeks === 2 && w.away === 10, w);
	r = await v.study("2026-12-30T17:00", 15, "2026-12-30T17:15");
	ok("c: 15 minutes pay 5 more", /\+20/.test(r), r);
	const words = [];
	words.push(r, await v.js('()=>{openDay();return $("day").innerText}'));
	await v.shot("sheet");
	await v.js('()=>{$("day").close();openCal();return 1}');
	await wait(300);
	await v.shot("calendar");
	const cal = await v.p.evaluate(() => ({t: document.querySelector("#cal").innerText, n: document.querySelectorAll("#calGrid .stamp").length}));
	ok("c: the calendar has one stamp, on the reached day", cal.n === 1 && /目標達成 1日/.test(cal.t), cal);
	await v.p.evaluate(() => (document.querySelector("#cal").close(), (location.hash = "#log")));
	await wait(400);
	words.push(cal.t, await v.p.evaluate(() => document.querySelector("#v-log").innerText));
	await v.js('()=>{$("cal").open||0;openStore("closet");return 1}');
	words.push(await v.js('()=>$("shop").innerText'), await v.js('()=>{$("shop").close();openQuests();return $("quests").innerText}'));
	ok("c: no word of loss anywhere", !words.some(x => LOSS.test(x)), words.map(x => x.match(LOSS)));
	ok("c: others are not told the days", !/Day\.|week\(\)/.test(await v.js("()=>String(Presence.sendProfile)")) && /p_streak: 0/.test(await v.js("()=>String(Presence.sendProfile)")));
	await end(v, "c");
}

if (on("d")) {
	const v = await app("2026-12-23T18:00", {prefs: {...BASE, v: 3, goal: "juken", akTold: true, closetOpen: true, todo: {day: "2026-12-23", items: [{t: "英単語 50個", done: false}]}}, sessions: [rec("2026-12-23T10:00", 25)], mycity: CITY});
	ok("d: the ring stands in the chip of the room, with its words", (await v.has("#placeChip .ring")) && /今日の目標 25 \/ 60分/.test(await v.p.evaluate(() => document.querySelector("#placeChip").textContent)));
	await v.js("()=>{openDay()}");
	await wait(300);
	ok("d: 60 minutes proposed for 受験, 35 left", /あと35分/.test(await v.text("#day")) && /「受験」/.test(await v.text("#day")), await v.text("#day"));
	const size = await v.p.evaluate(() => ["#dayLess", "#dayMore", "#dayMin", "#day .close"].map(s => document.querySelector(s).getBoundingClientRect().height));
	ok("d: every control is 44 px high", size.every(h => h >= 43.5), size);
	const a0 = await v.js("()=>MC.akari");
	await v.tap("#dayMore");
	ok("d: ＋ adds five minutes", (await v.get("prefs")).goalMin === 65 && /65分|1時間5分/.test(await v.text("#dayMinV")), await v.text("#dayMinV"));
	/* a lower goal that is already done: stamp and pay at once (the task of the first session was paid with the first change) */
	await v.p.evaluate(() => {
		const e = document.querySelector("#dayMin");
		e.value = 25;
		e.dispatchEvent(new Event("input"));
		e.dispatchEvent(new Event("change"));
	});
	await wait(500);
	ok("d: a goal of 25 is reached now: 今日の目標、達成！ and 15 あかり", /今日の目標、達成！/.test(await v.text("#day")) && (await v.js("()=>MC.akari")) === a0 + 15, [await v.text("#day"), (await v.js("()=>MC.akari")) - a0]);
	await v.p.evaluate(() => {
		const e = document.querySelector("#dayMin");
		e.value = 480;
		e.dispatchEvent(new Event("input"));
		e.dispatchEvent(new Event("change"));
	});
	await wait(300);
	ok("d: a higher goal starts tomorrow, today stays reached and is not paid twice", /明日からです/.test(await v.text("#day")) && (await v.js("()=>MC.akari")) === a0 + 15 && (await v.p.evaluate(() => document.querySelector("#dayMore").disabled)), await v.text("#day"));
	await v.shot("sheet-reached");
	await v.js('()=>{$("day").close()}');
	/* a to-do: paid once, on a day whose changing task it is */
	const isTodo = (await v.js("()=>Day.now().tasks[2].kind")) === "todo";
	if (!isTodo) await v.to("2026-12-24T18:00");
	await v.js("()=>{todoList();Day.note();renderTodo()}");
	const a1 = await v.js("()=>MC.akari"),
		tick = () => v.p.evaluate(() => {
			const c = [...document.querySelectorAll("[data-td]")][0];
			c.checked = !c.checked;
			c.dispatchEvent(new Event("change", {bubbles: true}));
		});
	await tick();
	await wait(200);
	await tick();
	await tick();
	await wait(300);
	ok("d: one to-do pays 5, once", (await v.js("()=>MC.akari")) === a1 + 5, (await v.js("()=>MC.akari")) - a1);
	/* while a session runs: no ring, no message about points */
	await v.to("2026-12-25T18:00");
	await v.js("()=>{begin()}");
	await wait(500);
	ok("d: no ring while a session runs", (await v.timer()) === "focus" && !(await v.has(".ring")));
	await end(v, "d");
}

if (on("e")) {
	const v = await app("2026-12-23T18:00", {prefs: {...BASE, v: 3, goal: "other", akTold: true, closetOpen: true}, sessions: [rec("2026-12-22T10:00", 25)], mycity: CITY}),
		hide = x => v.p.evaluate(h => {
			Object.defineProperty(document, "hidden", {configurable: true, get: () => h});
			document.dispatchEvent(new Event("visibilitychange"));
		}, x);
	const a0 = await v.js("()=>MC.akari");
	await v.js('()=>{S={phase:"idle",mode:50,custom:40,subj:"a",memo:""};begin()}');
	await v.to("2026-12-23T18:05");
	await hide(true);
	await v.to("2026-12-23T18:17");
	await hide(false);
	await v.to("2026-12-23T18:30");
	await hide(true);
	/* the timer runs out behind the dark screen, the student looks half an hour later */
	await v.to("2026-12-23T19:20");
	await hide(false);
	await wait(800);
	const s = (await v.get("sessions")).at(-1);
	ok("e: 12 + 20 minutes away, 50 recorded", s.min === 50 && s.away === 32, s);
	ok("e: with the full reward (50 + 20, and the tasks 5 + 10)", (await v.js("()=>MC.akari")) === a0 + 85, (await v.js("()=>MC.akari")) - a0);
	await v.p.evaluate(() => (location.hash = "#log"));
	await wait(500);
	ok("e: きろく says it, with a kind explanation", /はなれた時間 32分/.test(await v.text("#hist")) && /紙で勉強していた時間も入ります/.test(await v.text("#awayNote")), await v.text("#hist"));
	ok("e: it is kept in a backup and not sent", (await v.js("()=>cleanRows(sessions).at(-1).away")) === 32 && !/away/.test(await v.js("()=>String(Presence.flushSessions)")));
	await end(v, "e");
}
await b?.close();
srv.close();
console.log(fail ? `${fail} failed` : "all good");
process.exit(fail ? 1 : 0);
