/* What brings people together, with two browsers against the stand-in server: node togethertest.mjs [12b|12|11] [pics]
   はじめる goes where people are, the sample people and the numbers, いっせいスタート (waiting, the server's clock, starting and ending together, a locked phone, coming late,
   leaving, the own start), and the notifications. 11 = a database without schema12.sql: nothing of the shared start is shown. */
import {MODE, NEW, W, until, ok, user, online, world, said, ghost, pic, over} from "./roomlab.mjs";
const HALF = 30 * 60e3,
	DONE = [{start: Date.now() - 864e5, end: Date.now() - 864e5 + 25 * 60e3, min: 25, mode: 25, subj: "数学", map: "grand"}],
	/* somebody who has studied before: the shared start is not offered on the first day */
	veteran = {route: p => p.addInitScript(d => localStorage.getItem("focusfamily.v1.sessions") || localStorage.setItem("focusfamily.v1.sessions", JSON.stringify(d)), DONE)};
const line = p => p.evaluate(() => { const e = document.getElementById("shLine"); return e.hidden || document.getElementById("sessBar").hidden ? "" : e.innerText.replace(/\s+/g, " "); });
const tap = (p, w) => p.evaluate(w => { const b = document.querySelector(`#shLine [data-sh=${w}]`); b?.click(); return !!b; }, w);
/* the help as it is opened from その他 */
const help = p => p.evaluate(() => { document.querySelector("[data-go=help]").click(); const x = document.getElementById("howtoL").textContent; document.getElementById("howto").close(); return x; });
/* the card at the end of a session, closed with its cross */
const shut = async p => { await until(() => p.evaluate(() => !document.getElementById("reward").hidden), 5e3); await p.evaluate(() => document.querySelector("#reward .x")?.click()); };
const S = p => p.evaluate(() => ({phase: __t.S.phase, due: __t.S.due || 0, len: __t.S.len || 0, min: Math.round(__t.S.seg ? (Date.now() - __t.S.seg) / 6e3 : 0) / 10, mode: __t.S.mode, brk: __t.S.breakEnd ? Math.round((__t.S.breakEnd - Date.now()) / 6e3) / 10 : 0}));
const last = p => p.evaluate(() => JSON.parse(localStorage.getItem("focusfamily.v1.sessions") || "[]").at(-1)?.min);
/* the time of the server, moved so that the next shared start is `sec` seconds away */
const before = async (sec, ...ps) => {
	const t = await ps[0].evaluate(() => __t.Shared.time()),
		next = (Math.floor(t / HALF) + 1) * HALF;
	await world((next - t) / 60e3 - sec / 60 + (next - t < sec * 1e3 ? 30 : 0), ...ps);
};
const afternoon = async (...ps) => {
	const h = await ps[0].evaluate(() => new Date().getHours() + new Date().getMinutes() / 60);
	await world(((15.1 - h + 24) % 24) * 60, ...ps);
};

console.log(`--- schema ${MODE}`);
const A = await user("localhost", "あお", {seat: -1}, veteran),
	B = await user("127.0.0.1", "びー", {seat: -1}, veteran);
await ok("both are let in", (await online(A)) && (await online(B)));
await afternoon(A, B);
await W(1500);
if (!NEW) {
	await ok("older database: no line about a shared start", !(await line(A)) && !(await A.evaluate(() => __t.Shared.can())));
	await A.evaluate(() => { __t.autoSeat(); __t.S.mode = 25; __t.start(); });
	await ok("older database: the own start works", (await S(A)).phase === "focus");
	await ok("older database: the help does not speak of it", !/一斉スタート/.test(await help(A)));
	await over();
}

await ok("the help explains it where it exists", /朝4時半から夜11時まで/.test(await help(A)));
await ok("connected: the list of places does not say that numbers come with the connection", !/つながる/.test(await A.evaluate(() => document.getElementById("demoNote").textContent)));

/* the line */
await before(600, A, B);
const l1 = await until(async () => { const x = await line(A); return /(10:00|9:[345]\d)/.test(x) && x; }, 15e3);
await ok("the line counts down to the next half hour, without a number of people", /つぎの一斉スタートまで /.test(l1) && /25分の集中/.test(l1) && !/人が待/.test(l1), l1);
await W(12e3);
const quiet = await A.evaluate(async () => { const n = performance.getEntriesByType("resource").length, a = document.querySelector("#shLine time").textContent; await new Promise(r => setTimeout(r, 2500)); return [a !== document.querySelector("#shLine time").textContent, performance.getEntriesByType("resource").length - n]; });
await ok("it runs without asking the server", quiet[0] && quiet[1] <= 1, quiet.join());

/* the keyboard: Enter on the line, Enter on the way out */
await A.evaluate(() => document.querySelector("#shLine button").focus());
const spoken = await A.evaluate(() => document.activeElement.getAttribute("aria-label"));
await A.keyboard.press("Enter");
await until(async () => (await S(A)).due, 8e3);
const at1 = await until(() => A.evaluate(() => document.activeElement.dataset.sh === "quit" && /まで席で待ちます/.test(document.getElementById("live").textContent)), 4e3);
await A.keyboard.press("Enter");
const at2 = await until(() => A.evaluate(() => !__t.S.due && document.activeElement.dataset.sh === "join"), 4e3);
await ok("keyboard: the focus goes on to the way out and back, and the waiting is read aloud", at1 && at2 && /つぎの一斉スタートまで.*待つ/.test(spoken), [at1, at2, spoken].join());

/* waiting: the own timer is untouched, one tap leaves */
await A.evaluate(() => (__t.S.mode = 50));
await tap(A, "join");
await until(async () => (await S(A)).due, 8e3);
let a = await S(A);
await ok("a tap sits down and waits", a.due && a.phase === "idle" && (await A.evaluate(() => __t.P.seat >= 0)), JSON.stringify(a));
await ok("and offers the way out", /待つのをやめる/.test(await line(A)), await line(A));
await tap(B, "join");
await until(async () => (await S(B)).due, 8e3);
await ok("both read that two wait", !!(await until(async () => /2人が待っています/.test(await line(A)) && /2人が待っています/.test(await line(B)), 70e3)), (await line(A)) + " / " + (await line(B)));
await ok("the server counts them for the town", (await A.evaluate(async () => { await __t.Presence.readCounts(); return __t.Presence.waits; })) === 2);
await tap(B, "quit");
await ok("one tap leaves, the seat stays", !(await S(B)).due && (await B.evaluate(() => __t.P.seat >= 0)));
await ok("A reads no number any more", !!(await until(async () => !/人が待/.test(await line(A)), 70e3)), await line(A));

/* a second tab of the same student looks, but does not take the waiting over */
const due1 = (await S(A)).due,
	A2 = await user("localhost", "あお", {seat: -1}, {ctx: A.context()});
await A2.evaluate(m => __clock(m), await A.evaluate(() => Date.now()) - (await A2.evaluate(() => Date.now())));
await W(2500);
const two = [(await S(A)).due, (await S(A2)).due, await A2.evaluate(() => JSON.parse(localStorage.getItem("focusfamily.v1.timer")).due)];
await A2.close();
await W(1200);
await ok("a second tab leaves the waiting where it is, also when it is closed", two[0] === due1 && !two[1] && two[2] === due1 && (await S(A)).due === due1, two.join());

/* the clock of the server decides: B's own clock runs 7 minutes ahead */
await B.evaluate(() => __clock(7 * 60e3));
await until(() => B.evaluate(() => Math.abs(__t.Presence.offset + 7 * 60e3) < 5e3), 90e3);
await tap(B, "join");
await until(async () => (await S(B)).due, 8e3);
await ok("a device with a wrong clock waits for the same moment", (await S(B)).due === (await S(A)).due && Math.abs((await A.evaluate(() => __t.Shared.left())) - (await B.evaluate(() => __t.Shared.left()))) < 4e3);
await until(async () => /2人/.test(await line(A)), 70e3);
await before(3, A, B);
await until(async () => (await S(A)).phase === "focus" && (await S(B)).phase === "focus", 15e3);
a = await S(A);
let bb = await S(B);
await ok("both start in the same moment, 25 minutes", a.phase === "focus" && bb.phase === "focus" && a.len === 25 * 60e3 && Math.abs(a.min - bb.min) < 0.2, JSON.stringify([a, bb]));
await ok("the message says how many", await said(A, "2人で一斉スタート"));
await ok("each sees the other focusing", !!(await until(() => A.evaluate(() => [...__t.Presence.peers.values()].some(p => p.act === "focus")), 70e3)));
const label = p => p.evaluate(() => { __t.renderTimer(); return document.getElementById("fvPh").textContent; });
await ok("with somebody real beside me it says いっしょに", (await label(A)) === "いっしょに集中中", await label(A));
await pic(A, "shared-focus");

/* the phone of B is locked over the end; A ends in time */
/* the steps before may have taken a minute on a busy computer: six seconds are left, whatever they took */
await world(24.9 - (await S(A)).min, A, B);
await until(async () => (await S(A)).phase === "break", 20e3);
a = await S(A);
await ok("the session ends after 25 minutes, the break runs to the next start", a.phase === "break" && (await last(A)) === 25 && a.brk > 2 && a.brk <= 5.1 && (await A.evaluate(() => { const x = (__t.S.breakEnd + __t.Presence.offset) % 18e5; return x < 3e3 || x > 1797e3; })), JSON.stringify(a) + (await last(A)));
await ok("the own length of the timer is as before", a.mode === 50);
await until(() => A.evaluate(() => !document.getElementById("reward").hidden), 9e3);
await ok("the card says who went through with me", /2人で、最後まで/.test(await A.evaluate(() => document.getElementById("reward").textContent)), (await A.evaluate(() => document.getElementById("reward").textContent)).slice(0, 160));
await shut(A);
await ok("then おつかれさま can be sent", !!(await until(async () => /おつかれさまを送る/.test(await line(A)), 6e3)), await line(A));
await tap(A, "cheer");
await ok("it is sent", !!(await until(async () => /送りました/.test(await line(A)), 9e3)), await line(A));
await shut(B);
await ok("and arrives", !!(await until(async () => /おつかれさま」が1つ/.test(await line(B)), 30e3)), await line(B));

/* a locked phone at the start */
await world(3.2, A, B);
await W(1200);
await until(() => line(A).then(x => /つぎの/.test(x)), 9e3);
await ok("in the break the next start is offered", /つぎの一斉スタート/.test(await line(A)), await line(A));
await tap(A, "join");
await until(async () => (await S(A)).due, 8e3);
await W(1500);
await A.evaluate(() => { __t.msgs.length = 0; __lock(true); });
await world(8, A, B);
await A.evaluate(() => __lock(false));
await until(async () => (await S(A)).phase === "focus", 8e3);
a = await S(A);
await ok("back 6 minutes late: joins with what is left, and says so", a.phase === "focus" && a.len < 20 * 60e3 && a.len > 17 * 60e3 && (await said(A, "残り1")), JSON.stringify(a));
await ok("alone it does not say いっしょに", (await label(A)) === "集中中", await label(A));
await world(a.len / 60e3, A, B);
await until(async () => (await S(A)).phase === "break", 9e3);
await ok("only that time is recorded", (await last(A)) >= 17 && (await last(A)) <= 20, await last(A));

/* the whole session missed */
await shut(A);
await W(800);
await tap(A, "join");
await until(async () => (await S(A)).due, 8e3);
const n0 = await A.evaluate(() => JSON.parse(localStorage.getItem("focusfamily.v1.sessions")).length);
await A.evaluate(() => { __t.msgs.length = 0; __lock(true); });
await world(40, A, B);
await A.evaluate(() => __lock(false));
await W(1500);
a = await S(A);
await ok("all of it missed: nothing starts, nothing is recorded, one line says so", a.phase === "idle" && !a.due && n0 === (await A.evaluate(() => JSON.parse(localStorage.getItem("focusfamily.v1.sessions")).length)) && (await said(A, "もう終わりました")), JSON.stringify(a));

/* the own start ends the waiting */
await A.evaluate(() => { __t.P.seat < 0 && __t.autoSeat(); });
await before(400, A, B);
await until(() => line(A).then(x => /つぎの/.test(x)), 9e3);
await tap(A, "join");
await until(async () => (await S(A)).due, 8e3);
await A.evaluate(() => __t.start());
a = await S(A);
await ok("はじめる starts the own timer at once", a.phase === "focus" && !a.due && !a.len, JSON.stringify(a));
/* a promise that begins while something runs is said at once, not after it with words that are untrue by then */
await A.evaluate(() => { __t.msgs.length = 0; __t.P.plNtf = true; __t.Remind.at = performance.now(); __t.Remind.plans = [{at: Date.now() + 4.5 * 60e3 + (__t.Presence.offset || 0), map: "grand", min: 50}]; __t.Toast.touched = -1e9; __t.Remind.step(); });
await W(400);
await ok("a promise during a session is said at once", (await S(A)).phase === "focus" && (await said(A, "あと5分で、約束した時間です")) && !(await A.evaluate(() => __t.Toast.wait.length)));
await A.evaluate(() => { __t.P.plNtf = false; __t.Remind.plans = []; });
const own = (await A.evaluate(() => __t.S.start));
await before(2, A, B);
await W(4e3);
await ok("a running session is not touched by the shared start", (await A.evaluate(() => __t.S.start)) === own && !(await line(A)), await line(A));
await A.evaluate(() => { __t.S.start += 9e6; __t.finish(false); });

/* the break after a shared session ends with the next start, but is not cut short for it */
const rest = [];
for (const s of [290, 150]) {
	await before(s, A, B);
	rest.push(await A.evaluate(() => Math.round(__t.Shared.end(Date.now()).rest / 1e3)));
}
await ok("after a pause the usual break stays", rest[0] > 270 && rest[1] === 0, rest.join());

/* standing up while waiting */
await before(400, A, B);
await until(() => line(B).then(x => /つぎの/.test(x)), 20e3);
await B.evaluate(() => { __t.S.phase === "break" && document.getElementById("b-skip").click(); });
await tap(B, "join");
await until(async () => (await S(B)).due, 8e3);
await B.evaluate(() => { __t.leave(); });
await W(1500);
await ok("standing up ends the waiting", !(await S(B)).due, JSON.stringify(await S(B)));

/* sample people and numbers */
const kinds = p => p.evaluate(() => ({n: __t.occ.filter(x => x?.kind === "sample").length, real: __t.occ.filter(x => x && x.kind !== "sample").length, chip: document.getElementById("placeChip").innerText, sub: __t.who("grand")}));
await B.evaluate(() => { __t.autoSeat(); });
const k1 = await until(async () => { const k = await kinds(A); return k.real >= 1 && k; }, 9e3);
await ok("three sample people at most, in no number", k1.n <= 3 && !/見本/.test(k1.chip), JSON.stringify(k1));
const g = [await ghost(), await ghost(), await ghost()],
	room = await A.evaluate(() => __t.Presence.room);
for (const [i, x] of g.entries()) await x.call("enter_room", {p_map: "grand", p_n: +room.split("-")[1], p_seat: 60 + i, p_solo: false, p_name: "友" + i, p_color: "#c0504d"}).catch(() => {});
const k2 = await until(async () => { const k = await kinds(A); return k.real >= 3 && k; }, 70e3);
await ok("none from three real people on", k2 && k2.n === 0, JSON.stringify(k2 || (await kinds(A))));

/* はじめる in the town goes to them */
await B.evaluate(() => { __t.S.phase !== "idle" && __t.finish(false); __t.leave(); __t.P.lastRoom = "class"; __t.goPlace("city"); });
await until(() => B.evaluate(() => __t.P.city), 9e3);
await B.evaluate(() => __t.Presence.readCounts());
const l3 = await until(async () => { const x = await line(B); return /で待つ/.test(x) && x; }, 9e3);
await ok("the line in the town names the place where people are", /図書館で待つ/.test(l3), l3);
await B.evaluate(() => { __t.Presence.waits = 2; __t.Presence.cntAt = performance.now(); __t.Shared.draw(); });
await ok("in the town the number of those who wait belongs to the town, not to the room", /町で2人が待っています/.test(await line(B)), await line(B));
await B.evaluate(() => __t.Bar.go());
await until(() => B.evaluate(() => !__t.P.city && __t.P.seat >= 0), 15e3);
const near = await B.evaluate(() => ({gap: Math.min(...__t.occ.map((x, i) => (x?.kind === "tab" ? Math.hypot(__t.SEATS[i].x - __t.SEATS[__t.P.seat].x, __t.SEATS[i].z - __t.SEATS[__t.P.seat].z) : 99))), map: __t.P.map, room: __t.Presence.room, seat: __t.P.seat, real: __t.occ.map((x, i) => (x?.kind === "tab" ? i : -1)).filter(i => i >= 0)}));
await ok("はじめる sits down in the room of the others, not in the last one", near.map === "grand" && near.room === room && near.gap < 4.5, JSON.stringify(near));

/* notifications */
await A.evaluate(() => { window.__n = []; window.Notification = class { constructor(t, o) { __n.push(o.body); } static permission = "granted"; }; navigator.serviceWorker && Object.defineProperty(navigator, "serviceWorker", {value: undefined, configurable: true}); __t.S.phase !== "idle" && __t.finish(false); });
await before(280, A, B);
const soon = h => A.evaluate(h => { __t.Remind.seen = Date.now(); if (h) __lock(true); __t.Remind.step(); __lock(false); return __n.splice(0); }, h);
await ok("no notification while every switch is off", !(await soon(true)).length);
await A.evaluate(() => (__t.P.shNtf = true));
const s1 = await soon(true);
await W(300);
await ok("the switch on: one line five minutes before, once", s1.length === 1 && /あと5分で、一斉スタート/.test(s1[0]) && !(await soon(true)).length, s1.join());
await A.evaluate(() => { __t.P.plNtf = true; __t.Remind.at = performance.now(); __t.Remind.plans = [{at: Date.now() + 4.5 * 60e3 + (__t.Presence.offset || 0), map: "grand", min: 50}]; });
const s2 = await soon(true);
await ok("a plan: place and length, once", s2.length === 1 && /約束した時間/.test(s2[0]) && /50分/.test(s2[0]) && !(await soon(true)).length, s2.join());
/* a promise of the group, hours ahead: known before the page goes into the background */
const made = await A.evaluate(async () => {
	const c = (f, a) => __t.Presence.call(f, a);
	await c("create_group", {p_name: "べんきょう会", p_purpose: "exam", p_public: false});
	const g = (await c("my_groups"))[0].id;
	const r = await c("create_group_plan", {p_group: g, p_title: "数学", p_map: "class", p_starts: new Date(Date.now() + 90 * 60e3).toISOString(), p_minutes: 50});
	__t.Remind.plans = [];
	__t.Remind.at = performance.now() - 301e3;
	__lock(true);
	await new Promise(r => setTimeout(r, 2500));
	__lock(false);
	return [r, JSON.stringify(__t.Remind.plans)];
}).catch(e => [e.message]);
await ok("a promise of a group is known hours before", /"class"/.test(made[1]), made.join());
await world(7.2 * 60, A, B);
await A.evaluate(() => { __t.Remind.plans = [{at: Date.now() + 4 * 60e3 + (__t.Presence.offset || 0), map: "grand", min: 25}]; });
await ok("after 22:00 none", !(await soon(true)).length, await A.evaluate(() => new Date().getHours()));
await W(1200);
await world(60, A, B);
await W(1500);
await ok("late at night no shared start is offered", !(await line(A)), await A.evaluate(() => new Date().getHours()) + " " + (await line(A)));
await over();
