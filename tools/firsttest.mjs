/* What surrounds the first visit (the plain walk is in firstvisit.mjs): links opened inside other apps, the invited friend, leaving the character for later,
   the coach's own buttons, returning students, hints, honest numbers of people, the use of the goal, closet, counters, the speaker's question, impossible states.
   node firsttest.mjs   (ONLY=a,b for single parts, OUT=folder for screenshots). Nothing here reaches the live database: part f answers the client library itself. */
import fs from "fs";
import path from "path";
import {ROOT, serve, launch, visitor, meet, wait} from "./tap.mjs";
const OUT = process.env.OUT || path.join(ROOT, "tools", "shots", "first");
fs.mkdirSync(OUT, {recursive: true});
const only = (process.env.ONLY || "").split(",").filter(Boolean),
	K = "focusfamily.v1.",
	srv = serve(),
	b = await launch();
let bad = 0;
const ok = (what, good, extra = "") => {
	if (!good) bad++;
	console.log(good ? "ok  " : "FAIL", what, good || extra === "" ? "" : "— " + (typeof extra === "string" ? extra : JSON.stringify(extra)));
};
const part = async (id, fn) => {
	if (only.length && !only.includes(id)) return;
	try {
		await fn();
	} catch (e) {
		ok(`part ${id}`, false, e.message);
		for (const c of b.contexts()) {
			for (const p of c.pages()) await p.screenshot({path: path.join(OUT, `FAILED-${id}.png`)}).catch(() => {});
			await c.close();
		}
	}
};
const save = o => {
		if (!/^http/.test(location.protocol) || localStorage.getItem("focusfamily.v1.prefs")) return;
		for (const [k, v] of Object.entries(o)) localStorage.setItem("focusfamily.v1." + k, JSON.stringify(v));
	},
	AV = {hair: 1, hc: 3, skin: 0},
	today = () => new Date(Date.now() + 5 * 36e5).toISOString().slice(0, 10), // the study day in Japan, where these visitors live: it begins at 4
	NOW = Date.now(),
	DONE = [
		{id: "s0", start: NOW - 90e6, end: NOW - 86.5e6, min: 30, subj: "", subjName: "英語", cat: "lang", memo: "", mode: 25, pauses: 0, pausedMin: 0, leaves: 0, seat: 3, map: "grand"}
	],
	/* a 25 minute timer that has a few seconds left */
	NEARLY = {phase: "focus", mode: 25, custom: 40, subj: "", subjName: "英語", cat: "lang", memo: "", start: NOW - 15e5, acc: 0, seg: NOW + 25e3 - 15e5, pauses: 0, pausedMs: 0, leaves: 0, hb: NOW},
	ROOM = {nick: "テスト", onboarded: true, helloD: "2999-12-31", avatar: AV, city: false, map: "grand", seat: 5, hints: {town: 3, room: 3, my: 3}},
	open = async (data, o = {}, q = "") => {
		const v = await visitor(b, o.w || 390, o.h || 844, {...o, ...(data ? {init: save, arg: data} : {})});
		await v.p.goto(srv.url + q);
		return v;
	},
	/* the choice after the character card: 町を歩いてみる */
	walk = async v => {
		await v.until(() => document.querySelector("#startD").open, null, 8000, "the choice after the character");
		await v.tap("#stWalk");
	},
	town = v =>
		v.until(() => !document.querySelector("#loading") && !document.querySelector("dialog[open]") && [...document.querySelectorAll(".tag")].some(t => !t.hidden && t.style.visibility !== "hidden"), null, 90000, "town"),
	room = v => v.until(() => !document.querySelector("#loading") && !document.querySelector("#sessBar").hidden, null, 90000, "own seat"),
	prefs = v => v.p.evaluate(k => JSON.parse(localStorage.getItem(k + "prefs") || "{}"), K),
	stored = (v, k) => v.p.evaluate(x => JSON.parse(localStorage.getItem(x) || "null"), K + k),
	has = (v, s) => v.p.evaluate(x => [...document.querySelectorAll(x)].some(e => e.getClientRects().length), s),
	shot = (v, n) => v.p.screenshot({path: path.join(OUT, "t-" + n + ".png")}),
	end = async (v, id) => {
		ok(`${id}: no page errors`, !v.errs.length, v.errs.join(" | "));
		await v.ctx.close();
	};
const IPH = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 ",
	DROID = "Mozilla/5.0 (Linux; Android 15; Pixel 8 Build/AP4A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0 Mobile Safari/537.36 ";

/* a: LINE, with an invitation */
await part("a", async () => {
	const v = await open(null, {ua: IPH + "Safari Line/14.19.0", sw: "block"}, "?f=shiro_1");
	await v.until(() => document.querySelector("#inapp")?.open, null, 30000, "in-app card");
	ok("a: the card comes before the character", !(await has(v, "#cc")));
	ok("a: it names Safari in Japanese letters", /サファリで開くと、記録が消えにくく/.test(await v.text("#inapp")), await v.text("#inapp"));
	await wait(800);
	await shot(v, "inapp-line");
	let to = "";
	/* LINE keeps the page open and starts the other browser; an empty answer does the same here */
	await v.p.route(/openExternalBrowser/, r => {
		to = r.request().url();
		return r.fulfill({status: 204});
	});
	await v.tap("#inappGo");
	await wait(800);
	ok("a: LINE is asked to open the real browser and the invitation goes along", /openExternalBrowser=1/.test(to) && /f=shiro_1/.test(to), to);
	await v.tap("#inappStay");
	await v.until(() => document.querySelector("#cc")?.open, null, 5000, "character card after このまま使う");
	ok("a: the character card says who waits", (await v.text("#ccIntro")).startsWith("@shiro_1 さんが待っています"), await v.text("#ccIntro"));
	await shot(v, "invited");
	await v.p.unroute(/openExternalBrowser/);
	await v.p.goto(srv.url);
	await v.until(() => document.querySelector("#cc")?.open, null, 30000, "character card on the second opening");
	ok("a: never twice in one browser", !(await has(v, "#inapp")));
	await end(v, "a");
});
/* b: other apps */
await part("b", async () => {
	for (const [n, ua, br] of [
		["Instagram", IPH + "Instagram 350.0.0", "サファリ"],
		["X", IPH + "Twitter for iPhone/10.60", "サファリ"],
		["TikTok", DROID + "BytedanceWebview/d8a21c6", "クローム"],
		["Yahoo", IPH + "jp.co.yahoo.ipn.appli/4.120", "サファリ"],
		["a normal Android browser", DROID.replace("; wv", "").replace("Version/4.0 ", ""), ""]
	]) {
		const v = await open(null, {ua, h: 664});
		await v.until(() => document.querySelector("dialog[open]"), null, 30000, "first card");
		const x = await v.text("#inapp");
		ok(`b: ${n}`, br ? x.includes(br + "で開く") && !(await has(v, "#inappCopy")) && /リンクをコピー/.test(await v.text("#inappGo")) : !x, x);
		if (n === "Instagram") {
			await v.tap("#inappGo");
			await v.until(() => document.querySelector("#inappMsg").textContent, null, 4000, "an answer to the copy button");
			ok("b: copying answers", /コピー/.test(await v.text("#inappMsg")), await v.text("#inappMsg"));
			await shot(v, "inapp-instagram");
		}
		await end(v, "b " + n);
	}
});
/* c: Enter sends the name; every step can also be done with the coach card itself; the coach sits above the list of places */
await part("c", async () => {
	const v = await open(null, {w: 390, h: 664});
	await v.until(() => document.querySelector("#cc")?.open, null, 30000, "character card");
	await v.tap("#ccName");
	await v.until(() => document.activeElement.id === "ccName", null, 8000, "the name field has the cursor");
	await v.p.keyboard.type("そら");
	await v.p.keyboard.press("Enter");
	await walk(v);
	await town(v);
	ok("c: Enter submits the card", !(await has(v, "#cc")) && (await prefs(v)).nick === "そら");
	ok("c: no counters before the first session", !(await has(v, "#wallet")));
	const under = await v.p.evaluate(() => {
		const bs = [...document.querySelectorAll(".hud.tl .chip,.hud.tright .round,#menu")].filter(e => e.getClientRects().length).map(e => e.getBoundingClientRect());
		return [...document.querySelectorAll(".tag")]
			.filter(t => t.getClientRects().length && getComputedStyle(t).visibility !== "hidden")
			.filter(t => {
				const r = t.getBoundingClientRect();
				return r.left < 11 || r.right > innerWidth - 11 || bs.some(x => r.left < x.right && r.right > x.left && r.top < x.bottom && r.bottom > x.top);
			})
			.map(t => t.innerText);
	});
	ok("c: no name tag under a chip, the bar or the edge", !under.length, under);
	await v.tap("#placeChip");
	await v.until(() => /選ぼう/.test(document.querySelector("#coach").innerText), null, 5000, "coach follows into the list");
	await wait(500);
	ok("c: the coach leaves the list free", !meet(await v.box("#coach"), await v.box("#places")), [await v.box("#coach"), await v.box("#places")]);
	await shot(v, "coach-places");
	await v.p.evaluate(() => document.querySelector("#places .lock").scrollIntoView({block: "center"}));
	await wait(300);
	await v.tap("#places .lock");
	await v.until(() => /はじめは/.test(document.querySelector("#coach").innerText), null, 5000, "coach on another building");
	await v.tap("#coach .say");
	await v.until(() => document.querySelector("#bcard").dataset.k === "m:grand" && /入る/.test(document.querySelector("#coach").innerText), null, 5000, "library card");
	await v.tap("#coach .say");
	await v.until(() => /空いている席/.test(document.querySelector("#coach").innerText), null, 90000, "room step");
	await wait(1500);
	await v.tap("#coach .say");
	await v.until(() => /時間を決めて/.test(document.querySelector("#coach").innerText) && !document.querySelector("#hudL").hidden, null, 9000, "last step, with the timer sheet");
	await v.tap("#b-start");
	await wait(1000);
	ok("c: running", (await v.timer()) === "focus" && !(await has(v, "#coach")) && (await prefs(v)).onboarded === true);
	await end(v, "c");
});
/* d: あとで決める, とばす, and a visit on another day */
await part("d", async () => {
	const v = await open(null);
	await v.until(() => document.querySelector("#cc")?.open, null, 30000, "character card");
	await v.tap("#ccLater");
	await walk(v);
	await town(v);
	const p = await prefs(v);
	ok("d: a friendly name and a look", /^[ぁ-ん]{4,9}$/.test(p.nick) && !!p.avatar && p.nickAuto === true, p.nick);
	await v.tap("#coach .skip");
	await v.p.goto("about:blank");
	await v.p.goto(srv.url);
	await town(v);
	await wait(1500);
	ok("d: skipped for good", !(await has(v, "#coach")));
	await end(v, "d");
	const o = await open({prefs: {nick: "まえ", avatar: AV, firstDay: "2026-01-05", helloD: "2999-12-31", city: true, map: "grand", seat: -1}});
	await town(o);
	await o.until(() => !document.querySelector("#hint").hidden, null, 4000, "the town hint");
	ok("d: one short hint", (await o.text("#hint")) === "建物をタップすると入れます", await o.text("#hint"));
	ok("d: a returning student has no coach", !(await has(o, "#coach")));
	await shot(o, "hint");
	await wait(6500);
	ok("d: the hint goes after 6 seconds", !(await has(o, "#hint")));
	for (let n = 0; n < 3; n++) {
		await o.p.reload();
		await town(o);
		await wait(1200);
		const see = await has(o, "#hint");
		ok(`d: visit ${n + 2} ${n < 2 ? "shows" : "no longer shows"} the hint`, see === n < 2);
		if (n === 0) {
			await o.p.touchscreen.tap(200, 420);
			await wait(300);
			ok("d: a tap takes the hint away", !(await has(o, "#hint")));
		}
	}
	await end(o, "d");
});
/* e: only real people are counted; samples (three at most) say so, and make room for three real students */
await part("e", async () => {
	const v = await open({prefs: {...ROOM, onboarded: true, helloD: "2999-12-31"}, sessions: DONE}, {w: 1280, h: 800}, "#room");
	await room(v);
	await wait(1500);
	const chip = await v.text("#placeChip");
	ok("e: without a connection the chip names no number and counts no samples; the sign beside it says why", !/\d+人|見本/.test(chip) && /オフライン/.test(await v.text("#netChip")), chip);
	await v.tap("#placeChip");
	await wait(600);
	const pl = await v.p.evaluate(() => {
		const s = [...document.querySelectorAll("#people button")];
		return {n: s.length, marked: s.filter(x => /見本/.test(x.innerText)).length, flag: /[\u{1F1E6}-\u{1F1FF}]/u.test(document.querySelector("#people").innerText)};
	});
	ok("e: everybody but me is marked in the list, three at most, no flags", pl.n > 1 && pl.n <= 4 && pl.marked === pl.n - 1 && !pl.flag, pl);
	await v.p.evaluate(() => [...document.querySelectorAll("#people button")].find(x => /見本/.test(x.innerText)).click());
	await v.p.keyboard.press("Escape");
	await wait(900);
	const pf = await v.p.evaluate(() => {
		const e = document.querySelector("#prof");
		return {t: e.innerText, b: e.querySelectorAll("button:not(.x)").length};
	});
	ok("e: a sample's profile says why it is here and nothing invented", /ほんとうの人ではありません/.test(pf.t) && !pf.b && !/時間集中|連続|回/.test(pf.t), pf);
	/* 席 → 全体 → 歩く: from the walking view the names of the people around are in sight */
	await v.p.evaluate(() => [1, 2].forEach(() => document.querySelector("#b-view").click()));
	await wait(1500);
	const tags = await v.p.evaluate(() => [...document.querySelectorAll(".tag")].filter(t => t.getClientRects().length).map(t => t.textContent));
	ok("e: name tags of samples carry 見本 and no minutes", tags.some(t => /見本/.test(t)) && !tags.some(t => /見本/.test(t) && /\d+分/.test(t)), tags);
	await shot(v, "sample-profile");
	await v.p.evaluate(() => {
		const c = new BroadcastChannel("focusfamily-grand-1");
		for (let i = 0; i < 3; i++)
			c.postMessage({id: "real" + i, name: "友" + i, color: "#c0504d", seat: 20 + i, solo: false, phase: "focus", task: "", since: Date.now(), ts: Date.now()});
	});
	await v.until(() => /いま4人/.test(document.querySelector("#placeChip").textContent), null, 15000, "four people in the chip").catch(() => {});
	const c2 = await v.text("#placeChip");
	ok("e: with three real students no samples are left", /いま4人/.test(c2) && !/見本/.test(c2), c2);
	/* the list is filled when the sheet of the place opens */
	await v.tap("#placeChip");
	await wait(600);
	const l2 = await v.text("#people");
	ok("e: nor in the list", /友0/.test(l2) && !/見本/.test(l2), l2);
	await end(v, "e");
});
/* f: online with a friend's link: the way to the friend once the friend has said yes. The client library is answered here, no server is asked */
await part("f", async () => {
	const S2 = serve('window.FOCUSFAMILY_CONFIG={supabaseUrl:"http://offline.invalid",supabaseKey:"test"};');
	const v = await visitor(b, 390, 844);
	await v.ctx.route("**/vendor/supabase-js-*/**", r =>
		r.fulfill({
			contentType: "text/javascript",
			headers: {"access-control-allow-origin": "*"},
			body: `const log=(window.__rpc=[]);const chain=()=>{const p=Promise.resolve({data:[],error:null});const o={};for(const k of ["select","eq","gt","gte","in","order","limit","insert","upsert","delete"])o[k]=()=>o;o.then=(a,b)=>p.then(a,b);return o};
const D={my_profile:{handle:"me_1",invited:0},claim_invite:"ok",claim_seat:"ok",take_gifts:[],my_groups:[],list_plans:[],friends_month:[]};
export const createClient=()=>({auth:{getSession:async()=>({data:{session:{user:{id:"u1"}}}}),signInAnonymously:async()=>({data:{session:{user:{id:"u1"}}}}),onAuthStateChange(){return{data:{subscription:{unsubscribe(){}}}}}},
from:chain,channel:()=>({on(){return this},subscribe(){return this},send(){}}),removeChannel:async()=>{},
rpc:(n,a)=>{log.push([n,a]);if(["enter_room","tick","room_counts","seat_card"].includes(n))return Promise.resolve({data:null,status:404,error:{code:"PGRST202",message:"a database without schema12.sql"}});if(n==="join_room")return Promise.resolve({data:a.p_map+"-1"});if(n==="join_room_n")return Promise.resolve({data:a.p_map+"-"+a.p_n});
if(n==="list_friends")return Promise.resolve({data:window.__fr||[]});return Promise.resolve({data:n in D?D[n]:null})}});`
		})
	);
	await v.p.goto(S2.url + "?f=Shiro_1");
	await v.until(() => document.querySelector("#cc")?.open && window.__rpc?.some(x => x[0] === "my_profile"), null, 40000, "online");
	await wait(1000);
	ok("f: the invitation is not used up before there is a character", !(await v.p.evaluate(() => window.__rpc.some(x => x[0] === "claim_invite"))));
	ok("f: who waits", /@shiro_1 さんが待っています/.test(await v.text("#ccIntro")));
	await v.tap("#ccOk");
	await walk(v);
	await town(v);
	await v.until(() => !document.querySelector("#bcard").hidden, null, 15000, "friend request card");
	ok("f: then it is used", await v.p.evaluate(() => window.__rpc.some(x => x[0] === "claim_invite" && x[1].p_handle === "shiro_1")));
	await shot(v, "friend-request");
	await v.tap("#bcard .x");
	await v.p.evaluate(() => (window.__fr = [{user_id: "u2", handle: "shiro_1", name: "しろ", color: "#c0504d", state: "friend", map_id: "class", room_id: "class-2", phase: "focus"}]));
	await v.until(() => /@shiro_1 さんは、いま/.test(document.querySelector("#bcard").innerText), null, 25000, "the way to the friend");
	await wait(500);
	await shot(v, "friend-here");
	await v.tap("#bcard .go");
	await v.until(() => window.__rpc.some(x => x[0] === "join_room_n" && x[1].p_map === "class" && x[1].p_n === 2), null, 60000, "the friend's own room");
	await v.until(() => !document.querySelector("#b-view").hidden && !document.querySelector("#loading") && document.querySelector("#travel").hidden, null, 90000, "room");
	ok("f: in the friend's room", true);
	await end(v, "f");
	S2.close();
});
/* g: the first finished session: what あかり are for, the closet, the counters, and the exam date for 受験 */
await part("g", async () => {
	const v = await open({prefs: {...ROOM, goal: "juken", seat: 5}, timer: NEARLY}, {}, "#room");
	await v.until(() => !document.querySelector("#reward").hidden, null, 90000, "reward card");
	const r = await v.text("#reward");
	await wait(700);
	await shot(v, "first-reward");
	ok("g: says what あかり are for", /あかりは、マイホームの家具や服と交換できます/.test(r), r);
	await v.tap("#rwGoOn");
	await v.tap("#rwGoOn");
	await wait(400);
	const r3 = await v.text("#reward");
	ok("g: the third card says that the closet is open now", /クローゼット、ストア、クエストが開きました/.test(r3) && (await prefs(v)).closetOpen === true, r3);
	await v.tap("#rwExam");
	await wait(400);
	await v.tap('#plKinds [data-pk="high"]');
	await v.p.fill("#plDate", "2025-01-18");
	await v.tap("#plOk");
	ok("g: a day that is over is refused", /過ぎています/.test(await v.text("#plMsg")) && !(await prefs(v)).exams?.length && (await has(v, "#planD")), await v.text("#plMsg"));
	await v.p.fill("#plDate", "2027-02-20");
	await shot(v, "exam-sheet");
	const n0 = (await prefs(v)).subjects?.length || 0;
	await v.tap("#plOk");
	await wait(500);
	const p = await prefs(v);
	ok("g: date and subjects are in", p.exams?.length === 1 && p.exams[0].date === "2027-02-20" && p.subjects.length >= n0 && p.subjects.some(s => s.goal > 0), p.exams);
	/* the story comes after the card, as its present: never on it, and with no second orange button */
	ok("g: nothing about the story on the reward card", !/物語|章/.test(r), r);
	const c1 = await v.text("#bcard");
	ok("g: no points in the room", !(await has(v, "#wallet")));
	ok("g: 物語 is not asked for while the exam sheet was open", !/第1章/.test(c1), c1);
	await v.p.goto("about:blank");
	await v.p.goto(srv.url);
	await v.until(() => /第1章/.test(document.querySelector("#bcard")?.innerText || ""), null, 90000, "the first chapter is offered until it was answered");
	await wait(500);
	await shot(v, "chapter-1");
	ok("g: the offer has no orange button", !(await has(v, "#bcard .main")));
	await v.tap('#bcard [data-w="read"]');
	await wait(400);
	ok("g: 読む opens it", (await has(v, "#book")) && /第1章/.test(await v.text("#bookNo")));
	await v.p.evaluate(() => document.querySelector("#book").close());
	await v.tap("#m-town");
	await wait(300);
	if (await has(v, "#bcard")) await v.tap("#bcard [data-w=town]");
	await town(v);
	await wait(1500);
	ok("g: and is offered once", !/第1章/.test(await v.text("#bcard")));
	ok("g: あかり are counted, coins are not there yet, and no counter of days", !(await has(v, "#wSt")) && (await has(v, "#wAk")) && !(await has(v, "#wCo")), await v.text("#wallet"));
	await end(v, "g");
});
/* h: 定期テスト and 読書 */
await part("h", async () => {
	const n = await open({prefs: {...ROOM, goal: "teiki", onboarded: false, day1: today()}}, {h: 664}, "#room");
	await room(n);
	await n.tap("#b-sess");
	await wait(600);
	ok("h: the very first session is a normal one, the test is one tap away", (await n.p.getAttribute("#b-teiki", "aria-pressed")) === "false" && (await has(n, "#dur")) && /時間を決めて/.test(await n.text("#coach")), await n.text("#coach"));
	await n.tap("#b-teiki");
	await n.until(() => /定期テスト/.test(document.querySelector("#coach").innerText), null, 4000, "the coach follows the test");
	ok("h: with the test the coach asks for no time", !/時間を決めて/.test(await n.text("#coach")) && !(await has(n, "#dur")), await n.text("#coach"));
	await shot(n, "teiki-first");
	await end(n, "h first");
	const v = await open({prefs: {...ROOM, goal: "teiki"}, sessions: DONE}, {h: 664}, "#room");
	await room(v);
	await v.tap("#b-sess");
	await wait(600);
	ok("h: later sessions are normal ones too, never a whole test nobody asked for", (await v.p.getAttribute("#b-teiki", "aria-pressed")) === "false" && (await has(v, "#dur")));
	await v.tap("#b-teiki");
	await wait(300);
	ok("h: one tap chooses the test", (await v.p.getAttribute("#b-teiki", "aria-pressed")) === "true" && !(await has(v, "#dur")) && (await prefs(v)).testOn === true);
	await shot(v, "teiki");
	await v.tap("#b-teiki");
	await wait(300);
	ok("h: one tap takes it off", (await v.p.getAttribute("#b-teiki", "aria-pressed")) === "false" && (await has(v, "#dur")));
	await v.tap("#b-teiki");
	await v.tap("#b-start");
	await wait(1200);
	ok("h: はじめる starts the test", (await v.timer()) === "exam", await v.timer());
	await end(v, "h");
	/* the flat picture gives way to the 3D one: the card stays where it is */
	const o = await open(null, {
		init: () => {
			window.__y = [];
			const f = () => {
				const e = document.querySelector("#cc[open] #ccOk");
				if (e && document.fonts.status === "loaded") {
					const y = Math.round(e.getBoundingClientRect().top),
						k = document.querySelector("#cc canvas.ccp3") ? "3D" : "flat";
					if (__y.at(-1) !== k + y) __y.push(k + y);
				}
				requestAnimationFrame(f);
			};
			f();
		}
	});
	await o.until(() => document.querySelector("#cc")?.open && document.querySelector("#cc canvas.ccp3"), null, 60000, "character card with its 3D picture");
	await wait(1500);
	const y = await o.p.evaluate(() => __y),
		last = k => y.filter(x => x.startsWith(k)).map(x => +x.slice(k.length));
	ok("h: the card does not move when the 3D picture arrives", !last("flat").length || Math.abs(last("flat").at(-1) - last("3D").at(-1)) < 2, y);
	await o.p.evaluate(() => document.querySelector("#ccGoal").scrollIntoView({block: "center"}));
	await o.tap('#ccGoal [data-goal="read"]');
	await o.tap("#ccOk");
	await walk(o);
	await town(o);
	ok("h: 読書 picks its subject", await o.p.evaluate(() => document.querySelector("#subj").selectedOptions[0]?.textContent === "読書"));
	await end(o, "h");
});
/* i: the speaker asks once; nothing plays before */
await part("i", async () => {
	const v = await open({prefs: {...ROOM, vibeAsked: false}}, {}, "#room");
	await room(v);
	ok("i: silent by itself", !Object.values((await prefs(v)).amb || {}).some(x => x > 0));
	ok("i: no speaker beside the chat in a room", !(await has(v, "#b-spk")));
	await v.tap("#b-info");
	await v.tap('#drawer [data-go="music"]');
	await wait(500);
	ok("i: it asks for the sound", /勉強するときの音/.test(await v.text("#spkP")), await v.text("#spkP"));
	await shot(v, "speaker");
	await v.tap('#spkP [data-vibe="fire"]');
	await wait(400);
	ok("i: the sound is on and has its own slider", (await prefs(v)).amb.fire === 0.5 && /焚き火|暖炉|たき火/.test(await v.text("#spkP")), await v.text("#spkP"));
	ok("i: asked once", !(await has(v, "#spkP [data-vibe]")));
	await end(v, "i");
});
/* j: impossible states are refused */
await part("j", async () => {
	const v = await open({prefs: ROOM}, {}, "#room");
	await room(v);
	await v.tap("#b-sess");
	await v.tap("#b-start");
	await wait(800);
	await v.tap("#placeChip");
	await wait(600);
	await shot(v, "places-in-session");
	await v.p.evaluate(() => document.querySelector('#places [data-k="my"]')?.scrollIntoView());
	await v.tap('#places [data-k="my"]');
	await v.tap("#bcard .go");
	await wait(2500);
	const p = await prefs(v);
	ok("j: a running session does not move to My Home", !p.mine && p.seat === 5 && (await v.timer()) === "focus", {mine: p.mine, seat: p.seat});
	await end(v, "j");
	const o = await open({prefs: {...ROOM, city: true, seat: -1}});
	await town(o);
	await o.p.evaluate(() => (location.hash = "#exam"));
	await wait(800);
	await o.p.evaluate(() => {
		document.querySelector('#hbType [data-t="teiki"]').click();
		document.querySelector("#b-honban").click();
	});
	await o.until(() => JSON.parse(localStorage.getItem("focusfamily.v1.timer") || "{}").phase === "exam", null, 90000, "the test starts");
	const q = await prefs(o);
	ok("j: a test begun from the town has a real seat in a room", !q.city && q.seat >= 0, {city: q.city, seat: q.seat});
	await end(o, "j");
});
/* k: the closet before the first session */
await part("k", async () => {
	const v = await open({prefs: {...ROOM, city: true, seat: -1}});
	await town(v);
	await v.tap("#b-info");
	ok("k: no store in the menu before the first session", (await v.box("#drawer [data-go=closet]")) && !(await v.box("#drawer [data-go=store]")));
	await v.tap("#drawer [data-go=closet]");
	await wait(400);
	ok("k: says when it opens", /はじめての集中が終わると/.test(await v.text("#shop")), (await v.text("#shop")).slice(0, 200));
	await shot(v, "closet-locked");
	await end(v, "k");
	const o = await open({prefs: {...ROOM, city: true, seat: -1}, sessions: DONE});
	await town(o);
	ok("k: open for whoever has studied before", (await prefs(o)).closetOpen === true);
	await end(o, "k");
});
/* l: the first reward card at every size: the words end above the buttons, and what does not fit can be scrolled to */
await part("l", async () => {
	for (const [w, h] of [[844, 390], [390, 844], [390, 664], [360, 640], [320, 568], [1280, 800]]) {
		const v = await open({prefs: {...ROOM, goal: "juken"}, timer: {...NEARLY, seg: Date.now() + 25e3 - 15e5, hb: Date.now()}}, {w, h}, "#room");
		await v.until(() => !document.querySelector("#reward").hidden, null, 90000, "reward card");
		await wait(1500);
		await shot(v, `reward-${w}x${h}`);
		for (const n of [1, 2, 3]) {
			if (n > 1) {
				await v.tap("#rwGoOn");
				await wait(700);
				await shot(v, `reward-${w}x${h}-${n}`);
			}
			const c = await v.p.evaluate(() => {
				const e = document.querySelector("#reward"),
					q = s => e.querySelector(s).getBoundingClientRect(),
					b = e.querySelector(".rbody"),
					r = e.getBoundingClientRect(),
					o = {card: [r.top | 0, r.bottom | 0], body: [q(".rbody").top | 0, q(".rbody").bottom | 0], foot: [q(".rfoot").top | 0, q(".rfoot").bottom | 0], seen: b.clientHeight, all: b.scrollHeight};
				b.scrollTop = 9999;
				o.last = [...b.querySelectorAll("p,button")].at(-1).getBoundingClientRect().bottom | 0;
				return o;
			});
			ok(`l: ${w}x${h} card ${n}: no line under the buttons, the last line can be read`, c.body[1] <= c.foot[0] + 1 && c.last <= c.foot[0] + 1 && c.foot[1] <= c.card[1] && c.card[0] >= 0 && c.card[1] <= h, c);
			ok(`l: ${w}x${h} card ${n}: everything is in sight at once`, c.all <= c.seen + 1, c);
		}
		await end(v, `l ${w}x${h}`);
	}
});
/* m: a returning student sees the names of the buildings, none under a chip */
await part("m", async () => {
	for (const [w, h, min] of [[390, 844, 4], [390, 664, 4], [320, 568, 3], [844, 390, 6], [1280, 800, 12]]) {
		const v = await open({prefs: {...ROOM, city: true, seat: -1}, sessions: DONE}, {w, h});
		await town(v);
		await wait(2500);
		await shot(v, `town-${w}x${h}`);
		const r = await v.p.evaluate(() => {
			const bs = [...document.querySelectorAll(".hud.tl .chip,.hud.tright .round,#menu,.tools button,#mini")].filter(e => e.getClientRects().length).map(e => e.getBoundingClientRect()),
				ts = [...document.querySelectorAll(".tag.big")].filter(t => t.getClientRects().length && getComputedStyle(t).visibility !== "hidden"),
				bx = ts.map(t => t.getBoundingClientRect()),
				hit = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
			return {names: ts.map(t => t.innerText.replace(/\s+/g, " ")), bad: ts.filter((t, i) => bx[i].left < 11 || bx[i].right > innerWidth - 11 || bx[i].top < 0 || bs.some(b => hit(bx[i], b)) || bx.some((b, k) => k !== i && hit(bx[i], b))).map(t => t.innerText)};
		});
		ok(`m: ${w}x${h} at least ${min} names`, r.names.length >= min, r.names);
		ok(`m: ${w}x${h} each name stands free`, !r.bad.length, r.bad);
		await end(v, `m ${w}x${h}`);
	}
});
/* n: one link with a friend and a group; the coach's first day is the day in Japan */
await part("n", async () => {
	const v = await open(null, {sw: "block"}, "?f=shiro_1&g=abc234");
	await v.until(() => document.querySelector("#cc")?.open, null, 30000, "character card");
	ok("n: friend and group are both kept", (await stored(v, "invite")) === "shiro_1" && (await stored(v, "ginvite")) === "ABC234", [await stored(v, "invite"), await stored(v, "ginvite")]);
	ok("n: the address is clean", !(await v.p.evaluate(() => location.search)));
	await end(v, "n");
	/* 8:57 in Japan is 23:57 of the day before in London */
	const at = () => {
			const D = Date,
				off = window.__at - D.now();
			window.Date = class extends D {
				constructor(...a) {
					a.length ? super(...a) : super(D.now() + off);
				}
				static now() {
					return D.now() + off;
				}
			};
		},
		d0 = Date.parse("2027-01-12T23:57:00Z");
	const o = await visitor(b, 390, 664, {init: x => (window.__at = +(sessionStorage.getItem("__at") || x)), arg: d0});
	await o.ctx.addInitScript(at);
	await o.p.goto(srv.url);
	await o.until(() => document.querySelector("#cc")?.open, null, 30000, "character card");
	await o.tap("#ccLater");
	await walk(o);
	await town(o);
	for (const [n, t, want] of [["six minutes later", d0 + 36e4, true], ["the next morning", d0 + 22 * 36e5, false]]) {
		await o.p.evaluate(x => sessionStorage.setItem("__at", x), t);
		await o.p.reload();
		await town(o);
		await wait(1500);
		ok(`n: ${n} the coach is ${want ? "still there" : "gone"}`, (await has(o, "#coach")) === want);
	}
	await end(o, "n day");
});
await b.close();
srv.close();
console.log(bad ? `FAIL ${bad}` : "PASS");
process.exit(bad ? 1 : 0);
