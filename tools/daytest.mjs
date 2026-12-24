/* Today's goal, the three small tasks, the rhythm of the week and the sums of あかり. One line per check; exits 1 when one fails.
   node tools/daytest.mjs [outdir]      (CHROME=/path/to/chrome; ONLY=a,b to run some parts; ROOT=/other/checkout)
   a  the rules alone (js/day.js, no browser): sums, proposed goals, 04:00, the week, missed days, the changing task, each task paid once
   b  saved data of today's users: looks and quests that were open stay open, nothing is paid or stamped for days before, the points stay
   c  sessions in the app over 04:00, over missed days and into a new week: stamp, tasks, points, reward card, 記録, calendar; nowhere a word of loss
   d  the sheet of today's goal: change, limits, a lower goal that is reached at once, a higher one that waits for tomorrow; to-do; no ring while a session runs
   e  離れた時間 stands in the record and takes nothing away
   f  kind at night and on long days: one line once a night, the quiet answer is the main one, a longer break; never fewer あかり, もう1回 always there
   g  the quiet first day and the first reward in three cards: what あかり are for, the name of the character, tomorrow; quests and tasks paid in the card; one offer at a time
   h  the welcome card: not on the first day, once a day, one tap to the running timer; ten minutes after three days away; never over a session
   i  the line about tomorrow and its calendar file
   j  the road alone (js/journey.js, js/story.js, no browser): stations, steps of the character, never a far number, every page with its own picture, words that must not come back
   k  the road on the reward card: what opened, the next station, 読む, the reader, dots; nothing about it at a time to rest
   l  the page 物語 at six sizes; saved data of today's users: the right step, read chapters stay read, no news of old things; the moods of the character */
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
}, 540e3);
const at = s => Date.parse(s + "+09:00"),
	/* the study day in Japan */
	key = ms => new Date(ms + 5 * 36e5).toISOString().slice(0, 10),
	rec = (s, min, subjName = "英語", o = {}) => ({id: s + min, start: at(s), end: at(s) + min * 6e4, min, subj: "", subjName, cat: "lang", memo: "", mode: min, pauses: 0, pausedMin: 0, leaves: 0, seat: 3, map: "grand", ...o}),
	QUESTS = {qc: Object.fromEntries("1-first 1-read 1-home 1-decor 1-exam 2-hour 2-streak2 2-friend 2-gift 3-five 3-streak5 3-open5 3-rooms3".split(" ").map(k => [k, true])), qb: {1: true, 2: true, 3: true}},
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
	b = "bcdefghiklm".split("").some(on) ? await launch() : null;
const PRE = "focusfamily.v1.",
	/* helloD: the welcome card has been seen; part h takes it out */
	BASE = {helloD: "2999-12-31", nick: "テスト", onboarded: true, avatar: {hair: 1, hc: 3, skin: 0}, city: false, map: "grand", seat: 5, hints: {town: 3, room: 3, my: 3}, read: {1: 1}, instOk: 1, bk: {at: at("2026-12-23T12:00"), n: 1}, subjects: [{id: "a", name: "英語", cat: "lang", goal: 0}, {id: "b", name: "数学", cat: "sci", goal: 0}], curSubj: "a"},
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
/* what was finished with the session: one line on the card, the names one by one behind it */
const done = v => v.p.evaluate(() => document.querySelector("#reward .rtasks ul")?.textContent.replace(/\s+/g, " ") || "");
const end = async (v, n) => {
	ok(`${n}: no errors on the page`, !v.errs.length, v.errs);
	await v.ctx.close();
};

if (on("b")) {
	/* before: 星を数える人 (sleepy) opened with a streak of 3 days, 雨の日の散歩人 with 7, 学園 with 10 sessions of any length */
	const old = [...["08", "09", "10", "11", "12", "13", "14"].map(d => rec(`2026-12-${d}T20:00`, 5)), rec("2026-12-23T10:00", 40), rec("2026-12-23T11:00", 5), rec("2026-12-23T12:00", 5)],
		v = await app("2026-12-23T18:00", {prefs: {...BASE, v: 3, goal: "other", qc: {"1-first": true}}, sessions: old, mycity: CITY});
	const s = await v.js(`()=>{const l=Day.looks();return {v:P.v,rh:P.rh,l,open:["sleepy","rainy","campus","studio"].map(k=>AVM.skinStatus(k,l).open),ak:MC.akari,days,streak5:Quests.val(Quests.CH[2],Quests.CH[2].qs[1]),first:Quests.val(Quests.CH[0],Quests.CH[0].qs[0]),now:Day.now()}}`);
	ok("b: the step ran once and wrote down the best row and the short sessions", s.v === 5 && s.rh.d === 7 && s.rh.s === 9, s);
	ok("b: looks from a row or from 10 sessions stay open, the others not", s.open.join() === "true,true,true,false", s.open);
	ok("b: the quests that counted before still count", s.streak5 === 5 && s.first >= 1, s);
	ok("b: nothing is paid or stamped for days before", s.ak === 100 && !Object.keys(s.days).length, s);
	ok("b: today counts at once: 50 of 30 minutes", s.now.done && s.now.min === 50 && s.now.goal === 30, s.now);
	await v.p.reload();
	await v.until(() => window.__in, null, 40000, "again");
	await wait(600);
	ok("b: nothing changes at the next start", JSON.stringify(await v.js("()=>[P.v,P.rh,MC.akari]")) === JSON.stringify([5, s.rh, 100]));
	await end(v, "b");
	const n = await app("2026-12-23T18:00", {});
	ok("b: a new visitor", await n.js("()=>P.v===5&&P.rh.d===0&&Day.now().goal===30&&!Day.week().n"));
	ok("b: no ring before the first session", !(await n.has("#placeChip .ring")));
	await end(n, "b new");
}

if (on("c")) {
	/* Sunday 13 December 2026: the first session ever */
	const v = await app("2026-12-13T20:00", {prefs: {...BASE, goal: "other"}, mycity: CITY}),
		ak = () => v.js("()=>MC.akari");
	let r = await v.study("2026-12-13T20:00", 25, "2026-12-13T20:25");
	const q1 = await v.js("()=>Object.keys(P.qc).length*20");
	ok("c: the first card: 25 + 10, the first task and the first quests; no word about the goal", /できたこと \d+つ \+\d+/.test(r) && /はじめて15分以上集中する ?\+20/.test(await done(v)) && !/今日の目標/.test(r) && (await ak()) === 140 + q1, [r, await done(v), await ak()]);
	/* from here on only sessions and tasks */
	await v.js(`()=>{P.qc=${JSON.stringify(QUESTS.qc)};P.qb={1:true,2:true,3:true};MC.akari=140;saveP();saveMC()}`);
	/* 23:50 to 00:15, still Sunday: the goal of 30 is reached, the goal comes with this card */
	r = await v.study("2026-12-13T23:50", 25, "2026-12-14T00:15", "b");
	await v.shot("goal-reached");
	ok("c: the stamp and, at a quarter past midnight, the word to rest", /今日の目標、達成！/.test(r) && /きりのいいところで休みましょう/.test(r) && (await v.has("#reward .stamp")), r);
	ok("c: the task is paid with the card", !/1回集中する \+5/.test(r) && /今日の目標まで集中する \+10/.test(r), r);
	const more = (await v.get("days"))["2026-12-13"].m === "subject" ? 5 : 0;
	ok("c: and stand in the points", (await ak()) === 140 + 35 + 10 + more, await ak());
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
	ok("c: 15 minutes pay 5 more", /\+ ?20/.test(r), r);
	const words = [];
	words.push(r, await v.js('()=>{openDay();return $("day").innerText}'));
	await v.shot("sheet");
	await v.js('()=>{$("day").close();openCal();return 1}');
	await wait(600);
	await v.shot("calendar");
	const cal = await v.p.evaluate(() => ({t: document.querySelector("#lgMonth").innerText + document.querySelector("#calGrid").innerText, n: document.querySelectorAll("#calGrid .hit").length}));
	ok("c: the calendar has one stamp, on the reached day", cal.n === 1 && /目標達成 1日/.test(cal.t), cal);
	await v.p.evaluate(() => (location.hash = "#log"));
	await wait(400);
	words.push(cal.t, await v.p.evaluate(() => document.querySelector("#v-log").innerText));
	await v.js('()=>{openStore("closet");return 1}');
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
	const v = await app("2026-12-23T18:00", {prefs: {...BASE, ...QUESTS, v: 3, goal: "other", akTold: true, closetOpen: true}, sessions: [rec("2026-12-22T10:00", 25)], mycity: CITY}),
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
	await v.js('()=>{logTab("all");return 1}');
	ok("e: 記録 says it, with a kind explanation", /離れた時間 32分/.test(await v.text("#hist")) && /紙で勉強していた時間も入ります/.test(await v.text("#awayNote")), await v.text("#hist"));
	ok("e: it is kept in a backup and not sent", (await v.js("()=>cleanRows(sessions).at(-1).away")) === 32 && !/away/.test(await v.js("()=>String(Presence.flushSessions)")));
	await end(v, "e");
}

const LOW = [[390, 844], [390, 664], [360, 640], [320, 568], [844, 390], [1280, 800]],
	/* every answer of the card can be tapped, and the card stays on the screen */
	fits = async (v, sel, n) => {
		for (const [w, h] of LOW) {
			await v.p.setViewportSize({width: w, height: h});
			await wait(700);
			await v.shot(`${n}-${w}x${h}`);
			const bad = await v.p.evaluate(s => {
				const c = document.querySelector(s),
					r = c.getBoundingClientRect(),
					out = [];
				if (r.top < 0 || r.bottom > innerHeight + 0.5 || r.left < 0 || r.right > innerWidth) out.push(`card ${[r.left, r.top, r.right, r.bottom].map(Math.round)}`);
				for (const e of c.querySelectorAll("button,input")) {
					const b = e.getBoundingClientRect();
					if (!b.width) continue;
					if (b.height < 43.5) out.push(`${e.id || e.className || e.dataset.w} ${b.height} high`);
					const t = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2);
					if (e !== t && !e.contains(t) && !e.closest(".rbody")) out.push(`${e.id || e.className} covered by ${t?.id || t?.className}`);
				}
				if (c.scrollWidth > c.clientWidth + 1) out.push("too wide");
				const x = document.createElement("i");
				x.style.color = "var(--lamp)";
				document.body.append(x);
				const lamp = getComputedStyle(x).color;
				x.remove();
				const m = [...c.querySelectorAll(".btn")].filter(e => e.getClientRects().length && getComputedStyle(e).backgroundColor === lamp).length;
				if (m !== 1) out.push(`${m} strong buttons`);
				return out;
			}, sel);
			ok(`${n} ${w}x${h}: everything can be reached, one strong button`, !bad.length, bad);
		}
		await v.p.setViewportSize({width: 390, height: 844});
		await wait(300);
	},
	SEEN = {...BASE, v: 4, akTold: true, closetOpen: true, ch1: 2},
	main = v => v.p.evaluate(() => document.querySelector("#reward .btn.main")?.id);

if (on("f")) {
	ok("f: night is 23:00 to 04:00", [22, 23, 0, 3, 4, 12].map(DAY.nightAt).join() === "false,true,true,true,false,false");
	const row = (...a) => DAY.rowOf(a.map(([t, m]) => rec(t, m)));
	ok("f: a row ends with a break of four minutes", row(["2026-12-23T12:00", 50], ["2026-12-23T12:51", 50]) === 100 && row(["2026-12-23T12:00", 50], ["2026-12-23T12:55", 50]) === 50 && DAY.rowOf([]) === 0);
	ok("f: three hours are said once, then after six", [[170, 5], [185, 25], [210, 25], [365, 10]].map(([day, m]) => DAY.careOf({m, day, row: 25, hour: 15}) || "-").join() === "-,day,-,day");
	const v = await app("2026-12-23T22:20", {prefs: {...SEEN, ...QUESTS, goal: "other"}, sessions: [rec("2026-12-22T10:00", 25)], mycity: CITY}),
		ak = () => v.js("()=>MC.akari");
	let r = await v.study("2026-12-23T22:20", 25, "2026-12-23T22:45");
	ok("f: before 23:00 もう1回 is the main answer", (await main(v)) === "rwAgain" && !/おそい時間/.test(r), r);
	let a0 = await ak();
	r = await v.study("2026-12-23T23:10", 25, "2026-12-23T23:35");
	await v.shot("night");
	ok("f: at night one line, and the main answer is 今日はここまで", /おそい時間になりました。きりのいいところで休みましょう。/.test(r) && (await main(v)) === "rwRest" && /今日はここまで/.test(await v.text("#rwRest")), r);
	ok("f: もう1回 is still there, and nothing is paid less", (await v.has("#rwAgain")) && (await ak()) === a0 + 35 + (await v.js("()=>days['2026-12-23'].p")?.then(p => (p.goal ? 10 : 0) + (p.more ? 5 : 0))), [(await ak()) - a0]);
	ok("f: not both 「もう十分です」 and the line", !/もう十分です/.test(r), r);
	await v.tap("#rwRest");
	ok("f: 今日はここまで ends the break too", (await v.timer()) === "idle" && !(await v.has("#reward")));
	a0 = await ak();
	r = await v.study("2026-12-24T00:30", 25, "2026-12-24T00:55");
	ok("f: the line comes once a night, the order of the answers stays", !/おそい時間/.test(r) && (await main(v)) === "rwRest" && (await ak()) >= a0 + 35, r);
	/* the break ends at night: no question for one more */
	await v.js('()=>{$("reward").hidden=true}');
	await v.to("2026-12-24T01:05");
	await v.js("()=>{loop()}");
	await wait(1200);
	r = await v.text("#reward");
	ok("f: after a break at night: ここまでにしますか？", /ここまでにしますか？/.test(r) && !/もう1回やりますか/.test(r) && (await main(v)) === "rwRest", r);
	await v.shot("night-break");
	/* by day: 90 minutes without a break (with a goal that is far away: from a reached goal on the quiet answer is always the main one, part m) */
	await v.js("()=>{setGoal(480,true)}");
	await v.study("2026-12-24T14:00", 50, "2026-12-24T14:50");
	r = await v.study("2026-12-24T14:51", 50, "2026-12-24T15:41");
	ok("f: 100 minutes in a row: a break is the main answer, with ten minutes", /1時間40分続けて集中しました。すこし休みましょう。/.test(r) && (await main(v)) === "rwRest" && (await v.js("()=>Math.round((S.breakEnd-now())/6e4)")) === 10, r);
	await v.shot("long-row");
	await v.study("2026-12-24T15:55", 50, "2026-12-24T16:45");
	ok("f: after a break: as usual", (await main(v)) === "rwAgain");
	r = await v.study("2026-12-24T17:00", 50, "2026-12-24T17:50");
	ok("f: over three hours in a day: twenty minutes", /今日は3時間20分集中しました。長めに休みましょう。/.test(r) && (await main(v)) === "rwRest" && (await v.js("()=>Math.round((S.breakEnd-now())/6e4)")) === 20, r);
	await fits(v, "#reward", "card-care");
	await end(v, "f");
}

if (on("g")) {
	const v = await app("2026-12-23T16:00", {prefs: {...BASE, goal: "juken"}, mycity: {...CITY, akari: 0}}),
		tile = () => v.js('()=>{const d=$("drawer"),h=d.hidden;d.hidden=false;const s=getComputedStyle(d.querySelector("[data-go=store]")).display!=="none";d.hidden=h;return s}');
	ok("g: before the first session: no counter, no dot, no store", await v.js('()=>{P.city=true;updateMenu();const x=["wallet","qDot","qDot2"].every(i=>getComputedStyle($(i)).display==="none");P.city=false;return x}') && !(await tile()));
	let r = await v.study("2026-12-23T16:00", 25, "2026-12-23T16:25");
	const ak = await v.js("()=>MC.akari");
	ok("g: 1 of 3: the minutes, the sum, what あかり are for", /25 分 集中しました/.test(r) && /\+ ?35/.test(r) && /交換できます/.test(r) && !/生まれました|また来て/.test(r), r);
	ok("g: the first quests and the first task are paid in the card", /できたこと 4つ \+65/.test(r) && /はじめて15分以上集中する ?\+20/.test(await done(v)) && ak === 35 + 65, [r, await done(v), ak]);
	ok("g: nothing else is offered on it", !(await v.has("#reward .bkr")) && !(await v.has("#reward .rlink")));
	await fits(v, "#reward", "first-1");
	await v.tap("#rwGoOn");
	await wait(300);
	r = await v.text("#reward");
	ok("g: 2 of 3: the character is born and has a name to begin with", /灯り精が生まれました/.test(r) && (await v.has("#reward .spirit svg")) && !!(await v.p.inputValue("#rwNameIn")), r);
	const n0 = await v.p.inputValue("#rwNameIn");
	await v.tap("#rwOther");
	ok("g: another name with one tap", (await v.p.inputValue("#rwNameIn")) !== n0);
	await fits(v, "#reward", "first-2");
	await v.p.fill("#rwNameIn", "もう死にたい");
	await v.tap("#rwGoOn");
	await wait(400);
	ok("g: words of despair: help opens, nothing is stored", !JSON.stringify(await v.get("prefs")).includes("死にたい") && (await v.p.evaluate(() => !!document.querySelector("dialog[open]"))));
	await v.p.evaluate(() => document.querySelectorAll("dialog[open]").forEach(d => d.close()));
	await v.p.fill("#rwNameIn", "ほたるん");
	await v.tap("#rwGoOn");
	await wait(400);
	r = await v.text("#reward");
	ok("g: 3 of 3: tomorrow, and what is open now", /あしたも来ると、今週2日目です。/.test(r) && /クローゼット、ストア、クエストが開きました/.test(r) && (await tile()), r);
	ok("g: one offer: the exam date", (await v.has("#rwExam")) && !(await v.has("#rwPlan")) && !(await v.has("#reward .bkr")));
	await fits(v, "#reward", "first-3");
	await v.tap("#rwRest");
	await wait(300);
	ok("g: no fourth card behind it", !(await v.has("#reward")) && !(await v.has("#bcard")));
	await v.p.evaluate(() => (location.hash = "#story"));
	await wait(400);
	ok("g: the name stands on the page of the story, and can be changed there", /ほたるん/.test(await v.text("#spriteName")));
	await v.tap("#spriteEdit summary");
	await v.p.fill("#spriteIn", "ひより");
	await v.shot("story-name");
	await v.tap("#spriteForm .btn");
	ok("g: changed", /ひより/.test(await v.text("#spriteName")) && (await v.get("prefs")).spName === "ひより");
	await v.p.evaluate(() => (location.hash = "#room"));
	r = await v.study("2026-12-23T17:00", 25, "2026-12-23T17:25");
	ok("g: the second reward is one card", !(await v.has("#reward .rsteps")) && (await main(v)) === "rwAgain", r);
	await end(v, "g");
	/* とばす ends it at once */
	const s = await app("2026-12-23T16:00", {prefs: {...BASE, goal: "other"}, mycity: CITY});
	await s.study("2026-12-23T16:00", 25, "2026-12-23T16:25");
	await s.tap("#rwRest");
	await wait(300);
	ok("g: とばす: gone, and the break runs", !(await s.has("#reward")) && !(await s.has("#bcard")) && (await s.timer()) === "break");
	await end(s, "g skip");
}

if (on("h")) {
	const {helloD, ...P0} = SEEN,
		OLD = {...P0, goal: "teiki", testOn: false, day1: "2026-12-01", todo: {day: "2026-12-22", items: [{t: "英単語 50個", done: false}]}},
		TM = {phase: "idle", mode: 25, custom: 40, subj: "a", memo: ""},
		mon = [rec("2026-12-21T18:00", 25, "英語", {subj: "a"}), rec("2026-12-22T18:00", 33, "英語", {subj: "a", mode: 25})];
	let v = await app("2026-12-23T07:30", {prefs: {...OLD, city: true, seat: -1, lastRoom: "grand"}, sessions: mon, timer: TM, mycity: CITY});
	let x = await v.text("#bcard");
	ok("h: name, yesterday, the week, the first open to-do, one button", /おかえりなさい、テストさん/.test(x) && /きのうは33分、勉強しました。/.test(x) && /今週 2\/5日/.test(x) && /今日やること：英単語 50個/.test(x) && /英語・25分/.test(x) && /はじめる$/.test(x), x);
	await fits(v, "#bcard", "hello");
	await v.tap("#bcard .btn.main");
	await v.until(() => JSON.parse(localStorage.getItem("focusfamily.v1.timer")).phase === "focus", null, 20000, "the timer runs").catch(() => {});
	const tm = await v.get("timer");
	ok("h: one tap: seat and running timer", tm.phase === "focus" && tm.mode === 25 && tm.subjName === "英語" && (await v.get("prefs")).seat >= 0, tm);
	await v.p.reload();
	await v.until(() => window.__in, null, 40000, "again");
	await wait(1500);
	ok("h: never over a running session", !(await v.has("#bcard")) && (await v.timer()) === "focus");
	await end(v, "h");
	/* closed: once a day; the next morning on a page that stayed open */
	v = await app("2026-12-23T07:30", {prefs: OLD, sessions: mon, timer: TM, mycity: CITY});
	await v.tap("#bcard .x");
	await v.p.reload();
	await v.until(() => window.__in, null, 40000, "again");
	await wait(1500);
	ok("h: once a day", !(await v.has("#bcard")));
	await v.to("2026-12-24T03:30");
	await v.p.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
	await wait(900);
	ok("h: at half past three it is still the same day", !(await v.has("#bcard")));
	await v.to("2026-12-26T09:00");
	await v.p.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
	await wait(900);
	x = await v.text("#bcard");
	ok("h: four days later: glad to see you, ten minutes", /また会えてうれしいです。10分だけ、やってみませんか？/.test(x) && /10分だけはじめる/.test(x) && !/きのう|今週/.test(x) && !LOSS.test(x), x);
	await fits(v, "#bcard", "hello-away");
	await v.tap("#bcard .btn.main");
	await v.until(() => JSON.parse(localStorage.getItem("focusfamily.v1.timer")).phase === "focus", null, 20000, "ten minutes run").catch(() => {});
	const t2 = await v.get("timer");
	ok("h: ten minutes run", t2.phase === "focus" && t2.mode === 10 && t2.own?.mode === 25, t2);
	await end(v, "h away");
	/* the first day, a record of today, and somebody who never studied */
	v = await app("2026-12-23T07:30", {prefs: {...P0, day1: "2026-12-23"}, mycity: CITY});
	ok("h: never on the first day", !/おかえり/.test(await v.text("#bcard")));
	await end(v, "h first day");
	v = await app("2026-12-23T20:30", {prefs: OLD, sessions: [...mon, rec("2026-12-23T07:00", 25)], timer: TM, mycity: CITY});
	ok("h: not when today has a record", !(await v.has("#bcard")));
	await end(v, "h studied");
	v = await app("2026-12-23T07:30", {prefs: {...P0, day1: "2026-12-20"}, mycity: CITY});
	x = await v.text("#bcard");
	ok("h: nothing recorded yet: an invitation to ten minutes", /はじめての集中、10分だけやってみませんか？/.test(x) && !/今週/.test(x), x);
	await v.shot("hello-new");
	await end(v, "h new");
}

/* what an independent check found: the card asks for enough and not for more, shows what opened, and starts what the student knows */
if (on("m")) {
	const {helloD, ...P0} = SEEN,
		TM = {phase: "idle", mode: 25, custom: 40, subj: "a", memo: ""},
		OLD = {...P0, ...QUESTS, goal: "other", day1: "2026-12-01"},
		yest = [rec("2026-12-21T18:00", 25, "英語", {subj: "a", mode: 25}), rec("2026-12-22T18:00", 25, "英語", {subj: "a", mode: 25})],
		runs = v => v.until(() => JSON.parse(localStorage.getItem("focusfamily.v1.timer")).phase !== "idle", null, 20000, "it runs").catch(() => {}),
		again = async (v, to) => {
			await v.to(to);
			await v.p.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
			await wait(900);
			return v.text("#bcard");
		};
	/* 定期テスト, and nothing chosen by hand: the next morning goes on with the subject and the length of yesterday */
	let v = await app("2026-12-23T07:30", {prefs: {...OLD, goal: "teiki"}, sessions: yest, timer: TM, mycity: CITY}),
		x = await v.text("#bcard");
	ok("m: 定期テスト: the card offers yesterday's 25 minutes, not the whole timetable", /きのうと同じ・英語・25分[^]*はじめる/.test(x) && !/定期テスト/.test(x), x);
	ok("m: the card has a name and is read aloud", await v.p.evaluate(() => document.querySelector("#bcard").getAttribute("role") === "region" && /おかえりなさい/.test(document.getElementById(document.querySelector("#bcard").getAttribute("aria-labelledby")).textContent) && /おかえりなさい、テストさん。きのうは25分/.test(document.querySelector("#live").textContent)));
	await v.tap("#bcard .btn.main");
	await runs(v);
	x = await v.get("timer");
	ok("m: 定期テスト: one tap runs 25 minutes", x.phase === "focus" && x.mode === 25, x);
	await end(v, "m teiki");
	v = await app("2026-12-23T07:30", {prefs: {...OLD, goal: "teiki", testOn: true}, sessions: yest, timer: TM, mycity: CITY});
	ok("m: the timetable chosen by hand stays", /定期テスト[^]*はじめる/.test(await v.text("#bcard")));
	await end(v, "m teiki chosen");
	/* night: no card until four, then it comes on a page that stayed open */
	v = await app("2026-12-23T23:10", {prefs: OLD, sessions: yest, timer: TM, mycity: CITY});
	const night = [await v.has("#bcard")];
	for (const h of ["2026-12-24T00:30", "2026-12-24T03:59"]) night.push((await again(v, h)) !== "" && (await v.has("#bcard")));
	ok("m: 23:10, 0:30, 3:59: nobody is asked to study", !night.some(Boolean), night);
	ok("m: from four o'clock the card is there", /おかえりなさい/.test(await again(v, "2026-12-24T04:01")) && (await v.has("#bcard")));
	await end(v, "m night");
	/* the longest texts the app takes: the main button is in sight on every screen, nothing runs over its edge */
	v = await app("2026-12-23T07:00", {prefs: {...OLD, nick: "あいうえおかきくけこさし", city: true, seat: -1, lastRoom: "night", subjects: [{id: "a", name: "数学演習アドバンスト特進コース甲", cat: "sci", goal: 0}], todo: {day: "2026-12-22", items: [{t: "英語長文ハイパートレーニングの第3章を音読してから単語テストの勉強をする予定だ", done: false}]}}, sessions: [rec("2026-12-21T10:00", 85), rec("2026-12-22T10:00", 125, "数学演習アドバンスト特進コース甲", {subj: "a", mode: 25})], timer: TM, mycity: CITY});
	await fits(v, "#bcard", "hello-long");
	const cut = [];
	for (const [w, h] of LOW) {
		await v.p.setViewportSize({width: w, height: h});
		await wait(400);
		cut.push(await v.p.evaluate(() => {
			const c = document.querySelector("#bcard"),
				q = c.getBoundingClientRect(),
				b = c.querySelector(".btn.main"),
				r = b.getBoundingClientRect();
			return r.bottom <= q.bottom + 0.5 && r.top >= q.top && b.scrollWidth <= b.clientWidth + 1 && c.scrollWidth <= c.clientWidth + 1 && document.elementFromPoint(r.left + r.width / 2, r.bottom - 4)?.closest(".btn") === b;
		}));
	}
	ok("m: longest texts: the whole main button is in sight, no text over an edge", cut.every(Boolean), cut);
	await end(v, "m long");
	/* ten minutes are for this one session; もう1回 knows them, the usual length is back after that */
	v = await app("2026-12-28T17:00", {prefs: OLD, sessions: yest, timer: TM, mycity: CITY});
	await v.tap("#bcard .btn.main");
	await runs(v);
	/* the session has started some seconds after the tap */
	await v.to("2026-12-28T17:10:20");
	await v.js("()=>{loop()}");
	await v.until(() => !document.querySelector("#reward").hidden, null, 6000, "the card");
	await wait(400);
	x = await v.get("timer");
	ok("m: after the ten minutes the timer stands on the usual 25 again", x.phase === "break" && x.mode === 25 && x.custom === 40, x);
	await v.tap("#rwAgain");
	await runs(v);
	x = await v.get("timer");
	ok("m: もう1回 after it: ten once more", x.phase === "focus" && x.mode === 10 && x.own.mode === 25, x);
	await v.to("2026-12-28T17:21");
	await v.js("()=>{loop()}");
	await wait(900);
	await v.js('()=>{$("reward").hidden=true}');
	ok("m: the next morning: 25 minutes", /英語・25分/.test(await again(v, "2026-12-29T07:30")), await v.text("#bcard"));
	await end(v, "m ten");
	/* a new student with the things of a new home: nothing is paid for them */
	v = await app("2026-12-23T16:00", {prefs: {...BASE, goal: "juken"}});
	x = await v.study("2026-12-23T16:00", 25, "2026-12-23T16:25");
	ok("m: a new home: the first card does not pay for a thing that nobody placed", (await v.js("()=>MC.items.length")) === 8 && !/置く/.test(x) && !(await v.get("prefs")).qc?.["1-decor"], x);
	await v.js('()=>{$("reward").hidden=true;MC.items.push({k:MC.nk++,t:"bench",x:3,z:3,r:0,p:Date.now()});saveMC()}');
	x = await v.study("2026-12-23T16:31", 25, "2026-12-23T16:56");
	ok("m: placed by the student: paid", /できたこと 2つ|マイホームにものを1つ置く/.test(x) && !!(await v.get("prefs")).qc?.["1-decor"], x);
	/* the third session reaches the goal of a new student and opens the most: told right under the sum, whole and without scrolling */
	await v.js('()=>{$("reward").hidden=true;setGoal(75,true)}');
	x = await v.study("2026-12-23T17:05", 25, "2026-12-23T17:30");
	ok("m: the goal is reached: the quiet answer is the main one, nothing points further", /もう十分です/.test(x) && (await main(v)) === "rwRest" && /休憩する/.test(await v.text("#rwRest")) && (await v.has("#rwAgain")) && !(await v.has("#reward .rn")), x);
	const under = [];
	for (const [w, h] of LOW) {
		await v.p.setViewportSize({width: w, height: h});
		await wait(400);
		await v.shot(`opened-${w}x${h}`);
		under.push(await v.p.evaluate(() => {
			const b = document.querySelector("#reward .rbody"),
				r = b.getBoundingClientRect(),
				u = document.querySelector("#reward .ru")?.getBoundingClientRect();
			return [!!u && u.top >= r.top - 1 && u.bottom <= r.bottom + 1, b.scrollHeight - b.clientHeight];
		}));
	}
	ok("m: what opened is in sight on every screen, nothing of the card is cut", under.every(([see, more]) => see && more <= 6), under);
	await v.p.setViewportSize({width: 390, height: 844});
	await v.js('()=>{$("reward").hidden=true}');
	await v.to("2026-12-23T17:41");
	await v.js("()=>{loop()}");
	await wait(1200);
	x = await v.text("#reward");
	ok("m: after the break of a reached goal: ここまでにしますか？", /ここまでにしますか？/.test(x) && !/もう1回やりますか/.test(x) && (await main(v)) === "rwRest", x);
	x = await v.study("2026-12-23T18:00", 25, "2026-12-23T18:25");
	ok("m: the same for later sessions of the day", (await main(v)) === "rwRest", x);
	await end(v, "m new");
	/* five invited friends have opened every place: no place is promised or announced */
	v = await app("2026-12-23T16:00", {prefs: {...SEEN, ...QUESTS, goal: "other", invitedSeen: 5}, mycity: CITY, sessions: [rec("2026-12-22T10:00", 10)]});
	x = (await v.study("2026-12-23T16:00", 15, "2026-12-23T16:15")) + (await v.study("2026-12-23T16:20", 15, "2026-12-23T16:35"));
	ok("m: all places open by invitation: the road names no building", !/建物/.test(x) && /次：/.test(x), x);
	await end(v, "m invited");
	ok("m: whole hours without 0分", !/時間0分/.test(await (async () => { const w = await app("2026-12-23T16:00", {prefs: {...SEEN, goal: "juken"}, mycity: CITY}); await w.js("()=>{openDay()}"); const y = await w.text("#day"); await end(w, "m hour"); return y; })()));
}

if (on("i")) {
	const f = DAY.calFile({at: at("2026-12-24T19:30"), min: 25, title: "Focusfamilyで勉強（英語, 数学;国語・25分）です。とても長いだい名", url: "https://example.org/", id: "x@y", made: 0}),
		lines = f.split("\r\n");
	ok("i: every line ends in CRLF and has 75 bytes at most", f.endsWith("END:VCALENDAR\r\n") && !/[^\r]\n/.test(f) && lines.every(l => Buffer.byteLength(l) <= 75), lines.map(l => Buffer.byteLength(l)));
	ok("i: folded text comes back whole, with its signs", f.replace(/\r\n /g, "").includes("SUMMARY:Focusfamilyで勉強（英語\\, 数学\\;国語・25分）です。とても長いだい名\r\n") && f.includes("DTSTAMP:19700101T000000Z"), f);
	/* Wednesday 23 December */
	const v = await app("2026-12-23T19:30", {prefs: {...SEEN, ...QUESTS, goal: "other"}, sessions: [rec("2026-12-21T18:00", 25), rec("2026-12-22T18:00", 25)], mycity: CITY});
	let r = await v.study("2026-12-23T15:00", 25, "2026-12-23T15:25");
	ok("i: in the afternoon, goal open: nothing about tomorrow", !/あした/.test(r), r);
	r = await v.study("2026-12-23T19:30", 25, "2026-12-23T19:55");
	ok("i: the goal is reached: the word that it is enough, one line about tomorrow, one link", /もう十分です/.test(r) && /あしたも来ると、今週4日目です。/.test(r) && /あしたの同じ時間に予定を入れる/.test(r) && !/マイホームで使う/.test(r), r);
	await fits(v, "#reward", "tomorrow");
	const [dl] = await Promise.all([v.p.waitForEvent("download", {timeout: 8000}), v.tap("#rwPlan")]),
		text = fs.readFileSync(await dl.path(), "utf8");
	ok("i: the file: tomorrow at the same time, in local time, 25 minutes", dl.suggestedFilename() === "Focusfamily-2026-12-24.ics" && /DTSTART:20261224T193000\r\nDTEND:20261224T195500\r\n/.test(text) && /SUMMARY:Focusfamilyで勉強（英語・25分）/.test(text.replace(/\r\n /g, "")), dl.suggestedFilename() + text);
	await wait(300);
	ok("i: it says what was saved", /19:30の予定が入ります/.test(await v.text("#reward")), await v.text("#reward"));
	r = await v.study("2026-12-23T20:30", 25, "2026-12-23T20:55");
	ok("i: the plan is offered once a day; a new place takes the room of the line about tomorrow", /大灯台の展望室/.test(r) && !/あした|予定を入れる/.test(r), r);
	r = await v.study("2026-12-23T21:10", 10, "2026-12-23T21:20");
	ok("i: nothing opened: the line is there again", /今週4日目/.test(r) && !/予定を入れる/.test(r), r);
	r = await v.study("2026-12-24T22:50", 35, "2026-12-24T23:25");
	ok("i: after a late start no plan for the same hour; four days: the aim is near", /目安の5日に届きます/.test(r) && !/予定を入れる/.test(r), r);
	await v.study("2026-12-25T18:00", 35, "2026-12-25T18:35");
	r = await v.study("2026-12-25T21:00", 15, "2026-12-25T21:15");
	ok("i: five days: a day off is fine", /あしたはお休みでも大丈夫です/.test(r), r);
	r = await v.study("2026-12-27T21:00", 35, "2026-12-27T21:35");
	ok("i: on Sunday a new week begins", /あしたから、新しい1週間です/.test(r), r);
	await end(v, "i");
}
if (on("j")) {
	const J = await import(path.join(ROOT, "js/journey.js")),
		T = await import(path.join(ROOT, "js/story.js")),
		app = fs.readFileSync(path.join(ROOT, "index.html"), "utf8"),
		places = Object.fromEntries([...app.match(/const UNLOCK = \{([\s\S]*?)\}/)[1].matchAll(/(\w+): (\d+)/g)].map(m => [m[1], +m[2]])),
		AV = await import(path.join(ROOT, "js/avatar.js")),
		looks = Object.fromEntries(Object.entries(AV.SKIN_UNLOCK).filter(([, u]) => u.min > 0).map(([k, u]) => [k, u.min])),
		R = J.road({places, looks, to: 60 * 500}),
		count = k => R.flatMap(s => s.items).filter(x => x.k === k).length;
	ok("j: steps at the first session, then 1, 3, 10, 25, 50, 100, 200, 400 hours", [0, 1, 59, 60, 180, 599, 600, 1500, 3000, 6000, 12000, 23999, 24000, 99999].map(J.stepOf).join() === "0,1,1,2,3,3,4,5,6,7,8,8,9,9");
	ok("j: every place, look, chapter, episode and step is a station once", count("place") === 8 && count("look") === Object.keys(looks).length && count("chap") === 10 && count("ep") === 31 && count("step") === 9 && R.every((s, i) => !i || s.at > R[i - 1].at), ["place", "look", "chap", "ep", "step"].map(count));
	const far = [];
	for (let m = 0; m < 60 * 500; m += 7) {
		const n = J.nextOf(J.road({places, looks, to: m}), m);
		if (!n || n.left <= 0 || n.left > (m < 12000 ? 300 : 600) || !(n.pct >= 0 && n.pct < 100)) far.push([m, n?.left]);
	}
	ok("j: there is always a next station: at most 5 hours away, 10 after the last episode", !far.length, far.slice(0, 5));
	ok("j: what one session opened", J.openedOf(R, 170, 195).map(x => x.k + x.id).join() === "placeobs,chap2,step3,lookmoonlight" && !J.openedOf(R, 195, 200).length, J.openedOf(R, 170, 195));
	const pages = Object.entries(T.BOOK).flatMap(([k, p]) => p.map(x => [k, ...x])),
		me = () => "<svg></svg>",
		flat = s => s.replace(/s[tc]\d+/g, "");
	ok("j: a title and pages for every chapter and episode", Object.keys(J.TITLE).sort().join() === Object.keys(T.BOOK).sort().join() && J.EPISODES.every(h => T.BOOK["e" + h]?.length === 1) && new Set(Object.values(J.TITLE)).size === 41);
	ok("j: every page has a picture of its own", new Set(pages.map(x => flat(T.draw(x[1], me)))).size === pages.length && !pages.some(x => /undefined|NaN/.test(T.draw(x[1], me))), pages.length);
	const text = pages.map(x => x[2]).join("\n") + Object.values(J.TITLE).join("\n");
	ok("j: short pages", pages.every(x => x[2].length <= 100 && x[2].length > 20), pages.filter(x => x[2].length > 100).map(x => x[2]));
	ok("j: no motto, no lamps, no promise that study lights the town", !/灯りが|灯りに|灯りで|町の灯り|灯し手|ランプ|スタンド|電気|1分1分|ひとりじゃない|光っている町/.test(text), text.match(/.{12}(灯りが|灯りに|灯りで|町の灯り|ランプ|スタンド|電気).{6}/)?.[0]);
	ok("j: the old promise is gone from the app", !/この町の灯りになる|机に向かう人の灯り/.test(app));
	const pics = [];
	for (let n = 0; n <= 9; n++) for (const mood of ["awake", "bright", "rest"]) for (const near of [true, false]) pics.push(J.spiritSVG({step: n, mood, near}).replace(/sp\d+[ab]/g, "").replace(/viewBox="[^"]*"/, near));
	ok("j: the character: every step and mood is drawn, none is the same", new Set(pics.slice(6)).size === 54 && !pics.some(x => /undefined|NaN/.test(x)));
}

const LONG = (min, last = "2026-12-22T10:00") => {
	const out = [];
	for (let i = 0; min > 0; i++, min -= 180) out.unshift(rec(new Date(at(last) + 9 * 36e5 - i * 864e5).toISOString().slice(0, 16), Math.min(180, min)));
	return out;
};
if (on("k")) {
	const v = await app("2026-12-23T16:00", {prefs: {...SEEN, ...QUESTS, goal: "juken", spName: "こはる"}, sessions: LONG(150), mycity: CITY}),
		dots = () => v.js('()=>[!$("stDot").hidden,!$("qDot").hidden]');
	ok("k: nothing new at the start: no dot", !(await dots())[0], await dots());
	let r = await v.study("2026-12-23T16:00", 15, "2026-12-23T16:15");
	ok("k: the next station with its bar, one only", /次：建物「天文台」 ?あと15分/.test(r) && (await v.p.evaluate(() => document.querySelectorAll("#reward .rn").length)) === 1, r);
	ok("k: the character is on the card", await v.has("#reward .rglow .spirit svg"));
	ok("k: no story to read yet", !(await v.has("#rwRead")));
	await fits(v, "#reward", "road-card");
	await v.p.setViewportSize({width: 360, height: 640});
	await wait(500);
	ok("k: the next station is in sight at 360x640", await v.p.evaluate(() => { const e = document.querySelector("#reward .rn").getBoundingClientRect(), b = document.querySelector("#reward .rbody").getBoundingClientRect(); return e.height > 0 && e.bottom <= b.bottom + 1; }));
	await v.p.setViewportSize({width: 390, height: 844});
	r = await v.study("2026-12-23T16:40", 25, "2026-12-23T17:05");
	ok("k: what opened: the place large, the rest in one line", /新しい建物が開きました ?天文台/.test(r) && /第2章「放課後の鐘」、灯り精「ふたば」、服「月明かりの夢想家」も/.test(r), r);
	ok("k: one offer: the new chapter", /「放課後の鐘」を読む/.test(await v.text("#rwRead")) && (await v.p.evaluate(() => document.querySelectorAll("#reward .rlink").length)) === 1);
	ok("k: a dot at その他 and 物語 until it is read", (await dots()).join() === "true,true", await dots());
	await fits(v, "#reward", "road-open");
	await v.tap("#rwRead");
	await wait(900);
	ok("k: the reader opens over the card", (await v.p.evaluate(() => document.querySelector("#book").open)) && /放課後の鐘/.test(await v.text("#bookNo")));
	ok("k: read: the dot at 物語 is gone; the one at その他 now stands for the quest of reading", (await dots())[0] === false && (await dots())[1] === (await v.js("()=>Quests.claimable()")), await dots());
	for (const [w, h] of LOW) {
		await v.p.setViewportSize({width: w, height: h});
		await wait(350);
		await v.shot(`book-${w}x${h}`);
		const bad = await v.p.evaluate(() => {
			const t = document.querySelector("#bookTxt"),
				a = document.querySelector("#bookArt").getBoundingClientRect(),
				out = [];
			if (t.scrollHeight > t.clientHeight + 2) out.push(`text ${t.scrollHeight} in ${t.clientHeight}`);
			if (a.height < 130 || a.width < 200) out.push("small picture");
			for (const i of ["bookX", "bookNext"]) {
				const e = document.getElementById(i),
					b = e.getBoundingClientRect(),
					x = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2);
				if (b.height < 43.5 || b.width < 43.5 || (x !== e && !e.contains(x)) || b.bottom > innerHeight) out.push(i);
			}
			return out;
		});
		ok(`k: reader ${w}x${h}: picture, words and buttons are all there`, !bad.length, bad);
	}
	await v.p.setViewportSize({width: 390, height: 844});
	await wait(400);
	const first = await v.text("#bookTxt");
	await v.tap("#bookArt");
	await wait(300);
	ok("k: a tap on the picture goes on", (await v.text("#bookTxt")) !== first && (await v.p.evaluate(() => [...document.querySelectorAll("#bookDots i")].findIndex(x => x.className === "on"))) === 1);
	await v.tap("#bookTxt");
	for (let i = 0; i < 3; i++) await v.tap("#bookNext"), await wait(200);
	ok("k: the last page stays when it is tapped", /閉じる/.test(await v.text("#bookNext")) && (await v.tap("#bookArt"), await v.p.evaluate(() => document.querySelector("#book").open)));
	await v.tap("#bookNext");
	await wait(400);
	ok("k: closed: the reward card is still there", !(await v.p.evaluate(() => document.querySelector("#book").open)) && (await v.has("#rwAgain")));
	/* 23:10: the chapter waits */
	await v.js('()=>{sessions.push(...[1,2].map(i=>({...sessions[0],id:"x"+i,min:130,start:sessions[0].start-i*864e5,end:sessions[0].end-i*864e5})));sessions.sort((a,b)=>a.start-b.start);store.set("sessions",sessions);P.lookOn=null;return 1}');
	r = await v.study("2026-12-23T23:05", 50, "2026-12-23T23:55");
	ok("k: at a time to rest: the chapter is told, but not offered, and there is no next station", /星へ向かう列車/.test(r) && !(await v.has("#rwRead")) && !(await v.has("#reward .rn")), r);
	ok("k: the dot keeps it", (await dots())[0]);
	await end(v, "k");
}
if (on("l")) {
	/* 60 hours, chapters 1 to 4 read, saved before there was a road */
	const v = await app("2026-12-23T16:00", {prefs: {...SEEN, ...QUESTS, goal: "juken", spName: "こはる", read: {1: 1, 2: 1, 3: 1, 4: 1}}, sessions: LONG(3620), mycity: CITY}),
		mood = () => v.js("()=>spiritMood()");
	ok("l: saved data from before: no dot, looks are not news", await v.js('()=>$("stDot").hidden&&P.lookOn.includes("orbit")&&P.stSeen===3620'));
	await v.p.evaluate(() => (location.hash = "#story"));
	await wait(1500);
	ok("l: the right step", /こはる（はなさき）/.test(await v.text("#spriteName")), await v.text("#spriteName"));
	ok("l: no far number for the next form", /ゆっくり育っています/.test(await v.text("#spriteSub")));
	const road = await v.p.evaluate(() => ({li: [...document.querySelectorAll("#road li")].map(x => x.className), later: [...document.querySelectorAll("#road .later")].map(x => x.innerText.trim()).join(""), next: document.querySelector("#road .next").innerText.replace(/\s+/g, " "), all: document.querySelector("#road").innerText}));
	ok("l: later stones say nothing, the next one says what is missing", road.li.filter(x => /later/.test(x)).length === 2 && road.later === "" && /お話「遠まわりの日」 あと4時間40分/.test(road.next) && !/？？？/.test(road.all), road);
	ok("l: a way back to the older ones", (await v.tap("#roadMore").catch(() => 0), await v.p.evaluate(() => (document.querySelector("#roadMore").scrollIntoView({block: "center"}), 1)), await wait(400), await v.tap("#roadMore"), await wait(500), await v.p.evaluate(() => !!document.querySelector('#road [data-ch="1"]') && document.querySelector("#roadMore").hidden)));
	ok("l: what was read stays read, the others are marked", await v.p.evaluate(() => [1, 2, 3, 4].every(n => !document.querySelector(`#road [data-ch="${n}"] .newtag`)) && [5, 6, 7, "e20"].every(n => document.querySelector(`#road [data-ch="${n}"] .newtag`))));
	ok("l: pictures on the stones of the story", await v.p.evaluate(() => document.querySelectorAll("#road [data-ch] .stn svg").length === document.querySelectorAll("#road [data-ch]").length));
	for (const [w, h] of LOW) {
		await v.p.setViewportSize({width: w, height: h});
		await v.p.evaluate(() => {
			scrollTo(0, 0);
			renderStory();
		}).catch(() => v.js("()=>{scrollTo(0,0);renderStory()}"));
		await wait(500);
		await v.shot(`story-${w}x${h}`);
		const bad = await v.p.evaluate(() => {
			const out = [];
			if (document.documentElement.scrollWidth > innerWidth) out.push("too wide");
			for (const e of document.querySelectorAll("#v-story button,#v-story summary")) {
				const b = e.getBoundingClientRect();
				if (b.width && (b.height < 43.5 || b.right > innerWidth + 0.5)) out.push(`${e.id || e.className} ${b.width}x${b.height}`);
			}
			for (const e of document.querySelectorAll("#road b,#road small,#spriteName")) if (e.getBoundingClientRect().width && e.scrollWidth > e.clientWidth + 1) out.push("cut: " + e.textContent);
			return out;
		});
		ok(`l: page ${w}x${h}: nothing cut, every target 44 px`, !bad.length, bad);
	}
	await v.p.setViewportSize({width: 844, height: 390});
	await v.tap("#spriteEdit summary");
	ok("l: on a phone on its side the name can be changed", await v.has("#spriteIn"));
	await v.p.setViewportSize({width: 390, height: 844});
	ok("l: awake by day", (await mood()) === "awake");
	await v.to("2026-12-23T23:30");
	ok("l: rests at night", (await mood()) === "rest");
	await v.to("2026-12-27T14:00");
	ok("l: a Sunday without study: awake while the week is open, never sad", (await mood()) === "awake");
	await v.p.evaluate(() => (location.hash = "#room"));
	for (const d of [21, 22, 23, 24, 25]) await v.js(`()=>{sessions.push({...sessions[0],id:"w${d}",min:20,start:${at("2026-12-21T12:00")}+${d - 21}*864e5,end:${at("2026-12-21T12:20")}+${d - 21}*864e5});return 1}`);
	ok("l: rests on a free day once the week has its five days", (await mood()) === "rest");
	await v.study("2026-12-27T15:00", 50, "2026-12-27T15:50");
	await v.study("2026-12-27T16:00", 15, "2026-12-27T16:15");
	ok("l: glad when today's goal is reached", (await mood()) === "bright" && (await v.has("#reward .rglow.st .spirit svg")) && (await v.has("#reward .stamp.big")));
	await v.shot("road-goal");
	await end(v, "l");
	/* a new visitor: the character still sleeps */
	const n = await app("2026-12-23T16:00", {prefs: {...BASE, read: {}, goal: "juken"}, mycity: CITY}, 390, 664);
	await n.p.evaluate(() => (location.hash = "#story"));
	await wait(900);
	ok("l: before the first session: asleep, one station, no number, no dot", /まだ眠っています/.test(await n.text("#spriteName")) && /はじめての集中のあとに/.test(await n.text("#road .next")) && !/あと\d/.test(await n.text("#road")) && !(await n.has("#roadMore")) && (await n.js('()=>$("stDot").hidden')), await n.text("#road"));
	await n.shot("story-new");
	await end(n, "l new");
}
await b?.close();
srv.close();
console.log(fail ? `${fail} failed` : "all good");
process.exit(fail ? 1 : 0);
